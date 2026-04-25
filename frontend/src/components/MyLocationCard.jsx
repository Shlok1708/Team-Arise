import { useEffect, useRef, useState } from "react";
import { MapPin, Loader2, Locate, Search, RefreshCw, Wind, Droplets, AlertCircle } from "lucide-react";
import { aqiColor, getLocationAQI, getCityAQI } from "../lib/api";

const REFRESH_MS = 3 * 60 * 1000; // 3 minutes

export default function MyLocationCard() {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [showCityInput, setShowCityInput] = useState(false);
    const [city, setCity] = useState("");
    const [mode, setMode] = useState(null); // 'geo' | 'city'
    const lastCoords = useRef(null);
    const lastCity = useRef(null);
    const timerRef = useRef(null);

    const armRefresh = () => {
        if (timerRef.current) clearInterval(timerRef.current);
        timerRef.current = setInterval(() => {
            if (mode === "geo" && lastCoords.current) {
                fetchByCoords(lastCoords.current.lat, lastCoords.current.lng, true);
            } else if (mode === "city" && lastCity.current) {
                fetchByCity(lastCity.current, true);
            }
        }, REFRESH_MS);
    };

    useEffect(() => () => timerRef.current && clearInterval(timerRef.current), []);
    useEffect(() => { armRefresh(); /* eslint-disable-next-line */ }, [mode]);

    const fetchByCoords = async (lat, lng, silent = false) => {
        if (!silent) setLoading(true);
        setError("");
        try {
            const d = await getLocationAQI(lat, lng);
            setData(d);
            setMode("geo");
            lastCoords.current = { lat, lng };
        } catch (e) {
            setError(e?.response?.data?.detail || "Failed to fetch air quality data.");
        } finally {
            setLoading(false);
        }
    };

    const fetchByCity = async (cityName, silent = false) => {
        if (!silent) setLoading(true);
        setError("");
        try {
            const d = await getCityAQI(cityName);
            setData(d);
            setMode("city");
            lastCity.current = cityName;
            setShowCityInput(false);
        } catch (e) {
            setError(e?.response?.data?.detail || "City not found. Try another name.");
        } finally {
            setLoading(false);
        }
    };

    const useMyLocation = () => {
        if (!navigator.geolocation) {
            setError("Geolocation is not supported by your browser.");
            setShowCityInput(true);
            return;
        }
        setLoading(true);
        setError("");
        navigator.geolocation.getCurrentPosition(
            (pos) => fetchByCoords(pos.coords.latitude, pos.coords.longitude),
            (err) => {
                setLoading(false);
                setShowCityInput(true);
                setError(err.code === 1 ? "Location permission denied. Search by city instead." :
                    "Couldn't get your location. Search by city instead.");
            },
            { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
        );
    };

    const refresh = () => {
        if (mode === "geo" && lastCoords.current) {
            fetchByCoords(lastCoords.current.lat, lastCoords.current.lng);
        } else if (mode === "city" && lastCity.current) {
            fetchByCity(lastCity.current);
        }
    };

    // Empty state (no data yet)
    if (!data && !loading) {
        return (
            <div className="glass-card p-6 stagger-in" data-testid="my-location-card">
                <div className="flex items-center gap-3 flex-wrap">
                    <div className="w-12 h-12 rounded-xl flex items-center justify-center"
                         style={{ background: "var(--sage-light)" }}>
                        <MapPin size={22} style={{ color: "#2f5731" }} />
                    </div>
                    <div className="flex-1 min-w-[200px]">
                        <div className="text-xs font-bold uppercase tracking-[0.2em] text-[color:var(--ink-2)]">Your air, right now</div>
                        <div className="font-display font-bold text-xl">Get real-time AQI for your location</div>
                    </div>
                    <button data-testid="use-my-location-btn"
                        onClick={useMyLocation}
                        className="px-5 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 transition-all hover:-translate-y-0.5"
                        style={{ background: "var(--sage)", color: "#fff", boxShadow: "3px 3px 0 var(--sage-light)" }}>
                        <Locate size={15} /> Use My Location
                    </button>
                    <button data-testid="search-city-btn"
                        onClick={() => { setShowCityInput(v => !v); setError(""); }}
                        className="px-4 py-2.5 rounded-xl text-sm font-medium border-2 border-stone-200 hover:border-stone-300 flex items-center gap-2">
                        <Search size={14} /> Search city
                    </button>
                </div>
                {showCityInput && (
                    <div className="mt-4 flex gap-2" data-testid="city-input-row">
                        <input
                            data-testid="city-input"
                            value={city}
                            onChange={(e) => setCity(e.target.value)}
                            onKeyDown={(e) => e.key === "Enter" && city.trim() && fetchByCity(city.trim())}
                            placeholder="Enter a city, e.g. Mumbai, London, Tokyo"
                            className="flex-1 border-2 border-stone-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-stone-400" />
                        <button
                            data-testid="city-search-submit"
                            onClick={() => city.trim() && fetchByCity(city.trim())}
                            className="px-4 py-2.5 rounded-lg text-sm font-bold"
                            style={{ background: "#171717", color: "#fff" }}>
                            Search
                        </button>
                    </div>
                )}
                {error && (
                    <div className="mt-3 flex items-start gap-2 text-sm text-[color:#991B1B]" data-testid="my-location-error">
                        <AlertCircle size={14} className="mt-0.5 shrink-0" />
                        <span>{error}</span>
                    </div>
                )}
            </div>
        );
    }

    // Loading state
    if (loading && !data) {
        return (
            <div className="glass-card p-6 stagger-in" data-testid="my-location-loading">
                <div className="flex items-center gap-3">
                    <Loader2 size={22} className="animate-spin" style={{ color: "var(--sage)" }} />
                    <div>
                        <div className="text-xs font-bold uppercase tracking-[0.2em] text-[color:var(--ink-2)]">Fetching</div>
                        <div className="font-display font-bold text-lg">Detecting your location & live air…</div>
                    </div>
                </div>
            </div>
        );
    }

    // Loaded
    const c = aqiColor(data.aqi);
    const placeName = [data.city, data.area, data.country].filter(Boolean)
        .filter((v, i, a) => a.indexOf(v) === i).slice(0, 2).join(", ");

    return (
        <div className="glass-card p-6 stagger-in" data-testid="my-location-card">
            <div className="flex items-stretch gap-6 flex-wrap">
                {/* Left: location + AQI big number */}
                <div className="flex-1 min-w-[260px]">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[color:var(--ink-2)]">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        Your live air · real data
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                        <MapPin size={16} style={{ color: c.text }} />
                        <div className="font-display font-bold text-lg leading-tight" data-testid="my-location-place">
                            {placeName || "Your location"}
                        </div>
                    </div>
                    <div className="flex items-end gap-4 mt-2">
                        <div className="font-display font-black leading-none aqi-glow"
                             style={{ fontSize: "76px", color: c.text, "--glow": `${c.color}55` }}
                             data-testid="my-location-aqi">{data.aqi}</div>
                        <div className="mb-3">
                            <span className={`aqi-chip aqi-${c.key}`} data-testid="my-location-category">{data.label}</span>
                            <div className="text-xs font-mono text-[color:var(--ink-2)] mt-2">US AQI · {data.source}</div>
                        </div>
                    </div>
                    <p className="mt-2 text-sm text-[color:var(--ink-2)] max-w-md">{data.advice}</p>
                </div>

                {/* Right: pollutants + actions */}
                <div className="flex flex-col gap-3 min-w-[260px]">
                    <div className="grid grid-cols-2 gap-2">
                        <Pill label="PM2.5" value={data.pm25} unit="µg/m³" />
                        <Pill label="PM10" value={data.pm10} unit="µg/m³" />
                        <Pill label="NO₂" value={data.no2} unit="µg/m³" />
                        <Pill label="O₃" value={data.o3} unit="µg/m³" />
                    </div>
                    <div className="flex items-center gap-2">
                        <button data-testid="refresh-location-btn"
                            onClick={refresh}
                            disabled={loading}
                            className="flex-1 px-3 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-2 border-2 border-stone-200 hover:bg-stone-50 transition-all">
                            <RefreshCw size={12} className={loading ? "animate-spin" : ""} /> Refresh
                        </button>
                        <button data-testid="change-location-btn"
                            onClick={() => { setData(null); setShowCityInput(false); setMode(null); }}
                            className="flex-1 px-3 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-2 border-2 border-stone-200 hover:bg-stone-50 transition-all">
                            <Locate size={12} /> Change
                        </button>
                    </div>
                    <div className="text-[10px] font-mono text-[color:var(--muted)] text-right">
                        auto refresh · 3 min · last {new Date(data.timestamp).toLocaleTimeString()}
                    </div>
                </div>
            </div>
        </div>
    );
}

function Pill({ label, value, unit }) {
    return (
        <div className="rounded-lg px-3 py-2 border-2 border-stone-200 bg-[color:var(--bone)]">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[color:var(--muted)]">{label}</div>
            <div className="font-display font-bold text-base leading-tight">{value}</div>
            <div className="text-[10px] text-[color:var(--muted)] font-mono">{unit}</div>
        </div>
    );
}
