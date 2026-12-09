"use strict";

const app = document.getElementById("app");
const won = (n) => n.toLocaleString("ko-KR");
const STORE = "maeum-receipt-2026";

/* person = { name, answers: "021301203" } */
let me = null;        // 지금 푸는 사람
let friend = null;    // 비교할 상대 (공유 링크로 왔거나, 옆 사람이 이어서 할 때)
let passPlay = false; // 한 기기로 둘이 하는 중이면 저장된 내 결과를 덮어쓰지 않는다

/* ---------- 집계: 이름과 답변은 보내지 않고 횟수만 센다 ---------- */
const statsUrl = GOATCOUNTER_CODE && `https://${GOATCOUNTER_CODE}.goatcounter.com`;
const waiting = []; // 집계 스크립트가 뜨기 전에 생긴 이벤트
function track(path, title) {
  if (!statsUrl) return;
  const ev = { path, title, event: true };
  if (window.goatcounter && window.goatcounter.count) window.goatcounter.count(ev);
  else waiting.push(ev);
}
if (statsUrl) {
  window.goatcounter = { path: "/" };
  const s = document.createElement("script");
  s.async = true;
  s.src = "https://gc.zgo.at/count.js";
  s.dataset.goatcounter = statsUrl + "/count";
  s.onload = () => waiting.splice(0).forEach((ev) => window.goatcounter.count(ev));
  document.head.append(s);
}
async function showVisits(el) { // GoatCounter 설정에서 공개를 켰을 때만 숫자가 나온다
  if (!statsUrl) return;
  try {
    const res = await fetch(`${statsUrl}/counter//.json`);
    if (!res.ok) return;
    const n = Number(String((await res.json()).count).replace(/\D/g, ""));
    if (n) el.textContent = `지금까지 ${won(n)}명이 다녀갔어요.`;
  } catch { /* 못 불러오면 표시하지 않는다 */ }
}

/* ---------- 작은 도구 ---------- */
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "style") el.style.cssText = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  el.append(...kids.flat().filter((x) => x != null && x !== false)); // 문자열은 텍스트로만 들어간다
  return el;
}
function show(...nodes) {
  app.replaceChildren(...nodes);
  window.scrollTo(0, 0);
  const title = app.querySelector("h1");
  if (title) { title.tabIndex = -1; title.focus({ preventScroll: true }); }
}
let toastTimer;
function toast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("on"), 2600);
}
const cleanName = (s) => [...String(s || "").replace(/\s+/g, " ").trim()].slice(0, 8).join("");
const validAnswers = (s) => typeof s === "string" && s.length === QUESTIONS.length &&
  [...s].every((c, i) => /\d/.test(c) && QUESTIONS[i].options[+c]);
function person(name, answers) {
  return validAnswers(answers) ? { name: cleanName(name) || "익명", answers } : null;
}
const samePerson = (a, b) => !!a && !!b && a.name === b.name && a.answers === b.answers;

function loadMine() {
  try { const o = JSON.parse(localStorage.getItem(STORE)); return o && person(o.name, o.answers); }
  catch { return null; }
}
function saveMine(p) { try { localStorage.setItem(STORE, JSON.stringify(p)); } catch { /* 저장이 막힌 브라우저 */ } }

/* ---------- 채점 ---------- */
const picks = (p) => [...p.answers].map((c, i) => QUESTIONS[i].options[+c]);
function scores(p) {
  const s = { e: 0, p: 0, r: 0 };
  picks(p).forEach((o, i) => { s[QUESTIONS[i].axis] += o.s; });
  return s;
}
const typeKey = (p) => Object.values(scores(p)).map((v) => (v > 0 ? "+" : "-")).join("");
const typeOf = (p) => TYPES[typeKey(p)];
const total = (p) => picks(p).reduce((sum, o) => sum + o.cost, 0);

function fortuneOf(p) { // 같은 이름, 같은 답이면 항상 같은 운세
  let x = 2166136261;
  for (const c of p.name + p.answers) x = Math.imul(x ^ c.codePointAt(0), 16777619) >>> 0;
  const next = (n) => {
    x = Math.imul(x ^ (x >>> 15), 2246822519) >>> 0;
    x = (x ^ (x >>> 13)) >>> 0;
    return x % n;
  };
  const of = (list) => list[next(list.length)];
  return { month: next(12) + 1, line: of(FORTUNE.line), item: of(FORTUNE.item), care: of(FORTUNE.care) };
}

