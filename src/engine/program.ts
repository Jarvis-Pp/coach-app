// Builds the week plan and each day's session from the profile, following
// session_templates.json (RAMP warm-up -> main work order -> optional cool-down)
// and goal_programs.json (split auto-selection, sets/reps/rest per goal, deloads).
import type { Profile, Session, WorkBlock, WorkItem, Weekday, Readiness, Tier, GoalId } from "./types";
import { familyOf, sportById, routinesFor, routineById, routineMinutes, WARMUPS } from "./data";
import { pick, POWER, PREHAB, CONDITIONING, type Pattern } from "./exercises";
import { weekday, planWeek, mondayOf, addDays } from "./dates";

export type DayType =
  | "FA" | "FB" | "FC" | "U" | "L" | "PUSH" | "PULL" | "LEGS"
  | "COND" | "PRACTICE" | "EASY" | "INTERVALS" | "LONG" | "MAINT";

const SPORT_FAMILIES = ["field_invasion", "court_jumping", "racket_striking", "combat", "aquatic", "winter_gravity"];

export const isEnduranceUser = (p: Profile) => p.goal === "endurance" || familyOf(p.sportId).id === "endurance_cyclic";

/** Which session type falls on each chosen training day. */
export function weekTemplate(p: Profile): DayType[] {
  const n = Math.min(6, Math.max(1, p.trainingDays.length));
  const fam = familyOf(p.sportId).id;
  if (p.trainingStyle === "garage" && n === 3) return ["U", "L", "FA"];
  if (isEnduranceUser(p)) {
    return ([
      ["FA"], ["FA", "LONG"], ["EASY", "FA", "LONG"], ["FA", "INTERVALS", "FB", "LONG"],
      ["EASY", "FA", "INTERVALS", "FB", "LONG"], ["EASY", "FA", "INTERVALS", "EASY", "FB", "LONG"],
    ] as DayType[][])[n - 1];
  }
  if (p.season === "in") {
    // In-season: practice is the main work; keep 1-2 short strength sessions.
    return ([
      ["MAINT"], ["MAINT", "PRACTICE"], ["MAINT", "PRACTICE", "MAINT"], ["MAINT", "PRACTICE", "MAINT", "PRACTICE"],
      ["MAINT", "PRACTICE", "MAINT", "PRACTICE", "PRACTICE"], ["MAINT", "PRACTICE", "PRACTICE", "MAINT", "PRACTICE", "PRACTICE"],
    ] as DayType[][])[n - 1];
  }
  const sporty = SPORT_FAMILIES.includes(fam);
  switch (n) {
    case 1: return ["FA"];
    case 2: return ["FA", "FB"];
    case 3: return p.experience === "beginner" || p.goal === "general_fitness" ? ["FA", "FB", "FC"] : ["U", "L", "FA"];
    case 4: return ["L", "U", "L", "U"];
    case 5: return sporty ? ["L", "U", "COND", "L", "U"] : ["U", "L", "PUSH", "PULL", "LEGS"];
    default: return sporty ? ["L", "U", "COND", "L", "U", "COND"] : ["PUSH", "PULL", "LEGS", "PUSH", "PULL", "LEGS"];
  }
}

export function dayTypeFor(p: Profile, date: string): DayType | null {
  const wd = weekday(date);
  const days = [...p.trainingDays].sort((a, b) => a - b);
  const idx = days.indexOf(wd as Weekday);
  if (idx < 0) return null;
  return weekTemplate(p)[idx] ?? "FA";
}

export const DAY_TITLES: Record<DayType, string> = {
  FA: "Full body A", FB: "Full body B", FC: "Full body C", U: "Upper body", L: "Lower body + power",
  PUSH: "Push", PULL: "Pull", LEGS: "Legs", COND: "Speed + conditioning", PRACTICE: "Practice-day support",
  EASY: "Easy aerobic", INTERVALS: "Intervals", LONG: "Long session", MAINT: "In-season strength",
};

