// 캐릭터: 모양 만들기, 키보드·조이스틱·끌기 입력 받기, 걷기와 따라가는 카메라.
import * as THREE from "three";
import { stepPosition } from "./move.js";
import { makeLabel } from "./label.js";

// 캡슐 몸통 + 둥근 머리 + 목에 두른 수건 + 닉네임 표지
export function makeAvatar({ name, color }) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.6, 6, 14), new THREE.MeshLambertMaterial({ color }));
  body.position.y = 0.66;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 14), new THREE.MeshLambertMaterial({ color: 0xf1c9a5 }));
  head.position.y = 1.5;
  const towel = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.09, 8, 18), new THREE.MeshLambertMaterial({ color: 0xbdbdbd }));
  towel.rotation.x = Math.PI / 2; towel.position.y = 1.2;
  // 어느 쪽이 앞인지 보이게 눈 두 개 (+z가 앞)
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1a1208 });
  for (const sx of [-0.11, 0.11]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), eyeMat);
    eye.position.set(sx, 1.54, 0.27); g.add(eye);
  }
  // 물속이라 머리에 공기 방울 헬멧을 쓴다
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.43, 18, 14), new THREE.MeshBasicMaterial({ color: 0xe4fbff, transparent: true, opacity: 0.22, depthWrite: false })).translateY(1.5));
  // 발밑 그림자
  const shade = new THREE.Mesh(new THREE.CircleGeometry(0.45, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28 }));
  shade.rotation.x = -Math.PI / 2; shade.position.y = 0.03;
  g.add(shade);
  const label = makeLabel(name, { height: 0.3 });
  label.position.y = 2.05;
  g.add(body, head, towel, label);
  g.setName = (n) => label.setText(n);
  return g;
}

