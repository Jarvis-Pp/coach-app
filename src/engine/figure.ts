// Exercise clips: a 2D side-view humanoid driven by keyframed poses, with
// muscle groups that light up while they work. Pure TypeScript (no DOM), so the
// same geometry can be drawn by the web app or a future mobile app.

export type Muscle =
  | "quads" | "glutes" | "hamstrings" | "calves" | "adductors" | "core" | "lower_back"
  | "chest" | "delts" | "triceps" | "biceps" | "lats" | "upper_back" | "forearms";

export const MUSCLE_NAMES: Record<Muscle, string> = {
  quads: "Quads", glutes: "Glutes", hamstrings: "Hamstrings", calves: "Calves", adductors: "Inner thighs",
  core: "Abs and core", lower_back: "Lower back", chest: "Chest", delts: "Shoulders", triceps: "Triceps",
  biceps: "Biceps", lats: "Lats", upper_back: "Upper back", forearms: "Forearms and grip",
};

type Pt = [number, number];
export type Prop = "bar_back" | "bar_hands" | "db" | "bench" | "pullbar" | "none";

/** One pose. Limbs are placed by target points and solved with 2-bone IK. */
export interface Pose {
  hip: Pt;
  t: number; // trunk angle in degrees: 0 = upright, 90 = leaning fully forward
  ankleN: Pt; ankleF?: Pt; // near and far ankles (absolute)
  handN: Pt; handF?: Pt; // hands relative to the shoulder
  footN?: number; footF?: number; // foot direction (deg, 90 = forward along the floor)
}

export interface Frame { pose: Pose; dur: number; work?: boolean }

export interface Clip {
  id: string;
  name: string;
  primary: Muscle[];
  secondary: Muscle[];
  frames: Frame[];
  prop: Prop;
  supine?: boolean; // lying face-up: muscle "front" flips
  knee?: 1 | -1; // which way knees bend (-1 = forward)
  elbow?: 1 | -1;
  cue: string;
}

export const L = { thigh: 46, shin: 44, trunk: 58, uarm: 32, farm: 30, foot: 14, head: 11, neck: 8 };
export const GROUND = 226;

const rad = (d: number) => (d * Math.PI) / 180;
const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]];
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerpPt = (a: Pt, b: Pt, k: number): Pt => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];

/** 2-bone IK. `side` picks the bend: sign of cross(target - start, joint - start). */
export function ik(s: Pt, target: Pt, l1: number, l2: number, side: 1 | -1): Pt {
  const dx = target[0] - s[0], dy = target[1] - s[1];
  const d = Math.min(Math.max(Math.hypot(dx, dy), Math.abs(l1 - l2) + 0.01), l1 + l2 - 0.01);
  const base = Math.atan2(dy, dx);
  const a = Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d));
  for (const sg of [1, -1]) {
    const j: Pt = [s[0] + l1 * Math.cos(base + sg * a), s[1] + l1 * Math.sin(base + sg * a)];
    const cross = dx * (j[1] - s[1]) - dy * (j[0] - s[0]);
    if (Math.sign(cross) === side) return j;
  }
  return [s[0] + l1 * Math.cos(base), s[1] + l1 * Math.sin(base)];
}

export interface Skeleton {
  hip: Pt; shoulder: Pt; neck: Pt; head: Pt;
  kneeN: Pt; ankleN: Pt; toeN: Pt; heelN: Pt; kneeF: Pt; ankleF: Pt; toeF: Pt; heelF: Pt;
  elbowN: Pt; handN: Pt; elbowF: Pt; handF: Pt;
  front: Pt; // trunk front normal
}

