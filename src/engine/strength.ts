// Strength profile: entered numbers, population estimates when the user has none,
// and learning from logged sets. Estimates are starting points only; they are
// replaced as soon as the user logs real weights.
import type { Profile, Lift, LiftEstimate, Experience, WorkItem } from "./types";

export const LIFTS: { id: Lift; name: string }[] = [
  { id: "squat", name: "Back squat" }, { id: "bench", name: "Bench press" }, { id: "deadlift", name: "Deadlift" },
];

/** Epley estimated 1-rep max. */
export const epley = (load: number, reps: number) => (reps <= 1 ? load : load * (1 + reps / 30));
/** Load you can lift for `reps` reps leaving `rir` in reserve. */
export const loadFor = (e1rm: number, reps: number, rir: number) => e1rm / (1 + (reps + rir) / 30);
export const round5 = (x: number) => Math.round(x / 5) * 5;

// 1RM as a multiple of bodyweight, by sex and training level. Commonly used
// practitioner strength standards (rounded); not from the research notes and
// need review. "beginner" here means a few months of lifting.
const STANDARDS: Record<"male" | "female", Record<Experience, Record<Lift, number>>> = {
  male: {
    beginner: { squat: 0.9, bench: 0.65, deadlift: 1.1 },
    intermediate: { squat: 1.5, bench: 1.05, deadlift: 1.8 },
    advanced: { squat: 2.0, bench: 1.4, deadlift: 2.4 },
  },
  female: {
    beginner: { squat: 0.6, bench: 0.4, deadlift: 0.75 },
    intermediate: { squat: 1.05, bench: 0.65, deadlift: 1.3 },
    advanced: { squat: 1.5, bench: 0.9, deadlift: 1.8 },
  },
};

/** Age factor: strength roughly flat 20-40, about 1%/year lower after 40; youth lower. */
export function ageFactor(age: number) {
  if (age < 14) return 0.55;
  if (age < 18) return 0.7 + (age - 14) * 0.06;
  if (age <= 40) return 1;
  return Math.max(0.6, 1 - (age - 40) * 0.01);
}

/**
 * Estimate from age, sex, bodyweight and experience. Heavier lifters lift more in
 * absolute terms but less per pound, so bodyweight is scaled to the 2/3 power
 * around a 165 lb reference. Height mostly acts through bodyweight here.
 */
export function estimate1RM(p: Pick<Profile, "sex" | "age" | "weightLb" | "experience">, lift: Lift): number {
  const ref = p.sex === "male" ? 180 : 140;
  const allometric = ref * Math.pow(p.weightLb / ref, 2 / 3);
  return round5(STANDARDS[p.sex][p.experience][lift] * allometric * ageFactor(p.age));
}

export function strengthProfile(p: Profile): Record<Lift, LiftEstimate> {
  const out = {} as Record<Lift, LiftEstimate>;
  for (const { id } of LIFTS) out[id] = p.strength?.[id] ?? { e1rm: estimate1RM(p, id), source: "estimated", updated: p.startDate };
  return out;
}

/** Which tracked lift an exercise draws on, and what share of that lift's max it uses. */
export function liftFor(name: string): { lift: Lift; share: number } | null {
  const n = name.toLowerCase();
  if (n === "back squat") return { lift: "squat", share: 1 };
  if (n === "deadlift") return { lift: "deadlift", share: 1 };
  if (n === "bench press") return { lift: "bench", share: 1 };
  if (n === "romanian deadlift") return { lift: "deadlift", share: 0.7 };
  if (n === "standing overhead press") return { lift: "bench", share: 0.62 };
  if (n.startsWith("goblet squat")) return { lift: "squat", share: 0.35 };
  if (n === "dumbbell bench press") return { lift: "bench", share: 0.38 }; // per dumbbell
  if (n === "dumbbell romanian deadlift") return { lift: "deadlift", share: 0.28 }; // per dumbbell
  return null;
}

const top = (reps: string) => { const m = reps.match(/(\d+)(?:-(\d+))?/); return m ? Number(m[2] ?? m[1]) : 5; };
const rirOf = (effort?: string) => { const m = effort?.match(/(\d)(?:-(\d))? reps in reserve/); if (m) return Number(m[1]); const r = effort?.match(/RPE (\d+)/); return r ? 10 - Number(r[1]) : 2; };

/** Suggested working weight (lb) for an item, or null. */
export function suggestedLoad(p: Profile, it: WorkItem): number | null {
  const m = liftFor(it.name);
  if (!m) return null;
  const e = strengthProfile(p)[m.lift].e1rm * m.share;
  return Math.max(5, round5(loadFor(e, top(it.reps), rirOf(it.effort))));
}

/** Update the estimate from a logged working weight (assumes the reps target was met). */
export function learnFromLog(p: Profile, it: WorkItem, loadLb: number, date: string): Profile {
  const m = liftFor(it.name);
  if (!m || !(loadLb > 0)) return p;
  const implied = epley(loadLb, top(it.reps) + rirOf(it.effort)) / m.share;
  const cur = strengthProfile(p)[m.lift];
  // Trust real data quickly over a population estimate; smooth when already learned.
  const w = cur.source === "estimated" ? 1 : 0.35;
  const e1rm = round5(cur.e1rm * (1 - w) + implied * w);
  return { ...p, strength: { ...p.strength, [m.lift]: { e1rm, source: "learned", updated: date } } };
}

export const SOURCE_LABEL: Record<LiftEstimate["source"], string> = { entered: "Your number", estimated: "Estimated", learned: "Learned from your logs" };
