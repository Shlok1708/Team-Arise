import { useEffect } from "react";
import L from "leaflet";
import "leaflet.heat";
import { useMap } from "react-leaflet";

/** Renders a Leaflet.heat layer over the map using AQI-weighted points. */
export default function HeatLayer({ points = [], visible = true, max = 250 }) {
    const map = useMap();
    useEffect(() => {
        if (!map || !visible) return undefined;
        const heatPoints = points.map(p => [p.lat, p.lng, Math.min(1, p.aqi / max)]);
        const layer = L.heatLayer(heatPoints, {
            radius: 32,
            blur: 28,
            maxZoom: 17,
            minOpacity: 0.35,
            max: 1.0,
            gradient: {
                0.0: "#34D399",   // green
                0.25: "#FACC15",  // yellow
                0.45: "#FB923C",  // orange
                0.65: "#F87171",  // red
                0.85: "#C084FC",  // purple
            },
        });
        layer.addTo(map);
        return () => { map.removeLayer(layer); };
    }, [map, points, visible, max]);
    return null;
}