export function solve(p: Pose, clip: Pick<Clip, "knee" | "elbow">): Skeleton {
  const tr = rad(p.t);
  const up: Pt = [Math.sin(tr), -Math.cos(tr)];
  const shoulder = add(p.hip, [up[0] * L.trunk, up[1] * L.trunk]);
  const neck = add(shoulder, [up[0] * L.neck * 0.6, up[1] * L.neck * 0.6]);
  const head = add(shoulder, [up[0] * (L.neck + L.head), up[1] * (L.neck + L.head)]);
  const kSide = clip.knee ?? -1, eSide = clip.elbow ?? 1;
  const ankleF = p.ankleF ?? p.ankleN;
  const kneeN = ik(p.hip, p.ankleN, L.thigh, L.shin, kSide);
  const kneeF = ik(p.hip, ankleF, L.thigh, L.shin, kSide);
  const handN = add(shoulder, p.handN);
  const handF = add(shoulder, p.handF ?? p.handN);
  const elbowN = ik(shoulder, handN, L.uarm, L.farm, eSide);
  const elbowF = ik(shoulder, handF, L.uarm, L.farm, eSide);
  const foot = (a: Pt, deg = 90): [Pt, Pt] => { const r = rad(deg); return [add(a, [Math.sin(r) * L.foot, Math.cos(r) * L.foot]), add(a, [-Math.sin(r) * 4, -Math.cos(r) * 4])]; };
  const [toeN, heelN] = foot(p.ankleN, p.footN);
  const [toeF, heelF] = foot(ankleF, p.footF ?? p.footN);
  return { hip: p.hip, shoulder, neck, head, kneeN, ankleN: p.ankleN, toeN, heelN, kneeF, ankleF, toeF, heelF, elbowN, handN, elbowF, handF, front: [Math.cos(tr), Math.sin(tr)] };
}

const ease = (k: number) => 0.5 - 0.5 * Math.cos(Math.PI * k);

function lerpPose(a: Pose, b: Pose, k: number): Pose {
  return {
    hip: lerpPt(a.hip, b.hip, k), t: lerp(a.t, b.t, k),
    ankleN: lerpPt(a.ankleN, b.ankleN, k), ankleF: lerpPt(a.ankleF ?? a.ankleN, b.ankleF ?? b.ankleN, k),
    handN: lerpPt(a.handN, b.handN, k), handF: lerpPt(a.handF ?? a.handN, b.handF ?? b.handN, k),
    footN: lerp(a.footN ?? 90, b.footN ?? 90, k), footF: lerp(a.footF ?? a.footN ?? 90, b.footF ?? b.footN ?? 90, k),
  };
}

export const clipLength = (c: Clip) => c.frames.reduce((s, f) => s + f.dur, 0);

/** Pose and effort (0-1) at time `sec`, looping. */
export function sample(c: Clip, sec: number): { pose: Pose; effort: number } {
  const total = clipLength(c);
  let t = ((sec % total) + total) % total;
  for (let i = 0; i < c.frames.length; i++) {
    const f = c.frames[i];
    if (t <= f.dur || i === c.frames.length - 1) {
      const prev = c.frames[(i - 1 + c.frames.length) % c.frames.length].pose;
      const k = f.dur ? ease(Math.min(1, t / f.dur)) : 1;
      const effort = f.work ? Math.sin(Math.PI * Math.min(1, t / f.dur)) : 0;
      return { pose: lerpPose(prev, f.pose, k), effort };
    }
    t -= f.dur;
  }
  return { pose: c.frames[0].pose, effort: 0 };
}

// ---- Movement library -------------------------------------------------------

const STAND_HIP: Pt = [156, 134];
const FEET: Pt = [160, 222];
const HANG: Pt = [2, 60];

const pushupPose = (t: number): Pose => {
  const r = rad(t), ankle: Pt = [62, 220];
  const hip: Pt = [ankle[0] + 90 * Math.sin(r), ankle[1] - 90 * Math.cos(r)];
  const sh: Pt = [hip[0] + L.trunk * Math.sin(r), hip[1] - L.trunk * Math.cos(r)];
  return { hip, t, ankleN: ankle, footN: 170, handN: [200 - sh[0], 224 - sh[1]] };
};
const nordicPose = (phi: number): Pose => {
  const r = rad(phi), knee: Pt = [150, 222];
  return { hip: [knee[0] + L.thigh * Math.sin(r), knee[1] - L.thigh * Math.cos(r)], t: phi, ankleN: [106, 222], footN: -90, handN: [14, 28] };
};

