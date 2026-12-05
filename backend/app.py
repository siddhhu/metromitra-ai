"""
MetroMitra AI — FastAPI prototype backend.

Runs the same deterministic JourneyPlanner used by the web prototype and
exposes a small JSON API. If GEMINI_API_KEY is set, /api/vision reads a
station photo and /api/ask answers free-form questions in any language -
both with Gemini. Without a key both fall back to canned/derived answers so
the demo keeps working offline.

Run:  uvicorn app:app --reload --port 8000
"""

from __future__ import annotations

import base64
import hashlib
import json
import os
import time
import contextvars
import math
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import requests
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

ROOT = Path(__file__).resolve().parent.parent
DATA = json.loads((ROOT / "data" / "pune_metro.json").read_text(encoding="utf-8"))

GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-flash-latest")
GEMINI_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"

# Quotas are per model, so a dead model (429/404) should not take the demo down:
# try the chain in order. Override with GEMINI_MODELS="model-a,model-b".
GEMINI_MODELS = [m.strip() for m in os.getenv(
    "GEMINI_MODELS",
    "gemini-flash-latest,gemini-3.5-flash,gemini-3.5-flash-lite,gemini-flash-lite-latest",
).split(",") if m.strip()]
LAST_MODEL = {"name": GEMINI_MODELS[0] if GEMINI_MODELS else GEMINI_MODEL}
_RESPONSE_CACHE: Dict[str, Tuple[float, str]] = {}
CACHE_TTL_SECONDS = 3600

# Language codes the UI offers map to the name the model is told to answer in.
LANG_NAMES = {
    "auto": "the same language the commuter asked in",
    "en": "English", "hi": "Hindi (Devanagari script)", "mr": "Marathi (Devanagari script)",
    "bn": "Bengali", "ta": "Tamil", "te": "Telugu", "gu": "Gujarati", "kn": "Kannada",
    "ml": "Malayalam", "pa": "Punjabi (Gurmukhi script)", "or": "Odia", "as": "Assamese",
    "ur": "Urdu (Nastaliq/Arabic script)", "ne": "Nepali", "si": "Sinhala", "kok": "Konkani",
}

app = FastAPI(title="MetroMitra AI", version="0.1.0", description="Multilingual Pune Metro journey companion (prototype).")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# --------------------------------------------------------------------------
# Transit graph
# --------------------------------------------------------------------------
LINES: Dict[str, Dict[str, Any]] = {}
STATION: Dict[str, Dict[str, Any]] = {}
ADJ: Dict[str, List[Dict[str, Any]]] = {}


def _build_graph() -> None:
    for line in DATA["lines"]:
        LINES[line["id"]] = line
        for st in line["stations"]:
            entry = STATION.setdefault(st["id"], {"id": st["id"], "en": st["en"], "dev": st.get("dev", st["en"]), "lines": []})
            if line["id"] not in entry["lines"]:
                entry["lines"].append(line["id"])

    for line in DATA["lines"]:
        stations = line["stations"]
        for i, st in enumerate(stations):
            key = f"{st['id']}|{line['id']}"
            ADJ.setdefault(key, [])
            if i > 0:
                ADJ[key].append({"to": stations[i - 1]["id"], "line": line["id"], "cost": 2})
            if i + 1 < len(stations):
                ADJ[key].append({"to": stations[i + 1]["id"], "line": line["id"], "cost": 2})

    for sid, st in STATION.items():
        if len(st["lines"]) < 2:
            continue
        for a in st["lines"]:
            for b in st["lines"]:
                if a != b:
                    ADJ.setdefault(f"{sid}|{a}", []).append({"to": sid, "line": b, "cost": 4})


_build_graph()


def _fare(station_count: int) -> int:
    if station_count <= 2:
        return 10
    if station_count <= 5:
        return 15
    if station_count <= 9:
        return 20
    if station_count <= 13:
        return 25
    return 30


def _dijkstra(origin: str, destination: str) -> Optional[Tuple[List[str], int]]:
    if origin not in STATION or destination not in STATION:
        return None
    dist: Dict[str, float] = {}
    prev: Dict[str, str] = {}
    done: set[str] = set()
    queue: List[Tuple[float, str]] = []

    for line in STATION[origin]["lines"]:
        key = f"{origin}|{line}"
        dist[key] = 0
        queue.append((0, key))

    while queue:
        queue.sort()
        cost, key = queue.pop(0)
        if key in done:
            continue
        done.add(key)
        if key.split("|")[0] == destination:
            states = [key]
            while key in prev:
                key = prev[key]
                states.append(key)
            states.reverse()
            return states, int(cost)
        for edge in ADJ.get(key, []):
            nxt = f"{edge['to']}|{edge['line']}"
            nd = cost + edge["cost"]
            if nxt not in dist or nd < dist[nxt]:
                dist[nxt] = nd
                prev[nxt] = key
                queue.append((nd, nxt))
    return None


def plan_journey(origin: str, destination: str) -> Dict[str, Any]:
    result = _dijkstra(origin, destination)
    if result is None:
        raise HTTPException(status_code=404, detail="No route found between those stations.")
    states, minutes = result

    legs: List[Dict[str, Any]] = []
    current: Optional[Dict[str, Any]] = None
    for state in states:
        sid, line = state.split("|")
        if current is None or current["line"] != line:
            if current:
                current["to"] = sid
                legs.append(current)
            current = {"line": line, "from": sid, "to": sid, "stations": [sid]}
        else:
            current["stations"].append(sid)
            current["to"] = sid
    if current:
        legs.append(current)

    for leg in legs:
        leg["stations_en"] = [STATION[s]["en"] for s in leg["stations"]]
        leg["stations_dev"] = [STATION[s]["dev"] for s in leg["stations"]]
        leg["minutes"] = (len(leg["stations"]) - 1) * 2

    path: List[str] = []
    for i, leg in enumerate(legs):
        for j, sid in enumerate(leg["stations"]):
            if i > 0 and j == 0:
                continue
            path.append(sid)

    interchanges = [leg["to"] for leg in legs[:-1]]
    last_mile = DATA["lastMile"].get(destination) or [
        {"mode": "walk", "mins": 5, "fare": "Free", "en": "Walk to the main road from Exit A", "dev": "एक्झिट A वरून मुख्य रस्त्याकडे चाला"},
        {"mode": "bus", "mins": 12, "fare": "₹10", "en": "PMPML stop outside the station", "dev": "स्टेशनबाहेर पीएमपीएमएल थांबा"},
        {"mode": "auto", "mins": 6, "fare": "₹50", "en": "Auto rickshaw from the station forecourt", "dev": "स्टेशन परिसरातून रिक्षा"},
    ]

    return {
        "origin": {"id": origin, "name": STATION[origin]["en"], "name_dev": STATION[origin]["dev"]},
        "destination": {"id": destination, "name": STATION[destination]["en"], "name_dev": STATION[destination]["dev"]},
        "legs": legs,
        "minutes": minutes,
        "fare": _fare(len(path) - 1),
        "stations": len(path) - 1,
        "interchanges": interchanges,
        "last_mile": last_mile,
        "exits": DATA["exits"].get(destination, []),
    }


