/* MetroMitra AI — location awareness.
   Asks for the browser's location only when the commuter taps "Use my location".
   The position is coarsened to ~100 m, kept for this tab only (sessionStorage),
   and sent only to MetroMitra's own backend with a question. */
(function () {
  "use strict";
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const MM = () => window.MetroMitra || {};
  const KEY = "mm-loc";

  let loc = null;      // { lat, lng, accuracy }
  let near = null;     // nearest-station list from the API
  let inPune = true;   // is the fix inside the metro's city bounds?

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  window.MMLoc = { get: () => loc, nearest: () => (near && near[0]) || null };

  function setStatus(text, state) {
    $$(".loc-status").forEach((n) => { n.textContent = text; n.dataset.state = state || ""; });
    $$(".loc-btn").forEach((b) => b.classList.toggle("on", state === "on"));
  }

  async function lookup() {
    const r = await fetch("/api/nearest?lat=" + loc.lat + "&lng=" + loc.lng + "&n=3");
    if (!r.ok) throw new Error("nearest " + r.status);
    const data = await r.json();
    near = data.stations || [];
    return data;
  }

  function apply(data) {
    const n = near[0];
    if (!n) return;
    inPune = !!data.in_pune;
    const close = n.distance_m <= 2500 && n.walk_min != null;
    setStatus((inPune ? "📍 Near " : "Outside Pune · nearest ") + n.en + " · " + fmtDist(n.distance_m) +
      (close ? " · " + n.walk_min + " min walk" : ""), "on");

    // Journey + chat: start from here — but only when the station is actually reachable on foot.
    // 100 km away it is still the nearest station, just not where the commuter is standing.
    if (close && MM().setOrigin) MM().setOrigin(n.id);

    // Trip planner: From = nearest station
    const from = $("#tripFrom");
    if (from && close) { from.value = n.id; from.dispatchEvent(new Event("change")); }

    // Bus finder: From = here
    const busFrom = $("#busFrom");
    if (busFrom && close && !busFrom.value) busFrom.value = n.en;

    // Weather at the commuter's spot
    document.dispatchEvent(new CustomEvent("metromitra:location", { detail: { loc: loc, near: near } }));

    renderNearCard();
    markMap();
  }

  function fmtDist(m) { return m >= 1000 ? (m / 1000).toFixed(1) + " km" : m + " m"; }

  function locate() {
    if (!navigator.geolocation) { setStatus("Location not supported on this device", "err"); return; }
    setStatus("Finding you…", "busy");
    navigator.geolocation.getCurrentPosition(async (pos) => {
      loc = {
        lat: Math.round(pos.coords.latitude * 1000) / 1000,
        lng: Math.round(pos.coords.longitude * 1000) / 1000,
        accuracy: Math.round(pos.coords.accuracy || 0)
      };
      try { sessionStorage.setItem(KEY, JSON.stringify(loc)); } catch (e) {}
      try { apply(await lookup()); } catch (e) { setStatus("Couldn't match your location to a station", "err"); }
    }, (err) => {
      setStatus(err.code === 1 ? "Location permission denied — pick a station instead" : "Couldn't get your location", "err");
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  }

  function forget() {
    loc = null; near = null;
    try { sessionStorage.removeItem(KEY); } catch (e) {}
    setStatus("Location off", "");
    renderNearCard();
    markMap();
  }

  /* ---------- "You are here" card on Home ---------- */
  function renderNearCard() {
    const box = $("#locNear");
    if (!box) return;
    box.replaceChildren();
    if (!near || !near.length) {
      box.appendChild(el("p", "muted", "Share your location to see the closest stations, the right exit and door-to-door options from where you stand."));
      return;
    }
    near.forEach((s, i) => {
      const row = el("button", "near-st" + (i === 0 ? " first" : ""));
      row.type = "button";
      row.appendChild(el("b", null, s.en));
      const bits = [fmtDist(s.distance_m) + (s.direction ? " " + s.direction : "")];
      if (s.walk_min != null) bits.push(s.walk_min + " min walk");
      else bits.push("beyond walking distance");
      if (s.auto_rs != null && s.distance_m > 1200) bits.push("auto ~₹" + s.auto_rs);
      row.appendChild(el("span", null, bits.join(" · ")));
      row.appendChild(el("small", null, s.lines.join(" · ")));
      row.addEventListener("click", () => openStation(s.id));
      box.appendChild(row);
    });
    const n = near[0];
    const acts = el("div", "near-acts");
    const exitBtn = el("button", "chip", "🚪 Which exit should I take?");
    exitBtn.type = "button";
    exitBtn.addEventListener("click", () => {
      const dest = window.prompt("Where are you heading after the metro? (e.g. Ruby Hall Clinic, Shaniwar Wada, Pune Station bus depot)");
      if (dest && window.MMUI) window.MMUI.ask("I'm near " + n.en + " station. Which exit should I use for " + dest.slice(0, 80) + ", and which way do I walk?");
    });
    const homeBtn = el("button", "chip", "🧭 Route from here");
    homeBtn.type = "button";
    homeBtn.addEventListener("click", () => {
      const dest = window.prompt("Where do you want to go?");
      if (dest && window.MMUI) window.MMUI.ask("Plan my trip from my current location to " + dest.slice(0, 80) + " - include the walk to the station, metro, exit and last mile.");
    });
    acts.append(exitBtn, homeBtn);
    box.appendChild(acts);
  }

  function openStation(id) {
    const dot = document.querySelector('#mapSvg .st-dot[data-id="' + id + '"]');
    if (dot) dot.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  }

  /* ---------- map: "you are here" ---------- */
  const SVGNS = "http://www.w3.org/2000/svg";
  function markMap() {
    const svg = $("#mapSvg");
    if (!svg) return;
    svg.querySelectorAll(".you").forEach((n) => n.remove());
    const n = near && near[0];
    const p = n && window.METRO_DATA && window.METRO_DATA.map && window.METRO_DATA.map[n.id];
    if (!p) return;
    const g = document.createElementNS(SVGNS, "g");
    g.setAttribute("class", "you");
    const ring = document.createElementNS(SVGNS, "circle");
    ring.setAttribute("cx", p[0]); ring.setAttribute("cy", p[1]); ring.setAttribute("r", "13"); ring.setAttribute("class", "you-ring");
    const pin = document.createElementNS(SVGNS, "text");
    pin.setAttribute("x", p[0]); pin.setAttribute("y", p[1] - 14); pin.setAttribute("text-anchor", "middle"); pin.setAttribute("class", "you-pin");
    pin.textContent = "📍 You";
    g.append(ring, pin);
    svg.appendChild(g);
  }
  const map = $("#mapSvg");
  if (map) new MutationObserver(() => { if (near && !map.querySelector(".you")) markMap(); }).observe(map, { childList: true });

  /* ---------- station sheet: distance from you ---------- */
  const card = $("#stationCard");
  if (card) {
    new MutationObserver(() => {
      if (card.hidden || !near || card.querySelector(".sc-you")) return;
      const id = card.dataset.id;
      const s = near.find((x) => x.id === id);
      const head = card.querySelector(".sc-head");
      if (!head) return;
      let line;
      if (s) line = "📍 You're " + fmtDist(s.distance_m) + " away — walk ~" + s.walk_min + " min " + s.direction + ".";
      else if (loc && window.METRO_DATA) line = "📍 Not among your 3 closest stations — " + near[0].en + " is nearer (" + fmtDist(near[0].distance_m) + ").";
      if (line) head.after(el("div", "sc-row sc-you", line));
    }).observe(card, { attributes: true, attributeFilter: ["hidden", "data-id"], childList: true });
  }

  /* ---------- "near me" shortcuts use the real position ---------- */
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest(".near-grid [data-ask]");
    if (!b || !near || !window.MMUI) return;
    e.stopImmediatePropagation();
    const label = (b.querySelector("small") || {}).textContent || "help";
    window.MMUI.ask("Find the nearest " + label.toLowerCase() + " to my current location (I'm near " + near[0].en + " station) and tell me how to get there.");
  }, true);

  /* ---------- buttons ---------- */
  $$(".loc-btn").forEach((b) => b.addEventListener("click", () => (loc ? forget() : locate())));

  // Restore within this tab only
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) || "null");
    if (saved && typeof saved.lat === "number") { loc = saved; lookup().then(apply).catch(() => {}); }
    else renderNearCard();
  } catch (e) { renderNearCard(); }
})();
