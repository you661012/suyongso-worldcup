// 술래 덤벨맨: 오려 낸 사진을 풍선처럼 부풀려 만든 입체(만드는 방법은 puff.js). 돌려 보면 옆과 뒤가 보인다.
// 평소엔 낮게 떠서 천천히 돌고, 구호를 외칠 땐 등을 돌리고, 돌아볼 땐 벌떡 떠올라 이쪽을 본다.
import { makePuffed } from "./puff.js";

const SRC = "img/watcher.png";       // 흰 배경을 투명하게 만든 사진 (780×500)
const GW = 235, GH = 151;            // 부풀릴 때 쓰는 격자 점 수 (가로×세로)
const WIDTH = 3.6;                   // 방 안에서의 가로 크기(미터)

// 각도 a를 b 쪽으로 가까운 방향으로 조금 돌린다
const turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

export function makeWatcher() {
  const { group, mat } = makePuffed(SRC, { gw: GW, gh: GH });
  group.scale.set(WIDTH, (WIDTH * 500) / 780, WIDTH);

  let y = 1.2, size = 1, bright = 0.9, yaw = 0;
  return {
    group,
    // watching — true: 돌아본다 / false: 등을 돌린다 / null: 평소
    update(dt, watching, t) {
      const look = watching === true, k = Math.min(1, dt * 9);
      y += ((look ? 2.6 : 1.2) - y) * k;
      size += ((look ? 1.35 : 1) - size) * k;
      bright += ((look ? 1.25 : watching === false ? 0.45 : 0.9) - bright) * k;
      if (watching === null) yaw += dt * 0.7;                       // 평소엔 천천히 돈다
      else yaw = turnTo(yaw, watching ? 0 : Math.PI, k);            // 정면 / 뒤돌기
      group.position.y = y + (look ? Math.sin(t * 45) * 0.04 : Math.sin(t * 2) * 0.06);
      group.rotation.y = yaw;
      group.rotation.z = look ? Math.sin(t * 38) * 0.03 : 0;        // 노려볼 땐 부들부들
      group.scale.set(WIDTH * size, ((WIDTH * 500) / 780) * size, WIDTH * size);
      mat.color.setScalar(bright);
    },
  };
}
