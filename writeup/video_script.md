# MetroMitra AI — demo video script (2 min 30 s)

Record at 1440×900 or larger, browser zoom 100%. Close other tabs; hide bookmarks bar.
Use the **guided demo** button for the main take, then do one manual pass in a second language for
the cut.

| Time | On screen | Say / do |
|---|---|---|
| 0:00–0:12 | Title card over the app, English | "Pune Metro is growing fast — but exits, interchanges and last-mile connections still confuse first-time riders. This is MetroMitra AI." |
| 0:12–0:25 | Hover the map panel | "One companion for the whole journey. Purple, Pink and Aqua lines, in English, Hindi and Marathi." |
| 0:25–0:45 | Click the **Exit board** sample | "I'm at Civil Court. I photograph the exit board — Gemini reads the sign: exits A, B and C, the three lines, and which exit serves the bus stop." |
| 0:45–0:55 | Point at the vision analysis rows | "It's not guessing — station, lines and exit text are extracted, then handed to a deterministic route engine." |
| 0:55–1:10 | Click **Play guided demo** (or type the query) | "Now I ask, by voice: *I'm at Civil Court — how do I reach Hinjawadi Phase 1?*" |
| 1:10–1:35 | Journey plan appears | "Direct Aqua Line run: nine stations, eighteen minutes, twenty rupees. Step-by-step: board, ride, alight, exit A for the IT park gate." |
| 1:35–1:50 | Scroll to last mile | "Last mile is included: six minutes' walk, a PMPML feeder, or a shared auto with fare." |
| 1:50–2:05 | Click **Speak guidance** | Let the voice read a couple of steps, then stop. "Spoken guidance in the rider's language — hands-free, useful for elderly and low-vision commuters." |
| 2:05–2:20 | Switch language to मराठी, switch to Swargate → Ramwadi | "The whole experience switches language, including a two-line interchange at Civil Court." |
| 2:20–2:30 | Architecture slide or README | "Gemini understands the photo and the intent; a graph engine guarantees the route; FastAPI on Cloud Run serves it. Next: live feeds, more cities, deeper accessibility." |

## Recording tips

* Do the **guided demo** take first — it is scripted and always lands the same way.
* For the voice segment, either use the mic button with Chrome (allow microphone) or type the query
  and click **Speak guidance** afterwards. If no Marathi voice is installed, record the Marathi pass
  with text only and mention the voice fallback.
* Keep the mouse movements slow; pause 1 second after each click so the cut has room.
* Record at 30 fps, export 1080p. Keep the video under 3 minutes — judges rarely watch longer.

## Shot list for screenshots (Kaggle)

1. Full page, English, journey plan visible (1600×1000).
2. Gemini vision analysis close-up (crop the left panel).
3. Marathi version of the same journey plan.
4. Last-mile cards.
5. Optional: the FastAPI `/api/health` JSON in a terminal.
