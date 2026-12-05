// "애민어 꽃이 피었습니다"의 박자표: 언제 애민어가 등을 돌리고 언제 돌아보는지 계산한다.
// 같은 seed와 같은 시각이면 누구의 화면에서도 같은 답이 나와서, 서버 없이도 모두 같은 박자를 본다.
export const CHANT = "애민어 꽃이 피었습니다";

// seed로 정해지는 난수 생성기 (mulberry32). 부를 때마다 0~1 사이 값을 순서대로 돌려준다.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 시작하고 t(ms)가 지났을 때의 상태.
//   watching: 애민어가 보고 있는가 (true면 움직이면 안 된다)
//   progress: 등 돌린 동안 구호가 얼마나 나왔는지 0~1 (빨라졌다 느려졌다 한다)
//   since:    지금 상태가 된 지 몇 ms
export function phaseAt(seed, t) {
  const r = rng(seed);
  let at = 0;
  for (let i = 0; i < 500; i++) {
    const chant = 1100 + r() * 2400; // 등 돌리고 구호 외치는 시간
    const stare = 1400 + r() * 1600; // 돌아보는 시간
    const tempo = 0.5 + r() * 1.5;   // 1보다 작으면 처음이 빠르고, 크면 끝에 몰아친다
    if (t < at + chant) return { watching: false, progress: Math.pow(Math.max(0, t - at) / chant, tempo), since: Math.max(0, t - at) };
    if (t < at + chant + stare) return { watching: true, progress: 1, since: t - at - chant };
    at += chant + stare;
  }
  return { watching: true, progress: 1, since: 0 };
}

// ---------- 준비와 순위 ----------
// members는 경기장에 있는 사람들: [{ id, name, z, ready, doneRound, doneMs }]
//   ready:     이 번호의 판을 준비했다 (지금이 3번째 판이면 4를 올려 둔다)
//   doneRound: 이 번호의 판에서 도착했다 / doneMs: 출발하고 몇 ms 만에 도착했는지

// 모두 다음 판(round + 1)을 준비했는가. 아무도 없으면 false
export const allReady = (members, round) => members.length > 0 && members.every((m) => m.ready === round + 1);

// 지금 판에 모두 도착했는가
export const allDone = (members, round) => members.every((m) => m.doneRound === round);

// 순위표. 도착한 사람이 먼저(빨리 온 순서), 그 뒤로 결승선에 가까운 순서.
// 도착한 사람에게만 rank(1부터)가 붙고 나머지는 null. left(m): 결승선까지 남은 거리
export function standings(members, round, left) {
  const done = members.filter((m) => m.doneRound === round).sort((a, b) => a.doneMs - b.doneMs);
  const rest = members.filter((m) => m.doneRound !== round).sort((a, b) => left(a) - left(b));
  return [...done.map((m, i) => ({ ...m, rank: i + 1 })), ...rest.map((m) => ({ ...m, rank: null }))];
}
