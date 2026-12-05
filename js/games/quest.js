// 애민어 수련장: 로비와 떨어진 별도의 공간. 여기서 퀘스트를 깨면 모두가 함께 쌓는 근성이 오르고,
// 근성이 정해진 양에 닿을 때마다 가운데의 애민어가 진화한다. 퀘스트는 세 가지이고 깨면 처음부터 다시 할 수 있다.
//   덤벨 나르기:  바닥의 덤벨을 주워 애민어 앞 형광 원에 가져다 놓는다
//   단백질 잡기:  떠다니는 단백질 통에 닿아서 잡는다
//   러닝머신:     뒤로 밀리는 벨트 위에서 버틴다
// 덤벨과 단백질 통은 각자 화면에만 있다(서로 뺏지 않는다). 근성과 애민어의 모습만 모두가 같이 본다.
import * as THREE from "three";
import { h } from "./ui.js";
import { add, lam, glow, paint, place, RED, NEON, STEEL, IRON, YELLOW } from "../build.js";
import { ZONES } from "../world.js";
import { makeDumbbell } from "../gym.js";
import { makePetModel } from "../pet-model.js";
import { makeLabel } from "../label.js";
import { STAGES, stageOf, nextAt } from "../pet.js";

const X = -160, W = 13;                       // 수련장의 가운데 x와 가로 절반(미터). 세로는 z -3 ~ 25
const PET = { x: X, z: 4 };                   // 애민어 단상
const DROP = { x: X, z: 9, r: 2.2 };          // 덤벨을 내려놓는 자리
const BELT = { x: X + 8.5, z0: 6, z1: 16, halfW: 1.4 }; // 러닝머신 벨트 (z0이 앞, z1이 뒤)
const REWARD = 10;                            // 퀘스트 하나를 깨면 오르는 근성
const GOAL = { carry: 3, grab: 5, run: 8 };   // 덤벨 3개, 단백질 5개, 러닝머신 8초
const rand = (a, b) => a + Math.random() * (b - a);

// 단백질 통: 흰 통에 형광 뚜껑, 은은한 빛
function makeShake() {
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(0.22, 0.17, 0.55, 14), lam(0xf4f7f8));
  add(g, new THREE.CylinderGeometry(0.24, 0.24, 0.12, 14), glow(NEON), 0, 0.33);
  add(g, new THREE.SphereGeometry(0.5, 12, 10), glow(NEON, 0.16));
  return g;
}

