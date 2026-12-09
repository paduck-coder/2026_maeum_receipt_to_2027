"use strict";

/* 모든 페이지가 같이 쓰는 도구. 페이지 이름은 <body data-page="...">에서 읽는다. */
const PAGES = [
  { id: "receipt", name: "마음 영수증", line: "질문 20개로 2026년을 1월부터 정산해요" },
  { id: "exam", name: "나 능력고사", line: "나에 대한 문제를 내고 친구를 채점해요" },
  { id: "worldcup", name: "올해의 월드컵", line: "후보를 적고 하나만 남을 때까지 골라요" },
  { id: "fortune", name: "2027 운세 달력", line: "생일을 적고 열두 달을 한 장씩 뜯어요" },
  { id: "bingo", name: "2027 빙고", line: "새해 목표를 적고 이룰 때마다 도장을 찍어요" }
];
const PAGE = document.body.dataset.page;
const app = document.getElementById("app");
const won = (n) => n.toLocaleString("ko-KR");

/* ---------- 집계: 이름과 답변은 보내지 않고 횟수만 센다 ---------- */
const statsUrl = (/^https:\/\/[a-z0-9][a-z0-9-]*\.goatcounter\.com/i.exec(GOATCOUNTER) || [""])[0];
const waiting = []; // 집계 스크립트가 뜨기 전에 생긴 이벤트
function track(what) {
  if (!statsUrl) return;
  const ev = { path: `${PAGE}-${what}`, title: `${PAGE} ${what}`, event: true };
  if (window.goatcounter && window.goatcounter.count) window.goatcounter.count(ev);
  else waiting.push(ev);
}
if (statsUrl) {
  window.goatcounter = { path: PAGE === "home" ? "/" : `/${PAGE}` };
  const s = document.createElement("script");
  s.async = true;
  s.src = "https://gc.zgo.at/count.js";
  s.dataset.goatcounter = statsUrl + "/count";
  s.onload = () => waiting.splice(0).forEach((ev) => window.goatcounter.count(ev));
  document.head.append(s);
}

/* ---------- 화면 ---------- */
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "style") el.style.cssText = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  el.append(...kids.flat(Infinity).filter((x) => x != null && x !== false)); // 문자열은 텍스트로만 들어간다
  return el;
}
const btn = (label, onclick, cls = "") => h("button", { class: `btn ${cls}`, type: "button", onclick }, label);
const textBtn = (label, onclick) => h("button", { class: "text-btn", type: "button", onclick }, label);
const facts = (rows) => h("dl", { class: "facts" }, rows.filter(Boolean).map(([k, v]) => h("div", {}, h("dt", {}, k), h("dd", {}, v))));
function show(...nodes) {
  toastEl.classList.remove("on");
  app.replaceChildren(...nodes);
  window.scrollTo(0, 0);
  const title = app.querySelector("h1");
  if (title) { title.tabIndex = -1; title.focus({ preventScroll: true }); }
}
const toastEl = document.body.appendChild(h("div", { id: "toast", role: "status", "aria-live": "polite" }));
let toastTimer;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("on"), 2600);
}
if (PAGE !== "home") {
  app.before(h("header", { class: "top" }, h("a", { href: "../index.html" }, "연말 문방구")));
  app.after(h("footer", { class: "others" }, h("h2", {}, "다른 종이도 있어요"),
    h("ul", {}, PAGES.filter((p) => p.id !== PAGE).map((p) =>
      h("li", { "data-page": p.id }, h("a", { href: `../${p.id}/index.html` }, h("img", { src: `../assets/art/${p.id}.svg`, alt: "" }), h("b", {}, p.name)))))));
}

