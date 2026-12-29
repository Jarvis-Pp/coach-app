import { useEffect, useRef, useState, createContext, useContext } from "react";
import type { AppState, Tier } from "../engine/types";

export interface Ctx { state: AppState; update: (fn: (s: AppState) => AppState) => void; go: (view: string) => void; startTimer: (sec: number, label: string) => void }
export const AppCtx = createContext<Ctx>(null as unknown as Ctx);
export const useApp = () => useContext(AppCtx);

export function Scale({ id, label, value, onChange, min = 1, max = 5, anchors }: { id: string; label: string; value?: number; onChange: (v: number) => void; min?: number; max?: number; anchors?: [string, string] }) {
  const opts = Array.from({ length: max - min + 1 }, (_, i) => i + min);
  return (
    <div className="scale" role="group" aria-labelledby={id}>
      <span className="label" id={id}>{label}</span>
      <div className="seg">
        {opts.map((o) => <button key={o} type="button" aria-pressed={value === o} onClick={() => onChange(o)}>{o}</button>)}
      </div>
      {anchors && <div className="anchors"><span>{anchors[0]}</span><span>{anchors[1]}</span></div>}
    </div>
  );
}

export function Locked({ need, what }: { need: Tier; what: string }) {
  const { update } = useApp();
  const name = need === 2 ? "Workout + Stretch ($14.99/mo)" : "Complete ($24.99/mo)";
  return (
    <div className="card locked-card">
      <span className="chip">Locked on your plan</span>
      <h3>{what} is part of {name}</h3>
      <p className="muted small">Payments aren't connected in this prototype, so you can preview any plan.</p>
      <button className="btn primary" onClick={() => update((s) => ({ ...s, tier: need }))}>Preview {need === 2 ? "Workout + Stretch" : "Complete"}</button>
    </div>
  );
}

export function HoldTimer({ seconds }: { seconds: number }) {
  const [left, setLeft] = useState<number | null>(null);
  const t = useRef<number>();
  useEffect(() => () => window.clearInterval(t.current), []);
  const start = () => {
    window.clearInterval(t.current);
    setLeft(seconds);
    t.current = window.setInterval(() => setLeft((l) => { if (l === null || l <= 1) { window.clearInterval(t.current); return 0; } return l - 1; }), 1000);
  };
  return (
    <button className="btn small" onClick={start} aria-label={`Start ${seconds} second timer`}>
      {left === null ? `${seconds}s` : left === 0 ? "Done" : <span className="num">{left}s</span>}
    </button>
  );
}

export function RestTimer({ sec, label, onClose }: { sec: number; label: string; onClose: () => void }) {
  const [left, setLeft] = useState(sec);
  useEffect(() => {
    setLeft(sec);
    const id = window.setInterval(() => setLeft((l) => Math.max(0, l - 1)), 1000);
    return () => window.clearInterval(id);
  }, [sec, label]);
  const m = Math.floor(left / 60), s = left % 60;
  return (
    <div className="timer" role="status" aria-live="polite">
      <div className="stack" style={{ gap: 0 }}>
        <span className="small" style={{ opacity: 0.75 }}>{left ? "Rest" : "Go"} · {label}</span>
        <span className="num">{m}:{String(s).padStart(2, "0")}</span>
      </div>
      <button onClick={() => setLeft((l) => Math.max(0, l - 15))}>−15s</button>
      <button onClick={() => setLeft((l) => l + 15)}>+15s</button>
      <button onClick={onClose}>Close</button>
    </div>
  );
}

export const fmtRest = (s?: number) => (!s ? "" : s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")} rest` : `${s}s rest`);

export function Icon({ name }: { name: string }) {
  const p: Record<string, string> = {
    start: "M5 21V4M5 4h11l-2 4 2 4H5",
    today: "M12 3v2M12 19v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M3 12h2M19 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
    week: "M4 5h16v15H4zM4 9h16M9 3v4M15 3v4",
    stretch: "M12 4a2 2 0 1 0 0 .1M5 21l4-7 3 2 3-4 4 9M9 14l-2-4 5-1 3 3",
    meals: "M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M16 3c-2 0-3 3-3 6s1 4 3 4v8",
    progress: "M4 19h16M6 16l4-5 3 3 5-7",
    plan: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  };
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={p[name]} /></svg>;
}

