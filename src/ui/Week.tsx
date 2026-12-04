import { useMemo, useState } from "react";
import type { Weekday } from "../engine/types";
import { useApp } from "./bits";
import { weekSessions, weekTemplate, DAY_TITLES } from "../engine/program";
import { DAY_SHORT, today, mondayOf, planWeek, addDays, weekday, pretty } from "../engine/dates";
import { routineById } from "../engine/data";

export function Week() {
  const { state, update } = useApp();
  const p = state.profile;
  const [offset, setOffset] = useState(0);
  const anchor = addDays(mondayOf(today()), offset * 7);
  const sessions = useMemo(() => weekSessions(p, anchor, state.tier), [p, anchor, state.tier]);
  const [sel, setSel] = useState<number>(offset === 0 ? weekday(today()) : 0);
  const week = planWeek(p.startDate, anchor);
  const s = sessions[sel];
  const toggleDay = (d: Weekday) => update((st) => {
    const days = st.profile.trainingDays.includes(d) ? st.profile.trainingDays.filter((x) => x !== d) : [...st.profile.trainingDays, d].sort();
    if (days.length === 0 || days.length > 6) return st;
    return { ...st, profile: { ...st.profile, trainingDays: days as Weekday[] } };
  });
  const tmpl = weekTemplate(p).map((t) => DAY_TITLES[t]);

  return (
    <>
      <header className="hero">
        <div className="stack">
          <span className="eyebrow">Week {week}{week % 5 === 0 ? " · deload" : ""}</span>
          <h1>Your week</h1>
          <p className="muted">{p.trainingDays.length} training days: {tmpl.join(", ")}.</p>
        </div>
        <div className="row">
          <button className="btn small" onClick={() => setOffset((o) => o - 1)} aria-label="Previous week">←</button>
          <button className="btn small" onClick={() => setOffset(0)} disabled={offset === 0}>This week</button>
          <button className="btn small" onClick={() => setOffset((o) => o + 1)} aria-label="Next week">→</button>
        </div>
      </header>

      <div className="card tight">
        <span className="label">Pick your training days (1-6). The plan reshuffles to fit.</span>
        <div className="toggle-days">
          {DAY_SHORT.map((d, i) => <button key={d} aria-pressed={p.trainingDays.includes(i as Weekday)} onClick={() => toggleDay(i as Weekday)}>{d}</button>)}
        </div>
        {p.trainingDays.length === 6 && <span className="small muted">Six days is the most Coach plans. Keep one full rest day.</span>}
      </div>

      <div className="week">
        {sessions.map((x, i) => {
          const off = x.kind === "rest" || x.kind === "recovery";
          const done = state.logs[x.date]?.completed;
          return (
            <button key={x.date} className={`day ${off ? "rest" : ""} ${x.date === today() ? "today" : ""} ${sel === i ? "sel" : ""}`} onClick={() => setSel(i)} aria-pressed={sel === i}>
              <span className="eyebrow">{DAY_SHORT[i]} {x.date.slice(8)}</span>
              <span className="t">{x.title}</span>
              {x.minutes > 0 && <span className="num small muted">~{x.minutes} min</span>}
              <span style={{ marginTop: "auto" }} className="row">
                {done && <span className="chip green">Done</span>}
                {x.deload && !off && <span className="chip amber">Deload</span>}
              </span>
            </button>
          );
        })}
      </div>

      <div className="card">
        <div className="row between">
          <div className="stack" style={{ gap: 2 }}>
            <span className="eyebrow">{pretty(s.date)}</span>
            <h2>{s.title}</h2>
          </div>
          {s.minutes > 0 && <span className="chip num">~{s.minutes} min</span>}
        </div>
        {s.warmup && <p><strong>Warm-up:</strong> {s.warmup.prevention ? s.warmup.prevention.name : routineById(s.warmup.routineId)?.name} ({s.warmup.minutes} min)</p>}
        {s.blocks.map((b) => (
          <div key={b.title} className="stack" style={{ gap: 4 }}>
            <span className="label">{b.title}</span>
            {b.items.map((it) => <div key={it.id} className="row between small"><span>{it.name}</span><span className="num">{it.sets > 1 ? `${it.sets} × ` : ""}{it.reps}</span></div>)}
          </div>
        ))}
        {s.cooldownRoutineId && <p><strong>Stretch:</strong> {routineById(s.cooldownRoutineId)?.name}</p>}
        {s.adjustments.map((a) => <p key={a} className="small muted">{a}</p>)}
        {s.blocks.length === 0 && !s.cooldownRoutineId && <p className="muted">Rest day. Sleep 7-9 hours and move easily if you feel like it.</p>}
      </div>
    </>
  );
}
