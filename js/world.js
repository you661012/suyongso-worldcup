// 세상을 만든다: 바닷속에 가라앉은 헬스장. 애민어가 장어라서 물속이고, 사진들이 전부 헬스장이라서 헬스장이다.
// 물빛과 햇살, 공기 방울, 물고기 떼, 해파리, 산호와 미역 사이에 고무 매트를 깔고
// 사진 속 물건들(덤벨 거치대, 빨간 파워랙, 회색 운동 기구, 러닝머신, 형광 이벤트 현수막)을 놓았다.
import * as THREE from "three";
import { makeLabel } from "./label.js";
import { makeWatcher } from "./watcher.js";

export const ROOM = { halfW: 16, halfD: 24 };  // 매트 크기의 절반(미터). 매트는 가로 32m × 세로 48m
export const ARENA = { x: 160, halfW: 12 };    // 경기장: 게임에 참가한 사람만 옮겨 가는 별도의 공간. 로비에서 멀어서 물안개에 가려 서로 안 보인다
export const WATCHER = { x: ARENA.x, z: 4 };   // 술래가 있는 자리 (경기장 안)
export const FINISH_Z = 6.5;                   // 결승선. 술래 바로 앞

// 게임에 참가하는 문. id는 js/games 안의 게임과 짝이 맞는다.
export const ZONES = [
  { id: "mugung", title: "애민어 꽃이 피었습니다", x: -4.5, z: 10, img: "img/watcher.png" },
];
export const ZONE_RADIUS = 2.2;

const RED = 0xd3261f, NEON = 0xd7f23a, STEEL = 0x8d949b, IRON = 0x1d1f23, YELLOW = 0xf2c230, MACHINE = 0xc9ccd0, SEAT = 0x8a3b3b;
const loader = new THREE.TextureLoader();
const lam = (color, flat = false) => new THREE.MeshLambertMaterial({ color, flatShading: flat });
const glow = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity === 1 });

// 도형 하나를 만들어 부모에 붙인다
function add(parent, geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
// 묶음 하나를 만들어 자리에 놓는다
function place(scene, x, z, ry = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z); g.rotation.y = ry;
  scene.add(g);
  return g;
}