def match_stations(text: str) -> List[str]:
    lowered = text.lower()
    hits: List[Tuple[int, str]] = []
    for sid, st in STATION.items():
        idx = lowered.find(st["en"].lower())
        if idx == -1 and st.get("dev"):
            idx = text.find(st["dev"])
        if idx != -1:
            hits.append((idx, sid))
    hits.sort()
    seen: List[str] = []
    for _, sid in hits:
        if sid not in seen:
            seen.append(sid)
    return seen


# --------------------------------------------------------------------------
# Vision (Gemini, with offline fallback)
# --------------------------------------------------------------------------
PROMPT = (
    "You are a metro station assistant for Pune Metro. Read this photo of a station sign, "
    "exit board, platform sign or route map. Return STRICT JSON with keys: "
    "sign_type, station, lines (array), exits (array of {code, description}), platforms (array), "
    "detected_text (array of strings), guidance (one short sentence for a commuter, written in {language}), "
    "station_id (one of: {ids} - or null if unsure), confidence (0-1 number). "
    "Do not add markdown fences."
)

STUB_VISION = {
    "sign_type": "Station exit board",
    "station": "Civil Court",
    "lines": ["Purple Line", "Pink Line", "Aqua Line"],
    "exits": [
        {"code": "A", "description": "Civil Court / District Court"},
        {"code": "B", "description": "Budhwar Peth market"},
        {"code": "C", "description": "PMPML bus stop & auto stand"},
    ],
    "platforms": [],
    "detected_text": [
        "EXIT A — Civil Court / District Court",
        "EXIT B — Budhwar Peth market",
        "EXIT C — PMPML bus stop & auto stand",
    ],
    "guidance": "Exit C is nearest the PMPML stop and auto stand, best for last-mile transfers.",
    "station_id": "civil-court",
    "confidence": 0.9,
    "source": "stub",
}


def gemini_generate(parts: List[Dict[str, Any]], *, json_mode: bool = False, temperature: float = 0.3, timeout: int = 45) -> str:
    """Call Gemini, walking a model chain on quota/model errors, and cache plain-text answers."""
    if not GEMINI_KEY:
        raise RuntimeError("GEMINI_API_KEY is not configured")

    cache_key = None
    if not json_mode:
        fingerprint = json.dumps(parts, sort_keys=True, ensure_ascii=False) + f"|{temperature}"
        cache_key = hashlib.sha256(fingerprint.encode()).hexdigest()
        hit = _RESPONSE_CACHE.get(cache_key)
        if hit and (time.time() - hit[0]) < CACHE_TTL_SECONDS:
            return hit[1]

    generation: Dict[str, Any] = {
        "temperature": temperature,
        "maxOutputTokens": 900 if json_mode else 320,
    }
    if json_mode:
        generation["responseMimeType"] = "application/json"
    else:
        # Thinking pauses turn a 2 s answer into a 40 s wait; the demo wants the short answer.
        generation["thinkingConfig"] = {"thinkingBudget": 0}

    errors: List[str] = []
    for model in (GEMINI_MODELS or [GEMINI_MODEL]):
        payload = {"contents": [{"role": "user", "parts": parts}], "generationConfig": generation}
        for attempt in range(2):
            try:
                resp = requests.post(
                    GEMINI_URL.format(model=model),
                    headers={"x-goog-api-key": GEMINI_KEY, "Content-Type": "application/json"},
                    json=payload,
                    timeout=timeout,
                )
                if resp.status_code in (404, 429):
                    errors.append(f"{model}: HTTP {resp.status_code}")
                    break  # this model is out of quota or unavailable - move down the chain
                if resp.status_code == 400 and "thinkingConfig" in generation:
                    generation.pop("thinkingConfig", None)  # model without thinking controls
                    continue
                resp.raise_for_status()
                candidates = resp.json().get("candidates") or []
                if not candidates:
                    raise RuntimeError("no candidates")
                chunks = [p.get("text", "") for p in candidates[0].get("content", {}).get("parts", [])]
                text = "".join(chunks).strip()
                if not text:
                    raise RuntimeError("empty answer")
                LAST_MODEL["name"] = model
                if cache_key:
                    if len(_RESPONSE_CACHE) > 200:
                        _RESPONSE_CACHE.clear()
                    _RESPONSE_CACHE[cache_key] = (time.time(), text)
                return text
            except (requests.RequestException, RuntimeError) as exc:
                errors.append(f"{model}: {type(exc).__name__}" if not isinstance(exc, requests.RequestException) else f"{model}: {type(exc).__name__}")
                if attempt == 0:
                    time.sleep(0.8)
    raise RuntimeError("Gemini unavailable (" + ", ".join(errors[-4:]) + ")")


def gemini_vision(image_bytes: bytes, mime: str, language: str = "en") -> Dict[str, Any]:
    text = gemini_generate(
        [
            {"text": PROMPT.replace("{language}", _language_name(language)).replace("{ids}", ", ".join(STATION))},
            {"inline_data": {"mime_type": mime, "data": base64.b64encode(image_bytes).decode()}},
        ],
        json_mode=True,
        temperature=0.2,
    )
    data = json.loads(text)
    data["source"] = f"gemini:{LAST_MODEL['name']}"
    return data


# --------------------------------------------------------------------------
# Free-form questions (Gemini, grounded on the transit data)
# --------------------------------------------------------------------------
ASK_PROMPT = (
    "You are MetroMitra, a friendly assistant for Pune Metro commuters in India.\n"
    "Write your entire answer in {language}, using that language's own script. Do not answer in English "
    "unless the requested language is English - station names may stay in Latin script inside brackets.\n"
    "Use only the NETWORK FACTS below for anything about lines, stations, fares, exits, last-mile "
    "options and journey times. If the facts do not cover the question, say so in one short sentence "
    "and suggest what you can help with. Never invent stations, lines, fares or facilities.\n"
    "Keep the answer to 2-3 short sentences of plain text - no markdown, no bullet lists.\n"
    "If the commuter asks for a route and both stations are known, state the line(s), number of "
    "stations, minutes and fare exactly as given in the facts.\n"
    "Timings, facilities, rules and pass details are an indicative snapshot: when you use them, add a "
    "short reminder to confirm on the official Pune Metro app or with station staff.\n"
    "If the commuter wants to book or buy a ticket, give the fare if known and say they can tap "
    "'Book on official app' - MetroMitra itself does not sell tickets or take payments.\n"
)


def _language_label(language: str) -> str:
    """Human-readable label for the UI badge."""
    key = (language or "auto").strip().lower()
    if key in ("", "auto"):
        return "Auto-detected"
    return LANG_NAMES.get(key, key.title())


def _language_name(language: str) -> str:
    key = (language or "auto").strip().lower()
    if key in LANG_NAMES:
        return LANG_NAMES[key]
    return f"the language named {key}" if key else LANG_NAMES["auto"]


BOOK_WORDS = ("book", "ticket", "buy", "टिकट", "तिकीट", "qr")
TOPIC_WORDS = {
    "timings": ("first", "last", "time", "timing", "frequency", "open", "close", "late", "early", "पहली", "आखिरी", "वेळ", "शेवटची", "समय"),
    "facilities": ("lift", "elevator", "escalator", "toilet", "washroom", "parking", "atm", "wheelchair", "water", "लिफ्ट", "पार्किंग", "शौचालय"),
    "rules": ("luggage", "bag", "suitcase", "allowed", "rule", "pet", "dog", "food", "eat", "photo", "lost", "women", "senior", "emergency", "cycle", "bicycle", "सामान", "नियम"),
    "passes": ("pass", "card", "ncmc", "discount", "student", "child", "smart", "qr", "पास", "कार्ड"),
    "nearby": ("near", "nearest", "hospital", "college", "temple", "mall", "station for", "जवळ", "पास"),
}


