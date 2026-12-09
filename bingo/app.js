"use strict";

/* board = { n: 이름, s: 크기(3~5), c: 칸 글자 s*s개, d: 도장 "0101..." } */
function readBoard(o) {
  if (!o || ![3, 4, 5].includes(o.s) || !Array.isArray(o.c) || o.c.length !== o.s * o.s) return null;
  const d = String(o.d || "");
  return { n: cleanName(o.n), s: o.s, c: o.c.map((x) => cut(x, CELL)), d: Array.from({ length: o.c.length }, (_, i) => (d[i] === "1" ? "1" : "0")).join("") };
}
const blank = (s = 4) => ({ n: cleanName(store.get("name")), s, c: Array(s * s).fill(""), d: "0".repeat(s * s) });
function linesOf(s) {
  const r = Array.from({ length: s }, (_, i) => i);
  return [...r.map((y) => r.map((x) => y * s + x)), ...r.map((x) => r.map((y) => y * s + x)), r.map((i) => i * s + i), r.map((i) => i * s + (s - 1 - i))];
}
const bingos = (b) => linesOf(b.s).filter((l) => l.every((i) => b.d[i] === "1"));
const hashFor = (b) => "#b=" + pack(b);

function grid(b, onclick, label) {
  const win = new Set(bingos(b).flat());
  return h("div", { class: "grid", style: `--s:${b.s}` }, b.c.map((t, i) => {
    const done = b.d[i] === "1", cls = `cell${done ? " done" : ""}${win.has(i) ? " win" : ""}${t.length > 10 ? " long" : ""}`;
    return onclick
      ? h("button", { class: cls, type: "button", "aria-label": `${i + 1}번 칸, ${t || "비어 있음"}${done ? ", 완료" : ""}${label}`, onclick: () => onclick(i) }, t || "+")
      : h("div", { class: cls }, t);
  }));
}

/* ---------- 내 판 ---------- */
let mode = "write";
function mine() {
  let b = readBoard(store.get("bingo")) || blank();
  const holder = h("div"), status = h("p", { class: "status", "aria-live": "polite" });
  const name = nameField();
  if (b.n) name.value = b.n;
  name.addEventListener("input", () => { b.n = cleanName(name.value); store.set("name", b.n); store.set("bingo", b); });
  const save = () => { store.set("bingo", b); draw(); };
  const draw = (focus) => {
    const filled = b.c.filter(Boolean).length, n = bingos(b).length, stamped = [...b.d].filter((x) => x === "1").length;
    holder.replaceChildren(grid(b, tap, mode === "write" ? ". 눌러서 쓰기" : ". 눌러서 도장"));
    status.textContent = stamped ? `도장 ${stamped}개, 빙고 ${n}줄` : `${b.s * b.s}칸 중 ${filled}칸을 채웠어요`;
    if (focus != null) holder.querySelectorAll(".cell")[focus].focus({ preventScroll: true });
  };
  const tap = (i) => {
    if (mode === "write") return edit(i);
    if (!b.c[i]) return toast("먼저 목표를 써주세요");
    const before = bingos(b).length;
    b.d = b.d.slice(0, i) + (b.d[i] === "1" ? "0" : "1") + b.d.slice(i + 1);
    store.set("bingo", b);
    draw(i);
    const after = bingos(b).length;
    if (after > before) { toast(`빙고 ${after}줄!`); track("bingo"); }
  };
  const edit = (i) => {
    const input = h("input", { class: "box", maxlength: CELL, value: b.c[i], "aria-label": "목표", autocomplete: "off", placeholder: "새해에 이루고 싶은 것" });
    const put = (t) => {
      b.c[i] = cut(t, CELL);
      if (!b.c[i]) b.d = b.d.slice(0, i) + "0" + b.d.slice(i + 1); // 지운 칸의 도장도 지운다
      dlg.close(); store.set("bingo", b); draw(i);
    };
    const ideas = shuffle(IDEAS.filter((t) => !b.c.includes(t))).slice(0, 5);
    const dlg = h("dialog", { class: "edit", "aria-label": `${i + 1}번 칸 쓰기` },
      h("form", { onsubmit: (ev) => { ev.preventDefault(); put(input.value); } }, input,
        h("div", { class: "ideas" }, ideas.map((t) => h("button", { type: "button", onclick: () => put(t) }, t))),
        h("div", { class: "actions" }, h("button", { class: "btn" }, "칸에 적기"), btn("닫기", () => dlg.close(), "plain"))));
    dlg.addEventListener("close", () => dlg.remove());
    document.body.append(dlg);
    dlg.showModal();
    input.focus(); input.select();
  };
  const radio = (group, value, label, checked, onchange) => h("label", {}, h("input", { type: "radio", name: group, value, checked, onchange }), h("span", {}, label));
  const resize = (s) => {
    // 쓴 칸을 앞으로 모아 옮긴다. 줄이면 넘치는 칸은 사라지므로 먼저 묻는다
    const kept = b.c.map((t, i) => [t, b.d[i]]).filter(([t]) => t);
    if (kept.length > s * s && !window.confirm(`칸이 줄어서 목표 ${kept.length - s * s}개가 지워져요. 계속할까요?`)) return mine();
    const next = blank(s);
    b = { n: b.n, s, c: next.c.map((_, i) => (kept[i] ? kept[i][0] : "")), d: next.c.map((_, i) => (kept[i] ? kept[i][1] : "0")).join("") };
    save();
  };
  const ready = () => {
    if (b.c.some(Boolean)) return true;
    toast("목표를 하나라도 써주세요");
    return false;
  };
  show(h("div", { class: "single" },
    h("article", { class: "paper board" },
      h("h1", {}, "2027 빙고"),
      h("div", { class: "to" }, name, h("span", {}, "의 새해")),
      holder, status),
    h("div", { class: "tools" },
      h("fieldset", { class: "seg" }, h("legend", {}, "칸을 누르면"),
        radio("mode", "write", "쓰기", mode === "write", () => { mode = "write"; draw(); }), radio("mode", "stamp", "도장 찍기", mode === "stamp", () => { mode = "stamp"; draw(); })),
      h("fieldset", { class: "seg" }, h("legend", {}, "크기"), [3, 4, 5].map((s) => radio("size", s, `${s}×${s}`, b.s === s, () => resize(s))))),
    h("div", { class: "actions two" },
      btn("빈칸 채워줘", () => {
        const pool = shuffle(IDEAS.filter((t) => !b.c.includes(t)));
        b.c = b.c.map((t) => t || pool.pop() || "");
        save();
      }),
      btn("이미지로 저장", () => ready() && openImage(() => drawBoard(b), "2027-빙고.png"), "plain"),
      btn("링크로 공유하기", () => ready() && shareLink(hashFor(b), `${b.n || "나"}의 2027 빙고. 같이 하자`), "plain"),
      btn("전부 지우기", () => { if (window.confirm("빙고판을 전부 지울까요? 되돌릴 수 없어요.")) { store.set("bingo", null); mode = "write"; mine(); } }, "plain")),
    h("p", { class: "note" }, "빙고판은 이 브라우저에만 저장돼요. 방문 기록을 지우면 사라지니 이미지나 링크로도 남겨두세요.")));
  draw();
}

