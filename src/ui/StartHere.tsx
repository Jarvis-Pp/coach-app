import { useMemo, useState } from "react";
import type { Profile, Weekday, Tier, Lift, DailyActivity, EatingHabits } from "../engine/types";
import { useApp } from "./bits";
import { SPORTS, FAMILIES, RESTRICTIONS, sportById } from "../engine/data";
import { GOALS, TIERS, checkTarget } from "../engine/goals";
import { DAY_SHORT, today } from "../engine/dates";
import { LIFTS, epley, estimate1RM, round5, SOURCE_LABEL, strengthProfile } from "../engine/strength";
import { targets } from "../engine/nutrition";
import { weekTemplate, DAY_TITLES } from "../engine/program";

export const RESTRICTION_GROUPS: [string, string][] = [["A_allergy", "Allergies"], ["B_medical", "Medical"], ["C_ethical_religious", "Ethical or religious"], ["D_preference", "Preference"]];

const STEPS = ["You", "Activity", "Goals", "Strength", "Eating", "Schedule", "Your profile"];

const ACTIVITY: { id: DailyActivity; name: string; blurb: string }[] = [
  { id: "sedentary", name: "Mostly sitting", blurb: "Desk job, under ~5,000 steps a day" },
  { id: "light", name: "Lightly active", blurb: "On your feet some, 5-8k steps" },
  { id: "active", name: "Active", blurb: "On your feet most of the day, 8-12k steps" },
  { id: "very_active", name: "Very active", blurb: "Physical job or 12k+ steps" },
];

export const PRIORITIES: { id: string; name: string }[] = [
  { id: "strength", name: "Get stronger" }, { id: "speed_power", name: "Speed and explosiveness" }, { id: "size", name: "Build muscle size" },
  { id: "conditioning", name: "Conditioning and stamina" }, { id: "mobility", name: "Mobility and flexibility" }, { id: "lose_fat", name: "Lose body fat" },
  { id: "injury", name: "Stay injury-free" }, { id: "energy", name: "Better energy and sleep" },
];

const HABITS: { id: string; name: string }[] = [
  { id: "skip_breakfast", name: "I often skip breakfast" }, { id: "late_snacking", name: "I snack late at night" },
  { id: "sweet_drinks", name: "I drink soda or sweet drinks" }, { id: "low_veg", name: "I eat few vegetables" },
  { id: "low_protein", name: "I don't get much protein" }, { id: "fast_food", name: "Fast food a few times a week" },
  { id: "under_eat", name: "I forget to eat on busy days" }, { id: "alcohol", name: "Alcohol most weekends" },
];

type LiftEntry = { load: string; reps: string };

