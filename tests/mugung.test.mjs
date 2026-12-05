import { test } from "node:test";
import assert from "node:assert/strict";
import { phaseAt, allReady, allDone, standings } from "../js/games/mugung-logic.js";

test("처음에는 등을 돌리고 있다", () => {
  const p = phaseAt(7, 0);
  assert.equal(p.watching, false);
  assert.equal(p.progress, 0);
});
test("같은 seed와 시각이면 항상 같은 답", () => {
  for (const t of [0, 900, 3333, 20000]) assert.deepEqual(phaseAt(42, t), phaseAt(42, t));
});
test("seed가 다르면 박자가 다르다", () => {
  const sig = (seed) => Array.from({ length: 60 }, (_, i) => (phaseAt(seed, i * 250).watching ? 1 : 0)).join("");
  assert.notEqual(sig(1), sig(2));
});
test("등 돌림과 돌아봄이 번갈아 나오고, 길이가 정해진 범위 안이다", () => {
  let prev = false, start = 0, flips = 0;
  for (let t = 0; t < 60000; t += 10) {
    const w = phaseAt(5, t).watching;
    if (w !== prev) {
      const len = t - start;
      if (prev) assert.ok(len >= 1390 && len <= 3010, `돌아봄 ${len}`);
      else assert.ok(len >= 1090 && len <= 3510, `등 돌림 ${len}`);
      prev = w; start = t; flips++;
    }
  }
  assert.ok(flips > 10);
});
test("구호 진행은 0에서 1 사이", () => {
  for (let t = 0; t < 30000; t += 37) { const p = phaseAt(9, t).progress; assert.ok(p >= 0 && p <= 1); }
});

test("모두 다음 판을 준비해야 시작한다", () => {
  assert.equal(allReady([], 3), false);
  assert.equal(allReady([{ ready: 4 }, { ready: 4 }], 3), true);
  assert.equal(allReady([{ ready: 4 }, {}], 3), false);
  assert.equal(allReady([{ ready: 3 }, { ready: 4 }], 3), false); // 지난 판의 준비는 안 쳐 준다
});
test("모두 도착하면 판이 끝난다", () => {
  assert.equal(allDone([{ doneRound: 2 }, { doneRound: 2 }], 2), true);
  assert.equal(allDone([{ doneRound: 2 }, { doneRound: 1 }], 2), false);
});
test("순위: 도착한 사람은 빠른 순서, 나머지는 결승선에 가까운 순서", () => {
  const members = [
    { name: "가", z: 15 },
    { name: "나", z: 6, doneRound: 2, doneMs: 21000 },
    { name: "다", z: 9 },
    { name: "라", z: 6, doneRound: 2, doneMs: 18000 },
    { name: "마", z: 6, doneRound: 1, doneMs: 5000 }, // 지난 판 기록은 무시
  ];
  const rows = standings(members, 2, (m) => m.z - 6.5);
  assert.deepEqual(rows.map((r) => r.name), ["라", "나", "마", "다", "가"]);
  assert.deepEqual(rows.map((r) => r.rank), [1, 2, null, null, null]);
});
