import type { TestKey, TestLog, Workout } from '../types';
import { get, set } from '../lib/store';
import { adaptFingers, loadActive, saveActive, startWorkout, toLog, type Active } from '../lib/player';
import { buildSession, contentWeek, key, type Slot } from '../lib/plan';
import { e1rm, est10, setTotal, usesBody, isHold } from '../lib/loads';
import { iso, uid } from '../lib/date';
import { unlock } from '../lib/audio';
import { go } from './bits';

export function begin(w: Workout, slot?: Slot, fingers: 'fine' | 'tender' | 'painful' = 'fine') {
  unlock();
  const p = get().plan;
  const a = startWorkout(adaptFingers(w, fingers), { slot, week: slot ? p?.week : undefined, cycle: slot ? p?.cycle : undefined, ease: slot && p ? p.ease : 1, fingers });
  saveActive(a); go('/play');
}
export const slotWorkout = (s: Slot) => { const p = get().plan; return buildSession(s, p ? contentWeek(p) : 1); };

/** Turns test sets into test results. Two-sided holds and the pinch use the logged value as is. */
export function testsFrom(a: Active, bw: number | null): TestLog[] {
  const out: TestLog[] = [];
  for (const e of Object.values(a.entries)) {
    if (!e.test) continue;
    const sets = e.sets.filter(s => !s.skipped); if (!sets.length) continue;
    let best: { v: number; d: string } | null = null;
    if (e.test === 'endurance') { const n = Math.max(...sets.map(s => s.reps ?? 0)); if (n > 0) best = { v: n, d: `${n} hangs of 7 seconds at ${sets[0].w ?? 0} kg` }; }
    else for (const s of sets) {
      const t = setTotal(s, e.test, bw); if (t === null || t <= 0 || (isHold(e.test) ? !s.sec : !s.reps)) continue;
      const v = isHold(e.test) ? (s.sec! >= 10 ? t : est10(t, s.sec!, 0)) : e1rm(t, s.reps!, s.rir ?? 1);
      if (!best || v > best.v) best = { v: Math.round(v * 10) / 10, d: isHold(e.test) ? `${s.sec} s at ${s.w ?? 0} kg` : `${s.reps} reps at ${s.w ?? 0} kg` };
    }
    if (best) out.push({ id: uid(), date: a.date, t: Date.now(), key: e.test as TestKey, value: best.v, detail: best.d });
  }
  return out;
}
export function finish(p: { effort?: number; pain?: number; notes?: string }) {
  const a = loadActive(); if (!a) return;
  const d = get(), log = toLog(a, p);
  if (d.sessions.some(s => s.id === a.id)) { saveActive(null); return; }
  const tests = testsFrom(a, d.settings.bodyweight);
  const plan = d.plan && a.slot && a.cycle === d.plan.cycle && a.week ? { ...d.plan, done: { ...d.plan.done, [key(a.week, a.slot as Slot)]: a.date } } : d.plan;
  // The open workout stays available until the finished one is really stored.
  void set({ sessions: [...d.sessions, log], tests: [...d.tests, ...tests], plan, planned: d.planned.filter(x => !(x.date === a.date && x.workoutId === a.workout.id)) }).then(ok => { if (ok && loadActive()?.id === a.id) saveActive(null); });
}
export const discard = () => saveActive(null);
export const todayIso = iso;
export const needsBody = usesBody;
