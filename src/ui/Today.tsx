import { useMemo, useState } from "react";
import type { CheckIn, Session, SessionLog, WorkItem } from "../engine/types";
import { useApp, Scale, Locked } from "./bits";
import { buildSession } from "../engine/program";
import { readiness, flagsForArea, updateIssues, areaLabel } from "../engine/readiness";
import { BODY_AREAS, routineById, routineMinutes, WARMUPS, familyOf } from "../engine/data";
import { today, pretty, planWeek, addDays } from "../engine/dates";
import { RoutineList } from "./Stretch";
import { lastPerformance, nextTarget, defaultSet } from "../engine/progression";
import { suggestedLoad, learnFromLog } from "../engine/strength";

const STEPS = ["Check-in", "Warm-up", "Workout", "Stretch", "Finish"] as const;

export function Today() {
  const { state, update, go } = useApp();
  const date = today();
  const p = state.profile;
  const checkin = state.checkins[date];
  const history = useMemo(() => Object.values(state.checkins).sort((a, b) => a.date.localeCompare(b.date)), [state.checkins]);
  const ready = checkin ? readiness(checkin, history) : null;
  const session = useMemo(() => buildSession(p, date, { tier: state.tier, readiness: ready }), [p, date, state.tier, ready?.band]);
  const log = state.logs[date];
  const [step, setStep] = useState<number>(log?.completed ? 4 : checkin ? 1 : 0);
  const [notices, setNotices] = useState<string[]>([]);
  const week = planWeek(p.startDate, date);
  const trainingDay = session.kind !== "rest" && session.kind !== "recovery";

  const screenWarn = p.screen?.symptoms;

  return (
    <>
      {state.sample && (
        <div className="banner">
          <span>You're looking at a sample athlete (soccer, build strength, 4 days a week). Fill out Start Here to build your own profile.</span>
          <button className="btn small" onClick={() => go("start")}>Start here</button>
        </div>
      )}
      {screenWarn && <div className="notice red">You told us about symptoms like chest pain, dizziness or unusual breathlessness. Please see your clinician before starting this plan.</div>}

      <header className="hero">
        <div className="stack" style={{ gap: 6 }}>
          <span className="eyebrow">{pretty(date)} · Week {week}</span>
          <h1>{session.title}</h1>
          <p className="muted">{session.subtitle}</p>
        </div>
        <div className="meta">
          {session.minutes > 0 && <span className="chip num">~{session.minutes} min</span>}
          {session.deload && <span className="chip amber">Deload week</span>}
          {ready && <span className={`chip ${ready.band}`}><span className="dot" />{bandLabel(ready.band)}</span>}
        </div>
      </header>

      <div className="steps" role="tablist" aria-label="Today's flow">
        {STEPS.map((s, i) => {
          const done = (i === 0 && !!checkin) || (i === 2 && Object.keys(log?.sets ?? {}).length > 0) || (i === 3 && !!log?.stretchDone) || (i === 4 && !!log?.completed) || (i === 1 && step > 1 && !!checkin);
          const locked = i === 3 && state.tier < 2;
          const sub = i === 0 ? (checkin ? bandLabel(ready!.band) : "15 seconds") : i === 1 ? (session.warmup ? `${session.warmup.minutes} min` : "None today") : i === 2 ? (session.blocks.length ? `${session.blocks.reduce((a, b) => a + b.items.length, 0)} exercises` : "Rest") : i === 3 ? (locked ? "Workout + Stretch" : session.cooldownRoutineId ? routineById(session.cooldownRoutineId)?.name ?? "" : "None") : log?.completed ? "Logged" : "Rate the session";
          return (
            <button key={s} role="tab" className={`step ${done ? "done" : ""} ${locked ? "locked" : ""}`} aria-current={step === i ? "step" : undefined} aria-selected={step === i} onClick={() => setStep(i)}>
              <span className="n">{s}</span><span className="s">{sub}</span>
            </button>
          );
        })}
      </div>

      {notices.map((n) => <div key={n} className="notice amber">{n}</div>)}

      {step === 0 && (
        <CheckInPanel
          initial={checkin}
          onSave={(c) => {
            const r = updateIssues(state.issues, c);
            setNotices(r.notices);
            update((s) => ({ ...s, checkins: { ...s.checkins, [date]: c }, issues: r.issues }));
            setStep(readiness(c, history).band === "stop" ? 0 : 1);
          }}
        />
      )}
      {step === 0 && ready && <ReadinessCard r={ready} session={session} />}

      {step === 1 && (session.warmup ? <WarmupPanel s={session} onNext={() => setStep(2)} sportFamily={familyOf(p.sportId).id} /> : <RestPanel s={session} onNext={() => setStep(3)} />)}
      {step === 2 && (session.blocks.length ? <WorkoutPanel s={session} onNext={() => setStep(3)} /> : <RestPanel s={session} onNext={() => setStep(3)} />)}
      {step === 3 && (state.tier < 2 ? <Locked need={2} what="Post-session stretching" /> : session.cooldownRoutineId ? (
        <div className="card">
          <div className="row between"><h2>{routineById(session.cooldownRoutineId)?.name}</h2><span className="chip num">{routineMinutes(routineById(session.cooldownRoutineId)!)} min</span></div>
          <p className="muted small">Optional, and it feels good. Mild tension only, never pain. Breathe slowly through each hold.</p>
          <RoutineList id={session.cooldownRoutineId} />
          <div className="row">
            <button className="btn primary" onClick={() => { markLog(update, date, session, (l) => ({ ...l, stretchDone: true })); setStep(4); }}>Stretch done</button>
            <button className="btn ghost" onClick={() => setStep(4)}>Skip today</button>
          </div>
        </div>
      ) : <div className="card"><p>No stretch planned today.</p><button className="btn" onClick={() => setStep(4)}>Next</button></div>)}
      {step === 4 && <FinishPanel s={session} log={log} />}

      {!trainingDay && step !== 0 && <NextUp />}
    </>
  );
}

