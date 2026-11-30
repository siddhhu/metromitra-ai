# MetroMitra AI — prototype

**One AI companion for every metro journey — from understanding station signs to reaching your final destination.**

A self-contained hackathon prototype for a multilingual Pune Metro companion. Upload a photo of a
station sign, ask a question by voice or text in **English / हिंदी / मराठी**, and get an
interchange-aware journey plan (Purple, Pink, Aqua) with last-mile walking, bus and auto options —
read aloud.

> All transit data here is **demo data** for a prototype. It is roughly modelled on the real Pune
> Metro corridors but must not be used for real travel.

---

## What is in this folder

```
metromitra-ai/
├── index.html              # the prototype UI (no build step)
├── assets/
│   ├── styles.css
│   ├── app.js              # graph, Dijkstra router, i18n, speech, demo
│   ├── data.js             # transit data (shared shape with the backend JSON)
│   └── boards/             # sample "station photos" (SVG exit board + platform sign)
├── data/pune_metro.json    # same transit data for the Python backend
├── backend/
│   ├── app.py              # FastAPI: /api/plan, /api/vision (Gemini), /api/health
│   ├── requirements.txt
│   └── Dockerfile          # Cloud Run style container
└── writeup/
    ├── kaggle_writeup.md   # ready-to-paste Kaggle project writeup
    ├── video_script.md     # 2–3 min shot list for the demo video
    ├── attachments_checklist.md
    └── screenshots/        # captured UI screenshots for the Kaggle page
```

## Run the demo (zero install)

```bash
cd metromitra-ai
python3 -m http.server 8000
# open http://127.0.0.1:8000
```

The UI is fully client-side: routing, multilingual copy and speech all work offline.

**Demo flow for recording**

1. Click **Play guided demo** (top right) — it loads the exit-board photo, asks a question and speaks the plan.
2. Or manually: click the **Exit board** sample → watch the *Gemini vision analysis* → ask
   *“I’m at Civil Court — how do I reach Hinjawadi Phase 1?”* → **Plan journey** → **Speak guidance**.
3. Switch **EN / हिंदी / मराठी** to show the whole experience changing language.
4. Mic button uses the browser SpeechRecognition API (Chrome/Edge); Devanagari speech output needs a
   hi-IN / mr-IN voice installed on the machine, otherwise the browser falls back to its default voice.

## Run the backend (optional, matches the writeup)

```bash
cd metromitra-ai/backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app:app --reload --port 8000
# http://127.0.0.1:8000/           -> prototype UI
# http://127.0.0.1:8000/api/health -> service + data status
```

`POST /api/plan` with `{"query": "Civil Court to Hinjawadi Phase 1", "language": "en"}` returns legs,
minutes, fare, interchanges and last-mile options.

`POST /api/vision` (multipart `image`) calls **Gemini 2.5 Flash** when `GEMINI_API_KEY` is set and
returns a structured reading of the sign; without a key it returns a canned analysis so the demo
never breaks.

```bash
export GEMINI_API_KEY="..."   # never commit this
```

## How the routing works

* Each metro line is a sequence of stations; adjacent stations are edges of **2 minutes**.
* A station served by two lines is a transfer edge of **4 minutes** (Shivajinagar, Civil Court).
* Dijkstra runs over `(station, line)` states, so the cheapest path includes the cost of changing lines.
* Fare follows the Pune Metro slab: ₹10 (1–2 stations), ₹15, ₹20, ₹25, ₹30 for 14+.
* Last-mile options are curated per station (walk / PMPML bus / auto) with time and fare.

## Deploy (as described in the writeup)

```bash
gcloud run deploy metromitra-ai \
  --source metromitra-ai \
  --region asia-south1 \
  --allow-unauthenticated \
  --set-env-vars GEMINI_MODEL=gemini-2.5-flash
```

Set `GEMINI_API_KEY` as a secret in Cloud Run rather than an env var in source control.

## Prototype limitations (say this honestly in the writeup)

* Transit data is a hand-built demo snapshot, not a live GTFS feed.
* The vision reading is canned for the two sample boards; only the FastAPI `/api/vision` endpoint
  calls Gemini for arbitrary uploads.
* Voice input depends on browser support; speech output depends on installed system voices.
* Single-city, single-language-per-session (no code-mixing detection yet).
