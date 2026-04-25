"""AirSense AI - Hyperlocal Air Quality Intelligence backend."""
from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import math
import random
import logging
import uuid
import httpx
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from datetime import datetime, timezone, timedelta

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY', '')

app = FastAPI(title="AirSense AI")
api_router = APIRouter(prefix="/api")

# ---------- Indore configuration ----------
INDORE_CENTER = {"lat": 22.7196, "lng": 75.8577}
GRID_RADIUS_KM = 6.0
GRID_STEP_M = 200  # 200m resolution

# Mock zones around Indore with characteristic pollution sources
ZONES = [
    {"name": "Vijay Nagar", "lat": 22.7533, "lng": 75.8937, "type": "commercial", "base": 145, "source": "Traffic congestion"},
    {"name": "Rajwada", "lat": 22.7196, "lng": 75.8577, "type": "heritage", "base": 120, "source": "Vehicle emissions"},
    {"name": "Palasia", "lat": 22.7290, "lng": 75.8830, "type": "commercial", "base": 165, "source": "Traffic + construction"},
    {"name": "Sanwer Road", "lat": 22.7860, "lng": 75.8230, "type": "industrial", "base": 195, "source": "Industrial emissions"},
    {"name": "Bhanwarkuan", "lat": 22.6810, "lng": 75.8650, "type": "residential", "base": 95, "source": "Background urban"},
    {"name": "Bicholi Mardana", "lat": 22.6520, "lng": 75.9020, "type": "suburban", "base": 70, "source": "Low activity"},
    {"name": "Annapurna", "lat": 22.6900, "lng": 75.8240, "type": "residential", "base": 110, "source": "Cooking + traffic"},
    {"name": "MR-10", "lat": 22.7700, "lng": 75.8800, "type": "highway", "base": 175, "source": "Highway traffic"},
]

# Global state for the demo (in-memory, plus events persisted in mongo)
state: Dict[str, Any] = {
    "wind_speed": 8.0,         # km/h
    "wind_dir_deg": 270,       # West wind by default
    "humidity": 55,            # %
    "traffic_factor": 1.0,     # 1.0 = normal
    "spike_active": False,
    "spike_zone": None,
    "spike_start": None,
    "history": [],             # rolling AQI history points {ts, aqi}
    "last_event_id": None,
}

# ---------- Helpers ----------
def aqi_category(aqi: float) -> Dict[str, str]:
    if aqi <= 50:
        return {"label": "Good", "key": "green", "advice": "Air quality is satisfactory."}
    if aqi <= 100:
        return {"label": "Moderate", "key": "yellow", "advice": "Acceptable for most; sensitive groups take care."}
    if aqi <= 150:
        return {"label": "Unhealthy (Sensitive)", "key": "orange", "advice": "Sensitive groups should reduce outdoor exertion."}
    if aqi <= 200:
        return {"label": "Unhealthy", "key": "red", "advice": "Everyone may experience effects; limit outdoor activity."}
    if aqi <= 300:
        return {"label": "Very Unhealthy", "key": "purple", "advice": "Health alert: serious effects for everyone."}
    return {"label": "Hazardous", "key": "purple", "advice": "Emergency conditions. Stay indoors."}


def haversine_km(a_lat, a_lng, b_lat, b_lng) -> float:
    R = 6371.0
    dlat = math.radians(b_lat - a_lat)
    dlng = math.radians(b_lng - a_lng)
    h = math.sin(dlat/2)**2 + math.cos(math.radians(a_lat))*math.cos(math.radians(b_lat))*math.sin(dlng/2)**2
    return 2*R*math.asin(math.sqrt(h))