// 사진 판. 사진을 못 불러오면 회색으로 남는다. h: 세로 크기, maxW: 가로가 이보다 넓으면 통째로 줄인다.
function board(src, h, maxW = Infinity, frame = NEON) {
  const mat = new THREE.MeshBasicMaterial({ color: 0x555555 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  add(mesh, new THREE.PlaneGeometry(1.06, 1.06), new THREE.MeshBasicMaterial({ color: frame, side: THREE.DoubleSide }), 0, 0, -0.02); // 테두리
  mesh.setImage = (s) => loader.load(s, (t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    mat.map?.dispose();
    mat.map = t; mat.color.set(0xffffff); mat.needsUpdate = true;
    const w = (h * t.image.width) / t.image.height, k = Math.min(1, maxW / w);
    mesh.scale.set(w * k, h * k, 1);
  }, undefined, () => {});
  mesh.scale.set(Math.min(h * 0.75, maxW), h, 1);
  mesh.setImage(src);
  return mesh;
}

// 캔버스에 그림을 그려 무늬로 쓴다. 글꼴이 늦게 불러와지면 한 번 더 그린다.
function paint(w, h, draw) {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const redraw = () => { draw(cv.getContext("2d"), w, h); tex.needsUpdate = true; };
  redraw();
  document.fonts?.load('40px "Black Han Sans"').then(redraw, () => {});
  return tex;
}

// ---------- 바다 ----------
// 돌려주는 함수를 매 프레임 부르면 햇살이 흔들리고 방울이 오르고 물고기가 돈다.
function buildSea(scene) {
  scene.fog = new THREE.Fog(0x0b5f7e, 16, 100);
  const water = paint(4, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#c9f6ff"); g.addColorStop(0.16, "#45bfe0"); g.addColorStop(0.42, "#0f7399");
    g.addColorStop(0.62, "#0b5f7e"); g.addColorStop(1, "#042433");
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  });
  add(scene, new THREE.SphereGeometry(260, 24, 16), new THREE.MeshBasicMaterial({ map: water, side: THREE.BackSide, fog: false }));
  scene.add(new THREE.HemisphereLight(0xc4f4ff, 0x0e4c5e, 2.1));
  const sun = new THREE.DirectionalLight(0xe4fbff, 1.5);
  sun.position.set(6, 30, 12);
  scene.add(sun);

  // 모래 바닥
  const sand = add(scene, new THREE.CircleGeometry(220, 48), lam(0xc8b98c), 0, -0.04, 0);
  sand.rotation.x = -Math.PI / 2;

  // 햇살, 방울, 해파리는 이 묶음에 넣어서 내가 있는 공간(로비 또는 경기장)으로 통째로 따라오게 한다
  const near = new THREE.Group();
  scene.add(near);

  // 수면에서 내려오는 햇살
  const rays = [[-9, 6], [7, 12], [-3, -6], [12, -2], [-13, 18], [3, 22], [0, 2]].map(([x, z], i) => {
    const ray = add(near, new THREE.ConeGeometry(3.5 + (i % 3), 46, 14, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xc9f6ff, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), x, 22, z);
    return ray;
  });

  // 공기 방울
  const N = 260, pos = new Float32Array(N * 3), speed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    pos.set([(Math.random() - 0.5) * 46, Math.random() * 14, -14 + Math.random() * 44], i * 3);
    speed[i] = 0.6 + Math.random() * 1.2;
  }
  const bubbleGeo = new THREE.BufferGeometry();
  bubbleGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const dot = paint(32, 32, (c) => { c.clearRect(0, 0, 32, 32); c.strokeStyle = "#fff"; c.lineWidth = 3; c.beginPath(); c.arc(16, 16, 11, 0, 7); c.stroke(); c.fillStyle = "rgba(255,255,255,0.8)"; c.beginPath(); c.arc(12, 11, 3, 0, 7); c.fill(); });
  near.add(new THREE.Points(bubbleGeo, new THREE.PointsMaterial({ map: dot, color: 0xe4fbff, size: 0.3, transparent: true, opacity: 0.85, depthWrite: false })));

  // 물고기 떼: 매트 둘레를 빙빙 돈다
  const FISH = 64, fishGeo = new THREE.ConeGeometry(0.22, 0.9, 5);
  fishGeo.rotateX(Math.PI / 2); fishGeo.scale(0.4, 1, 1);
  const fish = new THREE.InstancedMesh(fishGeo, new THREE.MeshLambertMaterial(), FISH);
  const school = Array.from({ length: FISH }, (_, i) => ({ r: 19 + (i % 8) * 1.4 + Math.random(), y: 3 + (i % 5) * 1.6 + Math.random(), v: (0.12 + (i % 4) * 0.03) * (i % 2 ? 1 : -1), a: Math.random() * 6.28 }));
  const tint = new THREE.Color();
  school.forEach((_, i) => fish.setColorAt(i, tint.set([0xff8a3d, 0xffd23f, 0xff5d73, 0x9be7ff][i % 4])));
  scene.add(fish);
  const dummy = new THREE.Object3D();

  // 해파리: 은은하게 빛나며 오르내린다
  const jellies = [[-11, 8, 16], [10, 9, 12], [-6, 10, -4], [12, 7.5, -6], [0, 11, 14], [-14, 9, 2], [6, 8.5, 20], [15, 10, 20], [-3, 9, 24]].map(([x, y, z], i) => {
    const color = [0xff9ecb, 0xc8a2ff, 0x9be7ff][i % 3];
    const g = new THREE.Group();
    add(g, new THREE.SphereGeometry(0.9, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), glow(color, 0.55));
    add(g, new THREE.SphereGeometry(0.45, 12, 8), glow(0xffffff, 0.5), 0, 0.2, 0);
    for (let k = 0; k < 5; k++) add(g, new THREE.CylinderGeometry(0.03, 0.01, 1.6 + (k % 2) * 0.5, 4), glow(color, 0.6), Math.cos(k * 1.26) * 0.5, -0.9, Math.sin(k * 1.26) * 0.5);
    g.position.set(x, y, z);
    near.add(g);
    return { g, y, phase: i * 1.3 };
  });

  // 멀리 지나가는 고래
  const whale = new THREE.Group();
  const dark = new THREE.MeshBasicMaterial({ color: 0x08384e });
  const body = add(whale, new THREE.CapsuleGeometry(4, 15, 6, 14), dark); body.rotation.z = Math.PI / 2;
  const tail = add(whale, new THREE.ConeGeometry(3.6, 6, 4), dark, -12.5, 0, 0); tail.rotation.z = -Math.PI / 2; tail.scale.z = 0.25;
  scene.add(whale);

  // 미역, 산호, 바위: 매트 바깥을 두른다
  const weeds = [];
  for (let i = 0; i < 46; i++) {
    const side = i % 4, along = (i * 7.3) % 1;
    const x = side < 2 ? (side ? 1 : -1) * (19 + ((i * 3) % 5)) : -18 + along * 36;
    const z = side < 2 ? -14 + along * 44 : side === 2 ? 28 + ((i * 3) % 5) : -16 - ((i * 3) % 4);
    const h = 3 + ((i * 5) % 4);
    const weed = add(scene, new THREE.ConeGeometry(0.28, h, 5), lam(i % 3 ? 0x2fa36b : 0x1f7f5c, true), x, h / 2, z);
    weed.geometry.translate(0, h / 2, 0); weed.position.y = 0; // 밑동을 축으로 흔들리게
    weeds.push(weed);
  }
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2, r = 30 + ((i * 5) % 7) - Math.abs(Math.sin(a)) * 4, x = Math.cos(a) * (r * 0.75), z = 6 + Math.sin(a) * r;
    if (i % 3 === 0) add(scene, new THREE.DodecahedronGeometry(1.4 + (i % 4) * 0.5, 0), lam(0x4d6470, true), x, 0.5, z);
    else {
      const color = [0xff7a8a, 0xffa94d, 0xb68cff, 0xff9ecb][i % 4];
      for (let k = 0; k < 4; k++) add(scene, new THREE.IcosahedronGeometry(0.6 + ((i + k) % 3) * 0.35, 0), lam(color, true), x + Math.cos(k * 1.7) * 0.9, 0.5 + k * 0.45, z + Math.sin(k * 1.7) * 0.9);
    }
  }

  const update = (dt, t) => {
    rays.forEach((ray, i) => { ray.rotation.z = Math.sin(t * 0.25 + i) * 0.07; ray.material.opacity = 0.05 + (Math.sin(t * 0.6 + i * 2) + 1) * 0.025; });
    for (let i = 0; i < N; i++) {
      pos[i * 3] += Math.sin(t * 1.4 + i) * dt * 0.3;
      pos[i * 3 + 1] += speed[i] * dt;
      if (pos[i * 3 + 1] > 14) { pos[i * 3 + 1] = 0; pos[i * 3] = (Math.random() - 0.5) * 46; }
    }
    bubbleGeo.attributes.position.needsUpdate = true;
    school.forEach((f, i) => {
      f.a += f.v * dt;
      dummy.position.set(Math.cos(f.a) * f.r, f.y + Math.sin(t + i) * 0.3, 5 + Math.sin(f.a) * f.r * 1.25);
      dummy.rotation.set(0, -f.a + (f.v > 0 ? Math.PI : 0) + Math.sin(t * 6 + i) * 0.15, 0);
      dummy.updateMatrix();
      fish.setMatrixAt(i, dummy.matrix);
    });
    fish.instanceMatrix.needsUpdate = true;
    for (const j of jellies) { j.g.position.y = j.y + Math.sin(t * 0.7 + j.phase) * 0.8; j.g.scale.y = 1 + Math.sin(t * 2 + j.phase) * 0.12; }
    const wa = t * 0.03;
    whale.position.set(Math.cos(wa) * 75, 20, Math.sin(wa) * 75); whale.rotation.y = -wa - Math.PI / 2;
    weeds.forEach((w, i) => { w.rotation.z = Math.sin(t * 0.9 + i) * 0.18; w.rotation.x = Math.cos(t * 0.7 + i * 2) * 0.1; });
  };
  return { near, update };
}

