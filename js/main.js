// 시작점: 입장 화면 → 방 만들기 → 연결 → 매 프레임 그리기. 게임 방 들어가기와 화면 위 표시도 여기서 맡는다.
import * as THREE from "three";
import { buildWorld, ZONE_RADIUS } from "./world.js";
import { createInput, createPlayer, createRemote } from "./player.js";
import { createNet } from "./net.js";
import { STAGES, stageOf, nextAt } from "./pet.js";
import mugung from "./games/mugung.js";
import quest from "./games/quest.js";

const GAMES = [mugung, quest]; // 방 안에서 하는 게임들. 새 게임은 여기에 추가한다.
const NAMES = ["3대 500 장어", "득근 동자", "단백질 도둑", "로우로우 장인", "덤벨 수집가", "천수근음 제자", "스쿼트 보살", "닭가슴살 법사"];
const COLORS = [0xa3261f, 0x2f6fb5, 0x3c8d5a, 0xd08a2e, 0x7a4fb0, 0x2b2b2b, 0xc4577a, 0x3aa6a6];
const $ = (id) => document.getElementById(id);
const pick = (a) => a[(Math.random() * a.length) | 0];
const store = {
  get(k) { try { return localStorage.getItem("aemineo:" + k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem("aemineo:" + k, v); } catch {} },
};

// ---------- 화면 준비 (입장 전에도 뒤에 방이 보인다) ----------
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $("stage"), antialias: true }); }
catch { $("nowebgl").hidden = false; $("gate").hidden = true; throw new Error("WebGL을 쓸 수 없는 브라우저"); }
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 600);
const world = buildWorld(scene);
let player = null, wasTall = null;
// 세로로 긴 화면(폰)은 좌우가 좁아서, 시야각을 넓히고 카메라를 조금 더 뒤로 뺀다.
// 카메라 거리는 화면을 세우거나 눕혔을 때만 기본값으로 돌린다 (주소창이 나왔다 들어갈 때마다 내가 맞춘 거리가 풀리지 않게).
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  const tall = camera.aspect < 1;
  camera.fov = tall ? 72 : 60;
  if (player && tall !== wasTall) { wasTall = tall; player.camDist = tall ? 6 : 5; }
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize); resize();

const input = createInput($("stage"), $("stick"));
// 화면의 회전 버튼: 누르고 있는 동안 시점이 돈다
for (const [id, dir] of [["turnL", 1], ["turnR", -1]]) {
  $(id).addEventListener("pointerdown", (e) => { e.preventDefault(); input.setTurn(dir); });
  for (const ev of ["pointerup", "pointerleave", "pointercancel"]) $(id).addEventListener(ev, () => input.setTurn(0));
}
let net = null, me = null, tick = () => {};

// 입장 전에는 카메라가 방을 천천히 돈다
const clock = new THREE.Clock();
let orbit = 0;
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  if (player) tick(dt);
  else { orbit += dt * 0.15; camera.position.set(Math.sin(orbit) * 16, 5, 8 + Math.cos(orbit) * 15); camera.lookAt(0, 2.5, 0); }
  world.update(dt, camera);
  renderer.render(scene, camera);
});

// ---------- 입장 ----------
if (!$("name").value) $("name").value = store.get("name") || ""; // 이미 치고 있던 글자는 덮어쓰지 않는다
$("gateForm").addEventListener("submit", (e) => { e.preventDefault(); enter(); });

let toastTimer;
function toast(msg) {
  $("toast").textContent = msg; $("toast").classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $("toast").classList.remove("show"), 2600);
}

// 화면 전체가 잠깐 번쩍인다. kind가 "red"면 붉게.
function flash(kind) {
  const f = $("flash");
  f.className = kind; void f.offsetWidth; f.classList.add("go");
}

