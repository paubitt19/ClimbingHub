import type { Block, Entry, Item, SessionLog, SetLog, Workout } from '../types';
import { itemSeconds, itemSides, itemTarget } from '../data/workouts';
import { exById } from './store';
import { iso, uid } from './date';

export type SegKind = 'prep' | 'work' | 'off' | 'switch' | 'rest' | 'climb' | 'each';
export interface Seg { k: SegKind; dur: number; n?: number; side?: 1 | 2 }
export interface Timer { segs: Seg[]; t0: number; pausedAt?: number }
export interface Active {
  id: string; date: string; start: number; workout: Workout; slot?: string; week?: number; cycle?: number; ease: number;
  b: number; i: number; phase: 'ready' | 'work' | 'rest' | 'finish'; timer?: Timer; entries: Record<string, Entry>;
  draft: SetLog; why?: string; note?: string; fingers?: 'fine' | 'tender' | 'painful';
  /** Position of the set logged last, so it can be rated later. */
  last?: [number, number];
  /** The last set had no rest screen, so ask for its rating on the next one. */
  ask?: boolean;
  /** Go through the warm-up step by step instead of as a checklist. */
  guided?: boolean;
}
export const total = (t: Timer) => t.segs.reduce((s, x) => s + x.dur, 0);
export const elapsed = (t: Timer, now: number) => Math.max(0, ((t.pausedAt ?? now) - t.t0) / 1000);
/** Position comes only from timestamps, so it is right even after iOS froze the page. */
export function pos(t: Timer, now: number): { i: number; seg: Seg; left: number; done: boolean; over: number } {
  let e = elapsed(t, now);
  for (let i = 0; i < t.segs.length; i++) { if (e < t.segs[i].dur) return { i, seg: t.segs[i], left: t.segs[i].dur - e, done: false, over: 0 }; e -= t.segs[i].dur; }
  const i = t.segs.length - 1;
  return { i, seg: t.segs[i], left: 0, done: true, over: e };
}
export const pause = (t: Timer, now: number): Timer => (t.pausedAt ? t : { ...t, pausedAt: now });
export const resume = (t: Timer, now: number): Timer => (t.pausedAt ? { segs: t.segs, t0: t.t0 + (now - t.pausedAt) } : t);

