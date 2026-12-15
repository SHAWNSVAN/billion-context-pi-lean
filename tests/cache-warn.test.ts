import { test } from "node:test";
import assert from "node:assert/strict";
import { cacheWarnLine } from "../src/index.js";

const nudge = (total: number, ranges: number[]) => ({
  contextBreakdown: { system: 0, tool: 0, summaries: 0, code: 0, text: total, total, growth: 0 },
  compressibleRanges: ranges.map((tokens, i) => ({ startRef: `m0000${i + 1}`, endRef: `m0000${i + 1}`, count: 1, tokens })),
}) as never;

test("cache-warn fires when reclaimable is small vs context", () => {
  assert.match(cacheWarnLine(nudge(400000, [10000, 5000]))!, /Cache cost warning/);
});
test("cache-warn silent when reclaimable is substantial or unknown", () => {
  assert.equal(cacheWarnLine(nudge(400000, [80000])), null);
  assert.equal(cacheWarnLine(nudge(0, [1000])), null);
  assert.equal(cacheWarnLine(nudge(400000, [])), null);
});