const bandLabel = (b: string) => ({ green: "Ready to train", amber: "Take it lighter", red: "Recovery day", stop: "Stop and get checked" } as Record<string, string>)[b];

export function markLog(update: ReturnType<typeof useApp>["update"], date: string, s: Session, fn: (l: SessionLog) => SessionLog) {
  update((st) => {
    const cur: SessionLog = st.logs[date] ?? { date, title: s.title, kind: s.kind, started: new Date().toISOString(), sets: {} };
    return { ...st, logs: { ...st.logs, [date]: fn({ ...cur, title: s.title, kind: s.kind }) } };
  });
}

function CheckInPanel({ initial, onSave }: { initial?: CheckIn; onSave: (c: CheckIn) => void }) {
  const [c, setC] = useState<CheckIn>(initial ?? { date: today(), sleep: 0, energy: 0, soreness: 0, pain: false, redFlags: [] });
  const set = (k: Partial<CheckIn>) => setC((x) => ({ ...x, ...k }));
  const flags = flagsForArea(c.painArea);
  const ok = c.sleep && c.energy && c.soreness;
  return (
    <div className="card">
      <div className="row between"><h2>How are you feeling?</h2><span className="muted small">About 15 seconds</span></div>
      <div className="grid2">
        <Scale id="q-sleep" label="How did you sleep?" value={c.sleep} onChange={(v) => set({ sleep: v })} anchors={["Very poor", "Very good"]} />
        <Scale id="q-energy" label="How's your energy?" value={c.energy} onChange={(v) => set({ energy: v })} anchors={["Exhausted", "Fresh"]} />
        <Scale id="q-sore" label="How sore are your muscles?" value={c.soreness} onChange={(v) => set({ soreness: v })} anchors={["Very sore", "Not sore"]} />
        <Scale id="q-mood" label="Stress and mood (optional)" value={c.mood} onChange={(v) => set({ mood: v })} anchors={["Very stressed", "Relaxed"]} />
      </div>
      <div className="stack">
        <span className="label">Any pain or problem?</span>
        <div className="row">
          <button className="pill" aria-pressed={!c.pain} onClick={() => set({ pain: false, painArea: undefined, painScore: undefined, redFlags: [] })}>No</button>
          <button className="pill" aria-pressed={c.pain} onClick={() => set({ pain: true })}>Yes</button>
        </div>
      </div>
      {c.pain && (
        <div className="stack" style={{ gap: 14 }}>
          <div className="stack">
            <span className="label">Where?</span>
            <div className="pills">
              {BODY_AREAS.map((b) => <button key={b.area} className="pill" aria-pressed={c.painArea === b.area} onClick={() => set({ painArea: b.area, redFlags: [] })}>{areaLabel(b.area)}</button>)}
            </div>
          </div>
          <Scale id="q-pain" label="How bad is it right now? (0 = none, 10 = worst)" min={0} max={10} value={c.painScore} onChange={(v) => set({ painScore: v })} />
          <div className="stack">
            <span className="label">Does it change how you move (limp, can't grip, can't lift your arm)?</span>
            <div className="row">
              <button className="pill" aria-pressed={c.painChangesMovement === false} onClick={() => set({ painChangesMovement: false })}>No</button>
              <button className="pill" aria-pressed={c.painChangesMovement === true} onClick={() => set({ painChangesMovement: true })}>Yes</button>
            </div>
          </div>
          <div className="stack">
            <span className="label">Do any of these apply right now?</span>
            {flags.map((f) => (
              <label key={f.id} className="row" style={{ alignItems: "flex-start", gap: 8, flexWrap: "nowrap" }}>
                <input type="checkbox" id={`rf-${f.id}`} checked={c.redFlags.includes(f.id)} onChange={(e) => set({ redFlags: e.target.checked ? [...c.redFlags, f.id] : c.redFlags.filter((x) => x !== f.id) })} style={{ marginTop: 4 }} />
                <span className="small">{f.trigger}</span>
              </label>
            ))}
          </div>
        </div>
      )}
      <div className="row">
        <button className="btn primary" disabled={!ok || (c.pain && (!c.painArea || c.painScore === undefined))} onClick={() => onSave({ ...c, date: today() })}>Save check-in</button>
        <span className="muted small">Coach adjusts today's session. You can always override it.</span>
      </div>
    </div>
  );
}

