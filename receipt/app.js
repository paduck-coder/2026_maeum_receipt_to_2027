"use strict";

/* person = { name, answers: "0213...(15자리)", rec: [좋았던 달, 길었던 달, 많이 한 말, 두고 갈 것], word } */
let friend = null;    // 비교할 상대 (공유 링크로 왔거나, 옆 사람이 이어서 할 때)
let passPlay = false; // 한 기기로 둘이 하는 중이면 저장된 내 결과를 덮어쓰지 않는다
const TOTAL = QUESTIONS.length + RECORDS.length + 1;

function person(name, answers, rec, word) {
  const okA = typeof answers === "string" && answers.length === QUESTIONS.length &&
    [...answers].every((c, i) => /\d/.test(c) && QUESTIONS[i].options[+c]);
  const r = String(rec ?? "").split(".").map(Number);
  const okR = r.length === RECORDS.length && r.every((n, i) => Number.isInteger(n) && RECORDS[i].options[n]);
  return okA && okR ? { name: cleanName(name) || "익명", answers, rec: r, word: cut(word, 30) } : null;
}
const samePerson = (a, b) => !!a && !!b && a.name === b.name && a.answers === b.answers && a.rec.join() === b.rec.join();
function loadMine() { const o = store.get("receipt"); return o && person(o.name, o.answers, (o.rec || []).join("."), o.word); }

/* ---------- 채점 ---------- */
const picks = (p) => [...p.answers].map((c, i) => ({ ...QUESTIONS[i].options[+c], m: QUESTIONS[i].m }));
function scores(p) {
  const s = { e: 0, p: 0, r: 0 };
  picks(p).forEach((o, i) => { s[QUESTIONS[i].axis] += o.s; });
  return s;
}
const typeKey = (p) => Object.values(scores(p)).map((v) => (v > 0 ? "+" : "-")).join("");
const typeOf = (p) => TYPES[typeKey(p)];
const total = (p) => picks(p).reduce((sum, o) => sum + o.cost, 0);
const MAX = 15; // 한 축의 최대 점수
function likeness(a, b) { // 축 3개의 점수 차이. 완전히 같으면 100, 정반대면 0
  const x = scores(a), y = scores(b);
  const gap = Object.keys(AXES).reduce((s, k) => s + Math.abs(x[k] - y[k]), 0);
  return Math.round(100 * (1 - gap / (MAX * 2 * 3)));
}

/* ---------- 링크 ---------- */
function hashFor(a, b) {
  const q = new URLSearchParams({ a: a.answers, n: a.name, k: a.rec.join(".") });
  if (b) { q.set("b", b.answers); q.set("m", b.name); q.set("l", b.rec.join(".")); }
  else if (a.word) q.set("w", a.word);
  return "#" + q;
}

/* ---------- 영수증 표 ---------- */
function ledger(list, { rows = QUESTIONS.length, fresh = false, sum } = {}) {
  const body = Array.from({ length: rows }, (_, i) => {
    const o = list[i];
    return h("tr", { class: fresh && i === list.length - 1 && "fresh" },
      h("td", { class: "mon" }, o ? o.m : ""), h("td", {}, o ? o.item : ""), h("td", { class: "num" }, o ? won(o.cost) : ""));
  });
  return h("table", { class: "ledger" },
    h("thead", {}, h("tr", {}, h("th", { scope: "col", class: "mon" }, "날짜"), h("th", { scope: "col" }, "마음 쓴 곳"), h("th", { scope: "col", class: "num" }, "금액"))),
    h("tbody", {}, body),
    h("tfoot", {}, h("tr", {}, h("th", { scope: "row", colspan: 2 }, "합계"), h("td", { class: "num" }, sum ? won(sum) : ""))));
}

