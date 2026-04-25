import { useEffect, useState } from "react";
import { LineChart, Line, Area, AreaChart, XAxis, YAxis, ResponsiveContainer, Tooltip, ComposedChart } from "recharts";
import { getPredict } from "../lib/api";

export default function PredictChart({ tick }) {
    const [data, setData] = useState(null);
    useEffect(() => {
        getPredict(30).then(setData).catch(() => {});
    }, [tick]);

    const points = data?.points || [];
    return (
        <div className="nb-card p-5 h-full flex flex-col" data-testid="predict-chart-card">
            <div className="flex items-baseline justify-between">
                <div>
                    <div className="text-xs font-bold uppercase tracking-[0.2em] text-[color:var(--ink-2)]">AQI Forecast</div>
                    <div className="font-display font-bold text-lg">Next 30 minutes · confidence band</div>
                </div>
                {data && (
                    <div className="font-mono text-xs text-[color:var(--ink-2)]">
                        confidence <span className="font-bold text-[color:var(--ink)]">{data.confidence}%</span>
                    </div>
                )}
            </div>
            <div className="flex-1 mt-3" style={{ minHeight: 180 }}>
                <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={points} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <defs>
                            <linearGradient id="band" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#8BA888" stopOpacity={0.35} />
                                <stop offset="100%" stopColor="#8BA888" stopOpacity={0.05} />
                            </linearGradient>
                        </defs>
                        <XAxis dataKey="minute" tickFormatter={(v) => `+${v}m`} stroke="#A3A3A3" fontSize={11} />
                        <YAxis stroke="#A3A3A3" fontSize={11} />
                        <Tooltip
                            contentStyle={{
                                background: "#fff", border: "2px solid #E7E5E4",
                                borderRadius: 10, fontFamily: "Satoshi", fontSize: 12
                            }}
                            formatter={(v, n) => [v, n === "aqi" ? "AQI" : n]}
                            labelFormatter={(l) => `+${l} min`}
                        />
                        <Area type="monotone" dataKey="upper" stroke="none" fill="url(#band)" />
                        <Area type="monotone" dataKey="lower" stroke="none" fill="#fff" />
                        <Line type="monotone" dataKey="aqi" stroke="#171717" strokeWidth={2.5} dot={false} />
                    </ComposedChart>
                </ResponsiveContainer>
            </div>
            {points.length > 0 && (
                <div className="mt-3 grid grid-cols-3 gap-3 text-center">
                    {[0, Math.floor(points.length / 2), points.length - 1].map((i) => (
                        <div key={`m${points[i].minute}`} className="rounded-lg py-2 px-3 bg-[color:var(--bone)] border-2 border-stone-200">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-[color:var(--muted)]">+{points[i].minute}m</div>
                            <div className="font-display font-bold text-lg leading-tight">{points[i].aqi}</div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
