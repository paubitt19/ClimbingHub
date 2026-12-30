import type { Entry, Item, MaxKey, SetLog, SessionLog, TestLog } from '../types';
import { exById } from './store';

/** Estimated one-rep max from reps plus reps in reserve (Epley). */
export const e1rm = (total: number, reps: number, rir = 0) => { const r = reps + rir; return r <= 1 ? total : total * (1 + r / 30); };
/** Best 10-second hold implied by a hold. A rule of thumb: about 1.5% per second. */
export const est10 = (total: number, sec: number, rir = 0) => total * (1 + Math.max(-0.2, Math.min(0.12, (sec - 10) * 0.015 + rir * 0.03)));
export const usesBody = (k: MaxKey) => k === 'hang' || k === 'pullup';
export const isHold = (k: MaxKey) => k === 'hang' || k === 'pinch';
const CLAMP: Record<MaxKey, number> = { hang: 0.03, pinch: 0.04, pullup: 0.05, bench: 0.05 };

export function setTotal(s: SetLog, k: MaxKey, bw: number | null): number | null {
  if (s.skipped || s.w === undefined) return usesBody(k) && !s.skipped && (s.bw ?? bw) ? (s.bw ?? bw)! : null;
  return usesBody(k) ? ((s.bw ?? bw) ? (s.bw ?? bw)! + s.w : null) : s.w;
}
export function setEstimate(s: SetLog, k: MaxKey, bw: number | null): number | null {
  const total = setTotal(s, k, bw); if (total === null || total <= 0) return null;
  if (isHold(k)) return s.sec ? est10(total, s.sec, s.rir ?? 1) : null;
  return s.reps ? e1rm(total, s.reps, s.rir ?? 1) : null;
}
function relative(sets: SetLog[], en: Entry, cur: number, key: MaxKey, bw: number | null): number | null {
  const goal = en.rir ?? 2, rows = sets.map(s => ({ s, total: setTotal(s, key, bw) })).filter(r => r.total);
  if (!rows.length || en.pct! < 0.6) return null;
  const mean = (f: (r: (typeof rows)[0]) => number) => rows.reduce((a, r) => a + f(r), 0) / rows.length;
  let ratio = mean(r => r.total!) / (cur * en.pct!);
  if (Math.abs(ratio - 1) < 0.03) ratio = 1; // only plate rounding
  const need = Number(/× (\d+)/.exec(en.target ?? '')?.[1] ?? 0);
  const felt = mean(({ s }) => {
    const short = need && (isHold(key) ? (s.sec ?? need) < need - 1 : (s.reps ?? need) < need);
    if (short) return -3;
    return s.rir === undefined ? 0 : goal >= 3 && s.rir >= 3 ? 0 : s.rir - goal;
  });
  return cur * ratio * (1 + 0.01 * felt + (felt >= 0 ? 0.005 : 0));
}
export interface MaxPoint { date: string; t: number; value: number; test: boolean }
/** Current max for a lift: starts from the latest test and moves with logged sets, limited per session. */
export function maxHistory(key: MaxKey, tests: TestLog[], sessions: SessionLog[], bw: number | null): MaxPoint[] {
  const pts: MaxPoint[] = [];
  const ev = [
    ...tests.filter(t => t.key === key).map(t => ({ date: t.date, t: t.t, test: t.value, s: null as SessionLog | null })),
    ...sessions.map(s => ({ date: s.date, t: s.start, test: 0, s })),
  ].sort((a, b) => a.t - b.t);
  let cur: number | null = null;
  for (const e of ev) {
    if (!e.s) { cur = e.test; pts.push({ date: e.date, t: e.t, value: cur, test: true }); continue; }
    const own = e.s.entries.filter(en => exById(en.ex)?.max === key && !en.test && en.mode !== 'repeater');
    let next: number | null = null;
    for (const en of own) {
      const sets = en.sets.filter(x => !x.skipped);
      if (cur !== null && en.pct) {
        // Planned work: compare how it felt with how it should have felt.
        const v = relative(sets, en, cur, key, bw);
        if (v !== null && (next === null || v > next)) next = v;
      } else {
        // Free work can raise or start the estimate, but never lower it.
        for (const st of sets) { const v = setEstimate(st, key, bw); if (v !== null && v > (next ?? cur ?? 0)) next = v; }
      }
    }
    if (next === null) continue;
    cur = cur === null ? next : Math.max(cur * (1 - CLAMP[key]), Math.min(cur * (1 + CLAMP[key]), next));
    pts.push({ date: e.date, t: e.t, value: cur, test: false });
  }
  return pts;
}
export const currentMax = (key: MaxKey, tests: TestLog[], sessions: SessionLog[], bw: number | null) => maxHistory(key, tests, sessions, bw).at(-1)?.value ?? null;
export const roundTo = (v: number, step: number) => { const r = Math.floor(v / step + 1e-6) * step; return Math.round(r * 100) / 100 || 0; };