/* ---------- 화면: 시작 ---------- */
function startScreen() {
  const input = nameField(!passPlay);
  const form = h("form", { class: "paper", onsubmit: (ev) => {
    ev.preventDefault();
    const name = readName(input, !passPlay);
    if (name) quiz(name);
  } },
    h("h1", { class: "paper-title" }, "영수증"),
    h("p", { class: "paper-sub" }, "2026년에 쓴 마음"),
    h("div", { class: "to" }, input, h("span", {}, "귀하")),
    h("p", { class: "lead" }, friend
      ? `${friend.name}님의 영수증이 먼저 나왔어요. 질문 ${TOTAL}개에 답하면 두 장을 합쳐서 볼 수 있어요.`
      : `1월부터 12월까지 올해 어디에 마음을 썼는지 질문 ${TOTAL}개로 정산해 드려요. 3분이면 끝나요.`),
    ledger([], { rows: 3 }),
    h("button", { class: "btn wide" }, "정산 시작"));
  show(h("div", { class: "start" }, form, h("p", { class: "note" }, "답변은 서버에 저장되지 않아요. 재미로만 봐주세요.")));
}

/* ---------- 화면: 질문 ---------- */
function quiz(name) {
  const chosen = []; // 앞 15개는 채점 문항, 뒤 4개는 결산 문항의 선택지 번호
  const step = (forward) => {
    let locked = false; // 연타로 다음 질문까지 눌리는 것 방지
    const i = chosen.length;
    const scored = QUESTIONS[i], item = scored || RECORDS[i - QUESTIONS.length];
    const back = i > 0 && textBtn("이전 질문", () => { if (!locked) { chosen.pop(); step(false); } });
    let when, body;
    if (item) {
      when = scored && scored.m !== "연중" ? `2026년 ${scored.m}` : "2026년 전체";
      body = [h("h1", {}, item.q), h("div", { class: item.grid ? "options months" : "options" }, item.options.map((o, k) =>
        h("button", { class: "option", type: "button", onclick: (ev) => {
          if (locked) return;
          locked = true;
          ev.currentTarget.classList.add("picked");
          setTimeout(() => { chosen.push(k); step(true); }, 180);
        } }, scored ? o.t : o)))];
    } else {
      when = "마지막 질문";
      const word = h("input", { class: "box", id: "word", maxlength: 30, placeholder: "예: 그래도 끝까지 왔네", autocomplete: "off", "aria-label": WORD_QUESTION });
      body = [h("h1", {}, WORD_QUESTION), h("form", { class: "actions", onsubmit: (ev) => {
        ev.preventDefault();
        finish(person(name, chosen.slice(0, QUESTIONS.length).join(""), chosen.slice(QUESTIONS.length).join("."), word.value));
      } }, word, h("p", { class: "note" }, "영수증 맨 아래에 적혀요. 비워둬도 되고, 공유하면 받은 사람도 볼 수 있어요."),
        h("button", { class: "btn" }, "영수증 뽑기"))];
    }
    const done = chosen.slice(0, QUESTIONS.length).map((k, n) => ({ ...QUESTIONS[n].options[k], m: QUESTIONS[n].m }));
    show(h("div", { class: "quiz" },
      h("section", {}, h("p", {}, `${i + 1} / ${TOTAL}, ${when}`), body, back),
      h("aside", { class: "paper", "aria-label": "방금까지 적힌 내역" },
        h("div", { class: "to", style: "margin-top:0" }, h("span", { class: "hand" }, name), h("span", {}, "귀하")),
        ledger(done.slice(-5), { rows: 5, fresh: forward && !!done.length && i <= QUESTIONS.length, sum: done.reduce((s, o) => s + o.cost, 0) }))));
  };
  step(false);
}
function finish(p) {
  if (!passPlay) store.set("receipt", p);
  track("done");
  setHash(hashFor(p));
  resultScreen(p, true);
}

