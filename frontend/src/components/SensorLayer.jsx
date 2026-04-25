import { memo } from "react";
import { CircleMarker, Tooltip } from "react-leaflet";
import { aqiColor } from "../lib/api";

/** Memoized sensor markers. Only re-renders when sensors array reference changes.
 *  Each CircleMarker uses a stable id key so React reconciles cleanly during refresh. */
function SensorLayer({ sensors }) {
    return (
        <>
            {sensors.map((s) => {
                const c = aqiColor(s.aqi);
                return (
                    <CircleMarker key={s.id}
                        center={[s.lat, s.lng]}
                        radius={6}
                        interactive={false}
                        pathOptions={{ color: "#fff", weight: 1.5, fillColor: c.color, fillOpacity: 0.85 }}>
                        <Tooltip direction="top" offset={[0, -4]} opacity={1} sticky={false} permanent={false}>
                            <div className="font-mono text-xs">
                                <div className="font-bold" style={{ color: c.text }}>AQI {s.aqi}</div>
                                <div>{c.label} · trend: {s.trend}</div>
                            </div>
                        </Tooltip>
                    </CircleMarker>
                );
            })}
        </>
    );
}

export default memo(SensorLayer, (prev, next) => prev.sensors === next.sensors);
