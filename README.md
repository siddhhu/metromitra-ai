# MetroMitra AI

### One AI companion for every metro journey — from reading the station sign to reaching your final destination.

A multilingual, multimodal **Pune Metro companion**. Show it a photo of a station sign, ask a question
by **voice or text** in **English / हिंदी / मराठी**, and get an interchange-aware journey plan across the
**Purple, Pink and Aqua** lines — with last-mile walking, bus and auto options — **read aloud**.

## ▶ Demo video — 2 min 30 s

[![Click to watch the MetroMitra AI demo](writeup/screenshots/01-journey-plan.png)](writeup/demo/metromitra-ai-demo.mp4)

**Click the still above to play the full walkthrough** — an exit board photo, Gemini reading it, the
spoken route plan, and the same journey in Marathi.

* [**Demo video (MP4, 37 MB, in this repo)**](writeup/demo/metromitra-ai-demo.mp4)
* [Google Drive copy](https://drive.google.com/file/d/1yah1l9tB8wB2NcamqU0F3cbYA4yNSMit/view)

**▶ Try it live: [metromitra-ai-637781756105.asia-south1.run.app](https://metromitra-ai-637781756105.asia-south1.run.app)**
— Google Cloud Run, `asia-south1` (Mumbai). It scales to zero when idle, so the very first request of a
new session can take a few seconds to start the container.

> ⚠️ Prototype: the transit data is a curated demo snapshot, not a live GTFS feed. Not for real travel.

---

## The problem

A first-time metro commuter in Pune faces four questions at once, and no single app answers all of them:

1. **Which exit** do I take out of this station?
2. **Which line** do I board, and **where do I change**?
3. **How much** will it cost and **how long** will it take?
4. **How do I get from the metro station to my actual destination?**

Add a language barrier — most signage and apps assume English — and the journey becomes stressful for
tourists, elderly passengers, and anyone unfamiliar with the network. MetroMitra AI collapses all four
questions into one spoken answer, in the commuter's own language.

---

## What it does

| # | Feature | What you see in the demo |
|---|---|---|
| 1 | **Vision — read a station sign** | Upload or pick a "station photo"; Gemini reads exits, platforms and line colours, with a confidence score |
| 2 | **Voice or text input** | Tap the mic and speak, or type: *"I'm at Civil Court — how do I reach Hinjawadi Phase 1?"* |
| 3 | **Multilingual UI** | EN / हिंदी / मराठी switch re-renders the **entire** plan, station names and guidance |
| 4 | **Interchange-aware routing** | Dijkstra over a `(station, line)` graph — never a guessed station sequence |
| 5 | **Full journey summary** | Stations, minutes, ₹ fare, number of changes, per-leg breakdown |
| 6 | **Step-by-step guidance** | Board here → ride N stations → change here → alight there → walk to your destination |
| 7 | **Last-mile options** | Walking, PMPML bus and auto-rickshaw cards with time and fare |
| 8 | **Spoken guidance** | Browser TTS reads the whole plan in `en-IN` / `hi-IN` / `mr-IN` |
| 9 | **Schematic network map** | All three lines drawn with the planned route highlighted |
| 10 | **Guided demo button** | One click runs the entire story end-to-end for a live presentation |

**The wow moment:** a photograph of an exit board plus one spoken sentence becomes a personalised,
spoken, turn-by-turn journey plan.

---

## At a glance

| | |
|---|---|
| **Metro lines modelled** | 3 — Purple (14 stations), Pink (16), Aqua (11) |
| **Stations in the network** | 38 |
| **Interchanges handled** | Shivajinagar, Civil Court |
| **Languages** | English, हिंदी (Hindi), मराठी (Marathi) |
| **Fare model** | Pune Metro slabs — ₹10 / ₹15 / ₹20 / ₹25 / ₹30 |
| **Vision model** | Gemini 2.5 Flash (multimodal) |
| **Front end** | Vanilla HTML/CSS/JS — zero build step, works offline |
| **Backend** | Python · FastAPI · Uvicorn |
| **Deploy** | Docker → Google Cloud Run (`asia-south1`, live demo above) |

---

## How it works

The important design decision: **separate understanding from routing.**

Gemini is excellent at reading a messy photographed sign and at interpreting a spoken question — but it
will happily invent a station sequence. So Gemini never decides the route.

```
 Photo of sign ──► Gemini vision ──► station + exit + line facts ──┐
                                                                   ├──► deterministic router ──► plan ──► TTS
 Voice / text  ──► Gemini intent ──► origin + destination ─────────┘        (Dijkstra)
```

```mermaid
flowchart LR
  A[Photo of station sign] --> C[Gemini vision]
  B[Voice / text question] --> D[Intent parsing]
  C --> E[Station + exit data]
  D --> E
  E --> F[Deterministic route engine<br/>Dijkstra over station-line graph]
  F --> G[Journey plan + last mile]
  G --> H[Multilingual TTS + step-by-step UI]
```

**Routing details**

* Adjacent stations on a line are **2-minute** edges.
* A station shared by two lines is a **4-minute transfer** edge (Shivajinagar, Civil Court).
* Dijkstra runs over `(station, line)` states, so the cost of *changing lines* is part of the search.
* Fare is derived from station count; last-mile options are curated per station.

Because every step is traceable to a station and a line, the plan is **explainable** — and it can never
hallucinate a route that does not exist.

---

## See it in action

### The 60-second demo path

1. Open the app — the empty state invites a photo or a question.
2. Click **Exit board** (a sample station photo).
   → *Gemini vision analysis* appears: exits A/B/C, lines served, confidence 0.96.
   → Exit C is flagged as nearest the PMPML stop and auto stand.
3. Type or say: **"I'm at Civil Court — how do I reach Hinjawadi Phase 1?"**
4. Press **Plan journey**.
   → Aqua Line · 8 stations · 16 min · ₹20 · 0 interchanges, with step-by-step guidance.
5. Scroll to **Last mile** — walk / bus / auto cards.
6. Switch to **मराठी** — the whole plan, stations and guidance change language.
7. Press **Speak guidance** — the plan is read aloud in Marathi.

### Or just click **▶ Play guided demo** — it performs steps 2–4 for you.

| Marathi plan | Map + last mile |
|---|---|
| ![Marathi journey plan](writeup/screenshots/03-marathi-plan.png) | ![Network map and last-mile options](writeup/screenshots/02-map-and-last-mile.png) |

---

## Run it locally

### Front end (zero install, works offline)

```bash
cd metromitra-ai
python3 -m http.server 8000
# open http://127.0.0.1:8000
```

Routing, multilingual copy and speech all run client-side. No build step, no dependencies.

### Backend (real Gemini vision + HTTP API)

```bash
cd metromitra-ai/backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app:app --reload --port 8000
# http://127.0.0.1:8000/           → prototype UI
# http://127.0.0.1:8000/api/health → service + data status
```

| Endpoint | Purpose |
|---|---|
| `GET /api/health` | Service status, data snapshot info |
| `GET /api/stations` | All stations in the network |
| `GET /api/lines` | Purple / Pink / Aqua with their station sequences |
| `POST /api/plan` | `{"query": "...", "language": "en"}` → legs, minutes, fare, interchanges, last mile |
| `POST /api/vision` | multipart image → structured reading of the sign via Gemini |

```bash
export GEMINI_API_KEY="..."   # never commit this
```

Without a key, `/api/vision` returns canned output for the sample boards so the demo never breaks
mid-presentation.

---

## Deploy

The live demo is one container on **Google Cloud Run** (project `gdp-event-cv5se4`, region
`asia-south1`). The root `Dockerfile` builds the API and the static UI into a single image.

```bash
# 1. build and push an amd64 image (Cloud Build, so the Mac's arm64 does not leak in)
gcloud builds submit \
  --tag asia-south1-docker.pkg.dev/gdp-event-cv5se4/metromitra/metromitra-ai:v2 .

# 2. deploy, scale-to-zero, public
gcloud run deploy metromitra-ai \
  --image asia-south1-docker.pkg.dev/gdp-event-cv5se4/metromitra/metromitra-ai:v2 \
  --region asia-south1 --allow-unauthenticated --port 8080 \
  --memory 512Mi --min-instances 0 --max-instances 2
```

Locally, the same image runs with plain Docker:

```bash
docker build -t metromitra-ai . && docker run -p 8080:8080 -e PORT=8080 metromitra-ai
# http://127.0.0.1:8080
```

Set `GEMINI_API_KEY` as a Cloud Run environment variable (or a Secret Manager secret) — never in source
control. Without a key the app still runs; `/api/vision` returns canned readings.

---

## Project structure

```
metromitra-ai/
├── Dockerfile              # Cloud Run image (API + static UI)
├── index.html              # prototype UI (no build step)
├── assets/
│   ├── styles.css
│   ├── app.js              # graph, Dijkstra router, i18n, speech, guided demo
│   ├── data.js             # transit data (shared shape with the backend JSON)
│   └── boards/             # sample "station photos" (SVG exit board + platform sign)
├── data/pune_metro.json    # transit data for the Python backend
├── backend/
│   ├── app.py              # FastAPI: /api/plan, /api/vision, /api/health
│   ├── requirements.txt
│   └── Dockerfile          # single-container build (API + static UI)
└── writeup/
    ├── kaggle_submission.md  # full Kaggle writeup
    ├── kaggle_writeup.md     # short writeup
    ├── video_script.md
    ├── attachments_checklist.md
    ├── demo/                 # demo video (MP4)
    └── screenshots/
```

---

## Honest limitations

Saying these out loud is part of the demo — they are design boundaries, not bugs.

* Transit data is a **hand-built demo snapshot**, not a live GTFS/GTFS-RT feed.
* Vision output on the static page is **canned for the two sample boards**; only `/api/vision` calls
  Gemini for arbitrary uploads.
* **Voice input** needs browser SpeechRecognition (Chrome/Edge); **Devanagari speech output** needs a
  `hi-IN` / `mr-IN` voice installed, otherwise the browser falls back to its default voice.
* One city, one language per session — **code-mixed speech** (Marathi + English in one sentence) is not
  handled yet.

## What's next

Live train frequency and disruptions · step-free / wheelchair-accessible route flags · more stations and
cities · code-mixed speech · screen-reader-first flows.