/* ---------- 화면: 결과 ---------- */
const stampLines = (s) => (s.length === 4 ? [s.slice(0, 2), s.slice(2)] : [s]); // 4글자는 두 줄로
function restart() { friend = null; passPlay = false; setHash(""); startScreen(); }
function monthStory([best, long]) {
  return best === long
    ? `제일 좋았던 달도, 제일 길었던 달도 ${MONTHS[best]}이에요. 2026년은 사실상 ${MONTHS[best]}이었네요.`
    : `${MONTHS[best]}이 제일 좋았고, ${MONTHS[long]}이 제일 길었어요. ${long < best ? "긴 달을 지나서 좋은 달이 왔네요." : "좋았던 달 덕분에 긴 달을 버텼네요."}`;
}
function resultScreen(p, mine) {
  const t = typeOf(p), list = picks(p);
  const big = list.reduce((a, b) => (b.cost > a.cost ? b : a)), small = list.reduce((a, b) => (b.cost < a.cost ? b : a));
  const other = mine ? friend : loadMine();
  const canPair = other && !samePerson(other, p);
  const pairBtn = canPair && btn(mine ? `${other.name}님 영수증과 합치기` : "내 영수증과 합치기", () => { track("pair"); pairScreen(other, p); });
  const second = canPair ? "plain" : "";
  const actions = mine
    ? [pairBtn,
       btn("링크 보내서 같이 하기", () => shareLink(hashFor(p), `${p.name}님의 2026년은 “${t.name}”. 네 것도 뽑아서 합쳐보자`), second),
       !friend && btn("옆 사람이 이어서 하기", () => { friend = p; passPlay = true; setHash(""); startScreen(); }, "plain"),
       btn("이미지로 저장", () => openImage(() => drawReceipt(p), "2026-마음영수증.png"), "plain")]
    : [pairBtn, btn("나도 뽑고 합쳐보기", () => { friend = p; passPlay = false; setHash(""); startScreen(); }, second)];

  show(h("div", { class: "result" },
    h("article", { class: "paper" },
      h("p", { class: "paper-title" }, "영수증"),
      h("p", { class: "paper-sub" }, "2026년에 쓴 마음"),
      h("div", { class: "to" }, h("span", { class: "hand" }, p.name), h("span", {}, "귀하")),
      ledger(list, { sum: total(p) }),
      h("div", { class: "type-row" },
        h("p", {}, "위 사람은 2026년을"),
        h("h1", {}, t.name),
        h("p", {}, "신분으로 살았음을 확인함"),
        h("div", { class: "stamp press", "aria-hidden": "true" }, stampLines(t.stamp).map((s) => h("div", {}, s)))),
      p.word && h("p", { class: "hand", style: "margin-top:.75rem" }, p.word)),
    h("div", { class: "detail" },
      h("p", {}, t.desc),
      h("section", {}, h("h2", {}, "2026년 결산"), h("p", { style: "margin-bottom:.9rem" }, monthStory(p.rec)),
        facts([["가장 큰 지출", `${big.item} ${won(big.cost)}`], ["가장 아낀 곳", `${small.item} ${won(small.cost)}`],
          ["올해의 말", RECORDS[2].options[p.rec[2]]], ["두고 갈 것", RECORDS[3].options[p.rec[3]]]])),
      h("section", {}, h("h2", {}, "정산 의견"),
        facts([["잘 쓴 마음", t.good], ["새어 나간 마음", t.bad], ["돌려받을 것", t.refund], ["잘 맞는 사람", TYPES[t.match].name], ["내년 숙제", t.next]])),
      h("div", { class: "actions" }, actions),
      mine && textBtn("처음부터 다시 하기", restart))));
}

