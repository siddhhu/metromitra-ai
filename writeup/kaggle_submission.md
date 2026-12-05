# MetroMitra AI — Multilingual, Multimodal Pune Metro Companion

**Kaggle writeup — "More details about your solution"**

> One companion for the whole journey: show it a photo of a station sign, ask a question by voice in
> English, हिंदी or मराठी, and get an interchange-aware route with last-mile options — read aloud.

**Live app:** https://metromitra-ai-637781756105.asia-south1.run.app
**Code:** https://github.com/siddhhu/metromitra-ai
**Demo video (2 min 30 s):** https://drive.google.com/file/d/1yah1l9tB8wB2NcamqU0F3cbYA4yNSMit/view

**Demo video in the repo (MP4):** https://github.com/siddhhu/metromitra-ai/blob/main/writeup/demo/metromitra-ai-demo.mp4

---

## What I built

MetroMitra AI is a working prototype of a metro companion for Pune. A commuter starts with the thing
that is actually in front of them — a photographed exit board, platform sign or route map — and ends
with a spoken, step-by-step plan to their real destination.

It answers, in one flow, the four questions a first-time rider faces at once:

1. **Which exit** do I leave this station from?
2. **Which line** do I board, and **where** do I change?
3. **How long** will it take and **what does it cost**?
4. **How do I get** from the metro station to where I'm actually going?

Concretely, the prototype:

- **Reads a station photo.** An exit board is interpreted into structured data — sign type, station
  name, lines served, exit codes with what each exit leads to, and a confidence score. In the demo:
  *Civil Court, exits A/B/C, Purple + Pink + Aqua, exit C for the PMPML stop and auto stand, 0.96.*
- **Accepts voice or text in three languages.** "I'm at Civil Court — how do I reach Hinjawadi
  Phase 1?" is resolved to a station pair, in English, Hindi or Marathi.
- **Plans an interchange-aware route** across the Purple, Pink and Aqua lines — 38 stations, two
  interchanges (Shivajinagar, Civil Court) — and returns legs, station count, minutes, ₹ fare and the
  number of changes. The demo route: **Aqua Line, 8 stations, 16 minutes, ₹20, 0 interchanges.**
- **Gives last-mile options** per station: walking, PMPML feeder bus or shared auto, each with time
  and fare.
- **Speaks the plan** in the selected language, and re-renders the *entire* interface — plan, station
  names (Devanagari), exit notes, guidance — when the language changes.

A one-click **guided demo** runs the whole story end-to-end, so a judge can see the product in
twenty seconds without typing anything.

---

## How it works

```
photo ──► Gemini (vision) ──► structured sign data ─┐
                                                    ├──► station pair ──► Dijkstra over
question (voice/text) ──► intent + station match ──┘                     (station, line) graph
                                                                              │
                                    ┌─────────────────────────────────────────┘
                                    ▼
                     legs · minutes · fare · interchanges · last mile · exits
                                    ▼
                     trilingual UI + speech synthesis
```

**The central design decision: the model understands, the graph decides.**

Gemini is excellent at messy real-world input — a photographed sign, a casually worded question in
three languages — and unreliable at producing a correct station sequence. So the model is scoped to
interpretation: read the image, extract the sign's data, resolve origin and destination. The route
itself is computed by Dijkstra over a transit graph. Every adjacent station pair on a line is a
2-minute edge; a station shared by two lines is a 4-minute transfer edge; the search runs over
`(station, line)` states so line changes are explicit and costed. Fares follow Pune Metro slabs
(₹10/₹15/₹20/₹25/₹30 by station count).

This split is what makes the product trustworthy and explainable: each step in the plan traces back
to a station and a line, and no language model can hallucinate a platform that does not exist.

**Stack and build choices**

| Layer | Choice | Why |
|---|---|---|
| Vision + language | Gemini (vision, JSON-mode output) | Turns a photograph into structured, actionable data |
| Routing | Custom Dijkstra over `(station, line)` states | Deterministic, explainable, testable |
| Front end | Vanilla HTML/CSS/JS, no build step | Instantly loadable; works offline; nothing to break on stage |
| Backend | Python + FastAPI (`/api/plan`, `/api/vision`, `/api/health`) | Small, typed, easy to containerise |
| Speech | Browser SpeechRecognition + SpeechSynthesis (en-IN / hi-IN / mr-IN) | Zero-install voice in and out |
| Deployment | Docker on Google Cloud Run (public demo) | One container, one URL for judges |