/* ---------- 링크: 결과를 주소의 # 뒤에 담는다. 서버로는 전송되지 않는다 ---------- */
function hashFor(a, b) {
  const q = new URLSearchParams({ a: a.answers, n: a.name });
  if (b) { q.set("b", b.answers); q.set("m", b.name); }
  return "#" + q;
}
const baseUrl = () => location.href.split("#")[0];
const setHash = (hash) => history.replaceState(null, "", hash || baseUrl());
function readHash() {
  const q = new URLSearchParams(location.hash.slice(1));
  return { a: person(q.get("n"), q.get("a")), b: person(q.get("m"), q.get("b")) };
}

async function shareLink(url, text) {
  if (navigator.share && matchMedia("(pointer: coarse)").matches) {
    try { await navigator.share({ title: "2026 마음 영수증", text, url }); track("share", "링크 공유"); return; }
    catch (err) { if (err.name === "AbortError") return; }
  }
  try { await navigator.clipboard.writeText(url); toast("링크를 복사했어요"); track("share", "링크 공유"); }
  catch { window.prompt("이 링크를 복사하세요", url); }
}

/* ---------- 영수증 조각 ---------- */
function ledger(list, { rows = QUESTIONS.length, fresh = -1 } = {}) {
  const body = Array.from({ length: rows }, (_, i) => {
    const o = list[i];
    return h("tr", { class: i === fresh && "fresh" }, h("td", {}, o ? o.item : ""), h("td", { class: "num" }, o ? won(o.cost) : ""));
  });
  return h("table", { class: "ledger" },
    h("thead", {}, h("tr", {}, h("th", { scope: "col" }, "마음 쓴 곳"), h("th", { scope: "col", class: "num" }, "금액"))),
    h("tbody", {}, body),
    h("tfoot", {}, h("tr", {}, h("th", { scope: "row" }, "합계"),
      h("td", { class: "num" }, list.length ? won(list.reduce((s, o) => s + o.cost, 0)) : ""))));
}
const facts = (rows) => h("dl", { class: "facts" }, rows.map(([k, v]) => h("div", {}, h("dt", {}, k), h("dd", {}, v))));

/* ---------- 화면: 시작 ---------- */
function startScreen() {
  const input = h("input", { class: "hand", id: "name", maxlength: 8, placeholder: "이름이나 별명", autocomplete: "off", "aria-label": "이름이나 별명" });
  const lead = friend
    ? `${friend.name}님의 영수증이 먼저 나왔어요. 질문 9개에 답하면 두 장을 합쳐서 볼 수 있어요.`
    : "올해 어디에 마음을 썼는지 질문 9개로 정산해 드려요. 1분이면 끝나요.";
  const form = h("form", { class: "paper", onsubmit: (ev) => {
    ev.preventDefault();
    const name = cleanName(input.value);
    if (!name) { toast("영수증에 적을 이름을 써주세요"); input.focus(); return; }
    quiz(name);
  } },
    h("h1", { class: "paper-title" }, "영수증"),
    h("p", { class: "paper-sub" }, "2026년에 쓴 마음"),
    h("div", { class: "to" }, input, h("span", {}, "귀하")),
    h("p", { class: "lead" }, lead),
    ledger([], { rows: 3 }),
    h("button", { class: "btn wide" }, "정산 시작"));
  const visits = h("p", { class: "note" });
  showVisits(visits);
  show(h("div", { class: "start" }, form, visits, h("p", { class: "note" }, "답변은 서버에 저장되지 않아요. 재미로만 봐주세요.")));
}

/* ---------- 화면: 질문 ---------- */
function quiz(name) {
  const chosen = [];
  let locked = false;
  const step = (fresh = -1) => {
    locked = false;
    const i = chosen.length;
    const item = QUESTIONS[i];
    const options = item.options.map((o, k) => h("button", { class: "option", type: "button", onclick: (ev) => {
      if (locked) return; // 연타로 다음 질문까지 눌리는 것 방지
      locked = true;
      ev.currentTarget.classList.add("picked");
      setTimeout(() => {
        chosen.push(k);
        if (chosen.length < QUESTIONS.length) step(chosen.length - 1);
        else finish(person(name, chosen.join("")));
      }, 180);
    } }, o.t));
    show(h("div", { class: "quiz" },
      h("section", {},
        h("p", {}, `질문 ${i + 1} / ${QUESTIONS.length}`),
        h("h1", {}, item.q),
        h("div", { class: "options" }, options),
        i > 0 && h("button", { class: "text-btn", type: "button", onclick: () => { if (!locked) { chosen.pop(); step(); } } }, "이전 질문")),
      h("aside", { class: "paper", "aria-label": "지금까지 적힌 내역" },
        h("div", { class: "to", style: "margin-top:0" }, h("span", { class: "hand" }, name), h("span", {}, "귀하")),
        ledger(chosen.map((k, n) => QUESTIONS[n].options[k]), { fresh }))));
  };
  step();
}
function finish(p) {
  track("test-done", "테스트 완료");
  me = p;
  if (!passPlay) saveMine(p);
  setHash(hashFor(p));
  resultScreen(p, true);
}

