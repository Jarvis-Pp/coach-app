import { useMemo, useState } from "react";
import type { Profile, Weekday, Tier } from "../engine/types";
import { useApp } from "./bits";
import { SPORTS, FAMILIES, RESTRICTIONS, sportById } from "../engine/data";
import { GOALS, TIERS, checkTarget } from "../engine/goals";
import { DAY_SHORT, today } from "../engine/dates";
import { sampleState } from "../engine/store";
import { LIFTS, strengthProfile, SOURCE_LABEL, round5 } from "../engine/strength";

const RESTRICTION_GROUPS: [string, string][] = [["A_allergy", "Allergies"], ["B_medical", "Medical"], ["C_ethical_religious", "Ethical or religious"], ["D_preference", "Preference"]];

export function Setup() {
  const { state, update, go } = useApp();
  const [p, setP] = useState<Profile>(state.profile);
  const [tier, setTier] = useState<Tier>(state.tier);
  const [saved, setSaved] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [copied, setCopied] = useState("");
  const set = (k: Partial<Profile>) => { setP((x) => ({ ...x, ...k })); setSaved(false); };
  const ft = Math.floor(p.heightIn / 12), inch = Math.round(p.heightIn % 12);
  const goalCheck = p.target ? checkTarget(p, p.target.changeLb, p.target.weeks) : null;
  const sport = sportById(p.sportId);
  const groups = useMemo(() => FAMILIES.map((f) => ({ f, sports: SPORTS.filter((s) => s.family_id === f.id) })), []);
  const minor = p.age < 18;

  const saveAll = () => {
    update((s) => {
      const fresh = s.sample ? { checkins: {}, logs: {}, weights: [], issues: [] } : {};
      const startDate = s.sample ? today() : p.startDate;
      return { ...s, ...fresh, sample: false, tier, profile: { ...p, startDate, name: p.name.replace(" (sample)", "") } };
    });
    setSaved(true);
  };

  return (
    <>
      <header className="hero">
        <div className="stack"><span className="eyebrow">My plan</span><h1>{state.sample ? "Set up your plan" : "Plan settings"}</h1>
          <p className="muted">Everything Coach builds comes from these answers. Change them any time.</p></div>
      </header>
      {state.sample && <div className="notice small">Saving your own plan clears the sample athlete's history and starts your week 1 today.</div>}

      <section className="card">
        <h2>Choose a plan</h2>
        <div className="grid3">
          {TIERS.map((t) => (
            <button key={t.tier} className="tier" aria-pressed={tier === t.tier} onClick={() => { setTier(t.tier); setSaved(false); }}>
              <span className="eyebrow">{t.name}</span>
              <span className="price">{t.price}<span className="small muted" style={{ fontFamily: "var(--body)", fontWeight: 400 }}> /month</span></span>
              <ul>{t.includes.map((x) => <li key={x}>{x}</li>)}</ul>
            </button>
          ))}
        </div>
        <p className="small muted">Payments aren't connected in this prototype.</p>
      </section>

      <section className="card">
        <h2>About you</h2>
        <div className="grid3">
          <div className="field"><label htmlFor="f-name">First name</label><input id="f-name" className="input" value={p.name} onChange={(e) => set({ name: e.target.value })} /></div>
          <div className="field"><label htmlFor="f-age">Age</label><input id="f-age" className="input num" inputMode="numeric" value={p.age || ""} onChange={(e) => set({ age: Number(e.target.value) || 0 })} /></div>
          <div className="field"><label htmlFor="f-sex">Sex (for calorie equations)</label><select id="f-sex" className="input" value={p.sex} onChange={(e) => set({ sex: e.target.value as Profile["sex"] })}><option value="male">Male</option><option value="female">Female</option></select></div>
          <div className="field"><label>Height</label><div className="row" style={{ flexWrap: "nowrap" }}>
            <input aria-label="Feet" id="f-ft" className="input num" inputMode="numeric" value={ft} onChange={(e) => set({ heightIn: (Number(e.target.value) || 0) * 12 + inch })} /><span>ft</span>
            <input aria-label="Inches" id="f-in" className="input num" inputMode="numeric" value={inch} onChange={(e) => set({ heightIn: ft * 12 + (Number(e.target.value) || 0) })} /><span>in</span></div></div>
          <div className="field"><label htmlFor="f-wt">Weight (lb)</label><input id="f-wt" className="input num" inputMode="decimal" value={p.weightLb || ""} onChange={(e) => set({ weightLb: Number(e.target.value) || 0 })} /></div>
        </div>
        {minor && <div className="notice small">Under 18: Coach uses youth mode. Technique first, no max lifts, no calorie deficits, and supervision from a coach or parent is recommended.</div>}
      </section>

      <section className="card">
        <h2>Your sport</h2>
        <div className="grid3">
          <div className="field"><label htmlFor="f-sport">Sport you play or train for</label>
            <select id="f-sport" className="input" value={p.sportId} onChange={(e) => set({ sportId: e.target.value })}>
              {groups.map(({ f, sports }) => <optgroup key={f.id} label={f.name.split(" (")[0]}>{sports.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>)}
            </select></div>
          <div className="field"><span className="label">Season</span><div className="pills">
            <button className="pill" aria-pressed={p.season === "off"} onClick={() => set({ season: "off" })}>Off-season</button>
            <button className="pill" aria-pressed={p.season === "in"} onClick={() => set({ season: "in" })}>In-season</button></div></div>
          <div className="field"><span className="label">Lifting experience</span><div className="pills">
            {(["beginner", "intermediate", "advanced"] as const).map((x) => <button key={x} className="pill" aria-pressed={p.experience === x} onClick={() => set({ experience: x })} style={{ textTransform: "capitalize" }}>{x}</button>)}</div></div>
        </div>
        <p className="small muted">{p.season === "in" ? sport.in_season_notes : sport.off_season_notes}</p>
      </section>

      <section className="card">
        <h2>Goal</h2>
        <div className="choice-grid">
          {GOALS.map((g) => (
            <button key={g.id} className="choice" aria-pressed={p.goal === g.id} disabled={minor && g.id === "cut"} onClick={() => set({ goal: g.id })}>
              <strong>{g.name}</strong><span className="small muted">{g.blurb}</span>
            </button>
          ))}
        </div>
        <div className="row" style={{ alignItems: "flex-end" }}>
          <div className="field" style={{ width: 170 }}><label htmlFor="f-tlb">Target change (lb, optional)</label><input id="f-tlb" className="input num" inputMode="decimal" placeholder="+6 or -10" value={p.target?.changeLb ?? ""} onChange={(e) => { const v = parseFloat(e.target.value); set({ target: isNaN(v) ? undefined : { changeLb: v, weeks: p.target?.weeks ?? 12 } }); }} /></div>
          <div className="field" style={{ width: 120 }}><label htmlFor="f-twk">In weeks</label><input id="f-twk" className="input num" inputMode="numeric" value={p.target?.weeks ?? ""} onChange={(e) => p.target && set({ target: { ...p.target, weeks: Number(e.target.value) || 0 } })} /></div>
        </div>
        {goalCheck?.message && <div className={`notice small ${goalCheck.ok ? "green" : "amber"}`}>{goalCheck.message}</div>}
      </section>

      <section className="card">
        <h2>Schedule</h2>
        <div className="field"><span className="label">Training days ({p.trainingDays.length} a week)</span>
          <div className="toggle-days">{DAY_SHORT.map((d, i) => <button key={d} aria-pressed={p.trainingDays.includes(i as Weekday)} onClick={() => { const has = p.trainingDays.includes(i as Weekday); const next = has ? p.trainingDays.filter((x) => x !== i) : [...p.trainingDays, i as Weekday].sort(); if (next.length >= 1 && next.length <= 6) set({ trainingDays: next }); }}>{d}</button>)}</div>
          {p.experience === "beginner" && p.trainingDays.length > 4 && <span className="small muted">New lifters usually do best with 2-4 days.</span>}
        </div>
        <div className="grid3">
          <div className="field"><label htmlFor="f-len">Session length</label><select id="f-len" className="input" value={p.sessionMinutes} onChange={(e) => set({ sessionMinutes: Number(e.target.value) })}>{[30, 45, 60, 75, 90].map((m) => <option key={m} value={m}>{m} minutes</option>)}</select></div>
          <div className="field"><label htmlFor="f-eq">Equipment</label><select id="f-eq" className="input" value={p.equipment} onChange={(e) => set({ equipment: e.target.value as Profile["equipment"] })}><option value="gym">Full gym</option><option value="dumbbell">Dumbbells and bands</option><option value="bodyweight">Bodyweight only</option></select></div>
        </div>
      </section>

      <section className="card">
        <h2>Food</h2>
        <p className="small muted">Used by the meal plan (Complete plan). Coach plans are built without what you select, but can't guarantee a meal is allergen-free.</p>
        {RESTRICTION_GROUPS.map(([g, label]) => {
          const list = RESTRICTIONS.filter((r) => r.tier === g);
          if (!list.length) return null;
          return <div key={g} className="field"><span className="label">{label}</span><div className="pills">{list.map((r) => <button key={r.id} className="pill" aria-pressed={p.restrictions.includes(r.id)} onClick={() => set({ restrictions: p.restrictions.includes(r.id) ? p.restrictions.filter((x) => x !== r.id) : [...p.restrictions, r.id] })}>{r.name}</button>)}</div></div>;
        })}
      </section>

      <section className="card">
        <h2>Before you start</h2>
        {([
          ["active", "Do you currently exercise at least 3 days a week?"],
          ["condition", "Do you have a known heart, kidney or metabolic condition (such as diabetes)?"],
          ["symptoms", "Do you ever have chest pain, unusual breathlessness, dizziness or fainting, ankle swelling, or a racing heartbeat with activity?"],
        ] as const).map(([k, q]) => (
          <div key={k} className="row between">
            <span style={{ flex: "1 1 320px" }}>{q}</span>
            <div className="row">
              <button className="pill" aria-pressed={p.screen?.[k] === false} onClick={() => set({ screen: { active: true, condition: false, symptoms: false, ...p.screen, [k]: false } })}>No</button>
              <button className="pill" aria-pressed={p.screen?.[k] === true} onClick={() => set({ screen: { active: true, condition: false, symptoms: false, ...p.screen, [k]: true } })}>Yes</button>
            </div>
          </div>
        ))}
        {p.screen?.symptoms && <div className="notice red small">Please see your clinician before starting a new exercise program.</div>}
        {p.screen && !p.screen.symptoms && p.screen.condition && <div className="notice amber small">{p.screen.active ? "You can keep training at a moderate level. Getting cleared before hard training may be helpful." : "Getting cleared by your clinician before you start may be helpful. Coach will keep things light to moderate."}</div>}
      </section>

      <div className="row savebar">
        <button className="btn primary" onClick={saveAll} disabled={!p.age || !p.weightLb || !p.heightIn}>{state.sample ? "Save and build my plan" : "Save changes"}</button>
        {saved && <><span className="chip green">Saved</span><button className="btn" onClick={() => go("today")}>Go to today</button></>}
      </div>

      <section className="card">
        <div className="row between"><h2>Strength numbers</h2><button className="btn small" onClick={() => go("start")}>Redo Start Here</button></div>
        {LIFTS.map(({ id, name }) => { const e = strengthProfile(p)[id]; return (
          <div key={id} className="lift-row">
            <strong>{name}</strong>
            <span className="small muted">{SOURCE_LABEL[e.source]}{e.source !== "estimated" ? ` · ${e.updated}` : ""}</span>
            <div className="row" style={{ flexWrap: "nowrap" }}>
              <input className="load" id={`f-${id}`} aria-label={`${name} one-rep max in pounds`} inputMode="decimal" value={e.e1rm} onChange={(ev) => { const v = Number(ev.target.value) || 0; set({ strength: { ...p.strength, [id]: { e1rm: v, source: "entered", updated: today() } } }); }} />
              <span className="small muted">lb 1RM</span>
            </div>
          </div>); })}
        <p className="small muted">Estimated one-rep max. Working weights are about {round5(0.8 * 100)}% of this for sets of 5. Coach updates these when you log weights.</p>
      </section>

      <section className="card">
        <h3>Your data</h3>
        <p className="small muted">In this prototype your data stays in this browser. Accounts and sync come with the full app.</p>
        <div className="row">
          <button className="btn small" onClick={() => { navigator.clipboard?.writeText(JSON.stringify(state)).then(() => setCopied("Copied"), () => setCopied("Copy blocked here")); }}>Copy a backup</button>
          {copied && <span className="small muted">{copied}</span>}
          {!confirmReset ? <button className="btn small ghost" onClick={() => setConfirmReset(true)}>Reset to sample athlete</button> : (
            <><span className="small">This erases your history.</span><button className="btn small" onClick={() => { update(() => sampleState()); setP(sampleState().profile); setConfirmReset(false); }}>Erase and reset</button><button className="btn small ghost" onClick={() => setConfirmReset(false)}>Cancel</button></>
          )}
        </div>
      </section>
    </>
  );
}
