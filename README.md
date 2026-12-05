# MetroMitra AI

### One AI companion for every metro journey — from reading the station sign to reaching your final destination.

![MetroMitra AI home screen with live location, weather, trip planner and fare comparison](writeup/screenshots/04-home-live.png)

A multilingual, multimodal, **location-aware** companion for Pune Metro. Show it a photo of a station
sign, ask by voice or text in any language, or just tap **Use my location** — and get an
interchange-aware journey plan across the **Purple, Pink and Aqua** lines, with the nearest station,
the right exit, last-mile walking/bus/auto options, live weather and fares, **read aloud**.

**▶ Try it live: [metromitra-ai-637781756105.asia-south1.run.app](https://metromitra-ai-637781756105.asia-south1.run.app)**
— one container on Google Cloud Run, `asia-south1` (Mumbai), real Gemini behind the API.
It scales to zero when idle, so the first request of a new session can take a few seconds.

**▶ Demo video (2 min 30 s): [writeup/demo/metromitra-ai-demo.mp4](writeup/demo/metromitra-ai-demo.mp4)**

> ⚠️ Prototype: the transit data is a curated demo snapshot, not a live GTFS feed. Not for real travel.

---

## What it does

| Tab | What you get |
|---|---|
| 🏠 **Home** | A bento dashboard: hero ask box, live clock + next-train ticker, **Around you** (nearest stations from your GPS), live weather, trip planner, PMPML bus finder, auto-vs-cab-vs-metro fare bars, safety numbers, nearby-places shortcuts, recent trips |
| 🤖 **Ask AI** | Free-form chat answered by a Gemini **tool-calling agent** — in English, हिंदी, मराठी, বাংলা, தமிழ், తెలుగు, ગુજરાતી, ಕನ್ನಡ, മലയാളം, ਪੰਜਾਬੀ, اردو, नेपाली, कोंकणी, or any language you type. Every answer shows which tools ran, and can be spoken aloud |
| 🧭 **Journey** | Interchange-aware route with stations, minutes, ₹ fare, changes, step-by-step guidance, last-mile cards and an official-app booking link |
| 📷 **Scan** | Photograph an exit board, platform sign or route map — Gemini reads it, translates it and returns exits, line colours, detected text and a confidence score |
| 🗺️ **Map** | Schematic network map with simulated moving trains; tap a station for next trains, lifts, exits and nearby places. When location is on, **📍 You** is pinned at your nearest station |

<p align="center">
  <img src="writeup/screenshots/05-ask-any-language.png" width="49%" alt="Ask AI tab: Gemini agent chat with any-language picker" />
  <img src="writeup/screenshots/07-journey-plan.png" width="49%" alt="Journey tab: route, steps, last mile and booking" />
</p>
<p align="center">
  <img src="writeup/screenshots/06-map-live.png" width="70%" alt="Map tab with the You-are-here marker on the nearest station" />
</p>

*Screenshots captured from the running app on 5 December 2026, with the browser's location set near
Shivajinagar.*

---

## Current location, end to end

This is a first-class feature, not a hidden permission prompt. It exists because the four questions a
first-time commuter actually has — *which exit, which line, how much, how do I finish the trip* — all
start with "where am I right now?".

**1. Only on tap.** Nothing asks for location on page load. The commuter taps **📍 Use my location**
(in the hero bar or the *Around you* card); the button toggles to **on** and a second tap forgets it.

**2. Coarse, tab-scoped, user-visible.** The browser fix is rounded to 3 decimals (≈100 m) **in the
client**, kept in `sessionStorage` for that tab only, and shown back as
*"📍 Near Shivajinagar · 630 m · 8 min walk"*. It goes only to MetroMitra's backend; the one third
party that sees the coordinates is Open-Meteo, and only to fill the weather card.

**3. Server-side matching (`GET /api/nearest`).** `backend/app.py` haversines the fix against all 38
station coordinates in `data/pune_metro.json` and returns the closest 3 with:

* `distance_m`, `direction` (compass bearing from you to the station),
* `walk_min` at 75 m/min and an `auto_rs` estimate — both **suppressed beyond the walkable catchment**
  (2.5 km / 8 km) so a fix in Mumbai doesn't claim a "1363 min walk",
* the station's `lines` and its **exits** with what each exit leads to,
* `in_pune`, so the UI can say *"Outside Pune · nearest …"* instead of pretending,
* `_clean_loc()` re-validates and re-coarsens the coordinates server-side before any use.

**4. The app reacts everywhere.** One fix updates: the status pill, the **Around you** card (top 3
stations, tap to open the station sheet), the **📍 You** pin on the map, the trip planner's *From*
station (only when it is actually walkable), the bus finder's origin, and the weather card (Open-Meteo
queried at your coordinates). The station sheet adds a *"You're 630 m away — walk ~8 min east"* line.

