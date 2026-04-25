import { useEffect, useState } from "react";
import { Toaster, toast } from "sonner";
import "@/App.css";
import Header from "./components/Header";
import LiveAQICard from "./components/LiveAQICard";
import MapView from "./components/MapView";
import PredictChart from "./components/PredictChart";
import EventsTimeline from "./components/EventsTimeline";
import SourcePrediction from "./components/SourcePrediction";
import WhatIf from "./components/WhatIf";
import HealthRisk from "./components/HealthRisk";
import CleanRoute from "./components/CleanRoute";
import AuthorityDashboard from "./components/AuthorityDashboard";
import ChatBot from "./components/ChatBot";
import MyLocationCard from "./components/MyLocationCard";
import { getCurrent, getSensors, getEvents, simulateSpike, clearEvents } from "./lib/api";

function Dashboard() {
    const [current, setCurrent] = useState(null);
    const [sensors, setSensors] = useState([]);
    const [events, setEvents] = useState([]);
    const [routes, setRoutes] = useState([]);
    const [focus, setFocus] = useState(null);
    const [tick, setTick] = useState(0);

    const refresh = async () => {
        try {
            const [c, s, e] = await Promise.all([getCurrent(), getSensors(13), getEvents()]);
            setCurrent(c);
            setSensors(s);
            setEvents(e);
        } catch (err) {
            console.error("refresh failed", err);
        }
    };

    useEffect(() => {
        refresh();
        const id = setInterval(() => { refresh(); setTick(t => t + 1); }, 12000);
        return () => clearInterval(id);
    }, []);

    const onSimulate = async () => {
        try {
            const ev = await simulateSpike();
            toast(`Pollution spike detected · ${ev.zone}`, {
                description: `${ev.description} · severity ${ev.severity}`,
                duration: 6000,
            });
            await refresh();
            setFocus([ev.lat, ev.lng]);
            setTick(t => t + 1);
        } catch (e) { toast.error("Failed to simulate spike"); }
    };
    const onClearAll = async () => {
        try {
            await clearEvents();
            toast.success("Events cleared, conditions reset");
            setRoutes([]);
            await refresh();
        } catch { toast.error("Failed to reset"); }
    };

    const lastEvent = events[0] || null;

    return (
        <div className="min-h-screen subtle-grid-bg">
            <Toaster position="top-right" richColors />
            <Header onSimulate={onSimulate} onClearAll={onClearAll} />

            <main className="max-w-[1600px] mx-auto px-6 py-6 space-y-6">
                {/* Hero strip */}
                <section className="flex items-end justify-between flex-wrap gap-3">
                    <div className="stagger-in">
                        <div className="text-xs font-bold uppercase tracking-[0.25em] text-[color:var(--ink-2)]">
                            We don't just measure pollution
                        </div>
                        <h1 className="font-display font-black text-4xl sm:text-5xl tracking-tighter leading-[1.05] mt-1">
                            We <span style={{ color: "var(--sage)" }}>predict</span>, <span className="underline decoration-4 decoration-[color:var(--sage-light)]">explain</span>, and help you act.
                        </h1>
                    </div>
                    <div className="text-xs text-[color:var(--ink-2)] font-mono"
                         data-testid="live-meta">
                        last update {current ? new Date(current.timestamp).toLocaleTimeString() : "—"} · auto refresh 12s
                    </div>
                </section>

                {/* My Location AQI - real data hero strip */}
                <MyLocationCard />

                {/* Bento grid - row 1 */}
                <section className="grid grid-cols-1 md:grid-cols-4 lg:grid-cols-12 gap-6 stagger-in">
                    <div className="col-span-1 md:col-span-4 lg:col-span-4">
                        <LiveAQICard data={current} />
                    </div>
                    <div className="col-span-1 md:col-span-4 lg:col-span-8" style={{ minHeight: 460 }}>
                        <MapView sensors={sensors} routes={routes} focus={focus} />
                    </div>
                </section>

                {/* row 2 */}
                <section className="grid grid-cols-1 md:grid-cols-4 lg:grid-cols-12 gap-6 stagger-in">
                    <div className="col-span-1 md:col-span-2 lg:col-span-5">
                        <PredictChart tick={tick} />
                    </div>
                    <div className="col-span-1 md:col-span-2 lg:col-span-3">
                        <SourcePrediction event={lastEvent} />
                    </div>
                    <div className="col-span-1 md:col-span-4 lg:col-span-4">
                        <HealthRisk aqi={current?.aqi} />
                    </div>
                </section>

                {/* row 3 */}
                <section className="grid grid-cols-1 md:grid-cols-4 lg:grid-cols-12 gap-6 stagger-in">
                    <div className="col-span-1 md:col-span-2 lg:col-span-4">
                        <CleanRoute onRoutes={setRoutes} onFocus={setFocus} />
                    </div>
                    <div className="col-span-1 md:col-span-2 lg:col-span-4">
                        <WhatIf />
                    </div>
                    <div className="col-span-1 md:col-span-4 lg:col-span-4">
                        <AuthorityDashboard tick={tick} onFocus={setFocus} />
                    </div>
                </section>

                {/* row 4 - timeline full width */}
                <section className="stagger-in">
                    <EventsTimeline events={events} />
                </section>

                <footer className="py-8 text-center text-xs text-[color:var(--muted)] font-mono">
                    AirSense AI · hyperlocal intelligence built for Indore · demo data simulated
                </footer>
            </main>

            <ChatBot />
        </div>
    );
}

export default function App() {
    return <div className="App"><Dashboard /></div>;
}
