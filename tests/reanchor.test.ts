import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_REANCHOR, appendReanchor, resolveReanchor } from "../src/reanchor.js";
import { inlineBlockSummaries, SUMMARY_SOURCE_LINE } from "../src/compress-tool.js";
import { resolveCompress } from "../src/config.js";
import type { CompressionBlock } from "acp-kernel";

test("resolveReanchor: unset = default, empty = off, custom verbatim", () => {
  assert.equal(resolveReanchor(undefined), DEFAULT_REANCHOR);
  assert.equal(resolveReanchor(""), null);
  assert.equal(resolveReanchor("   "), null);
  assert.equal(resolveReanchor("  先读 HANDOFF  "), "先读 HANDOFF");
});

test("appendReanchor: once, at the tail, never stacked", () => {
  const once = appendReanchor("summary body", DEFAULT_REANCHOR);
  assert.equal(once, `summary body\n${DEFAULT_REANCHOR}`);
  assert.equal(appendReanchor(once, DEFAULT_REANCHOR), once);
  assert.equal(appendReanchor("body\n\n", "R"), "body\nR");
});

function block(blockId: string, callId: string, summary: string): CompressionBlock {
  return {
    blockId, active: true, compressCallId: callId, summary,
    startRef: `${blockId}-start`, endRef: `${blockId}-end`,
  } as CompressionBlock;
}

function compressMessage(callId: string, blockId: string) {
  return {
    role: "assistant",
    content: [{
      type: "toolCall", id: callId, name: "compress",
      arguments: { content: [{ startId: `${blockId}-start`, endId: `${blockId}-end`, summary: "stub" }] },
    }],
  } as never;
}

function summariesOf(out: never[]): string[] {
  return out.flatMap((m) =>
    (m as { content: Array<{ arguments: { content: Array<{ summary: string }> } }> })
      .content.map((c) => c.arguments.content[0]!.summary));
}

test("inlineBlockSummaries: re-anchor rides only the newest active block", () => {
  const blocks = [block("b1", "tc1", "old summary"), block("b2", "tc2", "new summary")];
  const messages = [compressMessage("tc1", "b1"), compressMessage("tc2", "b2")];
  const out = inlineBlockSummaries(messages, blocks, DEFAULT_REANCHOR);
  assert.deepEqual(summariesOf(out as never[]), [
    `${SUMMARY_SOURCE_LINE}old summary`,
    `${SUMMARY_SOURCE_LINE}new summary\n${DEFAULT_REANCHOR}`,
  ]);
  // Stored summaries untouched: re-rendering is byte-stable, no stacking.
  const again = inlineBlockSummaries(messages, blocks, DEFAULT_REANCHOR);
  assert.deepEqual(summariesOf(again as never[]), summariesOf(out as never[]));
  assert.equal(blocks[1]!.summary, "new summary");
});

test("inlineBlockSummaries: reanchor null/undefined leaves summaries plain", () => {
  const blocks = [block("b1", "tc1", "only summary")];
  const messages = [compressMessage("tc1", "b1")];
  assert.deepEqual(summariesOf(inlineBlockSummaries(messages, blocks, null) as never[]),
    [`${SUMMARY_SOURCE_LINE}only summary`]);
  assert.deepEqual(summariesOf(inlineBlockSummaries(messages, blocks) as never[]),
    [`${SUMMARY_SOURCE_LINE}only summary`]);
});

test("compress.reanchor survives resolveCompress merge (global/provider/model)", () => {
  const compress = {
    reanchor: "",
    providers: {
      "opencode-go": { reanchor: "provider line", models: { "deepseek-flash": { reanchor: "model line" } } },
    },
  };
  assert.equal(resolveCompress(compress, undefined, undefined).reanchor, "");
  assert.equal(resolveCompress(compress, "opencode-go", undefined).reanchor, "provider line");
  assert.equal(resolveCompress(compress, "opencode-go", "deepseek-flash").reanchor, "model line");
  assert.equal(resolveReanchor(resolveCompress(compress, undefined, undefined).reanchor), null);
});
