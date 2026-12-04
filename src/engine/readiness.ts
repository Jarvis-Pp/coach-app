// "How are you feeling?" check-in logic from checkin.json (readiness bands)
// and injuries.json (red flags, pain rules). Wording follows the FDA
// general-wellness guidance: no diagnoses, "may be helpful" referrals.
import type { CheckIn, Readiness, Issue } from "./types";
import { RED_FLAGS, type RedFlag } from "./data";
import { daysBetween } from "./dates";

const items = (c: CheckIn) => [c.sleep, c.energy, c.soreness, ...(c.mood ? [c.mood] : [])];
export const composite = (c: CheckIn) => { const v = items(c); return v.reduce((a, b) => a + b, 0) / v.length; };

export function readiness(c: CheckIn, history: CheckIn[] = []): Readiness {
  const flags = RED_FLAGS.filter((f) => c.redFlags.includes(f.id));
  const comp = composite(c);
  if (flags.length) {
    const emergency = flags.some((f) => f.tier === "emergency_now");
    return {
      band: "stop", composite: comp, emergency,
      reasons: flags.map((f) => f.trigger),
      action: emergency
        ? "This needs emergency care now. Stop all activity and call emergency services (911 in the US)."
        : flags[0].action + " Training is paused until you've been checked.",
    };
  }
  const reasons: string[] = [];
  let band: Readiness["band"] = "green";
  if (c.pain) {
    const s = c.painScore ?? 0;
    if (s >= 5 || c.painChangesMovement) { band = "red"; reasons.push(c.painChangesMovement ? "Pain is changing how you move" : `Pain ${s}/10`); }
    else if (s >= 3) { band = "amber"; reasons.push(`Pain ${s}/10`); }
    else reasons.push(`Mild discomfort ${s}/10, keep it at or under 3 while you train`);
  }
  // Personal baseline after 14 check-ins; before that, raw-score heuristic.
  const base = history.filter((h) => h.date < c.date).slice(-28);
  if (base.length >= 14) {
    const vals = base.map(composite);
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    const sd = Math.sqrt(vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length) || 0.35;
    if ((comp - mean) / sd <= -1 && band === "green") { band = "amber"; reasons.push("Lower than your usual check-in"); }
  } else if (comp <= 2.5 && band === "green") { band = "amber"; reasons.push("Low sleep, energy or soreness scores"); }
  if (items(c).some((v) => v === 1) && band === "green") { band = "amber"; reasons.push("One answer at the lowest level"); }

  const action = band === "green" ? "Keep the plan." : band === "amber" ? "Lighter session today. Ask again tomorrow." : "Swap today for recovery or pain-free movement.";
  return { band, composite: comp, reasons, action };
}

/** Red flags worth asking about for a body area (plus the ones that always apply). */
export function flagsForArea(area?: string): RedFlag[] {
  const always = ["cardiac_exertional", "exertional_heat_stroke", "fracture_dislocation"];
  const byArea: Record<string, string[]> = {
    head: ["crt6_red_flag_1", "crt6_red_flag_2", "crt6_red_flag_3", "crt6_red_flag_4", "crt6_red_flag_6", "crt6_red_flag_8", "crt6_symptoms"],
    neck: ["crt6_red_flag_1", "crt6_red_flag_3", "radicular_symptoms"],
    ankle: ["ottawa_ankle_foot"], foot: ["ottawa_ankle_foot", "bone_stress_injury"],
    knee: ["ottawa_knee", "knee_instability_effusion"], calf_achilles: ["tendon_rupture", "compartment_dvt_neurovascular"],
    low_back: ["cauda_equina", "radicular_symptoms", "night_pain_systemic"], shin: ["bone_stress_injury", "compartment_dvt_neurovascular"],
    groin_hip: ["bone_stress_injury"], hamstring: ["rhabdomyolysis"], shoulder: ["radicular_symptoms"],
  };
  const ids = [...(area ? byArea[area] ?? [] : []), ...always];
  return ids.map((id) => RED_FLAGS.find((f) => f.id === id)).filter(Boolean) as RedFlag[];
}

/** Update the issue tracker after a check-in (checkin.json issue_tracking). */
export function updateIssues(issues: Issue[], c: CheckIn): { issues: Issue[]; notices: string[] } {
  const notices: string[] = [];
  const next = issues.map((i) => ({ ...i, history: [...i.history] }));
  if (c.pain && c.painArea) {
    let iss = next.find((i) => i.area === c.painArea && i.status !== "resolved");
    if (!iss) { iss = { id: `${c.painArea}-${c.date}`, area: c.painArea, opened: c.date, history: [], status: "open" }; next.push(iss); }
    const prev = iss.history[iss.history.length - 1];
    iss.history = iss.history.filter((h) => h.date !== c.date).concat({ date: c.date, score: c.painScore ?? 0 });
    const first = iss.history[0].score;
    const s = c.painScore ?? 0;
    if (prev && (s - prev.score >= 2 || (prev.score > 0 && s >= prev.score * 1.3 && s - prev.score >= 1))) {
      iss.status = "escalated";
      notices.push("Your pain went up since last time. Getting it looked at by a physio, athletic trainer or doctor may be helpful.");
    } else if (daysBetween(iss.opened, c.date) >= 7 && s >= first - 1) {
      iss.status = "escalated";
      notices.push("This has been bothering you for a week. Getting it looked at by a physio, athletic trainer or doctor may be helpful.");
    } else if (prev && s < prev.score) iss.status = "improving";
    else iss.status = "monitoring";
  } else {
    for (const iss of next) {
      if (iss.status === "resolved") continue;
      iss.history = iss.history.filter((h) => h.date !== c.date).concat({ date: c.date, score: 0 });
      const lastTwo = iss.history.slice(-2);
      if (lastTwo.length === 2 && lastTwo.every((h) => h.score === 0)) notices.push(`Two pain-free check-ins for your ${areaLabel(iss.area)}. You can mark it resolved on the Progress page.`);
      else iss.status = "improving";
    }
  }
  return { issues: next, notices };
}

export const areaLabel = (a: string) => a.replace(/_/g, " / ").replace("calf / achilles", "calf / Achilles").replace("groin / hip", "groin / hip").replace("low / back", "low back").replace("wrist / hand", "wrist / hand");
