"use strict";

/* who = { name, stem: 일간 0~9, animal: 띠 0~11 }. 생년월일은 저장하지도, 링크에 넣지도 않는다 */
function parseBirth(text) {
  const d = String(text).replace(/\D/g, "");
  if (d.length !== 8) return null;
  const [y, m, day] = [+d.slice(0, 4), +d.slice(4, 6), +d.slice(6)];
  const t = new Date(Date.UTC(y, m - 1, day));
  if (y < 1900 || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== day || t > new Date()) return null;
  return { y, m, day, utc: t.getTime() };
}
function readBirth({ y, m, day, utc }) {
  const jdn = Math.round(utc / 86400000) + 2440588; // 1970-01-01의 율리우스일
  const stem = (jdn + 49) % 10;                     // 일진 60갑자의 천간
  const sajuYear = m < 2 || (m === 2 && day < 4) ? y - 1 : y; // 사주의 해는 입춘(2월 4일 무렵)에 바뀐다
  return { stem, animal: (((sajuYear - 4) % 12) + 12) % 12 };
}
const elementOf = (stem) => Math.floor(stem / 2);
const themeFor = (stem, other) => (elementOf(other) - elementOf(stem) + 5) % 5;
function monthsFor(who) {
  const used = [0, 0, 0, 0, 0];
  return MONTH_STEMS.map((s) => {
    const k = themeFor(who.stem, s), t = THEMES[k], n = used[k]++;
    return { k, theme: t.name, line: t.lines[(who.animal + who.stem + n) % t.lines.length], todo: t.todo[(who.animal + n) % t.todo.length] };
  });
}
const hashFor = (w) => "#" + new URLSearchParams({ s: w.stem, z: w.animal, n: w.name });

function home() {
  const name = nameField();
  const birth = h("input", { class: "hand", id: "birth", inputmode: "numeric", maxlength: 10, placeholder: "예: 20010315", autocomplete: "off", "aria-label": "양력 생년월일 8자리" });
  show(h("div", { class: "single" },
    h("form", { class: "paper cal", onsubmit: (ev) => {
      ev.preventDefault();
      const n = readName(name);
      if (!n) return;
      const b = parseBirth(birth.value);
      if (!b) { toast("생년월일을 20010315처럼 8자리로 써주세요"); birth.focus(); return; }
      const who = { name: n, ...readBirth(b) };
      track("done");
      setHash(hashFor(who));
      calendar(who);
    } },
      h("p", { class: "cal-head" }, "정미년, 붉은 양의 해"),
      h("h1", { class: "cal-big" }, "2027"),
      h("div", { class: "to" }, name, h("span", {}, "이름")),
      h("div", { class: "to" }, birth, h("span", {}, "양력 생일")),
      h("button", { class: "btn wide" }, "달력 받기")),
    h("p", { class: "note" }, "생년월일은 저장하지 않고, 공유 링크에도 넣지 않아요. 태어난 날과 달의 간지만 비교하는 간단한 재미용 운세예요.")));
}

function calendar(who) {
  const months = monthsFor(who);
  const year = THEMES[themeFor(who.stem, YEAR_STEM)];
  let at = 0;
  const seen = new Set();
  const sheet = h("article", { class: "paper cal", "aria-live": "polite" });
  const strip = h("div", { class: "strip", role: "group", "aria-label": "달 고르기" }, months.map((_, i) =>
    h("button", { type: "button", "aria-label": `${i + 1}월`, onclick: () => open(i) }, String(i + 1))));
  const next = btn("", () => (at < 11 ? open(at + 1) : document.getElementById("whole").scrollIntoView({ block: "start" })), "wide");
  const open = (i) => {
    at = i;
    seen.add(i);
    const m = months[i];
    sheet.replaceChildren(
      h("p", { class: "cal-head" }, "2027년"),
      h("p", { class: "cal-big" }, String(i + 1), h("small", {}, "월")),
      h("p", { class: "cal-theme" }, `${m.theme}의 달`),
      h("p", { class: "cal-line" }, m.line),
      h("p", { class: "cal-todo" }, h("b", {}, "할 일 "), m.todo));
    sheet.classList.remove("tear"); void sheet.offsetWidth; sheet.classList.add("tear");
    [...strip.children].forEach((b, k) => { b.classList.toggle("seen", seen.has(k)); b.setAttribute("aria-pressed", k === i); });
    next.textContent = i < 11 ? `${i + 2}월 뜯기` : "한 해 모아보기";
  };
  const byTheme = THEMES.map((t, k) => [`${t.name}의 달`, months.map((m, i) => (m.k === k ? `${i + 1}월` : null)).filter(Boolean).join(", ")]);
  show(h("div", { class: "fortune" },
    h("div", { class: "cal-side" }, sheet, strip, next),
    h("div", { class: "detail" },
      h("section", {}, h("h1", {}, `${who.name}님의 2027년`),
        h("p", {}, `${ANIMALS[who.animal]}띠, ${STEMS[who.stem]}(${ELEMENTS[elementOf(who.stem)]})의 날에 태어났어요. 옛사람들은 “${STEM_IMAGE[who.stem]}”에 비유했어요.`)),
      h("section", {}, h("h2", {}, `${year.name}의 해`), h("p", {}, year.year), h("p", { style: "margin-top:.6rem" }, ANIMAL_LINES[who.animal] || ANIMAL_DEFAULT)),
      h("section", { id: "whole" }, h("h2", {}, "한 해 모아보기"), facts(byTheme)),
      h("div", { class: "actions" },
        btn("내 달력 공유하기", () => shareLink(hashFor(who), `${who.name}님의 2027년은 “${year.name}의 해”. 네 것도 봐봐`)),
        btn("다른 사람 달력 받기", () => { setHash(""); home(); }, "plain")))));
  open(0);
}

startRouting(() => {
  const q = hashParams(), s = q.get("s"), z = q.get("z");
  if (/^\d$/.test(s || "") && /^\d{1,2}$/.test(z || "") && +z < 12) {
    track("from-link");
    calendar({ name: cleanName(q.get("n")) || "익명", stem: +s, animal: +z });
  } else home();
});
