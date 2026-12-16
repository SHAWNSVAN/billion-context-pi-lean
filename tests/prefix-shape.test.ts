import { test } from "node:test";
import assert from "node:assert/strict";
import {
  capturePrefixShape,
  diffPrefixShape,
  PrefixShapeTracker,
  stableStringify,
} from "../src/prefix-shape.js";

const base = () => ({
  system: "You are Pi.\nSkills: a, b",
  tools: [
    { name: "read", description: "Read a file", parameters: { type: "object", properties: { path: { type: "string" } } } },
    { name: "bash", description: "Run a command", parameters: { type: "object", properties: { command: { type: "string" } } } },
  ],
  blocks: [{ blockId: "b1", active: true, generation: 1, summary: "folded stuff" }],
});

test("hash stability: identical input, reordered tools and schema keys", () => {
  const a = capturePrefixShape(base());
  const shuffled = base();
  shuffled.tools = [
    { name: "bash", description: "Run a command", parameters: { properties: { command: { type: "string" } }, type: "object" } },
    { name: "read", description: "Read a file", parameters: { properties: { path: { type: "string" } }, type: "object" } },
  ];
  const b = capturePrefixShape(shuffled);
  assert.deepEqual(a, b);
  assert.deepEqual(diffPrefixShape(a, b), []);
  assert.equal(stableStringify({ b: 1, a: { d: 2, c: 3 } }), stableStringify({ a: { c: 3, d: 2 }, b: 1 }));
});

test("attribution: system change only", () => {
  const a = capturePrefixShape(base());
  const changed = base();
  changed.system += "\nNew skill section";
  assert.deepEqual(diffPrefixShape(a, capturePrefixShape(changed)), ["system"]);
});

test("attribution: tool set change only (added tool, schema change)", () => {
  const a = capturePrefixShape(base());
  const added = base();
  added.tools = [...added.tools, { name: "web_access", description: "Web", parameters: { type: "object" } }];
  assert.deepEqual(diffPrefixShape(a, capturePrefixShape(added)), ["tools"]);
  const schema = base();
  schema.tools[0] = { ...schema.tools[0]!, parameters: { type: "object", properties: { path: { type: "string" }, offset: { type: "number" } } } };
  assert.deepEqual(diffPrefixShape(a, capturePrefixShape(schema)), ["tools"]);
});

test("attribution: history rewrite only (new fold, deactivation, re-distill)", () => {
  const a = capturePrefixShape(base());
  const folded = base();
  folded.blocks = [...folded.blocks, { blockId: "b2", active: true, generation: 1, summary: "more" }];
  assert.deepEqual(diffPrefixShape(a, capturePrefixShape(folded)), ["history"]);
  const expanded = base();
  expanded.blocks = [{ blockId: "b1", active: false, generation: 1, summary: "folded stuff" }];
  assert.deepEqual(diffPrefixShape(a, capturePrefixShape(expanded)), ["history"]);
  const redistilled = base();
  redistilled.blocks = [{ blockId: "b1", active: true, generation: 2, summary: "tighter" }];
  assert.deepEqual(diffPrefixShape(a, capturePrefixShape(redistilled)), ["history"]);
});

test("tracker: counts, last change, report lines; unknown session is null", () => {
  const tracker = new PrefixShapeTracker();
  assert.equal(tracker.report("nope"), null);
  const s0 = capturePrefixShape(base());
  assert.deepEqual(tracker.observe("s1", s0, 1_000), []);
  assert.match(tracker.report("s1")!, /Prefix changes: none observed/);
  const changed = base();
  changed.system += "x";
  changed.blocks = [];
  assert.deepEqual(tracker.observe("s1", capturePrefixShape(changed), Date.UTC(2026, 11, 16, 4, 0, 0)), ["system", "history"]);
  const report = tracker.report("s1")!;
  assert.match(report, /turns=2/);
  assert.match(report, /system×1 tools×0 history×1; last 04:00:00 UTC \(system\+history\)/);
  // Steady turn after the change: no new causes, counts unchanged.
  assert.deepEqual(tracker.observe("s1", capturePrefixShape(changed), 2_000), []);
  assert.match(tracker.report("s1")!, /turns=3/);
});
