import { useState } from "react";
import { useApp } from "./bits";
import { today, addDays, mondayOf, pretty, weekday } from "../engine/dates";
import { buildSession } from "../engine/program";
import { readiness, areaLabel } from "../engine/readiness";

export function Progress() {
  const { state, update } = useApp();
  const t = today();
  const mon = mondayOf(t);
  const [reviewOffset,setReviewOffset] = useState(0);
  const reviewStart=addDays(mon,reviewOffset*7), reviewEnd=addDays(reviewStart,6);
  const review=Object.values(state.logs).filter(l=>l.completed && l.date>=reviewStart && l.date<=reviewEnd);
  const movementBest: Record<string,{load:number;reps:string;date:string}> = {};
  for(const l of review) for(const set of Object.values(l.sets).flat()) if(set.done && set.movement && Number(set.load)>0 && Number(set.reps)>0 && (!movementBest[set.movement] || Number(set.load)>movementBest[set.movement].load)) movementBest[set.movement]={load:Number(set.load),reps:set.reps!,date:l.date};
  const planned = Array.from({ length: 7 }, (_, i) => addDays(mon, i)).filter((d) => { const s = buildSession(state.profile, d, { tier: state.tier }); return s.kind !== "rest" && s.kind !== "recovery"; });
  const doneThisWeek = planned.filter((d) => state.logs[d]?.completed).length;

  // Weekly load (session RPE x minutes) for the last 6 weeks.
  const weeks = Array.from({ length: 6 }, (_, i) => {
    const start = addDays(mon, -7 * (5 - i));
    let load = 0;
    for (let k = 0; k < 7; k++) { const l = state.logs[addDays(start, k)]; if (l?.completed) load += (l.rpe ?? 0) * (l.minutes ?? 0); }
    return { start, load };
  });
  const cur = weeks[5].load, prev = weeks[4].load;
  const change = prev ? Math.round(((cur - prev) / prev) * 100) : null;

  const w = [...state.weights].sort((a, b) => a.date.localeCompare(b.date));
  const avg7 = w.map((x, i) => { const win = w.slice(Math.max(0, i - 6), i + 1); return { date: x.date, v: win.reduce((a, b) => a + b.lb, 0) / win.length }; });
  const latestAvg = avg7[avg7.length - 1]?.v;

  const checks = Object.values(state.checkins).sort((a, b) => a.date.localeCompare(b.date));
  const last14 = Array.from({ length: 14 }, (_, i) => addDays(t, i - 13));
  const [wIn, setWIn] = useState("");
  const recent = Object.values(state.logs).filter((l) => l.completed).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  const openIssues = state.issues.filter((i) => i.status !== "resolved");

  return (
    <>
      <header className="hero"><div className="stack"><span className="eyebrow">Progress</span><h1>How it's going</h1></div></header>
      <section className="card"><div className="row between"><h2>Sunday review</h2><div className="row"><button className="btn small" onClick={()=>setReviewOffset(x=>x-1)}>Previous</button><button className="btn small" disabled={reviewOffset===0} onClick={()=>setReviewOffset(x=>x+1)}>Next</button></div></div><p className="muted small">{pretty(reviewStart)} – {pretty(reviewEnd)}</p><div className="grid3"><div className="stat"><span className="v num">{review.length}</span><span className="u">sessions logged</span></div><div className="stat"><span className="v num">{review.reduce((a,b)=>a+(b.minutes??0),0)}</span><span className="u">minutes</span></div><div className="stat"><span className="v num">{review.filter(x=>x.stretchDone).length}</span><span className="u">mobility completions</span></div></div><h3>Best sets this week</h3>{Object.entries(movementBest).length ? Object.entries(movementBest).map(([name,best])=><div className="row between small" key={name}><span>{name}</span><strong className="num">{best.load} lb × {best.reps}</strong></div>):<p className="muted small">Complete and log weighted sets to build your weekly strength review.</p>}</section>
      <div className="card">
        <div className="grid3">
          <div className="stat"><span className="eyebrow">This week</span><span className="v num">{doneThisWeek}/{planned.length}</span><span className="u">sessions done</span></div>
          <div className="stat"><span className="eyebrow">Training load</span><span className="v num">{cur.toLocaleString()}</span><span className="u">{change === null ? "this week" : `this week so far · last week ${prev.toLocaleString()}`}</span></div>
          <div className="stat"><span className="eyebrow">Weight (7-day avg)</span><span className="v num">{latestAvg ? latestAvg.toFixed(1) : "-"}</span><span className="u">lb{state.profile.target ? ` · goal ${state.profile.target.changeLb > 0 ? "+" : ""}${state.profile.target.changeLb} lb in ${state.profile.target.weeks} wk` : ""}</span></div>
          <div className="stat"><span className="eyebrow">Check-ins</span><span className="v num">{last14.filter((d) => state.checkins[d]).length}/14</span><span className="u">last two weeks</span></div>
        </div>
        {change !== null && change > 30 && weekday(t) >= 5 && <div className="notice amber small">Load jumped more than 30% this week. Keep next week steady.</div>}
      </div>

      <div className="grid2">
        <div className="card">
          <h3>Weekly training load</h3>
          <Bars data={weeks.map((x) => ({ label: x.start.slice(5).replace("-", "/"), v: x.load }))} />
          <p className="small muted">Effort (0-10) × minutes, summed for the week.</p>
        </div>
        <div className="card">
          <div className="row between"><h3>Bodyweight</h3>
            <form className="row" onSubmit={(e) => { e.preventDefault(); const v = parseFloat(wIn); if (v > 50 && v < 600) { update((s) => ({ ...s, weights: [...s.weights.filter((x) => x.date !== t), { date: t, lb: v }] })); setWIn(""); } }}>
              <input className="load" id="weigh-in" aria-label="Today's weight in pounds" placeholder="lb" inputMode="decimal" value={wIn} onChange={(e) => setWIn(e.target.value)} />
              <button className="btn small" type="submit">Log</button>
            </form>
          </div>
          {w.length > 1 ? <Line raw={w.map((x) => x.lb)} avg={avg7.map((x) => x.v)} /> : <p className="muted small">Log your weight a few mornings a week to see the trend.</p>}
          <p className="small muted">The line is your 7-day average. Day-to-day swings are mostly water.</p>
        </div>
      </div>

      <div className="card">
        <h3>Readiness, last 14 days</h3>
        <div className="row" style={{ gap: 6 }}>
          {last14.map((d) => {
            const c = state.checkins[d];
            const b = c ? readiness(c, checks).band : null;
            return <span key={d} title={`${pretty(d)}: ${b ?? "no check-in"}`} className={`chip ${b ?? ""}`} style={{ width: 34, justifyContent: "center", padding: "4px 0" }}><span className="num" style={{ fontSize: 11 }}>{d.slice(8)}</span></span>;
          })}
        </div>
      </div>

      <div className="grid2">
        <div className="card">
          <h3>Things that are bothering you</h3>
          {openIssues.length === 0 && <p className="muted small">Nothing open. Report pain in your daily check-in and Coach will track it here.</p>}
          {openIssues.map((i) => (
            <div key={i.id} className="row between">
              <div className="stack" style={{ gap: 0 }}>
                <strong style={{ textTransform: "capitalize" }}>{areaLabel(i.area)}</strong>
                <span className="small muted">Since {pretty(i.opened)} · pain {i.history.map((h) => h.score).join(" → ")}</span>
              </div>
              <div className="row">
                <span className={`chip ${i.status === "escalated" ? "red" : i.status === "improving" ? "green" : "amber"}`}>{i.status === "escalated" ? "Get it looked at" : i.status}</span>
                <button className="btn small" onClick={() => update((s) => ({ ...s, issues: s.issues.map((x) => x.id === i.id ? { ...x, status: "resolved" } : x) }))}>Resolved</button>
              </div>
            </div>
          ))}
        </div>
        <div className="card">
          <h3>Recent sessions</h3>
          {recent.length === 0 && <p className="muted small">Finish a session on the Today page to see it here.</p>}
          {recent.map((l) => <div key={l.date} className="row between small"><span>{pretty(l.date)} · {l.title}</span><span className="num">{l.minutes} min · RPE {l.rpe}</span></div>)}
        </div>
      </div>
    </>
  );
}