export const CLIPS: Record<string, Clip> = {
  squat: {
    id: "squat", name: "Squat", primary: ["quads", "glutes"], secondary: ["adductors", "lower_back", "core"], prop: "bar_back",
    cue: "Sit between your hips, knees track over toes, drive the floor away.",
    frames: [
      { pose: { hip: STAND_HIP, t: 6, ankleN: FEET, handN: [-12, 6] }, dur: 0.5 },
      { pose: { hip: [126, 184], t: 45, ankleN: FEET, handN: [-12, 6] }, dur: 1.3 },
      { pose: { hip: [126, 184], t: 45, ankleN: FEET, handN: [-12, 6] }, dur: 0.25 },
      { pose: { hip: STAND_HIP, t: 6, ankleN: FEET, handN: [-12, 6] }, dur: 1.0, work: true },
    ],
  },
  jump: {
    id: "jump", name: "Jump", primary: ["quads", "glutes", "calves"], secondary: ["hamstrings", "core"], prop: "none",
    cue: "Load the hips, swing the arms, explode tall, land softly.",
    frames: [
      { pose: { hip: STAND_HIP, t: 6, ankleN: FEET, handN: [4, 58] }, dur: 0.5 },
      { pose: { hip: [134, 166], t: 40, ankleN: FEET, handN: [-34, 48] }, dur: 0.7 },
      { pose: { hip: [160, 104], t: 2, ankleN: [162, 196], handN: [12, -56], footN: 150 }, dur: 0.35, work: true },
      { pose: { hip: [142, 154], t: 28, ankleN: FEET, handN: [24, 44] }, dur: 0.5 },
    ],
  },
  hinge: {
    id: "hinge", name: "Hip hinge", primary: ["hamstrings", "glutes"], secondary: ["lower_back", "forearms", "upper_back"], prop: "bar_hands",
    cue: "Push the hips back, bar close to the legs, back flat.",
    frames: [
      { pose: { hip: STAND_HIP, t: 4, ankleN: FEET, handN: HANG }, dur: 0.5 },
      { pose: { hip: [112, 146], t: 72, ankleN: FEET, handN: [0, 60] }, dur: 1.4 },
      { pose: { hip: STAND_HIP, t: 4, ankleN: FEET, handN: HANG }, dur: 1.1, work: true },
    ],
  },
  lunge: {
    id: "lunge", name: "Split squat / lunge", primary: ["quads", "glutes"], secondary: ["hamstrings", "adductors", "calves", "core"], prop: "db",
    cue: "Front shin stays tall, drop the back knee straight down.",
    frames: [
      { pose: { hip: [160, 140], t: 4, ankleN: [196, 222], ankleF: [116, 212], footF: 40, handN: HANG }, dur: 0.5 },
      { pose: { hip: [150, 176], t: 4, ankleN: [196, 222], ankleF: [100, 214], footF: 40, handN: HANG }, dur: 1.2 },
      { pose: { hip: [160, 140], t: 4, ankleN: [196, 222], ankleF: [116, 212], footF: 40, handN: HANG }, dur: 1.0, work: true },
    ],
  },
  bench: {
    id: "bench", name: "Bench press", primary: ["chest", "triceps", "delts"], secondary: ["lats", "forearms"], prop: "bench", supine: true, knee: 1, elbow: -1,
    cue: "Shoulder blades pinned, bar to the lower chest, press up and back.",
    frames: [
      { pose: { hip: [118, 160], t: 90, ankleN: [84, 222], handN: [0, -60] }, dur: 0.5 },
      { pose: { hip: [118, 160], t: 90, ankleN: [84, 222], handN: [-6, -10] }, dur: 1.3 },
      { pose: { hip: [118, 160], t: 90, ankleN: [84, 222], handN: [0, -60] }, dur: 1.0, work: true },
    ],
  },
  pushup: {
    id: "pushup", name: "Push-up", primary: ["chest", "triceps", "delts"], secondary: ["core", "quads"], prop: "none", elbow: -1,
    cue: "Body in one straight line, lower the chest between the hands.",
    frames: [
      { pose: pushupPose(68), dur: 0.5 },
      { pose: pushupPose(82), dur: 1.1 },
      { pose: pushupPose(68), dur: 0.9, work: true },
    ],
  },
  press: {
    id: "press", name: "Overhead press", primary: ["delts", "triceps"], secondary: ["upper_back", "core", "glutes"], prop: "bar_hands", elbow: -1,
    cue: "Squeeze the glutes, ribs down, press up and slightly back.",
    frames: [
      { pose: { hip: STAND_HIP, t: 2, ankleN: FEET, handN: [12, -4] }, dur: 0.5 },
      { pose: { hip: STAND_HIP, t: 2, ankleN: FEET, handN: [2, -61] }, dur: 1.0, work: true },
      { pose: { hip: STAND_HIP, t: 2, ankleN: FEET, handN: [12, -4] }, dur: 1.2 },
    ],
  },
  row: {
    id: "row", name: "Row", primary: ["lats", "upper_back"], secondary: ["biceps", "delts", "lower_back", "forearms"], prop: "db",
    cue: "Flat back, pull the elbow toward the hip, pause, lower slowly.",
    frames: [
      { pose: { hip: [130, 142], t: 62, ankleN: FEET, handN: [2, 60] }, dur: 0.6 },
      { pose: { hip: [130, 142], t: 62, ankleN: FEET, handN: [-30, 30] }, dur: 0.9, work: true },
      { pose: { hip: [130, 142], t: 62, ankleN: FEET, handN: [-30, 30] }, dur: 0.3 },
      { pose: { hip: [130, 142], t: 62, ankleN: FEET, handN: [2, 60] }, dur: 1.1 },
    ],
  },
  pullup: {
    id: "pullup", name: "Pull-up", primary: ["lats", "biceps"], secondary: ["upper_back", "forearms", "core"], prop: "pullbar", elbow: -1,
    cue: "Start from a full hang, lead with the chest, lower under control.",
    frames: [
      { pose: { hip: [160, 140], t: 0, ankleN: [146, 214], footN: 150, handN: [0, -60] }, dur: 0.6 },
      { pose: { hip: [160, 104], t: 0, ankleN: [146, 178], footN: 150, handN: [0, -24] }, dur: 1.1, work: true },
      { pose: { hip: [160, 104], t: 0, ankleN: [146, 178], footN: 150, handN: [0, -24] }, dur: 0.3 },
      { pose: { hip: [160, 140], t: 0, ankleN: [146, 214], footN: 150, handN: [0, -60] }, dur: 1.2 },
    ],
  },
  calf: {
    id: "calf", name: "Calf raise", primary: ["calves"], secondary: ["core"], prop: "none",
    cue: "Full stretch at the bottom, pause for a second at the top.",
    frames: [
      { pose: { hip: STAND_HIP, t: 2, ankleN: FEET, handN: HANG }, dur: 0.5 },
      { pose: { hip: [156, 122], t: 2, ankleN: [160, 210], footN: 45, handN: HANG }, dur: 0.8, work: true },
      { pose: { hip: [156, 122], t: 2, ankleN: [160, 210], footN: 45, handN: HANG }, dur: 0.6 },
      { pose: { hip: STAND_HIP, t: 2, ankleN: FEET, handN: HANG }, dur: 1.0 },
    ],
  },
  nordic: {
    id: "nordic", name: "Nordic hamstring curl", primary: ["hamstrings"], secondary: ["glutes", "calves", "core"], prop: "none", knee: -1,
    cue: "Hips straight, lower as slowly as you can, catch yourself with your hands.",
    frames: [
      { pose: nordicPose(0), dur: 0.5 },
      { pose: nordicPose(62), dur: 2.4, work: true },
      { pose: nordicPose(0), dur: 1.0 },
    ],
  },
  legcurl: {
    id: "legcurl", name: "Leg curl", primary: ["hamstrings"], secondary: ["calves", "glutes"], prop: "none",
    cue: "Hips still, curl the heel toward the glutes, lower slowly.",
    frames: [
      { pose: { hip: STAND_HIP, t: 4, ankleN: [160, 222], ankleF: FEET, handN: HANG }, dur: 0.5 },
      { pose: { hip: STAND_HIP, t: 4, ankleN: [118, 158], ankleF: FEET, footN: 0, handN: HANG }, dur: 0.9, work: true },
      { pose: { hip: STAND_HIP, t: 4, ankleN: [160, 222], ankleF: FEET, handN: HANG }, dur: 1.1 },
    ],
  },
  plank: {
    id: "plank", name: "Plank / core hold", primary: ["core"], secondary: ["delts", "glutes", "quads"], prop: "none", elbow: -1,
    cue: "One straight line from head to heels. Breathe slowly.",
    frames: [
      { pose: pushupPose(70), dur: 1.4, work: true },
      { pose: pushupPose(71.5), dur: 1.4, work: true },
    ],
  },
  curl: {
    id: "curl", name: "Biceps curl", primary: ["biceps"], secondary: ["forearms"], prop: "db",
    cue: "Elbows still at your sides, no swing, slow on the way down.",
    frames: [
      { pose: { hip: STAND_HIP, t: 2, ankleN: FEET, handN: HANG }, dur: 0.5 },
      { pose: { hip: STAND_HIP, t: 2, ankleN: FEET, handN: [12, 6] }, dur: 0.9, work: true },
      { pose: { hip: STAND_HIP, t: 2, ankleN: FEET, handN: HANG }, dur: 1.2 },
    ],
  },
  triceps: {
    id: "triceps", name: "Triceps pushdown", primary: ["triceps"], secondary: ["forearms", "core"], prop: "none", elbow: 1,
    cue: "Elbows pinned to your sides, straighten fully, control the return.",
    frames: [
      { pose: { hip: STAND_HIP, t: 8, ankleN: FEET, handN: [26, 16] }, dur: 0.5 },
      { pose: { hip: STAND_HIP, t: 8, ankleN: FEET, handN: [6, 60] }, dur: 0.8, work: true },
      { pose: { hip: STAND_HIP, t: 8, ankleN: FEET, handN: [26, 16] }, dur: 1.1 },
    ],
  },
  raise: {
    id: "raise", name: "Shoulder raise", primary: ["delts"], secondary: ["upper_back", "core"], prop: "db",
    cue: "Lead with the elbows, stop at shoulder height.",
    frames: [
      { pose: { hip: STAND_HIP, t: 2, ankleN: FEET, handN: HANG }, dur: 0.5 },
      { pose: { hip: STAND_HIP, t: 2, ankleN: FEET, handN: [60, -4] }, dur: 0.9, work: true },
      { pose: { hip: STAND_HIP, t: 2, ankleN: FEET, handN: HANG }, dur: 1.1 },
    ],
  },
};

