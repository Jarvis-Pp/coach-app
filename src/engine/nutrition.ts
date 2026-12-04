// Calorie and macro targets from nutrition.json, meal templates and
// restriction swaps from diets.json. All meal content is a draft that a
// registered dietitian must review before launch.
import type { Profile, GoalId } from "./types";
import { MEAL_TEMPLATES, RESTRICTIONS, familyOf, type MealTemplate } from "./data";

export const lbToKg = (lb: number) => lb * 0.45359237;
export const inToCm = (i: number) => i * 2.54;

export function mifflin(kg: number, cm: number, age: number, sex: "male" | "female") {
  return 10 * kg + 6.25 * cm - 5 * age + (sex === "male" ? 5 : -161);
}
/** ten Haaf 2014: height in METRES. */
export function tenHaaf(kg: number, m: number, age: number, sex: "male" | "female") {
  return 11.936 * kg + 587.728 * m - 8.129 * age + 191.027 * (sex === "male" ? 1 : 0) + 29.279;
}

export interface Targets {
  rmr: number; equation: string; maintenance: number; kcal: number; range: [number, number];
  proteinG: number; carbG: number; fatG: number; notes: string[]; eaFlag?: "block" | "flag";
}

const PROTEIN: Record<GoalId, number> = { build: 1.8, bulk: 1.8, cut: 2.2, maintain: 1.5, endurance: 1.5, general_fitness: 1.4 };

export function targets(p: Profile): Targets {
  const kg = lbToKg(p.weightLb), cm = inToCm(p.heightIn);
  const general = familyOf(p.sportId).id === "recreational_general" && p.goal === "general_fitness";
  const knownFfm = p.bodyFatPct && p.bodyFatPct > 3 && p.bodyFatPct < 60 ? kg * (1 - p.bodyFatPct / 100) : null;
  const rmr = knownFfm ? 500 + 22 * knownFfm : general ? mifflin(kg, cm, p.age, p.sex) : tenHaaf(kg, cm / 100, p.age, p.sex);
  const factor = activityFactor(p);
  const maintenance = rmr * factor;
  const notes: string[] = [];
  let goal = p.goal;
  if (p.age < 18 && goal === "cut") { goal = "maintain"; notes.push("Under 18: Coach doesn't plan calorie deficits. Targets are set to fuel growth and training."); }
  let kcal = maintenance;
  if (goal === "bulk") kcal += p.experience === "beginner" ? 400 : 250;
  if (goal === "build") kcal += 200;
  if (goal === "cut") kcal += Math.max(-500, -0.2 * maintenance);

  // Energy availability floor: (intake - exercise energy) / FFM >= 30 kcal/kg.
  const ffm = knownFfm ?? kg * (p.sex === "male" ? 0.825 : 0.725);
  const exercise = maintenance - rmr * 1.2;
  const ea = (kcal - exercise) / ffm;
  let eaFlag: Targets["eaFlag"];
  if (ea < 30) { kcal = 30 * ffm + exercise; eaFlag = "block"; notes.push("Raised to keep energy availability above the safe floor (30 kcal per kg of lean mass). If you want to lose weight faster, talk to a dietitian."); }
  else if (ea < 45 && goal === "cut") { eaFlag = "flag"; notes.push("Energy availability is in the caution band. Eat more on hard training days."); }

  const vegan = p.restrictions.some((r) => r.startsWith("vegan") || r.startsWith("vegetarian") || r === "hindu_vegetarian");
  const proteinG = Math.round(kg * (vegan ? Math.max(PROTEIN[goal], 1.8) : PROTEIN[goal]));
  const fatG = Math.round((kcal * 0.27) / 9);
  const carbG = Math.max(0, Math.round((kcal - proteinG * 4 - fatG * 9) / 4));
  const k = Math.round(kcal / 10) * 10;
  return {
    rmr: Math.round(rmr), equation: knownFfm ? "Cunningham (uses your body-fat %)" : general ? "Mifflin-St Jeor" : "ten Haaf (athletes)", maintenance: Math.round(maintenance),
    kcal: k, range: [Math.round(k * 0.9 / 10) * 10, Math.round(k * 1.1 / 10) * 10], proteinG, carbG, fatG, notes, eaFlag,
  };
}

const DAILY: Record<string, number> = { sedentary: 1.2, light: 1.3, active: 1.4, very_active: 1.55 };
/** Daily activity (job, steps) plus about 0.05 per weekly training day. */
export function activityFactor(p: Profile): number {
  const n = p.trainingDays.length;
  if (!p.dailyActivity) return n <= 2 ? 1.375 : n <= 4 ? 1.55 : 1.725;
  return Math.min(2.0, DAILY[p.dailyActivity] + 0.05 * n);
}

export function nearestTemplate(kcal: number): MealTemplate {
  return [...MEAL_TEMPLATES].sort((a, b) => Math.abs(a.kcal_target - kcal) - Math.abs(b.kcal_target - kcal))[0];
}

/** Apply the user's restriction swaps to a portion line. */
export function applySwaps(line: string, restrictionIds: string[]): { text: string; swapped: boolean; swap?: string } {
  const text = line; let swapped = false; const swaps: string[] = [];
  for (const id of restrictionIds) {
    const r = RESTRICTIONS.find((x) => x.id === id);
    for (const [from, to] of Object.entries(r?.food_swaps ?? {})) {
      const key = from.replace(/\s*\(.*\)$/, "");
      const re = new RegExp(`\\b${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
      if (re.test(text) && !swaps.includes(to)) { swaps.push(`${key} → ${to}`); swapped = true; }
    }
  }
  return { text, swapped, swap: swaps.join("; ") || undefined };
}
