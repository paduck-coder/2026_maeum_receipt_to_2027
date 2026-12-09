"use strict";

/*
  exam = { n: 출제자, q: [ [문제 번호, 정답] 또는 [문제 글, [선택지 4개], 정답] ] }
  정답은 링크 안에 들어 있다. 눈으로는 안 보이지만 작정하고 풀면 알 수 있다.
*/
const QLEN = 34, OLEN = 18, NUMS = ["①", "②", "③", "④"];
const isPick = (n) => Number.isInteger(n) && n >= 0 && n < 4;
function readExam(raw) {
  const o = unpack(raw);
  if (!o || !Array.isArray(o.q) || o.q.length !== COUNT) return null;
  const ok = o.q.every((x) => Array.isArray(x) && (Number.isInteger(x[0])
    ? BANK[x[0]] && isPick(x[1])
    : typeof x[0] === "string" && cut(x[0], QLEN) && Array.isArray(x[1]) && x[1].length === 4 && x[1].every((s) => typeof s === "string" && cut(s, OLEN)) && isPick(x[2])));
  return ok ? { n: cleanName(o.n) || "익명", q: o.q } : null;
}
function view(exam, i) { // 저장된 한 문제를 화면용으로
  const x = exam.q[i];
  if (!Number.isInteger(x[0])) return { q: cut(x[0], QLEN), o: x[1].map((s) => cut(s, OLEN)), a: x[2] };
  const [q, o] = BANK[x[0]];
  return { q: q.replaceAll("{n}", exam.n), o, a: x[1] };
}
const hashFor = (exam, name, marks) => {
  const q = new URLSearchParams({ q: pack(exam) });
  if (marks) { q.set("s", marks); q.set("m", name); }
  return "#" + q;
};

/* ---------- 시험지 한 장 ---------- */
function sheet(no, q, options, onpick, extra) {
  let locked = false;
  return h("article", { class: "paper sheet" },
    h("p", { class: "count" }, `${no}번 / ${COUNT}문제`),
    h("h1", {}, q),
    h("div", { class: "omr" }, options.map((o, k) => h("button", { class: "omr-row", type: "button", onclick: (ev) => {
      if (locked) return;
      locked = true;
      ev.currentTarget.classList.add("picked");
      setTimeout(() => onpick(k), 220);
    } }, h("span", { class: "bubble", "aria-hidden": "true" }, String(k + 1)), o))),
    extra);
}

/* ---------- 출제 ---------- */
function home() {
  const input = nameField();
  show(h("div", { class: "single" },
    h("form", { class: "paper", onsubmit: (ev) => { ev.preventDefault(); const n = readName(input); if (n) make(n); } },
      h("h1", { class: "exam-title" }, "나 능력고사"),
      h("p", { class: "paper-sub" }, "2026학년도 연말 영역"),
      h("div", { class: "to" }, input, h("span", {}, "출제")),
      h("p", { class: "lead" }, `나에 대한 문제 ${COUNT}개에 정답을 찍어두고 링크를 보내세요. 푼 사람이 나를 얼마나 아는지 점수로 나와요.`),
      h("button", { class: "btn wide", style: "margin-top:1.25rem" }, "문제 내기"))));
}
function make(name) {
  const order = shuffle(BANK.map((_, i) => i)); // 앞에서부터 꺼내 쓴다
  const exam = { n: name, q: [] };
  let current = order.shift();
  const next = (entry) => {
    exam.q.push(entry);
    if (exam.q.length === COUNT) { track("made"); return ready(exam); }
    current = order.shift();
    step();
  };
  const step = () => {
    const i = exam.q.length, [q, o] = BANK[current];
    show(h("div", { class: "single" }, h("p", {}, "실제 나와 맞는 답을 고르세요. 그게 정답이 돼요."),
      sheet(i + 1, q.replaceAll("{n}", name), o, (k) => next([current, k]), h("div", { class: "row-btns" },
        textBtn("다른 문제로 바꾸기", () => { order.push(current); current = order.shift(); step(); }),
        textBtn("직접 만들기", custom),
        i > 0 && textBtn("이전 문제", () => {
          order.unshift(current);
          const prev = exam.q.pop();
          current = Number.isInteger(prev[0]) ? prev[0] : order.shift();
          step();
        })))));
  };
  const custom = () => {
    const q = h("input", { class: "box", maxlength: QLEN, placeholder: `예: ${name}님의 최애 과자는?`, "aria-label": "문제", autocomplete: "off" });
    const opts = NUMS.map((n, k) => h("input", { class: "box", maxlength: OLEN, "aria-label": `${k + 1}번 선택지`, autocomplete: "off" }));
    show(h("div", { class: "single" }, h("form", { class: "paper sheet", onsubmit: (ev) => {
      ev.preventDefault();
      const text = cut(q.value, QLEN), list = opts.map((x) => cut(x.value, OLEN)), a = ev.currentTarget.querySelector("[name=ans]:checked");
      if (!text || list.some((s) => !s)) return toast("문제와 선택지 4개를 모두 채워주세요");
      if (new Set(list).size < 4) return toast("똑같은 선택지가 있어요");
      if (!a) return toast("정답 번호를 골라주세요");
      order.push(current); // 안 쓴 문제는 되돌려 놓는다
      next([text, list, +a.value]);
    } },
      h("p", { class: "count" }, `${exam.q.length + 1}번 / ${COUNT}문제`),
      h("h1", {}, "문제 직접 만들기"),
      h("label", { class: "field" }, h("span", {}, "문제"), q),
      h("fieldset", { class: "field plain-set" }, h("legend", {}, "선택지를 적고 정답 왼쪽을 누르세요"),
        opts.map((x, k) => h("div", { class: "own-row" }, h("label", { class: "own-ans" },
          h("input", { type: "radio", name: "ans", value: k, "aria-label": `${k + 1}번이 정답` }), h("span", { class: "bubble", "aria-hidden": "true" }, String(k + 1))), x))),
      h("div", { class: "actions", style: "margin-top:1.25rem" }, h("button", { class: "btn" }, "이 문제 넣기"), btn("취소", step, "plain")))));
  };
  step();
}
function ready(exam) {
  setHash("");
  show(h("div", { class: "single" },
    h("article", { class: "paper" }, h("h1", { class: "exam-title" }, "출제 완료"),
      h("p", { class: "lead", style: "margin-top:1rem" }, "링크를 보내면 바로 풀 수 있어요. 푼 사람이 채점표를 다시 보내주면 어디서 틀렸는지 볼 수 있고요."),
      h("div", { class: "actions", style: "margin-top:1.25rem" },
        btn("시험지 보내기", () => shareLink(hashFor(exam), `${exam.n}님 능력고사. 나 얼마나 알아?`)),
        btn("옆 사람이 바로 풀기", () => enter(exam, true), "plain"),
        btn("새로 출제하기", home, "plain"))),
    h("section", {}, h("h2", {}, "내가 낸 정답"), h("ol", { class: "answers" }, exam.q.map((_, i) => {
      const v = view(exam, i);
      return h("li", {}, v.q, h("b", {}, v.o[v.a]));
    })))));
}