function ReadinessCard({ r, session }: { r: ReturnType<typeof readiness>; session: Session }) {
  return (
    <div className={`notice ${r.band === "stop" ? "red" : r.band}`}>
      <strong>{bandLabel(r.band)}.</strong> {r.action}
      {r.reasons.length > 0 && <div className="small" style={{ marginTop: 4 }}>{r.reasons.join(" · ")}</div>}
      {session.adjustments.map((a) => <div key={a} className="small" style={{ marginTop: 4 }}>{a}</div>)}
      {r.band !== "stop" && <div className="small muted" style={{ marginTop: 6 }}>If pain is severe, sudden, or persists, consult a qualified healthcare professional.</div>}
    </div>
  );
}

function WarmupPanel({ s, onNext, sportFamily }: { s: Session; onNext: () => void; sportFamily: string }) {
  const w = s.warmup!;
  const comps = WARMUPS[sportFamily]?.components ?? [];
  return (
    <div className="card">
      <div className="row between"><h2>Warm-up</h2><span className="chip num">{w.minutes} min</span></div>
      <p className="muted small">Raise your heart rate, move through the ranges you'll use, then build up to full speed. Movement only, no long holds before training.</p>
      {w.prevention ? (
        <div className="stack">
          <h3>{w.prevention.name}</h3>
          <p className="small muted">Your sport's injury-prevention warm-up. Do it at least twice a week; it replaces the usual warm-up today.</p>
          <ol className="stack" style={{ paddingLeft: 18, margin: 0 }}>{w.prevention.structure.map((x) => <li key={x.part}>{x.content}</li>)}</ol>
        </div>
      ) : (
        <div className="stack">
          <h3>{routineById(w.routineId)?.name}</h3>
          <RoutineList id={w.routineId} />
        </div>
      )}
      {w.buildUps.length > 0 && (
        <div className="stack">
          <span className="label">Build-ups to finish ({comps.find((c) => c.phase === "potentiate")?.minutes.join("-")} min)</span>
          <div className="pills">{w.buildUps.map((b) => <span key={b} className="chip">{b}</span>)}</div>
        </div>
      )}
      <div className="row"><button className="btn primary" onClick={onNext}>Start workout</button></div>
    </div>
  );
}

