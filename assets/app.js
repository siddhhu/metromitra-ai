/* MetroMitra AI — prototype client
   Multilingual (EN / हिंदी / मराठी) metro companion:
   station-photo understanding (simulated Gemini vision), deterministic
   interchange-aware routing, last-mile guidance and spoken directions. */

(function () {
  "use strict";

  const D = window.METRO_DATA;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  /* ------------------------------------------------------------------ */
  /* i18n                                                                */
  /* ------------------------------------------------------------------ */
  const I18N = {
    en: {
      tagline: "Your intelligent multilingual metro companion",
      geminiBadge: "Gemini multimodal",
      kicker: "Pune Metro · prototype demo",
      demo: "Play guided demo",
      askTitle: "Ask MetroMitra",
      askSub: "Snap a sign, speak or type — in English, हिंदी or मराठी.",
      dropTitle: "Drop a station photo",
      dropHint: "Exit board, platform sign or route map · PNG / JPG",
      analysing: "Gemini is reading the sign…",
      samples: "Try a sample station photo",
      sampleExit: "Exit board",
      samplePlatform: "Platform sign",
      visionTitle: "Gemini vision analysis",
      visionIdle: "Upload or pick a station photo — Gemini reads exits, platforms and line colours.",
      queryPlaceholder: "e.g. How do I get from Civil Court to Hinjawadi Phase 1?",
      send: "Plan journey",
      planTitle: "Your journey",
      planSub: "Interchange-aware routing across Purple, Pink and Aqua lines.",
      verified: "Verified route",
      emptyTitle: "Your journey plan appears here",
      emptyBody: "Upload a photo and ask a question — or tap “Play guided demo”.",
      mapTitle: "Pune Metro network",
      mapSub: "Purple · Pink · Aqua — schematic prototype view",
      linePurple: "Purple", linePink: "Pink", lineAqua: "Aqua", interchange: "Interchange",
      footLeft: "MetroMitra AI · hackathon prototype · demo transit data",
      footRight: "Gemini vision + multilingual voice + deterministic route engine",

      total: "Total journey", fare: "Fare", stops: "Stations", changes: "Interchanges",
      stepByStep: "Step-by-step", lastMile: "Last mile",
      speak: "Speak guidance", stopSpeaking: "Stop",
      mins: "min", station: "station", stations: "stations",
      board: "Board {line} at {station}",
      boardSub: "Towards {dir} · {n} stations · {m} min",
      change: "Change at {station} to {line}",
      changeSub: "Follow the {color} signs · about 4 min",
      alight: "Alight at {station}",
      alightSub: "Take Exit {exit} · {text}",
      walkStep: "Walk {m} min to {dest}",
      walkStepSub: "Follow {line} signage after the fare gates",
      fallbackNote: "I couldn’t spot a station name in that question — showing a demo route.",
      boardContext: "From your photo: {sign} at {station}. Starting your journey there.",
      sign: "Sign", stationField: "Station", lineField: "Lines",
      detected: "Detected text", confidence: "Confidence",
      listening: "Listening…", notSupported: "Voice input isn’t supported in this browser.",
      demoRunning: "Demo running…", reset: "Reset",
      walk: "Walk", bus: "Bus", auto: "Auto", destination: "your destination"
    },
    hi: {
      tagline: "आपका बुद्धिमान बहुभाषी मेट्रो साथी",
      geminiBadge: "जेमिनी मल्टीमॉडल",
      kicker: "पुणे मेट्रो · प्रोटोटाइप डेमो",
      demo: "गाइडेड डेमो चलाएँ",
      askTitle: "मेट्रोमित्र से पूछें",
      askSub: "साइन की फोटो लें, बोलें या लिखें — अंग्रेज़ी, हिंदी या मराठी में।",
      dropTitle: "स्टेशन की फोटो डालें",
      dropHint: "एग्ज़िट बोर्ड, प्लेटफ़ॉर्म साइन या रूट मैप · PNG / JPG",
      analysing: "जेमिनी साइन पढ़ रहा है…",
      samples: "नमूना स्टेशन फोटो आज़माएँ",
      sampleExit: "एग्ज़िट बोर्ड",
      samplePlatform: "प्लेटफ़ॉर्म साइन",
      visionTitle: "जेमिनी विज़न विश्लेषण",
      visionIdle: "स्टेशन की फोटो अपलोड करें — जेमिनी एग्ज़िट, प्लेटफ़ॉर्म और लाइन के रंग पढ़ता है।",
      queryPlaceholder: "जैसे: सिविल कोर्ट से हिंजवडी फेज १ कैसे जाऊँ?",
      send: "यात्रा योजना",
      planTitle: "आपकी यात्रा",
      planSub: "पर्पल, पिंक और एक्वा लाइनों में इंटरचेंज के साथ रूट।",
      verified: "सत्यापित रूट",
      emptyTitle: "आपकी यात्रा योजना यहाँ दिखेगी",
      emptyBody: "फोटो अपलोड करें और सवाल पूछें — या “गाइडेड डेमो” दबाएँ।",
      mapTitle: "पुणे मेट्रो नेटवर्क",
      mapSub: "पर्पल · पिंक · एक्वा — प्रोटोटाइप मैप",
      linePurple: "पर्पल", linePink: "पिंक", lineAqua: "एक्वा", interchange: "इंटरचेंज",
      footLeft: "मेट्रोमित्र AI · हैकाथॉन प्रोटोटाइप · डेमो डेटा",
      footRight: "जेमिनी विज़न + बहुभाषी वॉइस + नियम-आधारित रूट इंजन",

      total: "कुल यात्रा", fare: "किराया", stops: "स्टेशन", changes: "इंटरचेंज",
      stepByStep: "स्टेप-बाय-स्टेप", lastMile: "लास्ट माइल",
      speak: "मार्गदर्शन सुनें", stopSpeaking: "रोकें",
      mins: "मिनट", station: "स्टेशन", stations: "स्टेशन",
      board: "{station} से {line} में चढ़ें",
      boardSub: "{dir} की ओर · {n} स्टेशन · {m} मिनट",
      change: "{station} पर {line} में बदलें",
      changeSub: "{color} साइन देखें · लगभग 4 मिनट",
      alight: "{station} पर उतरें",
      alightSub: "एग्ज़िट {exit} लें · {text}",
      walkStep: "{dest} तक {m} मिनट पैदल",
      walkStepSub: "फेयर गेट के बाद {line} साइन देखें",
      fallbackNote: "सवाल में स्टेशन का नाम नहीं मिला — डेमो रूट दिखाया जा रहा है।",
      boardContext: "आपकी फोटो से: {station} पर {sign}। वहीं से यात्रा शुरू।",
      sign: "साइन", stationField: "स्टेशन", lineField: "लाइनें",
      detected: "पढ़ा गया टेक्स्ट", confidence: "विश्वास",
      listening: "सुन रहे हैं…", notSupported: "इस ब्राउज़र में आवाज़ इनपुट समर्थित नहीं है।",
      demoRunning: "डेमो चल रहा है…", reset: "रीसेट",
      walk: "पैदल", bus: "बस", auto: "ऑटो", destination: "आपके गंतव्य"
    },
    mr: {
      tagline: "तुमचा हुशार बहुभाषिक मेट्रो सोबती",
      geminiBadge: "जेमिनी मल्टीमॉडल",
      kicker: "पुणे मेट्रो · प्रोटोटाइप डेमो",
      demo: "गाइडेड डेमो चालवा",
      askTitle: "मेट्रोमित्रला विचारा",
      askSub: "साइनचा फोटो घ्या, बोला किंवा लिहा — इंग्रजी, हिंदी किंवा मराठीत.",
      dropTitle: "स्टेशनचा फोटो टाका",
      dropHint: "एक्झिट बोर्ड, प्लॅटफॉर्म साइन किंवा रूट नकाशा · PNG / JPG",
      analysing: "जेमिनी साइन वाचत आहे…",
      samples: "नमुना स्टेशन फोटो वापरून पहा",
      sampleExit: "एक्झिट बोर्ड",
      samplePlatform: "प्लॅटफॉर्म साइन",
      visionTitle: "जेमिनी व्हिजन विश्लेषण",
      visionIdle: "स्टेशनचा फोटो अपलोड करा — जेमिनी एक्झिट, प्लॅटफॉर्म आणि लाइनचे रंग वाचतो.",
      queryPlaceholder: "उदा.: सिविल कोर्ट ते हिंजवडी फेज १ कसे जाऊ?",
      send: "प्रवास योजना",
      planTitle: "तुमचा प्रवास",
      planSub: "पर्पल, पिंक आणि एक्वा मार्गिकांमध्ये इंटरचेंजसह मार्ग.",
      verified: "सत्यापित मार्ग",
      emptyTitle: "तुमची प्रवास योजना इथे दिसेल",
      emptyBody: "फोटो अपलोड करा आणि प्रश्न विचारा — किंवा “गाइडेड डेमो” दाबा.",
      mapTitle: "पुणे मेट्रो नेटवर्क",
      mapSub: "पर्पल · पिंक · एक्वा — प्रोटोटाइप नकाशा",
      linePurple: "पर्पल", linePink: "पिंक", lineAqua: "एक्वा", interchange: "इंटरचेंज",
      footLeft: "मेट्रोमित्र AI · हॅकाथॉन प्रोटोटाइप · डेमो डेटा",
      footRight: "जेमिनी व्हिजन + बहुभाषिक व्हॉइस + नियम-आधारित रूट इंजिन",

      total: "एकूण प्रवास", fare: "भाडे", stops: "स्टेशन", changes: "इंटरचेंज",
      stepByStep: "स्टेप-बाय-स्टेप", lastMile: "लास्ट माइल",
      speak: "मार्गदर्शन ऐका", stopSpeaking: "थांबा",
      mins: "मिनिटे", station: "स्टेशन", stations: "स्टेशन",
      board: "{station} येथून {line} मध्ये चढा",
      boardSub: "{dir} च्या दिशेने · {n} स्टेशन · {m} मिनिटे",
      change: "{station} येथे {line} मध्ये बदला",
      changeSub: "{color} साइन पहा · सुमारे ४ मिनिटे",
      alight: "{station} येथे उतरा",
      alightSub: "एक्झिट {exit} घ्या · {text}",
      walkStep: "{dest} पर्यंत {m} मिनिटे चाला",
      walkStepSub: "फेअर गेटनंतर {line} साइन पाहा",
      fallbackNote: "प्रश्नात स्टेशनचे नाव सापडले नाही — डेमो मार्ग दाखवत आहे.",
      boardContext: "तुमच्या फोटोवरून: {station} येथे {sign}. तिथूनच प्रवास सुरू.",
      sign: "साइन", stationField: "स्टेशन", lineField: "मार्गिका",
      detected: "वाचलेला मजकूर", confidence: "विश्वास",
      listening: "ऐकत आहे…", notSupported: "या ब्राउझरमध्ये व्हॉइस इनपुट उपलब्ध नाही.",
      demoRunning: "डेमो सुरू आहे…", reset: "रीसेट",
      walk: "चालत", bus: "बस", auto: "रिक्षा", destination: "तुमच्या गंतव्य"
    }
  };

  let lang = "en";
  const t = (key) => (I18N[lang][key] !== undefined ? I18N[lang][key] : I18N.en[key]);
  const fmt = (str, vars) => str.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m));

  /* ------------------------------------------------------------------ */
  /* transit graph                                                       */
  /* ------------------------------------------------------------------ */
  const LINE = {};
  const STATION = {};
  const ADJ = {};

  (function buildGraph() {
    D.lines.forEach((line) => {
      LINE[line.id] = line;
      line.stations.forEach((s) => {
        if (!STATION[s.id]) STATION[s.id] = { id: s.id, en: s.en, dev: s.dev, lines: [] };
        if (STATION[s.id].lines.indexOf(line.id) === -1) STATION[s.id].lines.push(line.id);
      });
    });

    const key = (station, line) => station + "|" + line;

    D.lines.forEach((line) => {
      line.stations.forEach((s, i) => {
        const k = key(s.id, line.id);
        ADJ[k] = ADJ[k] || [];
        const prev = line.stations[i - 1];
        const next = line.stations[i + 1];
        if (prev) ADJ[k].push({ to: prev.id, line: line.id, cost: 2 });
        if (next) ADJ[k].push({ to: next.id, line: line.id, cost: 2 });
      });
    });

    Object.keys(STATION).forEach((id) => {
      const lines = STATION[id].lines;
      if (lines.length < 2) return;
      lines.forEach((a) => lines.forEach((b) => {
        if (a === b) return;
        const k = key(id, a);
        ADJ[k] = ADJ[k] || [];
        ADJ[k].push({ to: id, line: b, cost: 4 });
      }));
    });
  })();

  const sname = (id) => {
    const s = STATION[id];
    if (!s) return id;
    return lang === "en" ? s.en : s.dev;
  };
  const lname = (id) => (LINE[id] ? LINE[id].names[lang] || LINE[id].names.en : id);
  const lcolor = (id) => (LINE[id] ? LINE[id].color : "#888");

  /* ------------------------------------------------------------------ */
  /* routing: Dijkstra over (station, line) states                       */
  /* ------------------------------------------------------------------ */
  function dijkstra(fromId, toId) {
    const dist = Object.create(null);
    const prev = Object.create(null);
    const done = Object.create(null);
    const queue = [];

    STATION[fromId].lines.forEach((l) => {
      const k = fromId + "|" + l;
      dist[k] = 0;
      queue.push({ k: k, d: 0 });
    });

    while (queue.length) {
      queue.sort((a, b) => a.d - b.d);
      const cur = queue.shift();
      if (done[cur.k]) continue;
      done[cur.k] = true;

      if (cur.k.split("|")[0] === toId) {
        const states = [];
        let node = cur.k;
        while (node) {
          states.unshift(node);
          node = prev[node];
        }
        return { states: states, mins: cur.d };
      }

      const edges = ADJ[cur.k] || [];
      for (let i = 0; i < edges.length; i++) {
        const e = edges[i];
        const nk = e.to + "|" + e.line;
        const nd = cur.d + e.cost;
        if (dist[nk] === undefined || nd < dist[nk]) {
          dist[nk] = nd;
          prev[nk] = cur.k;
          queue.push({ k: nk, d: nd });
        }
      }
    }
    return null;
  }

  function buildLegs(states) {
    const legs = [];
    let cur = null;
    states.forEach((state) => {
      const parts = state.split("|");
      const st = parts[0];
      const line = parts[1];
      if (!cur || cur.line !== line) {
        if (cur) {
          cur.to = st;
          legs.push(cur);
        }
        cur = { line: line, from: st, to: st, stations: [st] };
      } else {
        cur.stations.push(st);
        cur.to = st;
      }
    });
    if (cur) legs.push(cur);
    legs.forEach((l) => { l.mins = (l.stations.length - 1) * 2; });
    return legs;
  }

  const fareFor = (n) => (n <= 2 ? 10 : n <= 5 ? 15 : n <= 9 ? 20 : n <= 13 ? 25 : 30);

  function genericLastMile(stationId) {
    const name = sname(stationId);
    return [
      { mode: "walk", mins: 5, fare: "Free", text: { en: "Walk to the main road from Exit A", dev: "एक्झिट A वरून मुख्य रस्त्याकडे चाला" }, name: name },
      { mode: "bus", mins: 12, fare: "₹10", text: { en: "PMPML bus stop outside the station", dev: "स्टेशनबाहेर पीएमपीएमएल बस थांबा" }, name: name },
      { mode: "auto", mins: 6, fare: "₹50", text: { en: "Auto rickshaw from the station forecourt", dev: "स्टेशन परिसरातून रिक्षा" }, name: name }
    ];
  }

  function planJourney(fromId, toId) {
    if (!STATION[fromId] || !STATION[toId] || fromId === toId) return null;
    const res = dijkstra(fromId, toId);
    if (!res) return null;

    const legs = buildLegs(res.states);
    const path = [];
    legs.forEach((leg, i) => {
      leg.stations.forEach((s, j) => {
        if (i > 0 && j === 0) return;
        path.push(s);
      });
    });
    const stationCount = path.length - 1;
    const interchanges = legs.slice(0, -1).map((l) => l.to);

    let lastMile = D.lastMile[toId];
    if (!lastMile) lastMile = genericLastMile(toId);

    return {
      fromId: fromId,
      toId: toId,
      legs: legs,
      totalMins: res.mins,
      fare: fareFor(stationCount),
      stationCount: stationCount,
      interchanges: interchanges,
      lastMile: lastMile,
      context: ""
    };
  }

  /* ------------------------------------------------------------------ */
  /* station matching from free text (English + Devanagari)              */
  /* ------------------------------------------------------------------ */
  function matchStations(text) {
    const lower = text.toLowerCase();
    const hits = [];
    Object.keys(STATION).forEach((id) => {
      const s = STATION[id];
      let idx = lower.indexOf(s.en.toLowerCase());
      if (idx === -1 && s.dev) idx = text.indexOf(s.dev);
      if (idx !== -1) hits.push({ id: id, idx: idx, len: s.en.length });
    });
    hits.sort((a, b) => a.idx - b.idx || b.len - a.len);
    const out = [];
    hits.forEach((h) => {
      if (!out.some((o) => o.id === h.id)) out.push(h);
    });
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* simulated Gemini vision                                             */
  /* ------------------------------------------------------------------ */
  const BOARDS = {
    exit: {
      img: "assets/boards/exit-board.svg",
      station: "civil-court",
      sign: { en: "Station exit board", hi: "स्टेशन एग्ज़िट बोर्ड", mr: "स्टेशन एक्झिट बोर्ड" },
      lines: { en: "Purple · Pink · Aqua (interchange)", hi: "पर्पल · पिंक · एक्वा (इंटरचेंज)", mr: "पर्पल · पिंक · एक्वा (इंटरचेंज)" },
      detected: "EXIT A — Civil Court / District Court · EXIT B — Budhwar Peth market · EXIT C — PMPML bus stop & auto stand",
      note: {
        en: "Exit C is nearest the PMPML stop and auto stand — best for last-mile transfers.",
        hi: "एग्ज़िट C पीएमपीएमएल स्टॉप और ऑटो स्टैंड के सबसे पास है।",
        mr: "एक्झिट C हा पीएमपीएमएल थांबा आणि रिक्षा स्टँडच्या सर्वात जवळ आहे."
      },
      confidence: "0.96"
    },
    platform: {
      img: "assets/boards/platform-sign.svg",
      station: "civil-court",
      sign: { en: "Platform direction sign", hi: "प्लेटफ़ॉर्म दिशा साइन", mr: "प्लॅटफॉर्म दिशा साइन" },
      lines: { en: "Pink Line", hi: "पिंक लाइन", mr: "गुलाबी मार्गिका" },
      detected: "PLATFORM 1 → Ramwadi · PLATFORM 2 → Vanaz · Next train 2 min",
      note: {
        en: "Platform 1 heads east towards Ramwadi; Platform 2 heads west towards Vanaz.",
        hi: "प्लेटफ़ॉर्म 1 पूर्व की ओर रामवाडी, प्लेटफ़ॉर्म 2 पश्चिम की ओर वनाझ जाता है।",
        mr: "प्लॅटफॉर्म १ पूर्वेकडे रामवाडी, प्लॅटफॉर्म २ पश्चिमेकडे वनाझ जातो."
      },
      confidence: "0.93"
    }
  };

  const state = { board: null, currentStation: null, lastPlan: null, lastQuery: "" };

  function renderVision(board) {
    $("#visionIdle").hidden = true;
    const box = $("#visionBody");
    box.hidden = false;
    box.innerHTML =
      row(t("sign"), board.sign[lang] || board.sign.en) +
      row(t("stationField"), sname(board.station)) +
      row(t("lineField"), board.lines[lang] || board.lines.en) +
      row(t("confidence"), board.confidence) +
      '<div class="v-note">' + (board.note[lang] || board.note.en) + "</div>";
  }

  function row(k, v) {
    return '<div class="v-row"><span class="k">' + k + '</span><span class="v">' + v + "</span></div>";
  }

  function showBoard(key, customSrc) {
    const board = BOARDS[key] || BOARDS.exit;
    state.board = board;
    state.currentStation = board.station;

    $$(".sample").forEach((el) => el.classList.toggle("active", el.dataset.board === key));
    $("#dropInner").hidden = true;
    const img = $("#previewImg");
    img.src = customSrc || board.img;
    img.hidden = false;
    $("#analyseTag").hidden = false;
    $("#visionBody").hidden = true;

    window.setTimeout(() => {
      $("#analyseTag").hidden = true;
      renderVision(board);
    }, 900);
  }

  /* ------------------------------------------------------------------ */
  /* plan rendering                                                      */
  /* ------------------------------------------------------------------ */
  function stepsFor(plan) {
    const steps = [];
    plan.legs.forEach((leg, i) => {
      const ride = {
        dir: sname(leg.to),
        n: leg.stations.length - 1,
        m: leg.mins
      };
      if (i === 0) {
        steps.push({
          line: leg.line,
          title: fmt(t("board"), { station: sname(leg.from), line: lname(leg.line) }),
          sub: fmt(t("boardSub"), ride)
        });
      }
      if (i < plan.legs.length - 1) {
        const next = plan.legs[i + 1];
        steps.push({
          line: next.line,
          title: fmt(t("change"), { station: sname(leg.to), line: lname(next.line) }),
          sub: fmt(t("boardSub"), {
            dir: sname(next.to),
            n: next.stations.length - 1,
            m: next.mins
          })
        });
      }
    });

    const last = plan.legs[plan.legs.length - 1];
    const exits = D.exits[plan.toId];
    let exitLine = "";
    if (exits && exits.length) {
      const ex = exits[0];
      exitLine = fmt(t("alightSub"), {
        exit: ex.code,
        text: lang === "en" ? ex.en : ex.dev
      });
    }
    steps.push({
      line: last.line,
      title: fmt(t("alight"), { station: sname(plan.toId) }),
      sub: exitLine || fmt(t("walkStep"), { m: 4, dest: sname(plan.toId) })
    });

    const best = plan.lastMile[0];
    steps.push({
      line: last.line,
      title: fmt(t("walkStep"), { m: best.mins, dest: t("destination") }),
      sub: fmt(t("walkStepSub"), { line: lname(last.line) })
    });
    return steps;
  }

  function renderPlan(plan) {
    state.lastPlan = plan;

    $("#emptyState").hidden = true;
    $("#planBadge").hidden = false;

    const box = $("#planBody");
    box.hidden = false;

    const steps = stepsFor(plan);
    let html = "";

    html += '<div class="route-title">' + sname(plan.fromId) +
      '<span class="arrow">→</span>' + sname(plan.toId) + "</div>";
    if (plan.context) html += '<p class="route-context">' + plan.context + "</p>";

    html += '<div class="stats">';
    html += stat(t("total"), plan.totalMins + "<small>" + t("mins") + "</small>");
    html += stat(t("fare"), "₹" + plan.fare);
    html += stat(t("stops"), plan.stationCount);
    html += stat(t("changes"), plan.interchanges.length);
    html += "</div>";

    /* legs */
    html += '<div class="legs">';
    plan.legs.forEach((leg) => {
      const fromName = sname(leg.from);
      const toName = sname(leg.to);
      html += '<div class="leg">' +
        '<span class="bar" style="background:' + lcolor(leg.line) + '"></span>' +
        '<div class="leg-main">' +
        '<div class="leg-line" style="color:' + lcolor(leg.line) + '">' + lname(leg.line) + "</div>" +
        '<div class="leg-stations">' + fromName + " → " + toName + "</div>" +
        "</div>" +
        '<span class="leg-meta">' + (leg.stations.length - 1) + " " + t("stations") + " · " + leg.mins + " " + t("mins") + "</span>" +
        "</div>";
    });
    html += "</div>";

    /* steps */
    html += '<div class="section-label">' + t("stepByStep") + "</div>";
    html += '<ol class="steps">';
    steps.forEach((s, i) => {
      html += '<li class="step">' +
        '<span class="num">' + (i + 1) + "</span>" +
        '<div class="step-body">' +
        '<span class="line-tag" style="color:' + lcolor(s.line) + ";background:" + hexA(lcolor(s.line), 0.14) + ";border:1px solid " + hexA(lcolor(s.line), 0.35) + '">' + lname(s.line) + "</span>" +
        '<div class="step-t">' + s.title + "</div>" +
        '<div class="step-s">' + s.sub + "</div>" +
        "</div></li>";
    });
    html += "</ol>";

    /* last mile */
    html += '<div class="section-label">' + t("lastMile") + "</div>";
    html += '<div class="lastmile">';
    plan.lastMile.slice(0, 3).forEach((lm) => {
      const icon = lm.mode === "walk" ? "🚶" : lm.mode === "bus" ? "🚌" : "🛺";
      const label = t(lm.mode);
      const text = lang === "en" ? lm.en : lm.dev;
      html += '<div class="lm">' +
        '<div class="lm-top"><span class="lm-mode"><span class="lm-icon">' + icon + "</span>" + label + "</span>" +
        '<span class="lm-fare">' + lm.fare + "</span></div>" +
        '<div class="lm-text">' + text + "</div>" +
        '<div class="lm-time">' + lm.mins + " " + t("mins") + "</div>" +
        "</div>";
    });
    html += "</div>";

    /* actions */
    html += '<div class="plan-actions">' +
      '<button type="button" class="speak-btn" id="speakBtn"><span>🔊</span><span>' + t("speak") + "</span></button>" +
      '<button type="button" class="ghost-btn small" id="resetBtn">' + t("reset") + "</button>" +
      "</div>";

    box.innerHTML = html;

    const narration = steps.map((s) => stripTags(s.title) + ". " + stripTags(s.sub)).join(" ");
    $("#speakBtn").addEventListener("click", () => speak(narration));
    $("#resetBtn").addEventListener("click", resetAll);
    document.dispatchEvent(new CustomEvent("metromitra:plan", { detail: plan }));
  }

  function stat(k, v) {
    return '<div class="stat"><div class="k">' + k + '</div><div class="v">' + v + "</div></div>";
  }

  function hexA(hex, a) {
    const h = hex.replace("#", "");
    const r = parseInt(h.substring(0, 2), 16);
    const g = parseInt(h.substring(2, 4), 16);
    const b = parseInt(h.substring(4, 6), 16);
    return "rgba(" + r + "," + g + "," + b + "," + a + ")";
  }

  const stripTags = (html) => html.replace(/<[^>]+>/g, "");

  /* ------------------------------------------------------------------ */
  /* speech                                                              */
  /* ------------------------------------------------------------------ */
  const VOICE_LANG = { en: "en-IN", hi: "hi-IN", mr: "mr-IN" };
  let speaking = false;

  function speak(text) {
    if (!("speechSynthesis" in window)) return;
    const btn = $("#speakBtn");
    if (speaking) {
      window.speechSynthesis.cancel();
      speaking = false;
      if (btn) btn.classList.remove("speaking");
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = VOICE_LANG[lang];
    utter.rate = 0.96;
    utter.pitch = 1;
    speaking = true;
    if (btn) btn.classList.add("speaking");
    utter.onend = utter.onerror = function () {
      speaking = false;
      if (btn) btn.classList.remove("speaking");
    };
    window.speechSynthesis.speak(utter);
  }

  /* ------------------------------------------------------------------ */
  /* query handling                                                      */
  /* ------------------------------------------------------------------ */
  function answer(text) {
    state.lastQuery = text;
    const found = matchStations(text);
    let fromId;
    let toId;
    let context = "";

    if (found.length >= 2) {
      fromId = found[0].id;
      toId = found[found.length - 1].id;
    } else if (found.length === 1) {
      fromId = state.currentStation || "deccan";
      toId = found[0].id;
    } else if (window.MMUI && window.MMUI.ask) {
      // Not a metro station (airport, a landmark, a bus question...) - let the agent plan door-to-door.
      window.MMUI.ask(text);
      return;
    } else {
      fromId = "civil-court";
      toId = "hinjawadi-ph1";
      context = t("fallbackNote");
    }

    if (fromId === toId) toId = fromId === "swargate" ? "ramwadi" : "swargate";

    const plan = planJourney(fromId, toId);
    if (!plan) return;

    if (state.board && state.board.station === fromId) {
      const bctx = fmt(t("boardContext"), {
        sign: state.board.sign[lang] || state.board.sign.en,
        station: sname(fromId)
      });
      plan.context = context ? context + " " + bctx : bctx;
    } else {
      plan.context = context;
    }
    renderPlan(plan);
  }

  /* ------------------------------------------------------------------ */
  /* i18n application                                                    */
  /* ------------------------------------------------------------------ */
  function applyLang() {
    document.documentElement.lang = lang === "en" ? "en" : lang;
    $$("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
    $$("[data-i18n-placeholder]").forEach((el) => { el.placeholder = t(el.dataset.i18nPlaceholder); });
    renderChips();
    if (state.board) renderVision(state.board);
    if (state.lastPlan) renderPlan(state.lastPlan);
  }

  function renderChips() {
    const queries = {
      en: [
        "How do I get from Civil Court to Hinjawadi Phase 1?",
        "Swargate to Ramwadi metro route",
        "Which exit at Civil Court for the bus stop?"
      ],
      hi: [
        "सिविल कोर्ट से हिंजवडी फेज १ कैसे जाऊँ?",
        "स्वारगेट से रामवाडी मेट्रो रूट",
        "सिविल कोर्ट पर बस के लिए कौन सा एग्ज़िट?"
      ],
      mr: [
        "सिविल कोर्ट ते हिंजवडी फेज १ कसे जाऊ?",
        "स्वारगेट ते रामवाडी मेट्रो मार्ग",
        "सिविल कोर्ट येथे बससाठी कोणता एक्झिट?"
      ]
    }[lang];

    const box = $("#chips");
    box.innerHTML = "";
    queries.forEach((q) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.textContent = q;
      b.addEventListener("click", () => {
        $("#query").value = q;
        answer(q);
      });
      box.appendChild(b);
    });
  }

  /* ------------------------------------------------------------------ */
  /* map                                                                 */
  /* ------------------------------------------------------------------ */
  function renderMap() {
    const svg = $("#mapSvg");
    const parts = [];

    D.lines.forEach((line) => {
      const d = D.mapPaths[line.id];
      parts.push('<path d="' + d + '" fill="none" stroke="' + line.color + '" stroke-width="11" stroke-linecap="round" opacity="0.18"/>');
      parts.push('<path d="' + d + '" fill="none" stroke="' + line.color + '" stroke-width="3.6" stroke-linecap="round"/>');
    });

    const seen = {};
    D.lines.forEach((line) => {
      line.stations.forEach((s) => {
        if (seen[s.id]) return;
        seen[s.id] = true;
        const p = D.map[s.id];
        if (!p) return;
        const inter = STATION[s.id].lines.length > 1;
        if (inter) {
          parts.push('<circle class="st-dot" data-id="' + s.id + '" cx="' + p[0] + '" cy="' + p[1] + '" r="7" fill="#ffffff" stroke="#0b1222" stroke-width="2.5"/>');
        } else {
          parts.push('<circle class="st-dot" data-id="' + s.id + '" cx="' + p[0] + '" cy="' + p[1] + '" r="3.4" fill="#0e1526" stroke="' + line.color + '" stroke-width="2"/>');
        }
      });
    });

    const labels = {
      pcmc: { dx: 0, dy: 20, a: "middle" },
      swargate: { dx: 0, dy: 20, a: "middle" },
      "civil-court": { dx: 0, dy: 22, a: "middle" },
      shivajinagar: { dx: -12, dy: 20, a: "end" },
      vanaz: { dx: 0, dy: 19, a: "middle" },
      ramwadi: { dx: 0, dy: 19, a: "middle" },
      "hinjawadi-ph3": { dx: 0, dy: -12, a: "middle" }
    };

    Object.keys(labels).forEach((id) => {
      const p = D.map[id];
      const l = labels[id];
      if (!p) return;
      const cls = STATION[id].lines.length > 1 ? "st-label big" : "st-label";
      parts.push('<text class="' + cls + '" x="' + (p[0] + l.dx) + '" y="' + (p[1] + l.dy) + '" text-anchor="' + l.a + '">' + sname(id) + "</text>");
    });

    svg.innerHTML = parts.join("");
  }

  /* ------------------------------------------------------------------ */
  /* guided demo                                                         */
  /* ------------------------------------------------------------------ */
  const sleep = (ms) => new Promise((r) => window.setTimeout(r, ms));

  async function runDemo() {
    const btn = $("#demoBtn");
    if (btn.classList.contains("running")) return;
    btn.classList.add("running");
    btn.querySelector("[data-i18n]").textContent = t("demoRunning");

    resetAll();
    await sleep(350);
    showBoard("exit");
    await sleep(1100);
    const q = {
      en: "I'm at Civil Court — how do I reach Hinjawadi Phase 1?",
      hi: "मैं सिविल कोर्ट पर हूँ — हिंजवडी फेज १ कैसे पहुँचूँ?",
      mr: "मी सिविल कोर्टवर आहे — हिंजवडी फेज १ कसे जाऊ?"
    }[lang];
    $("#query").value = q;
    await sleep(500);
    answer(q);
    await sleep(700);
    speak(stripTags(state.lastPlan ? $("#planBody .route-title").textContent : ""));

    btn.classList.remove("running");
    btn.querySelector("[data-i18n]").textContent = t("demo");
  }

  function resetAll() {
    state.board = null;
    state.currentStation = null;
    state.lastPlan = null;
    state.lastQuery = "";
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    $("#dropInner").hidden = false;
    $("#previewImg").hidden = true;
    $("#analyseTag").hidden = true;
    $("#visionBody").hidden = true;
    $("#visionIdle").hidden = false;
    $("#query").value = "";
    $("#planBody").hidden = true;
    $("#planBody").innerHTML = "";
    $("#planBadge").hidden = true;
    $("#emptyState").hidden = false;
    $$(".sample").forEach((el) => el.classList.remove("active"));
  }

  /* ------------------------------------------------------------------ */
  /* events                                                              */
  /* ------------------------------------------------------------------ */
  function bind() {
    $$(".lang-switch button").forEach((btn) => {
      btn.addEventListener("click", () => {
        lang = btn.dataset.lang;
        $$(".lang-switch button").forEach((b) => b.classList.toggle("active", b === btn));
        applyLang();
        renderMap();
        if (!state.lastPlan) resetAll();
      });
    });

    $$(".sample").forEach((btn) => {
      btn.addEventListener("click", () => showBoard(btn.dataset.board));
    });

    const drop = $("#dropzone");
    const file = $("#fileInput");

    ["dragenter", "dragover"].forEach((ev) =>
      drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add("drag"); })
    );
    ["dragleave", "drop"].forEach((ev) =>
      drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove("drag"); })
    );
    drop.addEventListener("drop", (e) => {
      const f = e.dataTransfer.files && e.dataTransfer.files[0];
      if (f && f.type.indexOf("image/") === 0) handleUpload(f);
    });
    file.addEventListener("change", () => {
      if (file.files && file.files[0]) handleUpload(file.files[0]);
    });

    $("#askForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const text = $("#query").value.trim();
      if (!text) return;
      answer(text);
    });

    $("#demoBtn").addEventListener("click", runDemo);

    const mic = $("#micBtn");
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    mic.addEventListener("click", () => {
      if (!SR) {
        $("#query").value = {
          en: "How do I get from Civil Court to Hinjawadi Phase 1?",
          hi: "सिविल कोर्ट से हिंजवडी फेज १ कैसे जाऊँ?",
          mr: "सिविल कोर्ट ते हिंजवडी फेज १ कसे जाऊ?"
        }[lang];
        return;
      }
      const rec = new SR();
      rec.lang = VOICE_LANG[lang];
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      mic.classList.add("rec");
      $("#query").placeholder = t("listening");
      rec.onresult = (ev) => {
        const said = ev.results[0][0].transcript;
        $("#query").value = said;
        answer(said);
      };
      rec.onend = () => {
        mic.classList.remove("rec");
        $("#query").placeholder = t("queryPlaceholder");
      };
      rec.onerror = () => {
        mic.classList.remove("rec");
        $("#query").placeholder = t("notSupported");
      };
      try { rec.start(); } catch (err) { mic.classList.remove("rec"); }
    });
  }

  function handleUpload(f) {
    const url = URL.createObjectURL(f);
    showBoard("exit", url);
    document.dispatchEvent(new CustomEvent("metromitra:upload", { detail: { file: f, lang: lang } }));
  }

  /* ------------------------------------------------------------------ */
  /* ask anything — free-form Gemini answers in any language             */
  /* ------------------------------------------------------------------ */
  const CHAT_VOICE = {
    auto: "", en: "en-IN", hi: "hi-IN", mr: "mr-IN", bn: "bn-IN", ta: "ta-IN", te: "te-IN",
    gu: "gu-IN", kn: "kn-IN", ml: "ml-IN", pa: "pa-IN", ur: "ur-IN", ne: "ne-NP", kok: "kok-IN"
  };

  const CHAT_SUGGESTIONS = {
    en: [
      "Is Civil Court step-free for wheelchairs?",
      "How much is Swargate to Ramwadi?",
      "Which line reaches the airport?"
    ],
    hi: [
      "क्या सिविल कोर्ट पर लिफ़्ट है?",
      "स्वारगेट से रामवाडी का किराया कितना है?",
      "हवाई अड्डे तक कौन सी लाइन जाती है?"
    ],
    mr: [
      "सिविल कोर्टला लिफ्ट आहे का?",
      "स्वारगेट ते रामवाडी भाडे किती?",
      "विमानतळापर्यंत कोणती लाइन जाते?"
    ]
  };

  let chatBusy = false;
  const chatHistory = [];

  function chatScroll() {
    const log = $("#chatLog");
    if (log) log.scrollTop = log.scrollHeight;
  }

  function addBubble(who, text) {
    const log = $("#chatLog");
    if (!log) return null;
    const wrap = document.createElement("div");
    wrap.className = "bubble " + who;

    const avatar = document.createElement("div");
    avatar.className = "avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = who === "user" ? "U" : "✦";

    const body = document.createElement("div");
    body.className = "bubble-body";
    const textNode = document.createElement("div");
    textNode.className = "bubble-text";
    textNode.textContent = text;
    body.appendChild(textNode);

    wrap.appendChild(avatar);
    wrap.appendChild(body);
    log.appendChild(wrap);
    chatScroll();
    return body;
  }

  function typingBubble() {
    const body = addBubble("bot", "");
    if (!body) return null;
    const holder = body.querySelector(".bubble-text");
    holder.innerHTML = '<span class="typing"><i></i><i></i><i></i></span>';
    return body.parentElement;
  }

  function speakChat(text, code) {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    if (CHAT_VOICE[code]) utter.lang = CHAT_VOICE[code];
    utter.rate = 0.97;
    window.speechSynthesis.speak(utter);
  }

  function renderChatChips() {
    const box = $("#chatChips");
    if (!box) return;
    const chosen = ($("#askLang") && $("#askLang").value) || "auto";
    const key = CHAT_SUGGESTIONS[chosen] ? chosen : "en";
    box.innerHTML = "";
    CHAT_SUGGESTIONS[key].forEach((q) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.textContent = q;
      b.addEventListener("click", () => {
        const input = $("#askQuestion");
        if (!input) return;
        input.value = q;
        askAnything();
      });
      box.appendChild(b);
    });
  }

  async function checkEngine() {
    const label = $("#engineText");
    const pill = $("#enginePill");
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      const data = await res.json();
      if (label) label.textContent = data.gemini ? "Gemini live · " + data.model : "Offline preview";
      if (pill && !data.gemini) pill.classList.remove("pill-gemini");
    } catch (err) {
      if (label) label.textContent = "Static preview";
      if (pill) pill.classList.remove("pill-gemini");
    }
  }

  async function askAnything() {
    const input = $("#askQuestion");
    if (!input || chatBusy) return;
    const question = (input.value || "").trim();
    if (!question) return;

    const typedLang = ($("#askLangOther") && $("#askLangOther").value.trim()) || "";
    const language = typedLang || ($("#askLang") && $("#askLang").value) || "auto";

    addBubble("user", question);
    input.value = "";
    input.style.height = "";
    chatBusy = true;
    const sendBtn = $("#askSend");
    if (sendBtn) sendBtn.disabled = true;
    const pending = typingBubble();

    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: question,
          language: language,
          history: chatHistory.slice(-8),
          accessible: document.body.classList.contains("a11y"),
          location: window.MMLoc ? window.MMLoc.get() : null,
          context: state.currentStation ? "Commuter is currently at " + sname(state.currentStation) + " (station id " + state.currentStation + ")." : null
        })
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      if (pending) pending.remove();

      const body = addBubble("bot", data.answer || "…");
      if (!body) return;
      const meta = document.createElement("div");
      meta.className = "meta";

      const live = String(data.engine || "").indexOf("gemini") === 0;
      const tag = document.createElement("span");
      tag.className = "engine-tag" + (live ? "" : " offline");
      tag.textContent = live ? "Gemini · " + data.model : "Offline answer";
      meta.appendChild(tag);

      if (data.language_name) {
        const l = document.createElement("span");
        l.textContent = data.language_name;
        meta.appendChild(l);
      }
      if (data.route) {
        const r = document.createElement("span");
        r.textContent = data.route.stations + " stations · " + data.route.minutes + " min · ₹" + data.route.fare;
        meta.appendChild(r);
      }

      const speakBtn = document.createElement("button");
      speakBtn.type = "button";
      speakBtn.textContent = "🔊 Speak";
      speakBtn.addEventListener("click", () =>
        speakChat(data.answer || "", typedLang ? "auto" : ($("#askLang") && $("#askLang").value) || "auto")
      );
      meta.appendChild(speakBtn);
      body.appendChild(meta);
      chatHistory.push({ role: "user", text: question }, { role: "assistant", text: data.answer || "" });
      document.dispatchEvent(new CustomEvent("metromitra:answer", { detail: { body: body, data: data } }));

      if (data.notice) {
        const note = document.createElement("p");
        note.className = "bubble-note";
        note.textContent = data.notice;
        body.appendChild(note);
      }
      chatScroll();
    } catch (err) {
      if (pending) pending.remove();
      const body = addBubble(
        "bot",
        "I couldn’t reach the MetroMitra backend just now. The journey planner above still works; the free-form answers need the FastAPI server (or the deployed Cloud Run URL)."
      );
      if (body) {
        const note = document.createElement("p");
        note.className = "bubble-note";
        note.textContent = "Backend not reachable from this page.";
        body.appendChild(note);
      }
    } finally {
      chatBusy = false;
      if (sendBtn) sendBtn.disabled = false;
      chatScroll();
    }
  }

  function bindChat() {
    const form = $("#chatForm");
    const input = $("#askQuestion");
    if (!form || !input) return;

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      askAnything();
    });

    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        askAnything();
      }
    });

    input.addEventListener("input", () => {
      input.style.height = "auto";
      input.style.height = Math.min(140, input.scrollHeight) + "px";
    });

    const langSelect = $("#askLang");
    if (langSelect) langSelect.addEventListener("change", renderChatChips);

    const mic = $("#chatMic");
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (mic) {
      mic.addEventListener("click", () => {
        if (!SR) {
          input.focus();
          return;
        }
        const code = ($("#askLang") && $("#askLang").value) || "auto";
        const rec = new SR();
        rec.lang = CHAT_VOICE[code] || VOICE_LANG[lang] || "en-IN";
        rec.interimResults = false;
        rec.maxAlternatives = 1;
        mic.classList.add("rec");
        rec.onresult = (ev) => {
          input.value = ev.results[0][0].transcript;
          askAnything();
        };
        rec.onend = () => mic.classList.remove("rec");
        rec.onerror = () => mic.classList.remove("rec");
        try { rec.start(); } catch (err) { mic.classList.remove("rec"); }
      });
    }

    addBubble("bot", "Namaskar! Ask me anything about Pune Metro — routes, fares, exits, last-mile options — in any language you like.");
    renderChatChips();
    checkEngine();
  }

  /* ------------------------------------------------------------------ */
  /* boot                                                                */
  /* ------------------------------------------------------------------ */
  bind();
  renderChips();
  renderMap();
  bindChat();

  window.MetroMitra = { plan: planJourney, match: matchStations, data: D, showRoute: (a, b) => { const p = planJourney(a, b); if (p) renderPlan(p); return p; }, setOrigin: (id) => { state.currentStation = id; }, setLang: (l) => { lang = l; applyLang(); renderMap(); } };
})();