/* ---------- 화면: 결과 ---------- */
function resultScreen(p, mine) {
  const t = typeOf(p);
  const f = fortuneOf(p);
  const other = mine ? friend : loadMine();
  const canPair = other && !samePerson(other, p);
  const pairBtn = canPair && h("button", { class: "btn", type: "button", onclick: () => pairScreen(other, p) },
    mine ? `${other.name}님 영수증과 합치기` : "내 영수증과 합치기");

  const actions = mine
    ? [pairBtn,
       h("button", { class: canPair ? "btn plain" : "btn", type: "button", onclick: () => shareLink(baseUrl() + hashFor(p), `${p.name}님의 2026년은 “${t.name}”. 네 것도 뽑아서 합쳐보자`) }, "링크 보내서 같이 하기"),
       !friend && h("button", { class: "btn plain", type: "button", onclick: () => { friend = p; passPlay = true; setHash(""); startScreen(); } }, "옆 사람이 이어서 하기"),
       h("button", { class: "btn plain", type: "button", onclick: () => openImage(p) }, "이미지로 저장")]
    : [pairBtn,
       h("button", { class: canPair ? "btn plain" : "btn", type: "button", onclick: () => { friend = p; passPlay = false; setHash(""); startScreen(); } }, "나도 뽑고 합쳐보기")];

  show(h("div", { class: "result" },
    h("article", { class: "paper" },
      h("p", { class: "paper-title" }, "영수증"),
      h("p", { class: "paper-sub" }, "2026년에 쓴 마음"),
      h("div", { class: "to" }, h("span", { class: "hand" }, p.name), h("span", {}, "귀하")),
      ledger(picks(p)),
      h("div", { class: "type-row" },
        h("p", {}, "위 사람은 2026년을"),
        h("h1", {}, t.name),
        h("p", {}, "신분으로 살았음을 확인함"),
        h("div", { class: "stamp press", "aria-hidden": "true" }, stampLines(t.stamp).map((s) => h("div", {}, s))))),
    h("div", { class: "detail" },
      h("p", {}, t.desc),
      facts([["잘 쓴 마음", t.good], ["새어 나간 마음", t.bad], ["돌려받을 것", t.refund], ["잘 맞는 사람", TYPES[t.match].name]]),
      h("section", {}, h("h2", {}, "2027년 붉은 양의 해 운세"),
        facts([["한 줄 운세", f.line], ["풀리는 달", `${f.month}월`], ["행운의 물건", f.item], ["조심할 것", f.care], ["내년 숙제", t.next]])),
      h("div", { class: "actions" }, actions),
      mine && h("button", { class: "text-btn", type: "button", onclick: restart }, "처음부터 다시 하기"))));
}
// 도장 글자: 4글자는 두 줄로
function stampLines(s) { return s.length === 4 ? [s.slice(0, 2), s.slice(2)] : [s]; }
function restart() { friend = null; me = null; passPlay = false; setHash(""); startScreen(); }

