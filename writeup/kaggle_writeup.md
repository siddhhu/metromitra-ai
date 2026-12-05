# MetroMitra AI — Your Intelligent Multilingual Metro Companion

**One AI companion for every metro journey — from understanding station signs to reaching your final destination.**

## Inspiration

Metro commuters often struggle with unfamiliar station exits, confusing interchanges, language barriers and last-mile connectivity. These challenges particularly affect first-time commuters, tourists, elderly passengers and people with visual impairments. We aim to make Pune's metro journeys simpler, smarter and more accessible.

## What it does

MetroMitra AI is a multimodal commuter companion powered by Gemini. A commuter can:

1. **Upload a photograph** of a station exit board, platform sign or route map.
2. **Ask a question by voice or text** in English, Hindi or Marathi.
3. **Get a step-by-step journey plan** across the Purple, Pink and Aqua lines, including where to change lines.
4. **Get last-mile recommendations** — walking, PMPML bus or auto-rickshaw, with time and fare.
5. **Hear the guidance read aloud** in the selected language.

The wow moment: a station photograph plus a simple voice query becomes a personalised, spoken journey plan — “Which exit do I take, which line do I board, where do I change, and how do I reach my final destination?”

## How we built it

| Layer | Choice |
|---|---|
| Multimodal understanding | Gemini (vision) reads signs, exits, platforms and line colours from a photo |
| Conversation | Gemini reasoning over the transcript + extracted sign data |
| Routing | Deterministic graph engine over a verified Pune Metro network (not an LLM guess) |
| Interface | Lightweight single-page web app, three languages, browser speech in/out |
| Backend | Python / FastAPI with `/api/plan` and `/api/vision` |
| Deployment | Containerised with Docker, deployed on Google Cloud Run (public demo URL) |

**Why a deterministic router?** LLMs are excellent at reading a sign and at conversation, but they
hallucinate station sequences. We let Gemini interpret the image and the intent, then hand the
station pair to a Dijkstra search over the transit graph. The model never invents a route; it
explains one.

**Routing details.** Every adjacent pair on a line is a 2-minute edge; a station shared by two lines
(Shivajinagar, Civil Court) is a 4-minute transfer edge. Dijkstra runs over `(station, line)` states,
so the plan is interchange-aware. Fares follow Pune Metro slabs (₹10 / ₹15 / ₹20 / ₹25 / ₹30 based on
station count). Last-mile options are curated per station.

**Accessibility.** Large step-by-step text, colour-coded line tags, spoken guidance in the
commuter's language, and voice input so the phone can stay in a pocket.

## Challenges we ran into

* **Incomplete transit information.** Station lists, exits and feeder routes are scattered across
  operator PDFs and notices. We built a structured snapshot for the demo and left a clean seam for a
  live GTFS/GTFS-RT feed.
* **Route accuracy.** We separated *understanding* (Gemini) from *routing* (graph search) so the
  answer is verifiable. Gemini output is validated and only used to identify the station pair.
* **A responsive multimodal experience in a two-hour hackathon, on a moving train.** We kept the
  prototype dependency-free on the front end and made the backend fall back to canned vision output
  when there is no network or API key — the demo never dies mid-presentation.
* **Multilingual voice.** Browser speech synthesis does not always ship a Marathi voice; we degrade
  gracefully and keep the written guidance authoritative.

## Accomplishments we're proud of

* Combining **visual intelligence, multilingual voice interaction, interchange guidance and
  last-mile planning** into one unified commuter experience.
* A routing engine that is **explainable**: every step can be traced to a station and a line.
* A demo that runs **offline, with zero install**, in three languages.

## What we learned

* Gemini's multimodal capabilities turn messy real-world visual information — a photographed exit
  board — into structured, actionable data.
* Reliability in a transit product comes from combining a language model with a deterministic source
  of truth, not from prompting alone.
* Accessibility is a product decision, not a feature: language, voice and large text have to be in
  the first screen.

## What's next

* Integrate **live transit information** (train frequency, disruptions, GTFS-RT).
* Improve **accessibility** — screen-reader-first flows, haptics, step-free route flags.
* Expand **station coverage** and test with everyday commuters across Pune.
* Add **code-mixed speech** (e.g. Marathi + English in one sentence).
* Extend to other Indian cities with the same graph + Gemini pattern.

## Built with

`gemini` · `python` · `fastapi` · `javascript` · `html` · `css` · `docker` · `google-cloud-run`

## Links

* Source repository: https://github.com/siddhhu/metromitra-ai
* Video demo (2 min 30 s): https://drive.google.com/file/d/1yah1l9tB8wB2NcamqU0F3cbYA4yNSMit/view
* Video (MP4 in repo): https://github.com/siddhhu/metromitra-ai/blob/main/writeup/demo/metromitra-ai-demo.mp4
* Live prototype: https://metromitra-ai-637781756105.asia-south1.run.app (Cloud Run, Mumbai — scales to zero, so the first load after idle can take a few seconds)
* Screenshots: see `writeup/screenshots/` in the submission bundle

## Honest prototype notes

The submitted prototype uses a **curated demo transit snapshot** (not a live feed) and **canned
vision output for the two sample boards** on the static page; the FastAPI `/api/vision` endpoint
performs real Gemini image understanding when an API key is configured. Voice input and output
depend on browser and OS support.
