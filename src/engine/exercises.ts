// Exercise library. The research data describes patterns and blocks, not
// named exercises, so this file maps each pattern to concrete movements per
// equipment level. Coaches should review cues before launch.
import type { Equipment } from "./types";

export type Pattern =
  | "squat" | "hinge" | "single_leg" | "h_push" | "v_push" | "h_pull" | "v_pull"
  | "core" | "hamstring" | "calf" | "arms_push" | "arms_pull" | "delts" | "upper_back";

interface Ex { name: string; eq: Equipment[]; cue: string }

const L: Record<Pattern, Ex[]> = {
  squat: [
    { name: "Back squat", eq: ["gym"], cue: "Brace, sit between the hips, knees track over toes." },
    { name: "Goblet squat", eq: ["dumbbell", "gym"], cue: "Hold the bell at the chest, elbows inside the knees at the bottom." },
    { name: "Tempo bodyweight squat (3 s down)", eq: ["bodyweight"], cue: "Slow lower, full depth you own, drive up." },
  ],
  hinge: [
    { name: "Romanian deadlift", eq: ["gym"], cue: "Push hips back, bar close to legs, flat back." },
    { name: "Dumbbell Romanian deadlift", eq: ["dumbbell", "gym"], cue: "Soft knees, hips back until hamstrings load." },
    { name: "Single-leg hip hinge (bodyweight)", eq: ["bodyweight"], cue: "Square hips, reach long through the back heel." },
  ],
  single_leg: [
    { name: "Rear-foot elevated split squat", eq: ["gym", "dumbbell", "bodyweight"], cue: "Front shin near vertical, drop the back knee straight down." },
    { name: "Walking lunge", eq: ["gym", "dumbbell", "bodyweight"], cue: "Long stride, tall torso, soft knee touch." },
    { name: "Step-up", eq: ["gym", "dumbbell", "bodyweight"], cue: "Whole foot on the box, drive through the heel." },
  ],
  h_push: [
    { name: "Bench press", eq: ["gym"], cue: "Shoulder blades back and down, bar to lower chest." },
    { name: "Dumbbell bench press", eq: ["dumbbell", "gym"], cue: "Elbows about 45 degrees from the body." },
    { name: "Push-up", eq: ["bodyweight", "dumbbell"], cue: "Rigid plank, chest to fist height." },
  ],
  v_push: [
    { name: "Standing overhead press", eq: ["gym"], cue: "Squeeze glutes, press up and slightly back." },
    { name: "Half-kneeling dumbbell press", eq: ["dumbbell", "gym"], cue: "Ribs down, press in line with the ear." },
    { name: "Pike push-up", eq: ["bodyweight"], cue: "Hips high, head travels forward of the hands." },
  ],
  h_pull: [
    { name: "Chest-supported row", eq: ["gym"], cue: "Pull elbows to back pockets, pause." },
    { name: "One-arm dumbbell row", eq: ["dumbbell", "gym"], cue: "Flat back, row to the hip." },
    { name: "Inverted row (table or bar)", eq: ["bodyweight"], cue: "Body straight, chest to the edge." },
  ],
  v_pull: [
    { name: "Pull-up or lat pulldown", eq: ["gym"], cue: "Lead with the chest, full hang at the bottom." },
    { name: "Band-assisted pull-up", eq: ["dumbbell", "bodyweight"], cue: "Control the lowering for 2-3 s." },
  ],
  core: [
    { name: "Dead bug", eq: ["gym", "dumbbell", "bodyweight"], cue: "Low back stays pinned to the floor." },
    { name: "Side plank", eq: ["gym", "dumbbell", "bodyweight"], cue: "Hips high, straight line head to heel." },
    { name: "Pallof press", eq: ["gym"], cue: "Resist the rotation, press straight out." },
  ],
  hamstring: [
    { name: "Lying leg curl", eq: ["gym"], cue: "Hips down, slow on the way back." },
    { name: "Slider or towel leg curl", eq: ["dumbbell", "bodyweight"], cue: "Hips up the whole set." },
  ],
  calf: [
    { name: "Single-leg calf raise", eq: ["gym", "dumbbell", "bodyweight"], cue: "Full stretch at the bottom, 1 s pause at the top." },
    { name: "Bent-knee calf raise (soleus)", eq: ["gym", "dumbbell", "bodyweight"], cue: "Knees bent about 30 degrees throughout." },
  ],
  arms_push: [{ name: "Triceps pushdown or overhead extension", eq: ["gym", "dumbbell"], cue: "Elbows stay still." }, { name: "Close-grip push-up", eq: ["bodyweight"], cue: "Hands under shoulders, elbows tucked." }],
  arms_pull: [{ name: "Dumbbell curl", eq: ["gym", "dumbbell"], cue: "No swing; slow lowering." }, { name: "Towel isometric curl", eq: ["bodyweight"], cue: "Hold 20-30 s hard." }],
  delts: [{ name: "Lateral raise", eq: ["gym", "dumbbell"], cue: "Lead with the elbows to shoulder height." }, { name: "Y-T-W raises (prone)", eq: ["bodyweight"], cue: "Thumbs up, squeeze shoulder blades." }],
  upper_back: [{ name: "Face pull", eq: ["gym"], cue: "Pull to the forehead, rotate out." }, { name: "Band pull-apart", eq: ["dumbbell", "bodyweight"], cue: "Arms straight, squeeze between shoulder blades." }],
};

