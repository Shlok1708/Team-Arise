import { useEffect, useRef, useState } from "react";
import { MapContainer, TileLayer, CircleMarker, Tooltip, Polyline, Marker, useMap } from "react-leaflet";
import L from "leaflet";
import { aqiColor, getZones } from "../lib/api";
import HeatLayer from "./HeatLayer";
import ClickAnalyzer from "./ClickAnalyzer";
import { Layers, Flame, Circle, MousePointerClick } from "lucide-react";

const INDORE = [22.7196, 75.8577];

function FlyTo({ center }) {
    const map = useMap();
    useEffect(() => { if (center) map.flyTo(center, 14, { duration: 1.2 }); }, [center, map]);
    return null;
}

const zoneLabel = (name) => L.divIcon({
    className: "",
    iconSize: [120, 22],
    iconAnchor: [60, 11],
    html: `<div style="display:inline-block;background:rgba(255,255,255,0.92);
        border:2px solid #171717;border-radius:8px;padding:2px 8px;
        font-family:'Cabinet Grotesk',sans-serif;font-weight:800;font-size:11px;
        color:#171717;box-shadow:2px 2px 0 #E7E5E4;white-space:nowrap;
        transform:translateY(-22px)">${name}</div>`,
});

function ZoomBucket({ onChange }) {
    const map = useMap();
    useEffect(() => {
        const handler = () => onChange(map.getZoom());
        map.on("zoomend", handler);
        onChange(map.getZoom());
        return () => map.off("zoomend", handler);
    }, [map, onChange]);
    return null;
}

export default function MapView({ sensors = [], routes = [], focus }) {
    const ref = useRef();
    const [mode, setMode] = useState("dots"); // 'dots' | 'heat'
    const [clickEnabled, setClickEnabled] = useState(true);
    const [zones, setZones] = useState([]);
    const [zoom, setZoom] = useState(12);

    useEffect(() => { getZones().then(setZones).catch(() => {}); }, []);

    return (
        <div className="nb-card p-3 h-full" data-testid="map-card">
            <div className="flex items-center justify-between px-2 pt-1 pb-2 flex-wrap gap-2">
                <div>
                    <div className="text-xs font-bold uppercase tracking-[0.2em] text-[color:var(--ink-2)]">Hyperlocal Map</div>
                    <div className="font-display font-bold text-lg leading-tight">
                        {sensors.length} sensors · click any point to analyse
                    </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                    <div className="flex items-center rounded-lg overflow-hidden border-2 border-stone-200" data-testid="layer-toggle">
                        <button onClick={() => setMode("dots")}
                            data-testid="mode-dots"
                            className="px-2.5 py-1.5 text-xs font-bold flex items-center gap-1.5"
                            style={mode === "dots" ? { background: "#171717", color: "#fff" } : { background: "#fff" }}>
                            <Circle size={11} /> Dots
                        </button>
                        <button onClick={() => setMode("heat")}
                            data-testid="mode-heat"
                            className="px-2.5 py-1.5 text-xs font-bold flex items-center gap-1.5 border-l-2 border-stone-200"
                            style={mode === "heat" ? { background: "#171717", color: "#fff" } : { background: "#fff" }}>
                            <Flame size={11} /> Heat
                        </button>
                    </div>
                    <button onClick={() => setClickEnabled(v => !v)}
                        data-testid="toggle-click-analyze"
                        className="px-2.5 py-1.5 text-xs font-bold rounded-lg border-2 flex items-center gap-1.5"
                        style={clickEnabled
                            ? { background: "var(--sage)", color: "#fff", borderColor: "var(--sage)" }
                            : { background: "#fff", color: "#171717", borderColor: "var(--stone-200)" }}>
                        <MousePointerClick size={11} /> Click-to-analyse {clickEnabled ? "on" : "off"}
                    </button>
                    <div className="flex gap-1 items-center text-xs">
                        {[
                            ["green", "0-50"], ["yellow", "51-100"], ["orange", "101-150"],
                            ["red", "151-200"], ["purple", "200+"]
                        ].map(([k, v]) => (
                            <span key={k} className={`aqi-chip aqi-${k}`} style={{ padding: "2px 7px", fontSize: 10 }}>{v}</span>
                        ))}
                    </div>
                </div>
            </div>
            <div className="rounded-xl overflow-hidden" style={{ height: "calc(100% - 64px)", minHeight: 380 }}>
                <MapContainer
                    ref={ref}
                    center={INDORE}
                    zoom={12}
                    style={{ height: "100%", width: "100%" }}
                    scrollWheelZoom={true}
                    data-testid="leaflet-map">
                    <TileLayer
                        url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
                        attribution='&copy; OpenStreetMap &copy; CARTO'
                        subdomains="abcd"
                        maxZoom={19}
                    />
                    <ZoomBucket onChange={setZoom} />

                    {mode === "dots" && sensors.map((s) => {
                        const c = aqiColor(s.aqi);
                        return (
                            <CircleMarker key={s.id}
                                center={[s.lat, s.lng]}
                                radius={6}
                                pathOptions={{ color: "#fff", weight: 1.5, fillColor: c.color, fillOpacity: 0.85 }}>
                                <Tooltip>
                                    <div className="font-mono text-xs">
                                        <div className="font-bold" style={{ color: c.text }}>AQI {s.aqi}</div>
                                        <div>{c.label} · trend: {s.trend}</div>
                                        <div className="opacity-60">click anywhere to analyse</div>
                                    </div>
                                </Tooltip>
                            </CircleMarker>
                        );
                    })}

                    {mode === "heat" && (
                        <HeatLayer points={sensors} visible={true} max={250} />
                    )}

                    {/* Zone landmark labels appear when zoomed in */}
                    {zoom >= 13 && zones.map((z) => (
                        <Marker key={z.name}
                                position={[z.lat, z.lng]}
                                icon={zoneLabel(z.name)}
                                interactive={false}
                                keyboard={false} />
                    ))}

                    {routes.map((rt) => (
                        <Polyline key={rt.name}
                            positions={rt.coords}
                            pathOptions={{
                                color: rt.is_recommended ? "#10B981" : "#94A3B8",
                                weight: rt.is_recommended ? 5 : 3,
                                opacity: rt.is_recommended ? 0.9 : 0.55,
                                dashArray: rt.is_recommended ? null : "6, 8",
                            }} />
                    ))}

                    <ClickAnalyzer enabled={clickEnabled} />

                    {focus && <FlyTo center={focus} />}
                </MapContainer>
            </div>
        </div>
    );
}
