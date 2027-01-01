import type { Climb, SessionLog, StretchArea } from '../types';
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
  for (const s of sessions) if (s.date >= from && s.date <= to) for (const e of s.entries) { const x = exById(e.ex); if (!x || x.cat === 'climb' || x.cat === 'drill' || e.mode === 'climb' || x.cat === 'warmup' || x.cat === 'stretch' || (e.rir ?? 0) >= 4 || (e.pct ?? 1) < 0.6) continue; const n = e.sets.filter(q => !q.skipped && (q.rir ?? 0) < 4).length; x.muscles.forEach(m => (o[m] = (o[m] ?? 0) + n)); }
  return o;
}
export const weeksBack = (today: string, n: number) => Array.from({ length: n }, (_, i) => { const from = addDays(monday(today), -7 * (n - 1 - i)); return { from, to: addDays(from, 6) }; });
/** Weeks in a row with at least two sessions. The current week counts once it qualifies. */
export function streak(sessions: SessionLog[], today: string): number {
  let n = 0, w = monday(today); const ok = (f: string) => sessions.filter(s => s.date >= f && s.date <= addDays(f, 6)).length >= 2;
  if (ok(w)) n++; w = addDays(w, -7); while (ok(w)) { n++; w = addDays(w, -7); } return n;
}

/** Session load: effort from 1 to 10 times minutes. Sessions without an effort rating cannot be counted. */
export const load = (s: SessionLog) => (s.effort ?? 0) * s.minutes;
const STRENGTH = ['fingers', 'pull', 'push', 'shoulders', 'core', 'legs'];
/** What a session was. One session can be both climbing and strength. */
export function kindsOf(s: SessionLog): { climb: boolean; strength: boolean; stretch: boolean } {
  const cats = s.entries.filter(e => e.minutes || e.sets.some(q => !q.skipped)).map(e => ({ id: e.ex, cat: exById(e.ex)?.cat }));
  return {
    climb: !!s.climbing || cats.some(c => c.cat === 'climb') || climbMinutes(s) >= 10,
    strength: s.tape !== 'flex' && (cats.filter(c => STRENGTH.includes(c.cat ?? '')).length >= 2 || cats.some(c => c.id === 'grippy') || (!s.entries.length && !s.climbing && s.tape === 'body')),
    stretch: s.tape === 'flex',
  };
}
export function climbMinutes(s: SessionLog): number {
  return s.climbing ? s.minutes : s.entries.reduce((n, e) => n + (['climb', 'drill'].includes(exById(e.ex)?.cat ?? '') ? e.minutes ?? Math.round(e.sets.reduce((a, q) => a + (q.skipped ? 0 : q.sec ?? 0), 0) / 60) : 0), 0);
}
/** Progress towards weekly goals. Climbing counts once a day, also when only single climbs were logged. */
export function goalCounts(sessions: SessionLog[], climbs: Climb[], from: string, to: string) {
  const s = sessions.filter(x => x.date >= from && x.date <= to).map(x => ({ x, k: kindsOf(x) }));
  return {
    climb: new Set([...s.filter(q => q.k.climb).map(q => q.x.date), ...climbs.filter(c => c.date >= from && c.date <= to).map(c => c.date)]).size,
    strength: s.filter(q => q.k.strength).length, stretch: s.filter(q => q.k.stretch).length,
  };
}