export function StartHere() {
  const { state, update, go } = useApp();
  const base = state.profile;
  const [step, setStep] = useState(0);
  const [p, setP] = useState<Profile>(() => state.sample
    ? { ...base, name: "", sessionMinutes: 75, trainingDays: [0, 1, 2], target: undefined, restrictions: [], screen: undefined, priorities: [], dailyActivity: undefined, bodyFatPct: undefined, strength: undefined, eating: undefined }
    : base);
  const [tier, setTier] = useState<Tier>(state.tier);
  const [unknown, setUnknown] = useState<boolean>(() => !base.strength || state.sample);
  const [lifts, setLifts] = useState<Record<Lift, LiftEntry>>(() => {
    const o = {} as Record<Lift, LiftEntry>;
    for (const { id } of LIFTS) { const e = base.strength?.[id]; o[id] = { load: e && e.source !== "estimated" && !state.sample ? String(e.e1rm) : "", reps: "1" }; }
    return o;
  });
  const set = (k: Partial<Profile>) => setP((x) => ({ ...x, ...k }));
  const eat: EatingHabits = p.eating ?? { mealsPerDay: 3, cooking: "basic", prepMinutes: 60, eatsOutPerWeek: 2, habits: [] };
  const setEat = (k: Partial<EatingHabits>) => set({ eating: { ...eat, ...k } });
  const ft = Math.floor(p.heightIn / 12), inch = Math.round(p.heightIn % 12);
  const minor = p.age > 0 && p.age < 18;

  const strength = useMemo(() => {
    const out: NonNullable<Profile["strength"]> = {};
    for (const { id } of LIFTS) {
      const l = Number(lifts[id].load), r = Number(lifts[id].reps) || 1;
      out[id] = !unknown && l > 0 && r <= 12
        ? { e1rm: round5(epley(l, r)), source: "entered", updated: today() }
        : { e1rm: estimate1RM(p, id), source: "estimated", updated: today() };
    }
    return out;
  }, [lifts, unknown, p.sex, p.age, p.weightLb, p.experience]);

  const full: Profile = { ...p, eating: eat, strength, onboarded: true };
  const valid = [
    p.name.trim() && p.age >= 13 && p.heightIn >= 48 && p.weightLb >= 70,
    !!p.dailyActivity,
    !!p.goal,
    true, true,
    p.trainingDays.length >= 1 && !!p.screen,
    true,
  ];
  const finish = () => {
    update((s) => ({
      ...s, ...(s.sample ? { checkins: {}, logs: {}, weights: [{ date: today(), lb: p.weightLb }], issues: [] } : {}),
      sample: false, tier, profile: { ...full, startDate: s.sample ? today() : s.profile.startDate },
    }));
    go("today");
  };

  return (
    <>
      <header className="hero">
        <div className="stack">
          <span className="eyebrow">Start here · step {step + 1} of {STEPS.length}</span>
          <h1>{["Tell us about you", "How active are you?", "What are you after?", "Your strength numbers", "How you eat", "Your week", "Your profile"][step]}</h1>
          <p className="muted">{["Your plan, calories and starting weights are built from these answers.", "Daily movement changes how much fuel you need. Your sport shapes the training.", "Pick a main goal and what you want to get better at.", "Enter a recent set for each lift, or let Coach estimate a starting point.", "So the meal plan fits your real life.", "Pick the days you can train. You can change them any time.", "Here's what Coach built from your answers. Edit anything before you start."][step]}</p>
        </div>
      </header>

      <div className="progress-line" aria-hidden="true">{STEPS.map((s, i) => <span key={s} className={i <= step ? "on" : ""} />)}</div>
      <nav className="pills" aria-label="Start here steps">
        {STEPS.map((s, i) => <button key={s} className="pill" aria-pressed={i === step} disabled={i > step && !valid.slice(0, i).every(Boolean)} onClick={() => setStep(i)}>{i + 1}. {s}</button>)}
      </nav>

      {step === 0 && (
        <section className="card">
          <div className="grid3">
            <div className="field"><label htmlFor="s-name">First name</label><input id="s-name" className="input" value={p.name} onChange={(e) => set({ name: e.target.value })} placeholder="Blake" /></div>
            <div className="field"><label htmlFor="s-age">Age</label><input id="s-age" className="input num" inputMode="numeric" value={p.age || ""} onChange={(e) => set({ age: Number(e.target.value) || 0 })} /></div>
            <div className="field"><label htmlFor="s-sex">Sex (used for calorie and strength equations)</label><select id="s-sex" className="input" value={p.sex} onChange={(e) => set({ sex: e.target.value as Profile["sex"] })}><option value="male">Male</option><option value="female">Female</option></select></div>
            <div className="field"><label>Height</label><div className="row" style={{ flexWrap: "nowrap" }}>
              <input aria-label="Feet" id="s-ft" className="input num" inputMode="numeric" value={ft || ""} onChange={(e) => set({ heightIn: (Number(e.target.value) || 0) * 12 + inch })} /><span>ft</span>
              <input aria-label="Inches" id="s-in" className="input num" inputMode="numeric" value={inch} onChange={(e) => set({ heightIn: ft * 12 + (Number(e.target.value) || 0) })} /><span>in</span></div></div>
            <div className="field"><label htmlFor="s-wt">Weight (lb)</label><input id="s-wt" className="input num" inputMode="decimal" value={p.weightLb || ""} onChange={(e) => set({ weightLb: Number(e.target.value) || 0 })} /></div>
            <div className="field"><label htmlFor="s-bf">Body fat % (optional)</label><input id="s-bf" className="input num" inputMode="decimal" placeholder="Skip if unsure" value={p.bodyFatPct ?? ""} onChange={(e) => { const v = parseFloat(e.target.value); set({ bodyFatPct: isNaN(v) ? undefined : v }); }} /></div>
          </div>
          {p.age > 0 && p.age < 13 && <div className="notice red small">Coach is for ages 13 and up.</div>}
          {minor && <div className="notice small">Under 18: youth mode is on. Technique first, no max lifts, no calorie deficits.</div>}
        </section>
      )}

      {step === 1 && (
        <section className="card">
          <span className="label">Outside of workouts, your day is</span>
          <div className="choice-grid">{ACTIVITY.map((a) => <button key={a.id} className="choice" aria-pressed={p.dailyActivity === a.id} onClick={() => set({ dailyActivity: a.id })}><strong>{a.name}</strong><span className="small muted">{a.blurb}</span></button>)}</div>
          <div className="grid3">
            <div className="field"><label htmlFor="s-sport">Sport you play or train for</label>
              <select id="s-sport" className="input" value={p.sportId} onChange={(e) => set({ sportId: e.target.value })}>
                {FAMILIES.map((f) => <optgroup key={f.id} label={f.name.split(" (")[0]}>{SPORTS.filter((s) => s.family_id === f.id).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>)}
              </select></div>
            <div className="field"><span className="label">Season</span><div className="pills">
              <button className="pill" aria-pressed={p.season === "off"} onClick={() => set({ season: "off" })}>Off-season</button>
              <button className="pill" aria-pressed={p.season === "in"} onClick={() => set({ season: "in" })}>In-season</button></div></div>
            <div className="field"><span className="label">How long have you lifted weights?</span><div className="pills">
              {([["beginner", "Under 1 year"], ["intermediate", "1-3 years"], ["advanced", "3+ years"]] as const).map(([x, l]) => <button key={x} className="pill" aria-pressed={p.experience === x} onClick={() => set({ experience: x })}>{l}</button>)}</div></div>
          </div>
          <p className="small muted">{sportById(p.sportId).name}: {p.season === "in" ? sportById(p.sportId).in_season_notes : sportById(p.sportId).off_season_notes}</p>
        </section>
      )}

      {step === 2 && (
        <section className="card">
          <span className="label">Main goal</span>
          <div className="choice-grid">{GOALS.map((g) => <button key={g.id} className="choice" aria-pressed={p.goal === g.id} disabled={minor && g.id === "cut"} onClick={() => set({ goal: g.id })}><strong>{g.name}</strong><span className="small muted">{g.blurb}</span></button>)}</div>
          <span className="label">What do you want to get better at? Pick any.</span>
          <div className="pills">{PRIORITIES.map((x) => <button key={x.id} className="pill" aria-pressed={!!p.priorities?.includes(x.id)} onClick={() => set({ priorities: p.priorities?.includes(x.id) ? p.priorities.filter((y) => y !== x.id) : [...(p.priorities ?? []), x.id] })}>{x.name}</button>)}</div>
          <div className="row" style={{ alignItems: "flex-end" }}>
            <div className="field" style={{ width: 180 }}><label htmlFor="s-tlb">Weight change (lb, optional)</label><input id="s-tlb" className="input num" inputMode="decimal" placeholder="+6 or -10" value={p.target?.changeLb ?? ""} onChange={(e) => { const v = parseFloat(e.target.value); set({ target: isNaN(v) ? undefined : { changeLb: v, weeks: p.target?.weeks ?? 12 } }); }} /></div>
            <div className="field" style={{ width: 120 }}><label htmlFor="s-twk">In weeks</label><input id="s-twk" className="input num" inputMode="numeric" value={p.target?.weeks ?? ""} onChange={(e) => p.target && set({ target: { ...p.target, weeks: Number(e.target.value) || 0 } })} /></div>
          </div>
          {p.target && (() => { const c = checkTarget(p, p.target.changeLb, p.target.weeks); return c.message ? <div className={`notice small ${c.ok ? "green" : "amber"}`}>{c.message}</div> : null; })()}
        </section>
      )}

      {step === 3 && (
        <section className="card">
          <div className="row">
            <button className="pill" aria-pressed={!unknown} onClick={() => setUnknown(false)}>I know my numbers</button>
            <button className="pill" aria-pressed={unknown} onClick={() => setUnknown(true)}>I don't know them</button>
          </div>
          {!unknown && <p className="small muted">Enter a recent heavy set: the weight and how many clean reps you got (1-12). Coach converts it to an estimated one-rep max. Leave a lift blank and Coach estimates it.</p>}
          {unknown && <p className="small muted">Coach starts you from typical numbers for your sex, age, bodyweight and lifting experience. These are deliberately middle-of-the-road; after your first few logged sessions, your real weights replace them.</p>}
          <div className="stack">
            {LIFTS.map(({ id, name }) => (
              <div key={id} className="lift-row">
                <strong>{name}</strong>
                {!unknown ? (
                  <div className="row" style={{ flexWrap: "nowrap" }}>
                    <input className="load" id={`s-${id}-load`} aria-label={`${name} weight in pounds`} inputMode="decimal" placeholder="lb" value={lifts[id].load} onChange={(e) => setLifts((l) => ({ ...l, [id]: { ...l[id], load: e.target.value } }))} />
                    <span>×</span>
                    <input className="load" style={{ width: 60 }} id={`s-${id}-reps`} aria-label={`${name} reps`} inputMode="numeric" value={lifts[id].reps} onChange={(e) => setLifts((l) => ({ ...l, [id]: { ...l[id], reps: e.target.value } }))} />
                    <span className="small muted">reps</span>
                  </div>
                ) : <span />}
                <span className="num">{strength[id]!.e1rm} lb <span className="small muted">1RM · {SOURCE_LABEL[strength[id]!.source]}</span></span>
              </div>
            ))}
          </div>
          {minor && <p className="small muted">Under 18: Coach never asks for max attempts. These numbers only set starting weights.</p>}
          <p className="small muted">Don't test a max just for this. A recent set of 3-8 reps gives a safer, good-enough estimate.</p>
        </section>
      )}

      {step === 4 && (
        <section className="card">
          <div className="grid3">
            <div className="field"><label htmlFor="s-meals">Meals a day (including snacks)</label><select id="s-meals" className="input" value={eat.mealsPerDay} onChange={(e) => setEat({ mealsPerDay: Number(e.target.value) })}>{[2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}</select></div>
            <div className="field"><label htmlFor="s-cook">Cooking</label><select id="s-cook" className="input" value={eat.cooking} onChange={(e) => setEat({ cooking: e.target.value as EatingHabits["cooking"] })}><option value="none">I don't really cook</option><option value="basic">Simple meals</option><option value="enjoys">I like to cook</option></select></div>
            <div className="field"><label htmlFor="s-prep">Time for meal prep per week</label><select id="s-prep" className="input" value={eat.prepMinutes} onChange={(e) => setEat({ prepMinutes: Number(e.target.value) })}>{[[0, "None"], [30, "30 min"], [60, "1 hour"], [120, "2 hours"], [180, "3+ hours"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
            <div className="field"><label htmlFor="s-out">Meals out or delivered per week</label><select id="s-out" className="input" value={eat.eatsOutPerWeek} onChange={(e) => setEat({ eatsOutPerWeek: Number(e.target.value) })}>{[0, 1, 2, 4, 7, 10].map((n) => <option key={n} value={n}>{n === 10 ? "10+" : n}</option>)}</select></div>
          </div>
          <span className="label">Any of these sound like you?</span>
          <div className="pills">{HABITS.map((h) => <button key={h.id} className="pill" aria-pressed={eat.habits.includes(h.id)} onClick={() => setEat({ habits: eat.habits.includes(h.id) ? eat.habits.filter((x) => x !== h.id) : [...eat.habits, h.id] })}>{h.name}</button>)}</div>
          <span className="label">Allergies and dietary restrictions</span>
          {RESTRICTION_GROUPS.map(([g, label]) => (
            <div key={g} className="field"><span className="small muted">{label}</span><div className="pills">{RESTRICTIONS.filter((r) => r.tier === g).map((r) => <button key={r.id} className="pill" aria-pressed={p.restrictions.includes(r.id)} onClick={() => set({ restrictions: p.restrictions.includes(r.id) ? p.restrictions.filter((x) => x !== r.id) : [...p.restrictions, r.id] })}>{r.name}</button>)}</div></div>
          ))}
          <p className="small muted">Plans are built without what you select, but Coach can't guarantee a meal is allergen-free. Always check labels.</p>
        </section>
      )}

      {step === 5 && (
        <section className="card">
          <div className="field"><span className="label">Training days ({p.trainingDays.length} a week)</span>
            <div className="toggle-days">{DAY_SHORT.map((d, i) => <button key={d} aria-pressed={p.trainingDays.includes(i as Weekday)} onClick={() => { const has = p.trainingDays.includes(i as Weekday); const next = has ? p.trainingDays.filter((x) => x !== i) : [...p.trainingDays, i as Weekday].sort(); if (next.length <= 6) set({ trainingDays: next }); }}>{d}</button>)}</div></div>
          <div className="grid3">
            <div className="field"><label htmlFor="s-len">Session length</label><select id="s-len" className="input" value={p.sessionMinutes} onChange={(e) => set({ sessionMinutes: Number(e.target.value) })}>{[30, 45, 60, 75, 90].map((m) => <option key={m} value={m}>{m} minutes</option>)}</select></div>
            <div className="field"><label htmlFor="s-eq">Equipment</label><select id="s-eq" className="input" value={p.equipment} onChange={(e) => set({ equipment: e.target.value as Profile["equipment"] })}><option value="gym">Full gym</option><option value="dumbbell">Dumbbells and bands</option><option value="bodyweight">Bodyweight only</option></select></div>
          </div>
          <span className="label">Health check (required)</span>
          {([["active", "Do you currently exercise at least 3 days a week?"], ["condition", "Do you have a known heart, kidney or metabolic condition (such as diabetes)?"], ["symptoms", "Do you ever have chest pain, unusual breathlessness, dizziness or fainting, ankle swelling, or a racing heartbeat with activity?"]] as const).map(([k, q]) => (
            <div key={k} className="row between">
              <span style={{ flex: "1 1 320px" }}>{q}</span>
              <div className="row">{[false, true].map((v) => <button key={String(v)} className="pill" aria-pressed={p.screen?.[k] === v} onClick={() => set({ screen: { active: true, condition: false, symptoms: false, ...p.screen, [k]: v } })}>{v ? "Yes" : "No"}</button>)}</div>
            </div>
          ))}
          {p.screen?.symptoms && <div className="notice red small">Please see your clinician before starting a new exercise program.</div>}
        </section>
      )}

      {step === 6 && <Review p={full} tier={tier} setTier={setTier} onEdit={setStep} />}

      <div className="row savebar between">
        <button className="btn" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>Back</button>
        {step < STEPS.length - 1
          ? <button className="btn primary" disabled={!valid[step]} onClick={() => { setStep((s) => s + 1); window.scrollTo({ top: 0 }); }}>Next: {STEPS[step + 1]}</button>
          : <button className="btn primary" onClick={finish}>Build my plan</button>}
      </div>
    </>
  );
}

function Review({ p, tier, setTier, onEdit }: { p: Profile; tier: Tier; setTier: (t: Tier) => void; onEdit: (s: number) => void }) {
  const t = targets(p);
  const s = strengthProfile(p);
  const ft = Math.floor(p.heightIn / 12), inch = Math.round(p.heightIn % 12);
  const g = GOALS.find((x) => x.id === p.goal)!;
  const rows: [string, string, number][] = [
    ["Body", `${p.age} yrs · ${p.sex} · ${ft}'${inch}" · ${p.weightLb} lb${p.bodyFatPct ? ` · ${p.bodyFatPct}% body fat` : ""}`, 0],
    ["Activity", `${ACTIVITY.find((a) => a.id === p.dailyActivity)?.name ?? "-"} · ${sportById(p.sportId).name}, ${p.season === "in" ? "in-season" : "off-season"} · ${p.experience} lifter`, 1],
    ["Goal", `${g.name}${p.target ? ` · ${p.target.changeLb > 0 ? "+" : ""}${p.target.changeLb} lb in ${p.target.weeks} weeks` : ""}${p.priorities?.length ? ` · ${p.priorities.map((x) => PRIORITIES.find((y) => y.id === x)?.name.toLowerCase()).join(", ")}` : ""}`, 2],
    ["Eating", `${p.eating?.mealsPerDay} meals a day · ${p.restrictions.length ? p.restrictions.map((r) => RESTRICTIONS.find((x) => x.id === r)?.name).join(", ") : "no restrictions"}`, 4],
    ["Schedule", `${p.trainingDays.map((d) => DAY_SHORT[d]).join(", ")} · ${p.sessionMinutes} min · ${p.equipment === "gym" ? "full gym" : p.equipment === "dumbbell" ? "dumbbells" : "bodyweight"}`, 5],
  ];
  return (
    <>
      <section className="card">
        {rows.map(([k, v, i]) => (
          <div key={k} className="row between" style={{ flexWrap: "nowrap", alignItems: "flex-start" }}>
            <div className="stack" style={{ gap: 0 }}><span className="eyebrow">{k}</span><span>{v}</span></div>
            <button className="btn small ghost" onClick={() => onEdit(i)}>Edit</button>
          </div>
        ))}
      </section>
      <div className="grid2">
        <section className="card">
          <div className="row between"><h3>Strength profile</h3><button className="btn small ghost" onClick={() => onEdit(3)}>Edit</button></div>
          {LIFTS.map(({ id, name }) => <div key={id} className="row between"><span>{name}</span><span><span className="num">{s[id].e1rm} lb</span> <span className="chip">{SOURCE_LABEL[s[id].source]}</span></span></div>)}
          <p className="small muted">Starting weights in your workouts come from these, and update as you log.</p>
        </section>
        <section className="card">
          <h3>Daily fuel</h3>
          <div className="row between"><span>Calories</span><span className="num">{t.range[0].toLocaleString()}-{t.range[1].toLocaleString()}</span></div>
          <div className="row between"><span>Protein</span><span className="num">{t.proteinG} g</span></div>
          <div className="row between"><span>Carbs · fat</span><span className="num">{t.carbG} g · {t.fatG} g</span></div>
          <p className="small muted">From the {t.equation} equation and your activity level.</p>
        </section>
      </div>
      <section className="card">
        <h3>Your training week</h3>
        <div className="pills">{weekTemplate(p).map((d, i) => <span key={i} className="chip turf">{DAY_SHORT[[...p.trainingDays].sort((a, b) => a - b)[i]]}: {DAY_TITLES[d]}</span>)}</div>
      </section>
      <section className="card">
        <h3>Choose a plan</h3>
        <div className="grid3">
          {TIERS.map((x) => (
            <button key={x.tier} className="tier" aria-pressed={tier === x.tier} onClick={() => setTier(x.tier)}>
              <span className="eyebrow">{x.name}</span>
              <span className="price">{x.price}<span className="small muted" style={{ fontFamily: "var(--body)", fontWeight: 400 }}> /month</span></span>
              <ul>{x.includes.map((i) => <li key={i}>{i}</li>)}</ul>
            </button>
          ))}
        </div>
        <p className="small muted">Payments aren't connected in this prototype.</p>
      </section>
    </>
  );
}