// 수련장을 짓는다. 돌려주는 것: 애민어 모형, 벨트 무늬, 장애물 목록
function buildRoom(scene) {
  const g = place(scene, X, 0), obstacles = [];
  // 퍼즐 매트 바닥
  const mats = paint(128, 128, (c, w, hgt) => {
    const colors = ["#e8554e", "#f2c230", "#3f9ad0", "#4fb477"];
    for (let i = 0; i < 4; i++) { c.fillStyle = colors[i]; c.fillRect((i % 2) * 64, (i >> 1) * 64, 64, 64); }
    c.strokeStyle = "rgba(0,0,0,0.25)"; c.lineWidth = 3; c.strokeRect(0, 0, 64, 64); c.strokeRect(64, 64, 64, 64); c.strokeRect(0, 0, w, hgt);
  });
  mats.wrapS = mats.wrapT = THREE.RepeatWrapping; mats.repeat.set(W / 2, 7);
  const floor = add(g, new THREE.PlaneGeometry(W * 2, 28), new THREE.MeshLambertMaterial({ map: mats }), 0, 0.01, 11);
  floor.rotation.x = -Math.PI / 2;
  // 둘레의 낮은 턱과 형광 띠
  for (const sx of [-1, 1]) {
    add(g, new THREE.BoxGeometry(0.6, 0.9, 28.6), lam(0xe9eef0), sx * (W + 0.3), 0.45, 11);
    add(g, new THREE.BoxGeometry(0.2, 0.08, 28.6), glow(NEON), sx * (W + 0.3), 0.94, 11);
  }
  for (const z of [-3.3, 25.3]) add(g, new THREE.BoxGeometry(W * 2 + 1.2, 0.9, 0.6), lam(0xe9eef0), 0, 0.45, z);

  // 뒤쪽 현수막
  const banner = paint(1024, 256, (c, w, hgt) => {
    c.fillStyle = "#14161a"; c.fillRect(0, 0, w, hgt);
    c.fillStyle = "#d7f23a"; c.fillRect(0, hgt - 70, w, 70);
    c.textBaseline = "middle"; c.textAlign = "center";
    c.fillStyle = "#d7f23a"; c.font = '120px "Black Han Sans", sans-serif'; c.fillText("애민어 수련장", w / 2, 96);
    c.fillStyle = "#14161a"; c.font = '40px "Black Han Sans", sans-serif'; c.fillText("퀘스트를 깨면 근성이 쌓이고 · 근성이 쌓이면 애민어가 진화한다", w / 2, hgt - 33);
  });
  add(g, new THREE.PlaneGeometry(16, 4), new THREE.MeshBasicMaterial({ map: banner }), 0, 10.5, -3.2);
  for (const x of [-7.7, 7.7]) add(g, new THREE.CylinderGeometry(0.07, 0.07, 12.5, 6), lam(STEEL), x, 6.25, -3.25);

  // 애민어 단상과 모형, 이름표
  const px = PET.x - X;
  add(g, new THREE.CylinderGeometry(3, 3, 0.32, 36), lam(IRON), px, 0.16, PET.z);
  add(g, new THREE.CylinderGeometry(2.6, 2.6, 0.3, 36), lam(0x2b2e34), px, 0.47, PET.z);
  add(g, new THREE.CylinderGeometry(1.3, 1.3, 0.34, 24), lam(YELLOW), px, 0.49, PET.z);
  obstacles.push({ x: PET.x, z: PET.z, r: 3.3 });
  const pet = makePetModel();
  pet.group.position.set(px, 0.66, PET.z); g.add(pet.group); // 단상 위
  const petName = makeLabel(STAGES[0].name, { height: 0.6, color: "#d7f23a" });
  petName.position.set(px, 5.3, PET.z); g.add(petName);
  const halo = new THREE.PointLight(0xe4fbff, 40, 18);
  halo.position.set(px, 6.5, PET.z + 2); g.add(halo);

  // 덤벨 내려놓는 자리: 형광 원과 이름표
  const drop = add(g, new THREE.RingGeometry(DROP.r - 0.18, DROP.r, 48), new THREE.MeshBasicMaterial({ color: NEON, transparent: true, opacity: 0.6, side: THREE.DoubleSide }), DROP.x - X, 0.03, DROP.z);
  drop.rotation.x = -Math.PI / 2;
  const dropLabel = makeLabel("덤벨은 여기에", { height: 0.34 }); dropLabel.position.set(DROP.x - X, 0.6, DROP.z); g.add(dropLabel);

  // 러닝머신: 흐르는 벨트, 빨간 옆띠, 앞쪽 계기판
  const stripes = paint(64, 64, (c, w, hgt) => { c.fillStyle = "#1d1f23"; c.fillRect(0, 0, w, hgt); c.fillStyle = "#3a3f47"; c.fillRect(0, 0, w, 10); });
  stripes.wrapS = stripes.wrapT = THREE.RepeatWrapping; stripes.repeat.set(1, 10);
  const bx = BELT.x - X, len = BELT.z1 - BELT.z0, mid = (BELT.z0 + BELT.z1) / 2;
  const belt = add(g, new THREE.PlaneGeometry(BELT.halfW * 2, len), new THREE.MeshBasicMaterial({ map: stripes }), bx, 0.04, mid);
  belt.rotation.x = -Math.PI / 2;
  for (const sx of [-1, 1]) add(g, new THREE.BoxGeometry(0.14, 0.2, len), lam(RED), bx + sx * (BELT.halfW + 0.07), 0.1, mid);
  add(g, new THREE.BoxGeometry(BELT.halfW * 2 + 0.3, 0.7, 0.14), lam(IRON), bx, 1.7, BELT.z0 - 0.4);
  add(g, new THREE.PlaneGeometry(BELT.halfW * 2, 0.45), glow(0x4dff9a), bx, 1.7, BELT.z0 - 0.32);
  for (const sx of [-1, 1]) add(g, new THREE.CylinderGeometry(0.05, 0.05, 1.7, 6), lam(STEEL), bx + sx * BELT.halfW, 0.85, BELT.z0 - 0.4);
  const beltLabel = makeLabel("러닝머신", { height: 0.4, color: "#d7f23a" }); beltLabel.position.set(bx, 2.5, BELT.z0 - 0.4); g.add(beltLabel);

  // 턱 바깥의 미역과 산호
  for (let i = 0; i < 22; i++) {
    const x = (i % 2 ? 1 : -1) * (W + 2 + ((i * 3) % 4)), z = -4 + ((i * 5.3) % 30), hgt = 3 + ((i * 5) % 4);
    if (i % 3) add(g, new THREE.ConeGeometry(0.28, hgt, 5), lam(i % 2 ? 0x2fa36b : 0x1f7f5c, true), x, hgt / 2, z);
    else add(g, new THREE.IcosahedronGeometry(1 + (i % 4) * 0.3, 0), lam([0xff7a8a, 0xffa94d, 0xb68cff, 0xff9ecb][i % 4], true), x, 0.8, z);
  }
  return { pet, petName, stripes, drop, obstacles };
}