function Bars({ data }: { data: { label: string; v: number }[] }) {
  const W = 360, H = 150, pad = 28;
  const max = Math.max(100, ...data.map((d) => d.v));
  const top = Math.ceil(max / 500) * 500;
  const bw = (W - pad) / data.length;
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H + 20}`} role="img" aria-label="Weekly training load">
      {[0, 0.5, 1].map((f) => <g key={f}><line className="grid" x1={pad} x2={W} y1={H - f * (H - 10)} y2={H - f * (H - 10)} /><text x={0} y={H - f * (H - 10) + 4}>{Math.round(top * f)}</text></g>)}
      {data.map((d, i) => {
        const h = (d.v / top) * (H - 10);
        return <g key={i}><rect x={pad + i * bw + 6} y={H - h} width={bw - 12} height={h} rx="4" fill={i === data.length - 1 ? "var(--turf)" : "var(--turf-soft)"} /><text x={pad + i * bw + bw / 2} y={H + 15} textAnchor="middle">{d.label}</text></g>;
      })}
    </svg>
  );
}

function Line({ raw, avg }: { raw: number[]; avg: number[] }) {
  const W = 360, H = 150, pad = 34;
  const lo = Math.floor(Math.min(...raw, ...avg) - 1), hi = Math.ceil(Math.max(...raw, ...avg) + 1);
  const x = (i: number) => pad + (i / Math.max(1, raw.length - 1)) * (W - pad - 8);
  const y = (v: number) => 8 + (1 - (v - lo) / (hi - lo)) * (H - 16);
  const path = avg.map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`).join(" ");
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Bodyweight trend">
      {[lo, (lo + hi) / 2, hi].map((v) => <g key={v}><line className="grid" x1={pad} x2={W} y1={y(v)} y2={y(v)} /><text x={0} y={y(v) + 4}>{v.toFixed(0)}</text></g>)}
      {raw.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r="2.5" fill="var(--muted)" opacity="0.5" />)}
      <path d={path} fill="none" stroke="var(--turf)" strokeWidth="2.5" />
      <circle cx={x(avg.length - 1)} cy={y(avg[avg.length - 1])} r="4.5" fill="var(--turf)" />
    </svg>
  );
}