/** Which clip (and equipment) fits an exercise name; null when there's no good match. */
export function clipFor(name: string): { clip: Clip; prop: Prop } | null {
  const n = name.toLowerCase();
  const db = /dumbbell|goblet/.test(n);
  const pick = (id: string, prop?: Prop) => ({ clip: CLIPS[id], prop: prop ?? CLIPS[id].prop });
  if (/nordic/.test(n)) return pick("nordic");
  if (/leg curl|slider|towel leg/.test(n)) return pick("legcurl");
  if (/calf|soleus/.test(n)) return pick("calf");
  if (/jump|bound|hop|landing|pogo/.test(n)) return pick("jump");
  if (/squat/.test(n) && !/split/.test(n)) return pick("squat", /back squat/.test(n) ? "bar_back" : db ? "db" : "none");
  if (/lunge|split squat|step-up|step-down/.test(n)) return pick("lunge", /bodyweight/.test(n) || /step-down/.test(n) ? "none" : "db");
  if (/deadlift|hinge|swing/.test(n)) return pick("hinge", /dumbbell|swing/.test(n) ? "db" : /bodyweight/.test(n) ? "none" : "bar_hands");
  if (/bench press/.test(n)) return pick("bench");
  if (/push-up/.test(n) && !/pike/.test(n)) return pick("pushup");
  if (/overhead|shoulder press|half-kneeling|pike|wall slide/.test(n)) return pick("press", /dumbbell/.test(n) ? "db" : /pike|wall/.test(n) ? "none" : "bar_hands");
  if (/pull-up|pulldown/.test(n)) return pick("pullup");
  if (/row|face pull|pull-apart/.test(n)) return pick("row", /inverted|pull-apart|face pull/.test(n) ? "none" : "db");
  if (/curl/.test(n)) return pick("curl");
  if (/triceps|close-grip/.test(n)) return pick("triceps");
  if (/lateral raise|y-t-w|y raise/.test(n)) return pick("raise");
  if (/plank|dead bug|pallof/.test(n)) return pick("plank");
  return null;
}