/** Pick a movement for a pattern; `variant` rotates through options that fit the equipment. */
export function pick(pattern: Pattern, eq: Equipment, variant = 0): Ex {
  const fits = L[pattern].filter((e) => e.eq.includes(eq));
  const list = fits.length ? fits : L[pattern];
  return list[variant % list.length];
}

// Power work done fresh at the start of a session, by sport family.
export const POWER: Record<string, { lower: string; upper: string; cue: string }> = {
  field_invasion: { lower: "Broad jump", upper: "Med-ball chest pass", cue: "Max intent, full reset between reps. Not to fatigue." },
  court_jumping: { lower: "Box jump (step down)", upper: "Med-ball overhead throw", cue: "Stick the landing quietly, knees over toes." },
  racket_striking: { lower: "Lateral bound and stick", upper: "Med-ball rotational throw", cue: "Load the back hip, throw through the target." },
  endurance_cyclic: { lower: "Pogo hops", upper: "Med-ball slam", cue: "Quick, stiff ankles; short ground contact." },
  aquatic: { lower: "Squat jump", upper: "Med-ball overhead throw", cue: "Explode tall, land soft." },
  combat: { lower: "Squat jump", upper: "Med-ball rotational slam", cue: "Snap the hips, exhale hard on contact." },
  strength_power: { lower: "Jump squat (light) or hang clean", upper: "Speed push-up", cue: "Fast concentric, crisp technique." },
  winter_gravity: { lower: "Lateral skater bound", upper: "Med-ball rotational throw", cue: "Hold each landing 2 s." },
  recreational_general: { lower: "Kettlebell or dumbbell swing", upper: "Med-ball chest pass", cue: "Hips drive it; arms just guide." },
};

// Prehab items per family, drawn from sports.json prehab_strength.
export const PREHAB: Record<string, { name: string; sets: number; reps: string }[]> = {
  field_invasion: [
    { name: "Nordic hamstring curl", sets: 2, reps: "5" },
    { name: "Copenhagen adductor (short lever)", sets: 2, reps: "5 each side" },
    { name: "Single-leg balance with reach", sets: 2, reps: "30 s each side" },
  ],
  court_jumping: [
    { name: "Landing drill: drop and stick", sets: 2, reps: "5" },
    { name: "Single-leg hop and hold", sets: 2, reps: "5 each side" },
    { name: "Bent-knee calf raise (soleus)", sets: 2, reps: "12 each side" },
  ],
  racket_striking: [
    { name: "Band external rotation", sets: 2, reps: "12 each side" },
    { name: "Scapular wall slide", sets: 2, reps: "10" },
    { name: "Prone Y raise", sets: 2, reps: "10" },
  ],
  endurance_cyclic: [
    { name: "Single-leg calf raise", sets: 3, reps: "12 each side" },
    { name: "Bent-knee calf raise (soleus)", sets: 2, reps: "15 each side" },
  ],
  aquatic: [
    { name: "Band external rotation", sets: 2, reps: "12 each side" },
    { name: "Scapular wall slide", sets: 2, reps: "10" },
  ],
  combat: [
    { name: "Neck isometrics (4 directions)", sets: 2, reps: "15 s each" },
    { name: "Farmer carry (grip)", sets: 3, reps: "30 m" },
  ],
  strength_power: [{ name: "Full-range accessory finisher (counts as mobility)", sets: 1, reps: "10" }],
  winter_gravity: [
    { name: "Eccentric step-down (4 s)", sets: 2, reps: "8 each side" },
    { name: "Single-leg balance, eyes closed", sets: 2, reps: "20 s each side" },
  ],
  recreational_general: [{ name: "Single-leg balance", sets: 2, reps: "30 s each side" }],
};