/* ---------- 화면: 둘이 합산 ---------- */
function pairScreen(a, b) {
  setHash(hashFor(a, b));
  const x = scores(a), y = scores(b), like = likeness(a, b);
  const [na, nb] = a.name === b.name ? [a.name + "1", b.name + "2"] : [a.name, b.name];
  const verdict = like >= 80 ? "거의 한 사람이 두 번 결제했어요"
    : like >= 60 ? "말 안 해도 반쯤은 통해요"
    : like >= 40 ? "닮은 만큼 다른, 제일 심심하지 않은 조합"
    : "반대라서 서로 없는 걸 채워줘요";
  const axes = Object.entries(AXES).map(([k, ax]) => {
    // 이름표는 눈금 위치만큼 당겨서, 양 끝에 있어도 종이 밖으로 나가지 않게 한다
    const mark = (cls, name, v) => {
      const at = ((v + MAX) / (MAX * 2)) * 100;
      return [h("span", { class: `mark ${cls}`, style: `left:${at}%;translate:-${at}% 0` }, name), h("span", { class: `tick ${cls}`, style: `left:${at}%` })];
    };
    const same = x[k] > 0 === y[k] > 0;
    const line = same ? ax.same[x[k] > 0 ? "plus" : "minus"] : x[k] > 0 ? ax.diff(na, nb) : ax.diff(nb, na);
    return h("div", { class: "axis" },
      h("div", { class: "ends" }, h("span", {}, ax.minus), h("h3", {}, ax.title), h("span", {}, ax.plus)),
      h("div", { class: "scale" }, mark("a", na, x[k]), mark("b", nb, y[k])),
      h("p", {}, line));
  });
  const shared = picks(a).filter((o, i) => a.answers[i] === b.answers[i]);
  const both = (i) => { const [s, t] = [a, b].map((p) => RECORDS[i].options[p.rec[i]]); return s === t ? `둘 다 ${s}` : `${na} ${s}, ${nb} ${t}`; };
  const out = h("p", { class: "penalty-out", "aria-live": "polite" }, "누가 걸릴지는 아무도 몰라요.");

  show(h("div", { class: "pair" },
    h("article", { class: "paper" },
      h("h1", { class: "paper-title", style: "font-size:2.4rem;letter-spacing:.06em;margin-right:-.06em" }, "합산 영수증"),
      h("div", { class: "pair-names" },
        h("div", {}, h("span", { class: "hand" }, na), h("small", {}, typeOf(a).name)),
        h("span", {}, "+"),
        h("div", {}, h("span", { class: "hand" }, nb), h("small", {}, typeOf(b).name))),
      h("div", { class: "score" }, h("p", {}, "닮은 정도 ", h("b", {}, `${like}%`)), h("p", {}, verdict),
        h("p", {}, `둘이 쓴 마음 ${won(total(a) + total(b))}`)),
      axes),
    h("section", {}, h("h2", {}, "둘의 2026년"),
      facts([["좋았던 달", both(0)], ["길었던 달", both(1)], ["올해의 말", both(2)], ["두고 갈 것", both(3)]])),
    h("section", {}, h("h2", {}, shared.length ? `똑같이 고른 답 ${shared.length}개` : "똑같이 고른 답이 하나도 없어요"),
      shared.length ? h("ul", { class: "same-list" }, shared.map((o) => h("li", {}, `${o.m}: ${o.t}`))) : h("p", {}, "이것도 쉽지 않은데 해냈네요.")),
    h("section", {}, h("h2", {}, "벌칙 뽑기"), out,
      btn("벌칙 뽑기", () => { out.textContent = `${pick([na, nb])}님: ${pick(PENALTIES)}`; })),
    h("div", { class: "actions two" },
      btn("합산 결과 공유하기", () => shareLink(hashFor(a, b), `${na}님과 ${nb}님, 닮은 정도 ${like}%`), "plain"),
      btn("새로 정산하기", restart, "plain"))));
}

