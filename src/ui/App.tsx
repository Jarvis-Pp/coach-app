import { useCallback, useEffect, useState } from "react";
import type { AppState } from "../engine/types";
import { load, save } from "../engine/store";
import { AppCtx, Icon, RestTimer } from "./bits";
import { Today } from "./Today";
import { Week } from "./Week";
import { Stretch } from "./Stretch";
import { Meals } from "./Meals";
import { Progress } from "./Progress";
import { Setup } from "./Setup";
import { StartHere } from "./StartHere";

const VIEWS = [
  { id: "start", label: "Start here", tier: 1 },
  { id: "today", label: "Today", tier: 1 },
  { id: "week", label: "Week", tier: 1 },
  { id: "stretch", label: "Mobility", tier: 2 },
  { id: "meals", label: "Meals", tier: 3 },
  { id: "progress", label: "Progress", tier: 1 },
  { id: "plan", label: "My plan", tier: 1 },
] as const;
type View = (typeof VIEWS)[number]["id"];

const fromHash = (fallback: View = "today"): View => {
  const h = (typeof location !== "undefined" ? location.hash.slice(1) : "") as View;
  return VIEWS.some((v) => v.id === h) ? h : fallback;
};

export function App() {
  const [state, setState] = useState<AppState>(load);
  const [view, setView] = useState<View>(() => fromHash(state.sample || !state.profile.onboarded ? "start" : "today"));
  const [timer, setTimer] = useState<{ sec: number; label: string; key: number } | null>(null);

  useEffect(() => { save(state); }, [state]);
  useEffect(() => {
    const on = () => setView(fromHash());
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);

  const update = useCallback((fn: (s: AppState) => AppState) => setState((s) => fn(s)), []);
  const go = useCallback((v: string) => { try { location.hash = v; } catch { /* ignore */ } setView(v as View); window.scrollTo({ top: 0 }); }, []);
  const startTimer = useCallback((sec: number, label: string) => setTimer({ sec, label, key: Date.now() }), []);

  const tierName = ["", "Workout", "Workout + Stretch", "Complete"][state.tier];

  return (
    <AppCtx.Provider value={{ state, update, go, startTimer }}>
      <div className="shell personal-coach">
        <nav className="rail" aria-label="Sections">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--turf-ink)" strokeWidth="2.4" strokeLinecap="round"><path d="M4 18 10 8l4 6 6-9" /></svg>
            </span>
            Personal Coach
          </div>
          {VIEWS.map((v) => (
            <button key={v.id} className="nav-btn" aria-current={view === v.id ? "page" : undefined} onClick={() => go(v.id)}>
              <Icon name={v.id} />
              {v.label}
              {state.tier < v.tier && <span className="lock">Locked</span>}
            </button>
          ))}
          <div className="rail-foot">
            <div className="eyebrow">Your plan</div>
            <strong>{tierName}</strong>
            <div className="muted small">{["", "Training", "Training + mobility", "All features"][state.tier]} · prototype</div>
          </div>
        </nav>
        <main className="main">
          <div className="page">
            {view === "start" && <StartHere />}
            {view === "today" && <Today />}
            {view === "week" && <Week />}
            {view === "stretch" && <Stretch />}
            {view === "meals" && <Meals />}
            {view === "progress" && <Progress />}
            {view === "plan" && <><section className="card"><h2>Garage athlete</h2><p className="muted">Three strength days, 75-minute target, stable main lifts and rotating free-weight accessories. Outdoor days remain open.</p><button className="btn primary" onClick={() => update(s => ({...s, tier: Math.max(s.tier,2) as AppState["tier"], profile: {...s.profile, trainingStyle:"garage", goal:"build", equipment:"gym", sportId:"general_fitness", season:"off", trainingDays:[0,1,2], sessionMinutes:75}}))}>{state.profile.trainingStyle === "garage" ? "Garage program enabled" : "Use garage program"}</button>{state.profile.trainingStyle === "garage" && <button className="btn ghost" onClick={() => update(s => ({...s,profile:{...s.profile,trainingStyle:undefined}}))}>Use standard program</button>}</section><Setup /></>}
          </div>
        </main>
      </div>
      {timer && <RestTimer key={timer.key} sec={timer.sec} label={timer.label} onClose={() => setTimer(null)} />}
    </AppCtx.Provider>
  );
}
