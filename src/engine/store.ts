// Local persistence. In the prototype everything lives in this browser;
// accounts and sync come with the backend.
import type { AppState, Profile } from "./types";
import { today, addDays, weekday } from "./dates";

const KEY = "coach.v1";

export function sampleProfile(): Profile {
  return {
    name: "Jordan (sample)", age: 24, sex: "male", heightIn: 71, weightLb: 178, sportId: "soccer", season: "off",
    experience: "intermediate", goal: "build", trainingDays: [0, 1, 3, 4], sessionMinutes: 60, equipment: "gym",
    restrictions: ["lactose_intolerance"], target: { changeLb: 6, weeks: 12 }, startDate: addDays(today(), -16),
  };
}

export function sampleState(): AppState {
  const p = sampleProfile();
  const s: AppState = { version: 1, sample: true, tier: 3, profile: p, checkins: {}, logs: {}, weights: [], issues: [] };
  // A couple of weeks of example history so Progress isn't empty.
  for (let i = 16; i >= 1; i--) {
    const d = addDays(today(), -i);
    s.weights.push({ date: d, lb: +(176.2 + (16 - i) * 0.11 + Math.sin(i) * 0.5).toFixed(1) });
    if (p.trainingDays.includes(weekday(d))) {
      s.checkins[d] = { date: d, sleep: 3 + (i % 3 === 0 ? 1 : 0), energy: 4 - (i % 4 === 0 ? 1 : 0), soreness: 3 + (i % 2), mood: 4, pain: false, redFlags: [] };
      s.logs[d] = { date: d, title: "Example session", kind: "strength", completed: true, minutes: 55 + (i % 3) * 5, rpe: 6 + (i % 3), sets: {} };
    }
  }
  return s;
}

export function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { const s = JSON.parse(raw) as AppState; if (s.version === 1 && s.profile) return s; }
  } catch { /* storage blocked */ }
  return sampleState();
}

export function save(s: AppState) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage blocked */ }
}