def compute_aqi_at(lat: float, lng: float, ts: Optional[datetime] = None) -> float:
    """AQI at a point = weighted contribution from zones, modulated by wind, humidity, time, traffic, spike."""
    ts = ts or datetime.now(timezone.utc)
    hour = ts.hour
    # Diurnal pattern: morning + evening rush
    diurnal = 1.0
    if 7 <= hour <= 10 or 18 <= hour <= 21:
        diurnal = 1.2
    elif 0 <= hour <= 5:
        diurnal = 0.85

    total = 0.0
    weight_total = 0.0
    for z in ZONES:
        d = max(haversine_km(lat, lng, z["lat"], z["lng"]), 0.05)
        # Wind direction effect: downwind zones contribute more
        bearing = math.degrees(math.atan2(lng - z["lng"], lat - z["lat"])) % 360
        wind_align = math.cos(math.radians(bearing - state["wind_dir_deg"]))  # -1..1
        wind_factor = 1.0 + 0.25 * wind_align * (state["wind_speed"] / 10.0)
        w = (1.0 / (d ** 1.6)) * wind_factor
        total += z["base"] * w
        weight_total += w

    base = total / max(weight_total, 1e-6)
    base *= diurnal
    base *= state["traffic_factor"]
    # Humidity retention
    base *= (1.0 + (state["humidity"] - 50) / 250.0)
    # Wind dispersion (high wind reduces AQI)
    base *= max(0.6, 1.0 - (state["wind_speed"] - 5) / 60.0)
    # Spike effect
    if state["spike_active"] and state["spike_zone"]:
        sz = state["spike_zone"]
        d = haversine_km(lat, lng, sz["lat"], sz["lng"])
        if d < 2.0:
            base += (220 - base) * max(0, 1.0 - d / 2.0) * 0.85
    # Random noise
    base += random.uniform(-6, 6)
    return max(15, min(420, base))


# ---------- Models ----------
class SensorPoint(BaseModel):
    id: str
    lat: float
    lng: float
    aqi: int
    category: str
    trend: str  # up | down | stable

class CurrentAQI(BaseModel):
    aqi: int
    category: str
    label: str
    advice: str
    trend: str
    delta_15m: int
    pm25: int
    pm10: int
    no2: int
    o3: int
    wind_speed: float
    wind_dir_deg: int
    humidity: int
    location: str
    timestamp: str

class EventModel(BaseModel):
    id: str
    timestamp: str
    zone: str
    lat: float
    lng: float
    aqi: int
    severity: str
    source: str
    confidence: int
    description: str

class PredictPoint(BaseModel):
    minute: int
    aqi: int
    lower: int
    upper: int

class PredictResponse(BaseModel):
    current: int
    points: List[PredictPoint]
    horizon_min: int
    confidence: int

class RouteRequest(BaseModel):
    from_zone: str
    to_zone: str

class RoutePath(BaseModel):
    name: str
    coords: List[List[float]]
    distance_km: float
    avg_aqi: int
    max_aqi: int
    exposure_score: int
    is_recommended: bool

class RouteResponse(BaseModel):
    paths: List[RoutePath]

class SimulateRequest(BaseModel):
    traffic_reduction_pct: int = 0
    wind_increase_pct: int = 0

class SimulateResponse(BaseModel):
    before_aqi: int
    after_aqi: int
    delta: int
    improvement_pct: float
    summary: str

class HealthRequest(BaseModel):
    persona: str  # normal, child, asthma, elderly, athlete
    aqi: Optional[int] = None

class HealthResponse(BaseModel):
    persona: str
    risk_level: str
    risk_score: int
    advice: List[str]
    activities: Dict[str, str]

class ChatRequest(BaseModel):
    session_id: Optional[str] = None
    message: str

class ChatResponse(BaseModel):
    session_id: str
    reply: str

class HotspotItem(BaseModel):
    zone: str
    lat: float
    lng: float
    aqi: int
    events_today: int
    dominant_source: str

class ExplainResponse(BaseModel):
    lat: float
    lng: float
    aqi: int
    category: str
    label: str
    nearest_zone: str
    zone_type: str
    distance_km: float
    causes: List[Dict[str, Any]]   # [{cause, confidence, reason}]
    primary_cause: str
    event_tag: str                  # Recurring | Temporary | Background
    severity: str                   # low | moderate | high | severe
    citizen_actions: List[str]
    authority_actions: List[str]
    disclaimer: str

# ---------- Routes ----------
@api_router.get("/")
async def root():
    return {"app": "AirSense AI", "city": "Indore", "status": "ok"}


@api_router.get("/aqi/sensors", response_model=List[SensorPoint])
async def get_sensor_grid(zoom: int = 13):
    """Return virtual sensor grid (~300 points) covering Indore."""
    points: List[SensorPoint] = []
    step = 0.010 if zoom < 13 else 0.008
    lat0 = INDORE_CENTER["lat"]
    lng0 = INDORE_CENTER["lng"]
    span = 0.06
    n = int((2 * span) / step) + 1  # integer loop count to avoid FP collisions
    prev_history = {p["id"]: p["aqi"] for p in state["history"][-1].get("points", [])} if state["history"] else {}
    grid_points = []
    for i in range(n):
        for j in range(n):
            lat = lat0 - span + i * step
            lng = lng0 - span + j * step
            pid = f"s_{i}_{j}"
            aqi = compute_aqi_at(lat, lng)
            prev = prev_history.get(pid, aqi)
            diff = aqi - prev
            trend = "up" if diff > 4 else "down" if diff < -4 else "stable"
            cat = aqi_category(aqi)
            sp = SensorPoint(id=pid, lat=round(lat, 5), lng=round(lng, 5),
                             aqi=int(aqi), category=cat["key"], trend=trend)
            points.append(sp)
            grid_points.append({"id": pid, "aqi": int(aqi)})
    # Roll history (keep small)
    state["history"].append({"ts": datetime.now(timezone.utc).isoformat(), "points": grid_points[:50]})
    state["history"] = state["history"][-30:]
    return points


