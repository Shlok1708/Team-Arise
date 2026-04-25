import { useEffect, useState } from "react";
import { getHotspots, aqiColor } from "../lib/api";
import { Building2, Flame } from "lucide-react";

export default function AuthorityDashboard({ tick, onFocus }) {
    const [items, setItems] = useState([]);
    useEffect(() => { getHotspots().then(setItems).catch(() => {}); }, [tick]);

    return (
        <div className="nb-card p-5 h-full" data-testid="authority-card">
            <div className="flex items-center gap-2">
                <Building2 size={16} style={{ color: "#171717" }} />
                <span className="text-xs font-bold uppercase tracking-[0.2em] text-[color:var(--ink-2)]">Authority Dashboard</span>
            </div>
            <div className="font-display font-bold text-lg mt-1 flex items-center gap-2">
                <Flame size={18} style={{ color: "#F87171" }} /> Top 5 hotspots today
            </div>

            <div className="mt-4 space-y-2">
                {items.map((h, i) => {
                    const c = aqiColor(h.aqi);
                    return (
                        <button key={h.zone}
                            onClick={() => onFocus && onFocus([h.lat, h.lng])}
                            data-testid={`hotspot-${i}`}
                            className="w-full text-left nb-card-flat p-3 flex items-center gap-3 transition-all hover:-translate-y-0.5">
                            <div className="font-display font-black text-2xl text-[color:var(--muted)] w-6">{i + 1}</div>
                            <div className="flex-1">
                                <div className="flex items-center gap-2">
                                    <span className="font-display font-bold">{h.zone}</span>
                                    <span className={`aqi-chip aqi-${c.key}`} style={{ fontSize: 10 }}>AQI {h.aqi}</span>
                                </div>
                                <div className="text-xs text-[color:var(--ink-2)] mt-0.5">
                                    {h.dominant_source} · {h.events_today} events today
                                </div>
                            </div>
                            <div className="w-16 h-2 rounded-full bg-stone-100 overflow-hidden">
                                <div className="h-full rounded-full"
                                     style={{ width: `${Math.min(100, h.aqi / 3)}%`, background: c.color }} />
                            </div>
                        </button>
                    );
                })}
                {items.length === 0 && (
                    <div className="text-sm text-[color:var(--muted)] py-6 text-center">Loading hotspots…</div>
                )}
            </div>
        </div>
    );
}