def topics_for(question: str) -> List[str]:
    q = question.lower()
    return [t for t, words in TOPIC_WORDS.items() if any(w in q for w in words)]


def wants_booking(question: str) -> bool:
    q = question.lower()
    return any(w in q for w in BOOK_WORDS)


def station_info(sid: str) -> Dict[str, Any]:
    st = STATION[sid]
    return {
        "id": sid, "en": st["en"], "dev": st["dev"], "lines": st["lines"],
        "facilities": DATA.get("facilities", {}).get(sid, {}),
        "nearby": DATA.get("nearby", {}).get(sid, []),
        "exits": DATA.get("exits", {}).get(sid, []),
        "timings": {l: DATA.get("timings", {}).get(l) for l in st["lines"]},
    }


def suvidha_context(found: List[str]) -> str:
    """Station services, timings, rules and passes - the 'all suvidha' facts."""
    rows: List[str] = ["SERVICES (" + DATA.get("suvidhaNote", "") + "):"]
    tm = DATA.get("timings", {})
    for lid, line in LINES.items():
        t = tm.get(lid)
        if t:
            rows.append(f"- {line['names']['en']}: first {t['first']}, last {t['last']}, every {t['peakEveryMin']} min peak / {t['offPeakEveryMin']} min off-peak. {t.get('status', '')}".rstrip())
    if tm.get("peakHours"):
        rows.append(f"- Peak hours: {tm['peakHours']}")
    rows.append("RULES: " + " ".join(f"{k}: {v}" for k, v in DATA.get("rules", {}).items()))
    pz = DATA.get("passes", {})
    rows.append("TICKETS & PASSES: types " + "; ".join(pz.get("ticketTypes", [])) + ". " + " ".join(v for k, v in pz.items() if isinstance(v, str)))
    rows.append("BOOKING: " + DATA.get("ticketing", {}).get("note", "") + " Channels: " + "; ".join(c["label"] for c in DATA.get("ticketing", {}).get("channels", [])))
    fac = DATA.get("facilities", {})
    sample = found or []
    if sample:
        rows.append("FACILITIES at asked stations:")
        for sid in sample:
            f = fac.get(sid, {})
            have = [k for k, v in f.items() if v]
            rows.append(f"- {STATION[sid]['en']}: " + ", ".join(f"{k}={v}" if isinstance(v, str) else k for k, v in f.items() if v) + (" (none listed)" if not have else ""))
    else:
        rows.append("FACILITIES: every station in this dataset lists lift, escalator, toilet, drinking water, wheelchair access, help desk and ticket counter; parking varies.")
    rows.append("NEARBY PLACES:")
    for sid, places in DATA.get("nearby", {}).items():
        rows.append(f"- {STATION[sid]['en']}: " + "; ".join(f"{p['place']} ({p['type']})" for p in places))
    for item in DATA.get("faq", []):
        rows.append(f"FAQ: {item['q']} -> {item['a']}")
    return "\n".join(rows)


def network_context() -> str:
    """Compact, factual dump of the demo network for grounding the model."""
    rows: List[str] = []
    rows.append("LINES:")
    for line in DATA["lines"]:
        stations = " - ".join(f"{s['en']} ({s.get('dev', '')})" for s in line["stations"])
        rows.append(f"- {line['names']['en']} (line id {line['id']}, {len(line['stations'])} stations): {stations}")

    interchanges = [s for s in STATION.values() if len(s["lines"]) > 1]
    rows.append("INTERCHANGES: " + " - ".join(f"{s['en']} ({s['dev']})" for s in interchanges))
    rows.append("FARES: Rs 10 up to 2 stations, Rs 15 up to 5, Rs 20 up to 9, Rs 25 up to 13, Rs 30 beyond.")
    rows.append("TIMING: 2 minutes per station, about 4 minutes to change lines.")

    exits: List[str] = []
    for sid, items in DATA.get("exits", {}).items():
        if not items:
            continue
        bits = "; ".join(f"Exit {e.get('code')} for {e.get('en') or e.get('description')}" for e in items)
        exits.append(f"- {STATION[sid]['en']}: {bits}")
    if exits:
        rows.append("EXITS:")
        rows.extend(exits)

    last_mile: List[str] = []
    for sid, opts in DATA.get("lastMile", {}).items():
        if not opts:
            continue
        bits = "; ".join(f"{o.get('mode')} {o.get('mins')} min {o.get('fare')}" for o in opts)
        last_mile.append(f"- {STATION[sid]['en']}: {bits}")
    if last_mile:
        rows.append("LAST MILE:")
        rows.extend(last_mile)

    rows.append("NOTE: this is a curated demo snapshot, not a live GTFS feed, so frequencies, delays and "
                "real-time disruptions are unknown.")
    return "\n".join(rows)


def _fallback_answer(question: str, found: List[str]) -> str:
    loc = USER_LOC.get()
    ql = question.lower()
    if loc and any(w in ql for w in ("nearest", "near me", "where am i", "exit", "closest", "जवळ", "पास", "नज़दीक", "एक्झिट")):
        near = nearest_stations(loc["lat"], loc["lng"], 2)
        if near:
            n = near[0]
            exits = "; ".join(f"Exit {e['code']}: {e.get('en', '')}" for e in n["exits"]) or "follow the station signs"
            walk = f"roughly {n['walk_min']} min on foot" if n.get("walk_min") else "too far to walk — take an auto or bus"
            return (f"Your nearest station is {n['en']} ({', '.join(n['lines'])}), about {n['distance_m']} m {n['direction']} - "
                    f"{walk}. Exits there: {exits}. Next closest: {near[1]['en']} ({near[1]['distance_m']} m)."
                    if len(near) > 1 else f"Your nearest station is {n['en']}, about {n['distance_m']} m {n['direction']}.")
    topics = topics_for(question)
    tm = DATA.get("timings", {})
    if "next" in question.lower() and found:
        nt = next_trains(found[0])
        bits = [f"{l['line']}: next in about {l['next_in_min'][0]} and {l['next_in_min'][1]} min" if l["status"] == "running" else f"{l['line']}: {l['status']}" for l in nt["lines"]]
        return f"At {nt['station']} ({nt['time_ist']} IST) - " + "; ".join(bits) + ". Estimated from the timetable."
    if "timings" in topics:
        lines_ = [l for sid in found for l in STATION[sid]["lines"]] or list(LINES)
        parts = [f"{LINES[l]['names']['en']} runs {tm[l]['first']}-{tm[l]['last']}, every {tm[l]['peakEveryMin']}-{tm[l]['offPeakEveryMin']} min" for l in dict.fromkeys(lines_) if l in tm]
        return "; ".join(parts) + ". Indicative - confirm on the official Pune Metro app."
    if "facilities" in topics and found:
        f = DATA.get("facilities", {}).get(found[0], {})
        have = [k for k, v in f.items() if v]
        return f"{STATION[found[0]]['en']} lists: {', '.join(have)}. Indicative - ask station staff to confirm."
    if "nearby" in topics:
        q = question.lower()
        for sid in found:
            places = DATA.get("nearby", {}).get(sid)
            if places:
                return f"Get off at {STATION[sid]['en']} for {places[0]['place']}."
        for sid, places in DATA.get("nearby", {}).items():
            for p in places:
                if any(w in q for w in p["place"].lower().split() if len(w) > 3 and w not in ("station", "railway", "road")):
                    return f"For {p['place']}, get off at {STATION[sid]['en']} ({', '.join(LINES[l]['names']['en'] for l in STATION[sid]['lines'])})."
    if "rules" in topics:
        r = DATA.get("rules", {})
        q = question.lower()
        for key in r:
            if key.lower() in q or (key == "luggage" and ("bag" in q or "suitcase" in q)) or (key == "prohibited" and ("pet" in q or "dog" in q)):
                return r[key]
        return r.get("luggage", "")
    if "passes" in topics:
        pz = DATA.get("passes", {})
        return "Ticket options: " + "; ".join(pz.get("ticketTypes", [])) + ". " + pz.get("discounts", "")
    if wants_booking(question) and len(found) < 2:
        return "Tell me your from and to stations and I'll show the fare with a button to book on the official Pune Metro app."
    if len(found) >= 2:
        try:
            plan = plan_journey(found[0], found[-1])
        except HTTPException:
            plan = None
        if plan:
            line_names = [LINES[leg["line"]]["names"]["en"] for leg in plan["legs"]]
            return (
                f"{plan['origin']['name']} to {plan['destination']['name']} is {plan['stations']} stations "
                f"on the {' then '.join(line_names)}, about {plan['minutes']} minutes and Rs {plan['fare']}."
            )
    if not GEMINI_KEY:
        return (
            "Gemini is not configured on this instance, so I can only read the network data: "
            f"{len(LINES)} lines, {len(STATION)} stations, interchanges at Shivajinagar and Civil Court."
        )
    return (
        "Gemini is busy right now, so here is what the network data says: "
        f"{len(LINES)} lines, {len(STATION)} stations, interchanges at Shivajinagar and Civil Court. "
        "Try the question again in a moment."
    )



