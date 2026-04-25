import { useEffect, useRef } from "react";
import { MapContainer, TileLayer, CircleMarker, Tooltip, Polyline, useMap } from "react-leaflet";
import { aqiColor } from "../lib/api";

const INDORE = [22.7196, 75.8577];

function FlyTo({ center }) {
    const map = useMap();
    useEffect(() => { if (center) map.flyTo(center, 13, { duration: 1.2 }); }, [center, map]);
    return null;
}

export default function MapView({ sensors = [], routes = [], focus }) {
    const ref = useRef();
    return (
        <div className="nb-card p-3 h-full" data-testid="map-card">
            <div className="flex items-center justify-between px-2 pt-1 pb-2">
                <div>
                    <div className="text-xs font-bold uppercase tracking-[0.2em] text-[color:var(--ink-2)]">Hyperlocal Map</div>
                    <div className="font-display font-bold text-lg leading-tight">{sensors.length} virtual sensors · 200m grid</div>
                </div>
                <div className="flex gap-1.5 items-center text-xs">
                    {[
                        ["green", "0-50"], ["yellow", "51-100"], ["orange", "101-150"],
                        ["red", "151-200"], ["purple", "200+"]
                    ].map(([k, v]) => (
                        <span key={k} className={`aqi-chip aqi-${k}`} style={{ padding: "2px 7px", fontSize: 10 }}>{v}</span>
                    ))}
                </div>
            </div>
            <div className="rounded-xl overflow-hidden" style={{ height: "calc(100% - 56px)", minHeight: 380 }}>
                <MapContainer
                    ref={ref}
                    center={INDORE}
                    zoom={12}
                    style={{ height: "100%", width: "100%" }}
                    scrollWheelZoom={true}
                    data-testid="leaflet-map">
                    <TileLayer
                        url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
                        attribution='&copy; OpenStreetMap &copy; CARTO'
                        subdomains="abcd"
                    />
                    {sensors.map((s) => {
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
                                    </div>
                                </Tooltip>
                            </CircleMarker>
                        );
                    })}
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
                    {focus && <FlyTo center={focus} />}
                </MapContainer>
            </div>
        </div>
    );
}
