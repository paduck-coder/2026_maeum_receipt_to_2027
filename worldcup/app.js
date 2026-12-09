"use strict";

/* cup = { title, items }, sender = { name, champ: 우승 후보 번호 } */
const MIN = 4, MAXN = 32, ILEN = 20, TLEN = 24;
const cleanItems = (list) => [...new Set(list.map((s) => cut(s, ILEN)).filter(Boolean))];
function readCup(raw) {
  const o = unpack(raw);
  if (!o || !Array.isArray(o.i)) return null;
  const items = cleanItems(o.i);
  if (items.length !== o.i.length || items.length < MIN || items.length > MAXN) return null;
  const sender = Number.isInteger(o.c) && items[o.c] ? { name: cleanName(o.n) || "친구", champ: o.c } : null;
  return { cup: { title: cut(o.t, TLEN) || "월드컵", items }, sender };
}
const hashFor = (cup, champ) => "#g=" + pack({ t: cup.title, i: cup.items, c: champ, n: cleanName(store.get("name")) });

/* 대진 순서와 지금까지 고른 것으로 현재 경기를 계산한다. 되돌리기는 마지막 선택만 빼면 된다 */
function replay(order, picks) {
  let round = order, n = 0;
  const log = [];
  while (round.length > 1) {
    const next = [];
    for (let j = 0; j + 1 < round.length; j += 2) {
      const a = round[j], b = round[j + 1];
      if (n >= picks.length) return { a, b, size: round.length, no: j / 2 + 1, of: Math.floor(round.length / 2), log };
      const w = picks[n++];
      log.push({ w, l: w === a ? b : a, size: round.length });
      next.push(w);
    }
    // 홀수면 마지막 후보는 부전승. 다음 판에서는 맨 앞에 세워 두 번 연속 쉬지 않게 한다
    if (round.length % 2) next.unshift(round[round.length - 1]);
    round = next;
  }
  return { champ: round[0], log };
}
const roundName = (n) => (n === 2 ? "결승" : n <= 4 ? "준결승" : `${n}강`);

function home() {
  const title = h("input", { class: "box", maxlength: TLEN, placeholder: "예: 우리 가족 올해의 명장면", autocomplete: "off" });
  const area = h("textarea", { class: "box", rows: 9, placeholder: "한 줄에 하나씩 적어주세요\n예: 계곡에서 신발 떠내려감\n예: 케이크에 초 거꾸로 꽂음", oninput: () => count() });
  const info = h("p", { class: "note", "aria-live": "polite" });
  const count = () => { const n = cleanItems(area.value.split("\n")).length; info.textContent = `후보 ${n}개 (${MIN}개부터 ${MAXN}개까지)`; return n; };
  count();
  show(h("div", { class: "single" },
    h("h1", { class: "cup-title" }, "올해의 월드컵"),
    h("section", {}, h("h2", {}, "바로 시작"),
      h("div", { class: "cups" }, CUPS.map((c) => h("button", { class: "cup", type: "button", onclick: () => play(c) }, h("b", {}, c.title), h("span", {}, `${c.items.length}강`))))),
    h("form", { class: "paper", onsubmit: (ev) => {
      ev.preventDefault();
      const n = count();
      if (n < MIN || n > MAXN) { toast(`후보를 ${MIN}개에서 ${MAXN}개 사이로 적어주세요`); area.focus(); return; }
      track("made");
      play({ title: cut(title.value, TLEN) || "우리끼리 월드컵", items: cleanItems(area.value.split("\n")) });
    } },
      h("h2", {}, "직접 만들기"),
      h("label", { class: "field" }, h("span", {}, "제목"), title),
      h("label", { class: "field" }, h("span", {}, "후보"), area), info,
      h("button", { class: "btn wide", style: "margin-top:1rem" }, "이 후보로 시작"))));
}
function invite(cup, sender) {
  show(h("div", { class: "single" }, h("article", { class: "paper" },
    h("p", {}, `${sender ? sender.name + "님이" : "친구가"} 보낸 월드컵`),
    h("h1", { class: "cup-title" }, cup.title),
    h("p", { style: "margin:.75rem 0 1.25rem;color:var(--pen)" }, `후보는 ${cup.items.length}개예요.${sender ? ` ${sender.name}님이 뽑은 우승은 다 고르고 나면 알려드릴게요.` : ""}`),
    h("div", { class: "actions" }, btn("시작하기", () => play(cup, sender)), btn("다른 월드컵 보기", () => { setHash(""); home(); }, "plain")))));
}
function play(cup, sender) {
  const order = shuffle(cup.items.map((_, i) => i)), picks = [];
  const step = () => {
    const s = replay(order, picks);
    if (s.champ != null) { track("done"); return result(cup, s, sender); }
    let locked = false;
    const card = (id) => h("button", { class: "side", type: "button", onclick: (ev) => {
      if (locked) return;
      locked = true;
      ev.currentTarget.classList.add("won");
      setTimeout(() => { picks.push(id); step(); }, 260);
    } }, cup.items[id]);
    show(h("div", { class: "match" },
      h("p", {}, cup.title),
      h("h1", {}, s.size === 2 ? "결승" : `${roundName(s.size)} ${s.no}/${s.of}`),
      h("div", { class: "sides" }, card(s.a), h("span", { class: "joint", "aria-hidden": "true" }), card(s.b)),
      h("div", { class: "row-btns" },
        picks.length > 0 && textBtn("방금 선택 되돌리기", () => { if (!locked) { picks.pop(); step(); } }),
        textBtn("그만하기", () => { locked = true; setHash(""); home(); }))));
  };
  step();
}
function result(cup, s, sender) {
  const champ = cup.items[s.champ], final = s.log[s.log.length - 1];
  const semi = s.log.filter((m) => m.size > 2 && m.size <= 4).map((m) => cup.items[m.l]);
  const beaten = s.log.filter((m) => m.w === s.champ).map((m) => cup.items[m.l]);
  let versus = null;
  if (sender) {
    const theirs = cup.items[sender.champ], lost = s.log.find((m) => m.l === sender.champ);
    versus = h("section", {}, h("h2", {}, `${sender.name}님의 우승`), h("p", {}, sender.champ === s.champ
      ? `“${theirs}”. 나랑 똑같아요. 이 정도면 둘이 짠 거예요.`
      : `“${theirs}”. 나한테서는 ${lost ? roundName(lost.size) : "일찍"}에서 떨어졌어요.`));
  }
  show(h("div", { class: "single" },
    h("article", { class: "paper champ" }, h("p", {}, cup.title), h("p", { class: "trophy" }, "우승"), h("h1", {}, champ)),
    versus,
    facts([["준우승", cup.items[final.l]], semi.length && ["준결승 탈락", semi.join(", ")], ["이긴 상대", beaten.join(", ")]]),
    h("div", { class: "actions" },
      btn("친구한테도 시키기", () => shareLink(hashFor(cup, s.champ), `${cup.title} 월드컵. 내 우승은 다 고르면 알려줌`)),
      btn("같은 후보로 다시", () => play(cup, sender), "plain"),
      btn("다른 월드컵 하기", () => { setHash(""); home(); }, "plain")),
    h("p", { class: "note" }, "링크에는 후보와 내 우승이 담겨요. 우승은 친구가 다 고른 뒤에 보여요.")));
}

startRouting(() => {
  const raw = hashParams().get("g"), got = raw && readCup(raw);
  if (raw && !got) setTimeout(() => toast("월드컵 링크가 잘렸어요. 링크를 다시 받아주세요"));
  if (!got) return home();
  track("from-link");
  invite(got.cup, got.sender);
});
