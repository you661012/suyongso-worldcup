// 헬스장 기구: 실제 헬스장 사진(img/new의 n01, n11, n15, n18)을 보고 모양과 색을 따라 만들었다.
//   덤벨        둥근 검은 고무 머리, 옆면의 테와 노란 마개, 크롬 손잡이
//   덤벨 거치대  은색 옆틀에 앞으로 기운 3단 받침, 무게 순으로 줄지은 덤벨
//   파워랙      구멍 뚫린 빨간 기둥, 턱걸이 봉, 안전바, 원판 끼운 바벨, 원판 걸이, 벤치
//   머신        둥근 머리의 크림색 무게 탑(창 안에 무게 판), 연회색 관 뼈대, 적갈색 안장과 등받이
//   러닝머신     빨간 옆틀과 기둥, 검은 벨트, 계기판과 그 위의 화면
// 모든 기구는 바닥 가운데가 원점이고, 쓰는 사람이 서는 쪽이 +z다.
import * as THREE from "three";
import { add, paint } from "./build.js";

const shiny = (color, shininess = 40, specular = 0x333333) => new THREE.MeshPhongMaterial({ color, shininess, specular });
const M = {
  red: shiny(0xd3261f, 60, 0x552222), darkRed: shiny(0x9c1c18, 40),
  rubber: new THREE.MeshLambertMaterial({ color: 0x17181b }), ring: new THREE.MeshLambertMaterial({ color: 0x2f3237 }),
  dark: shiny(0x2a2c30, 20), black: shiny(0x0e0f11, 30),
  chrome: shiny(0xd5dadf, 120, 0xffffff), steel: shiny(0x9aa0a6, 60),
  cream: shiny(0xe8e4da, 30), frame: shiny(0xcfd2d4, 50), pad: shiny(0xb0503c, 25),
  yellow: shiny(0xf2c230, 30), blue: shiny(0x2456a6, 30),
  glass: new THREE.MeshPhongMaterial({ color: 0x1e2226, transparent: true, opacity: 0.5, shininess: 90 }),
  screen: new THREE.MeshBasicMaterial({ color: 0x4dff9a }), tv: new THREE.MeshBasicMaterial({ color: 0x6fb7e8 }),
};
// 여러 번 쓰는 도형은 한 번만 만들어 두고 크기만 바꿔 쓴다 (지름 2 × 높이 1짜리 원기둥, 한 변 1짜리 상자)
const CYL = new THREE.CylinderGeometry(1, 1, 1, 24), ROD = new THREE.CylinderGeometry(1, 1, 1, 10), BOX = new THREE.BoxGeometry(1, 1, 1);
const UP = new THREE.Vector3(0, 1, 0);

function box(parent, w, h, d, mat, x, y, z) { const m = add(parent, BOX, mat, x, y, z); m.scale.set(w, h, d); return m; }
// 두 점을 잇는 관
function tube(parent, r, from, to, mat) {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), m = add(parent, ROD, mat, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  m.scale.set(r, a.distanceTo(b), r);
  m.quaternion.setFromUnitVectors(UP, b.sub(a).normalize());
  return m;
}
// 축이 x 방향인 원판 (반지름 r, 두께 w)
function disc(parent, r, w, mat, x, y = 0, z = 0) { const m = add(parent, CYL, mat, x, y, z); m.scale.set(r, w, r); m.rotation.z = Math.PI / 2; return m; }

// ---------- 덤벨 ----------
// s: 크기 배율 (1이면 머리 지름 약 36cm). 축은 x 방향이고 가운데가 원점.
export function makeDumbbell(s = 1) {
  const g = new THREE.Group(), r = 0.18 * s, w = 0.12 * s, grip = 0.07;
  disc(g, 0.017, grip * 2 + 0.04, M.chrome, 0);                 // 손잡이
  for (const side of [-1, 1]) {
    const x = side * (grip + w / 2);
    disc(g, 0.03, 0.03, M.steel, side * (grip - 0.005));          // 손잡이와 머리 사이의 목
    disc(g, r, w, M.rubber, x);                                   // 고무 머리
    disc(g, r * 0.93, w * 0.86, M.rubber, x);                     // 모서리가 살짝 깎인 느낌
    disc(g, r * 0.74, w + 0.006, M.ring, x);                      // 옆면의 테 (숫자가 찍히는 자리)
    disc(g, r * 0.34, w + 0.014, M.yellow, x);                    // 가운데 노란 마개
  }
  return g;
}