function WorkoutPanel({ s, onNext }: { s: Session; onNext: () => void }) {
  const { state, update, startTimer } = useApp();
  const date = today();
  const log = state.logs[date];
  const [rests, setRests] = useState<Record<string, number>>({});
  const targetFor = (it: WorkItem) => nextTarget(it, lastPerformance(state.logs, date, it.name), suggestedLoad(state.profile, it));
  const getSets = (it: WorkItem) => log?.sets[it.id] ?? Array.from({ length: it.sets }, () => defaultSet(it, targetFor(it)));
  const saveSets = (it: WorkItem, a: ReturnType<typeof getSets>) => markLog(update, date, s, l => ({ ...l, sets: { ...l.sets, [it.id]: a } }));
  const patch = (it: WorkItem, i: number, values: Partial<ReturnType<typeof defaultSet>>) => saveSets(it, getSets(it).map((x,j) => j === i ? { ...x, ...values, movement: it.name } : x));
  return <>
    {s.adjustments.length > 0 && <div className="notice">{s.adjustments.map(a => <div key={a}>{a}</div>)}</div>}
    {s.blocks.map(b => <section key={b.title} className="card pc-block">
      <div className="block-title"><h2>{b.title}</h2>{b.note && <span className="muted small">{b.note}</span>}</div>
      {b.items.map(it => {
        const sets = getSets(it), target = targetFor(it), previous = lastPerformance(state.logs, date, it.name);
        const rest = rests[it.id] ?? it.restSec ?? 60;
        return <article key={it.id} className="pc-exercise">
          <div className="row between"><h3>{it.name}</h3><span className="chip">{it.sets} × {it.reps}</span></div>
          {it.cue && <p className="small muted">{it.cue}</p>}
          {it.logLoad && <p className="pc-suggestion small">{previous ? `Last: ${previous.sets.map(x => `${x.load || "—"} lb × ${x.reps || "—"}`).join(" / ")}. ` : ""}{target.reason} {target.load && `Suggested: ${target.load} lb × ${target.reps}.`}</p>}
          <div className="row between">
            <label className="row small">Rest <input className="load" type="number" min="0" max="600" value={rest} onChange={e => setRests(r => ({...r,[it.id]: Math.min(600, Math.max(0, Number(e.target.value) || 0))}))} aria-label={`Rest seconds for ${it.name}`}/> sec</label>
            <div className="row"><button className="btn small" onClick={() => saveSets(it,[...sets,defaultSet(it,target)])}>+ Set</button><button className="btn small" disabled={sets.length <= 1 || !!sets[sets.length-1]?.done} onClick={() => saveSets(it,sets.slice(0,-1))}>− Set</button></div>
          </div>
          <div className="pc-set-head"><span>SET</span><span>{it.logLoad ? "WEIGHT · LB" : "LOAD"}</span><span>REPS / TIME</span><span>DONE</span></div>
          {sets.map((line,i) => <div className="pc-set-row" key={i}>
            <span className="num">{i+1}</span>
            {it.logLoad ? <input className="input num" inputMode="decimal" aria-label={`${it.name} set ${i+1} weight in pounds`} value={line.load ?? target.load} onChange={e => patch(it,i,{load:e.target.value})}/> : <span className="muted small">—</span>}
            <input className="input num" aria-label={`${it.name} set ${i+1} reps or time`} value={line.reps ?? target.reps} onChange={e => patch(it,i,{ reps:e.target.value })}/>
            <button className="set" aria-pressed={line.done} aria-label={`Complete set ${i+1} of ${it.name}`} onClick={() => { patch(it,i,{done:!line.done,load:it.logLoad ? line.load ?? target.load : undefined,reps:line.reps ?? target.reps}); if (!line.done && rest) startTimer(rest,it.name); }}>{line.done ? "✓" : "○"}</button>
          </div>)}
        </article>;
      })}
    </section>)}
    <div className="row"><button className="btn primary" onClick={onNext}>Workout done</button></div>
  </>;
}

function RestPanel({ s, onNext }: { s: Session; onNext: () => void }) {
  return (
    <div className="card">
      <h2>{s.title}</h2>
      <p className="muted">{s.kind === "rest" && s.minutes === 0 && s.title.startsWith("No") ? "Training is paused today based on your check-in." : "No main workout today. Rest is where the training turns into progress: aim for 7-9 hours of sleep."}</p>
      {s.blocks.map((b) => b.items.map((it) => <div key={it.id} className="row"><strong>{it.name}</strong><span className="num">{it.reps}</span></div>))}
      <div className="row"><button className="btn" onClick={onNext}>Next</button></div>
    </div>
  );
}