// 입력을 모은다. move는 화면 기준(x 오른쪽, z 앞), takeLook()은 끌어서 돌린 양, takeZoom()은 두 손가락이나 휠로 당기고 민 양.
export function createInput(canvas, stickEl) {
  const keys = new Set(), stick = { x: 0, z: 0 };
  let look = 0, zoom = 0, turnBtn = 0;
  const fingers = new Map(); // 화면에 닿아 있는 손가락(또는 마우스)들의 위치
  const input = {
    enabled: true,
    get move() {
      if (!input.enabled) return { x: 0, z: 0 };
      const k = (...codes) => (codes.some((c) => keys.has(c)) ? 1 : 0);
      return {
        x: k("KeyD", "ArrowRight") - k("KeyA", "ArrowLeft") + stick.x,
        z: k("KeyW", "ArrowUp") - k("KeyS", "ArrowDown") + stick.z,
      };
    },
    takeLook() { const v = look; look = 0; return v; },
    takeZoom() { const v = zoom; zoom = 0; return v; },
    // Q·E 키나 화면의 회전 버튼을 누르고 있으면 +1(왼쪽) 또는 -1(오른쪽)
    get turn() { return input.enabled ? (keys.has("KeyQ") ? 1 : 0) - (keys.has("KeyE") ? 1 : 0) + turnBtn : 0; },
    setTurn(v) { turnBtn = v; },
  };

  addEventListener("keydown", (e) => { if (e.target.tagName !== "INPUT") keys.add(e.code); });
  addEventListener("keyup", (e) => keys.delete(e.code));
  addEventListener("blur", () => keys.clear());

  // 화면을 한 손가락으로 끌면 시점이 좌우로 돌고, 두 손가락을 벌리거나 오므리면 카메라가 가까워지거나 멀어진다
  const gap = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  canvas.addEventListener("pointerdown", (e) => { fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => {
    const f = fingers.get(e.pointerId);
    if (!f || !input.enabled) return;
    if (fingers.size >= 2) {
      const before = gap();
      f.x = e.clientX; f.y = e.clientY;
      zoom += (before - gap()) * 0.03; // 오므리면 멀어진다
      return;
    }
    // 마우스는 끄는 쪽으로, 손가락은 그 반대로 돈다
    look -= (e.clientX - f.x) * 0.006 * (e.pointerType === "touch" ? -1 : 1);
    f.x = e.clientX; f.y = e.clientY;
  });
  const endDrag = (e) => fingers.delete(e.pointerId);
  canvas.addEventListener("pointerup", endDrag); canvas.addEventListener("pointercancel", endDrag);
  canvas.addEventListener("wheel", (e) => { zoom += e.deltaY * 0.005; }, { passive: true }); // 컴퓨터는 휠로

  // 조이스틱: 가운데에서 끈 만큼이 입력
  const knob = stickEl.firstElementChild;
  let stickId = null;
  const moveStick = (e) => {
    const r = stickEl.getBoundingClientRect(), half = r.width / 2;
    let x = (e.clientX - r.left - half) / half, y = (e.clientY - r.top - half) / half;
    const len = Math.hypot(x, y); if (len > 1) { x /= len; y /= len; }
    stick.x = x; stick.z = -y;
    knob.style.transform = `translate(${x * half * 0.6}px, ${y * half * 0.6}px)`;
  };
  stickEl.addEventListener("pointerdown", (e) => { stickId = e.pointerId; stickEl.setPointerCapture(e.pointerId); moveStick(e); });
  stickEl.addEventListener("pointermove", (e) => { if (e.pointerId === stickId) moveStick(e); });
  const endStick = (e) => { if (e.pointerId !== stickId) return; stickId = null; stick.x = stick.z = 0; knob.style.transform = ""; };
  stickEl.addEventListener("pointerup", endStick); stickEl.addEventListener("pointercancel", endStick);
  return input;
}

// 각도를 가까운 쪽으로 조금씩 돌린다
const turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

export function createPlayer(scene, info) {
  const group = makeAvatar(info);
  scene.add(group);
  const player = {
    group,
    pos: { x: 0, z: 16 },
    yaw: 0,       // 카메라가 보는 방향
    facing: Math.PI, // 몸이 보는 방향 (처음엔 애민어 쪽)
    speed: 1,        // 걷는 속도 배율 (게임이 느리게 만들 때 쓴다)
    locked: false,   // true면 못 움직인다
    camDist: 5,      // 카메라가 뒤로 떨어진 거리(미터). 두 손가락이나 휠로 3.5~12m 사이에서 바꾼다
    // 순간 이동. 애민어 쪽을 보게 한다.
    teleport(x, z) { player.pos = { x, z }; player.yaw = 0; player.facing = Math.PI; },
    update(dt, input, camera, world) {
      player.yaw += input.takeLook() + input.turn * dt * 2.4;
      player.camDist = Math.min(12, Math.max(3.5, player.camDist + input.takeZoom()));
      const raw = input.move, k = player.locked ? 0 : player.speed / Math.max(1, Math.hypot(raw.x, raw.z));
      const m = { x: raw.x * k, z: raw.z * k }, before = player.pos;
      player.pos = stepPosition(before, m, player.yaw, dt, world.bounds, world.obstacles);
      const dx = player.pos.x - before.x, dz = player.pos.z - before.z, moving = Math.hypot(dx, dz) > 1e-4;
      if (moving) player.facing = turnTo(player.facing, Math.atan2(dx, dz), Math.min(1, dt * 12));
      group.position.set(player.pos.x, moving ? Math.abs(Math.sin(performance.now() / 90)) * 0.08 : 0, player.pos.z);
      group.rotation.y = player.facing;
      // 카메라는 뒤 camDist(기본 5m), 위 3.4m(거리에 비례). 갈 수 있는 범위를 넘으면 당기고, 가까워진 만큼 높여서 내려다본다.
      const cam = world.cam, d = player.camDist, far = d / 5;
      const cx = Math.min(cam.maxX, Math.max(cam.minX, player.pos.x + Math.sin(player.yaw) * d));
      const cz = Math.min(cam.maxZ, Math.max(cam.minZ, player.pos.z + Math.cos(player.yaw) * d));
      const close = Math.max(0, d - Math.hypot(cx - player.pos.x, cz - player.pos.z));
      camera.position.set(cx, Math.min(6.2 * far, 3.4 * far + close * 0.8), cz);
      camera.lookAt(player.pos.x, 1.9, player.pos.z);
    },
  };
  return player;
}

// 다른 사람 캐릭터: 받은 위치로 부드럽게 따라간다
export function createRemote(scene, info) {
  const group = makeAvatar(info);
  scene.add(group);
  let name = info.name;
  const target = { x: info.x ?? 0, z: info.z ?? 16, facing: info.yaw ?? 0 };
  group.position.set(target.x, 0, target.z);
  return {
    set(p) {
      if (p.name !== name) { name = p.name; group.setName(name); }
      if (typeof p.x === "number") target.x = p.x;
      if (typeof p.z === "number") target.z = p.z;
      if (typeof p.yaw === "number") target.facing = p.yaw;
    },
    update(dt) {
      // 다른 공간으로 옮겨 갔으면(멀리 뛰었으면) 미끄러지지 않고 바로 나타난다
      const k = Math.hypot(target.x - group.position.x, target.z - group.position.z) > 30 ? 1 : Math.min(1, dt * 8);
      group.position.x += (target.x - group.position.x) * k;
      group.position.z += (target.z - group.position.z) * k;
      group.rotation.y = turnTo(group.rotation.y, target.facing, k);
    },
    remove() { scene.remove(group); },
  };
}
