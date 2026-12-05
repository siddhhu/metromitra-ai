/* MetroMitra AI — app shell: tabs, live clock + ticker, agent "thinking"
   steps, typewriter answers, moving trains on the map, bottom-sheet card. */
(function () {
  "use strict";
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const D = window.METRO_DATA || {};
  const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------- tabs ---------------- */
  // Safety net: no form in this single-page app should ever reload the page,
  // even if a handler failed to load. Real handlers still run (bubble phase).
  document.addEventListener("submit", (e) => e.preventDefault(), true);

  let currentTab = null;
  function go(tab, opts) {
    const same = tab === currentTab;
    currentTab = tab;
    $$(".tabs [data-tab]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === tab)));
    $$(".pane").forEach((p) => {
      p.hidden = p.dataset.pane !== tab;
      if (p.dataset.pane === tab && !same) { p.classList.remove("enter"); void p.offsetWidth; p.classList.add("enter"); }
    });
    if (same) return;
    if (!(opts && opts.noScroll)) {
      const pane = $('.pane[data-pane="' + tab + '"]');
      const nav = $(".tabs");
      if (pane && nav) {
        const stickyH = getComputedStyle(nav).position === "sticky" ? nav.offsetHeight : 0;
        const top = pane.getBoundingClientRect().top + window.scrollY - stickyH - 8;
        if (window.scrollY > top) window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
      }
    }
    if (tab === "ask") { const q = $("#askQuestion"); if (q && !(opts && opts.noFocus)) q.focus({ preventScroll: true }); }
  }
  window.MMUI = { go };
  $$(".tabs [data-tab]").forEach((b) => b.addEventListener("click", () => go(b.dataset.tab)));
  $$("[data-go]").forEach((b) => b.addEventListener("click", () => {
    go(b.dataset.go);
  }));
  document.addEventListener("metromitra:plan", () => go("journey", { noFocus: true }));
  $$(".sample").forEach((b) => b.addEventListener("click", () => go("scan", { noFocus: true })));
  const fileInput = $("#fileInput");
  if (fileInput) fileInput.addEventListener("change", () => go("scan", { noFocus: true }));
  go("home", { noScroll: true, noFocus: true });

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

  /* ---------------- home cards ---------------- */
  const MM = () => window.MetroMitra || {};
  function askAgent(q) {
    const ta = $("#askQuestion"), form = $("#chatForm");
    if (!ta || !form || !q) return;
    go("ask", { noFocus: true });
    ta.value = q;
    form.requestSubmit();
  }
  window.MMUI.ask = askAgent;
  $$("[data-ask]").forEach((b) => b.addEventListener("click", () => askAgent(b.dataset.ask)));
  const heroAsk = $("#heroAsk");
  if (heroAsk) heroAsk.addEventListener("submit", (e) => {
    e.preventDefault();
    const q = $("#heroQ").value.trim();
    $("#heroQ").value = "";
    askAgent(q);
  });

  // weather (live)
  const WX = { Clear: "☀️", "Partly cloudy": "⛅", Fog: "🌫️", Drizzle: "🌦️", Rain: "🌧️", Showers: "🌧️", Thunderstorm: "⛈️", Snow: "❄️" };
  async function loadWeather() {
    try {
      const w = await fetch("/api/weather" + (window.MMLoc && window.MMLoc.get() ? "?lat=" + window.MMLoc.get().lat + "&lng=" + window.MMLoc.get().lng : "")).then((r) => { if (!r.ok) throw 0; return r.json(); });
      $("#wxIcon").textContent = WX[w.condition] || "🌤️";
      $("#wxTemp").textContent = Math.round(w.temp_c) + "°";
      $("#wxLine").textContent = w.condition + " · feels " + Math.round(w.feels_c) + "° · wind " + Math.round(w.wind_kmh) + " km/h";
      $("#wxAdvice").textContent = w.rain_chance_next_6h >= 50
        ? "☔ " + w.rain_chance_next_6h + "% rain chance soon — metro beats the two-wheeler today."
        : w.temp_c >= 33 ? "🥵 Hot out — AC metro + short walks are your friend."
        : "✅ " + w.rain_chance_next_6h + "% rain chance in the next 6 h — good to go.";
    } catch (e) { $("#wxLine").textContent = "Weather unavailable right now."; }
  }
  loadWeather();
  setInterval(loadWeather, 10 * 60000);
  document.addEventListener("metromitra:location", () => loadWeather());

  // trip planner
  const fromSel = $("#tripFrom"), toSel = $("#tripTo");
  if (fromSel && toSel && D.lines) {
    const seen = {};
    D.lines.forEach((l) => l.stations.forEach((s) => {
      if (seen[s.id]) return; seen[s.id] = 1;
      [fromSel, toSel].forEach((sel) => { const o = document.createElement("option"); o.value = s.id; o.textContent = s.en + " · " + s.dev; sel.appendChild(o); });
    }));
    fromSel.value = "swargate"; toSel.value = "hinjawadi-ph1";
    const preview = () => {
      const p = MM().plan && fromSel.value !== toSel.value ? MM().plan(fromSel.value, toSel.value) : null;
      $("#tripPreview").replaceChildren();
      if (!p) { $("#tripPreview").textContent = "Pick two different stations"; return; }
      [["⏱", p.totalMins + " min"], ["₹", p.fare], ["🚉", p.stationCount + " stops"], ["🔁", p.interchanges.length + " change"]].forEach(([k, v]) => {
        const b = document.createElement("span"); b.className = "pv"; b.textContent = k + " " + v; $("#tripPreview").appendChild(b);
      });
    };
    fromSel.addEventListener("change", preview); toSel.addEventListener("change", preview);
    $("#tripSwap").addEventListener("click", () => { const t = fromSel.value; fromSel.value = toSel.value; toSel.value = t; preview(); });
    $("#tripGo").addEventListener("click", () => { if (MM().showRoute) MM().showRoute(fromSel.value, toSel.value); });
    preview();
  }

  // bus finder
  const busForm = $("#busForm");
  if (busForm) busForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const box = $("#busResults");
    const o = $("#busFrom").value.trim(), t = $("#busTo").value.trim();
    box.textContent = "Searching…";
    let r;
    try { r = await fetch("/api/bus?origin=" + encodeURIComponent(o) + "&destination=" + encodeURIComponent(t)).then((x) => x.json()); }
    catch (err) { box.textContent = "Bus search unavailable."; return; }
    box.replaceChildren();
    (r.routes || []).slice(0, 3).forEach((rt) => {
      const row = document.createElement("div"); row.className = "bus-row";
      const no = document.createElement("b"); no.textContent = rt.no;
      const txt = document.createElement("span"); txt.textContent = rt.from + " → " + rt.to + " · every " + rt.everyMin + " min · " + rt.fare;
      row.append(no, txt); box.appendChild(row);
    });
    (r.hubs_with_metro_link || []).slice(0, 2).forEach((h) => {
      const row = document.createElement("div"); row.className = "bus-hub";
      row.textContent = "🚇 " + h.name + " ↔ " + h.metro_station + " metro" + (h.walkMin ? " (" + h.walkMin + " min walk)" : "");
      box.appendChild(row);
    });
    if (!box.childNodes.length) box.textContent = "No match in the demo list.";
    const more = document.createElement("button"); more.type = "button"; more.className = "chip";
    more.textContent = "✦ Ask the agent for live PMPML options";
    more.addEventListener("click", () => askAgent("Which PMPML bus goes from " + (o || "here") + " to " + (t || "my destination") + "? Search live and tell me if metro + bus is better."));
    box.appendChild(more);
    const note = document.createElement("div"); note.className = "muted small"; note.textContent = "Demo routes — confirm on PMPML's official app.";
    box.appendChild(note);
  });

  // fare calculator
  const km = $("#fareKm"), night = $("#fareNight");
  function renderFare() {
    if (!km) return;
    const d = Number(km.value);
    $("#fareKmVal").textContent = d + " km";
    let auto = 26 + Math.max(0, d - 1.5) * 17;
    if (night.checked) auto *= 1.25;
    const cab = d * 18.5 * (night.checked ? 1.2 : 1);
    const metro = d <= 2 ? 10 : d <= 5 ? 15 : d <= 9 ? 20 : d <= 13 ? 25 : 30;
    const max = Math.max(auto, cab, metro);
    const bars = $("#fareBars"); bars.replaceChildren();
    [["🚇 Metro", metro, "#31d0a0"], ["🛺 Auto", auto, "#ffcf5c"], ["🚕 Cab", cab, "#f0509b"]].forEach(([n, v, c]) => {
      const row = document.createElement("div"); row.className = "fb";
      const l = document.createElement("span"); l.textContent = n;
      const track = document.createElement("i"); const fill = document.createElement("u");
      fill.style.width = Math.max(6, (v / max) * 100) + "%"; fill.style.background = c; track.appendChild(fill);
      const val = document.createElement("b"); val.textContent = "₹" + Math.round(v);
      row.append(l, track, val); bars.appendChild(row);
    });
  }
  if (km) { km.addEventListener("input", renderFare); night.addEventListener("change", renderFare); renderFare(); }

  // share location (user-initiated)
  const shareBtn = $("#shareLoc");
  if (shareBtn) shareBtn.addEventListener("click", () => {
    if (!navigator.geolocation) { shareBtn.textContent = "Location not supported"; return; }
    shareBtn.textContent = "Getting location…";
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const url = "https://maps.google.com/?q=" + pos.coords.latitude.toFixed(5) + "," + pos.coords.longitude.toFixed(5);
      const text = "I'm here (shared from MetroMitra): " + url;
      try {
        if (navigator.share) await navigator.share({ title: "My location", text: text });
        else { await navigator.clipboard.writeText(text); }
        shareBtn.textContent = navigator.share ? "📍 Shared" : "📍 Link copied";
      } catch (e) { shareBtn.textContent = "📍 Share my location"; }
    }, () => { shareBtn.textContent = "Location permission denied"; }, { timeout: 10000 });
  });

  // easy mode shortcut
  const a11yCard = $("#a11yCard");
  if (a11yCard) a11yCard.addEventListener("click", () => { const b = $("#a11yBtn"); if (b) b.click(); });

  // recent trips (this device only)
  function renderRecent() {
    const box = $("#recentTrips"); if (!box) return;
    let list = [];
    try { list = JSON.parse(localStorage.getItem("mm-recent") || "[]"); } catch (e) {}
    if (!list.length) return;
    box.replaceChildren();
    list.slice(0, 4).forEach((t) => {
      const b = document.createElement("button"); b.type = "button"; b.className = "recent-row";
      b.textContent = t.label;
      b.addEventListener("click", () => MM().showRoute && MM().showRoute(t.from, t.to));
      box.appendChild(b);
    });
  }
  document.addEventListener("metromitra:plan", (ev) => {
    const p = ev.detail; if (!p || !p.fromId) return;
    const name = (id) => { for (const l of D.lines || []) { const s = l.stations.find((x) => x.id === id); if (s) return s.en; } return id; };
    let list = [];
    try { list = JSON.parse(localStorage.getItem("mm-recent") || "[]"); } catch (e) {}
    list = [{ from: p.fromId, to: p.toId, label: name(p.fromId) + " → " + name(p.toId) + " · ₹" + p.fare }]
      .concat(list.filter((t) => !(t.from === p.fromId && t.to === p.toId))).slice(0, 6);
    try { localStorage.setItem("mm-recent", JSON.stringify(list)); } catch (e) {}
    renderRecent();
  });
  renderRecent();

  // interactive tilt + cursor glow
  if (!reduceMotion && window.matchMedia("(hover: hover)").matches) {
    $$(".tilt").forEach((c) => {
      c.addEventListener("pointermove", (e) => {
        const r = c.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        c.style.setProperty("--mx", x * 100 + "%"); c.style.setProperty("--my", y * 100 + "%");
        c.style.transform = "perspective(900px) rotateX(" + ((0.5 - y) * 4) + "deg) rotateY(" + ((x - 0.5) * 5) + "deg) translateY(-2px)";
      });
      c.addEventListener("pointerleave", () => { c.style.transform = ""; });
    });
  }

  /* ---------------- shell translations (EN / हिंदी / मराठी) ---------------- */
  const SHELL = {
    hi: {
      ".tabs [data-tab=home] span": "होम", ".tabs [data-tab=ask] span": "AI से पूछें", ".tabs [data-tab=journey] span": "यात्रा",
      ".tabs [data-tab=scan] span": "स्कैन", ".tabs [data-tab=map] span": "नक्शा",
      ".c-hero .hero-title": "नमस्कार! आज कहाँ चलें?",
      ".c-hero .hero-sub": "किसी भी भाषा में पूछिए — MetroMitra का Gemini एजेंट घर से मंज़िल तक प्लान करता है, सोचता है, लाइव खोजता है और बुकिंग में मदद करता है।",
      "#heroAsk .send-btn": "पूछें ✦", ".c-weather .tag": "अभी का मौसम", ".c-trip .tag": "🧭 यात्रा प्लानर",
      "#tripGo": "रूट दिखाएँ →", ".c-bus .tag": "🚌 PMPML बस खोजें", ".c-fare .tag": "🛺 ऑटो बनाम कैब बनाम मेट्रो",
      ".c-sos .tag": "🆘 सुरक्षा", "#shareLoc": "📍 मेरी लोकेशन भेजें", ".c-near .tag": "📍 आसपास खोजें",
      ".c-tools .tag": "और", ".c-recent .tag": "🕘 हाल की यात्राएँ", ".c-clock .tag": "लाइव"
    },
    mr: {
      ".tabs [data-tab=home] span": "होम", ".tabs [data-tab=ask] span": "AI ला विचारा", ".tabs [data-tab=journey] span": "प्रवास",
      ".tabs [data-tab=scan] span": "स्कॅन", ".tabs [data-tab=map] span": "नकाशा",
      ".c-hero .hero-title": "नमस्कार! आज कुठे जायचं?",
      ".c-hero .hero-sub": "कोणत्याही भाषेत विचारा — MetroMitra चा Gemini एजंट घर ते ठिकाण प्रवास आखतो, विचार करतो, लाइव्ह शोधतो आणि बुकिंगला मदत करतो.",
      "#heroAsk .send-btn": "विचारा ✦", ".c-weather .tag": "सध्याचे हवामान", ".c-trip .tag": "🧭 प्रवास नियोजक",
      "#tripGo": "मार्ग दाखवा →", ".c-bus .tag": "🚌 PMPML बस शोधा", ".c-fare .tag": "🛺 रिक्षा वि. कॅब वि. मेट्रो",
      ".c-sos .tag": "🆘 सुरक्षा", "#shareLoc": "📍 माझे लोकेशन पाठवा", ".c-near .tag": "📍 जवळपास शोधा",
      ".c-tools .tag": "अधिक", ".c-recent .tag": "🕘 अलीकडील प्रवास", ".c-clock .tag": "लाइव्ह"
    }
  };
  const ORIGINAL = {};
  function applyShell(code) {
    Object.keys(SHELL.hi).forEach((sel) => {
      const n = $(sel); if (!n) return;
      if (!(sel in ORIGINAL)) ORIGINAL[sel] = n.textContent;
      n.textContent = (SHELL[code] && SHELL[code][sel]) || ORIGINAL[sel];
    });
    const ph = $("#heroQ");
    if (ph) ph.placeholder = code === "hi" ? "उदा. कोथरूड से एयरपोर्ट सबसे जल्दी कैसे जाएँ?" : code === "mr" ? "उदा. कोथरूडहून विमानतळावर लवकर कसे जायचे?" : "e.g. Fastest way from Kothrud to the airport with luggage?";
    const al = $("#askLang");
    if (al && al.value === "auto" && code !== "en") al.value = code;
  }
  $$(".lang-switch [data-lang]").forEach((b) => b.addEventListener("click", () => applyShell(b.dataset.lang)));

  /* ---------------- station card as bottom sheet ---------------- */
  const card = $("#stationCard");
  const back = $("#sheetBackdrop");
  if (card && back) {
    new MutationObserver(() => { back.hidden = card.hidden; }).observe(card, { attributes: true, attributeFilter: ["hidden"] });
    back.addEventListener("click", () => { card.hidden = true; });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") card.hidden = true; });
  }
})();