/* ---------- 글자와 저장 ---------- */
const cut = (s, n) => [...String(s ?? "").replace(/\s+/g, " ").trim()].slice(0, n).join("");
const cleanName = (s) => cut(s, 8);
const shuffle = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const store = { // 저장이 막힌 브라우저에서도 멈추지 않게
  get(k) { try { return JSON.parse(localStorage.getItem("yearend-" + k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem("yearend-" + k, JSON.stringify(v)); } catch { /* 무시 */ } }
};
// 이름 칸. 한 번 적으면 다른 페이지에서도 채워져 있다
function nameField(prefill = true) {
  return h("input", { class: "hand", id: "name", maxlength: 8, placeholder: "이름이나 별명", autocomplete: "off",
    "aria-label": "이름이나 별명", value: prefill ? cleanName(store.get("name")) : "" });
}
function readName(input, remember = true) {
  const name = cleanName(input.value);
  if (!name) { toast("이름을 먼저 써주세요"); input.focus(); return ""; }
  if (remember) store.set("name", name);
  return name;
}

/* ---------- 링크: 내용을 주소의 # 뒤에 담는다. 서버로는 전송되지 않는다 ---------- */
function pack(obj) {
  let s = "";
  for (const b of new TextEncoder().encode(JSON.stringify(obj))) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function unpack(str) {
  try {
    const raw = atob(String(str).replace(/-/g, "+").replace(/_/g, "/"));
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, (c) => c.charCodeAt(0))));
  } catch { return null; }
}
const hashParams = () => new URLSearchParams(location.hash.slice(1));
const baseUrl = () => {
  const u = location.href.split("#")[0];
  return location.protocol === "file:" ? u : u.replace(/index\.html$/, "");
};
const setHash = (hash) => history.replaceState(null, "", hash || location.href.split("#")[0]);
async function shareLink(hash, text) {
  const url = baseUrl() + hash;
  if (navigator.share && matchMedia("(pointer: coarse)").matches) {
    try { await navigator.share({ title: document.title, text, url }); track("share"); return; }
    catch (err) { if (err.name === "AbortError") return; }
  }
  try { await navigator.clipboard.writeText(url); toast("링크를 복사했어요"); track("share"); }
  catch { window.prompt("이 링크를 복사하세요", url); }
}
function startRouting(route) { window.addEventListener("hashchange", route); route(); }

/* ---------- 이미지 저장 ---------- */
const cssVar = (name) => getComputedStyle(document.body).getPropertyValue(name).trim();
async function makeCanvas(W, H, text) { // 글꼴이 늦으면 3초만 기다리고 기본 글꼴로 그린다
  const form = cssVar("--form"), hand = cssVar("--hand"), sign = cssVar("--sign");
  if (document.fonts) {
    await Promise.race([
      Promise.all([`700 40px ${form}`, `500 40px ${form}`, `40px ${hand}`, `40px ${sign}`].map((f) => document.fonts.load(f, text))).catch(() => {}),
      new Promise((r) => setTimeout(r, 3000))]);
  }
  const cv = h("canvas", { width: W, height: H }), g = cv.getContext("2d");
  const put = (s, x, y, font, color, align = "left", maxW) => {
    g.font = font; g.fillStyle = color; g.textAlign = align; g.textBaseline = "middle"; g.fillText(s, x, y, maxW);
  };
  // 화면의 스티커 글자와 같은 모양: 테두리와 아래 두께를 먼저 그리고 속을 채운다
  const sticker = (s, x, y, size, fill, align = "center") => {
    g.font = `${size}px ${sign}`; g.textAlign = align; g.textBaseline = "middle"; g.lineJoin = "round";
    g.strokeStyle = g.fillStyle = cssVar("--pen"); g.lineWidth = size * .13;
    for (let d = size * .07; d >= 0; d -= 2) g.strokeText(s, x, y + d);
    g.fillStyle = fill; g.fillText(s, x, y);
  };
  // 포장지 무늬: 체크(영수증), 물방울(빙고)
  const wrap = (dots) => {
    g.fillStyle = cssVar("--bg"); g.fillRect(0, 0, W, H);
    g.fillStyle = dots ? "#ffffff80" : "#ffffff47";
    if (dots) for (let y = 0, r = 0; y <= H + 50; y += 50, r++) for (let x = r % 2 ? 50 : 0; x <= W; x += 100) { g.beginPath(); g.arc(x, y, 17, 0, 7); g.fill(); }
    else { for (let x = 0; x < W; x += 108) g.fillRect(x, 0, 54, H); for (let y = 0; y < H; y += 108) g.fillRect(0, y, W, 54); }
  };
  const shadow = (on) => { g.shadowColor = on ? "#17193b4d" : "#0000"; g.shadowBlur = on ? 36 : 0; g.shadowOffsetY = on ? 16 : 0; };
  return { cv, g, put, form, hand, sign, sticker, wrap, shadow };
}
async function openImage(draw, filename) {
  toast("이미지를 만들고 있어요");
  try {
    const cv = await draw();
    const blob = await new Promise((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error("toBlob"))), "image/png"));
    const url = URL.createObjectURL(blob);
    const dlg = h("dialog", { "aria-label": "이미지 저장" },
      h("img", { src: url, alt: "저장할 이미지 미리보기" }),
      h("p", {}, "저장이 안 되면 그림을 길게 눌러 저장하세요."),
      h("div", { class: "actions" }, h("a", { class: "btn", href: url, download: filename }, "이미지 저장"), btn("닫기", () => dlg.close(), "plain")));
    dlg.addEventListener("close", () => { dlg.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000); });
    document.body.append(dlg);
    toastEl.classList.remove("on");
    dlg.showModal();
    track("image");
  } catch { toast("이미지를 만들지 못했어요. 화면을 캡처해 주세요"); }
}