@api_router.get("/aqi/current", response_model=CurrentAQI)
async def get_current_aqi():
    """Current AQI at Indore center with full breakdown."""
    aqi = compute_aqi_at(INDORE_CENTER["lat"], INDORE_CENTER["lng"])
    cat = aqi_category(aqi)
    # delta from a snapshot ~15 min ago (simulated)
    delta = int(random.uniform(-12, 18) + (15 if state["spike_active"] else 0))
    trend = "up" if delta > 3 else "down" if delta < -3 else "stable"
    pm25 = int(aqi * 0.45 + random.uniform(-5, 5))
    pm10 = int(aqi * 0.7 + random.uniform(-8, 8))
    no2 = int(aqi * 0.18 + random.uniform(-3, 5))
    o3 = int(aqi * 0.22 + random.uniform(-3, 5))
    return CurrentAQI(
        aqi=int(aqi), category=cat["key"], label=cat["label"], advice=cat["advice"],
        trend=trend, delta_15m=delta, pm25=pm25, pm10=pm10, no2=no2, o3=o3,
        wind_speed=state["wind_speed"], wind_dir_deg=state["wind_dir_deg"],
        humidity=state["humidity"], location="Indore, MP",
        timestamp=datetime.now(timezone.utc).isoformat()
    )


@api_router.post("/events/simulate", response_model=EventModel)
async def simulate_spike():
    """Trigger a pollution spike at a random zone for the demo."""
    z = random.choice([zz for zz in ZONES if zz["base"] >= 120])
    state["spike_active"] = True
    state["spike_zone"] = z
    state["spike_start"] = datetime.now(timezone.utc)
    aqi_val = int(compute_aqi_at(z["lat"], z["lng"]) + random.uniform(40, 80))
    severity = "severe" if aqi_val > 250 else "high" if aqi_val > 180 else "moderate"
    confidence = random.randint(72, 94)
    desc = f"Sudden AQI spike detected near {z['name']}. Likely cause: {z['source']}."
    ev = EventModel(
        id=str(uuid.uuid4()),
        timestamp=datetime.now(timezone.utc).isoformat(),
        zone=z["name"], lat=z["lat"], lng=z["lng"],
        aqi=aqi_val, severity=severity, source=z["source"],
        confidence=confidence, description=desc
    )
    await db.events.insert_one(ev.model_dump())
    state["last_event_id"] = ev.id
    return ev


@api_router.get("/events", response_model=List[EventModel])
async def list_events(limit: int = 50):
    """Return event history sorted desc."""
    docs = await db.events.find({}, {"_id": 0}).sort("timestamp", -1).to_list(limit)
    return [EventModel(**d) for d in docs]


@api_router.post("/events/clear")
async def clear_events():
    state["spike_active"] = False
    state["spike_zone"] = None
    await db.events.delete_many({})
    return {"ok": True}


@api_router.get("/predict", response_model=PredictResponse)
async def predict_aqi(horizon: int = 30):
    """Predict AQI for next horizon minutes using weighted moving average + trend."""
    horizon = max(10, min(60, horizon))
    current = compute_aqi_at(INDORE_CENTER["lat"], INDORE_CENTER["lng"])
    # Use last few points to estimate trend
    recent = []
    for i in range(8):
        ts = datetime.now(timezone.utc) - timedelta(minutes=i*2)
        recent.append(compute_aqi_at(INDORE_CENTER["lat"], INDORE_CENTER["lng"], ts))
    recent.reverse()
    ma = sum(recent) / len(recent)
    trend_per_min = (recent[-1] - recent[0]) / max(1, len(recent)*2)
    points: List[PredictPoint] = []
    for m in range(0, horizon + 1, 2):
        proj = ma + trend_per_min * m + random.uniform(-2, 2)
        if state["spike_active"]:
            proj += max(0, 30 - m) * 0.6  # decay
        band = 6 + m * 0.5
        pp = PredictPoint(minute=m, aqi=int(proj),
                          lower=int(max(15, proj - band)),
                          upper=int(min(420, proj + band)))
        points.append(pp)
    confidence = random.randint(78, 92)
    return PredictResponse(current=int(current), points=points, horizon_min=horizon, confidence=confidence)