**Data.** Station lists, exits and last-mile options are a curated snapshot of the real Pune Metro
corridors, held in a single JSON file and shared by the front end and the API. That was a deliberate
hackathon trade-off: the demo needed to be correct and stable, not dependent on a live feed that may
be unavailable during judging. The data layer is isolated so a GTFS/GTFS-RT source can replace it
without touching the planner.

**Challenges worth naming.** (1) Scattered transit information — exits and feeder routes live in
operator PDFs and station notices, so the snapshot had to be assembled by hand. (2) Route correctness
— solved by the understanding/routing split above. (3) Keeping a demo alive — the API falls back to
canned vision output when no key or network is available, so the presentation never dies mid-sentence.
(4) Marathi speech — browsers do not always ship a Marathi voice, so the written guidance stays
authoritative and the voice degrades gracefully.

---

## Why it matters — and the impact it creates

Pune Metro is expanding quickly across three lines, but the information layer has not kept up. A
commuter arriving at Civil Court for the first time has to answer four questions at once, in a
language that signage and most apps assume they read. The people hit hardest are exactly the ones
with the least margin for error: **first-time riders and tourists, elderly passengers, low-vision
users, and anyone more comfortable in Marathi or Hindi than English.**

**Impact for the individual commuter.** One question — spoken, in their language — replaces four
separate lookups (exit board, line map, fare table, last-mile). The plan is spoken, so the phone can
stay in a pocket and hands stay free for luggage. The exit information is the detail that decides
whether a journey ends in two minutes or twenty: *"exit C for the PMPML stop and auto stand"* is the
difference between catching a feeder bus and walking the wrong way for a kilometre.

**Impact through accessibility.** Language, voice and large step-by-step text are on the first
screen, not buried in settings. Spoken guidance plus voice input makes the app usable without reading
— a meaningful gain for low-vision and elderly riders, and for anyone navigating an unfamiliar
station while carrying bags.

**Impact through trust.** Transit is a domain where a confident wrong answer costs a real person an
hour. By keeping the route deterministic, the prototype shows a pattern that scales: language models
where input is messy, a verifiable engine where correctness matters. That is the reusable
contribution for anyone building public-infrastructure AI.

**Scale potential.** The architecture is not Pune-specific: the graph is data, the sign-reading is
Gemini, and the interface is trilingual by construction. The same pattern — *understand with a model,
decide with a graph, speak in the user's language* — extends to other Indian metro and bus networks,
and to any public service where a photo, a question and a correct answer have to meet.

**What is measured vs. expected.** The prototype demonstrates the capability end-to-end on a curated
38-station snapshot with a verified route (8 stations, 16 min, ₹20). Impact figures above describe
the problem the design targets and who benefits; they are not yet measured outcomes from a rider
pilot — that is the next step.

---

## Limitations (stated honestly)

- The transit data is a **curated demo snapshot**, not a live GTFS-RT feed. Frequencies and
  disruptions are not modelled.
- The two sample station photos on the page use **canned vision output**; the FastAPI `/api/vision`
  endpoint performs real Gemini image understanding when `GEMINI_API_KEY` is configured.
- Voice input and output depend on the browser and installed OS voices; Marathi synthesis is not
  available everywhere, and written guidance is authoritative when it is missing.
- The public demo runs on **Cloud Run with scale-to-zero**, so the first request after inactivity waits
  a few seconds while the container starts.

## What's next

Live GTFS/GTFS-RT integration (frequency, disruptions) · step-free and wheelchair-accessible route
flags · screen-reader-first flows · code-mixed speech (Marathi + English in one sentence) · expansion
to other Indian cities on the same graph + Gemini pattern.

## Built with

`gemini` · `python` · `fastapi` · `javascript` · `html` · `css` · `docker` · `google-cloud-run`
