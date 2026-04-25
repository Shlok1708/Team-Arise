import { AlertCircle, Clock, MapPin } from "lucide-react";
import { aqiColor } from "../lib/api";

export default function EventsTimeline({ events = [] }) {
    return (
        <div className="nb-card p-5 h-full flex flex-col" data-testid="events-timeline-card">
            <div className="flex items-center justify-between">
                <div>
                    <div className="text-xs font-bold uppercase tracking-[0.2em] text-[color:var(--ink-2)]">Event History</div>
                    <div className="font-display font-bold text-lg">Detected pollution events</div>
                </div>
                <span className="aqi-chip aqi-red" style={{ fontSize: 11 }}>
                    <AlertCircle size={11} /> {events.length}
                </span>
            </div>
            <div className="mt-4 space-y-3 overflow-y-auto pr-1" style={{ maxHeight: 320 }}>
                {events.length === 0 && (
                    <div className="text-sm text-[color:var(--muted)] py-6 text-center">
                        No events yet. Click <span className="font-bold">Simulate Spike</span> to trigger one.
                    </div>
                )}
                {events.map((e) => {
                    const c = aqiColor(e.aqi);
                    const t = new Date(e.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
                    return (
                        <div key={e.id} className="nb-card-flat p-3 flex gap-3" data-testid="event-row">
                            <div className="w-1.5 rounded-full" style={{ background: c.color }} />
                            <div className="flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-display font-bold">{e.zone}</span>
                                    <span className={`aqi-chip aqi-${c.key}`} style={{ fontSize: 10 }}>AQI {e.aqi}</span>
                                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded"
                                          style={{ background: "#171717", color: "#fff" }}>
                                        {e.severity}
                                    </span>
                                </div>
                                <div className="text-sm text-[color:var(--ink-2)] mt-1">{e.description}</div>
                                <div className="flex items-center gap-3 mt-1.5 text-[11px] text-[color:var(--muted)] font-mono">
                                    <span className="flex items-center gap-1"><Clock size={10} /> {t}</span>
                                    <span className="flex items-center gap-1"><MapPin size={10} /> {e.lat.toFixed(3)}, {e.lng.toFixed(3)}</span>
                                    <span>conf {e.confidence}%</span>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