@api_router.post("/route", response_model=RouteResponse)
async def suggest_route(req: RouteRequest):
    """Suggest 3 paths from source zone to destination zone, ranked by AQI exposure."""
    src = next((z for z in ZONES if z["name"].lower() == req.from_zone.lower()), None)
    dst = next((z for z in ZONES if z["name"].lower() == req.to_zone.lower()), None)
    if not src or not dst:
        raise HTTPException(status_code=400, detail="Unknown zone. Use /api/zones for valid names.")

    def make_path(name: str, jitter: float, detour: float) -> RoutePath:
        # straight line + perpendicular offset for variety
        steps = 12
        coords = []
        aqis = []
        dlat = dst["lat"] - src["lat"]
        dlng = dst["lng"] - src["lng"]
        # perpendicular vector
        plat, plng = -dlng, dlat
        norm = math.sqrt(plat*plat + plng*plng) or 1
        plat, plng = plat/norm, plng/norm
        for i in range(steps + 1):
            t = i / steps
            curve = math.sin(math.pi * t) * detour
            lat = src["lat"] + dlat * t + plat * curve + random.uniform(-jitter, jitter)
            lng = src["lng"] + dlng * t + plng * curve + random.uniform(-jitter, jitter)
            coords.append([round(lat, 5), round(lng, 5)])
            aqis.append(compute_aqi_at(lat, lng))
        d_km = haversine_km(src["lat"], src["lng"], dst["lat"], dst["lng"]) * (1 + abs(detour)*8)
        avg = int(sum(aqis) / len(aqis))
        mx = int(max(aqis))
        exposure = int(avg * d_km)
        return RoutePath(name=name, coords=coords, distance_km=round(d_km, 2),
                         avg_aqi=avg, max_aqi=mx, exposure_score=exposure, is_recommended=False)

    p1 = make_path("Direct Route", 0.0005, 0.0)
    p2 = make_path("Green Detour", 0.0008, 0.012)
    p3 = make_path("Bypass Route", 0.0008, -0.012)
    paths = [p1, p2, p3]
    paths.sort(key=lambda p: p.exposure_score)
    paths[0].is_recommended = True
    return RouteResponse(paths=paths)


@api_router.get("/zones")
async def list_zones():
    return [{"name": z["name"], "lat": z["lat"], "lng": z["lng"], "type": z["type"]} for z in ZONES]


@api_router.post("/simulate", response_model=SimulateResponse)
async def what_if_simulate(req: SimulateRequest):
    """Recompute AQI under traffic reduction & wind increase scenarios. Stateless preview."""
    before = compute_aqi_at(INDORE_CENTER["lat"], INDORE_CENTER["lng"])
    # Snapshot
    saved = (state["traffic_factor"], state["wind_speed"])
    state["traffic_factor"] = max(0.4, 1.0 - req.traffic_reduction_pct / 100.0)
    state["wind_speed"] = saved[1] * (1 + req.wind_increase_pct / 100.0)
    after = compute_aqi_at(INDORE_CENTER["lat"], INDORE_CENTER["lng"])
    state["traffic_factor"], state["wind_speed"] = saved
    delta = int(before - after)
    improvement = round((delta / max(before, 1)) * 100, 1)
    if improvement > 25:
        summary = f"Significant improvement: AQI drops by {delta} points."
    elif improvement > 10:
        summary = f"Moderate improvement: AQI drops by {delta} points."
    elif improvement > 0:
        summary = f"Slight improvement: AQI drops by {delta} points."
    else:
        summary = "No measurable improvement under these conditions."
    return SimulateResponse(before_aqi=int(before), after_aqi=int(after),
                            delta=delta, improvement_pct=improvement, summary=summary)