/* ---------- 받은 판 ---------- */
function theirs(b) {
  const n = bingos(b).length;
  show(h("div", { class: "single" },
    h("article", { class: "paper board" },
      h("h1", {}, "2027 빙고"),
      h("div", { class: "to" }, h("span", { class: "hand" }, b.n || "익명"), h("span", {}, "의 새해")),
      grid(b), h("p", { class: "status" }, n ? `빙고 ${n}줄` : "이제 시작이에요")),
    h("div", { class: "actions" },
      btn("내 빙고판 만들기", () => { setHash(""); mine(); }),
      btn("이 목표 그대로 나도 하기", () => {
        const old = readBoard(store.get("bingo"));
        if (old && old.c.some(Boolean) && !window.confirm("지금 내 빙고판이 이 목표로 바뀌어요. 계속할까요?")) return;
        store.set("bingo", { ...b, n: cleanName(store.get("name")), d: "0".repeat(b.s * b.s) });
        setHash(""); mine();
      }, "plain")),
    h("p", { class: "note" }, "링크를 보낸 순간의 빙고판이에요. 그 뒤에 찍은 도장은 새 링크를 받아야 보여요.")));
}

/* ---------- 이미지 ---------- */
async function drawBoard(b) {
  const W = 1080, H = 1350, { cv, g, put, hand, sign, sticker, wrap, shadow } = await makeCanvas(W, H, "2027 빙고의새해완료줄0123456789" + b.n + b.c.join(""));
  const ink = cssVar("--ink"), pen = cssVar("--pen"), red = cssVar("--stamp"), n = bingos(b).length, win = new Set(bingos(b).flat());
  wrap(true);
  shadow(true);
  g.save(); g.translate(W / 2, H / 2); g.rotate(.022); g.fillStyle = cssVar("--deep"); g.fillRect(60 - W / 2, 60 - H / 2, W - 120, H - 120); g.restore();
  g.fillStyle = "#fff"; g.fillRect(60, 60, W - 120, H - 120);
  shadow(false);
  sticker("2027 빙고", W / 2, 148, 100, cssVar("--deep"));
  put(b.n ? `${b.n}의 새해` : "새해", 110, 248, `64px ${hand}`, pen, "left", 600);
  if (n) put(`빙고 ${n}줄`, W - 110, 252, `46px ${sign}`, red, "right");
  const x0 = 110, y0 = 310, side = W - 220, cell = side / b.s, size = { 3: 60, 4: 47, 5: 38 }[b.s];
  b.c.forEach((t, i) => {
    const x = x0 + (i % b.s) * cell, y = y0 + Math.floor(i / b.s) * cell;
    if (win.has(i)) { g.fillStyle = "#FFF0A8"; g.fillRect(x, y, cell, cell); }
    g.strokeStyle = ink; g.lineWidth = 3; g.strokeRect(x, y, cell, cell);
    g.font = `${size}px ${hand}`;
    const lines = []; // 띄어쓰기에서 줄을 바꾸고, 한 낱말이 길면 글자에서 끊는다
    for (const word of t.split(" ")) {
      const last = lines[lines.length - 1];
      if (last != null && g.measureText(`${last} ${word}`).width <= cell - 24) { lines[lines.length - 1] = `${last} ${word}`; continue; }
      let part = "";
      for (const ch of word) { if (part && g.measureText(part + ch).width > cell - 24) { lines.push(part); part = ch; } else part += ch; }
      lines.push(part);
    }
    lines.forEach((s, k) => put(s, x + cell / 2, y + cell / 2 + (k - (lines.length - 1) / 2) * size * 1.12, `${size}px ${hand}`, pen, "center"));
    if (b.d[i] === "1") {
      g.save(); g.globalAlpha = .8; g.strokeStyle = red; g.lineWidth = 9; g.beginPath(); g.arc(x + cell / 2, y + cell / 2, cell * .4, 0, 7); g.stroke(); g.restore();
    }
  });
  return cv;
}

startRouting(() => {
  const raw = hashParams().get("b"), b = raw && readBoard(unpack(raw));
  if (raw && !b) setTimeout(() => toast("빙고 링크가 잘렸어요. 링크를 다시 받아주세요"));
  if (b) { track("from-link"); theirs(b); } else mine();
});
