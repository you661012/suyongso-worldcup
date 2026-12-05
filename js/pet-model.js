// 애민어 입체 모형: 배경을 지운 애민어 사진을 부풀린 몸(puff.js)에, 단계마다 장비를 붙인다.
// 단계가 오를수록 커지고, 진화하는 순간에는 커졌다 돌아오며 빛 고리를 터뜨린다.
// 그 단계의 3D 모델 파일(pet.js의 model)이 있으면 사진 몸 대신 그 모델을 쓴다.
import * as THREE from "three";
import { makePuffed } from "./puff.js";
import { makeDumbbell } from "./gym.js";
import { STAGES, PET_IMG } from "./pet.js";

const HEIGHT = 3;                    // 몸의 세로 크기(미터). 장비 좌표는 몸의 가운데가 원점이다
const WIDTH = (HEIGHT * 610) / 1024; // 사진 비율대로의 가로 크기
const HEAD = { x: 0.23, y: 1.05, r: 0.34 }; // 사진 속 머리의 가운데와 반지름 (몸 기준 좌표)
const BOOM = 2.4;                    // 진화 연출 길이(초)
const GOLD = 0xf2c230, PINK = 0xff7fae, CRIMSON = 0xa3161a, SKIN = 0xe0ae8a;

const lam = (color) => new THREE.MeshLambertMaterial({ color });
const lit = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity === 1, side: THREE.DoubleSide });
function add(parent, geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

// ---------- 장비 ----------
// 각 함수는 { obj, update(t) }를 돌려준다. obj는 몸에 붙는 묶음, update는 매 프레임의 움직임(없어도 된다).
const GEAR = {
  // 헬스장: 덤벨 세 개가 몸 둘레를 돈다
  dumbbells() {
    const obj = new THREE.Group();
    const bells = [0, 1, 2].map(() => { const d = makeDumbbell(1.1); obj.add(d); return d; });
    return { obj, update(t) {
      bells.forEach((d, i) => {
        const a = t * 0.9 + i * 2.094;
        d.position.set(Math.cos(a) * 1.5, -0.4 + Math.sin(t * 1.4 + i * 2) * 0.5, Math.sin(a) * 1.5);
        d.rotation.set(t + i, t * 0.7, 0);
      });
    } };
  },
  // 메이드: 프릴 머리띠와 분홍 리본, 떠오르는 하트
  maid() {
    const obj = new THREE.Group(), band = new THREE.Group();
    band.position.set(HEAD.x, HEAD.y, 0);
    add(band, new THREE.TorusGeometry(HEAD.r, 0.045, 8, 24, Math.PI), lam(0x18181b));
    for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI; add(band, new THREE.SphereGeometry(0.09, 10, 8), lam(0xffffff), Math.cos(a) * (HEAD.r + 0.07), Math.sin(a) * (HEAD.r + 0.07), 0); }
    for (const s of [-1, 1]) { const wing = add(band, new THREE.ConeGeometry(0.13, 0.26, 4), lam(PINK), HEAD.r * 0.75 + s * 0.13, HEAD.r * 0.75, 0.12); wing.rotation.z = s * Math.PI / 2; }
    add(band, new THREE.SphereGeometry(0.06, 8, 8), lam(0xffffff), HEAD.r * 0.75, HEAD.r * 0.75, 0.14);
    obj.add(band);
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.5); shape.bezierCurveTo(0.9, 0.1, 0.5, 0.75, 0, 0.3); shape.bezierCurveTo(-0.5, 0.75, -0.9, 0.1, 0, -0.5);
    const heartGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: false });
    const hearts = [0, 1, 2, 3, 4].map(() => { const m = add(obj, heartGeo, lit(PINK, 0.9)); m.scale.setScalar(0.3); return m; });
    return { obj, update(t) {
      hearts.forEach((m, i) => {
        const up = (t * 0.25 + i / 5) % 1, a = i * 2.4 + t * 0.5;
        m.position.set(Math.cos(a) * 1.3, -1.2 + up * 3.2, Math.sin(a) * 1.3);
        m.rotation.y = t * 2 + i; m.material.opacity = Math.sin(up * Math.PI) * 0.9;
      });
    } };
  },
  // 천수: 등 뒤에 부채처럼 펼쳐진 팔들
  arms() {
    const obj = new THREE.Group(), fan = new THREE.Group();
    fan.position.set(0.12, 0.5, -0.32);
    const armGeo = new THREE.CapsuleGeometry(0.09, 1.1, 4, 8), fistGeo = new THREE.SphereGeometry(0.14, 10, 8), skin = lam(SKIN);
    for (const [count, len, z] of [[13, 1, 0], [12, 0.78, -0.12]]) {
      for (let i = 0; i < count; i++) {
        const pivot = new THREE.Group();
        pivot.rotation.z = (-0.3 + (i / (count - 1)) * 1.6) * Math.PI - Math.PI / 2; // 아래 왼쪽에서 위를 지나 아래 오른쪽까지
        pivot.position.z = z; pivot.scale.setScalar(len);
        add(pivot, armGeo, skin, 0, 1); add(pivot, fistGeo, skin, 0, 1.72);
        fan.add(pivot);
      }
    }
    obj.add(fan);
    return { obj, update(t) { fan.rotation.z = Math.sin(t * 0.8) * 0.1; fan.scale.setScalar(1 + Math.sin(t * 1.6) * 0.03); } };
  },
  // 후광: 머리 뒤의 금빛 고리
  halo() {
    const obj = new THREE.Group();
    obj.position.set(HEAD.x, HEAD.y, -0.24);
    add(obj, new THREE.TorusGeometry(0.66, 0.05, 8, 40), lit(GOLD));
    add(obj, new THREE.TorusGeometry(0.82, 0.02, 6, 40), lit(GOLD, 0.6));
    add(obj, new THREE.CircleGeometry(0.64, 32), lit(0xfff1a8, 0.28));
    return { obj, update(t) { obj.scale.setScalar(1 + Math.sin(t * 2) * 0.05); obj.rotation.z = t * 0.3; } };
  },
  // 총사령관: 금 투구와 붉은 깃, 망토, 깃발 둘, 금빛 조명
  general() {
    const obj = new THREE.Group(), gold = new THREE.MeshLambertMaterial({ color: GOLD, emissive: 0x5a4208 });
    const helm = new THREE.Group();
    helm.position.set(HEAD.x, HEAD.y + 0.19, 0); // 눈을 가리지 않게 이마 위로
    add(helm, new THREE.SphereGeometry(HEAD.r * 1.12, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), gold);
    const rim = add(helm, new THREE.TorusGeometry(HEAD.r * 1.12, 0.045, 8, 28), gold); rim.rotation.x = Math.PI / 2;
    add(helm, new THREE.ConeGeometry(0.07, 0.3, 8), gold, 0, HEAD.r * 1.12 + 0.12, 0);
    const plume = add(helm, new THREE.ConeGeometry(0.14, 0.7, 8), lam(CRIMSON), -0.12, HEAD.r * 1.12 + 0.5, 0); plume.rotation.z = 0.5;
    obj.add(helm);
    const capeGeo = new THREE.PlaneGeometry(2, 2.3, 8, 1), cp = capeGeo.attributes.position;
    for (let i = 0; i < cp.count; i++) cp.setZ(i, -Math.pow(cp.getX(i), 2) * 0.25); // 가운데가 볼록하게 휜다
    capeGeo.computeVertexNormals();
    const cape = add(obj, capeGeo, new THREE.MeshLambertMaterial({ color: CRIMSON, side: THREE.DoubleSide }), 0.05, -0.35, -0.3);
    const flags = [-1, 1].map((s) => {
      const g = new THREE.Group();
      g.position.set(s * 1.55, -1.5, -0.7);
      add(g, new THREE.CylinderGeometry(0.035, 0.035, 4, 6), gold, 0, 2, 0);
      const cloth = new THREE.Group(); cloth.position.set(0, 3.3, 0);
      add(cloth, new THREE.PlaneGeometry(0.95, 1.25), new THREE.MeshLambertMaterial({ color: CRIMSON, side: THREE.DoubleSide }), s * 0.5, 0, 0);
      add(cloth, new THREE.CircleGeometry(0.26, 20), lit(GOLD), s * 0.5, 0, 0.01);
      g.add(cloth); obj.add(g);
      return cloth;
    });
    const aura = new THREE.PointLight(0xffd76a, 30, 14);
    aura.position.set(0, 1, 1.5); obj.add(aura);
    return { obj, update(t) {
      cape.rotation.x = 0.08 + Math.sin(t * 1.3) * 0.05;
      flags.forEach((c, i) => { c.rotation.y = Math.sin(t * 1.8 + i * 2) * 0.35; });
      aura.intensity = 30 + Math.sin(t * 3) * 8;
    } };
  },
};

