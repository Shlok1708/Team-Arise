import { useEffect, useState } from "react";
import { Slider } from "../components/ui/slider";
import { runSimulate } from "../lib/api";
import { Wind, Car, Sparkles } from "lucide-react";

export default function WhatIf() {
    const [traffic, setTraffic] = useState(30);
    const [wind, setWind] = useState(20);
    const [result, setResult] = useState(null);

    useEffect(() => {
        const t = setTimeout(() => {
            runSimulate(traffic, wind).then(setResult).catch(() => {});
        }, 250);
        return () => clearTimeout(t);
    }, [traffic, wind]);

    return (
        <div className="nb-card p-5 h-full" data-testid="whatif-card">
            <div className="flex items-center gap-2">
                <Sparkles size={16} style={{ color: "var(--sage)" }} />
                <span className="text-xs font-bold uppercase tracking-[0.2em] text-[color:var(--ink-2)]">What-If Simulation</span>
            </div>
            <div className="font-display font-bold text-lg mt-1">Adjust the city, see the air change</div>

            <div className="mt-5 space-y-5">
                <div>
                    <div className="flex items-center justify-between text-sm mb-1.5">
                        <span className="flex items-center gap-1.5 font-medium"><Car size={13} /> Traffic reduction</span>
                        <span className="font-mono font-bold">{traffic}%</span>
                    </div>
                    <Slider value={[traffic]} max={80} step={5} onValueChange={(v) => setTraffic(v[0])}
                            data-testid="traffic-slider" />
                </div>
                <div>
                    <div className="flex items-center justify-between text-sm mb-1.5">
                        <span className="flex items-center gap-1.5 font-medium"><Wind size={13} /> Wind increase</span>
                        <span className="font-mono font-bold">+{wind}%</span>
                    </div>
                    <Slider value={[wind]} max={100} step={5} onValueChange={(v) => setWind(v[0])}
                            data-testid="wind-slider" />
                </div>
            </div>

            {result && (
                <div className="mt-5 grid grid-cols-3 gap-3 items-center" data-testid="whatif-result">
                    <div className="text-center nb-card-flat p-3">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[color:var(--muted)]">Before</div>
                        <div className="font-display font-bold text-2xl">{result.before_aqi}</div>
                    </div>
                    <div className="text-center">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[color:var(--muted)]">Δ</div>
                        <div className="font-display font-black text-2xl"
                             style={{ color: result.delta > 0 ? "#065F46" : "#991B1B" }}>
                            {result.delta > 0 ? "−" : "+"}{Math.abs(result.delta)}
                        </div>
                        <div className="text-[10px] font-mono text-[color:var(--muted)]">{result.improvement_pct}%</div>
                    </div>
                    <div className="text-center nb-card-flat p-3" style={{ background: "var(--sage-light)" }}>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[color:var(--muted)]">After</div>
                        <div className="font-display font-bold text-2xl">{result.after_aqi}</div>
                    </div>
                    <div className="col-span-3 text-sm text-[color:var(--ink-2)]">{result.summary}</div>
                </div>
            )}
        </div>
    );
}
