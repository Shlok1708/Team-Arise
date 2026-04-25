import { useEffect, useState } from "react";
import { getHealth } from "../lib/api";
import { Heart, Check } from "lucide-react";

const PERSONAS = [
    { key: "normal", label: "Normal" },
    { key: "child", label: "Child" },
    { key: "asthma", label: "Asthma" },
    { key: "elderly", label: "Elderly" },
    { key: "athlete", label: "Athlete" },
];

const ACT_COLORS = {
    "OK": { bg: "#D1FAE5", text: "#065F46" },
    "Limit": { bg: "#FEF9C3", text: "#854D0E" },
    "Avoid": { bg: "#FEE2E2", text: "#991B1B" },
    "Indoor only": { bg: "#FFEDD5", text: "#9A3412" },
    "Closed": { bg: "#F3E8FF", text: "#5B21B6" },
    "Closed during rush": { bg: "#FEF9C3", text: "#854D0E" },
    "Short outings": { bg: "#FEF9C3", text: "#854D0E" },
};

export default function HealthRisk({ aqi }) {
    const [persona, setPersona] = useState("normal");
    const [data, setData] = useState(null);

    useEffect(() => {
        getHealth(persona, aqi).then(setData).catch(() => {});
    }, [persona, aqi]);

    return (
        <div className="nb-card p-5 h-full" data-testid="health-risk-card">
            <div className="flex items-center gap-2">
                <Heart size={16} style={{ color: "#F87171" }} />
                <span className="text-xs font-bold uppercase tracking-[0.2em] text-[color:var(--ink-2)]">Health Risk</span>
            </div>
            <div className="font-display font-bold text-lg mt-1">Personalized risk profile</div>

            <div className="mt-3 flex flex-wrap gap-1.5">
                {PERSONAS.map(p => (
                    <button key={p.key}
                        data-testid={`persona-${p.key}`}
                        onClick={() => setPersona(p.key)}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold transition-all border-2"
                        style={persona === p.key
                            ? { background: "#171717", color: "#fff", borderColor: "#171717" }
                            : { background: "#fff", color: "#171717", borderColor: "var(--stone-200)" }}>
                        {p.label}
                    </button>
                ))}
            </div>

            {data && (
                <div className="mt-4">
                    <div className="flex items-baseline gap-3">
                        <div className="font-display font-black text-3xl">{data.risk_level}</div>
                        <div className="font-mono text-xs text-[color:var(--ink-2)]">risk score {data.risk_score}/100</div>
                    </div>
                    <div className="mt-2 h-2 rounded-full bg-stone-100 overflow-hidden">
                        <div className="h-full rounded-full"
                             style={{
                                 width: `${data.risk_score}%`,
                                 background: data.risk_score < 25 ? "#34D399" :
                                             data.risk_score < 50 ? "#FACC15" :
                                             data.risk_score < 75 ? "#FB923C" : "#F87171"
                             }} />
                    </div>

                    <ul className="mt-4 space-y-1.5">
                        {data.advice.slice(0, 4).map((a, i) => (
                            <li key={i} className="text-sm text-[color:var(--ink-2)] flex gap-2">
                                <Check size={14} className="shrink-0 mt-0.5" style={{ color: "var(--sage)" }} />
                                <span>{a}</span>
                            </li>
                        ))}
                    </ul>

                    <div className="mt-4 grid grid-cols-2 gap-2">
                        {Object.entries(data.activities).map(([k, v]) => {
                            const cs = ACT_COLORS[v] || { bg: "#f5f5f4", text: "#525252" };
                            return (
                                <div key={k} className="flex items-center justify-between rounded-lg px-3 py-2 text-xs"
                                     style={{ background: cs.bg, color: cs.text }}>
                                    <span className="font-medium capitalize">{k.replace("_", " ")}</span>
                                    <span className="font-bold">{v}</span>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}