// Conditioning block by family (off-season or "P or conditioning" days).
export const CONDITIONING: Record<string, { name: string; reps: string; sets: number; rest: number; cue: string }> = {
  field_invasion: { name: "Repeated sprints, 20-40 m", sets: 8, reps: "1", rest: 35, cue: "Fast but relaxed; walk back." },
  court_jumping: { name: "Court shuttles (5-10-5)", sets: 8, reps: "1", rest: 40, cue: "Plant low, push off the outside leg." },
  racket_striking: { name: "Court-sprint intervals, 15 s on", sets: 10, reps: "1", rest: 30, cue: "Split-step, move, recover to centre." },
  endurance_cyclic: { name: "Easy aerobic, conversational pace", sets: 1, reps: "30 min", rest: 0, cue: "You should be able to talk in full sentences." },
  aquatic: { name: "Dryland circuit: squat jump, push-up, plank", sets: 4, reps: "40 s on / 20 s off", rest: 60, cue: "Smooth reps, steady breathing." },
  combat: { name: "Rounds: bag or shadow work", sets: 5, reps: "3 min", rest: 60, cue: "Keep your hands up when tired." },
  strength_power: { name: "Sled push or bike intervals", sets: 8, reps: "20 s hard", rest: 60, cue: "Short and sharp; stop before form fades." },
  winter_gravity: { name: "Bike intervals", sets: 6, reps: "1 min hard", rest: 90, cue: "Hard but repeatable." },
  recreational_general: { name: "Brisk walk or easy bike", sets: 1, reps: "25 min", rest: 0, cue: "Slightly breathless, still able to talk." },
};

// Sport-specific prehab that replaces the family default (written by Claude; needs
// coach/PT review). Road riders hold a fixed position for hours; MTB riders absorb
// terrain, steer with the upper body and stand on the pedals.
export const SPORT_PREHAB: Record<string, { name: string; sets: number; reps: string }[]> = {
  cycling: [
    { name: "Side plank with top-leg lift", sets: 2, reps: "20-30 s each side" },
    { name: "Bird dog (slow)", sets: 2, reps: "8 each side" },
    { name: "Prone Y-T raise", sets: 2, reps: "10" },
    { name: "Single-leg calf raise", sets: 2, reps: "12 each side" },
  ],
  mountain_biking: [
    { name: "Pallof press (anti-rotation)", sets: 2, reps: "10 each side" },
    { name: "Farmer carry", sets: 2, reps: "30 m" },
    { name: "Push-up plank shoulder tap", sets: 2, reps: "8 each side" },
    { name: "Single-leg balance with reach", sets: 2, reps: "30 s each side" },
  ],
  triathlon: [
    { name: "Band external rotation", sets: 2, reps: "12 each side" },
    { name: "Side plank with top-leg lift", sets: 2, reps: "20-30 s each side" },
    { name: "Single-leg calf raise", sets: 2, reps: "12 each side" },
    { name: "Prone Y-T raise", sets: 2, reps: "10" },
  ],
};
export const prehabFor = (sportId: string, familyId: string) => SPORT_PREHAB[sportId] ?? PREHAB[familyId];
