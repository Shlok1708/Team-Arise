"""AirSense AI backend tests."""
import os
import requests
import pytest

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://pollution-intel-1.preview.emergentagent.com').rstrip('/')
API = f"{BASE_URL}/api"


@pytest.fixture(scope="module")
def session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


# Health
def test_root(session):
    r = session.get(f"{API}/")
    assert r.status_code == 200
    assert r.json().get("city") == "Indore"


# AQI Current
def test_aqi_current(session):
    r = session.get(f"{API}/aqi/current")
    assert r.status_code == 200
    d = r.json()
    for k in ["aqi", "label", "advice", "pm25", "pm10", "no2", "o3", "wind_speed", "humidity", "location"]:
        assert k in d, f"missing {k}"
    assert d["location"] == "Indore, MP"


# Sensors
def test_aqi_sensors(session):
    r = session.get(f"{API}/aqi/sensors?zoom=13")
    assert r.status_code == 200
    arr = r.json()
    assert isinstance(arr, list)
    assert 200 <= len(arr) <= 400, f"got {len(arr)} sensors"
    s = arr[0]
    for k in ["id", "lat", "lng", "aqi", "category", "trend"]:
        assert k in s


# Zones
def test_zones(session):
    r = session.get(f"{API}/zones")
    assert r.status_code == 200
    names = [z["name"] for z in r.json()]
    for expected in ["Vijay Nagar", "Rajwada", "Palasia", "Sanwer Road", "Bhanwarkuan",
                     "Bicholi Mardana", "Annapurna", "MR-10"]:
        assert expected in names


# Events: clear, simulate, list
def test_events_flow(session):
    rc = session.post(f"{API}/events/clear")
    assert rc.status_code == 200
    rs = session.post(f"{API}/events/simulate")
    assert rs.status_code == 200
    ev = rs.json()
    assert "_id" not in ev
    for k in ["id", "zone", "aqi", "source", "severity", "confidence", "lat", "lng"]:
        assert k in ev
    rl = session.get(f"{API}/events")
    assert rl.status_code == 200
    arr = rl.json()
    assert len(arr) >= 1
    assert "_id" not in arr[0]
    # Sorted desc - add another
    session.post(f"{API}/events/simulate")
    arr2 = session.get(f"{API}/events").json()
    assert arr2[0]["timestamp"] >= arr2[-1]["timestamp"]
    # clear
    session.post(f"{API}/events/clear")
    arr3 = session.get(f"{API}/events").json()
    assert arr3 == []


# Predict
def test_predict(session):
    r = session.get(f"{API}/predict?horizon=30")
    assert r.status_code == 200
    d = r.json()
    assert "points" in d and "confidence" in d and "current" in d
    assert 14 <= len(d["points"]) <= 18, f"got {len(d['points'])} points"
    p0 = d["points"][0]
    for k in ["minute", "aqi", "lower", "upper"]:
        assert k in p0


# Route
def test_route_valid(session):
    r = session.post(f"{API}/route", json={"from_zone": "Vijay Nagar", "to_zone": "Rajwada"})
    assert r.status_code == 200
    paths = r.json()["paths"]
    assert len(paths) == 3
    rec = [p for p in paths if p["is_recommended"]]
    assert len(rec) == 1


def test_route_invalid_zone(session):
    r = session.post(f"{API}/route", json={"from_zone": "Foo", "to_zone": "Rajwada"})
    assert r.status_code == 400


# Simulate (what-if)
def test_simulate(session):
    r = session.post(f"{API}/simulate", json={"traffic_reduction_pct": 50, "wind_increase_pct": 30})
    assert r.status_code == 200
    d = r.json()
    for k in ["before_aqi", "after_aqi", "delta", "improvement_pct", "summary"]:
        assert k in d


# Health personas
@pytest.mark.parametrize("persona", ["normal", "child", "asthma", "elderly", "athlete"])
def test_health_personas(session, persona):
    r = session.post(f"{API}/health", json={"persona": persona})
    assert r.status_code == 200
    d = r.json()
    assert d["persona"] == persona
    assert d["risk_level"] in ["Low", "Moderate", "High", "Very High"]
    assert isinstance(d["advice"], list) and len(d["advice"]) > 0
    assert isinstance(d["activities"], dict)


# Authority hotspots
def test_hotspots(session):
    r = session.get(f"{API}/authority/hotspots")
    assert r.status_code == 200
    arr = r.json()
    assert len(arr) == 5
    for h in arr:
        for k in ["zone", "lat", "lng", "aqi", "events_today", "dominant_source"]:
            assert k in h


# Chat - GPT-5.2 with multi-turn
def test_chat_basic(session):
    r = session.post(f"{API}/chat", json={"message": "What is the current AQI?"}, timeout=60)
    assert r.status_code == 200
    d = r.json()
    assert "session_id" in d and "reply" in d
    assert len(d["reply"]) > 0


def test_chat_multiturn(session):
    r1 = session.post(f"{API}/chat", json={"message": "I have asthma."}, timeout=60)
    sid = r1.json()["session_id"]
    r2 = session.post(f"{API}/chat", json={"session_id": sid, "message": "What should I do today?"}, timeout=60)
    assert r2.status_code == 200
    assert r2.json()["session_id"] == sid
    assert len(r2.json()["reply"]) > 0