// ---------- 헬스장 물건 (사진에서 따온 것들) ----------
function buildGym(scene, obstacles) {
  const { halfW: W, halfD: D } = ROOM;
  // 고무 매트 바닥
  const rubber = paint(128, 128, (c, w, h) => {
    c.fillStyle = "#24272c"; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) { c.fillStyle = ["#3a3f47", "#4b515a", "#6b7078", "#8a7a3a"][i % 4]; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  });
  rubber.wrapS = rubber.wrapT = THREE.RepeatWrapping; rubber.repeat.set(26, 39);
  const mat = add(scene, new THREE.PlaneGeometry(W * 2 + 1.4, D * 2 + 1.4), new THREE.MeshLambertMaterial({ map: rubber }));
  mat.rotation.x = -Math.PI / 2;

  // 덤벨 거치대: 2단 선반에 노란 마개가 달린 검은 덤벨이 줄지어 있다
  const headGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.5, 14), capGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.52, 10);
  headGeo.rotateX(Math.PI / 2); capGeo.rotateX(Math.PI / 2);
  const dumbbellRack = (x, z, ry) => {
    const g = place(scene, x, z, ry);
    for (const sx of [-3.4, 3.4]) add(g, new THREE.BoxGeometry(0.12, 1.5, 0.6), lam(STEEL), sx, 0.75, 0);
    [0.62, 1.22].forEach((y, tier) => {
      const shelf = add(g, new THREE.BoxGeometry(6.9, 0.08, 0.55), lam(STEEL), 0, y, tier ? -0.1 : 0.1);
      shelf.rotation.x = 0.25;
      for (let i = 0; i < 8; i++) {
        const s = 0.75 + i * 0.05 + tier * 0.1, dx = -3 + i * 0.86;
        const head = add(g, headGeo, lam(IRON), dx, y + 0.24, tier ? -0.1 : 0.1); head.scale.set(s, s, 1);
        const cap = add(g, capGeo, lam(YELLOW), dx, y + 0.24, tier ? -0.1 : 0.1); cap.scale.set(s, s, 1);
      }
    });
    obstacles.push({ x, z: z - 2, r: 1.3 }, { x, z: z + 2, r: 1.3 }, { x, z, r: 1.3 });
  };
  dumbbellRack(-W + 1, 16, Math.PI / 2); dumbbellRack(W - 1, 16, -Math.PI / 2);
  dumbbellRack(-W + 1, -3, Math.PI / 2); dumbbellRack(W - 1, -3, -Math.PI / 2);

  // 빨간 파워랙: 네 기둥과 들보, 바벨
  const powerRack = (x, z, ry) => {
    const g = place(scene, x, z, ry), red = lam(RED);
    for (const sx of [-0.9, 0.9]) for (const sz of [-0.8, 0.8]) add(g, new THREE.BoxGeometry(0.16, 3.2, 0.16), red, sx, 1.6, sz);
    for (const sz of [-0.8, 0.8]) add(g, new THREE.BoxGeometry(1.96, 0.16, 0.16), red, 0, 3.12, sz);
    for (const sx of [-0.9, 0.9]) add(g, new THREE.BoxGeometry(0.16, 0.16, 1.76), red, sx, 3.12, 0);
    const bar = add(g, new THREE.CylinderGeometry(0.04, 0.04, 3, 8), lam(STEEL), 0, 1.5, 0.8); bar.rotation.z = Math.PI / 2;
    for (const sx of [-1.25, 1.25]) { const p = add(g, new THREE.CylinderGeometry(0.42, 0.42, 0.16, 18), lam(IRON), sx, 1.5, 0.8); p.rotation.z = Math.PI / 2; }
    obstacles.push({ x, z, r: 1.5 });
  };
  powerRack(-11, -7.2, 0); powerRack(11, -7.2, 0);

  // 회색 운동 기구: 몸통에 노란 상표, 자주색 안장, 손잡이
  const machine = (x, z, ry) => {
    const g = place(scene, x, z, ry);
    add(g, new THREE.BoxGeometry(1.15, 2, 0.5), lam(MACHINE), 0, 1, -0.5);
    add(g, new THREE.BoxGeometry(0.75, 0.17, 0.03), lam(YELLOW), 0, 1.72, -0.24);
    add(g, new THREE.BoxGeometry(0.14, 1.1, 0.03), lam(IRON), 0.3, 0.95, -0.24); // 무게 눈금
    add(g, new THREE.CylinderGeometry(0.06, 0.06, 0.5, 8), lam(STEEL), 0, 0.25, 0.4);
    add(g, new THREE.CylinderGeometry(0.3, 0.26, 0.16, 16), lam(SEAT), 0, 0.56, 0.4);
    for (const sx of [-0.45, 0.45]) { const arm = add(g, new THREE.CylinderGeometry(0.05, 0.05, 1.2, 8), lam(MACHINE), sx, 1.05, 0.05); arm.rotation.x = 0.9; }
    obstacles.push({ x, z, r: 1 });
  };
  machine(-W + 1.4, 5, Math.PI / 2); machine(-W + 1.4, 8.4, Math.PI / 2); machine(W - 1.4, 5, -Math.PI / 2); machine(W - 1.4, 8.4, -Math.PI / 2);

  // 러닝머신 한 줄: 검은 몸체에 빨간 옆띠, 초록 화면
  for (let i = 0; i < 6; i++) {
    const g = place(scene, -6.5 + i * 2.6, -10.4);
    add(g, new THREE.BoxGeometry(0.95, 0.24, 2.1), lam(IRON), 0, 0.12, 0);
    for (const sx of [-0.52, 0.52]) add(g, new THREE.BoxGeometry(0.1, 0.16, 2.1), lam(RED), sx, 0.2, 0);
    for (const sx of [-0.45, 0.45]) { const up = add(g, new THREE.CylinderGeometry(0.04, 0.04, 1.4, 6), lam(STEEL), sx, 0.85, -0.8); up.rotation.x = -0.2; }
    add(g, new THREE.BoxGeometry(1, 0.5, 0.12), lam(IRON), 0, 1.6, -0.95);
    add(g, new THREE.PlaneGeometry(0.7, 0.32), glow(0x4dff9a), 0, 1.6, -0.88);
  }

  // 뒤쪽 거울 벽과 형광 이벤트 현수막
  add(scene, new THREE.PlaneGeometry(W * 2 + 2, 6.5), glow(0x9fdcec, 0.28), 0, 3.25, -12.4);
  for (let x = -W; x <= W; x += 4) add(scene, new THREE.BoxGeometry(0.08, 6.5, 0.08), lam(STEEL), x, 3.25, -12.4);
  const banner = paint(1024, 256, (c, w, h) => {
    c.fillStyle = "#14161a"; c.fillRect(0, 0, w, h);
    c.fillStyle = "#d7f23a"; c.fillRect(0, h - 70, w, 70); c.fillRect(600, 22, 400, 150);
    c.textBaseline = "middle";
    c.fillStyle = "#d7f23a"; c.font = '64px "Black Han Sans", sans-serif'; c.fillText("3주년", 30, 62);
    c.fillStyle = "#ffffff"; c.font = '82px "Black Han Sans", sans-serif'; c.fillText("감사 이벤트", 30, 138);
    c.fillStyle = "#d7f23a"; c.font = '120px "Black Han Sans", sans-serif'; c.fillText("1+1", 400, 96);
    c.fillStyle = "#14161a"; c.font = '36px "Black Han Sans", sans-serif';
    c.fillText("헬스 회원권 3개월+3개월", 618, 62); c.fillText("산소통·아가미 별도", 618, 122);
    c.font = '40px "Black Han Sans", sans-serif'; c.fillText("심해 애민어짐 · 수심 3,396m · 선착순 장어 30마리", 30, h - 33);
  });
  add(scene, new THREE.PlaneGeometry(17, 4.25), new THREE.MeshBasicMaterial({ map: banner }), 0, 9, -12.3);
  for (const x of [-8.2, 8.2]) add(scene, new THREE.CylinderGeometry(0.07, 0.07, 11.2, 6), lam(STEEL), x, 5.6, -12.35);
  // 거울에 붙은 포스터 두 장
  for (const [src, x] of [["img/frame1.jpg", -10.5], ["img/pet5.jpg", 10.5]]) { const p = board(src, 2.6, 5); p.position.set(x, 3.6, -12.3); scene.add(p); }
}

