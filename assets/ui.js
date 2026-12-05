/* MetroMitra AI — app shell: tabs, live clock + ticker, agent "thinking"
   steps, typewriter answers, moving trains on the map, bottom-sheet card. */
(function () {
  "use strict";
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const D = window.METRO_DATA || {};
  const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------- tabs ---------------- */
  function go(tab, opts) {
    $$(".tabs [data-tab]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === tab)));
    $$(".pane").forEach((p) => { p.hidden = p.dataset.pane !== tab; });
    if (!(opts && opts.noScroll)) {
      const nav = $(".tabs");
      if (nav && nav.getBoundingClientRect().top < 0) nav.scrollIntoView({ behavior: "smooth" });
    }
    if (tab === "ask") { const q = $("#askQuestion"); if (q && !(opts && opts.noFocus)) q.focus({ preventScroll: true }); }
  }
  window.MMUI = { go };
  $$(".tabs [data-tab]").forEach((b) => b.addEventListener("click", () => go(b.dataset.tab)));
  $$("[data-go]").forEach((b) => b.addEventListener("click", () => {
    go(b.dataset.go);
    $(".tabs").scrollIntoView({ behavior: "smooth" });
  }));
  document.addEventListener("metromitra:plan", () => go("journey", { noFocus: true }));
  $$(".sample").forEach((b) => b.addEventListener("click", () => go("scan", { noFocus: true })));
  const fileInput = $("#fileInput");
  if (fileInput) fileInput.addEventListener("change", () => go("scan", { noFocus: true }));
  go("ask", { noScroll: true, noFocus: true });

  /* ---------------- live clock + ticker ---------------- */
  function istNow() {
    const d = new Date();
    return new Date(d.getTime() + (d.getTimezoneOffset() + 330) * 60000);
  }
  function tickClock() {
    const n = istNow();
    const c = $("#liveClock");
    if (c) c.textContent = String(n.getHours()).padStart(2, "0") + ":" + String(n.getMinutes()).padStart(2, "0");
    const mins = n.getHours() * 60 + n.getMinutes();
    const st = $("#serviceState");
    if (st) {
      const open = mins >= 360 && mins <= 1320;
      st.textContent = open ? "metro running" : "service closed";
      st.className = open ? "ok" : "off";
    }
  }
  tickClock();
  setInterval(tickClock, 15000);

  let tickerMsgs = [];
  let tickerIdx = 0;
  async function loadTicker() {
    const msgs = [];
    for (const sid of ["civil-court", "shivajinagar", "swargate", "pcmc"]) {
      try {
        const n = await fetch("/api/next/" + sid).then((r) => r.json());
        (n.lines || []).forEach((l) => {
          if (l.status === "running") msgs.push("🚆 " + l.line + " at " + n.station + " · next in " + l.next_in_min[0] + " min");
          else msgs.push("🌙 " + l.line + " at " + n.station + " · " + l.status);
        });
      } catch (e) { /* static hosting: skip */ }
    }
    msgs.push("♿ Tap Easy mode for large text and spoken step-by-step guidance");
    msgs.push("🌐 Ask in English, हिंदी, मराठी or any language you type");
    tickerMsgs = msgs;
  }
  function rotateTicker() {
    const t = $("#ticker");
    if (!t || !tickerMsgs.length) return;
    t.classList.remove("in");
    void t.offsetWidth;
    t.textContent = tickerMsgs[tickerIdx++ % tickerMsgs.length];
    t.classList.add("in");
  }
  loadTicker().then(rotateTicker);
  setInterval(rotateTicker, 3500);
  setInterval(loadTicker, 60000);

  /* ---------------- agent thinking steps ---------------- */
  const THINK = ["Understanding your question…", "Picking the right tools…", "Checking routes & timetable…",
    "Searching live info if needed…", "Thinking it through…", "Writing your answer…"];
  const log = $("#chatLog");
  if (log) {
    new MutationObserver((muts) => {
      muts.forEach((m) => m.addedNodes.forEach((n) => {
        if (!(n instanceof HTMLElement)) return;
        const typing = n.querySelector && n.querySelector(".typing");
        if (!typing) return;
        const label = document.createElement("span");
        label.className = "think-label";
        label.textContent = THINK[0];
        typing.after(label);
        let i = 0;
        const timer = setInterval(() => {
          if (!document.body.contains(label)) return clearInterval(timer);
          i = Math.min(i + 1, THINK.length - 1);
          label.textContent = THINK[i];
        }, 900);
      }));
    }).observe(log, { childList: true });
  }

  /* ---------------- typewriter answers ---------------- */
  document.addEventListener("metromitra:answer", (ev) => {
    const body = ev.detail.body;
    const node = body && body.querySelector(".bubble-text");
    if (!node || reduceMotion) return;
    const full = node.textContent;
    node.textContent = "";
    node.classList.add("typing-out");
    let i = 0;
    const step = Math.max(1, Math.round(full.length / 90));
    const t = setInterval(() => {
      i += step;
      node.textContent = full.slice(0, i);
      if (log) log.scrollTop = log.scrollHeight;
      if (i >= full.length) { clearInterval(t); node.textContent = full; node.classList.remove("typing-out"); }
    }, 16);
  });

  /* ---------------- moving trains on the map ---------------- */
  const SVGNS = "http://www.w3.org/2000/svg";
  function addTrains() {
    const svg = $("#mapSvg");
    if (!svg || svg.querySelector(".train") || !D.mapPaths) return;
    (D.lines || []).forEach((line, li) => {
      const d = D.mapPaths[line.id];
      if (!d) return;
      [0, 0.5].forEach((phase) => {
        const g = document.createElementNS(SVGNS, "g");
        g.setAttribute("class", "train");
        const halo = document.createElementNS(SVGNS, "circle");
        halo.setAttribute("r", "9"); halo.setAttribute("fill", line.color); halo.setAttribute("opacity", "0.25");
        const dot = document.createElementNS(SVGNS, "circle");
        dot.setAttribute("r", "4.5"); dot.setAttribute("fill", "#fff"); dot.setAttribute("stroke", line.color); dot.setAttribute("stroke-width", "2.5");
        g.appendChild(halo); g.appendChild(dot);
        if (!reduceMotion) {
          const am = document.createElementNS(SVGNS, "animateMotion");
          const dur = 26 + li * 6;
          am.setAttribute("dur", dur + "s");
          am.setAttribute("repeatCount", "indefinite");
          am.setAttribute("path", d);
          am.setAttribute("keyPoints", phase ? "1;0;1" : "0;1;0");
          am.setAttribute("keyTimes", "0;0.5;1");
          am.setAttribute("calcMode", "linear");
          am.setAttribute("begin", (-dur * 0.15 * (li + 1)) + "s");
          g.appendChild(am);
        }
        svg.appendChild(g);
      });
    });
  }
  const map = $("#mapSvg");
  if (map) {
    new MutationObserver(() => addTrains()).observe(map, { childList: true });
    addTrains();
  }

  /* ---------------- station card as bottom sheet ---------------- */
  const card = $("#stationCard");
  const back = $("#sheetBackdrop");
  if (card && back) {
    new MutationObserver(() => { back.hidden = card.hidden; }).observe(card, { attributes: true, attributeFilter: ["hidden"] });
    back.addEventListener("click", () => { card.hidden = true; });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") card.hidden = true; });
  }
})();
