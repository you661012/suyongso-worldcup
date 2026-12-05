// 캐릭터 한 걸음 계산: 입력과 지난 시간으로 다음 위치를 구하고, 벽과 장애물을 못 넘게 막는다.
export const SPEED = 4; // 1초에 가는 거리(미터)

// input: 화면 기준 입력 (x 오른쪽, z 앞, 길이 0~1) / yaw: 카메라가 보는 방향(라디안, 0이면 -z 쪽)
// 새 위치를 돌려주고 pos는 바꾸지 않는다.
export function stepPosition(pos, input, yaw, dt, bounds, obstacles) {
  dt = Math.min(dt, 0.1); // 탭을 오래 숨겼다 돌아와도 한 번에 멀리 가지 않게
  let ix = input.x, iz = input.z;
  const len = Math.hypot(ix, iz);
  if (len > 1) { ix /= len; iz /= len; } // 대각선이 더 빠르지 않게
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  let x = pos.x + (-sin * iz + cos * ix) * SPEED * dt;
  let z = pos.z + (-cos * iz - sin * ix) * SPEED * dt;
  x = Math.min(bounds.maxX, Math.max(bounds.minX, x));
  z = Math.min(bounds.maxZ, Math.max(bounds.minZ, z));
  for (const o of obstacles) {
    const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz);
    if (d < o.r) { // 원 안에 들어왔으면 가장자리로 밀어낸다
      const k = d === 0 ? 0 : o.r / d;
      x = d === 0 ? o.x : o.x + dx * k;
      z = d === 0 ? o.z + o.r : o.z + dz * k;
    }
  }
  return { x, z };
}
