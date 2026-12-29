// Shared types for the Coach engine. The engine is plain TypeScript with no
// React or browser imports, so the same files can run in a future mobile app.

export type Tier = 1 | 2 | 3;
export type GoalId = "build" | "bulk" | "maintain" | "cut" | "endurance" | "general_fitness";
export type Experience = "beginner" | "intermediate" | "advanced";
export type Season = "off" | "in";
export type Equipment = "gym" | "dumbbell" | "bodyweight";
export type Sex = "male" | "female";
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Monday

export interface Profile {
  name: string;
  age: number;
  sex: Sex;
  heightIn: number; // inches
  weightLb: number;
  sportId: string;
  season: Season;
  experience: Experience;
  goal: GoalId;
  trainingDays: Weekday[];
  sessionMinutes: number;
  equipment: Equipment;
  trainingStyle?: "garage";
  restrictions: string[]; // ids from diets.json
  target?: { changeLb: number; weeks: number }; // + gain, - loss
  screen?: { active: boolean; condition: boolean; symptoms: boolean };
  startDate: string; // YYYY-MM-DD
  // Start Here profile (all optional so older saved profiles still load)
  bodyFatPct?: number;
  dailyActivity?: DailyActivity;
  priorities?: string[];
  strength?: Partial<Record<Lift, LiftEstimate>>;
  eating?: EatingHabits;
  onboarded?: boolean;
}

export type DailyActivity = "sedentary" | "light" | "active" | "very_active";
export type Lift = "squat" | "bench" | "deadlift";
export interface LiftEstimate { e1rm: number; source: "entered" | "estimated" | "learned"; updated: string }
export interface EatingHabits {
  mealsPerDay: number;
  cooking: "none" | "basic" | "enjoys";
  prepMinutes: number; // per week
  eatsOutPerWeek: number;
  habits: string[]; // e.g. "skip_breakfast", "late_snacking", "sweet_drinks", "low_veg"
}

export type ItemKind = "main" | "accessory" | "power" | "prehab" | "core" | "conditioning" | "endurance" | "note";

export interface WorkItem {
  id: string;
  name: string;
  kind: ItemKind;
  sets: number;
  reps: string; // "5", "8-10", "30 s", "20 min"
  restSec?: number;
  effort?: string; // "2 reps in reserve", "RPE 7"
  cue?: string;
  logLoad?: boolean; // show weight inputs
}

export interface WorkBlock {
  title: string;
  note?: string;
  items: WorkItem[];
}

export type SessionKind = "strength" | "conditioning" | "endurance" | "practice" | "recovery" | "rest";

export interface WarmupPlan {
  routineId: string;
  prevention?: { name: string; minutes: number; structure: { part: number; content: string }[] };
  buildUps: string[];
  minutes: number;
}

export interface Session {
  date: string;
  kind: SessionKind;
  title: string;
  subtitle: string;
  minutes: number;
  warmup?: WarmupPlan;
  blocks: WorkBlock[];
  cooldownRoutineId?: string;
  deload: boolean;
  adjustments: string[];
  plate: "easy" | "moderate" | "hard";
}

export interface CheckIn {
  date: string;
  sleep: number;
  energy: number;
  soreness: number;
  mood?: number;
  pain: boolean;
  painArea?: string;
  painScore?: number;
  painChangesMovement?: boolean;
  redFlags: string[];
}

export type Band = "green" | "amber" | "red" | "stop";

export interface Readiness {
  band: Band;
  composite: number;
  reasons: string[];
  action: string;
  emergency?: boolean;
}

export interface SetLog { movement?: string; done: boolean; load?: string; reps?: string }

export interface SessionLog {
  date: string;
  title: string;
  kind: SessionKind;
  started?: string;
  completed?: boolean;
  minutes?: number;
  rpe?: number;
  sets: Record<string, SetLog[]>; // item id -> sets
  stretchDone?: boolean;
  newPain?: { area: string; score: number } | null;
}

export interface Issue {
  id: string;
  area: string;
  opened: string;
  history: { date: string; score: number }[];
  status: "open" | "monitoring" | "improving" | "resolved" | "escalated";
}

export interface AppState {
  version: 1;
  sample: boolean;
  tier: Tier;
  profile: Profile;
  checkins: Record<string, CheckIn>;
  logs: Record<string, SessionLog>;
  weights: { date: string; lb: number }[];
  issues: Issue[];
}