// ---- Muscle geometry ----------------------------------------------------------

export interface MuscleShape { muscle: Muscle; a: Pt; b: Pt; w: number; far?: boolean }

const along = (a: Pt, b: Pt, k: number): Pt => lerpPt(a, b, k);
function normal(a: Pt, b: Pt): Pt { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; }
function seg(m: Muscle, a: Pt, b: Pt, k0: number, k1: number, off: number, w: number, n: Pt, far = false): MuscleShape {
  const p0 = along(a, b, k0), p1 = along(a, b, k1);
  return { muscle: m, a: [p0[0] + n[0] * off, p0[1] + n[1] * off], b: [p1[0] + n[0] * off, p1[1] + n[1] * off], w, far };
}

/** Muscle capsules for a skeleton. Limb "front" is the side facing forward when standing. */
export function muscleShapes(s: Skeleton, supine = false): MuscleShape[] {
  const flip = supine ? -1 : 1;
  const tf: Pt = [s.front[0] * flip, s.front[1] * flip];
  const limbFront = (a: Pt, b: Pt, ref: Pt): Pt => {
    const n = normal(a, b);
    // choose the normal that points toward the body's front reference
    return n[0] * ref[0] + n[1] * ref[1] >= 0 ? n : [-n[0], -n[1]];
  };
  const out: MuscleShape[] = [];
  for (const far of [true, false]) {
    const knee = far ? s.kneeF : s.kneeN, ankle = far ? s.ankleF : s.ankleN;
    const elbow = far ? s.elbowF : s.elbowN, hand = far ? s.handF : s.handN;
    // Thigh front = direction from hip toward the toes side; use the foot direction as reference.
    const toe = far ? s.toeF : s.toeN;
    const footRef: Pt = [toe[0] - ankle[0], toe[1] - ankle[1]];
    const thighN = limbFront(s.hip, knee, supine ? [-(knee[0] - s.hip[0]) * 0 + tf[0], tf[1]] : footRef);
    const qN = supine ? limbFront(s.hip, knee, [0, -1]) : thighN;
    out.push(seg("quads", s.hip, knee, 0.15, 0.85, 4, 9, qN, far));
    out.push(seg("hamstrings", s.hip, knee, 0.2, 0.85, -4, 8, qN, far));
    out.push(seg("adductors", s.hip, knee, 0.1, 0.55, 0, 4, qN, far));
    const shinN = limbFront(knee, ankle, footRef);
    out.push(seg("calves", knee, ankle, 0.12, 0.6, -4, 9, shinN, far));
    const armRef: Pt = tf;
    const uN = limbFront(s.shoulder, elbow, armRef);
    out.push(seg("biceps", s.shoulder, elbow, 0.25, 0.85, 3, 6, uN, far));
    out.push(seg("triceps", s.shoulder, elbow, 0.2, 0.85, -3, 6, uN, far));
    out.push(seg("forearms", elbow, hand, 0.1, 0.6, 0, 6, uN, far));
    out.push({ muscle: "delts", a: s.shoulder, b: along(s.shoulder, elbow, 0.18), w: 12, far });
  }
  out.push({ muscle: "glutes", a: [s.hip[0] - tf[0] * 7, s.hip[1] - tf[1] * 7], b: [s.hip[0] - tf[0] * 6 + (s.kneeN[0] - s.hip[0]) * 0.12, s.hip[1] - tf[1] * 6 + (s.kneeN[1] - s.hip[1]) * 0.12], w: 15 });
  out.push(seg("abs" as Muscle, s.hip, s.shoulder, 0.15, 0.55, 7, 8, tf));
  out.push(seg("chest", s.hip, s.shoulder, 0.62, 0.9, 7, 11, tf));
  out.push(seg("lower_back", s.hip, s.shoulder, 0.1, 0.5, -7, 8, tf));
  out.push(seg("lats", s.hip, s.shoulder, 0.45, 0.8, -6, 10, tf));
  out.push(seg("upper_back", s.hip, s.shoulder, 0.76, 1.0, -6, 10, tf));
  return out.map((m) => (m.muscle === ("abs" as Muscle) ? { ...m, muscle: "core" } : m));
}
