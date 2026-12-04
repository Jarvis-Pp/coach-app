import { CLIPS, solve, sample, clipLength, muscleShapes, clipFor, L } from "./figure";
import { SPORTS } from "./data";
import { buildSession } from "./program";
import { sampleProfile } from "./store";

const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);

test("every clip solves with real numbers and keeps limb lengths", () => {
  for (const c of Object.values(CLIPS)) {
    for (let t = 0; t < clipLength(c); t += 0.1) {
      const s = solve(sample(c, t).pose, c);
      for (const p of Object.values(s)) expect(Number.isFinite(p[0]) && Number.isFinite(p[1])).toBe(true);
      expect(dist(s.hip, s.kneeN)).toBeCloseTo(L.thigh, 0);
      expect(dist(s.shoulder, s.elbowN)).toBeCloseTo(L.uarm, 0);
      expect(muscleShapes(s, c.supine).length).toBeGreaterThan(10);
    }
  }
});

test("main strength lifts in generated sessions have a demo", () => {
  const missing = new Set<string>();
  for (const s of SPORTS.slice(0, 20)) for (const eq of ["gym", "dumbbell", "bodyweight"] as const) {
    const p = { ...sampleProfile(), sportId: s.id, equipment: eq, trainingDays: [0, 1, 2, 3, 4] as any };
    for (let i = 0; i < 7; i++) {
      const ses = buildSession(p, `2026-12-${String(7 + i).padStart(2, "0")}`, { tier: 3 });
      for (const b of ses.blocks) for (const it of b.items) if (it.kind === "main" && !clipFor(it.name)) missing.add(it.name);
    }
  }
  expect([...missing]).toEqual([]);
});