# --------------------------------------------------------------------------
# Agent: Gemini function calling over deterministic tools
# --------------------------------------------------------------------------
AGENT_PROMPT = (
    "You are MetroMitra, an agentic assistant for Pune Metro commuters.\n"
    "Always answer in {language}.\n"
    "You MUST use the tools for any fact about routes, fares, minutes, stations, exits, facilities, "
    "timings, rules, passes, nearby places or booking - never guess these numbers yourself. "
    "Call several tools if needed (e.g. find_place then plan_route then book_ticket).\n"
    "When the commuter wants to travel, plan the route; when they want a ticket, call book_ticket so the "
    "app shows the official booking button. MetroMitra never takes payments.\n"
    "Use the conversation so far to resolve words like 'there', 'back', 'same station'. "
    "If the commuter's current station is known from a sign photo, it is given as CONTEXT.\n"
    "Timings, facilities and rules are an indicative snapshot - add a short 'confirm with staff/official app' note when you use them.\n"
    "You are a complete Pune travel companion, not only metro: buses (PMPML), autos, cabs, walking, weather, safety, food, "
    "toilets, ATMs, hospitals and sights. Plan door-to-door trips combining metro + bus + auto.\n"
    "You are not limited to stored data: THINK step by step about what the commuter really needs (time, cost, comfort, "
    "safety, weather, crowding) and combine tools with reasoning. Compare options (metro vs auto vs bus), suggest the "
    "best choice and say why. For live or outside-the-dataset facts call web_search; label general knowledge as such.\n"
    "Reply in 2-5 short sentences of plain text, warm and practical. No markdown."
)

STATION_ENUM_HINT = "Station id or name, e.g. 'swargate', 'Civil Court', 'Hinjawadi Phase 1'."


# ---- user location (only what the browser sent with this request) ----
USER_LOC: contextvars.ContextVar = contextvars.ContextVar("user_loc", default=None)
HERE_WORDS = ("my location", "current location", "here", "where i am", "near me", "मेरे पास", "माझ्या जवळ", "इथून", "यहाँ से")


def _haversine_m(a_lat: float, a_lng: float, b_lat: float, b_lng: float) -> float:
    r = 6371000.0
    p1, p2 = math.radians(a_lat), math.radians(b_lat)
    dp, dl = p2 - p1, math.radians(b_lng - a_lng)
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(h))


def _compass(from_lat: float, from_lng: float, to_lat: float, to_lng: float) -> str:
    y = math.sin(math.radians(to_lng - from_lng)) * math.cos(math.radians(to_lat))
    x = math.cos(math.radians(from_lat)) * math.sin(math.radians(to_lat)) - math.sin(math.radians(from_lat)) * math.cos(math.radians(to_lat)) * math.cos(math.radians(to_lng - from_lng))
    deg = (math.degrees(math.atan2(y, x)) + 360) % 360
    return ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"][int((deg + 22.5) // 45) % 8]


def nearest_stations(lat: float, lng: float, n: int = 3) -> List[Dict[str, Any]]:
    geo = DATA.get("geo", {}).get("stations", {})
    rows = []
    for sid, (slat, slng) in geo.items():
        if sid not in STATION:
            continue
        dist = _haversine_m(lat, lng, slat, slng)
        rows.append({
            "id": sid, "en": STATION[sid]["en"], "dev": STATION[sid]["dev"],
            "lines": [LINES[l]["names"]["en"] for l in STATION[sid]["lines"]],
            "distance_m": int(round(dist, -1)),
            # Walk minutes / auto fares only make sense inside the metro's catchment;
            # further away the "nearest" station is a reference point, not a real walk.
            "walk_min": max(1, round(dist / 75)) if dist <= 2500 else None,
            "auto_rs": round(26 + max(0.0, dist / 1000 * 1.3 - 1.5) * 17) if dist <= 8000 else None,
            "direction": _compass(lat, lng, slat, slng),
            "exits": DATA.get("exits", {}).get(sid, []),
        })
    rows.sort(key=lambda r: r["distance_m"])
    return rows[:n]


def _in_pune(lat: float, lng: float) -> bool:
    return 18.3 < lat < 18.85 and 73.6 < lng < 74.1


def resolve_station(value: str) -> Optional[str]:
    if not value:
        return None
    loc = USER_LOC.get()
    if loc and any(w in value.strip().lower() for w in HERE_WORDS):
        near = nearest_stations(loc["lat"], loc["lng"], 1)
        if near:
            return near[0]["id"]
    v = value.strip().lower().replace(" ", "-")
    if v in STATION:
        return v
    hits = match_stations(value)
    if hits:
        return hits[0]
    for sid, st in STATION.items():
        if value.strip().lower() in st["en"].lower():
            return sid
    return None


def _tool_plan_route(origin: str, destination: str) -> Dict[str, Any]:
    a, b = resolve_station(origin), resolve_station(destination)
    if not a or not b:
        return {"error": f"Unknown station: {origin if not a else destination}", "known_stations": [s["en"] for s in STATION.values()]}
    if a == b:
        return {"error": "Origin and destination are the same station."}
    p = plan_journey(a, b)
    return {
        "origin": p["origin"]["name"], "destination": p["destination"]["name"],
        "origin_id": a, "destination_id": b,
        "stations": p["stations"], "minutes": p["minutes"], "fare_rs": p["fare"],
        "legs": [{"line": LINES[l["line"]]["names"]["en"], "from": STATION[l["from"]]["en"], "to": STATION[l["to"]]["en"], "stops": len(l["stations"]) - 1} for l in p["legs"]],
        "change_at": [STATION[i]["en"] for i in p["interchanges"]],
        "destination_exits": p["exits"],
        "last_mile": [{"mode": o["mode"], "mins": o["mins"], "fare": o["fare"], "how": o["en"]} for o in p["last_mile"]],
    }


