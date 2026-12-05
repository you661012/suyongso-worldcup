import { test } from "node:test";
import assert from "node:assert/strict";
import { stepPosition, SPEED } from "../js/move.js";

const B = { minX: -11.4, maxX: 11.4, minZ: -8.4, maxZ: 8.4 };

test("앞으로 가면 SPEED만큼 움직인다", () => {
  const p = stepPosition({ x: 0, z: 5 }, { x: 0, z: 1 }, 0, 0.1, B, []);
  assert.ok(Math.abs(p.z - (5 - SPEED * 0.1)) < 1e-9);
  assert.ok(Math.abs(p.x) < 1e-9);
});
test("대각선도 같은 속도", () => {
  const p = stepPosition({ x: 0, z: 5 }, { x: 1, z: 1 }, 0, 0.1, B, []);
  assert.ok(Math.abs(Math.hypot(p.x, p.z - 5) - SPEED * 0.1) < 1e-9);
});
test("dt가 커도 0.1초로 자르고 벽을 넘지 않는다", () => {
  const p = stepPosition({ x: 11.3, z: 0 }, { x: 1, z: 0 }, 0, 30, B, []);
  assert.equal(p.x, 11.4);
  const q = stepPosition({ x: 0, z: 0 }, { x: 1, z: 0 }, 0, 30, B, []);
  assert.ok(Math.abs(q.x - SPEED * 0.1) < 1e-9);
});
test("장애물 안으로 들어가지 않는다", () => {
  const p = stepPosition({ x: 0, z: 2.3 }, { x: 0, z: 1 }, 0, 0.1, B, [{ x: 0, z: 0, r: 2.2 }]);
  assert.ok(Math.hypot(p.x, p.z) >= 2.2 - 1e-9);
});
test("입력이 없으면 제자리, 원본은 그대로", () => {
  const pos = { x: 1, z: 1 };
  const p = stepPosition(pos, { x: 0, z: 0 }, 0, 0.1, B, []);
  assert.deepEqual(p, { x: 1, z: 1 });
  assert.notEqual(p, pos);
});
test("yaw가 90도면 앞이 -x 방향", () => {
  const p = stepPosition({ x: 0, z: 5 }, { x: 0, z: 1 }, Math.PI / 2, 0.1, B, []);
  assert.ok(Math.abs(p.x - -SPEED * 0.1) < 1e-9);
  assert.ok(Math.abs(p.z - 5) < 1e-9);
});