**5. The agent knows where "here" is.** The chat request carries `location`; `/api/ask` puts the
nearest station into the prompt and registers the fix in a request-scoped context, so `where_am_i`
returns distances/exits and phrases like **"from here"**, **"nearest station"**, **"my location"**,
**"इथून"**, **"माझ्या जवळ"** resolve to the right station inside `plan_route`.

**6. Honest degradation.** Denied permission, an unavailable API, or a fix outside Pune all produce a
plain-language message and leave the manual station pickers usable — the demo never dead-ends.

---

## How it works

The core design decision: **separate understanding from routing.**

Gemini reads messy photos and interprets free-form questions, but it never invents a station
sequence. Every route comes from Dijkstra over a `(station, line)` graph, so a plan can always be
traced back to real stations and lines.

```
 photo of a sign ──► Gemini vision ──► station + exit facts ──┐
 voice / text    ──► Gemini agent  ──► tool calls ────────────┼──► deterministic router ──► plan ──► TTS
 GPS fix         ──► /api/nearest  ──► nearest stations ──────┘        (Dijkstra)
```

```mermaid
flowchart LR
  A[Station photo] --> V[Gemini vision]
  B[Voice / text question] --> G[Gemini agent<br/>13 tools]
  L[Browser GPS fix] --> N[/api/nearest/]
  N --> G
  V --> R[Deterministic route engine<br/>Dijkstra over station-line graph]
  G --> R
  R --> P[Journey plan + exits + last mile]
  P --> T[Multilingual answer + speech]
```

* Adjacent stations on a line are **2-minute** edges; a shared station is a **4-minute transfer**
  (Shivajinagar, Civil Court), so the cost of changing lines is part of the search.
* Fare comes from the Pune Metro slabs (₹10/15/20/25/30); last-mile options are curated per station.
* The agent composes 13 server-side tools: `where_am_i`, `plan_route`, `next_trains`, `station_info`,
  `accessible_route`, `find_place`, `bus_routes`, `auto_fare`, `weather`, `web_search`, `metro_info`,
  `emergency`, `book_ticket`. Routing stays deterministic; the model only decides *which* to call.
* Gemini runs through a **model chain** (`gemini-flash-latest` → `gemini-3.5-flash` →
  `gemini-3.5-flash-lite` → `gemini-flash-lite-latest`) with a 1-hour answer cache, so one model's
  free-tier quota running out does not take the demo down. Without any key the app still runs and
  falls back to canned/deterministic answers.

---

## At a glance

| | |
|---|---|
| **Metro lines modelled** | 3 — Purple (14), Pink (16), Aqua (11) |
| **Stations** | 38, with coordinates, exits, facilities and nearby places |
| **Interchanges** | Shivajinagar, Civil Court |
| **Languages** | 13 in the picker + auto-detect + any typed language |
| **Location** | Browser Geolocation → haversine matching → nearest 3 + exits + map pin |
| **AI** | Gemini Flash (vision + tool-calling agent), API key from Secret Manager |
| **Front end** | Vanilla HTML/CSS/JS — zero build step |
| **Backend** | Python 3.9 · FastAPI · Uvicorn |
| **Deploy** | Docker → Google Cloud Run, `asia-south1` |

---

## API

| Endpoint | Purpose |
|---|---|
| `GET /api/health` | Service status, Gemini model chain, data counts |
| `GET /api/stations` · `GET /api/lines` | Network snapshot |
| `GET /api/station/{id}` · `GET /api/next/{id}` | One station's facts; next trains per line/direction |
| `GET /api/nearest?lat=&lng=&n=3` | Nearest stations with distance, direction, walk minutes, auto fare, exits, `in_pune` |
| `GET /api/weather?lat=&lng=` | Live Open-Meteo conditions for the commuter's coordinates |
| `GET /api/bus?origin=&destination=` | PMPML demo routes, bus hubs next to metro, live-tracking link |
| `GET /api/essentials` · `GET /api/ticketing` | Travel essentials; ticketing/app info |
| `POST /api/plan` | `{query, language, origin?}` → legs, minutes, fare, interchanges, last mile |
| `POST /api/ask` | `{question, language, history, accessible, location, context}` → answer, tool trace, actions |
| `POST /api/vision` | multipart image → structured reading of a station sign via Gemini |