/* ---------- 화면: 둘이 합산 ---------- */
function likeness(a, b) { // 축 3개의 점수 차이. 완전히 같으면 100, 정반대면 0
  const x = scores(a), y = scores(b);
  const gap = Object.keys(AXES).reduce((s, k) => s + Math.abs(x[k] - y[k]), 0);
  return Math.round(100 * (1 - gap / 54));
}
function pairScreen(a, b) {
  setHash(hashFor(a, b));
  const x = scores(a), y = scores(b), like = likeness(a, b);
  // 이름이 같으면 구분이 안 되니 뒤에 번호를 붙인다
  const [na, nb] = a.name === b.name ? [a.name + "1", b.name + "2"] : [a.name, b.name];
  const verdict = like >= 80 ? "거의 한 사람이 두 번 결제했어요"
    : like >= 60 ? "말 안 해도 반쯤은 통해요"
    : like >= 40 ? "닮은 만큼 다른, 제일 심심하지 않은 조합"
    : "반대라서 서로 없는 걸 채워줘요";

  const axes = Object.entries(AXES).map(([k, ax]) => {
    // 이름표는 눈금 위치만큼 당겨서, 양 끝에 있어도 종이 밖으로 나가지 않게 한다
    const mark = (cls, name, v) => {
      const at = ((v + 9) / 18) * 100;
      return [h("span", { class: `mark ${cls}`, style: `left:${at}%;translate:-${at}% 0` }, name),
        h("span", { class: `tick ${cls}`, style: `left:${at}%` })];
    };
    const same = x[k] > 0 === y[k] > 0;
    const line = same ? ax.same[x[k] > 0 ? "plus" : "minus"] : x[k] > 0 ? ax.diff(na, nb) : ax.diff(nb, na);
    return h("div", { class: "axis" },
      h("div", { class: "ends" }, h("span", {}, ax.minus), h("h3", {}, ax.title), h("span", {}, ax.plus)),
      h("div", { class: "scale" }, mark("a", na, x[k]), mark("b", nb, y[k])),
      h("p", {}, line));
  });
  const shared = picks(a).filter((o, i) => a.answers[i] === b.answers[i]);
  const out = h("p", { class: "penalty-out", "aria-live": "polite" }, "누가 걸릴지는 아무도 몰라요.");
  const rnd = (list) => list[Math.floor(Math.random() * list.length)];

  show(h("div", { class: "pair" },
    h("article", { class: "paper" },
      h("h1", { class: "paper-title", style: "font-size:1.7rem;letter-spacing:.12em;margin-right:-.12em" }, "합산 영수증"),
      h("div", { class: "pair-names" },
        h("div", {}, h("span", { class: "hand" }, na), h("small", {}, typeOf(a).name)),
        h("span", {}, "+"),
        h("div", {}, h("span", { class: "hand" }, nb), h("small", {}, typeOf(b).name))),
      h("div", { class: "score" }, h("p", {}, "닮은 정도 ", h("b", {}, `${like}%`)), h("p", {}, verdict),
        h("p", {}, `둘이 쓴 마음 ${won(total(a) + total(b))}`)),
      axes),
    h("section", {}, h("h2", {}, shared.length ? `똑같이 고른 답 ${shared.length}개` : "똑같이 고른 답이 하나도 없어요"),
      shared.length ? h("ul", { class: "same-list" }, shared.map((o) => h("li", {}, o.t))) : h("p", {}, "이것도 쉽지 않은데 해냈네요.")),
    h("section", {}, h("h2", {}, "벌칙 뽑기"), out,
      h("button", { class: "btn", type: "button", onclick: () => { out.textContent = `${rnd([na, nb])}님: ${rnd(PENALTIES)}`; } }, "벌칙 뽑기")),
    h("div", { class: "actions two" },
      h("button", { class: "btn plain", type: "button", onclick: () => shareLink(baseUrl() + hashFor(a, b), `${na}님과 ${nb}님, 닮은 정도 ${like}%`) }, "합산 결과 공유하기"),
      h("button", { class: "btn plain", type: "button", onclick: restart }, "새로 정산하기"))));
}

