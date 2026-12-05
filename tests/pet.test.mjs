import { test } from "node:test";
import assert from "node:assert/strict";
import { stageOf, nextAt, STAGES } from "../js/pet.js";

test("횟수에 맞는 단계", () => {
  assert.equal(stageOf(0), 0);
  assert.equal(stageOf(107), 0);
  assert.equal(stageOf(108), 1);
  assert.equal(stageOf(1080), 2);
  assert.equal(stageOf(3000), 3);
  assert.equal(stageOf(10800), 4);
  assert.equal(stageOf(999999), STAGES.length - 1);
});
test("다음 단계까지", () => {
  assert.equal(nextAt(0), 108);
  assert.equal(nextAt(108), 1080);
  assert.equal(nextAt(10800), null);
});