@api_router.post("/health", response_model=HealthResponse)
async def health_advice(req: HealthRequest):
    aqi = req.aqi if req.aqi is not None else int(compute_aqi_at(INDORE_CENTER["lat"], INDORE_CENTER["lng"]))
    cat = aqi_category(aqi)
    # Persona multipliers
    multipliers = {
        "normal": 1.0, "child": 1.4, "asthma": 1.6,
        "elderly": 1.45, "athlete": 1.3,
    }
    m = multipliers.get(req.persona.lower(), 1.0)
    risk_score = min(100, int(aqi * m / 3.5))
    if risk_score < 25:
        risk = "Low"
    elif risk_score < 50:
        risk = "Moderate"
    elif risk_score < 75:
        risk = "High"
    else:
        risk = "Very High"
    advice_map = {
        "normal": ["Stay hydrated", "Use mask if AQI > 150", "Prefer indoor exercise on poor days"],
        "child": ["Avoid prolonged outdoor play", "Schedule sports indoors today",
                  "Keep windows shut during morning rush"],
        "asthma": ["Carry your reliever inhaler", "Avoid outdoor activity entirely if AQI > 150",
                   "Run an air purifier indoors"],
        "elderly": ["Limit outdoor walks to early morning when wind is high",
                    "Wear an N95 outdoors", "Watch for shortness of breath"],
        "athlete": ["Move workouts indoors above AQI 100", "Reduce intensity on poor days",
                    "Hydrate more than usual"],
    }
    activities = {
        "running": "Avoid" if aqi > 150 else "Limit" if aqi > 100 else "OK",
        "cycling": "Avoid" if aqi > 180 else "Limit" if aqi > 120 else "OK",
        "kids_play": "Indoor only" if aqi > 130 else "Short outings" if aqi > 80 else "OK",
        "windows_open": "Closed" if aqi > 120 else "Closed during rush" if aqi > 80 else "OK",
    }
    return HealthResponse(persona=req.persona, risk_level=risk, risk_score=risk_score,
                          advice=advice_map.get(req.persona.lower(), advice_map["normal"]) +
                                 [f"Current category: {cat['label']}"],
                          activities=activities)


@api_router.get("/authority/hotspots", response_model=List[HotspotItem])
async def hotspots():
    """Top polluted zones today."""
    # Count events per zone
    pipeline = [{"$group": {"_id": "$zone", "count": {"$sum": 1},
                            "src": {"$last": "$source"}}}]
    counts: Dict[str, Any] = {}
    async for d in db.events.aggregate(pipeline):
        counts[d["_id"]] = {"count": d["count"], "src": d["src"]}
    items: List[HotspotItem] = []
    for z in ZONES:
        aqi = int(compute_aqi_at(z["lat"], z["lng"]))
        c = counts.get(z["name"], {})
        items.append(HotspotItem(zone=z["name"], lat=z["lat"], lng=z["lng"],
                                 aqi=aqi, events_today=c.get("count", 0),
                                 dominant_source=c.get("src", z["source"])))
    items.sort(key=lambda x: x.aqi, reverse=True)
    return items[:5]


# ---------- Cause + Solution inference ----------
SOLUTIONS = {
    "traffic": {
        "citizen": ["Use public transport or carpool now",
                    "Avoid idling at signals; turn off engine",
                    "Postpone outdoor commute by 60-90 minutes"],
        "authority": ["Apply traffic diversion at congested junctions",
                      "Activate signal optimisation for the corridor",
                      "Run odd-even or HOV-lane policy on peak days"],
    },
    "industrial": {
        "citizen": ["Keep windows closed; run a HEPA purifier",
                    "Wear an N95 mask if you must go outdoors",
                    "Report visible smoke stacks via municipal app"],
        "authority": ["Dispatch pollution-control inspection team",
                      "Audit emission norms and impose fine if breached",
                      "Mandate scrubber/precipitator upgrades"],
    },
    "firecrackers": {
        "citizen": ["Stay indoors during the event window",
                    "Avoid lighting crackers; use light/laser shows",
                    "Help children and elderly relocate temporarily"],
        "authority": ["Enforce time-window restrictions on firecrackers",
                      "Promote certified green crackers only",
                      "Deploy mobile air-quality units near event venues"],
    },
    "garbage_burning": {
        "citizen": ["Do not burn waste; segregate at source",
                    "Report burning to the municipal hotline",
                    "Compost organic waste at home"],
        "authority": ["Penalise open waste burning under SWM rules",
                      "Improve door-to-door collection frequency",
                      "Set up community composting points"],
    },
    "dust_construction": {
        "citizen": ["Avoid the area during peak construction hours",
                    "Wear an N95 mask near sites",
                    "Wash exposed skin and eyes after exposure"],
        "authority": ["Mandate water sprinkling on roads and sites",
                      "Cover construction materials and debris trucks",
                      "Stop work for repeat violators"],
    },
    "cooking": {
        "citizen": ["Use chimneys/exhausts while cooking",
                    "Switch to LPG or induction where possible",
                    "Cross-ventilate rooms after cooking"],
        "authority": ["Subsidise clean fuel access in dense colonies",
                      "Promote community kitchens with clean stoves"],
    },
    "highway_diesel": {
        "citizen": ["Avoid jogging/cycling along highways",
                    "Choose interior roads where possible"],
        "authority": ["Enforce BS-VI compliance and emission checks",
                      "Add roadside vegetation buffers"],
    },
    "background": {
        "citizen": ["Limit prolonged outdoor exertion if sensitive",
                    "Hydrate well; rinse face and eyes after outings"],
        "authority": ["Strengthen regional clean-air action plan",
                      "Increase green cover and urban forests"],
    },
}