// 3D 모델 파일을 불러와서 세로 크기를 HEIGHT에 맞추고 가운데로 옮긴다. 못 불러오면 아무 일도 하지 않는다.
async function loadModel(path, onReady) {
  try {
    const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
    const { scene: model } = await new GLTFLoader().loadAsync(path);
    const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
    const wrap = new THREE.Group();
    model.position.copy(mid).multiplyScalar(-1);
    wrap.add(model); wrap.scale.setScalar(HEIGHT / size.y);
    onReady(wrap);
  } catch (e) { console.warn("애민어 3D 모델을 못 불러왔습니다. 사진 입체를 씁니다.", path, e); }
}

export function makePetModel() {
  const group = new THREE.Group(), holder = new THREE.Group(), gearBox = new THREE.Group(), custom = new THREE.Group();
  const { group: body } = makePuffed(PET_IMG, { gw: 141, gh: 236 });
  body.scale.set(WIDTH, HEIGHT, WIDTH);
  holder.add(body, gearBox, custom);
  const ring = add(group, new THREE.TorusGeometry(1, 0.05, 8, 48), lit(0xd7f23a, 0));
  ring.rotation.x = Math.PI / 2;
  const light = new THREE.PointLight(0xd7f23a, 0, 40);
  group.add(holder, light);

  let stage = -1, size = STAGES[0].size, boom = -1, gear = [];
  const here = new THREE.Vector3();
  return {
    group, // 발밑이 원점이다. 단상 위에 그대로 올려놓으면 된다
    // 지금 단계에서 장비까지 포함한 꼭대기 높이 (이름표를 그 위에 띄울 때 쓴다)
    get top() {
      const s = STAGES[Math.max(0, stage)], reach = s.gear.includes("general") ? 2.75 : s.gear.includes("arms") ? 2.4 : 1.55;
      return s.size * (HEIGHT / 2 + reach);
    },
    // i: 단계 번호(0부터). grew가 true면 진화 연출을 한다.
    setStage(i, grew = false) {
      if (i === stage) return;
      stage = i;
      gearBox.clear(); custom.clear(); body.visible = true;
      gear = STAGES[i].gear.map((name) => GEAR[name]());
      for (const g of gear) gearBox.add(g.obj);
      if (STAGES[i].model) loadModel(STAGES[i].model, (m) => { if (stage === i) { custom.add(m); body.visible = false; } });
      if (grew) boom = 0; else size = STAGES[i].size;
    },
    update(dt, t, camera) {
      for (const g of gear) g.update?.(t);
      size += (STAGES[Math.max(0, stage)].size - size) * Math.min(1, dt * 2); // 진화하면 서서히 커진다
      let pulse = 1, whirl = 0;
      if (boom >= 0) {
        boom += dt;
        const k = Math.min(1, boom / BOOM);
        pulse = 1 + Math.sin(Math.PI * k) * 0.5;
        whirl = (1 - Math.pow(1 - k, 3)) * Math.PI * 4; // 두 바퀴 돌고 제자리
        ring.scale.setScalar(1 + k * 14); ring.material.opacity = 1 - k;
        light.intensity = Math.sin(Math.PI * k) * 300;
        if (k === 1) { boom = -1; ring.material.opacity = 0; light.intensity = 0; }
      }
      // 보는 사람 쪽을 향한 채 좌우로 천천히 몸을 틀어서 두께가 보이게 한다
      group.getWorldPosition(here);
      holder.rotation.y = Math.atan2(camera.position.x - here.x, camera.position.z - here.z) + Math.sin(t * 0.6) * 0.55 + whirl;
      holder.position.y = (size * HEIGHT) / 2 + 0.25 + Math.sin(t * 1.5) * 0.08; // 발이 바닥 조금 위에 뜬 채 둥실
      holder.scale.setScalar(size * pulse);
    },
  };
}
