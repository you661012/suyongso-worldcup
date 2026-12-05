// 애민어 성장 단계: 모두가 쌓은 횟수에 따라 어떤 모습인지 정한다.
export const STAGES = [
  { at: 0, name: "아기 애민어", img: "img/pet1.jpg" },
  { at: 108, name: "헬스장 애민어", img: "img/pet2.jpg" },
  { at: 1080, name: "메이드 애민어", img: "img/pet3.jpg" },
  { at: 3000, name: "천수근음", img: "img/pet4.jpg" },
  { at: 10800, name: "강릉총사령관", img: "img/pet5.jpg" },
];

// 지금 횟수가 몇 번째 단계인지 (0부터)
export function stageOf(total) {
  let i = 0;
  while (i + 1 < STAGES.length && total >= STAGES[i + 1].at) i++;
  return i;
}

// 다음 단계까지 필요한 횟수. 마지막 단계면 null
export function nextAt(total) {
  const next = STAGES[stageOf(total) + 1];
  return next ? next.at : null;
}
