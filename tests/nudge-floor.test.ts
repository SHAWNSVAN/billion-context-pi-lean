import { test } from "node:test";
import assert from "node:assert/strict";
import { isBelowNudgeFloor } from "../src/index.js";

const soft = (usage: number) => ({ shouldInject: true, contextUsage: usage, breakdown: {} });

test("soft nudge below the 40% floor is suppressed", () => {
  assert.equal(isBelowNudgeFloor(soft(0.05), 0.65, 0.40), true, "single-digit usage on a 1M window");
  assert.equal(isBelowNudgeFloor(soft(0.39), 0.65, 0.40), true);
});

test("soft nudge at or above the floor passes", () => {
  assert.equal(isBelowNudgeFloor(soft(0.40), 0.65, 0.40), false);
  assert.equal(isBelowNudgeFloor(soft(0.60), 0.65, 0.40), false);
});

test("pressure-band nudge passes even when the floor is set above it", () => {
  assert.equal(isBelowNudgeFloor(soft(0.65), 0.65, 0.80), false);
  assert.equal(isBelowNudgeFloor(soft(0.70), 0.65, 0.80), false);
  assert.equal(isBelowNudgeFloor(soft(0.60), 0.65, 0.80), true, "below pressure line and below floor");
});

test("emergency nudge always passes", () => {
  const emergency = { shouldInject: true, contextUsage: 0.10, breakdown: { emergencyOverride: 1 } };
  assert.equal(isBelowNudgeFloor(emergency, 0.65, 0.40), false);
});

test("no nudge / no floor configured passes", () => {
  assert.equal(isBelowNudgeFloor(undefined, 0.65, 0.40), false);
  assert.equal(isBelowNudgeFloor({ shouldInject: false, contextUsage: 0.05 }, 0.65, 0.40), false);
  assert.equal(isBelowNudgeFloor(soft(0.05), 0.65, undefined), false);
  assert.equal(isBelowNudgeFloor(soft(0.05), 0.65, 0), false, "floor 0 disables");
});