interface Dose { sets: number; reps: string; rest: number; effort: string }
function goalDose(goal: GoalId, role: "main" | "acc", p: Profile): Dose {
  const table: Record<GoalId, { main: Dose; acc: Dose }> = {
    build: { main: { sets: 4, reps: "3-5", rest: 180, effort: "1-3 reps in reserve" }, acc: { sets: 3, reps: "6-10", rest: 90, effort: "2 reps in reserve" } },
    bulk: { main: { sets: 4, reps: "6-8", rest: 150, effort: "1-2 reps in reserve" }, acc: { sets: 3, reps: "10-12", rest: 90, effort: "1-2 reps in reserve" } },
    maintain: { main: { sets: 2, reps: "5-8", rest: 150, effort: "RPE 7-9" }, acc: { sets: 2, reps: "8-12", rest: 75, effort: "RPE 7-8" } },
    cut: { main: { sets: 3, reps: "4-6", rest: 180, effort: "RPE 7-9, keep the load heavy" }, acc: { sets: 2, reps: "8-12", rest: 75, effort: "2 reps in reserve" } },
    endurance: { main: { sets: 3, reps: "4-6", rest: 150, effort: "2-3 reps in reserve" }, acc: { sets: 2, reps: "8-12", rest: 60, effort: "2-3 reps in reserve" } },
    general_fitness: { main: { sets: 3, reps: "8-12", rest: 90, effort: "RPE 6-8" }, acc: { sets: 2, reps: "10-15", rest: 60, effort: "RPE 6-8" } },
  };
  const d = { ...table[goal][role] };
  if (p.experience === "beginner") { d.sets = Math.min(d.sets, 3); d.effort = "3-5 reps in reserve (technique first)"; if (goal === "build") d.reps = "6-8"; }
  if (p.age < 18) { d.effort = "Technique first, no max attempts"; d.reps = d.reps === "3-5" ? "6-8" : d.reps; }
  return d;
}

const item = (id: string, name: string, kind: WorkItem["kind"], dose: Partial<Dose> & { sets: number; reps: string }, cue?: string, logLoad = false): WorkItem =>
  ({ id, name, kind, sets: dose.sets, reps: dose.reps, restSec: dose.rest, effort: dose.effort, cue, logLoad });

const SLOTS: Record<string, { main: Pattern[]; acc: Pattern[]; power?: "lower" | "upper" }> = {
  FA: { main: ["squat", "h_push", "h_pull"], acc: ["hinge", "core"], power: "lower" },
  FB: { main: ["hinge", "v_push", "v_pull"], acc: ["single_leg", "core"], power: "upper" },
  FC: { main: ["single_leg", "h_push", "h_pull"], acc: ["hamstring", "delts", "core"], power: "lower" },
  U: { main: ["h_push", "h_pull", "v_push"], acc: ["v_pull", "delts", "arms_pull", "arms_push"], power: "upper" },
  L: { main: ["squat", "hinge"], acc: ["single_leg", "hamstring", "calf", "core"], power: "lower" },
  PUSH: { main: ["h_push", "v_push"], acc: ["delts", "arms_push", "core"] },
  PULL: { main: ["v_pull", "h_pull"], acc: ["upper_back", "arms_pull", "hamstring"] },
  LEGS: { main: ["squat", "hinge"], acc: ["single_leg", "calf", "core"] },
  MAINT: { main: ["squat", "h_push", "h_pull"], acc: ["core"], power: "lower" },
};

// Gym-free machine alternatives; only the garage profile uses these.
function garagePick(pattern: Pattern, variant: number) {
  const options: Partial<Record<Pattern, { name: string; cue: string }[]>> = {
    squat: [{name:"Back squat",cue:"Brace and control depth."},{name:"Double kettlebell front squat",cue:"Keep ribs stacked over hips."},{name:"Offset kettlebell squat",cue:"Keep shoulders level; switch sides."}],
    hinge: [{name:"Deadlift",cue:"Brace and keep the bar close."},{name:"Kettlebell deadlift",cue:"Push hips back and stand tall."},{name:"Romanian deadlift",cue:"Control the descent."}],
    h_push: [{name:"Barbell floor press",cue:"Lower gently until upper arms touch the floor."},{name:"Single-arm kettlebell floor press",cue:"Keep torso steady."},{name:"Dumbbell floor press",cue:"Keep wrists stacked over elbows."}],
    v_push: [{name:"Standing overhead press",cue:"Brace, avoid leaning back."},{name:"Half-kneeling kettlebell press",cue:"Keep the ribs down."},{name:"Single-arm dumbbell Z press",cue:"Stay upright with a comfortable range."}],
    h_pull: [{name:"Barbell row",cue:"Hinge and keep a stable torso."},{name:"One-arm kettlebell row",cue:"Pull toward your hip."},{name:"Band row",cue:"Control the return."}],
    v_pull: [{name:"Pull-up",cue:"Avoid swinging."},{name:"Chin-up",cue:"Lower under control."},{name:"Band-assisted pull-up",cue:"Use secure band placement."}],
    core: [{name:"Dead bug",cue:"Exhale and keep your trunk stable."},{name:"Pallof press",cue:"Resist rotation with a securely anchored band."},{name:"Kettlebell suitcase march",cue:"Stay tall and resist side bending."}],
    hamstring: [{name:"Slider hamstring curl",cue:"Keep hips elevated as tolerated."},{name:"Single-leg dumbbell hinge",cue:"Keep hips level."}],
    arms_push: [{name:"Dumbbell overhead triceps extension",cue:"Move through a comfortable range."},{name:"Band triceps extension",cue:"Keep elbows still and anchor securely."}],
    upper_back: [{name:"Band pull-apart",cue:"Keep shoulders relaxed."},{name:"Band face pull",cue:"Use a stable anchor."}],
    delts: [{name:"Dumbbell lateral raise",cue:"Use controlled reps."},{name:"Band lateral raise",cue:"Avoid shrugging."}],
  };
  const list = options[pattern];
  return list?.[variant % list.length];
}

