/* MetroMitra AI — "All Suvidha" layer.
   Wires the chat panel to the Gemini-backed /api/ask, adds a "Book on
   official app" hand-off after a route is planned, and shows a station
   services card when a station dot on the map is tapped.
   All model / data text is inserted with textContent (no raw HTML). */

(function () {
  "use strict";

  const $ = (sel) => document.querySelector(sel);
  const MM = window.MetroMitra || {};
  const D = window.METRO_DATA || {};
  const API = ""; // same origin

  let ticketing = null;

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function stationName(id) {
    for (const line of D.lines || []) {
      const s = line.stations.find((x) => x.id === id);
      if (s) return s.en;
    }
    return id;
  }

  function lineName(id) {
    const l = (D.lines || []).find((x) => x.id === id);
    return l ? l.names.en : id;
  }

  async function getJSON(url, opts) {
    const r = await fetch(API + url, opts);
    if (!r.ok) throw new Error("HTTP " + r.status);
    return r.json();
  }

  /* ---------------- ticketing hand-off ---------------- */
  async function loadTicketing() {
    try { ticketing = await getJSON("/api/ticketing"); } catch (e) { ticketing = null; }
  }

  const ALLOWED_HOSTS = ["www.punemetrorail.org", "punemetrorail.org", "play.google.com", "apps.apple.com"];
  function safeUrl(u) {
    try { const x = new URL(u); return x.protocol === "https:" && ALLOWED_HOSTS.includes(x.hostname) ? x.href : null; }
    catch (e) { return null; }
  }

  function preferredChannel() {
    const ch = (ticketing && ticketing.channels) || [];
    const ua = navigator.userAgent || "";
    const want = /android/i.test(ua) ? "android" : /iphone|ipad/i.test(ua) ? "ios" : "web";
    return ch.find((c) => c.id === want) || ch[0] ||
      { id: "web", label: "Official Pune Metro website", url: "https://www.punemetrorail.org/" };
  }

  function bookBlock(fromId, toId, fare) {
    const box = el("div", "book-box");
    const summary = stationName(fromId) + " → " + stationName(toId) + (fare ? " · ₹" + fare : "");
    box.appendChild(el("div", "book-sum", "🎟️ " + summary));
    const row = el("div", "book-row");
    const ch = preferredChannel();
    const url = safeUrl(ch.url);
    const a = el("a", "send-btn book-btn", "Book on official app" + (fare ? " · ₹" + fare : ""));
    if (url) { a.href = url; a.target = "_blank"; a.rel = "noopener noreferrer"; }
    row.appendChild(a);
    const copy = el("button", "ghost-btn small", "Copy route");
    copy.type = "button";
    copy.addEventListener("click", () => {
      navigator.clipboard && navigator.clipboard.writeText(summary).then(() => { copy.textContent = "Copied ✓"; });
    });
    row.appendChild(copy);
    box.appendChild(row);
    box.appendChild(el("p", "book-note", (ticketing && ticketing.note) ||
      "MetroMitra does not sell tickets or take payments."));
    return box;
  }

  document.addEventListener("metromitra:plan", (ev) => {
    const p = ev.detail || {};
    const actions = document.querySelector("#planBody .plan-actions");
    if (!actions || !p.fromId) return;
    actions.parentNode.insertBefore(bookBlock(p.fromId, p.toId, p.fare), actions);
  });

  /* ---------------- station services card ---------------- */
  const FAC_LABEL = {
    lift: "🛗 Lift", escalator: "↗️ Escalator", toilet: "🚻 Toilet", drinkingWater: "🚰 Water",
    wheelchair: "♿ Wheelchair", atm: "🏧 ATM", helpDesk: "🛈 Help desk",
    ticketCounter: "🎫 Counter", ticketVendingMachine: "🤖 Ticket machine"
  };

  let nextTimer = null;
  async function refreshNext(id, box) {
    let n;
    try { n = await getJSON("/api/next/" + encodeURIComponent(id)); } catch (e) { return; }
    box.replaceChildren(el("div", "sc-live-head", "⏱️ Next trains · " + n.time_ist + " IST"));
    (n.lines || []).forEach((l) => {
      const txt = l.status === "running"
        ? l.line + " (" + l.towards.join(" / ") + "): " + l.next_in_min[0] + " min, then " + l.next_in_min[1] + " min" + (l.peak ? " · peak" : "")
        : l.line + ": " + l.status + (l.first_train_tomorrow ? " (first " + l.first_train_tomorrow + ")" : "");
      box.appendChild(el("div", "sc-row", txt));
    });
    box.appendChild(el("div", "book-note", n.note));
  }

  async function showStation(id) {
    const card = $("#stationCard");
    if (!card) return;
    let info;
    try { info = await getJSON("/api/station/" + encodeURIComponent(id)); }
    catch (e) { info = { id, en: stationName(id), facilities: {}, nearby: [], exits: [], timings: {} }; }
    card.replaceChildren();
    card.dataset.id = id;
    const head = el("div", "sc-head");
    head.appendChild(el("strong", null, info.en + (info.dev ? " · " + info.dev : "")));
    const close = el("button", "ghost-btn small", "✕");
    close.type = "button"; close.setAttribute("aria-label", "Close station card");
    close.addEventListener("click", () => { card.hidden = true; });
    head.appendChild(close);
    card.appendChild(head);

    const tags = el("div", "sc-tags");
    Object.entries(info.facilities || {}).forEach(([k, v]) => {
      if (!v) return;
      tags.appendChild(el("span", "chip", k === "parking" ? "🅿️ Parking: " + v : (FAC_LABEL[k] || k)));
    });
    card.appendChild(tags);

    Object.entries(info.timings || {}).forEach(([lid, t]) => {
      if (!t) return;
      card.appendChild(el("div", "sc-row", "🕒 " + lineName(lid) + ": " + t.first + "–" + t.last + ", every " + t.peakEveryMin + "–" + t.offPeakEveryMin + " min"));
    });
    (info.exits || []).forEach((x) => card.appendChild(el("div", "sc-row", "🚪 Exit " + x.code + ": " + (x.en || x.description || ""))));
    (info.nearby || []).forEach((n) => card.appendChild(el("div", "sc-row", "📍 " + n.place)));
    const live = el("div", "sc-live");
    card.appendChild(live);
    card.appendChild(el("p", "book-note", "Indicative demo data — confirm with station staff or the official app."));
    card.hidden = false;
    refreshNext(id, live);
    clearInterval(nextTimer);
    nextTimer = setInterval(() => { if (!card.hidden) refreshNext(id, live); }, 30000);
    card.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  const map = $("#mapSvg");
  if (map) {
    map.addEventListener("click", (ev) => {
      const dot = ev.target.closest && ev.target.closest(".st-dot");
      if (dot) showStation(dot.getAttribute("data-id"));
    });
  }

  /* ---------------- agent answer decorations ---------------- */
  const TOOL_ICON = { plan_route: "🧭", accessible_route: "♿", station_info: "🏢", find_place: "📍", metro_info: "📘",
    book_ticket: "🎟️", next_trains: "⏱️", web_search: "🔎", bus_routes: "🚌", auto_fare: "🛺", emergency: "🆘", weather: "🌦️" };

  document.addEventListener("metromitra:answer", (ev) => {
    const body = ev.detail.body;
    const res = ev.detail.data || {};
    if (!body) return;

    if (res.trace && res.trace.length) {
      const tr = el("div", "agent-trace");
      tr.appendChild(el("span", "agent-label", "Agent steps"));
      res.trace.forEach((t) => {
        const args = Object.values(t.args || {}).join(" → ");
        tr.appendChild(el("span", "trace-step" + (t.ok ? "" : " bad"), (TOOL_ICON[t.tool] || "🔧") + " " + t.tool + (args ? "(" + args + ")" : "")));
      });
      body.appendChild(tr);
    }

    const srcs = (res.actions || []).filter((a) => a.type === "source");
    if (srcs.length) {
      const box = el("div", "sources");
      box.appendChild(el("span", "agent-label", "🔎 Live sources"));
      srcs.forEach((x) => {
        try {
          const u = new URL(x.url);
          if (u.protocol !== "https:") return;
          const a = el("a", null, x.title || u.hostname);
          a.href = u.href; a.target = "_blank"; a.rel = "noopener noreferrer nofollow";
          box.appendChild(a);
        } catch (e) { /* skip bad url */ }
      });
      body.appendChild(box);
    }
    let routeShown = false;
    (res.actions || []).forEach((a) => {
      if (a.type === "book") body.appendChild(bookBlock(a.from, a.to, a.fare));
      if (a.type === "route" && !routeShown && MM.showRoute) {
        routeShown = true;
        const b = el("button", "chip", "🗺️ Show step-by-step route");
        b.type = "button";
        b.addEventListener("click", () => {
          MM.showRoute(a.from, a.to);
          const plan = $("#planBody");
          if (plan) plan.scrollIntoView({ behavior: "smooth", block: "start" });
        });
        body.appendChild(b);
      }
    });
    (res.stations_found || []).slice(0, 1).forEach((s) => {
      const btn = el("button", "chip", "ℹ️ " + s.en + " services");
      btn.type = "button";
      btn.addEventListener("click", () => showStation(s.id));
      body.appendChild(btn);
    });
  });

  /* ---------------- real Gemini vision on uploaded photos ---------------- */
  document.addEventListener("metromitra:upload", async (ev) => {
    const f = ev.detail.file;
    const box = $("#visionBody");
    if (!f || !box) return;
    const fd = new FormData();
    fd.append("image", f);
    fd.append("language", (ev.detail.lang || "en"));
    let r;
    try { r = await getJSON("/api/vision", { method: "POST", body: fd }); }
    catch (e) { return; } // keep the simulated result
    await new Promise((res) => setTimeout(res, 950)); // let the simulated render finish first
    box.replaceChildren();
    const rows = [
      ["Sign", r.sign_type], ["Station", r.station], ["Lines", (r.lines || []).join(", ")],
      ["Confidence", r.confidence != null ? Math.round(Number(r.confidence) * 100) + "%" : ""]
    ];
    rows.forEach(([k, v]) => {
      if (!v) return;
      const row = el("div", "v-row");
      row.appendChild(el("span", "k", k));
      row.appendChild(el("span", "v", String(v)));
      box.appendChild(row);
    });
    (r.exits || []).forEach((x) => box.appendChild(el("div", "sc-row", "🚪 Exit " + x.code + ": " + (x.description || x.en || ""))));
    if (r.guidance) box.appendChild(el("div", "v-note", r.guidance));
    box.appendChild(el("div", "book-note", (r.source || "").indexOf("gemini") === 0 ? "Read by " + r.source : (r.notice || "Demo result")));
    if (r.station_id && MM.setOrigin) {
      MM.setOrigin(r.station_id);
      box.appendChild(el("div", "book-note", "📍 MetroMitra now knows you're at " + r.station + " — ask “how do I get to Hinjawadi?”"));
    }
    box.hidden = false;
  });

  /* ---------------- accessibility mode ---------------- */
  const VOICE = { en: "en-IN", hi: "hi-IN", mr: "mr-IN", bn: "bn-IN", ta: "ta-IN", te: "te-IN", gu: "gu-IN", kn: "kn-IN", ml: "ml-IN", pa: "pa-IN", ur: "ur-IN" };
  const a11yOn = () => document.body.classList.contains("a11y");

  function say(text) {
    if (!window.speechSynthesis || !text) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const code = ($("#askLang") || {}).value;
    const dev = /[\u0900-\u097F]/.test(text);
    u.lang = VOICE[code] || (dev ? "hi-IN" : "en-IN");
    u.rate = 0.88;
    window.speechSynthesis.speak(u);
  }

  function setA11y(on) {
    document.body.classList.toggle("a11y", on);
    const b = $("#a11yBtn");
    if (b) b.setAttribute("aria-pressed", String(on));
    try { localStorage.setItem("mm-a11y", on ? "1" : "0"); } catch (e) {}
  }

  const a11yBtn = $("#a11yBtn");
  if (a11yBtn) {
    a11yBtn.addEventListener("click", () => {
      setA11y(!a11yOn());
      say(a11yOn() ? "Easy mode on. Answers will be read aloud in simple steps. Tap the microphone and ask where you want to go."
                   : "Easy mode off.");
    });
    try { if (localStorage.getItem("mm-a11y") === "1") setA11y(true); } catch (e) {}
  }

  document.addEventListener("metromitra:answer", (ev) => {
    if (a11yOn()) say((ev.detail.data || {}).answer);
  });
  document.addEventListener("metromitra:plan", () => {
    if (!a11yOn()) return;
    const b = document.querySelector("#speakBtn");
    if (b) setTimeout(() => b.click(), 300);
  });

  loadTicketing();
})();