// 사진 게시판: 쇠기둥 둘 사이에 사진을 걸고 형광 띠를 얹는다. group의 +z 쪽이 앞.
function signboard(scene, picture, w, h, x, z, ry) {
  const g = place(scene, x, z, ry);
  for (const sx of [-w / 2 - 0.2, w / 2 + 0.2]) add(g, new THREE.CylinderGeometry(0.08, 0.08, h + 1.6, 8), lam(STEEL), sx, (h + 1.6) / 2, 0);
  add(g, new THREE.BoxGeometry(w + 0.9, 0.16, 0.2), glow(NEON), 0, h + 1.5, 0);
  picture.position.set(0, 0.9 + h / 2, 0.05);
  g.add(picture);
}

// ---------- 경기장 ----------
// "애민어 꽃이 피었습니다"를 하는 별도의 공간: 가라앉은 수영장. 로비와 같은 바다에 있지만 멀리 떨어져 있다.
function buildArena(scene, obstacles) {
  const g = place(scene, ARENA.x, 0), W = ARENA.halfW;
  // 타일 바닥 (z -3 ~ 25)
  const tile = paint(64, 64, (c, w, h) => { c.fillStyle = "#1c6f8c"; c.fillRect(0, 0, w, h); c.strokeStyle = "#7fd6ea"; c.lineWidth = 3; c.strokeRect(0, 0, w, h); });
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.repeat.set(W, 14);
  const floor = add(g, new THREE.PlaneGeometry(W * 2, 28), new THREE.MeshLambertMaterial({ map: tile }), 0, 0.01, 11);
  floor.rotation.x = -Math.PI / 2;
  const stripe = (color, w, d, x, z) => { const m = add(g, new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color }), x, 0.03, z); m.rotation.x = -Math.PI / 2; };
  // 레인 줄, 출발선(흰색), 결승선(형광)
  for (let x = -8; x <= 8; x += 4) stripe(0x0d3b4d, 0.14, 21 - FINISH_Z, x, (21 + FINISH_Z) / 2);
  stripe(0xffffff, W * 2, 0.18, 0, 21);
  stripe(NEON, W * 2, 0.25, 0, FINISH_Z);

  // 수영장 턱과 그 위의 형광 띠, 결승선 위에 걸친 빨간 문틀
  for (const sx of [-1, 1]) {
    add(g, new THREE.BoxGeometry(0.6, 0.9, 28), lam(0xe9eef0), sx * (W + 0.3), 0.45, 11);
    add(g, new THREE.BoxGeometry(0.2, 0.08, 28), glow(NEON), sx * (W + 0.3), 0.94, 11);
    add(g, new THREE.BoxGeometry(0.24, 5, 0.24), lam(RED), sx * (W + 0.3), 2.5, FINISH_Z);
  }
  add(g, new THREE.BoxGeometry(W * 2 + 0.84, 0.24, 0.24), lam(RED), 0, 5, FINISH_Z);
  add(g, new THREE.BoxGeometry(W * 2 + 0.84, 0.1, 0.3), glow(NEON), 0, 5.2, FINISH_Z);

  // 술래 뒤의 벽과 안내 현수막
  add(g, new THREE.BoxGeometry(W * 2 + 1.2, 0.9, 0.6), lam(0xe9eef0), 0, 0.45, -3.3);
  const banner = paint(1024, 256, (c, w, h) => {
    c.fillStyle = "#14161a"; c.fillRect(0, 0, w, h);
    c.fillStyle = "#d7f23a"; c.fillRect(0, h - 70, w, 70);
    c.textBaseline = "middle"; c.textAlign = "center";
    c.fillStyle = "#d7f23a"; c.font = '110px "Black Han Sans", sans-serif'; c.fillText("애민어 꽃이 피었습니다", w / 2, 96);
    c.fillStyle = "#14161a"; c.font = '40px "Black Han Sans", sans-serif'; c.fillText("돌아볼 때 움직이면 출발선으로 · 형광 줄을 먼저 넘으면 우승", w / 2, h - 33);
  });
  add(g, new THREE.PlaneGeometry(16, 4), new THREE.MeshBasicMaterial({ map: banner }), 0, 9.6, -3.2);
  for (const x of [-7.7, 7.7]) add(g, new THREE.CylinderGeometry(0.07, 0.07, 11.6, 6), lam(STEEL), x, 5.8, -3.25);

  // 턱 바깥의 미역과 산호
  for (let i = 0; i < 22; i++) {
    const x = (i % 2 ? 1 : -1) * (W + 2 + ((i * 3) % 4)), z = -4 + ((i * 5.3) % 30), h = 3 + ((i * 5) % 4);
    if (i % 3) add(g, new THREE.ConeGeometry(0.28, h, 5), lam(i % 2 ? 0x2fa36b : 0x1f7f5c, true), x, h / 2, z);
    else add(g, new THREE.IcosahedronGeometry(1 + (i % 4) * 0.3, 0), lam([0xff7a8a, 0xffa94d, 0xb68cff, 0xff9ecb][i % 4], true), x, 0.8, z);
  }

  // 술래 덤벨맨 (모양과 움직임은 watcher.js)과 그 그림자, 돌아볼 때 켜지는 붉은 조명
  const watcher = makeWatcher();
  watcher.group.position.set(0, 0, WATCHER.z); g.add(watcher.group);
  const shadow = add(g, new THREE.CircleGeometry(1.5, 32), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3 }), 0, 0.035, WATCHER.z);
  shadow.rotation.x = -Math.PI / 2;
  obstacles.push({ x: WATCHER.x, z: WATCHER.z, r: 1.4 });
  const glare = new THREE.PointLight(0xff2a1a, 0, 45);
  glare.position.set(0, 5, 9); g.add(glare);
  return { watcher, glare };
}