/* ---------- 응시 ---------- */
function enter(exam, beside) {
  const input = nameField(!beside);
  show(h("div", { class: "single" },
    h("form", { class: "paper", onsubmit: (ev) => { ev.preventDefault(); const n = readName(input, !beside); if (n) solve(exam, n); } },
      h("h1", { class: "exam-title" }, `${exam.n} 능력고사`),
      h("p", { class: "paper-sub" }, `${COUNT}문제, 한 문제에 10점`),
      h("div", { class: "to" }, input, h("span", {}, "응시")),
      h("p", { class: "lead" }, `${exam.n}님에 대해 얼마나 아는지 확인하는 시험이에요. 찍어도 됩니다.`),
      h("button", { class: "btn wide", style: "margin-top:1.25rem" }, "시험 시작"))));
}
function solve(exam, name) {
  const marks = [];
  const step = () => {
    if (marks.length === COUNT) {
      track("done");
      setHash(hashFor(exam, name, marks.join("")));
      return report(exam, name, marks.join(""));
    }
    const v = view(exam, marks.length);
    show(h("div", { class: "single" }, sheet(marks.length + 1, v.q, v.o, (k) => { marks.push(k); step(); },
      marks.length > 0 && textBtn("이전 문제", () => { marks.pop(); step(); }))));
  };
  step();
}
function report(exam, name, marks) {
  const list = exam.q.map((_, i) => ({ ...view(exam, i), mine: +marks[i] }));
  const score = Math.round((list.filter((v) => v.a === v.mine).length / COUNT) * 100);
  const grade = GRADES.find((g) => score >= g.at);
  show(h("div", { class: "single" },
    h("article", { class: "paper" },
      h("h1", { class: "exam-title" }, `${exam.n} 능력고사`),
      h("div", { class: "to" }, h("span", { class: "hand" }, name), h("span", {}, "응시")),
      h("div", { class: "mark-row" }, h("div", {}, h("b", { class: "grade" }, grade.name), h("p", {}, grade.line)),
        h("p", { class: "red-score" }, h("span", {}, String(score)), h("small", {}, "점")))),
    h("div", { class: "actions two" },
      btn("채점표 보내기", () => shareLink(hashFor(exam, name, marks), `${name}님의 ${exam.n} 능력고사 점수는 ${score}점`)),
      btn("나도 출제하기", () => { setHash(""); home(); }, "plain")),
    h("section", {}, h("h2", {}, "정답 확인"), h("ol", { class: "answers" }, list.map((v) => {
      const ok = v.a === v.mine;
      return h("li", { class: ok ? "ok" : "no" }, v.q, h("b", {}, ok ? `맞음: ${v.o[v.a]}` : `정답: ${v.o[v.a]}`), !ok && h("span", {}, `고른 답: ${v.o[v.mine]}`));
    }))),
    textBtn("이 시험 다시 풀기", () => { setHash(hashFor(exam)); enter(exam); })));
}

startRouting(() => {
  const q = hashParams(), exam = q.get("q") && readExam(q.get("q")), marks = q.get("s") || "";
  if (q.get("q") && !exam) setTimeout(() => toast("시험지 링크가 잘렸어요. 링크를 다시 받아주세요"));
  if (!exam) return home();
  track("from-link");
  if (/^[0-3]+$/.test(marks) && marks.length === COUNT) report(exam, cleanName(q.get("m")) || "익명", marks);
  else enter(exam);
});