function FinishPanel({ s, log }: { s: Session; log?: SessionLog }) {
  const { update, go } = useApp();
  const date = today();
  const [rpe, setRpe] = useState<number | undefined>(log?.rpe);
  const [mins, setMins] = useState<string>(String(log?.minutes ?? s.minutes));
  const [pain, setPain] = useState<boolean>(!!log?.newPain);
  const [area, setArea] = useState<string>(log?.newPain?.area ?? "");
  const [score, setScore] = useState<number | undefined>(log?.newPain?.score);
  const load = rpe !== undefined ? rpe * (Number(mins) || 0) : 0;
  if (log?.completed) {
    return (
      <div className="card">
        <h2>Session logged</h2>
        <div className="grid3">
          <div className="stat"><span className="v num">{log.minutes}</span><span className="u">minutes</span></div>
          <div className="stat"><span className="v num">{log.rpe}</span><span className="u">effort (0-10)</span></div>
          <div className="stat"><span className="v num">{(log.rpe ?? 0) * (log.minutes ?? 0)}</span><span className="u">training load</span></div>
        </div>
        <div className="row"><button className="btn" onClick={() => go("progress")}>See progress</button><button className="btn ghost" onClick={() => markLog(update, date, s, (l) => ({ ...l, completed: false }))}>Edit</button></div>
      </div>
    );
  }
  return (
    <div className="card">
      <h2>How hard was it?</h2>
      <Scale id="q-rpe" label="Whole-session effort" min={0} max={10} value={rpe} onChange={setRpe} anchors={["0 Rest", "10 Max"]} />
      <div className="row" style={{ alignItems: "flex-end" }}>
        <div className="field" style={{ width: 140 }}>
          <label htmlFor="mins">Minutes</label>
          <input className="input num" id="mins" inputMode="numeric" value={mins} onChange={(e) => setMins(e.target.value)} />
        </div>
        {rpe !== undefined && <span className="muted">Load: <span className="num">{load}</span> ({rpe} × {mins} min)</span>}
      </div>
      <div className="stack">
        <span className="label">Any new pain?</span>
        <div className="row">
          <button className="pill" aria-pressed={!pain} onClick={() => setPain(false)}>No</button>
          <button className="pill" aria-pressed={pain} onClick={() => setPain(true)}>Yes</button>
        </div>
        {pain && (
          <>
            <div className="pills">{BODY_AREAS.map((b) => <button key={b.area} className="pill" aria-pressed={area === b.area} onClick={() => setArea(b.area)}>{areaLabel(b.area)}</button>)}</div>
            <Scale id="q-newpain" label="Pain now (0-10)" min={0} max={10} value={score} onChange={setScore} />
            <p className="small muted">Coach will ask about it at your next check-in.</p>
          </>
        )}
      </div>
      <div className="row">
        <button className="btn primary" disabled={rpe === undefined} onClick={() => {
          markLog(update, date, s, (l) => ({ ...l, completed: true, rpe, minutes: Number(mins) || s.minutes, newPain: pain && area ? { area, score: score ?? 0 } : null }));
          update((st) => {
            let prof = st.profile;
            for (const b of s.blocks) for (const it of b.items) { const best = st.logs[date]?.sets[it.id]?.filter(x => x.done && x.movement === it.name && Number(x.load) > 0 && Number(x.reps) > 0).sort((a,b) => Number(b.load) - Number(a.load))[0]; if (best) prof = learnFromLog(prof, { ...it, reps: best.reps! }, Number(best.load), date); }
            return { ...st, profile: prof };
          });
        }}>Log session</button>
      </div>
    </div>
  );
}

function NextUp() {
  const { state } = useApp();
  for (let i = 1; i <= 7; i++) {
    const d = addDays(today(), i);
    const s = buildSession(state.profile, d, { tier: state.tier });
    if (s.kind !== "rest" && s.kind !== "recovery") {
      return <div className="card tight"><span className="eyebrow">Next session · {pretty(d)}</span><h3>{s.title}</h3><span className="muted small">~{s.minutes} min</span></div>;
    }
  }
  return null;
}
