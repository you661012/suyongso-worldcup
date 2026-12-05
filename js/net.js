// 실시간 연결: Firebase 설정이 있으면 Firebase로, 없으면 이 브라우저 안(탭끼리)에서만 이어 준다.
// 두 방식 모두 같은 모양의 객체를 돌려줘서, 다른 파일은 어느 쪽인지 몰라도 된다.
//
//   net.mode                 "firebase" 또는 "local"
//   net.id                   나를 가리키는 고유 번호
//   net.now()                모두가 같은 기준으로 보는 시각(ms)
//   net.on(path, cb)         그 위치의 값이 바뀔 때마다 cb(값). 돌려주는 함수를 부르면 그만 듣는다
//   net.set(path, value)     값을 쓴다 (null이면 지운다)
//   net.add(path, n)         숫자를 n만큼 늘린다 (여러 명이 동시에 해도 안 꼬인다)
//   net.tx(path, fn)         지금 값을 보고 다음 값을 정한다. fn이 undefined를 돌려주면 아무것도 안 바꾼다
//   net.presence(path, v)    접속해 있는 동안만 남는 값. { update(patch), leave() }를 돌려준다
import { firebaseConfig } from "./firebase-config.js";

const FB = "https://www.gstatic.com/firebasejs/10.14.1/";
const newId = () => Math.random().toString(36).slice(2, 10);

export async function createNet() {
  if (firebaseConfig) {
    try {
      return await Promise.race([
        firebaseNet(firebaseConfig),
        new Promise((_, rej) => setTimeout(() => rej(new Error("시간 초과")), 7000)),
      ]);
    } catch (e) {
      console.warn("Firebase 연결 실패. 혼자 모드로 들어갑니다.", e);
    }
  }
  return localNet();
}

// ---------- Firebase ----------
async function firebaseNet(config) {
  const [{ initializeApp }, db, auth] = await Promise.all([import(FB + "firebase-app.js"), import(FB + "firebase-database.js"), import(FB + "firebase-auth.js")]);
  const app = initializeApp(config), database = db.getDatabase(app);
  // 익명 로그인: 화면에는 아무것도 안 뜨고, Firebase가 사람마다 고유 번호(uid)를 준다.
  // 보안 규칙이 이 번호로 "자기 정보만 고칠 수 있다"를 지킨다. 탭마다 다른 사람이 되도록 번호를 저장해 두지 않는다.
  const who = auth.getAuth(app);
  await auth.setPersistence(who, auth.inMemoryPersistence);
  const { user } = await auth.signInAnonymously(who);
  const r = (path) => db.ref(database, path);
  const warn = (e) => console.warn("Firebase 쓰기 실패", e);

  let offset = 0; // 내 시계와 서버 시계의 차이
  db.onValue(r(".info/serverTimeOffset"), (s) => { offset = s.val() || 0; });
  await db.get(r("pet/total")); // 읽기가 되는지 먼저 확인 (안 되면 여기서 실패해 혼자 모드로 간다)

  const mine = []; // 연결이 끊겼다 돌아오면 다시 올릴 내 접속 정보
  db.onValue(r(".info/connected"), (s) => {
    if (!s.val()) return;
    for (const m of mine) { db.onDisconnect(m.ref).remove(); db.set(m.ref, m.value).catch(warn); }
  });

  return {
    mode: "firebase",
    id: user.uid,
    now: () => Date.now() + offset,
    on: (path, cb) => db.onValue(r(path), (s) => cb(s.val())),
    set: (path, value) => db.set(r(path), value).catch(warn),
    add: (path, n) => db.set(r(path), db.increment(n)).catch(warn),
    tx: (path, fn) => db.runTransaction(r(path), (cur) => fn(cur)).catch(warn),
    presence(path, value) {
      const m = { ref: r(path), value: { ...value } };
      mine.push(m);
      db.onDisconnect(m.ref).remove();
      db.set(m.ref, m.value).catch(warn);
      return {
        update(patch) { Object.assign(m.value, patch); db.update(m.ref, patch).catch(warn); },
        leave() { mine.splice(mine.indexOf(m), 1); db.remove(m.ref).catch(warn); },
      };
    },
  };
}

// ---------- 혼자 모드 (같은 브라우저의 탭끼리는 이어진다) ----------
// 값 전체를 localStorage 한 칸에 JSON으로 넣어 두고, 바뀔 때마다 다른 탭에 알린다.
function localNet() {
  const KEY = "aemineo:db", STALE = 6000;
  const id = newId(), subs = new Set(), mine = new Map();
  let memory = {}; // localStorage를 못 쓰는 브라우저용
  const ch = "BroadcastChannel" in self ? new BroadcastChannel("aemineo") : null;

  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return memory; } };
  const save = (tree) => { memory = tree; try { localStorage.setItem(KEY, JSON.stringify(tree)); } catch {} };
  const get = (tree, path) => path.split("/").reduce((o, k) => (o == null ? undefined : o[k]), tree) ?? null;
  function put(tree, path, value) {
    const keys = path.split("/"), last = keys.pop();
    let o = tree;
    for (const k of keys) o = o[k] && typeof o[k] === "object" ? o[k] : (o[k] = {});
    if (value == null) delete o[last]; else o[last] = value;
  }
  // 값이 null인 칸은 지운다 (Firebase와 같은 동작)
  const clean = (v) => (v && typeof v === "object" ? Object.fromEntries(Object.entries(v).filter(([, x]) => x != null)) : v);
  const emit = () => { const tree = read(); for (const s of subs) s.cb(get(tree, s.path)); };
  function write(fn) { const tree = read(); fn(tree); save(tree); emit(); ch?.postMessage(1); }
  if (ch) ch.onmessage = emit;
  addEventListener("storage", (e) => { if (e.key === KEY) emit(); });

  // 2초마다 "나 아직 있어요"를 찍고, 6초 넘게 소식 없는 접속 정보는 지운다 (탭이 그냥 닫힌 경우)
  setInterval(() => {
    if (!mine.size) return;
    write((tree) => {
      const now = Date.now();
      for (const [path, value] of mine) {
        put(tree, path, { ...value, _hb: now });
        const parent = get(tree, path.slice(0, path.lastIndexOf("/"))) || {};
        for (const [k, v] of Object.entries(parent)) if (v && v._hb && now - v._hb > STALE) delete parent[k];
      }
    });
  }, 2000);
  addEventListener("pagehide", () => write((tree) => { for (const path of mine.keys()) put(tree, path, null); }));

  return {
    mode: "local",
    id,
    now: () => Date.now(),
    on(path, cb) { const s = { path, cb }; subs.add(s); cb(get(read(), path)); return () => subs.delete(s); },
    set: (path, value) => write((tree) => put(tree, path, clean(value))),
    add: (path, n) => write((tree) => put(tree, path, (Number(get(tree, path)) || 0) + n)),
    tx: (path, fn) => write((tree) => { const next = fn(get(tree, path)); if (next !== undefined) put(tree, path, clean(next)); }),
    presence(path, value) {
      const v = { ...value };
      mine.set(path, v);
      write((tree) => put(tree, path, { ...clean(v), _hb: Date.now() }));
      return {
        update(patch) { Object.assign(v, patch); write((tree) => put(tree, path, { ...clean(v), _hb: Date.now() })); },
        leave() { mine.delete(path); write((tree) => put(tree, path, null)); },
      };
    },
  };
}