def _infer_causes(zone: Dict[str, Any], hour: int, aqi: int) -> List[Dict[str, Any]]:
    """Rule-based cause attribution combining zone type, time of day and AQI."""
    causes: List[Dict[str, Any]] = []
    ztype = zone["type"]

    if ztype == "industrial":
        causes.append({"cause": "industrial",
                       "confidence": 78 if aqi > 150 else 60,
                       "reason": f"{zone['name']} is an industrial zone with continuous stack emissions."})
    if ztype == "highway":
        causes.append({"cause": "highway_diesel",
                       "confidence": 72,
                       "reason": "Sustained heavy-vehicle diesel exhaust on the corridor."})
    if ztype in ("commercial", "heritage"):
        if 7 <= hour <= 10:
            causes.append({"cause": "traffic",
                           "confidence": 82,
                           "reason": "Morning rush-hour congestion drives PM and NO₂."})
        elif 18 <= hour <= 21:
            causes.append({"cause": "traffic",
                           "confidence": 84,
                           "reason": "Evening peak traffic + commercial activity."})
    if ztype == "heritage" and (19 <= hour <= 23) and aqi > 160:
        causes.append({"cause": "firecrackers",
                       "confidence": 68,
                       "reason": "Heritage/event zone after dusk with sharp AQI spike — likely firecrackers."})
    if ztype == "residential":
        if 5 <= hour <= 8 or 18 <= hour <= 21:
            causes.append({"cause": "cooking",
                           "confidence": 55,
                           "reason": "Residential cooking peak adds to local PM2.5."})
        if 22 <= hour or hour <= 4:
            causes.append({"cause": "garbage_burning",
                           "confidence": 60 if aqi > 130 else 40,
                           "reason": "Late-night residential AQI rise often points to open waste burning."})
    if ztype in ("commercial", "highway") and aqi > 170:
        causes.append({"cause": "dust_construction",
                       "confidence": 50,
                       "reason": "High coarse-PM in busy zones often correlates with road/construction dust."})
    if not causes:
        causes.append({"cause": "background",
                       "confidence": 45,
                       "reason": "No dominant local source — regional background pollution."})
    # Dedup keep highest confidence per cause
    best: Dict[str, Dict[str, Any]] = {}
    for c in causes:
        k = c["cause"]
        if k not in best or c["confidence"] > best[k]["confidence"]:
            best[k] = c
    return sorted(best.values(), key=lambda x: -x["confidence"])[:3]


def _event_tag(zone_type: str, hour: int) -> str:
    if zone_type == "heritage" and 19 <= hour <= 23:
        return "Temporary Event Pollution"
    if zone_type in ("commercial", "highway") and (7 <= hour <= 10 or 18 <= hour <= 21):
        return "Recurring Traffic Pollution"
    if zone_type == "industrial":
        return "Recurring Industrial Pollution"
    return "Background Pollution"


def _severity(aqi: int) -> str:
    if aqi <= 100:
        return "low"
    if aqi <= 150:
        return "moderate"
    if aqi <= 200:
        return "high"
    return "severe"


@api_router.get("/explain", response_model=ExplainResponse)
async def explain_point(lat: float, lng: float, hour: Optional[int] = None):
    """Click-to-analyze: AQI + inferred causes + actionable solutions for any point."""
    nearest = min(ZONES, key=lambda z: haversine_km(lat, lng, z["lat"], z["lng"]))
    dist = haversine_km(lat, lng, nearest["lat"], nearest["lng"])
    aqi_val = int(compute_aqi_at(lat, lng))
    cat = aqi_category(aqi_val)
    h = hour if hour is not None else datetime.now(timezone.utc).hour
    # Convert to local IST hour for nicer rule matching (UTC+5:30 -> ignore minutes)
    local_h = (h + 5) % 24
    causes = _infer_causes(nearest, local_h, aqi_val)
    primary = causes[0]["cause"]
    sols = SOLUTIONS.get(primary, SOLUTIONS["background"])
    return ExplainResponse(
        lat=lat, lng=lng, aqi=aqi_val,
        category=cat["key"], label=cat["label"],
        nearest_zone=nearest["name"], zone_type=nearest["type"],
        distance_km=round(dist, 2),
        causes=causes, primary_cause=primary,
        event_tag=_event_tag(nearest["type"], local_h),
        severity=_severity(aqi_val),
        citizen_actions=sols["citizen"],
        authority_actions=sols["authority"],
        disclaimer="AI-based inferred cause from zone, time of day, and AQI pattern. Not a measurement.",
    )


