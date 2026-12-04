import { useMemo } from "react";
import { useApp, Locked } from "./bits";
import { targets, nearestTemplate, applySwaps } from "../engine/nutrition";
import { RESTRICTIONS, MEAL_PREP, ATHLETES_PLATE } from "../engine/data";
import { buildSession } from "../engine/program";
import { today } from "../engine/dates";

export function Meals() {
  const { state, go } = useApp();
  const p = state.profile;
  const t = useMemo(() => targets(p), [p]);
  const tpl = nearestTemplate(t.kcal);
  const plateKey = buildSession(p, today(), { tier: state.tier }).plate;
  const plate = ATHLETES_PLATE[plateKey];
  const chosen = RESTRICTIONS.filter((r) => p.restrictions.includes(r.id));
  const allergy = chosen.find((r) => r.tier === "A_allergy");
  const scale = t.kcal / tpl.kcal_target;

  if (state.tier < 3) {
    return (
      <>
        <header className="hero"><div className="stack"><span className="eyebrow">Nutrition</span><h1>Meal plan</h1></div></header>
        <Locked need={3} what="The meal plan" />
      </>
    );
  }
  return (
    <>
      <header className="hero">
        <div className="stack">
          <span className="eyebrow">Nutrition · {p.goal.replace("_", " ")}</span>
          <h1>Meal plan</h1>
          <p className="muted">Built around your training and {chosen.length ? chosen.map((r) => r.name.toLowerCase()).join(", ") : "no dietary restrictions"}.</p>
        </div>
        <button className="btn small" onClick={() => go("plan")}>Edit restrictions</button>
      </header>

      <div className="card">
        <div className="grid3">
          <div className="stat"><span className="eyebrow">Calories</span><span className="v num">{t.range[0].toLocaleString()}-{t.range[1].toLocaleString()}</span><span className="u">kcal a day (target {t.kcal.toLocaleString()})</span></div>
          <div className="stat"><span className="eyebrow">Protein</span><span className="v num">{t.proteinG} g</span><span className="u">spread over 3-5 meals</span></div>
          <div className="stat"><span className="eyebrow">Carbs</span><span className="v num">{t.carbG} g</span><span className="u">more on hard days</span></div>
          <div className="stat"><span className="eyebrow">Fat</span><span className="v num">{t.fatG} g</span><span className="u">at least 20% of calories</span></div>
        </div>
        <p className="small muted">Estimated with the {t.equation} equation (resting {t.rmr.toLocaleString()} kcal, about {t.maintenance.toLocaleString()} to maintain). Equations are a starting point; Coach adjusts from your weekly weight trend.</p>
        {t.notes.map((n) => <div key={n} className={`notice ${t.eaFlag === "block" ? "red" : "amber"} small`}>{n}</div>)}
      </div>

      <div className="grid2">
        <div className="card">
          <span className="eyebrow">Today's plate · {plateKey} day</span>
          <PlateChart veg={plate.vegetables_fruit} grain={plate.grains_starch} protein={plate.lean_protein} />
          <p className="small muted">{cap(plate.use_when)}. Fats: {plate.fat_tsp.join("-")} tsp per meal{plate.fruit_side ? ", plus a fruit side" : ""}.</p>
        </div>
        <div className="card">
          <span className="eyebrow">Meal prep</span>
          <h3>Cook twice a week</h3>
          <p className="small">{cap(MEAL_PREP.cook_schedule.default)}.</p>
          <p className="small">Batch 2 proteins, 2 starches, a tray of roasted vegetables and 1-2 sauces. Build plates by training-day type.</p>
          <p className="small muted">{cap(MEAL_PREP.storage.rule)}.</p>
        </div>
      </div>

      {p.eating && (
        <div className="card">
          <span className="eyebrow">Your eating pattern</span>
          <p>{p.eating.mealsPerDay} meals a day{p.eating.mealsPerDay < tpl.meals.length ? `. The template below has ${tpl.meals.length}; fold the snacks into your meals` : ""}. {p.eating.prepMinutes === 0 ? "No prep time, so lean on ready-cooked proteins, microwave rice and bagged salad." : p.eating.prepMinutes < 90 ? "One short cook session a week, plus quick assembly." : "Enough time for the two-session batch cook below."}</p>
          {p.eating.habits.length > 0 && <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>{p.eating.habits.map((h) => HABIT_TIPS[h] && <li key={h}>{HABIT_TIPS[h]}</li>)}</ul>}
          {p.eating.eatsOutPerWeek >= 4 && <p className="small muted">Eating out {p.eating.eatsOutPerWeek}+ times a week: pick a protein-first main, a starch and a vegetable, and skip the sweet drink.</p>}
        </div>
      )}

      <div className="card">
        <div className="row between">
          <h2>A day of eating</h2>
          <span className="chip num">{tpl.kcal_target.toLocaleString()} kcal template{Math.abs(scale - 1) > 0.05 ? ` · portions × ${scale.toFixed(2)}` : ""}</span>
        </div>
        <div>
          {tpl.meals.map((m) => (
            <div key={m.meal} className="meal">
              <div className="stack" style={{ gap: 0 }}><strong>{m.meal}</strong><span className="num small muted">{m.time}</span></div>
              <ul>{m.portion_examples.map((x) => { const s = applySwaps(x, p.restrictions); return <li key={x}>{s.text}{s.swap && <> <span className="swap small">Swap: {s.swap}</span></>}</li>; })}</ul>
              <span className="num small muted">{Math.round(m.approx.kcal * scale)} kcal · {Math.round(m.approx.protein_g * scale)} g P</span>
            </div>
          ))}
        </div>
        {p.restrictions.length > 0 && <p className="small muted">Highlighted swaps keep each meal inside your restrictions.</p>}
      </div>

      {chosen.length > 0 && (
        <div className="grid2">
          {chosen.map((r) => (
            <div key={r.id} className="card tight">
              <h3>{r.name}</h3>
              {r.nutrients_at_risk?.length ? <p className="small"><strong>Watch:</strong> {r.nutrients_at_risk.join(", ")}</p> : null}
              {r.fixes?.length ? <p className="small"><strong>Easy fixes:</strong> {r.fixes.join("; ")}</p> : null}
            </div>
          ))}
        </div>
      )}
      {allergy?.safety && <div className="notice small">{allergy.safety}</div>}
      <p className="small muted">Meal templates are drafts that a registered dietitian will review before launch. Portions and macros are approximate.</p>
    </>
  );
}

