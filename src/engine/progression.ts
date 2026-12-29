import type { SessionLog, SetLog, WorkItem } from "./types";

export function lastPerformance(logs: Record<string, SessionLog>, date: string, name: string) {
  for (const log of Object.values(logs).filter(l => l.completed && l.date < date).sort((a,b) => b.date.localeCompare(a.date))) {
    const sets = Object.values(log.sets).flat().filter(s => s.done && s.movement === name);
    if (sets.length) return { sets, rpe: log.rpe, date: log.date };
  }
  return undefined;
}

export function nextTarget(item: WorkItem, previous: ReturnType<typeof lastPerformance>, initial?: number | null) {
  const range = item.reps.match(/^(\d+)(?:-(\d+))?$/);
  const low = range ? Number(range[1]) : undefined;
  const high = range ? Number(range[2] ?? range[1]) : undefined;
  const load = previous?.sets[0]?.load ?? (initial ? String(initial) : "");
  const reps = previous?.sets[0]?.reps ?? String(low ?? item.reps);
  const allAtTop = high !== undefined && previous && previous.sets.length >= item.sets &&
    previous.sets.every(s => Number(s.reps) >= high && s.load === load);
  if (allAtTop && previous.rpe !== undefined && previous.rpe <= 7 && Number(load) > 0 && item.logLoad) {
    // Garage equipment can have larger increments; this is only a suggestion.
    return { load: String(Number(load) + 5), reps: String(low), reason: "Top reps completed; consider the next small load increase." };
  }
  if (previous && high !== undefined && previous.rpe !== undefined && previous.rpe <= 7 && previous.sets.every(s => Number(s.reps) >= Number(reps)) && Number(reps) < high) {
    return { load, reps: String(Number(reps) + 1), reason: "Try one more controlled rep at the same load." };
  }
  return { load, reps, reason: previous ? "Repeat your previous effort or adjust as needed." : "Start comfortably and leave a few reps in reserve." };
}

export function defaultSet(item: WorkItem, target: ReturnType<typeof nextTarget>): SetLog {
  return { done: false, movement: item.name, load: item.logLoad ? target.load : undefined, reps: target.reps };
}
