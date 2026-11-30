# Kaggle submission — what to attach

Kaggle project pages take a writeup plus files. Attach or link the following.

## Required

- [ ] **Writeup text** — paste `writeup/kaggle_writeup.md` into the Kaggle "Project writeup" field.
- [ ] **Cover image** — `writeup/screenshots/01-journey-plan.png` (or a 1200×630 crop of it).
- [ ] **Video demo link** — upload the recording to YouTube (unlisted is fine) and paste the URL.
- [ ] **Public source repository** — push this folder (without `.venv` and secrets) to GitHub and
      paste the link. Suggested description:

      > MetroMitra AI — multimodal, multilingual Pune Metro companion built with Gemini + FastAPI.

## Recommended attachments

- [ ] `metromitra-ai-prototype.zip` — the whole prototype folder (see command below).
- [ ] Extra screenshots: vision analysis, Marathi plan, last-mile cards.
- [ ] `writeup/video_script.md` — shows the demo is reproducible.
- [ ] A short architecture diagram (optional). Mermaid source:

```mermaid
flowchart LR
  A[Photo of station sign] --> C[Gemini vision]
  B[Voice / text question] --> D[Gemini intent parsing]
  C --> E[Station + exit data]
  D --> E
  E --> F[Deterministic route engine<br/>Dijkstra over station-line graph]
  F --> G[Journey plan + last mile]
  G --> H[Multilingual TTS + step-by-step UI]
```

## Create the zip

From the folder **above** `metromitra-ai`:

```bash
zip -r metromitra-ai-prototype.zip metromitra-ai \
  -x "metromitra-ai/backend/.venv/*" \
  -x "metromitra-ai/backend/__pycache__/*" \
  -x "metromitra-ai/**/.DS_Store"
```

## Before you publish

- [ ] No API keys in the repo (`GEMINI_API_KEY` only via environment / Cloud Run secret).
- [ ] Replace the placeholder links in the writeup (repo, video, live URL).
- [ ] Say plainly that transit data is a demo snapshot — judges reward honesty and it protects you
      from "this route is wrong" comments.
