import { tenHaaf, mifflin, targets, applySwaps } from "./nutrition";
import { checkTarget } from "./goals";
import { readiness, updateIssues } from "./readiness";
import { buildSession, weekTemplate } from "./program";
import { sampleProfile } from "./store";
import { SPORTS } from "./data";
import { addDays, mondayOf } from "./dates";

test("ten Haaf unit test from nutrition.json (metres)", () => {
  expect(tenHaaf(80, 1.8, 30, "male")).toBeCloseTo(1989.2, 0);
  expect(tenHaaf(81.6, 1.83, 20, "male")).toBeCloseTo(2107.2, 0);
  expect(mifflin(81.6, 183, 20, "male")).toBeCloseTo(1864.8, 0);
});

test("40 lb in 8 weeks is refused with the research range", () => {
  const r = checkTarget({ weightLb: 180, experience: "intermediate", age: 20 }, 40, 8);
  expect(r.ok).toBe(false);
  expect(r.realistic).toEqual([3.6, 7.2]);
});

test("readiness bands", () => {
  const base = { date: "2026-12-03", sleep: 4, energy: 4, soreness: 4, pain: false, redFlags: [] };
  expect(readiness(base).band).toBe("green");
  expect(readiness({ ...base, sleep: 1 }).band).toBe("amber");
  expect(readiness({ ...base, pain: true, painScore: 6 }).band).toBe("red");
  expect(readiness({ ...base, pain: true, painScore: 2, redFlags: ["cardiac_exertional"] }).band).toBe("stop");
});

test("issue escalates when pain rises 2 points", () => {
  let { issues } = updateIssues([], { date: "2026-12-01", sleep: 3, energy: 3, soreness: 3, pain: true, painArea: "knee", painScore: 3, redFlags: [] });
  const r = updateIssues(issues, { date: "2026-12-02", sleep: 3, energy: 3, soreness: 3, pain: true, painArea: "knee", painScore: 5, redFlags: [] });
  expect(r.issues[0].status).toBe("escalated");
});

test("every sport, goal and day count builds a session without errors", () => {
  const p = sampleProfile();
  const mon = mondayOf("2026-12-07");
  for (const s of SPORTS) for (const goal of ["build", "bulk", "cut", "endurance", "general_fitness", "maintain"] as const)
    for (let n = 1; n <= 6; n++) for (const season of ["off", "in"] as const) {
      const prof = { ...p, sportId: s.id, goal, season, trainingDays: [0, 1, 2, 3, 4, 5].slice(0, n) as any };
      expect(weekTemplate(prof).length).toBe(n);
      for (let i = 0; i < 7; i++) {
        const ses = buildSession(prof, addDays(mon, i), { tier: 3 });
        expect(ses.title).toBeTruthy();
        for (const b of ses.blocks) for (const it of b.items) expect(it.sets).toBeGreaterThan(0);
      }
    }
});

test("nutrition targets respect the energy-availability floor and minors", () => {
  const t = targets({ ...sampleProfile(), goal: "cut", age: 16 });
  expect(t.notes.join(" ")).toMatch(/Under 18/);
  expect(t.kcal).toBeGreaterThan(1800);
});

test("swaps apply to portions", () => {
  expect(applySwaps("170 g plain nonfat Greek yogurt", ["vegan"]).swapped).toBe(true);
});

import { estimate1RM, suggestedLoad, learnFromLog, epley } from "./strength";
test("strength estimates and learning", () => {
  expect(estimate1RM({ sex: "male", age: 30, weightLb: 180, experience: "intermediate" }, "squat")).toBe(270);
  expect(estimate1RM({ sex: "male", age: 50, weightLb: 180, experience: "intermediate" }, "squat")).toBe(245);
  expect(epley(225, 5)).toBeCloseTo(262.5);
  const p = { ...sampleProfile(), strength: { squat: { e1rm: 300, source: "entered" as const, updated: "2026-12-01" } } };
  const it = { id: "m0", name: "Back squat", kind: "main" as const, sets: 4, reps: "3-5", effort: "1-3 reps in reserve" };
  expect(suggestedLoad(p, it)).toBe(250);
  const p2 = learnFromLog(p, it, 275, "2026-12-03");
  expect(p2.strength!.squat!.source).toBe("learned");
  expect(p2.strength!.squat!.e1rm).toBeGreaterThan(300);
});


test("strength learning respects actual logged repetitions", () => {
  const p = sampleProfile();
  const it = { id: "m0", name: "Back squat", kind: "main" as const, sets: 4, reps: "3-5" };
  const low = learnFromLog(p,it,200,"2026-12-03",2);
  const high = learnFromLog(p,it,200,"2026-12-03",5);
  expect(low.strength!.squat!.e1rm).toBeLessThan(high.strength!.squat!.e1rm);
  expect(learnFromLog(p,it,200,"2026-12-03",0)).toBe(p);
});