export interface Suggestion { w?: number; reps?: number; why: string }
export interface Ctx { tests: TestLog[]; sessions: SessionLog[]; bw: number | null; step: number; ease?: number }
/** Suggested load for an item and the reason shown to the user. */
export function suggest(item: Item, c: Ctx): Suggestion {
  const ex = exById(item.ex); if (!ex || ex.load === 'none' || item.mode === 'climb' || item.mode === 'grippy') return { reps: item.reps?.[1], why: '' };
  const lo = item.reps?.[0], hi = item.reps?.[1];
  if (ex.max && item.pct && !item.test) {
    const m = currentMax(ex.max, c.tests, c.sessions, c.bw);
    if (m !== null && (!usesBody(ex.max) || c.bw)) {
      const pct = item.pct * (c.ease ?? 1), total = m * pct, w = roundTo(usesBody(ex.max) ? total - c.bw! : total, c.step);
      return { w, reps: hi, why: `${Math.round(pct * 100)}% of your current max${usesBody(ex.max) ? ', body weight included' : ''}.` };
    }
    return { reps: hi, why: usesBody(ex.max) && !c.bw ? 'Add your body weight in Settings to get a load.' : 'No test yet. Choose a load that matches the target effort.' };
  }
  const last = [...c.sessions].sort((a, b) => b.start - a.start).flatMap(s => s.entries).find(e => e.ex === item.ex && !e.test && e.mode === item.mode && e.sets.some(s => !s.skipped && s.w !== undefined));
  if (!last) return { reps: lo, why: 'First time: start light and find a load that matches the target effort.' };
  const sets = last.sets.filter(s => !s.skipped && s.w !== undefined), w = sets[0].w!, target = item.rir ?? 2;
  const inc = c.step >= 2 ? c.step : c.step * 2;
  const ok = sets.every(s => (hi ? (s.reps ?? 0) >= hi : (s.sec ?? 0) >= (item.work ?? 0)) && (s.rir ?? target) >= Math.min(target, 1));
  const bad = sets.some(s => (lo ? (s.reps ?? 0) < lo : (s.sec ?? 0) < (item.work ?? 0) * 0.8));
  if (c.ease && c.ease < 1) return { w: ex.load === 'external' ? roundTo(w * c.ease, c.step) : w, reps: lo, why: 'A little lighter after your break.' };
  if (ok) return { w: w + inc, reps: lo, why: `You reached the target on every set last time, so add ${inc} kg.` };
  if (bad) return { w: ex.load === 'external' ? roundTo(w * 0.95, c.step) : roundTo(w - inc, c.step), reps: lo, why: 'Last time was too heavy, so go slightly lighter.' };
  return { w, reps: Math.min(hi ?? 99, Math.max(...sets.map(s => s.reps ?? 0)) + 1), why: 'Same load as last time. Try for one more rep.' };
}
export const fmtLoad = (w: number | undefined, kind: 'added' | 'external' | 'none') => w === undefined ? '' : kind === 'added' ? (w === 0 ? 'body weight' : w > 0 ? `+${w} kg` : `${-w} kg assistance`) : `${w} kg`;
