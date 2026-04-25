import { ArrowDown, ArrowUp, Minus, Wind, Droplets } from "lucide-react";
import { aqiColor } from "../lib/api";

export default function LiveAQICard({ data }) {
    if (!data) return <div className="nb-card p-6 h-full">Loading…</div>;
    const c = aqiColor(data.aqi);
    const TrendIcon = data.trend === "up" ? ArrowUp : data.trend === "down" ? ArrowDown : Minus;
    return (
        <div className="nb-card p-6 h-full flex flex-col" data-testid="live-aqi-card">
            <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase tracking-[0.2em] text-[color:var(--ink-2)]">Live AQI · Indore</span>
                <span className={`aqi-chip aqi-${c.key}`} data-testid="aqi-category-chip">{data.label}</span>
            </div>
            <div className="flex items-end gap-3 mt-2">
                <div className="font-display font-black leading-none aqi-glow"
                     style={{ fontSize: "84px", color: c.text, "--glow": `${c.color}55` }}
                     data-testid="aqi-value">{data.aqi}</div>
                <div className="flex flex-col gap-1 mb-3">
                    <div className="flex items-center gap-1 text-sm font-bold"
                         style={{ color: data.trend === "up" ? "#991B1B" : data.trend === "down" ? "#065F46" : "#525252" }}>
                        <TrendIcon size={16} /> {Math.abs(data.delta_15m)} pts · 15 min
                    </div>
                    <div className="font-mono text-xs text-[color:var(--ink-2)]">{c.label}</div>
                </div>
            </div>
            <p className="mt-3 text-sm text-[color:var(--ink-2)] leading-relaxed">{data.advice}</p>
            <div className="mt-auto pt-5 grid grid-cols-4 gap-3">
                <Stat label="PM2.5" value={data.pm25} unit="µg/m³" />
                <Stat label="PM10" value={data.pm10} unit="µg/m³" />
                <Stat label="NO₂" value={data.no2} unit="ppb" />
                <Stat label="O₃" value={data.o3} unit="ppb" />
            </div>
            <div className="mt-3 flex items-center gap-4 text-xs text-[color:var(--ink-2)]">
                <span className="flex items-center gap-1"><Wind size={12} /> {data.wind_speed.toFixed(1)} km/h</span>
                <span className="flex items-center gap-1"><Droplets size={12} /> {data.humidity}%</span>
            </div>
        </div>
    );
}

function Stat({ label, value, unit }) {
    return (
        <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-[color:var(--muted)]">{label}</div>
            <div className="font-display font-bold text-lg leading-tight">{value}</div>
            <div className="text-[10px] text-[color:var(--muted)] font-mono">{unit}</div>
        </div>
    );
}