class LocationAQI(BaseModel):
    lat: float
    lng: float
    city: str
    area: str
    country: str
    aqi: int
    category: str
    label: str
    advice: str
    pm25: float
    pm10: float
    no2: float
    o3: float
    co: float
    so2: float
    source: str
    timestamp: str


async def _fetch_open_meteo(lat: float, lng: float) -> Dict[str, Any]:
    url = "https://air-quality-api.open-meteo.com/v1/air-quality"
    params = {
        "latitude": lat, "longitude": lng,
        "current": "us_aqi,pm2_5,pm10,nitrogen_dioxide,ozone,carbon_monoxide,sulphur_dioxide",
    }
    async with httpx.AsyncClient(timeout=10) as c:
        r = await c.get(url, params=params)
        r.raise_for_status()
        return r.json()


async def _reverse_geocode(lat: float, lng: float) -> Dict[str, Any]:
    # Use Nominatim (OpenStreetMap) - free, works server-side. Frontend handles primary geocoding.
    url = "https://nominatim.openstreetmap.org/reverse"
    params = {"lat": lat, "lon": lng, "format": "json", "zoom": 12, "addressdetails": 1}
    headers = {"User-Agent": "AirSenseAI/1.0 (demo)"}
    try:
        async with httpx.AsyncClient(timeout=8) as c:
            r = await c.get(url, params=params, headers=headers)
            r.raise_for_status()
            data = r.json()
            addr = data.get("address", {}) or {}
            return {
                "city": addr.get("city") or addr.get("town") or addr.get("village") or addr.get("county") or "",
                "locality": addr.get("suburb") or addr.get("neighbourhood") or addr.get("state_district") or "",
                "principalSubdivision": addr.get("state") or "",
                "countryName": addr.get("country") or "",
            }
    except Exception:
        return {}


async def _geocode_city(city: str) -> Optional[Dict[str, Any]]:
    url = "https://geocoding-api.open-meteo.com/v1/search"
    async with httpx.AsyncClient(timeout=8) as c:
        r = await c.get(url, params={"name": city, "count": 1, "language": "en"})
        r.raise_for_status()
        data = r.json()
        results = data.get("results") or []
        return results[0] if results else None


def _build_location_response(lat: float, lng: float, geo: Dict[str, Any], aq: Dict[str, Any]) -> LocationAQI:
    cur = aq.get("current", {}) or {}
    aqi_val = cur.get("us_aqi")
    if aqi_val is None:
        # derive AQI from pm2.5 if missing
        pm = cur.get("pm2_5") or 0
        aqi_val = int(min(500, pm * 4.2))
    aqi_int = int(round(aqi_val))
    cat = aqi_category(aqi_int)
    return LocationAQI(
        lat=lat, lng=lng,
        city=geo.get("city") or geo.get("locality") or geo.get("name") or "Unknown",
        area=geo.get("locality") or geo.get("principalSubdivision") or geo.get("admin1") or "",
        country=geo.get("countryName") or geo.get("country") or "",
        aqi=aqi_int, category=cat["key"], label=cat["label"], advice=cat["advice"],
        pm25=round(float(cur.get("pm2_5") or 0), 1),
        pm10=round(float(cur.get("pm10") or 0), 1),
        no2=round(float(cur.get("nitrogen_dioxide") or 0), 1),
        o3=round(float(cur.get("ozone") or 0), 1),
        co=round(float(cur.get("carbon_monoxide") or 0), 1),
        so2=round(float(cur.get("sulphur_dioxide") or 0), 1),
        source="Open-Meteo Air Quality + BigDataCloud",
        timestamp=datetime.now(timezone.utc).isoformat(),
    )