def _tool_station_info(station: str) -> Dict[str, Any]:
    sid = resolve_station(station)
    if not sid:
        return {"error": f"Unknown station: {station}"}
    return station_info(sid)


def _tool_find_place(place: str) -> Dict[str, Any]:
    q = place.lower()
    out = []
    for sid, places in DATA.get("nearby", {}).items():
        for p in places:
            words = [w for w in p["place"].lower().replace("(", " ").replace(")", " ").split() if len(w) > 3 and w not in ("station", "railway", "road", "walk")]
            if any(w in q for w in words) or q in p["place"].lower():
                out.append({"station": STATION[sid]["en"], "station_id": sid, "place": p["place"], "type": p["type"]})
    direct = resolve_station(place)
    if direct and not out:
        out.append({"station": STATION[direct]["en"], "station_id": direct, "place": place, "type": "station-name match"})
    return {"matches": out} if out else {"matches": [], "note": "Not in the nearby-places dataset; suggest the closest station by area if obvious, and say it is a guess."}


def _tool_metro_info(topic: str) -> Dict[str, Any]:
    topic = (topic or "").lower()
    table = {
        "timings": DATA.get("timings"), "rules": DATA.get("rules"), "passes": DATA.get("passes"),
        "faq": DATA.get("faq"), "fares": {"slabs": "Rs 10 up to 2 stations, 15 up to 5, 20 up to 9, 25 up to 13, 30 beyond"},
    }
    if topic in table:
        return {topic: table[topic], "note": DATA.get("suvidhaNote")}
    return {**table, "note": DATA.get("suvidhaNote")}


def _tool_book_ticket(origin: str, destination: str) -> Dict[str, Any]:
    r = _tool_plan_route(origin, destination)
    if "error" in r:
        return r
    return {"status": "booking_button_shown", "fare_rs": r["fare_rs"], "origin": r["origin"], "destination": r["destination"],
            "origin_id": r["origin_id"], "destination_id": r["destination_id"],
            "channel": "Official Pune Metro app / website (QR ticket). MetroMitra does not take payments."}


IST = timezone(timedelta(hours=5, minutes=30))


def _hm(v: str) -> int:
    h, m = v.split(":")
    return int(h) * 60 + int(m)


def next_trains(sid: str, now: Optional[datetime] = None) -> Dict[str, Any]:
    """Timetable-based estimate of the next departures (no live feed exists in this demo)."""
    now = now or datetime.now(IST)
    mins_now = now.hour * 60 + now.minute
    weekday = now.weekday() < 5
    peak = weekday and (8 * 60 <= mins_now < 11 * 60 or 17 * 60 <= mins_now < 20 * 60)
    out = []
    for lid in STATION[sid]["lines"]:
        t = DATA.get("timings", {}).get(lid)
        if not t:
            continue
        first, last = _hm(t["first"]), _hm(t["last"])
        every = t["peakEveryMin"] if peak else t["offPeakEveryMin"]
        line = LINES[lid]
        ends = [line["stations"][0]["en"], line["stations"][-1]["en"]]
        if mins_now < first:
            out.append({"line": line["names"]["en"], "status": "not started", "first_train": t["first"]})
            continue
        if mins_now > last:
            out.append({"line": line["names"]["en"], "status": "service over for today", "first_train_tomorrow": t["first"]})
            continue
        offset = STATION_INDEX.get((lid, sid), 0) * 2  # stagger by position on line
        wait = (every - ((mins_now - first + offset) % every)) % every or every
        out.append({"line": line["names"]["en"], "status": "running", "peak": peak, "every_min": every,
                    "next_in_min": [wait, wait + every], "towards": ends, "last_train": t["last"]})
    return {"station": STATION[sid]["en"], "time_ist": now.strftime("%H:%M"), "estimate": True,
            "note": "Estimated from the published frequency - not a live train-position feed.", "lines": out}


STATION_INDEX = {(l["id"], st["id"]): i for l in DATA["lines"] for i, st in enumerate(l["stations"])}


def _tool_next_trains(station: str) -> Dict[str, Any]:
    sid = resolve_station(station)
    if not sid:
        return {"error": f"Unknown station: {station}"}
    return next_trains(sid)


def _tool_accessible_route(origin: str, destination: str) -> Dict[str, Any]:
    r = _tool_plan_route(origin, destination)
    if "error" in r:
        return r
    fac = DATA.get("facilities", {})
    check = [r["origin_id"], r["destination_id"]] + [resolve_station(x) for x in r["change_at"]]
    r["step_free"] = {STATION[s]["en"]: {"lift": bool(fac.get(s, {}).get("lift")), "wheelchair": bool(fac.get(s, {}).get("wheelchair"))} for s in check if s}
    r["assistance"] = "Ask the station help desk for wheelchair or visual-impairment assistance; staff can escort you to the platform."
    return r


def _tool_web_search(query: str) -> Dict[str, Any]:
    """Live Google Search via Gemini grounding, for anything the dataset cannot know."""
    payload = {
        "contents": [{"role": "user", "parts": [{"text": "Pune, India context. Answer concisely with facts from search: " + query[:300]}]}],
        "tools": [{"google_search": {}}],
        "generationConfig": {"temperature": 0.2},
    }
    resp = None
    for model in (GEMINI_MODELS or [GEMINI_MODEL]):
        resp = requests.post(GEMINI_URL.format(model=model),
                             headers={"x-goog-api-key": GEMINI_KEY, "Content-Type": "application/json"},
                             json=payload, timeout=30)
        if resp.status_code not in (404, 429):
            break
    resp.raise_for_status()
    cand = (resp.json().get("candidates") or [{}])[0]
    text = "".join(p.get("text", "") for p in (cand.get("content") or {}).get("parts", [])).strip()
    sources = []
    for ch in (cand.get("groundingMetadata") or {}).get("groundingChunks", [])[:4]:
        web = ch.get("web") or {}
        if str(web.get("uri", "")).startswith("https://"):
            sources.append({"title": web.get("title", "source")[:80], "url": web["uri"]})
    return {"findings": text[:1500], "sources": sources}


def _tool_bus_routes(origin: str = "", destination: str = "") -> Dict[str, Any]:
    b = DATA.get("buses", {})
    o, t = (origin or "").lower(), (destination or "").lower()
    def hit(r: Dict[str, Any], q: str) -> bool:
        if not q:
            return True
        names = [r["from"], r["to"], *r.get("via", [])]
        return any(q in n.lower() or n.lower() in q for n in names)
    routes = [r for r in b.get("routes", []) if hit(r, o) and hit(r, t)] or [r for r in b.get("routes", []) if hit(r, o) or hit(r, t)]
    hubs = [h for h in b.get("hubs", []) if (o and o in h["name"].lower()) or (t and t in h["name"].lower())]
    return {"routes": routes[:5], "hubs_with_metro_link": [{**h, "metro_station": STATION.get(h["nearMetro"], {}).get("en")} for h in hubs],
            "note": b.get("note"), "official": b.get("official"),
            "tip": "Combine metro + bus: ride the metro to the hub's station, then the bus. Use web_search for current PMPML route numbers."}


