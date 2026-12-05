// 애민어 꽃이 피었습니다: 술래(덤벨맨)가 등을 돌린 동안만 움직여서 형광 결승선을 넘는다. 돌아봤을 때 움직이면 출발선으로.
// 참가하면 로비에서 경기장(별도의 공간)으로 옮겨 가고, 나가면 로비의 문 앞으로 돌아온다. 경기는 참가한 사람들끼리만 본다.
// 경기장에 있는 모두가 "준비"를 누르면 시작하고, 도착한 순서대로 순위를 매긴다. 모두 도착하거나 제한 시간이 지나면 끝난다.
import { h } from "./ui.js";
import { phaseAt, CHANT, allReady, allDone, standings } from "./mugung-logic.js";
import { ARENA, FINISH_Z, ZONES } from "../world.js";

const PATH = "rooms/mugung";
const START_Z = 20.5;     // 출발선
const SLOW = 0.4;         // 경기 중에는 평소의 40% 속도로 걷는다
const GRACE = 450;        // 돌아본 직후 이만큼(ms)은 봐준다
const COUNTDOWN = 3000;
const LIMIT = 90000;      // 한 판은 길어도 90초. 그때까지 못 온 사람은 미도착

export default {
  id: "mugung",
  title: "애민어 꽃이 피었습니다",
  hidePet: true, // 이 게임은 순위만 겨룬다. 하는 동안에는 화면 위의 애민어 근성 표시를 숨긴다
  mount(ctx) {
    const { net, player, world } = ctx;
    let state = { round: 0, startAt: 0, seed: 1 };
    let joined = false, finished = false, myRound = null, readyFor = null, last = null, members = [];
    let prev = "wait", asked = 0, shown = "";

    // 화면 구석의 작은 안내판
    const status = h("p", { class: "p-status" });
    const list = h("ul", { class: "roster" });
    const readyBtn = h("button", { class: "g-btn gold", type: "button", onTap: toggleReady }, "준비!");
    const leaveBtn = h("button", { class: "g-btn", type: "button", onTap: leave }, "나가기");
    const box = h("div", { class: "p-box" }, h("h2", {}, "애민어 꽃이 피었습니다"), status, list, h("div", { class: "p-row" }, readyBtn, leaveBtn));
    box.hidden = true;
    ctx.panel.append(box);

    // 지금 단계: wait(첫 판 전) / count(카운트다운) / run(진행 중) / done(끝)
    function phase() {
      if (!state.startAt) return "wait";
      const t = net.now() - state.startAt;
      if (t < 0) return "count";
      return t > LIMIT || allDone(members, state.round) ? "done" : "run";
    }

    // 출발선으로 보낸다. 사람마다 자리가 겹치지 않게 고유 번호로 좌우 위치를 정한다.
    function toLine() {
      let hash = 0;
      for (const ch of ctx.id) hash = (hash * 31 + ch.charCodeAt(0)) % 1000;
      const spread = hash / 1000; // 0~1
      player.teleport(ARENA.x - 9 + spread * 18, START_Z);
      last = null;
    }

    function join() {
      joined = true; finished = false; readyFor = null; prev = phase();
      ctx.me.update({ room: "mugung", ready: null, doneRound: null, doneMs: null });
      world.setArea("mugung");
      toLine();
      ctx.flash("");
      box.hidden = false;
    }
    function leave() {
      joined = false; readyFor = null;
      ctx.me.update({ room: null, ready: null, doneRound: null, doneMs: null });
      player.locked = false; player.speed = 1;
      world.setArea("lobby");
      const door = ZONES.find((z) => z.id === "mugung");
      player.teleport(door.x, door.z + 3.5); // 로비의 문 앞으로
      ctx.flash("");
      box.hidden = true;
    }
    // 준비를 켜고 끈다. 준비는 "다음 판 번호"로 올려서, 지난 판의 준비가 남아 있어도 다시 쳐 주지 않는다.
    function toggleReady() {
      const p = phase();
      if (p === "count" || p === "run") return;
      readyFor = readyFor === state.round + 1 ? null : state.round + 1;
      ctx.me.update({ ready: readyFor });
    }
    // 다음 판을 연다. 여러 명이 동시에 불러도 판 번호가 맞는 한 명만 통과한다.
    function start() {
      const round = state.round, startAt = net.now() + COUNTDOWN, seed = (Math.random() * 1e9) | 0;
      net.tx(PATH, (cur) => ((cur?.round || 0) === round ? { round: round + 1, startAt, seed } : undefined));
    }
    function arrive() {
      finished = true;
      const ahead = members.filter((m) => m.id !== ctx.id && m.doneRound === myRound).length;
      ctx.me.update({ doneRound: myRound, doneMs: Math.round(net.now() - state.startAt) });
      ctx.toast(`${ahead + 1}등 도착!`);
    }

    const left = (m) => Math.max(0, (m.z ?? START_Z) - FINISH_Z); // 결승선까지 남은 거리
    function drawList(p) {
      const table = standings(members, state.round, left);
      if (p === "done" && !table.some((m) => m.rank)) p = "wait"; // 보여 줄 결과가 없으면(막 들어왔으면) 대기 화면으로
      const rows = table.map((m) => {
        const readyNext = m.ready === state.round + 1;
        const text =
          m.rank ? `${m.rank}등 ${m.name} · ${(m.doneMs / 1000).toFixed(1)}초${p === "done" && readyNext ? " ✓" : ""}` :
          p === "wait" ? `${m.name} · ${readyNext ? "준비 완료" : "대기 중"}` :
          p === "done" ? `${m.name} · 미도착${readyNext ? " ✓" : ""}` :
          `${m.name} · ${left(m).toFixed(1)}m`;
        return { me: m.id === ctx.id, text };
      });
      const key = JSON.stringify(rows);
      if (key === shown) return; // 바뀌었을 때만 다시 그린다
      shown = key;
      list.replaceChildren(...rows.map((r) => h("li", { class: r.me ? "me" : "" }, r.text)));
    }

    const offState = net.on(PATH, (v) => {
      state = { round: v?.round || 0, startAt: v?.startAt || 0, seed: v?.seed || 1 };
      if (state.round !== myRound) { // 새 판: 참가자는 출발선으로
        const first = myRound === null;
        myRound = state.round; finished = false;
        if (joined && !first) toLine();
      }
    });
    const offPlayers = ctx.onPlayers(() => { members = ctx.membersOf("mugung"); });

    return {
      get joined() { return joined; },
      join,
      update() {
        const p = phase(), now = net.now();
        let watching = null, chant = "";
        if (p === "run") {
          const ph = phaseAt(state.seed, now - state.startAt);
          watching = ph.watching;
          chant = watching ? "멈춰!" : CHANT.slice(0, Math.max(1, Math.ceil(ph.progress * CHANT.length)));
        } else if (p === "count") chant = String(Math.ceil((state.startAt - now) / 1000));
        world.setWatching(watching);
        if (!joined) { ctx.setChant("", false); return; }
        ctx.setChant(chant, watching === true);

        const running = p === "run" && !finished;
        player.locked = p === "count";
        player.speed = running ? SLOW : 1;
        if (running) {
          const { x, z } = player.pos;
          const moved = last && Math.hypot(x - last.x, z - last.z) > 0.002;
          const ph = phaseAt(state.seed, now - state.startAt);
          if (watching && ph.since > GRACE && moved) {
            toLine();
            ctx.toast("걸렸다! 출발선으로");
            ctx.flash("red");
          } else if (z < FINISH_Z) arrive();
        }
        last = { ...player.pos };

        const waiting = p === "wait" || p === "done";
        // 모두 준비했으면 시작한다 (실패했을 때를 대비해 1.5초마다 다시 시도)
        if (waiting && allReady(members, state.round) && now - asked > 1500) { asked = now; start(); }
        // 판이 끝난 순간에 결과를 한 번 알린다
        if (prev === "run" && p === "done") {
          const top = standings(members, state.round, left)[0];
          ctx.toast(top?.rank ? `1등 ${top.name}!` : "시간 끝! 아무도 못 왔다");
        }
        prev = p;

        drawList(p);
        const readyCount = members.filter((m) => m.ready === state.round + 1).length;
        const mine = standings(members, state.round, left).find((m) => m.id === ctx.id);
        status.textContent =
          waiting ? `${p === "done" && mine?.rank ? "결과 · " : ""}모두 준비하면 시작 (${readyCount}/${members.length})` :
          p === "count" ? "준비…" :
          finished ? `${mine?.rank ? mine.rank + "등 " : ""}도착! 남은 사람 구경` : watching ? "멈춰!" : "지금이야, 가!";
        readyBtn.hidden = !waiting;
        readyBtn.textContent = readyFor === state.round + 1 ? "준비 취소" : "준비!";
      },
      unmount() { offState(); offPlayers(); box.remove(); },
    };
  },
};