export function segsFor(item: Item, prep: number): Seg[] {
  const out: Seg[] = prep ? [{ k: 'prep', dur: prep }] : [];
  if (item.mode === 'time') {
    out.push({ k: 'work', dur: item.work!, side: itemSides(item) ? 1 : undefined });
    if (itemSides(item)) out.push({ k: 'switch', dur: 8 }, { k: 'work', dur: item.work!, side: 2 });
  } else if (item.mode === 'repeater') {
    const n = item.reps![1];
    for (let r = 1; r <= n; r++) { out.push({ k: 'work', dur: item.work!, n: r }); if (r < n) out.push({ k: 'off', dur: item.off!, n: r }); }
  } else if (item.mode === 'climb' && item.every) { for (let r = 1; r <= item.reps![1]; r++) out.push({ k: 'each', dur: item.every, n: r });
  } else if (item.mode === 'climb') return [{ k: 'climb', dur: item.minutes! * 60 }];
  return out;
}
export const keyOf = (b: number, i: number) => `${b}-${i}`;
export const itemAt = (a: Active) => a.workout.blocks[a.b]?.items[a.i];
export const entryOf = (a: Active, b = a.b, i = a.i) => a.entries[keyOf(b, i)];
export const setsDone = (a: Active, b = a.b, i = a.i) => entryOf(a, b, i)?.sets.length ?? 0;
export const itemDone = (a: Active, b: number, i: number) => { const it = a.workout.blocks[b].items[i]; return setsDone(a, b, i) >= it.sets; };
export function positions(blocks: Block[]): [number, number][] { return blocks.flatMap((bl, b) => bl.items.map((_, i) => [b, i] as [number, number])); }
export function nextPosition(a: Active): [number, number] | null {
  const all = positions(a.workout.blocks), cur = all.findIndex(([b, i]) => b === a.b && i === a.i);
  return [...all.slice(cur), ...all.slice(0, cur)].find(([b, i]) => !itemDone(a, b, i)) ?? null;
}
export function blankEntry(item: Item, ease = 1): Entry { return { ex: item.ex, mode: item.mode, target: itemTarget(item), pct: item.pct ? item.pct * ease : undefined, rir: item.rir, off: item.off, test: item.test, sets: [] }; }
export function addSet(a: Active, s: SetLog, extra: Partial<Entry> = {}): Active {
  const it = itemAt(a)!, k = keyOf(a.b, a.i), e = a.entries[k] ?? blankEntry(it, a.ease);
  return { ...a, last: [a.b, a.i], entries: { ...a.entries, [k]: { ...e, ...extra, sets: [...e.sets, s] } } };
}
/** Logs one round of climbing and keeps the total climbing time up to date. */
export function addRound(a: Active, sec: number, reps?: number): Active {
  const n = addSet(a, { sec, reps }), e = entryOf(n)!;
  return { ...n, entries: { ...n.entries, [keyOf(a.b, a.i)]: { ...e, minutes: Math.max(1, Math.round(e.sets.reduce((s, x) => s + (x.skipped ? 0 : x.sec ?? 0), 0) / 60)) } } };
}
/** Adds an exercise to the end of the current section, so positions already logged stay valid. */
export function addItem(a: Active, item: Item): Active {
  const w = structuredClone(a.workout); w.blocks[a.b].items.push(item); return { ...a, workout: w };
}
/** Warm-up moves that can be ticked off together, starting at the current one. */
export function checklist(a: Active): [number, number][] {
  if (a.guided || setsDone(a)) return [];
  const items = a.workout.blocks[a.b].items, out: [number, number][] = [];
  for (let i = a.i; i < items.length; i++) { if (items[i].mode === 'climb' || exById(items[i].ex)?.cat !== 'warmup' || items[i].ex === 'fingerramp' || setsDone(a, a.b, i)) break; out.push([a.b, i]); }
  return out.length > 1 ? out : [];
}
export function tickOff(a: Active, list: [number, number][]): Active {
  let n = a;
  for (const [b, i] of list) { const it = a.workout.blocks[b].items[i]; n = { ...n, b, i }; for (let s = 0; s < it.sets; s++) n = addSet(n, it.mode === 'reps' ? { reps: it.reps![1] } : { sec: it.work }); }
  return { ...n, last: undefined };
}
/** Rest after a set. Between two exercises it is shorter. */
export const restAfter = (it: Item, last: boolean) => (last ? (it.rest >= 90 ? 90 : it.rest ? Math.min(it.rest, 60) : 0) : it.rest);
/** Everything that follows the running timer without a tap: further sets of the same exercise and their rests. */
export function ahead(a: Active): Seg[] {
  const it = itemAt(a); if (!it || it.test || (it.mode !== 'time' && it.mode !== 'repeater')) return [];
  const out: Seg[] = [], more = positions(a.workout.blocks).some(([b, i]) => (b !== a.b || i !== a.i) && !itemDone(a, b, i));
  let left = it.sets - setsDone(a);
  const rest = () => { const dur = restAfter(it, left === 0); if (!dur || (left === 0 && !more)) return false; out.push({ k: 'rest', dur }); return true; };
  if (a.phase === 'work') { left--; if (!rest()) return out; }
  while (left > 0) { out.push(...segsFor(it, 0)); left--; if (!rest()) break; }
  return out;
}
export function editSet(a: Active, b: number, i: number, n: number, p: Partial<SetLog>): Active {
  const k = keyOf(b, i), e = a.entries[k]; if (!e) return a;
  return { ...a, entries: { ...a.entries, [k]: { ...e, sets: e.sets.map((s, x) => (x === n ? { ...s, ...p } : s)) } } };
}
export function patchItem(a: Active, p: Partial<Item>): Active {
  const w = structuredClone(a.workout); w.blocks[a.b].items[a.i] = { ...w.blocks[a.b].items[a.i], ...p }; return { ...a, workout: w };
}
/** Completed seconds (or hangs) when a timed set is stopped early. */
export function partial(t: Timer, now: number): { sec: number; hangs: number } {
  let e = elapsed(t, now), sec = 0, hangs = 0;
  for (const s of t.segs) { const d = Math.min(s.dur, e); if (s.k === 'work') { if (s.side !== 2) sec += d; if (e >= s.dur) hangs++; } e -= s.dur; if (e <= 0) break; }
  return { sec: Math.floor(sec), hangs };
}
export function startWorkout(w: Workout, o: Partial<Active> = {}): Active {
  return { id: uid(), date: iso(), start: Date.now(), workout: structuredClone(w), b: 0, i: 0, phase: 'ready', entries: {}, draft: {}, ease: 1, ...o };
}
/** Adjusts a workout to how the fingers feel before the session. */
export function adaptFingers(w: Workout, f: 'fine' | 'tender' | 'painful'): Workout {
  if (f === 'fine') return w;
  const c = structuredClone(w), hard = (id: string) => exById(id)?.hardFingers;
  c.blocks = c.blocks.map(b => ({ ...b, items: b.items.flatMap((it): Item[] => {
    if (f === 'tender') {
      if (it.ex === 'deadpoint' || it.ex === 'hoverhands') return [{ ...it, ex: 'quietfeet', note: undefined }];
      if (!hard(it.ex)) return [it];
      if (exById(it.ex)?.cat === 'climb') return [{ ex: 'volume', mode: 'climb', sets: 1, rest: 0, minutes: Math.min(30, Math.round(itemSeconds(it) / 60)), note: 'Changed because your fingers are tender: big holds, open hand, nothing near your limit.' }];
      if (it.mode === 'grippy') return [{ ex: 'lighthang', mode: 'time', sets: 6, work: 10, rest: 50, note: 'Replaces Grippy today because your fingers are tender.' }];
      if (it.test) return [];
      return [{ ...it, sets: Math.max(2, Math.ceil(it.sets / 2)), pct: it.pct ? it.pct * 0.8 : undefined, rir: 3, note: 'Reduced because your fingers are tender. Stop if it gets worse.' }];
    }
    const grip = ['fingerramp', 'pinchlift', 'platepinch', 'lighthang'].includes(it.ex);
    return hard(it.ex) || grip || ['climb', 'drill'].includes(exById(it.ex)?.cat ?? '') || it.ex === 'easyclimb' ? [] : [it];
  }) })).filter(b => b.items.length);
  return c;
}
export function toLog(a: Active, p: { effort?: number; pain?: number; notes?: string }, now = Date.now()): SessionLog {
  const entries = positions(a.workout.blocks).map(([b, i]) => a.entries[keyOf(b, i)]).filter((e): e is Entry => !!e && e.sets.some(s => !s.skipped));
  return { id: a.id, date: a.date, start: a.start, minutes: Math.max(1, Math.min(300, Math.round((now - a.start) / 60000))), title: a.workout.name, tape: a.workout.tape, workoutId: a.workout.id, slot: a.slot, week: a.week, cycle: a.cycle, entries, ...p };
}
const KEY = 'ch-active';
export const loadActive = (): Active | null => { try { const s = localStorage.getItem(KEY); return s ? JSON.parse(s) : null; } catch { return null; } };
export const saveActive = (a: Active | null) => { try { a ? localStorage.setItem(KEY, JSON.stringify(a)) : localStorage.removeItem(KEY); } catch { /* storage full: the session still runs in memory */ } };