def _tool_auto_fare(distance_km: float, night: bool = False) -> Dict[str, Any]:
    a = DATA.get("travelEssentials", {}).get("autoFare", {})
    km = max(0.0, float(distance_km))
    fare = a.get("base", 26) + max(0.0, km - a.get("baseKm", 1.5)) * a.get("perKm", 17)
    if night:
        fare *= 1 + a.get("nightSurcharge", 0.25)
    return {"auto_rs": round(fare), "cab_estimate": f"Rs {round(km * 15)}-{round(km * 22)} (varies with surge)",
            "metro_compare": "Metro is Rs 10-30 for any metro trip in this dataset.", "note": a.get("note")}


def _tool_emergency(kind: str = "") -> Dict[str, Any]:
    e = DATA.get("travelEssentials", {})
    return {"numbers": e.get("emergency", []), "metro": DATA.get("rules", {}).get("emergency"), "tips": e.get("tips", [])}


def weather_now(lat: float = 18.52, lng: float = 73.86) -> Dict[str, Any]:
    """Real-time weather from Open-Meteo (free, no key) - Pune centre unless a location is given."""
    r = requests.get("https://api.open-meteo.com/v1/forecast", timeout=8, params={
        "latitude": lat, "longitude": lng, "timezone": "Asia/Kolkata",
        "current": "temperature_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m",
        "hourly": "precipitation_probability", "forecast_hours": 6})
    r.raise_for_status()
    j = r.json()
    cur = j.get("current", {})
    code = int(cur.get("weather_code", 0))
    label = ("Clear" if code == 0 else "Partly cloudy" if code < 4 else "Fog" if code < 50 else
             "Drizzle" if code < 60 else "Rain" if code < 70 else "Snow" if code < 80 else "Showers" if code < 90 else "Thunderstorm")
    rain = max((j.get("hourly", {}).get("precipitation_probability") or [0])[:6])
    return {"temp_c": cur.get("temperature_2m"), "feels_c": cur.get("apparent_temperature"), "condition": label,
            "rain_chance_next_6h": rain, "wind_kmh": cur.get("wind_speed_10m"), "source": "Open-Meteo (live)"}


def _tool_weather() -> Dict[str, Any]:
    loc = USER_LOC.get()
    try:
        return weather_now(loc["lat"], loc["lng"]) if loc else weather_now()
    except Exception as exc:
        return {"error": f"weather unavailable: {type(exc).__name__}"}


def _tool_where_am_i() -> Dict[str, Any]:
    loc = USER_LOC.get()
    if not loc:
        return {"error": "Location not shared. Ask the commuter to tap 'Use my location' or tell you the nearest landmark."}
    near = nearest_stations(loc["lat"], loc["lng"], 3)
    return {
        "in_pune": _in_pune(loc["lat"], loc["lng"]),
        "accuracy_m": loc.get("accuracy"),
        "nearest_stations": near,
        "how_to_pick_exit": "Exits are listed per station with what they lead to. Pick the exit whose description matches the "
                            "commuter's destination; if inside a station, follow overhead signs for that exit letter.",
        "note": DATA.get("geo", {}).get("note"),
    }


TOOLS = {
    "where_am_i": _tool_where_am_i,
    "bus_routes": _tool_bus_routes,
    "auto_fare": _tool_auto_fare,
    "emergency": _tool_emergency,
    "weather": _tool_weather,
    "web_search": _tool_web_search,
    "next_trains": _tool_next_trains,
    "accessible_route": _tool_accessible_route,
    "plan_route": _tool_plan_route,
    "station_info": _tool_station_info,
    "find_place": _tool_find_place,
    "metro_info": _tool_metro_info,
    "book_ticket": _tool_book_ticket,
}

TOOL_DECLS = [
    {"name": "where_am_i", "description": "The commuter's shared GPS location: nearest metro stations with distance, walking minutes, auto fare, compass direction and each station's exits. Use for 'nearest station', 'which exit', 'where am I', 'from here', 'near me'. You can also pass 'my location' as origin to plan_route.",
     "parameters": {"type": "OBJECT", "properties": {}}},
    {"name": "bus_routes", "description": "PMPML city bus options between places in Pune, bus hubs next to metro stations, and the official live-tracking link. Use for any bus question or to combine metro + bus.",
     "parameters": {"type": "OBJECT", "properties": {"origin": {"type": "STRING"}, "destination": {"type": "STRING"}}}},
    {"name": "auto_fare", "description": "Estimate auto-rickshaw and cab fare for a distance in km in Pune, compared with metro.",
     "parameters": {"type": "OBJECT", "properties": {"distance_km": {"type": "NUMBER"}, "night": {"type": "BOOLEAN"}}, "required": ["distance_km"]}},
    {"name": "emergency", "description": "Emergency/helpline numbers (police, ambulance, women helpline) and safety tips. Use whenever the commuter feels unsafe, is lost, sick or in trouble.",
     "parameters": {"type": "OBJECT", "properties": {"kind": {"type": "STRING"}}}},
    {"name": "weather", "description": "Live Pune weather now and rain chance in the next 6 hours - use to advise umbrella, metro vs two-wheeler, etc.",
     "parameters": {"type": "OBJECT", "properties": {}}},
    {"name": "web_search", "description": "Live Google Search. Use for anything NOT in the metro dataset: today's news, metro disruptions or announcements, events, weather, traffic, opening hours of places, new line openings, general Pune knowledge, or to double-check facts.",
     "parameters": {"type": "OBJECT", "properties": {"query": {"type": "STRING"}}, "required": ["query"]}},
    {"name": "next_trains", "description": "Current IST time and estimated minutes until the next trains at a station, per line and direction, plus last train. Use for 'when is the next train', 'am I too late', 'is metro running now'.",
     "parameters": {"type": "OBJECT", "properties": {"station": {"type": "STRING", "description": STATION_ENUM_HINT}}, "required": ["station"]}},
    {"name": "accessible_route", "description": "Route plus lift / wheelchair availability at origin, interchanges and destination. Use for elderly, wheelchair, pram or visually impaired commuters, or whenever accessibility mode is on.",
     "parameters": {"type": "OBJECT", "properties": {"origin": {"type": "STRING"}, "destination": {"type": "STRING"}}, "required": ["origin", "destination"]}},
    {"name": "plan_route", "description": "Fastest metro route between two stations: lines, changes, minutes, fare, exits and last-mile options.",
     "parameters": {"type": "OBJECT", "properties": {"origin": {"type": "STRING", "description": STATION_ENUM_HINT}, "destination": {"type": "STRING", "description": STATION_ENUM_HINT}}, "required": ["origin", "destination"]}},
    {"name": "station_info", "description": "Facilities (lift, toilet, parking, ATM...), exits, first/last train and nearby places for one station.",
     "parameters": {"type": "OBJECT", "properties": {"station": {"type": "STRING", "description": STATION_ENUM_HINT}}, "required": ["station"]}},
    {"name": "find_place", "description": "Find which metro station is nearest to a landmark, hospital, college, market or office.",
     "parameters": {"type": "OBJECT", "properties": {"place": {"type": "STRING"}}, "required": ["place"]}},
    {"name": "metro_info", "description": "Network-wide info: topic is one of timings, rules, passes, faq, fares.",
     "parameters": {"type": "OBJECT", "properties": {"topic": {"type": "STRING"}}, "required": ["topic"]}},
    {"name": "book_ticket", "description": "Show the commuter an official-app booking button for a journey, with the fare. Call when they want to buy/book a ticket.",
     "parameters": {"type": "OBJECT", "properties": {"origin": {"type": "STRING"}, "destination": {"type": "STRING"}}, "required": ["origin", "destination"]}},
]