function verbFor(sportId: string): string {
  const id = sportId;
  if (/cycl/.test(id)) return "ride";
  if (/swim|water_polo/.test(id)) return "swim";
  if (/row/.test(id)) return "row";
  if (/ski/.test(id)) return "ski or bike";
  return "run";
}

function enduranceBlock(t: DayType, p: Profile): WorkBlock {
  const v = verbFor(p.sportId);
  const lvl = p.experience === "beginner" ? 0 : p.experience === "intermediate" ? 1 : 2;
  if (t === "EASY") return { title: "Main work", note: "Talk test: you can speak in full sentences.", items: [item("end_easy", `Easy ${v}`, "endurance", { sets: 1, reps: ["25 min", "35 min", "45 min"][lvl] }, "Conversational effort the whole way.")] };
  if (t === "INTERVALS") return {
    title: "Main work", note: "Hard efforts first while fresh; easy 10 min before and after.",
    items: [
      item("end_wu", `Easy ${v} build-up`, "endurance", { sets: 1, reps: "10 min" }),
      item("end_int", `Hard ${v} intervals`, "endurance", { sets: [4, 5, 6][lvl], reps: "3 min hard", rest: 120 }, "Hard but even: last rep as fast as the first."),
      item("end_cd", `Easy ${v}`, "endurance", { sets: 1, reps: "10 min" }),
    ],
  };
  return {
    title: "Main work", note: "Keep the long session no more than 10% longer than your longest one in the last 30 days.",
    items: [item("end_long", `Long easy ${v}`, "endurance", { sets: 1, reps: ["45 min", "60-75 min", "75-90 min"][lvl] }, "Easy pace; take fluids and carbs if over 60 min.")],
  };
}

export interface BuildOptions { tier: Tier; readiness?: Readiness | null }