```bash
export GEMINI_API_KEY="..."   # never commit this
```

---

## Run it locally

```bash
cd metromitra-ai/backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
export GEMINI_API_KEY="..."
uvicorn app:app --reload --port 8080
# http://127.0.0.1:8080          → the whole app (API + UI)
# http://127.0.0.1:8080/api/health
```

Geolocation needs a secure context: it works on `localhost`/`127.0.0.1` or over HTTPS, and the browser
asks for permission the first time you tap **Use my location**.

The front end is plain files — you can also serve it on its own with `python3 -m http.server 8000`,
but then the API-backed features (chat, nearest stations, live weather) are unavailable.

---

## Deploy

One container on **Google Cloud Run** (project `gdp-event-cv5se4`, region `asia-south1`). Build with
Cloud Build so the image is `linux/amd64` even from an Apple-silicon Mac:

```bash
IMG=asia-south1-docker.pkg.dev/gdp-event-cv5se4/metromitra/metromitra-ai:v6

gcloud builds submit --tag "$IMG" --timeout 20m .

gcloud run deploy metromitra-ai \
  --image "$IMG" --region asia-south1 --allow-unauthenticated --port 8080 \
  --memory 512Mi --cpu 1 --min-instances 0 --max-instances 2 \
  --set-env-vars GEMINI_MODEL=gemini-flash-latest \
  --set-secrets GEMINI_API_KEY=gemini-api-key:latest
```

The Gemini key lives in **Secret Manager** as `gemini-api-key` and is injected as an environment
secret; it never reaches the browser or the repo. Without it the app still runs, with canned vision
readings and deterministic answers.

---

## Project structure

```
metromitra-ai/
├── Dockerfile                  # Cloud Run image (API + static UI)
├── index.html                  # tabbed app shell, no build step
├── assets/
│   ├── app.js                  # graph, Dijkstra router, i18n, speech, chat, vision UI
│   ├── location.js             # geolocation → /api/nearest → card, map pin, prefills
│   ├── ui.js                   # tabs, clock/ticker, weather, trip planner, bus, fares, recent trips
│   ├── suvidha.js              # essentials, ticketing, station sheet, share location
│   ├── data.js                 # transit data (same shape as the backend JSON)
│   ├── styles.css / ui.css     # dark, mobile-first visual system
│   └── boards/                 # sample "station photos" (SVG exit board + platform sign)
├── data/pune_metro.json        # transit data: coords, exits, facilities, timings, buses
├── backend/
│   ├── app.py                  # FastAPI: agent, routing, nearest, vision, weather, bus
│   ├── requirements.txt
│   └── Dockerfile
└── writeup/
    ├── kaggle_submission.md    # full Kaggle writeup
    ├── kaggle_writeup.md       # short writeup
    ├── video_script.md
    ├── demo/                   # demo video (MP4)
    └── screenshots/
```

---

## Honest limitations

* Transit data is a **hand-built demo snapshot**, not a live GTFS/GTFS-RT feed — frequencies,
  disruptions and delays are unknown.
* Location is matched to the **nearest station**, not to walking directions inside a station; exits
  are curated data, and the walk estimate is a straight-line distance at 75 m/min.
* Scan works on uploaded photos through Gemini; the two sample boards return a canned reading when no
  key is configured, so the demo never breaks mid-presentation.
* Gemini free-tier quotas are small and per model; the model chain absorbs that, but a long session
  with many questions can exhaust every model for the day.
* Voice input needs browser SpeechRecognition (Chrome/Edge); Devanagari output needs a `hi-IN` /
  `mr-IN` voice installed, otherwise the browser falls back to its default voice.
* One language per answer — code-mixed questions (Marathi + English in one sentence) are answered in
  the dominant language.

## What's next

Live GTFS-RT arrivals and disruptions · turn-by-turn walking directions from the exit · step-free
route flags per station · offline caching of the network map · code-mixed speech · more cities.
