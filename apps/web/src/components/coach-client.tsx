"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowUp, Bot, LoaderCircle, Sparkles, UserRound } from "lucide-react";
import type { CoachMessage } from "@/lib/types";
import { askCoach } from "@/lib/coach-actions";

const prompts = ["How active was I today?", "How was my sleep this week?", "Am I eating enough protein?", "Suggest today's workout", "What should I eat tonight?", "Compare this week with last week"];

export function CoachClient({ initialMessages, mode }: { initialMessages: CoachMessage[]; mode: string }) {
  const [messages, setMessages] = useState(initialMessages);
  const [draft, setDraft] = useState("");
  const [pending, startTransition] = useTransition();
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [messages, pending]);

  function send(text = draft) {
    const question = text.trim();
    if (!question || pending) return;
    setDraft("");
    const temporary: CoachMessage = { id: `local-${Date.now()}`, role: "user", content: question, model: null, createdAt: new Date().toISOString() };
    setMessages((current) => [...current, temporary]);
    startTransition(async () => {
      const result = await askCoach(question);
      setMessages((current) => [...current, { id: `reply-${Date.now()}`, role: "assistant", content: result.content, model: result.model, createdAt: new Date().toISOString() }]);
    });
  }

  return <div className="card card-pad">
    <div className="chart-title-row"><div><div className="chart-title">Your health conversation</div><div className="chart-subtitle">Uses your authorised records on this device. Read-only · no diagnosis.</div></div><span className="pill-personal"><Sparkles size={10} /> {mode === "demo" ? "Demo context" : "On-device context"}</span></div>
    <div className="coach-thread" style={{ marginTop: 14 }}>
      {messages.length === 0 && <div className="coach-bubble"><Bot size={14} style={{ verticalAlign: "middle", marginRight: 6, color: "#b9f77c" }} />I can help you understand your activity, food, sleep and workout logs. I’ll say when records are missing rather than fill gaps with guesses.</div>}
      {messages.map((m) => <div className={`coach-bubble${m.role === "user" ? " user" : ""}`} key={m.id}>{m.role === "user" ? <UserRound size={12} style={{ marginRight: 5, verticalAlign: "middle" }} /> : <Bot size={13} style={{ marginRight: 5, verticalAlign: "middle", color: "#b9f77c" }} />}{m.content}{m.model && <div className="source-note" style={{ marginTop: 7 }}>Model: {m.model}</div>}</div>)}
      {pending && <div className="coach-bubble"><LoaderCircle size={13} style={{ marginRight: 6, verticalAlign: "middle" }} className="animate-spin" />Checking your records…</div>}
      <div ref={endRef} />
    </div>
    <form className="coach-form" onSubmit={(e) => { e.preventDefault(); send(); }}>
      <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={1000} placeholder="Ask about your own health logs…" aria-label="Ask your health coach" />
      <button className="btn btn-primary" disabled={pending || !draft.trim()} aria-label="Send question"><ArrowUp size={15} /></button>
    </form>
    <div className="quick-prompts">{prompts.map((p) => <button type="button" className="quick-prompt" key={p} disabled={pending} onClick={() => send(p)}>{p}</button>)}</div>
    <div className="source-note" style={{ marginTop: 13 }}>General wellness support only. No medical diagnosis or medication recommendations.</div>
  </div>;
}