// ---------- 덤벨 거치대 ----------
// 길이 6.8m(x 방향), 3단. 위로 갈수록 뒤로 물러나고 받침은 앞으로 기울어 있다. 가벼운 것부터 무게 순으로 놓인다.
export function makeDumbbellRack() {
  const g = new THREE.Group(), L = 6.8, tiers = [[0.36, 0.3], [0.78, 0.12], [1.2, -0.06]]; // [높이, 앞뒤 위치]
  for (const sx of [-L / 2 + 0.1, 0, L / 2 - 0.1]) {
    box(g, 0.09, 0.06, 1.05, M.steel, sx, 0.03, 0.05);                      // 바닥 발
    tube(g, 0.045, [sx, 0.03, -0.38], [sx, 1.5, -0.22], M.steel);           // 뒤 기둥
    for (const [y, z] of tiers) tube(g, 0.035, [sx, y + 0.06, -0.3], [sx, y - 0.07, z + 0.22], M.steel); // 받침 팔
  }
  let n = 0;
  for (const [y, z] of tiers) {
    for (const [dz, dy] of [[-0.11, 0.03], [0.11, -0.03]]) box(g, L, 0.035, 0.05, M.steel, 0, y + dy, z + dz); // 받침 레일 두 줄
    for (let i = 0; i < 10; i++, n++) {
      const s = 0.62 + n * 0.02, d = makeDumbbell(s);
      d.rotation.y = Math.PI / 2; // 손잡이가 앞뒤를 향한다 (앞에서 보면 둥근 머리가 보인다)
      d.position.set(-L / 2 + 0.42 + i * 0.66, y + 0.18 * s + 0.02, z);
      d.rotation.x = -0.25;
      g.add(d);
    }
  }
  return g;
}

