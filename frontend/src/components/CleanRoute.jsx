import { useEffect, useState } from "react";
import { getZones, getRoute, aqiColor } from "../lib/api";
import { Navigation, ArrowRight, Star } from "lucide-react";

export default function CleanRoute({ onRoutes, onFocus }) {
    const [zones, setZones] = useState([]);
    const [from, setFrom] = useState("");
    const [to, setTo] = useState("");
    const [paths, setPaths] = useState([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        getZones().then((zs) => {
            setZones(zs);
            if (zs.length >= 2) { setFrom(zs[0].name); setTo(zs[3]?.name || zs[1].name); }
        });
    }, []);

    const compute = async () => {
        if (!from || !to || from === to) return;
        setLoading(true);
        try {
            const data = await getRoute(from, to);
            setPaths(data.paths);
            onRoutes && onRoutes(data.paths);
            const src = zones.find(z => z.name === from);
            if (src) onFocus && onFocus([src.lat, src.lng]);
        } finally { setLoading(false); }
    };

    return (
        <div className="nb-card p-5 h-full" data-testid="route-card">
            <div className="flex items-center gap-2">
                <Navigation size={16} style={{ color: "var(--sage)" }} />
                <span className="text-xs font-bold uppercase tracking-[0.2em] text-[color:var(--ink-2)]">Clean Route</span>
            </div>
            <div className="font-display font-bold text-lg mt-1">Lowest pollution path</div>

            <div className="mt-3 grid grid-cols-2 gap-2">
                <select data-testid="route-from-select"
                    className="border-2 border-stone-200 rounded-lg px-2 py-2 text-sm font-medium bg-white"
                    value={from} onChange={(e) => setFrom(e.target.value)}>
                    {zones.map(z => <option key={z.name} value={z.name}>{z.name}</option>)}
                </select>
                <select data-testid="route-to-select"
                    className="border-2 border-stone-200 rounded-lg px-2 py-2 text-sm font-medium bg-white"
                    value={to} onChange={(e) => setTo(e.target.value)}>
                    {zones.map(z => <option key={z.name} value={z.name}>{z.name}</option>)}
                </select>
            </div>
            <button data-testid="route-compute-btn"
                onClick={compute}
                className="mt-3 w-full px-4 py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all hover:-translate-y-0.5"
                style={{ background: "var(--sage)", color: "#fff", boxShadow: "3px 3px 0 var(--sage-light)" }}>
                {loading ? "Computing…" : <>Find clean route <ArrowRight size={14} /></>}
            </button>

            <div className="mt-4 space-y-2">
                {paths.map((p) => {
                    const c = aqiColor(p.avg_aqi);
                    return (
                        <div key={p.name} className="nb-card-flat p-3 flex items-center gap-3"
                             data-testid={`route-option-${p.name.replace(/\s+/g, '-').toLowerCase()}`}>
                            <div className="w-2 h-10 rounded-full"
                                 style={{ background: p.is_recommended ? "#10B981" : "#94A3B8" }} />
                            <div className="flex-1">
                                <div className="flex items-center gap-2">
                                    <span className="font-display font-bold">{p.name}</span>
                                    {p.is_recommended && (
                                        <span className="aqi-chip aqi-green" style={{ fontSize: 10 }}>
                                            <Star size={9} /> best
                                        </span>
                                    )}
                                </div>
                                <div className="text-xs text-[color:var(--ink-2)] font-mono mt-0.5">
                                    {p.distance_km} km · avg AQI <b style={{ color: c.text }}>{p.avg_aqi}</b> · max {p.max_aqi}
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