def _gemini_call(contents: List[Dict[str, Any]], system: str, timeout: int = 40) -> Dict[str, Any]:
    """One agent turn. Walks the model chain so a per-model quota hit does not end the demo."""
    errors: List[str] = []
    for model in (GEMINI_MODELS or [GEMINI_MODEL]):
        payload = {
            "systemInstruction": {"parts": [{"text": system}]},
            "contents": contents,
            "tools": [{"functionDeclarations": TOOL_DECLS}],
            "generationConfig": {
                "temperature": 0.4,
                "maxOutputTokens": 700,
                "thinkingConfig": {"thinkingBudget": 0},
            },
        }
        try:
            resp = requests.post(GEMINI_URL.format(model=model),
                                 headers={"x-goog-api-key": GEMINI_KEY, "Content-Type": "application/json"},
                                 json=payload, timeout=timeout)
            if resp.status_code in (404, 429):
                errors.append(f"{model}: HTTP {resp.status_code}")
                continue
            if resp.status_code == 400:
                payload["generationConfig"].pop("thinkingConfig", None)
                resp = requests.post(GEMINI_URL.format(model=model),
                                     headers={"x-goog-api-key": GEMINI_KEY, "Content-Type": "application/json"},
                                     json=payload, timeout=timeout)
                if resp.status_code in (404, 429):
                    errors.append(f"{model}: HTTP {resp.status_code}")
                    continue
            resp.raise_for_status()
            cands = resp.json().get("candidates") or []
            if not cands:
                raise RuntimeError("Gemini returned no candidates")
            LAST_MODEL["name"] = model
            return cands[0].get("content") or {"role": "model", "parts": []}
        except requests.RequestException as exc:
            errors.append(f"{model}: {type(exc).__name__}")
    raise RuntimeError("Gemini unavailable (" + ", ".join(errors[-4:]) + ")")


ACCESSIBLE_PROMPT = (
    "\nACCESSIBILITY MODE IS ON: the commuter may be elderly or visually impaired and will HEAR your answer. "
    "Use accessible_route instead of plan_route. Use very short, simple sentences. Give numbered spoken steps "
    "(First..., Then..., Finally...). Always say where the lift is or ask staff for help. Avoid symbols, arrows and abbreviations; "
    "say 'rupees' and 'minutes' in words."
)


def run_agent(question: str, history: List[Dict[str, str]], language: str, context: Optional[str], accessible: bool = False) -> Dict[str, Any]:
    """Gemini plans which tools to call; tools are deterministic Python over the dataset."""
    system = AGENT_PROMPT.format(language=_language_name(language))
    system += f"\nCurrent time in Pune: {datetime.now(IST).strftime('%A %H:%M')} IST."
    if accessible:
        system += ACCESSIBLE_PROMPT
    if context:
        system += "\nCONTEXT: " + context[:300]
    contents: List[Dict[str, Any]] = []
    for turn in history[-8:]:
        role = "model" if turn.get("role") == "assistant" else "user"
        text = str(turn.get("text", ""))[:800]
        if text:
            contents.append({"role": role, "parts": [{"text": text}]})
    contents.append({"role": "user", "parts": [{"text": question}]})

    trace: List[Dict[str, Any]] = []
    actions: List[Dict[str, Any]] = []
    for _ in range(3):
        content = _gemini_call(contents, system)
        parts = content.get("parts") or []
        calls = [p["functionCall"] for p in parts if "functionCall" in p]
        if not calls:
            text = "".join(p.get("text", "") for p in parts).strip()
            return {"answer": text or "Sorry, I could not work that out.", "trace": trace, "actions": actions}
        contents.append({"role": "model", "parts": parts})
        responses = []
        for call in calls:
            name, args = call.get("name"), call.get("args") or {}
            fn = TOOLS.get(name)
            try:
                result = fn(**args) if fn else {"error": f"unknown tool {name}"}
            except Exception as exc:  # tool misuse should not kill the turn
                result = {"error": f"{type(exc).__name__}: {exc}"}
            trace.append({"tool": name, "args": args, "ok": "error" not in result})
            if name == "web_search" and "error" not in result:
                for src in result.get("sources", []):
                    actions.append({"type": "source", **src})
            if name == "book_ticket" and "error" not in result:
                actions.append({"type": "book", "from": result["origin_id"], "to": result["destination_id"], "fare": result["fare_rs"]})
            if name in ("plan_route", "accessible_route") and "error" not in result:
                actions.append({"type": "route", "from": result["origin_id"], "to": result["destination_id"]})
            responses.append({"functionResponse": {"name": name, "response": {"result": result}}})
        contents.append({"role": "user", "parts": responses})
    return {"answer": "That needed too many steps - could you ask more simply?", "trace": trace, "actions": actions}


def _err_detail(exc: Exception) -> str:
    """Short, key-free reason for a failed model call (status + Google's message)."""
    resp = getattr(exc, "response", None)
    if resp is not None:
        try:
            msg = resp.json().get("error", {}).get("message", "")
        except ValueError:
            msg = ""
        return f"HTTP {resp.status_code}: {msg[:160]}".strip()
    return type(exc).__name__


# --------------------------------------------------------------------------
# API
# --------------------------------------------------------------------------
class PlanRequest(BaseModel):
    query: str
    origin: Optional[str] = None
    language: str = "en"


class AskRequest(BaseModel):
    question: str
    language: str = "auto"
    history: List[Dict[str, str]] = []
    context: Optional[str] = None
    accessible: bool = False
    location: Optional[Dict[str, Any]] = None


