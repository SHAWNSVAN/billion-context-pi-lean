import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveConfig } from "../src/config.js";
import { SUMMARY_SOURCE_LINE } from "../src/compress-tool.js";

test("large-window defaults: 50% floor and read recent-zone protection", () => {
  const cfg = resolveConfig({}, 1_000_000);
  assert.equal((cfg.nudge as unknown as Record<string, unknown>).minNudgeUsagePct, 0.50);
  assert.deepEqual((cfg as unknown as Record<string, unknown>).preserveRecentTools, ["read"]);
});

test("small windows keep kernel defaults (no floor, no read protection)", () => {
  const cfg = resolveConfig({}, 200_000);
  assert.equal((cfg.nudge as unknown as Record<string, unknown>).minNudgeUsagePct, 0);
  assert.equal((cfg as unknown as Record<string, unknown>).preserveRecentTools, undefined);
});

test("summary source line marks model-written provenance", () => {
  assert.match(SUMMARY_SOURCE_LINE, /Model-written summary — not user words/);
});
