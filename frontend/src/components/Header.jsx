import { Wind, MapPin, Sparkles, Zap } from "lucide-react";

export default function Header({ onSimulate, onClearAll }) {
    return (
        <header className="glass-nav sticky top-0 z-50" data-testid="app-header">
            <div className="max-w-[1600px] mx-auto px-6 py-4 flex items-center gap-6">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center"
                         style={{ background: "var(--sage)", boxShadow: "3px 3px 0 var(--sage-light)" }}>
                        <Wind size={20} color="#fff" strokeWidth={2.5} />
                    </div>
                    <div>
                        <div className="font-display font-black text-xl tracking-tight leading-none">
                            AirSense<span style={{ color: "var(--sage)" }}>.ai</span>
                        </div>
                        <div className="text-xs text-[color:var(--ink-2)] flex items-center gap-1 mt-0.5">
                            <MapPin size={11} /> Indore, MP · Hyperlocal Intelligence
                        </div>
                    </div>
                </div>

                <div className="flex-1" />

                <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full"
                     style={{ background: "var(--sage-light)", color: "#2f5731" }}>
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-xs font-bold uppercase tracking-widest">Live</span>
                </div>

                <button
                    data-testid="simulate-spike-btn"
                    onClick={onSimulate}
                    className="px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition-all hover:-translate-y-0.5"
                    style={{ background: "#171717", color: "#fff", boxShadow: "3px 3px 0 var(--stone-300)" }}>
                    <Zap size={15} /> Simulate Spike
                </button>
                <button
                    data-testid="clear-events-btn"
                    onClick={onClearAll}
                    className="px-3 py-2 rounded-xl text-sm font-medium border-2 border-stone-200 hover:border-stone-300 transition-all">
                    Reset
                </button>
                <div className="hidden lg:flex items-center gap-1.5 text-xs text-[color:var(--ink-2)] font-medium">
                    <Sparkles size={13} style={{ color: "var(--sage)" }} /> AI by GPT-5.2
                </div>
            </div>
        </header>
    );
}