// ---------- 파워랙 ----------
export function makePowerRack() {
  const g = new THREE.Group(), X = 0.6, Z = 0.65, H = 2.3;
  // 기둥의 구멍 무늬
  const holes = paint(16, 256, (c, w, h) => { c.fillStyle = "#d3261f"; c.fillRect(0, 0, w, h); c.fillStyle = "#3a0d0b"; for (let y = 8; y < h; y += 16) { c.beginPath(); c.arc(w / 2, y, 3, 0, 7); c.fill(); } });
  holes.wrapT = THREE.RepeatWrapping; holes.repeat.set(1, 3);
  const post = new THREE.MeshPhongMaterial({ map: holes, shininess: 60, specular: 0x552222 });
  for (const sx of [-X, X]) {
    for (const sz of [-Z, Z]) box(g, 0.08, H, 0.08, post, sx, H / 2, sz);     // 네 기둥
    box(g, 0.08, 0.08, Z * 2 + 0.5, M.red, sx, 0.04, 0);                     // 바닥 받침
    box(g, 0.08, 0.08, Z * 2 + 0.08, M.red, sx, H - 0.04, 0);                // 위 들보
    tube(g, 0.022, [sx * 0.87, 0.78, -Z], [sx * 0.87, 0.78, Z], M.chrome);   // 안전바
    box(g, 0.07, 0.13, 0.15, M.black, sx, 1.47, Z + 0.1);                    // 바벨 걸이
    box(g, 0.07, 0.05, 0.05, M.black, sx, 1.55, Z + 0.17);
  }
  for (const sz of [-Z, Z]) box(g, X * 2 + 0.08, 0.08, 0.08, M.red, 0, H - 0.04, sz);
  box(g, X * 2 + 0.08, 0.08, 0.08, M.red, 0, 0.04, -Z);
  tube(g, 0.018, [-X, H - 0.16, Z], [X, H - 0.16, Z], M.chrome);             // 턱걸이 봉
  box(g, 0.34, 0.1, 0.01, M.yellow, 0, H - 0.04, Z + 0.045);                 // 상표

  // 바벨: 가운데 봉, 굵은 끝, 색 원판과 조임쇠
  const by = 1.56, bz = Z + 0.1;
  disc(g, 0.014, 1.5, M.chrome, 0, by, bz);
  for (const side of [-1, 1]) {
    disc(g, 0.026, 0.42, M.chrome, side * 0.95, by, bz);
    disc(g, 0.04, 0.03, M.steel, side * 0.75, by, bz);
    [[0.225, M.red], [0.225, M.blue], [0.19, M.yellow]].forEach(([r, mat], i) => {
      const x = side * (0.795 + i * 0.058);
      disc(g, r, 0.05, mat, x, by, bz); disc(g, r * 0.62, 0.054, M.rubber, x, by, bz); disc(g, 0.06, 0.058, M.steel, x, by, bz);
    });
    disc(g, 0.04, 0.05, M.chrome, side * 0.985, by, bz);
    // 뒤 기둥의 원판 걸이
    for (const [y, count] of [[0.45, 3], [1.0, 2]]) {
      disc(g, 0.022, 0.3, M.chrome, side * (X + 0.17), y, -Z);
      for (let i = 0; i < count; i++) { const x = side * (X + 0.1 + i * 0.055); disc(g, 0.2, 0.045, M.rubber, x, y, -Z); disc(g, 0.07, 0.049, M.steel, x, y, -Z); }
    }
  }

  // 벤치: 빨간 다리에 검은 깔판
  box(g, 0.3, 0.08, 1.25, M.black, 0, 0.46, 0.05);
  box(g, 0.08, 0.06, 1.0, M.red, 0, 0.39, 0.05);
  for (const z of [-0.42, 0.52]) { box(g, 0.07, 0.36, 0.07, M.red, 0, 0.2, z); box(g, 0.5, 0.05, 0.07, M.red, 0, 0.025, z); }
  return g;
}

// ---------- 머신 ----------
// 뒤(-z)에 무게 탑, 앞(+z)에 안장. 양옆의 팔을 앞으로 미는 기구.
export function makeMachine() {
  const g = new THREE.Group(), tz = -0.72;
  // 무게 탑: 크림색 몸통에 둥근 머리, 앞쪽 창 안으로 무게 판이 보인다
  box(g, 0.58, 1.45, 0.32, M.cream, 0, 0.725, tz);
  const top = add(g, CYL, M.cream, 0, 1.45, tz); top.scale.set(0.29, 0.32, 0.29); top.rotation.x = Math.PI / 2;
  box(g, 0.34, 1.2, 0.012, M.black, 0, 0.78, tz + 0.162);
  for (let i = 0; i < 14; i++) box(g, 0.27, 0.05, 0.02, i === 4 ? M.steel : M.dark, 0, 0.26 + i * 0.065, tz + 0.17);
  disc(g, 0.012, 0.1, M.yellow, 0.1, 0.52, tz + 0.19);                        // 무게를 고르는 핀
  for (const sx of [-0.09, 0.09]) tube(g, 0.008, [sx, 0.2, tz + 0.175], [sx, 1.36, tz + 0.175], M.chrome); // 판이 오르내리는 길잡이 봉
  box(g, 0.34, 1.2, 0.012, M.glass, 0, 0.78, tz + 0.2);
  box(g, 0.24, 0.07, 0.012, M.yellow, 0, 1.5, tz + 0.165);                    // 상표

  // 연회색 관 뼈대
  for (const sx of [-0.32, 0.32]) tube(g, 0.04, [sx, 0.04, tz], [sx, 0.04, 0.85], M.frame);
  tube(g, 0.04, [-0.36, 0.04, 0.85], [0.36, 0.04, 0.85], M.frame);
  tube(g, 0.04, [-0.32, 0.04, 0.2], [0.32, 0.04, 0.2], M.frame);
  tube(g, 0.045, [0, 0.04, 0.2], [0, 0.44, 0.3], M.frame);                    // 안장 기둥
  tube(g, 0.045, [0, 0.04, -0.2], [0, 1.25, -0.12], M.frame);                 // 등받이 기둥
  // 적갈색 안장과 등받이
  const seat = add(g, new THREE.SphereGeometry(1, 18, 12), M.pad, 0, 0.5, 0.32); seat.scale.set(0.23, 0.07, 0.22);
  const back = add(g, new THREE.SphereGeometry(1, 18, 12), M.pad, 0, 0.98, -0.04); back.scale.set(0.19, 0.36, 0.06); back.rotation.x = -0.1;
  // 양옆의 팔과 검은 손잡이
  tube(g, 0.03, [-0.36, 1.4, tz + 0.05], [0.36, 1.4, tz + 0.05], M.chrome);
  for (const s of [-1, 1]) {
    tube(g, 0.036, [s * 0.36, 1.4, tz + 0.05], [s * 0.44, 1.2, 0.2], M.frame);
    tube(g, 0.036, [s * 0.44, 1.2, 0.2], [s * 0.4, 0.92, 0.3], M.frame);
    tube(g, 0.042, [s * 0.4, 0.92, 0.3], [s * 0.27, 0.9, 0.34], M.black);
  }
  // 발판
  const foot = box(g, 0.5, 0.03, 0.26, M.dark, 0, 0.12, 0.72); foot.rotation.x = 0.35;
  return g;
}

