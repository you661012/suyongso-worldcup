import { test } from "node:test";
import assert from "node:assert/strict";
import { stageOf, nextAt, STAGES } from "../js/pet.js";

test("근성에 맞는 단계", () => {
  assert.equal(stageOf(0), 0);
  assert.equal(stageOf(99), 0);
  assert.equal(stageOf(100), 1);
  assert.equal(stageOf(300), 2);
  assert.equal(stageOf(700), 3);
  assert.equal(stageOf(1500), 4);
  assert.equal(stageOf(999999), STAGES.length - 1);
});
test("다음 단계까지", () => {
  assert.equal(nextAt(0), 100);
  assert.equal(nextAt(100), 300);
  assert.equal(nextAt(1500), null);
});
test("단계는 근성이 커지는 순서로 놓여 있다", () => {
  for (let i = 1; i < STAGES.length; i++) assert.ok(STAGES[i].at > STAGES[i - 1].at);
});