const HABIT_TIPS: Record<string, string> = {
  skip_breakfast: "Skipping breakfast: start with something small and protein-first, like Greek yogurt or a shake, especially on morning training days.",
  late_snacking: "Late snacking: make it planned. A casein-rich snack (cottage cheese, Greek yogurt) before bed counts toward protein.",
  sweet_drinks: "Sweet drinks: swap for water or sparkling water most of the time; keep sports drinks for long or hot sessions.",
  low_veg: "Few vegetables: add one fist of vegetables to lunch and dinner. Frozen and bagged count.",
  low_protein: "Low protein: build each meal around a palm or two of protein first.",
  fast_food: "Fast food: grilled chicken or a burrito bowl hits your protein without blowing the day.",
  under_eat: "Forgetting to eat: keep two grab-and-go options in your bag (bar, fruit, jerky).",
  alcohol: "Alcohol: it slows recovery. Keep it away from the night after hard sessions and drink water alongside.",
};

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function PlateChart({ veg, grain, protein }: { veg: number; grain: number; protein: number }) {
  const segs = [
    { v: veg, label: "Vegetables + fruit", c: "var(--green)" },
    { v: grain, label: "Grains + starch", c: "var(--chalk)" },
    { v: protein, label: "Lean protein", c: "var(--clay)" },
  ];
  let a = -Math.PI / 2;
  const R = 70, C = 80;
  return (
    <div className="row" style={{ gap: 18, flexWrap: "nowrap" }}>
      <svg viewBox="0 0 160 160" width="140" height="140" role="img" aria-label="Plate proportions">
        {segs.map((s) => {
          const a2 = a + s.v * Math.PI * 2;
          const d = `M${C},${C} L${C + R * Math.cos(a)},${C + R * Math.sin(a)} A${R},${R} 0 ${s.v > 0.5 ? 1 : 0} 1 ${C + R * Math.cos(a2)},${C + R * Math.sin(a2)} Z`;
          a = a2;
          return <path key={s.label} d={d} fill={s.c} stroke="var(--surface)" strokeWidth="3" />;
        })}
        <circle cx={C} cy={C} r={R + 6} fill="none" stroke="var(--line)" strokeWidth="2" />
      </svg>
      <div className="stack" style={{ gap: 6 }}>
        {segs.map((s) => <span key={s.label} className="row small" style={{ gap: 8, flexWrap: "nowrap" }}><span style={{ width: 10, height: 10, borderRadius: 3, background: s.c, flex: "none" }} />{s.label} <span className="num muted">{Math.round(s.v * 100)}%</span></span>)}
      </div>
    </div>
  );
}