/** Build the session for a date. Returns a recovery/rest session on non-training days. */
export function buildSession(p: Profile, date: string, opts: BuildOptions): Session {
  const fam = familyOf(p.sportId);
  const sport = sportById(p.sportId);
  const routines = routinesFor(p.sportId);
  const week = planWeek(p.startDate, date);
  const deload = week % 5 === 0;
  const t = dayTypeFor(p, date);
  const adjustments: string[] = [];
  const withStretch = opts.tier >= 2;

  if (!t || opts.readiness?.band === "red" || opts.readiness?.band === "stop") {
    const red = !!t && !!opts.readiness;
    if (red) adjustments.push(opts.readiness!.band === "stop" ? "Training is off today. See the safety note above." : "Today's session is swapped for easy recovery based on your check-in.");
    const stop = opts.readiness?.band === "stop";
    return {
      date, kind: stop ? "rest" : withStretch ? "recovery" : "rest",
      title: stop ? "No training today" : withStretch ? "Recovery + mobility" : "Rest day",
      subtitle: stop ? "Get checked out first" : withStretch ? "Everyday 10 and an easy walk" : "Rest is part of the plan",
      minutes: stop ? 0 : withStretch ? 25 : 0,
      blocks: stop || !withStretch ? [] : [{ title: "Easy movement", items: [item("walk", "Easy walk or spin", "endurance", { sets: 1, reps: "15 min" }, "Easy enough to chat the whole time.")] }],
      cooldownRoutineId: stop || !withStretch ? undefined : "everyday_10",
      deload, adjustments, plate: "easy",
    };
  }

  // Warm-up (RAMP). Field and court sports get the prevention warm-up on the first two sessions of the week.
  const wu = WARMUPS[fam.id];
  const daysSorted = [...p.trainingDays].sort((a, b) => a - b);
  const sessionIdx = daysSorted.indexOf(weekday(date));
  const prevention = wu?.prevention && sessionIdx < (wu.prevention.minimum_sessions_per_week ?? 2) && t !== "EASY" && t !== "LONG"
    ? { name: wu.prevention.name, minutes: wu.prevention.minutes, structure: wu.prevention.structure } : undefined;
  const pre = routineById(routines.pre);
  const potentiate = wu?.components.find((c) => c.phase === "potentiate");
  const warmup = {
    routineId: routines.pre,
    prevention,
    buildUps: potentiate?.examples ?? [],
    minutes: prevention ? prevention.minutes : (pre ? routineMinutes(pre) : 8) + 3,
  };

  const blocks: WorkBlock[] = [];
  let kind: Session["kind"] = "strength";
  let plate: Session["plate"] = "moderate";

  if (t === "EASY" || t === "INTERVALS" || t === "LONG") {
    kind = "endurance";
    blocks.push(enduranceBlock(t, p));
    plate = t === "EASY" ? "moderate" : "hard";
    blocks.push({ title: "Prehab", items: (PREHAB.endurance_cyclic).map((x, i) => item(`pre${i}`, x.name, "prehab", { sets: x.sets, reps: x.reps })) });
  } else if (t === "COND") {
    kind = "conditioning";
    const pw = POWER[fam.id];
    blocks.push({ title: "Speed + power", note: "While fresh. Low reps, full recovery.", items: [item("pow_l", pw.lower, "power", { sets: 3, reps: "3", rest: 60 }, pw.cue)] });
    const c = CONDITIONING[fam.id];
    blocks.push({ title: "Conditioning", items: [item("cond", c.name, "conditioning", { sets: c.sets, reps: c.reps, rest: c.rest }, c.cue)] });
    blocks.push({ title: "Prehab", items: PREHAB[fam.id].map((x, i) => item(`pre${i}`, x.name, "prehab", { sets: x.sets, reps: x.reps })) });
    plate = "hard";
  } else if (t === "PRACTICE") {
    kind = "practice";
    blocks.push({ title: "Your practice is the main work", note: wu?.practice_day_rule ?? "Team practice counts as today's training. Coach adds a short prehab set.", items: [item("prac", `${sport.name} practice`, "note", { sets: 1, reps: "as scheduled" })] });
    blocks.push({ title: "Prehab (before or after practice)", items: PREHAB[fam.id].map((x, i) => item(`pre${i}`, x.name, "prehab", { sets: x.sets, reps: x.reps })) });
    plate = "hard";
  } else {
    const slot = SLOTS[t];
    const main = goalDose(p.goal, "main", p);
    const acc = goalDose(p.goal, "acc", p);
    if (t === "MAINT") { main.sets = 2; acc.sets = 2; adjustments.push("In-season: fewer sets, same heavy loads, kept away from games."); }
    if (p.priorities?.includes("size") && p.goal !== "bulk") acc.sets += 1;
    const v = p.trainingStyle === "garage" ? week % 3 : week % 2; // rotate accessories; hold main lifts stable
    if (slot.power && p.trainingStyle !== "garage") {
      const pw = POWER[fam.id];
      blocks.push({ title: "Power", note: "First, while fresh. Not to fatigue.", items: [item("pow", slot.power === "lower" ? pw.lower : pw.upper, "power", { sets: 3, reps: "3-5", rest: 60 }, pw.cue)] });
    }
    blocks.push({
      title: "Strength", note: `Main lifts: ${main.effort}.`,
      items: slot.main.map((pt, i) => { const e = p.trainingStyle === "garage" ? garagePick(pt, 0) ?? pick(pt, p.equipment, 0) : pick(pt, p.equipment, 0); return item(`m${i}_${pt}`, e.name, "main", main, e.cue, !/pull-up/i.test(e.name)); }),
    });
    const accItems = slot.acc.map((pt, i) => { const e = p.trainingStyle === "garage" ? garagePick(pt, v + i + 1) ?? pick(pt, p.equipment, v + i) : pick(pt, p.equipment, v + i); return item(`a${i}_${pt}`, e.name, pt === "core" ? "core" : "accessory", pt === "core" ? { ...acc, reps: "8-10 slow or 30 s" } : acc, e.cue, pt !== "core" && !/band|bodyweight/i.test(e.name)); });
    blocks.push({ title: "Accessories", items: accItems });
    const pre = [...PREHAB[fam.id], ...(sport.prehab_extra ?? []).map((n) => ({ name: n, sets: 1, reps: "10" }))];
    blocks.push({ title: "Prehab", note: "Strength work that may reduce common problems in your sport.", items: pre.map((x, i) => item(`pre${i}`, x.name, "prehab", { sets: x.sets, reps: x.reps })) });
    if ((p.priorities?.includes("conditioning") || p.priorities?.includes("lose_fat")) && t !== "MAINT") {
      const c = CONDITIONING[fam.id];
      blocks.push({ title: "Finisher", note: "Short conditioning, after the lifting.", items: [item("fin", c.name, "conditioning", { sets: Math.min(c.sets, 6), reps: c.reps, rest: c.rest }, c.cue)] });
    }
    plate = "moderate";
  }

  // Deload week: cut sets ~40-50%, keep the load.
  if (deload && (kind === "strength" || kind === "conditioning")) {
    for (const b of blocks) for (const it of b.items) if (it.kind !== "note" && it.sets > 1) it.sets = Math.max(1, Math.round(it.sets * 0.55));
    adjustments.push(`Week ${week} is a deload: about half the sets, same weights, 3-4 reps in reserve.`);
  }

  // Amber readiness: trim volume and skip the hardest block.
  if (opts.readiness?.band === "amber") {
    for (const b of blocks) for (const it of b.items) if ((it.kind === "main" || it.kind === "accessory") && it.sets > 1) it.sets -= 1;
    const cond = blocks.find((b) => b.title === "Conditioning");
    if (cond) cond.items.forEach((it) => (it.sets = Math.max(2, Math.ceil(it.sets / 2))));
    if (kind === "endurance") blocks[0].items.forEach((it) => { if (it.id === "end_int") { it.sets = Math.max(2, it.sets - 2); } });
    adjustments.push("Lighter day from your check-in: one less set per lift. Stop a set early if anything feels off.");
  }

  // Fit to the user's session length by trimming accessories from the end.
  const cool = withStretch ? routineById(routines.post) : undefined;
  const coolMin = cool ? routineMinutes(cool) : 0;
  const est = () => warmup.minutes + coolMin + estimateWork(blocks);
  const accBlock = blocks.find((b) => b.title === "Accessories");
  const dropped: string[] = [];
  const fin = blocks.findIndex((b) => b.title === "Finisher");
  if (fin >= 0 && est() > p.sessionMinutes + 5) { dropped.push(blocks[fin].items[0].name.toLowerCase()); blocks.splice(fin, 1); }
  while (accBlock && accBlock.items.length > 1 && est() > p.sessionMinutes + 5) dropped.push(accBlock.items.pop()!.name.toLowerCase());
  if (dropped.length) adjustments.push(`Trimmed to fit your ${p.sessionMinutes}-minute window (left out: ${dropped.reverse().join(", ")}).`);

  return {
    date, kind, title: DAY_TITLES[t], subtitle: `${sport.name} · ${p.season === "in" ? "in-season" : "off-season"}`,
    minutes: Math.round(est()), warmup, blocks, cooldownRoutineId: withStretch ? routines.post : undefined,
    deload, adjustments, plate,
  };
}

function parseMinutes(reps: string): number | null {
  const m = reps.match(/(\d+)(?:-(\d+))?\s*min/);
  if (!m) return null;
  return m[2] ? (Number(m[1]) + Number(m[2])) / 2 : Number(m[1]);
}

export function estimateWork(blocks: WorkBlock[]): number {
  let sec = 0;
  for (const b of blocks) for (const it of b.items) {
    if (it.kind === "note") continue;
    const mins = parseMinutes(it.reps);
    if (mins != null) { sec += mins * 60 * it.sets + (it.restSec ?? 0) * Math.max(0, it.sets - 1); continue; }
    sec += it.sets * 40 + (it.restSec ?? 45) * Math.max(0, it.sets - 1) + 30;
  }
  return sec / 60;
}

/** Sessions for the 7 days of the week containing `date`. */
export function weekSessions(p: Profile, date: string, tier: Tier): Session[] {
  const mon = mondayOf(date);
  return Array.from({ length: 7 }, (_, i) => buildSession(p, addDays(mon, i), { tier }));
}