export function buildWorld(scene) {
  const { halfW: W, halfD: D } = ROOM;
  const obstacles = [], arenaObstacles = [];
  const sea = buildSea(scene);
  buildGym(scene, obstacles);
  const { watcher, glare } = buildArena(scene, arenaObstacles);

  // 가운데 원판 단상과 애민어 (애민어 판은 항상 보는 사람 쪽을 향한다)
  add(scene, new THREE.CylinderGeometry(2.6, 2.6, 0.32, 36), lam(IRON), 0, 0.16, 0);
  add(scene, new THREE.CylinderGeometry(2.2, 2.2, 0.3, 36), lam(0x2b2e34), 0, 0.47, 0);
  add(scene, new THREE.CylinderGeometry(1.1, 1.1, 0.34, 24), lam(YELLOW), 0, 0.49, 0);
  obstacles.push({ x: 0, z: 0, r: 2.9 });
  const pet = board("img/pet1.jpg", 3, 4.2);
  pet.position.y = 2.5; scene.add(pet);
  const petName = makeLabel("아기 애민어", { height: 0.5, color: "#d7f23a" });
  petName.position.y = 4.4; scene.add(petName);
  const halo = new THREE.PointLight(0xe4fbff, 40, 18);
  halo.position.set(0, 6, 2); scene.add(halo);

  // 사진 게시판: [사진, 세로, x, z, 바라보는 방향]
  const signs = [
    ["img/frame2.jpg", 2.2, -W + 0.6, 11.6, Math.PI / 2],
    ["img/frame5.jpg", 2.6, -W + 0.6, 21, Math.PI / 2],
    ["img/frame3.jpg", 2.6, W - 0.6, 21, -Math.PI / 2],
    ["img/frame4.jpg", 1.9, -W + 0.6, 1, Math.PI / 2],
  ];
  for (const [src, h, x, z, ry] of signs) signboard(scene, board(src, h, 3.4), 3.4, h, x, z, ry);

  // TV 게시판: 영상을 소리 없이 반복 재생
  const video = document.createElement("video");
  video.src = "img/tv.mp4"; video.muted = true; video.loop = true; video.playsInline = true; video.preload = "auto";
  const vtex = new THREE.VideoTexture(video); vtex.colorSpace = THREE.SRGBColorSpace;
  const tv = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 3), new THREE.MeshBasicMaterial({ map: vtex }));
  add(tv, new THREE.PlaneGeometry(1.9, 3.2), new THREE.MeshBasicMaterial({ color: 0x111111, side: THREE.DoubleSide }), 0, 0, -0.02);
  signboard(scene, tv, 1.9, 3, W - 0.6, 11.6, -Math.PI / 2);

  // 이달의 회원: 원판 받침 위에 사진 판, 매트 가운데를 바라본다
  const spots = [[W - 0.9, 1], [-13, 21.6], [13, 21.6], [-9, 22.6], [9, 22.6], [-13.6, -9], [13.6, -9], [-5, 22.9], [5, 22.9], [0, 23]];
  spots.forEach(([x, z], i) => {
    const g = new THREE.Group();
    add(g, new THREE.CylinderGeometry(0.62, 0.62, 0.22, 20), lam(IRON), 0, 0.11, 0);
    add(g, new THREE.CylinderGeometry(0.5, 0.5, 0.2, 20), lam(0x2b2e34), 0, 0.32, 0);
    add(g, new THREE.CylinderGeometry(0.22, 0.22, 0.22, 14), lam(YELLOW), 0, 0.33, 0);
    const s = board(`img/statue${i + 1}.jpg`, 1.9);
    s.position.y = 1.5; g.add(s);
    g.position.set(x, 0, z); g.lookAt(0, 0, 8); scene.add(g);
    obstacles.push({ x, z, r: 0.9 });
  });

  // 게임 참가 문: 빨간 랙 틀에 형광 띠, 사진, 이름표, 바닥의 형광 원
  const zones = ZONES.map((z) => {
    const g = new THREE.Group();
    for (const sx of [-1.6, 1.6]) add(g, new THREE.BoxGeometry(0.2, 3.4, 0.2), lam(RED), sx, 1.7, -0.9);
    add(g, new THREE.BoxGeometry(3.4, 0.2, 0.2), lam(RED), 0, 3.3, -0.9);
    add(g, new THREE.BoxGeometry(3.9, 0.14, 0.3), glow(NEON), 0, 3.52, -0.9);
    const pic = board(z.img, 1.9, 2.7); pic.position.set(0, 1.9, -0.95); g.add(pic);
    const title = makeLabel(z.title, { height: 0.5, color: "#d7f23a" }); title.position.set(0, 4.2, -0.9); g.add(title);
    const count = makeLabel("참가자 없음", { height: 0.34 }); count.position.set(0, 0.55, -0.6); g.add(count);
    const ring = add(g, new THREE.RingGeometry(ZONE_RADIUS - 0.18, ZONE_RADIUS, 48), new THREE.MeshBasicMaterial({ color: NEON, transparent: true, opacity: 0.6, side: THREE.DoubleSide }), 0, 0.03, 0);
    ring.rotation.x = -Math.PI / 2;
    g.position.set(z.x, 0, z.z);
    g.rotation.y = Math.atan2(-z.x, 16 - z.z); // 들어온 사람이 서 있는 쪽을 바라보게
    scene.add(g);
    let shown = -1;
    return { ...z, ring, setCount(n) { if (n !== shown) { shown = n; count.setText(n ? `${n}명 참가 중` : "참가자 없음"); } } };
  });

  // 공간마다 걸어 다닐 수 있는 범위(bounds), 장애물, 카메라가 갈 수 있는 범위(cam)가 따로 있다. id는 게임 id와 같다.
  const A = ARENA.x, AW = ARENA.halfW;
  const AREAS = {
    lobby: { x: 0, bounds: { minX: -W + 0.6, maxX: W - 0.6, minZ: -8.8, maxZ: D - 0.6 }, obstacles, // 뒤쪽은 러닝머신 앞까지
      cam: { minX: -21, maxX: 21, minZ: -11.2, maxZ: 29 } },                                      // 뒤쪽 거울 벽은 못 넘는다
    mugung: { x: A, bounds: { minX: A - AW + 0.6, maxX: A + AW - 0.6, minZ: -2.4, maxZ: 24.4 }, obstacles: arenaObstacles,
      cam: { minX: A - AW - 5, maxX: A + AW + 5, minZ: -2.6, maxZ: 30 } },
  };
  let area = AREAS.lobby;

  let t = 0, watching = null;
  return {
    get bounds() { return area.bounds; },
    get obstacles() { return area.obstacles; },
    get cam() { return area.cam; },
    // 내가 있는 공간을 바꾼다: "lobby" 또는 게임 id
    setArea(id) { area = AREAS[id]; sea.near.position.x = area.x; },
    zones,
    setPet(stage) { pet.setImage(stage.img); petName.setText(stage.name); },
    startVideo() { video.play().catch(() => {}); },
    // true: 술래가 노려본다 / false: 등을 돌린다 / null: 평소
    setWatching(w) { watching = w; },
    update(dt, camera) {
      t += dt;
      pet.rotation.y = Math.atan2(camera.position.x - pet.position.x, camera.position.z - pet.position.z);
      pet.position.y = 2.5 + Math.sin(t * 1.5) * 0.08; // 물속이라 둥실
      watcher.update(dt, watching, t);
      glare.intensity = watching === true ? 140 : 0;
      sea.update(dt, t);
      for (const z of zones) z.ring.material.opacity = 0.45 + Math.sin(t * 3) * 0.2;
    },
  };
}