async function enter() {
  $("enter").disabled = true;
  const typed = $("name").value.trim().slice(0, 12);
  const name = typed || pick(NAMES);
  if (typed) store.set("name", typed);
  world.startVideo();

  net = await createNet();
  const color = pick(COLORS);
  me = net.presence("players/" + net.id, { name, color, x: 0, z: 16, yaw: Math.PI });
  player = createPlayer(scene, { name, color });
  resize(); // 화면 모양에 맞는 카메라 거리를 캐릭터에게 알려 준다
  $("gate").hidden = true; $("hud").hidden = false; $("stick").hidden = false; $("turns").hidden = false;
  if (net.mode === "local") $("mode").hidden = false;

  // ----- 다른 사람들 -----
  let players = {};
  const remotes = new Map(), playerSubs = new Set();
  const membersOf = (roomId) => Object.entries(players).filter(([, p]) => p.room === roomId).map(([id, p]) => ({ id, ...p }));
  net.on("players", (v) => {
    players = v || {};
    for (const [id, p] of Object.entries(players)) {
      if (id === net.id || !p?.name) continue;
      if (!remotes.has(id)) remotes.set(id, createRemote(scene, p));
      remotes.get(id).set(p);
    }
    for (const [id, r] of remotes) if (!players[id]) { r.remove(); remotes.delete(id); }
    $("online").textContent = `접속 ${Object.keys(players).length}명`;
    for (const z of world.zones) z.setCount(membersOf(z.id).length);
    for (const cb of playerSubs) cb();
  });

  // ----- 애민어 -----
  let stage = null;
  net.on("pet/total", (v) => {
    const total = Number(v) || 0, s = stageOf(total), next = nextAt(total);
    $("petName").textContent = `Lv.${s + 1} ${STAGES[s].name}`;
    $("petCount").textContent = next ? `근성 ${total.toLocaleString()} / ${next.toLocaleString()}` : `근성 ${total.toLocaleString()}`;
    $("petBar").style.width = next ? ((total - STAGES[s].at) / (next - STAGES[s].at)) * 100 + "%" : "100%";
    if (s !== stage) {
      world.setPet(s, stage !== null && s > stage);
      if (stage !== null && s > stage) { // 처음 들어왔을 때는 조용히, 자랐을 때만 알린다
        toast(`애민어가 「${STAGES[s].name}」(으)로 자랐다!`);
        flash("");
      }
      stage = s;
    }
  });

  // ----- 게임 -----
  // 게임은 입장하자마자 켜 두고, 문 앞에서 "참가하기"를 누르면 그 게임의 경기장(별도의 공간)으로 옮겨 가 선수가 된다.
  const ctx = {
    net, id: net.id, name, me, player, world, scene, camera, toast, flash,
    panel: $("panel"),
    membersOf,
    onPlayers(cb) { playerSubs.add(cb); cb(); return () => playerSubs.delete(cb); },
    setChant(text, danger) { $("chant").textContent = text; $("chant").hidden = !text; $("chant").classList.toggle("danger", danger); },
  };
  const games = new Map(GAMES.map((g) => [g.id, g.mount(ctx)]));
  const playing = () => [...games.values()].some((g) => g.joined);
  let near = null;
  const joinNear = () => { if (near && !playing()) games.get(near.id).join(); };
  $("prompt").addEventListener("click", joinNear);
  addEventListener("keydown", (e) => { if ((e.code === "Space" || e.code === "Enter") && e.target.tagName !== "INPUT") joinNear(); });

  // ----- 매 프레임 -----
  let sendIn = 0, sent = "";
  tick = (dt) => {
    for (const g of games.values()) g.update(dt);
    $("petCard").style.visibility = GAMES.some((g) => g.hidePet && games.get(g.id).joined) ? "hidden" : "visible";
    player.update(dt, input, camera, world);
    for (const r of remotes.values()) r.update(dt);

    // 가까운 문이 있으면 "참가하기" 버튼
    const { x, z } = player.pos;
    near = playing() ? null : world.zones.find((zn) => Math.hypot(zn.x - x, zn.z - z) < ZONE_RADIUS) || null;
    $("prompt").hidden = !near;
    if (near) $("prompt").textContent = `${near.title} 참가하기`;

    // 내 위치는 0.15초마다, 바뀌었을 때만 보낸다
    sendIn -= dt;
    if (sendIn <= 0) {
      sendIn = 0.15;
      const p = { x: +x.toFixed(2), z: +z.toFixed(2), yaw: +player.facing.toFixed(2) }, key = JSON.stringify(p);
      if (key !== sent) { sent = key; me.update(p); }
    }
  };
}
