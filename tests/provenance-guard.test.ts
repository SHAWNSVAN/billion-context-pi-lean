import { test } from "node:test";
import assert from "node:assert/strict";
import { assignRefs, buildCompressibleRanges, computeProtectedRefs, createCore, createInitialState, defaultConfig, type CoreMessage } from "acp-kernel";
import { attachVerifiedReadings, verifiedReadingsLine } from "../src/compress-tool.js";

const SUMMARY = "A detailed summary retaining the original findings and decisions, long enough to pass the summary gate.";

function setup(messages: CoreMessage[]) {
  const core = createCore();
  const state = createInitialState();
  state.messageRefs = assignRefs(messages, { existing: state.messageRefs, nextIndex: 1 }).map;
  const config = defaultConfig(100000);
  config.preserveRecentMessages = 0;
  config.preserveRecentTokens = 0;
  return { core, state, config };
}
const body = (n: number) => `body ${n} `.repeat(500);
const asst = (id: string, n: number): CoreMessage => ({ id, role: "assistant", contentType: "text", text: body(n) });

test("range containing verbatim user message is rejected whole with ref + split hint", () => {
  const messages: CoreMessage[] = [
    asst("a1", 1),
    { id: "u1", role: "user", contentType: "text", text: "do the thing exactly like this", provenance: "user" },
    asst("a2", 2),
    asst("a3", 3),
  ];
  const { core, state, config } = setup(messages);
  const applied = core.applyCompression({ messages, state, config, ranges: [{ startRef: "m00001", endRef: "m00004", summary: SUMMARY }] });
  assert.equal(applied.result.blocksCreated, 0);
  const err = applied.result.errors.join("\n");
  assert.match(err, /m00002/);
  assert.match(err, /verbatim user/);
  assert.match(err, /Split the range/);
});

test("host-injected user-role message folds normally", () => {
  const messages: CoreMessage[] = [
    asst("a1", 1),
    { id: "h1", role: "user", contentType: "text", text: body(9), provenance: "host" },
    asst("a2", 2),
  ];
  const { core, state, config } = setup(messages);
  const applied = core.applyCompression({ messages, state, config, ranges: [{ startRef: "m00001", endRef: "m00003", summary: SUMMARY }] });
  assert.equal(applied.result.blocksCreated, 1, applied.result.errors.join("; "));
});

test("recommended ranges never span a verbatim user message", () => {
  const messages: CoreMessage[] = [
    asst("a1", 1), asst("a2", 2),
    { id: "u1", role: "user", contentType: "text", text: "verbatim instruction here", provenance: "user" },
    asst("a3", 3), asst("a4", 4),
  ];
  const { state, config } = setup(messages);
  const protectedRefs = computeProtectedRefs(messages, state, config);
  assert.ok(protectedRefs.has("m00003"), "Rule 0 protects user ref even with preserve switches off");
  const ranges = buildCompressibleRanges(messages, state, config, protectedRefs).compressible;
  for (const r of ranges) {
    assert.ok(!(r.startRef <= "m00003" && r.endRef >= "m00003"), `range ${r.startRef}..${r.endRef} spans user message`);
  }
});

test("refold of legacy block already covering a user message is not rejected", () => {
  const messages: CoreMessage[] = [
    asst("a1", 1),
    { id: "u1", role: "user", contentType: "text", text: "old folded instruction", provenance: "user" },
    asst("a2", 2),
  ];
  const { core, state, config } = setup(messages);
  // Simulate legacy coverage: fold without provenance, then mark provenance.
  const legacy = messages.map((m) => ({ ...m, provenance: undefined }));
  const first = core.applyCompression({ messages: legacy, state, config, ranges: [{ startRef: "m00001", endRef: "m00003", summary: SUMMARY }] });
  assert.equal(first.result.blocksCreated, 1, first.result.errors.join("; "));
  const refold = core.applyCompression({ messages, state: first.state, config, ranges: [{ startRef: "b1", endRef: "b1", summary: SUMMARY + " Updated." }] });
  assert.equal(refold.result.errors.length, 0, refold.result.errors.join("; "));
});

test("verifiedReadings: read paths collected, deduped, rendered; absent without reads", () => {
  const messages: CoreMessage[] = [
    { id: "c1", role: "assistant", contentType: "tool-call", toolName: "read", toolCallId: "t1", text: '{"path":"src/a.gd","offset":1}' },
    { id: "r1", role: "tool", contentType: "tool-result", toolName: "read", toolCallId: "t1", text: body(1) },
    { id: "c2", role: "assistant", contentType: "tool-call", toolName: "read", toolCallId: "t2", text: '{"path":"src/a.gd"}' },
    { id: "c3", role: "assistant", contentType: "tool-call", toolName: "read", toolCallId: "t3", text: '{"path":"src/b.gd"}' },
    asst("a1", 2),
  ];
  const { core, state, config } = setup(messages);
  const applied = core.applyCompression({ messages, state, config, ranges: [{ startRef: "m00001", endRef: "m00005", summary: SUMMARY }] });
  assert.equal(applied.result.blocksCreated, 1, applied.result.errors.join("; "));
  const block = applied.state.blocks.find((b) => b.active)!;
  attachVerifiedReadings([block], state.blocks, messages);
  assert.deepEqual(block.verifiedReadings, ["src/a.gd", "src/b.gd"]);
  assert.equal(verifiedReadingsLine(block), "Verified readings in this block: src/a.gd, src/b.gd\n");
  assert.equal(verifiedReadingsLine({ ...block, verifiedReadings: undefined }), "");
});

test("user message older than the recent 5 folds normally", () => {
  const messages: CoreMessage[] = [
    { id: "u0", role: "user", contentType: "text", text: body(0), provenance: "user" },
    asst("a1", 1),
    ...Array.from({ length: 5 }, (_, i): CoreMessage => ({ id: `u${i + 1}`, role: "user", contentType: "text", text: `recent ${i}`, provenance: "user" })),
  ];
  const { core, state, config } = setup(messages);
  const applied = core.applyCompression({ messages, state, config, ranges: [{ startRef: "m00001", endRef: "m00002", summary: SUMMARY }] });
  assert.equal(applied.result.blocksCreated, 1, applied.result.errors.join("; "));
});
