// Goal realism check (goal_programs.json rate_caps and impossible_goal_rule).
import type { Profile } from "./types";

export interface GoalCheck { ok: boolean; message: string; realistic: [number, number] }

export function checkTarget(p: Pick<Profile, "weightLb" | "experience" | "age">, changeLb: number, weeks: number): GoalCheck {
  const w = p.weightLb;
  if (!weeks || !changeLb) return { ok: true, message: "", realistic: [0, 0] };
  const rate = (Math.abs(changeLb) / weeks / w) * 100; // % bodyweight per week
  if (changeLb > 0) {
    const cap = p.experience === "beginner" ? 0.5 : p.experience === "intermediate" ? 0.375 : 0.25;
    const lo = +(w * 0.0025 * weeks).toFixed(1), hi = +(w * 0.005 * weeks).toFixed(1);
    if (rate > 0.5) return { ok: false, realistic: [lo, hi], message: `Gaining ${changeLb} lb in ${weeks} weeks isn't realistic. Faster scale gain is mostly fat and water. A realistic target is about ${lo}-${hi} lb on the scale in ${weeks} weeks, with steady training doing the rest over the year.` };
    if (rate > cap) return { ok: true, realistic: [lo, hi], message: `That's at the fast end for your experience. Coach will aim for about ${lo}-${hi} lb in ${weeks} weeks.` };
    return { ok: true, realistic: [lo, hi], message: `Realistic. Coach will aim for about ${(changeLb / weeks).toFixed(1)} lb per week.` };
  }
  if (p.age < 18) return { ok: false, realistic: [0, 0], message: "Coach doesn't set weight-loss targets for athletes under 18. Talk with a parent, athletic trainer or dietitian." };
  const lo = +(w * 0.005 * weeks).toFixed(1), hi = +(w * 0.01 * weeks).toFixed(1);
  if (rate > 1.0) return { ok: false, realistic: [lo, hi], message: `Losing ${Math.abs(changeLb)} lb in ${weeks} weeks is faster than Coach allows (1% of bodyweight a week). A realistic target is about ${lo}-${hi} lb.` };
  return { ok: true, realistic: [lo, hi], message: `Realistic. That's about ${rate.toFixed(1)}% of bodyweight a week.` };
}

export const GOALS: { id: Profile["goal"]; name: string; blurb: string }[] = [
  { id: "build", name: "Build strength", blurb: "Heavier, stronger, faster. Small calorie surplus." },
  { id: "bulk", name: "Bulk (add size)", blurb: "Add muscle with a steady surplus." },
  { id: "maintain", name: "Maintain", blurb: "Hold strength and weight through a busy season." },
  { id: "cut", name: "Cut (lose fat)", blurb: "Lose fat while keeping strength." },
  { id: "endurance", name: "Endurance", blurb: "Go longer: runs, rides, swims, races." },
  { id: "general_fitness", name: "General fitness", blurb: "Feel better, move better, stay consistent." },
];

export const TIERS = [
  { tier: 1 as const, name: "Workout", price: "$9.99", includes: ["Sport-specific workouts", "Warm-ups", "How-are-you-feeling check-in", "Progress log"] },
  { tier: 2 as const, name: "Workout + Stretch", price: "$14.99", includes: ["Everything in Workout", "Post-session stretch routines", "Rest-day mobility", "Full stretch library"] },
  { tier: 3 as const, name: "Complete", price: "$24.99", includes: ["Everything in Workout + Stretch", "Calorie and macro targets", "Weekly meal plan with your restrictions", "Meal-prep schedule"] },
];