// ---------- 러닝머신 ----------
// 타는 사람은 -z 쪽(계기판)을 본다.
export function makeTreadmill() {
  const g = new THREE.Group();
  box(g, 0.86, 0.14, 1.95, M.dark, 0, 0.1, 0.1);                               // 몸체
  box(g, 0.52, 0.02, 1.6, M.black, 0, 0.18, 0.2);                              // 벨트
  for (let i = 0; i < 9; i++) box(g, 0.52, 0.004, 0.012, M.dark, 0, 0.192, -0.5 + i * 0.18); // 벨트의 결
  for (const sx of [-0.36, 0.36]) {
    box(g, 0.15, 0.05, 1.7, M.red, sx, 0.195, 0.18);                           // 빨간 옆 발판
    box(g, 0.06, 0.012, 1.5, M.dark, sx, 0.224, 0.18);                         // 미끄럼 방지 띠
    tube(g, 0.045, [sx, 0.15, -0.72], [sx * 1.02, 1.25, -0.55], M.red);        // 기둥
    tube(g, 0.034, [sx * 1.02, 1.1, -0.57], [sx * 1.02, 1.0, -0.05], M.red);   // 손잡이
    tube(g, 0.038, [sx * 1.02, 1.03, -0.25], [sx * 1.02, 1.0, -0.05], M.black);
    disc(g, 0.05, 0.1, M.black, sx * 0.72, 0.1, 1.05);                         // 뒤 굴대 덮개
  }
  // 앞 덮개(모터)와 빨간 띠
  const hood = box(g, 0.86, 0.2, 0.5, M.dark, 0, 0.24, -0.72); hood.rotation.x = 0.12;
  box(g, 0.87, 0.03, 0.5, M.red, 0, 0.2, -0.72);
  // 계기판과 그 위의 화면
  const dash = new THREE.Group(); dash.position.set(0, 1.28, -0.58); dash.rotation.x = -0.45;
  box(dash, 0.86, 0.34, 0.1, M.black, 0, 0, 0);
  box(dash, 0.4, 0.2, 0.01, M.screen, 0, 0.02, 0.055);
  for (const sx of [-0.31, 0.31]) box(dash, 0.14, 0.2, 0.01, M.dark, sx, 0.02, 0.055); // 양옆 버튼판
  box(dash, 0.5, 0.03, 0.03, M.red, 0, -0.14, 0.06);                           // 안전 줄 꽂는 곳
  g.add(dash);
  tube(g, 0.03, [0, 1.38, -0.66], [0, 1.72, -0.72], M.black);
  box(g, 0.6, 0.36, 0.05, M.black, 0, 1.86, -0.72);
  box(g, 0.54, 0.3, 0.01, M.tv, 0, 1.86, -0.693);
  return g;
}
