import { Brain, TrendingUp } from "lucide-react";

export default function SourcePrediction({ event }) {
    const e = event;
    return (
        <div className="nb-card p-5 h-full" data-testid="source-prediction-card">
            <div className="flex items-center gap-2">
                <Brain size={16} style={{ color: "var(--sage)" }} />
                <span className="text-xs font-bold uppercase tracking-[0.2em] text-[color:var(--ink-2)]">Source Prediction</span>
            </div>
            {!e ? (
                <div className="mt-4">
                    <div className="font-display font-bold text-lg leading-tight">No active spike</div>
                    <p className="text-sm text-[color:var(--ink-2)] mt-2">
                        When pollution rises sharply, our engine attributes it to traffic, construction, industrial output, or weather inversion.
                    </p>
                </div>
            ) : (
                <div className="mt-3">
                    <div className="text-xs text-[color:var(--muted)] font-mono mb-1">Most likely cause</div>
                    <div className="font-display font-black text-2xl tracking-tight leading-tight">{e.source}</div>
                    <div className="mt-2 text-sm text-[color:var(--ink-2)]">{e.zone} · severity <b>{e.severity}</b></div>
                    <div className="mt-4">
                        <div className="flex items-center justify-between text-xs mb-1">
                            <span className="font-bold uppercase tracking-wider text-[color:var(--muted)]">Confidence</span>
                            <span className="font-mono font-bold">{e.confidence}%</span>
                        </div>
                        <div className="h-2 rounded-full bg-stone-100 overflow-hidden">
                            <div className="h-full rounded-full"
                                 style={{ width: `${e.confidence}%`, background: "var(--sage)" }} />
                        </div>
                    </div>
                    <div className="mt-4 flex items-center gap-2 text-xs text-[color:var(--ink-2)]">
                        <TrendingUp size={13} /> Multi-factor model: time of day, wind, area type, historical pattern.
                    </div>
                </div>
            )}
        </div>
    );
}
