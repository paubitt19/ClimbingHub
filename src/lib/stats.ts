import type { SessionLog, StretchArea } from '../types';
import { exById } from './store';
import { addDays, monday } from './date';

/** Minutes of stretching per muscle group. Two-sided stretches count once, because each side gets that time. */
export function stretchMinutes(sessions: SessionLog[], from: string, to: string): Record<StretchArea, number> {
  const o: Record<StretchArea, number> = { hips: 0, hamstrings: 0, hipflexors: 0, adductors: 0, upper: 0 };
  for (const s of sessions) if (s.date >= from && s.date <= to) for (const e of s.entries) { const x = exById(e.ex); if (x?.cat !== 'stretch' || !x.stretch) continue; const sec = e.sets.reduce((a, q) => a + (q.skipped ? 0 : q.sec ?? 0), 0); x.stretch.forEach(a => (o[a] += sec / 60)); }
  return o;
}
/** Working sets per muscle. Warm-ups, tests and sets marked as easy do not count. */
export function hardSets(sessions: SessionLog[], from: string, to: string): Record<string, number> {
  const o: Record<string, number> = {};
  for (const s of sessions) if (s.date >= from && s.date <= to) for (const e of s.entries) { const x = exById(e.ex); if (!x || e.mode === 'climb' || x.cat === 'warmup' || x.cat === 'stretch' || (e.rir ?? 0) >= 4 || (e.pct ?? 1) < 0.6) continue; const n = e.sets.filter(q => !q.skipped && (q.rir ?? 0) < 4).length; x.muscles.forEach(m => (o[m] = (o[m] ?? 0) + n)); }
  return o;
}
export const weeksBack = (today: string, n: number) => Array.from({ length: n }, (_, i) => { const from = addDays(monday(today), -7 * (n - 1 - i)); return { from, to: addDays(from, 6) }; });
/** Weeks in a row with at least two sessions. The current week counts once it qualifies. */
export function streak(sessions: SessionLog[], today: string): number {
  let n = 0, w = monday(today); const ok = (f: string) => sessions.filter(s => s.date >= f && s.date <= addDays(f, 6)).length >= 2;
  if (ok(w)) n++; w = addDays(w, -7); while (ok(w)) { n++; w = addDays(w, -7); } return n;
}
