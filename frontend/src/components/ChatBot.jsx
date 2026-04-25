import { useEffect, useRef, useState } from "react";
import { Bot, Send, X, MessageCircle, Sparkles } from "lucide-react";
import { sendChat } from "../lib/api";

export default function ChatBot() {
    const [open, setOpen] = useState(false);
    const [sid, setSid] = useState(null);
    const msgIdRef = useRef(2);
    const [messages, setMessages] = useState([
        { id: 1, role: "assistant", content: "Hi! I'm AirSense. Ask me about Indore's air quality, health advice, or what's causing today's pollution." }
    ]);
    const [input, setInput] = useState("");
    const [busy, setBusy] = useState(false);
    const endRef = useRef();

    useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, open]);

    const nextId = () => ++msgIdRef.current;

    const send = async () => {
        const text = input.trim();
        if (!text || busy) return;
        setMessages((m) => [...m, { id: nextId(), role: "user", content: text }]);
        setInput("");
        setBusy(true);
        try {
            const data = await sendChat(sid, text);
            setSid(data.session_id);
            setMessages((m) => [...m, { id: nextId(), role: "assistant", content: data.reply }]);
        } catch (e) {
            setMessages((m) => [...m, { id: nextId(), role: "assistant", content: "Sorry, I'm having trouble reaching the server." }]);
        } finally {
            setBusy(false);
        }
    };

    return (
        <>
            {!open && (
                <button data-testid="open-chat-btn"
                    onClick={() => setOpen(true)}
                    className="fixed bottom-6 right-6 z-40 px-5 py-3.5 rounded-full text-sm font-bold flex items-center gap-2 transition-all hover:-translate-y-1"
                    style={{ background: "var(--sage)", color: "#fff", boxShadow: "4px 4px 0 var(--ink)" }}>
                    <MessageCircle size={18} /> Ask AirSense
                </button>
            )}
            {open && (
                <div className="fixed bottom-6 right-6 z-40 w-[380px] max-w-[95vw] nb-card flex flex-col"
                     style={{ height: 540, maxHeight: "85vh" }}
                     data-testid="chat-panel">
                    <div className="flex items-center gap-3 p-4 border-b-2 border-stone-200">
                        <div className="w-9 h-9 rounded-full flex items-center justify-center"
                             style={{ background: "var(--sage)" }}>
                            <Bot size={18} color="#fff" />
                        </div>
                        <div className="flex-1">
                            <div className="font-display font-bold leading-tight">AirSense AI</div>
                            <div className="text-[11px] text-[color:var(--ink-2)] flex items-center gap-1">
                                <Sparkles size={10} /> GPT-5.2 · context aware
                            </div>
                        </div>
                        <button data-testid="close-chat-btn" onClick={() => setOpen(false)}
                            className="p-1.5 rounded-lg hover:bg-stone-100">
                            <X size={16} />
                        </button>
                    </div>
                    <div className="flex-1 overflow-y-auto p-4 space-y-3">
                        {messages.map((m) => (
                            <div key={m.id} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                                <div className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap`}
                                     style={m.role === "user"
                                         ? { background: "#171717", color: "#fff", borderBottomRightRadius: 6 }
                                         : { background: "var(--sage-light)", color: "#1f3a23", borderBottomLeftRadius: 6 }}>
                                    {m.content}
                                </div>
                            </div>
                        ))}
                        {busy && (
                            <div className="flex justify-start">
                                <div className="px-3.5 py-2.5 rounded-2xl text-sm" style={{ background: "var(--sage-light)" }}>
                                    <span className="inline-block animate-pulse">thinking…</span>
                                </div>
                            </div>
                        )}
                        <div ref={endRef} />
                    </div>
                    <div className="p-3 border-t-2 border-stone-200 flex gap-2">
                        <input data-testid="chat-input"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={(e) => e.key === "Enter" && send()}
                            placeholder="Ask about air quality…"
                            className="flex-1 border-2 border-stone-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-stone-400" />
                        <button data-testid="chat-send-btn" onClick={send} disabled={busy}
                            className="px-3.5 rounded-lg flex items-center justify-center transition-all hover:-translate-y-0.5"
                            style={{ background: "var(--sage)", color: "#fff" }}>
                            <Send size={15} />
                        </button>
                    </div>
                </div>
            )}
        </>
    );
}