export default {
  id: "quest",
  title: "애민어 수련장",
  mount(ctx) {
    const { net, player, world, scene, camera } = ctx;
    const room = buildRoom(scene);
    world.addArea("quest", {
      x: X,
      bounds: { minX: X - W + 0.6, maxX: X + W - 0.6, minZ: -2.4, maxZ: 24.4 },
      obstacles: room.obstacles,
      cam: { minX: X - W - 5, maxX: X + W + 5, minZ: -2.6, maxZ: 30 },
    });

    let joined = false, t = 0, total = 0, stage = null, earned = 0, shown = "";
    const done = { carry: 0, grab: 0, run: 0 }; // 지금 퀘스트의 진행
    let carrying = null;                        // 들고 있는 덤벨

    // 덤벨 4개와 단백질 통 6개. 참가했을 때만 보인다.
    const items = new THREE.Group(); items.visible = false; scene.add(items);
    const onBelt = (x, z) => Math.abs(x - BELT.x) < BELT.halfW + 0.8 && z > BELT.z0 - 1 && z < BELT.z1 + 1;
    const freeSpot = () => { // 단상, 내려놓는 자리, 벨트를 피한 빈 자리
      for (;;) {
        const x = rand(X - W + 1.5, X + W - 1.5), z = rand(0, 23);
        if (Math.hypot(x - PET.x, z - PET.z) > 4.5 && Math.hypot(x - DROP.x, z - DROP.z) > 5 && !onBelt(x, z)) return { x, z };
      }
    };
    const dumbbells = Array.from({ length: 4 }, () => { const mesh = makeDumbbell(1.5); items.add(mesh); return { mesh, ...freeSpot() }; });
    const shakes = Array.from({ length: 6 }, (_, i) => { const mesh = makeShake(); items.add(mesh); return { mesh, ...freeSpot(), phase: i * 1.7, r: 1.5 + (i % 3) }; });

    // 화면 구석의 작은 안내판
    const status = h("p", { class: "p-status" });
    const list = h("ul", { class: "roster" });
    const leaveBtn = h("button", { class: "g-btn", type: "button", onTap: leave }, "나가기");
    const box = h("div", { class: "p-box" }, h("h2", {}, "애민어 수련장"), status, list, h("div", { class: "p-row" }, leaveBtn));
    box.hidden = true;
    ctx.panel.append(box);

    function join() {
      joined = true;
      ctx.me.update({ room: "quest" });
      world.setArea("quest");
      player.teleport(X, 21);
      items.visible = true;
      ctx.flash("");
      box.hidden = false;
    }
    function leave() {
      joined = false; carrying = null;
      ctx.me.update({ room: null });
      world.setArea("lobby");
      const door = ZONES.find((z) => z.id === "quest");
      player.teleport(door.x, door.z + 3.5); // 로비의 문 앞으로
      items.visible = false;
      ctx.flash("");
      box.hidden = true;
    }
    // 퀘스트 하나를 깼다: 근성을 올리고 그 퀘스트를 처음으로 돌린다
    function clear(key, name) {
      done[key] = 0; earned += REWARD;
      net.add("pet/total", REWARD);
      ctx.toast(`${name} 완료! 근성 +${REWARD}`);
    }

    const offPet = net.on("pet/total", (v) => {
      total = Number(v) || 0;
      const s = stageOf(total);
      if (s !== stage) {
        room.pet.setStage(s, stage !== null && s > stage);
        room.petName.setText(STAGES[s].name); room.petName.position.y = 0.66 + room.pet.top + 0.7;
        stage = s;
      }
    });

    return {
      get joined() { return joined; },
      join,
      update(dt) {
        if (!joined) return;
        t += dt;
        room.pet.update(dt, t, camera);
        room.drop.material.opacity = carrying ? 0.6 + Math.sin(t * 6) * 0.3 : 0.35;
        const { x, z } = player.pos;

        // 덤벨 나르기: 가까이 가면 줍고, 형광 원에 들어가면 내려놓는다
        for (const d of dumbbells) {
          if (d === carrying) { d.mesh.position.set(x, 2.5, z); d.mesh.rotation.y += dt * 3; continue; }
          d.mesh.position.set(d.x, 0.3 + Math.sin(t * 2 + d.x) * 0.05, d.z);
          if (!carrying && Math.hypot(d.x - x, d.z - z) < 1) carrying = d;
        }
        if (carrying && Math.hypot(DROP.x - x, DROP.z - z) < DROP.r) {
          Object.assign(carrying, freeSpot()); carrying.mesh.rotation.y = 0; carrying = null;
          if (++done.carry >= GOAL.carry) clear("carry", "덤벨 나르기");
        }

        // 단백질 잡기: 통은 제자리 둘레를 맴돈다
        for (const s of shakes) {
          const sx = s.x + Math.cos(t * 0.8 + s.phase) * s.r, sz = s.z + Math.sin(t * 0.8 + s.phase) * s.r;
          s.mesh.position.set(sx, 1.2 + Math.sin(t * 2 + s.phase) * 0.25, sz); s.mesh.rotation.y = t;
          if (Math.hypot(sx - x, sz - z) < 0.9) {
            Object.assign(s, freeSpot());
            if (++done.grab >= GOAL.grab) clear("grab", "단백질 잡기");
          }
        }

        // 러닝머신: 벨트가 뒤로 민다(빨라졌다 느려졌다 한다). 벨트 위에 있는 시간만 쌓인다.
        const speed = 3 + Math.sin(t * 1.3) * 1.6;
        room.stripes.offset.y -= (speed * dt) / ((BELT.z1 - BELT.z0) / 10);
        if (Math.abs(x - BELT.x) < BELT.halfW && z > BELT.z0 && z < BELT.z1) {
          player.pos = { x, z: z + speed * dt };
          done.run += dt;
          if (done.run >= GOAL.run) clear("run", "러닝머신");
        }

        // 안내판
        const next = nextAt(total);
        status.textContent = next ? `다음 진화까지 근성 ${next - total}` : "애민어가 끝까지 자랐다";
        const rows = [
          `덤벨 나르기 ${done.carry}/${GOAL.carry}${carrying ? " · 들고 있음" : ""}`,
          `단백질 잡기 ${done.grab}/${GOAL.grab}`,
          `러닝머신 ${done.run.toFixed(1)}/${GOAL.run}초`,
          `내가 올린 근성 ${earned}`,
        ];
        const key = rows.join("|");
        if (key !== shown) { shown = key; list.replaceChildren(...rows.map((r) => h("li", {}, r))); }
      },
      unmount() { offPet(); box.remove(); scene.remove(items); },
    };
  },
};
