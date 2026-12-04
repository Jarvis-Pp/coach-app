# Coach app (desktop-first prototype)

React + TypeScript + Vite. The plan logic lives in `src/engine/` as plain TypeScript (no React, no browser APIs), so the mobile app can reuse it as-is (React Native or a Capacitor wrap of this web app).

- `npm install` then `npm run dev` to run locally; `npm test` runs the engine tests.
- `npm run data` regenerates `src/data/coach-data.json` from `/mnt/project-files/coach-research/data/`.
- `SINGLE=1 npx vite build` makes one self-contained HTML file (`preview/coach-preview.html` is that build; publish it as-is).

Engine: `program.ts` (week split + session builder), `readiness.ts` (check-in bands, red flags, issue tracking), `nutrition.ts` (ten Haaf / Mifflin, macros, energy-availability floor, swaps), `goals.ts` (goal realism, tiers), `exercises.ts` (exercise library — needs coach review).
Data is saved in the browser only (no accounts or payments yet).