@app.get("/api/health")
def health() -> Dict[str, Any]:
    return {
        "status": "ok",
        "service": "metromitra-ai",
        "gemini": bool(GEMINI_KEY),
        "engine": f"gemini:{LAST_MODEL['name']}" if GEMINI_KEY else "offline",
        "model": LAST_MODEL["name"] if GEMINI_KEY else None,
        "models": GEMINI_MODELS if GEMINI_KEY else [],
        "languages": sorted(LANG_NAMES.keys()),
        "lines": [LINES[k]["names"]["en"] for k in LINES],
        "stations": len(STATION),
        "time": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/api/stations")
def stations() -> Dict[str, Any]:
    return {"stations": [{"id": s["id"], "en": s["en"], "dev": s["dev"], "lines": s["lines"]} for s in STATION.values()]}


@app.get("/api/lines")
def lines() -> Dict[str, Any]:
    return {"lines": [{"id": l["id"], "names": l["names"], "color": l["color"], "stations": l["stations"]} for l in LINES.values()]}


@app.get("/api/station/{sid}")
def station(sid: str) -> Dict[str, Any]:
    if sid not in STATION:
        raise HTTPException(status_code=404, detail="Unknown station.")
    return station_info(sid)


@app.get("/api/next/{sid}")
def next_api(sid: str) -> Dict[str, Any]:
    if sid not in STATION:
        raise HTTPException(status_code=404, detail="Unknown station.")
    return next_trains(sid)


def _clean_loc(raw: Optional[Dict[str, Any]]) -> Optional[Dict[str, float]]:
    """Validate and coarsen (~100 m) a browser location before it is used or forwarded."""
    if not raw:
        return None
    try:
        lat, lng = float(raw.get("lat")), float(raw.get("lng"))
    except (TypeError, ValueError):
        return None
    if not (-90 <= lat <= 90 and -180 <= lng <= 180):
        return None
    acc = raw.get("accuracy")
    return {"lat": round(lat, 3), "lng": round(lng, 3), "accuracy": int(acc) if isinstance(acc, (int, float)) else None}


@app.get("/api/nearest")
def nearest_api(lat: float, lng: float, n: int = 3) -> Dict[str, Any]:
    loc = _clean_loc({"lat": lat, "lng": lng})
    if not loc:
        raise HTTPException(status_code=422, detail="Invalid coordinates.")
    return {"in_pune": _in_pune(loc["lat"], loc["lng"]), "stations": nearest_stations(loc["lat"], loc["lng"], max(1, min(n, 5))),
            "note": DATA.get("geo", {}).get("note")}


@app.get("/api/weather")
def weather_api(lat: Optional[float] = None, lng: Optional[float] = None) -> Dict[str, Any]:
    loc = _clean_loc({"lat": lat, "lng": lng}) if lat is not None and lng is not None else None
    try:
        return weather_now(loc["lat"], loc["lng"]) if loc else weather_now()
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Weather unavailable: {type(exc).__name__}")


@app.get("/api/bus")
def bus_api(origin: str = "", destination: str = "") -> Dict[str, Any]:
    return _tool_bus_routes(origin[:80], destination[:80])


@app.get("/api/essentials")
def essentials_api() -> Dict[str, Any]:
    return DATA.get("travelEssentials", {})


@app.get("/api/ticketing")
def ticketing() -> Dict[str, Any]:
    return DATA.get("ticketing", {})


@app.post("/api/plan")
def plan(req: PlanRequest) -> Dict[str, Any]:
    found = match_stations(req.query)
    if req.origin and req.origin in STATION:
        origin = req.origin
        destination = found[-1] if found else None
    elif len(found) >= 2:
        origin, destination = found[0], found[-1]
    elif len(found) == 1:
        origin, destination = req.origin or "deccan", found[0]
    else:
        origin, destination = "civil-court", "hinjawadi-ph1"

    if destination is None or origin == destination:
        raise HTTPException(status_code=422, detail="Could not resolve origin and destination from the query.")

    plan_data = plan_journey(origin, destination)
    plan_data["query"] = req.query
    plan_data["language"] = req.language
    plan_data["matched_stations"] = found
    return plan_data


@app.post("/api/ask")
def ask(req: AskRequest) -> Dict[str, Any]:
    """Free-form question -> Gemini answer in any language, grounded on the network data."""
    question = (req.question or "").strip()
    if not question:
        raise HTTPException(status_code=422, detail="Ask a question about Pune Metro.")
    question = question[:600]

    started = time.time()
    loc = _clean_loc(req.location)
    USER_LOC.set(loc)
    if loc:
        near = nearest_stations(loc["lat"], loc["lng"], 1)
        if near:
            walk = f"~{near[0]['walk_min']} min walk" if near[0].get("walk_min") else "beyond walking distance"
            extra = (f"Commuter shared GPS location: about {near[0]['distance_m']} m {near[0]['direction']} to {near[0]['en']} "
                     f"({walk}). Use where_am_i for details; 'here' means this location.")
            req.context = ((req.context or "") + " " + extra).strip()
    trace: List[Dict[str, Any]] = []
    agent_actions: Optional[List[Dict[str, Any]]] = None
    found = match_stations(question)
    route: Optional[Dict[str, Any]] = None
    if len(found) >= 2:
        try:
            plan_data = plan_journey(found[0], found[-1])
            route = {
                "origin": plan_data["origin"]["name"],
                "destination": plan_data["destination"]["name"],
                "stations": plan_data["stations"],
                "minutes": plan_data["minutes"],
                "fare": plan_data["fare"],
                "lines": [LINES[leg["line"]]["names"]["en"] for leg in plan_data["legs"]],
                "interchanges": len(plan_data["interchanges"]),
            }
        except HTTPException:
            route = None

    language_name = _language_name(req.language)
    prompt = (
        ASK_PROMPT.format(language=language_name)
        + "\n\nNETWORK FACTS:\n"
        + network_context()
        + "\n"
        + suvidha_context(found)
        + "\n\nCOMMUTER QUESTION:\n"
        + question
    )

    notice: Optional[str] = None
    if not GEMINI_KEY:
        answer_text = _fallback_answer(question, found)
        engine = "offline"
        notice = "GEMINI_API_KEY is not set on this instance — answering from the transit data only."
    else:
        try:
            result = run_agent(question, req.history or [], req.language, req.context, req.accessible)
            answer_text = result["answer"]
            trace = result["trace"]
            agent_actions = result["actions"]
            engine = "gemini-agent:" + LAST_MODEL["name"]
        except Exception as exc:  # keep the demo alive if the model call fails
            answer_text = _fallback_answer(question, found)
            engine = "offline"
            notice = f"Gemini call failed: {_err_detail(exc)}"

    actions: List[Dict[str, Any]] = agent_actions if agent_actions is not None else []
    if agent_actions is None and route and wants_booking(question):
        actions.append({"type": "book", "from": found[0], "to": found[-1], "fare": route["fare"]})

    return {
        "question": question,
        "answer": answer_text,
        "language": req.language or "auto",
        "language_name": _language_label(req.language),
        "engine": engine,
        "model": (LAST_MODEL["name"] if GEMINI_KEY else None),
        "route": route,
        "actions": actions,
        "trace": trace,
        "stations_found": [station_info(sid) for sid in found[:2]] if topics_for(question) else [],
        "notice": notice,
        "latency_ms": int((time.time() - started) * 1000),
    }


@app.post("/api/vision")
async def vision(image: UploadFile = File(...), language: str = Form("en")) -> Dict[str, Any]:
    raw = await image.read()
    if not raw:
        raise HTTPException(status_code=400, detail="Empty image upload.")
    if len(raw) > 8 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Image too large (limit 8 MB).")
    if not GEMINI_KEY:
        return JSONResponse({**STUB_VISION, "notice": "GEMINI_API_KEY is not set — returning canned analysis."})
    try:
        if not (image.content_type or "").startswith("image/"):
            raise HTTPException(status_code=415, detail="Upload an image.")
        return gemini_vision(raw, image.content_type, language)
    except HTTPException:
        raise
    except Exception as exc:  # keep the demo alive if the API call fails
        return JSONResponse(status_code=200, content={**STUB_VISION, "notice": f"Gemini call failed: {_err_detail(exc)}"})


# --------------------------------------------------------------------------
# Static prototype (index.html + assets)
# --------------------------------------------------------------------------
app.mount("/assets", StaticFiles(directory=ROOT / "assets"), name="assets")


@app.get("/")
def index() -> FileResponse:
    return FileResponse(ROOT / "index.html")
