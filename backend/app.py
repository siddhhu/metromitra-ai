"""
MetroMitra AI — FastAPI prototype backend.

Runs the same deterministic JourneyPlanner used by the web prototype and
exposes a small JSON API. If GEMINI_API_KEY is set, /api/vision calls the
Gemini API to read a station photo; otherwise it returns a canned response
so the demo works offline.

Run:  uvicorn app:app --reload --port 8000
"""

from __future__ import annotations

import base64
import json
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import requests
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

ROOT = Path(__file__).resolve().parent.parent
DATA = json.loads((ROOT / "data" / "pune_metro.json").read_text(encoding="utf-8"))

GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
GEMINI_KEY = os.getenv("GEMINI_API_KEY", "").strip()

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
    "detected_text (array of strings), guidance (one short sentence for a commuter). "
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
    "source": "stub",
}


def gemini_vision(image_bytes: bytes, mime: str) -> Dict[str, Any]:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent"
    payload = {
        "contents": [{
            "parts": [
                {"text": PROMPT},
                {"inline_data": {"mime_type": mime, "data": base64.b64encode(image_bytes).decode()}},
            ]
        }],
        "generationConfig": {"temperature": 0.2, "responseMimeType": "application/json"},
    }
    resp = requests.post(url, params={"key": GEMINI_KEY}, json=payload, timeout=45)
    resp.raise_for_status()
    text = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
    data = json.loads(text)
    data["source"] = f"gemini:{GEMINI_MODEL}"
    return data


# --------------------------------------------------------------------------
# API
# --------------------------------------------------------------------------
class PlanRequest(BaseModel):
    query: str
    origin: Optional[str] = None
    language: str = "en"


@app.get("/api/health")
def health() -> Dict[str, Any]:
    return {
        "status": "ok",
        "service": "metromitra-ai",
        "gemini": bool(GEMINI_KEY),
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


@app.post("/api/vision")
async def vision(image: UploadFile = File(...)) -> Dict[str, Any]:
    raw = await image.read()
    if not raw:
        raise HTTPException(status_code=400, detail="Empty image upload.")
    if len(raw) > 8 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Image too large (limit 8 MB).")
    if not GEMINI_KEY:
        return JSONResponse({**STUB_VISION, "notice": "GEMINI_API_KEY not set — returning canned analysis."})
    try:
        return gemini_vision(raw, image.content_type or "image/jpeg")
    except Exception as exc:  # keep the demo alive if the API call fails
        return JSONResponse(status_code=200, content={**STUB_VISION, "notice": f"Gemini call failed: {type(exc).__name__}"})


# --------------------------------------------------------------------------
# Static prototype (index.html + assets)
# --------------------------------------------------------------------------
app.mount("/assets", StaticFiles(directory=ROOT / "assets"), name="assets")


@app.get("/")
def index() -> FileResponse:
    return FileResponse(ROOT / "index.html")