/* ---------- 이미지 ---------- */
async function drawReceipt(p) {
  const t = typeOf(p), list = picks(p), W = 1080, H = 1920;
  const { cv, g, put, form, hand, sign, sticker, wrap, shadow } = await makeCanvas(W, H,
    "영수증귀하합계날짜마음쓴곳금액2026년에위사람은을신분으로살았음을확인함0123456789,월연중 " + p.name + p.word + t.name + t.stamp + list.map((o) => o.item).join(""));
  const ink = cssVar("--ink"), pen = cssVar("--pen"), red = cssVar("--stamp"), soft = cssVar("--ink-soft");
  wrap(false);
  const L = 80, R = W - 80, T = 80, B = H - 110;
  const sheet = (color) => {
    g.fillStyle = color; g.beginPath(); g.moveTo(L, T); g.lineTo(R, T); g.lineTo(R, B);
    for (let i = 0; i < 25; i++) { const w = (R - L) / 25; g.lineTo(R - w * (i + .5), B + 22); g.lineTo(R - w * (i + 1), B); }
    g.fill();
  };
  shadow(true);
  g.save(); g.translate(W / 2, H / 2); g.rotate(.018); g.translate(-W / 2, -H / 2); sheet(cssVar("--deep")); g.restore();
  sheet("#fff");
  shadow(false);

  const l = L + 55, r = R - 55;
  sticker("영 수 증", W / 2, 165, 100, cssVar("--deep"));
  put("2026년에 쓴 마음", W / 2, 250, `500 32px ${form}`, ink, "center");
  put(p.name, l + 10, 322, `70px ${hand}`, pen, "left", 620);
  put("귀하", r, 328, `500 36px ${form}`, ink, "right");
  g.fillStyle = ink; g.fillRect(l, 364, r - l, 4);

  const top = 396, rowH = 64, c1 = l + 120, c2 = r - 230, rows = list.length + 2, end = top + rowH * rows;
  g.fillStyle = soft; g.fillRect(l, top, r - l, rowH); g.fillRect(l, end - rowH, c2 - l, rowH);
  g.strokeStyle = ink; g.lineWidth = 2;
  const line = (x1, y1, x2, y2) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
  for (let i = 1; i < rows; i++) line(l, top + rowH * i, r, top + rowH * i);
  line(c1, top, c1, end - rowH); line(c2, top, c2, end);
  g.lineWidth = 4; g.strokeRect(l, top, r - l, rowH * rows);
  const mid = (i) => top + rowH * (i + .5), label = `500 30px ${form}`, write = `44px ${hand}`;
  put("날짜", l + 18, mid(0), label, ink); put("마음 쓴 곳", c1 + 18, mid(0), label, ink); put("금액", r - 18, mid(0), label, ink, "right");
  list.forEach((o, i) => {
    put(o.m, l + 18, mid(i + 1), write, pen, "left", 95);
    put(o.item, c1 + 18, mid(i + 1), write, pen, "left", c2 - c1 - 36);
    put(won(o.cost), r - 18, mid(i + 1), write, pen, "right");
  });
  put("합계", l + 18, mid(rows - 1), label, ink); put(won(total(p)), r - 18, mid(rows - 1), write, pen, "right", 200);

  const y = end + 62;
  put("위 사람은 2026년을", l, y, `500 32px ${form}`, ink);
  g.font = `60px ${sign}`;
  g.fillStyle = cssVar("--marker"); g.fillRect(l - 6, y + 66, Math.min(g.measureText(t.name).width, 590) + 12, 30);
  put(t.name, l, y + 64, `60px ${sign}`, pen, "left", 590);
  put("신분으로 살았음을 확인함", l, y + 126, `500 32px ${form}`, ink);
  if (p.word) put(p.word, l, y + 196, `54px ${hand}`, pen, "left", r - l);
  g.save(); g.translate(r - 108, y + 66); g.rotate(-.22); g.globalCompositeOperation = "multiply";
  g.strokeStyle = red; g.lineWidth = 8; g.beginPath(); g.arc(0, 0, 102, 0, 7); g.stroke();
  g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 89, 0, 7); g.stroke();
  const lines = stampLines(t.stamp);
  lines.forEach((s, i) => put(s, 0, (i - (lines.length - 1) / 2) * 54, `54px ${sign}`, red, "center"));
  g.restore();
  return cv;
}

startRouting(() => {
  friend = null; passPlay = false;
  const q = hashParams();
  const a = person(q.get("n"), q.get("a"), q.get("k"), q.get("w")), b = person(q.get("m"), q.get("b"), q.get("l"));
  const mine = samePerson(a, loadMine());
  if (a && !mine) track("from-link");
  if (a && b) pairScreen(a, b);
  else if (a) resultScreen(a, mine);
  else startScreen();
});
