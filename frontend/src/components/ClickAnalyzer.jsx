import { useEffect, useState } from "react";
import { useMapEvents, Popup, Marker } from "react-leaflet";
import L from "leaflet";
import { explainPoint, aqiColor } from "../lib/api";
import {
    Brain, Lightbulb, Building2, Users, Tag, X, MapPin, Sparkles, Loader2
} from "lucide-react";

const CAUSE_LABELS = {
    traffic: "Traffic congestion",
    industrial: "Industrial emissions",
    firecrackers: "Firecrackers / event burst",
    garbage_burning: "Open garbage burning",
    dust_construction: "Road & construction dust",
    cooking: "Domestic cooking emissions",
    highway_diesel: "Highway diesel exhaust",
    background: "Regional background",
};

const pinIcon = (color) => L.divIcon({
    className: "",
    iconSize: [22, 28],
    iconAnchor: [11, 26],
    html: `<div style="width:22px;height:22px;border-radius:50% 50% 50% 0;
      transform:rotate(-45deg);background:${color};border:2px solid #fff;
      box-shadow:0 2px 6px rgba(0,0,0,.35)"></div>`,
});

export default function ClickAnalyzer({ enabled = true }) {
    const [pos, setPos] = useState(null);
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(false);
    const [tab, setTab] = useState("citizen");

    useMapEvents({
        click: async (e) => {
            if (!enabled) return;
            // Ignore clicks on existing markers/popups (they bubble through)
            const tgt = e.originalEvent?.target;
            if (tgt && tgt.closest && tgt.closest(".leaflet-marker-icon")) return;
            setPos(e.latlng);
            setData(null);
            setLoading(true);
            try {
                const d = await explainPoint(e.latlng.lat, e.latlng.lng);
                setData(d);
            } catch {
                setData(null);
            } finally {
                setLoading(false);
            }
        },
    });

    useEffect(() => { setTab("citizen"); }, [pos]);

    if (!pos) return null;
    const c = data ? aqiColor(data.aqi) : aqiColor(80);

    return (
        <>
            <Marker position={pos} icon={pinIcon(c.color)}
                    interactive={false} keyboard={false} />
            <Popup position={pos} minWidth={320} maxWidth={360} closeButton={false}
                   eventHandlers={{ remove: () => setPos(null) }}>
                <div className="font-sans" data-testid="click-popup" style={{ width: 320 }}>
                    {/* Header */}
                    <div className="flex items-start justify-between gap-2">
                        <div>
                            <div className="text-[10px] font-bold uppercase tracking-[0.2em]"
                                 style={{ color: "#525252" }}>Click analysis</div>
                            <div className="flex items-center gap-1 mt-0.5 text-xs" style={{ color: "#525252" }}>
                                <MapPin size={11} /> {pos.lat.toFixed(4)}, {pos.lng.toFixed(4)}
                            </div>
                        </div>
                        <button onClick={() => setPos(null)} data-testid="close-click-popup"
                            className="p-1 rounded hover:bg-stone-100" style={{ lineHeight: 0 }}>
                            <X size={14} />
                        </button>
                    </div>

                    {loading && (
                        <div className="flex items-center gap-2 mt-3 text-sm" style={{ color: "#525252" }}>
                            <Loader2 size={14} className="animate-spin" /> Analysing this location…
                        </div>
                    )}

                    {data && (
                        <>
                            {/* AQI block */}
                            <div className="flex items-end gap-3 mt-2">
                                <div style={{ fontFamily: "Cabinet Grotesk", fontWeight: 900, fontSize: 44, lineHeight: 1, color: c.text }}
                                     data-testid="popup-aqi">{data.aqi}</div>
                                <div className="mb-1">
                                    <span className={`aqi-chip aqi-${c.key}`} style={{ fontSize: 10 }}>{data.label}</span>
                                    <div className="text-[10px] font-mono mt-1" style={{ color: "#525252" }}>
                                        near <b>{data.nearest_zone}</b> · {data.distance_km} km · {data.zone_type}
                                    </div>
                                </div>
                            </div>

                            {/* Event tag */}
                            <div className="flex items-center gap-1.5 mt-2 text-[11px] font-bold uppercase tracking-wider"
                                 style={{ color: "#171717" }}>
                                <Tag size={11} /> {data.event_tag}
                            </div>

                            {/* Cause */}
                            <div className="mt-3 rounded-lg p-3 border-2" style={{ borderColor: "#E7E5E4", background: "#FDFBF7" }}>
                                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider"
                                     style={{ color: "#525252" }}>
                                    <Brain size={11} style={{ color: "#8BA888" }} /> Most likely cause
                                </div>
                                <div className="font-display font-black text-base mt-0.5" data-testid="popup-cause"
                                     style={{ fontFamily: "Cabinet Grotesk", color: "#171717" }}>
                                    {CAUSE_LABELS[data.primary_cause] || data.primary_cause}
                                </div>
                                <div className="text-xs mt-1" style={{ color: "#525252" }}>
                                    {data.causes[0]?.reason}
                                </div>
                                <div className="mt-2 flex items-center gap-2">
                                    <div style={{ flex: 1, height: 6, borderRadius: 999, background: "#f5f5f4", overflow: "hidden" }}>
                                        <div style={{ width: `${data.causes[0]?.confidence || 0}%`, height: "100%", background: "#8BA888" }} />
                                    </div>
                                    <span className="font-mono text-[11px] font-bold">{data.causes[0]?.confidence}%</span>
                                </div>
                                {data.causes.length > 1 && (
                                    <div className="mt-2 flex gap-1.5 flex-wrap">
                                        {data.causes.slice(1).map((cc) => (
                                            <span key={cc.cause}
                                                className="text-[10px] font-bold px-2 py-0.5 rounded-full border"
                                                style={{ borderColor: "#E7E5E4", color: "#525252" }}>
                                                + {CAUSE_LABELS[cc.cause] || cc.cause} · {cc.confidence}%
                                            </span>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Solutions tabs */}
                            <div className="mt-3">
                                <div className="flex gap-1.5">
                                    <TabBtn active={tab === "citizen"} onClick={() => setTab("citizen")}
                                            label="For you" Icon={Users} testid="tab-citizen" />
                                    <TabBtn active={tab === "authority"} onClick={() => setTab("authority")}
                                            label="For authority" Icon={Building2} testid="tab-authority" />
                                </div>
                                <ul className="mt-2 space-y-1.5" data-testid="popup-actions">
                                    {(tab === "citizen" ? data.citizen_actions : data.authority_actions).map((a) => (
                                        <li key={a} className="text-[12px] flex gap-2"
                                            style={{ color: "#171717" }}>
                                            <Lightbulb size={12} className="mt-0.5 shrink-0" style={{ color: "#FB923C" }} />
                                            <span>{a}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>

                            <div className="mt-3 flex items-start gap-1.5 text-[10px]" style={{ color: "#A3A3A3" }}>
                                <Sparkles size={10} className="mt-0.5 shrink-0" />
                                <span>{data.disclaimer}</span>
                            </div>
                        </>
                    )}
                </div>
            </Popup>
        </>
    );
}

function TabBtn({ active, onClick, label, Icon, testid }) {
    return (
        <button onClick={onClick} data-testid={testid}
            className="px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 border-2 transition-all"
            style={active
                ? { background: "#171717", color: "#fff", borderColor: "#171717" }
                : { background: "#fff", color: "#171717", borderColor: "#E7E5E4" }}>
            <Icon size={11} /> {label}
        </button>
    );
}
