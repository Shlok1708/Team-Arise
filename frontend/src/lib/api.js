import axios from "axios";

const BASE = process.env.REACT_APP_BACKEND_URL;
export const API = `${BASE}/api`;

export const getCurrent = () => axios.get(`${API}/aqi/current`).then(r => r.data);
export const getSensors = (zoom = 13) => axios.get(`${API}/aqi/sensors`, { params: { zoom } }).then(r => r.data);
export const getEvents = () => axios.get(`${API}/events`).then(r => r.data);
export const simulateSpike = () => axios.post(`${API}/events/simulate`).then(r => r.data);
export const clearEvents = () => axios.post(`${API}/events/clear`).then(r => r.data);
export const getPredict = (horizon = 30) => axios.get(`${API}/predict`, { params: { horizon } }).then(r => r.data);
export const getZones = () => axios.get(`${API}/zones`).then(r => r.data);
export const getRoute = (from_zone, to_zone) =>
    axios.post(`${API}/route`, { from_zone, to_zone }).then(r => r.data);
export const runSimulate = (traffic_reduction_pct, wind_increase_pct) =>
    axios.post(`${API}/simulate`, { traffic_reduction_pct, wind_increase_pct }).then(r => r.data);
export const getHotspots = () => axios.get(`${API}/authority/hotspots`).then(r => r.data);
export const getHealth = (persona, aqi) =>
    axios.post(`${API}/health`, { persona, aqi }).then(r => r.data);
export const sendChat = (session_id, message) =>
    axios.post(`${API}/chat`, { session_id, message }).then(r => r.data);

export const getLocationAQI = (lat, lng) =>
    axios.get(`${API}/aqi/location`, { params: { lat, lng } }).then(r => r.data);
export const getCityAQI = (city) =>
    axios.get(`${API}/aqi/by-city`, { params: { city } }).then(r => r.data);
export const explainPoint = (lat, lng) =>
    axios.get(`${API}/explain`, { params: { lat, lng } }).then(r => r.data);

export const aqiColor = (aqi) => {
    if (aqi <= 50) return { key: "green", color: "#34D399", bg: "#D1FAE5", text: "#065F46", label: "Good" };
    if (aqi <= 100) return { key: "yellow", color: "#FACC15", bg: "#FEF9C3", text: "#854D0E", label: "Moderate" };
    if (aqi <= 150) return { key: "orange", color: "#FB923C", bg: "#FFEDD5", text: "#9A3412", label: "Unhealthy (S)" };
    if (aqi <= 200) return { key: "red", color: "#F87171", bg: "#FEE2E2", text: "#991B1B", label: "Unhealthy" };
    return { key: "purple", color: "#C084FC", bg: "#F3E8FF", text: "#5B21B6", label: "Hazardous" };
};
