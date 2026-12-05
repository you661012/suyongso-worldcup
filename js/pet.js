// 애민어 성장 단계: 모두가 퀘스트로 쌓은 근성에 따라 어떤 모습인지 정한다.
// 몸은 모든 단계가 같은 사진(PET_IMG)이고, 단계가 오를수록 커지면서 장비(gear)가 붙는다. 장비의 모양은 pet-model.js에 있다.
//   size: 몸 크기 배율 / gear: 붙는 장비 이름들
//   model: 그 단계의 3D 모델 파일(GLB) 경로. 있으면 사진 입체 대신 그 모델을 쓴다
export const PET_IMG = "img/aemineo.png"; // 배경을 지운 애민어 사진 (610×1024)
export const STAGES = [
  { at: 0, name: "아기 애민어", size: 0.9, gear: [], model: null },
  { at: 100, name: "헬스장 애민어", size: 1.05, gear: ["dumbbells"], model: null },
  { at: 300, name: "메이드 애민어", size: 1.2, gear: ["dumbbells", "maid"], model: null },
  { at: 700, name: "천수근음", size: 1.35, gear: ["arms", "halo"], model: null },
  { at: 1500, name: "강릉총사령관", size: 1.6, gear: ["arms", "halo", "general"], model: null },
];

// 지금 근성이 몇 번째 단계인지 (0부터)
export function stageOf(total) {
  let i = 0;
  while (i + 1 < STAGES.length && total >= STAGES[i + 1].at) i++;
  return i;
}

// 다음 단계가 되는 근성. 마지막 단계면 null
export function nextAt(total) {
  const next = STAGES[stageOf(total) + 1];
  return next ? next.at : null;
}