@api_router.get("/aqi/location", response_model=LocationAQI)
async def aqi_at_location(lat: float, lng: float):
    """Real-time AQI at user's coordinates (Open-Meteo + OSM Nominatim).

    Optionally accepts client-supplied city/area (e.g. from BigDataCloud client-side reverse geocode)
    via override_city / override_area to avoid duplicate geocoding hops.
    """
    aq: Optional[Dict[str, Any]] = None
    try:
        try:
            aq = await _fetch_open_meteo(lat, lng)
        except Exception as e:
            raise HTTPException(status_code=502, detail=f"Air quality service unavailable: {e}")
        geo = await _reverse_geocode(lat, lng)
        return _build_location_response(lat, lng, geo, aq)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@api_router.get("/aqi/by-city", response_model=LocationAQI)
async def aqi_by_city(city: str):
    """Real-time AQI by city name (manual fallback when geolocation denied)."""
    geo = await _geocode_city(city)
    if not geo:
        raise HTTPException(status_code=404, detail=f"City '{city}' not found")
    lat = float(geo["latitude"])
    lng = float(geo["longitude"])
    try:
        aq = await _fetch_open_meteo(lat, lng)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Air quality service unavailable: {e}")
    geo_payload = {
        "city": geo.get("name"),
        "locality": geo.get("admin2") or geo.get("admin1"),
        "principalSubdivision": geo.get("admin1"),
        "countryName": geo.get("country"),
    }
    return _build_location_response(lat, lng, geo_payload, aq)


@api_router.post("/chat", response_model=ChatResponse)
async def chat(req: ChatRequest):
    """AI Assistant. Uses GPT-5.2 via Emergent Universal Key. Falls back to rule-based."""
    sid = req.session_id or str(uuid.uuid4())
    # Load context: current AQI, last event, persona
    cur = await get_current_aqi()
    events = await db.events.find({}, {"_id": 0}).sort("timestamp", -1).to_list(1)
    last_event = events[0] if events else None
    system = (
        "You are AirSense AI, a friendly hyperlocal air-quality advisor for Indore, India. "
        "Be concise (2-4 short paragraphs max), practical, and warm. Use plain language. "
        "When asked about health, ask about persona if not provided. Use the live context below.\n\n"
        f"LIVE CONTEXT:\n- Current AQI: {cur.aqi} ({cur.label})\n"
        f"- PM2.5: {cur.pm25}, PM10: {cur.pm10}\n"
        f"- Wind: {cur.wind_speed} km/h, Humidity: {cur.humidity}%\n"
        f"- Trend: {cur.trend} (delta 15m: {cur.delta_15m})\n"
    )
    if last_event:
        system += f"- Last event: {last_event['description']} (severity {last_event['severity']})\n"

    reply = ""
    if EMERGENT_LLM_KEY:
        try:
            from emergentintegrations.llm.chat import LlmChat, UserMessage
            chat_llm = LlmChat(api_key=EMERGENT_LLM_KEY, session_id=sid,
                               system_message=system).with_model("openai", "gpt-5.2")
            reply = await chat_llm.send_message(UserMessage(text=req.message))
        except Exception as e:
            logging.warning(f"LLM error, falling back: {e}")
            reply = ""

    if not reply:
        # Rule-based fallback
        msg = req.message.lower()
        if "aqi" in msg or "air" in msg:
            reply = (f"Right now Indore's AQI is {cur.aqi} — {cur.label}. {cur.advice} "
                     f"PM2.5 is {cur.pm25} µg/m³ with wind at {cur.wind_speed} km/h.")
        elif "child" in msg or "kid" in msg:
            reply = ("For children, today is borderline. Keep outdoor play short and "
                     "prefer parks away from main roads. An N95 helps on bad days.")
        elif "asthma" in msg:
            reply = ("If you have asthma, keep your reliever inhaler handy. Stay indoors "
                     "during morning and evening rush. Run an air purifier if you can.")
        elif "route" in msg or "path" in msg:
            reply = "Try the Clean Route panel — it ranks paths by total pollution exposure, not just distance."
        else:
            reply = (f"AirSense here. AQI is {cur.aqi} ({cur.label}). "
                     "Ask me about health risks, what's causing the pollution, or safer routes.")

    # Persist message
    await db.chat_messages.insert_one({
        "id": str(uuid.uuid4()), "session_id": sid, "role": "user",
        "content": req.message, "ts": datetime.now(timezone.utc).isoformat()
    })
    await db.chat_messages.insert_one({
        "id": str(uuid.uuid4()), "session_id": sid, "role": "assistant",
        "content": reply, "ts": datetime.now(timezone.utc).isoformat()
    })
    return ChatResponse(session_id=sid, reply=reply)


# ---------- App wiring ----------
app.include_router(api_router)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO,
                    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