/* ---------- 이미지 저장: 영수증을 캔버스에 그린다 ---------- */
async function drawReceipt(p) {
  const t = typeOf(p), list = picks(p);
  const css = getComputedStyle(document.documentElement);
  const c = (v) => css.getPropertyValue(v).trim();
  const form = c("--form"), hand = c("--hand");
  const text = "영수증귀하합계마음쓴곳금액2026년에위사람은을신분으로 살았음을확인함" + p.name + t.name + t.stamp + list.map((o) => o.item).join("") + "0123456789,";
  if (document.fonts) { // 글꼴이 늦으면 3초만 기다리고 기본 글꼴로 그린다
    await Promise.race([
      Promise.all([`700 40px ${form}`, `500 40px ${form}`, `40px ${hand}`].map((f) => document.fonts.load(f, text))).catch(() => {}),
      new Promise((r) => setTimeout(r, 3000))]);
  }
  const W = 1080, H = 1920, cv = document.createElement("canvas");
  cv.width = W; cv.height = H;
  const g = cv.getContext("2d");
  const put = (s, x, y, font, color, align = "left", maxW) => {
    g.font = font; g.fillStyle = color; g.textAlign = align; g.textBaseline = "middle"; g.fillText(s, x, y, maxW);
  };
  const ink = c("--ink"), pen = c("--pen"), red = c("--stamp");
  g.fillStyle = c("--pink"); g.fillRect(0, 0, W, H);

  const L = 90, R = W - 90, T = 110, B = H - 150;
  g.fillStyle = "#fff"; g.beginPath(); g.moveTo(L, T); g.lineTo(R, T); g.lineTo(R, B);
  for (let i = 0; i < 25; i++) { const w = (R - L) / 25; g.lineTo(R - w * (i + .5), B + 22); g.lineTo(R - w * (i + 1), B); }
  g.fill();

  const l = L + 60, r = R - 60;
  put("영 수 증", W / 2, 215, `700 88px ${form}`, ink, "center");
  put("2026년에 쓴 마음", W / 2, 295, `500 34px ${form}`, ink, "center");
  put(p.name, l + 10, 385, `76px ${hand}`, pen, "left", 620);
  put("귀하", r, 392, `500 38px ${form}`, ink, "right");
  g.fillStyle = ink; g.fillRect(l, 430, r - l, 4);

  const top = 470, rowH = 78, split = r - 250, rows = list.length + 2;
  g.fillStyle = c("--ink-soft"); g.fillRect(l, top, r - l, rowH); g.fillRect(l, top + rowH * (rows - 1), split - l, rowH);
  g.strokeStyle = ink; g.lineWidth = 2;
  for (let i = 1; i < rows; i++) { g.beginPath(); g.moveTo(l, top + rowH * i); g.lineTo(r, top + rowH * i); g.stroke(); }
  g.beginPath(); g.moveTo(split, top); g.lineTo(split, top + rowH * rows); g.stroke();
  g.lineWidth = 4; g.strokeRect(l, top, r - l, rowH * rows);
  const mid = (i) => top + rowH * (i + .5);
  put("마음 쓴 곳", l + 22, mid(0), `500 34px ${form}`, ink); put("금액", r - 22, mid(0), `500 34px ${form}`, ink, "right");
  list.forEach((o, i) => {
    put(o.item, l + 22, mid(i + 1), `52px ${hand}`, pen, "left", split - l - 40);
    put(won(o.cost), r - 22, mid(i + 1), `52px ${hand}`, pen, "right");
  });
  put("합계", l + 22, mid(rows - 1), `500 34px ${form}`, ink); put(won(total(p)), r - 22, mid(rows - 1), `52px ${hand}`, pen, "right");

  const y = top + rowH * rows + 90;
  put("위 사람은 2026년을", l, y, `500 34px ${form}`, ink);
  put(t.name, l, y + 78, `700 58px ${form}`, pen, "left", 560);
  put("신분으로 살았음을 확인함", l, y + 152, `500 34px ${form}`, ink);

  g.save(); g.translate(r - 120, y + 82); g.rotate(-.22); g.globalCompositeOperation = "multiply";
  g.strokeStyle = red; g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 118, 0, 7); g.stroke();
  g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 103, 0, 7); g.stroke();
  const lines = stampLines(t.stamp);
  lines.forEach((s, i) => put(s, 0, (i - (lines.length - 1) / 2) * 62, `700 56px ${form}`, red, "center"));
  g.restore();
  return new Promise((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error("toBlob"))), "image/png"));
}
async function openImage(p) {
  const dlg = document.getElementById("image-dialog"), img = document.getElementById("image-preview"), a = document.getElementById("image-save");
  toast("이미지를 만들고 있어요");
  try {
    const blob = await drawReceipt(p);
    if (img.src) URL.revokeObjectURL(img.src);
    img.src = a.href = URL.createObjectURL(blob);
    document.getElementById("toast").classList.remove("on");
    dlg.showModal();
    track("image", "이미지 만들기");
  } catch { toast("이미지를 만들지 못했어요. 화면을 캡처해 주세요"); }
}
document.getElementById("image-close").addEventListener("click", () => document.getElementById("image-dialog").close());

/* ---------- 시작점 ---------- */
function route() {
  friend = null; me = null; passPlay = false;
  const { a, b } = readHash();
  if (a && !samePerson(a, loadMine())) track("from-link", "공유 링크로 들어옴");
  if (a && b) pairScreen(a, b);
  else if (a) resultScreen(a, samePerson(a, loadMine()));
  else startScreen();
}
window.addEventListener("hashchange", route);
route();
