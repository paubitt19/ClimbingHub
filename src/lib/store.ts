import { useEffect, useState } from 'preact/hooks';
import type { BodyLog, Climb, Exercise, PlanState, Planned, SessionLog, Settings, TestLog, Video, Workout } from '../types';
import { EXERCISES } from '../data/exercises';
import { getAll, putMany } from './db';

export interface Data {
  settings: Settings; sessions: SessionLog[]; climbs: Climb[]; tests: TestLog[]; body: BodyLog[];
  workouts: Workout[]; exercises: Exercise[]; planned: Planned[]; videos: Video[]; plan: PlanState | null;
}
export const DEFAULTS: Data = {
  settings: { bodyweight: null, home: [], gym: ['hangboard', 'bar', 'rings', 'belt', 'weights', 'bench', 'kettlebell', 'ball', 'bands', 'kilter', 'wall', 'rope'],
    sound: 'mix', voice: false, prep: 5, step: 1.25, edge: 20, rpeHints: true, onboarded: false },
  sessions: [], climbs: [], tests: [], body: [], workouts: [], exercises: [], planned: [], videos: [], plan: null,
};
let state: Data = structuredClone(DEFAULTS);
const subs = new Set<() => void>();
export let saveError: string | null = null;
export const get = () => state;
const MARK = 'ch-has-data';
/** Resolves to true once the change is stored on the phone. */
export function set(patch: Partial<Data>): Promise<boolean> {
  state = { ...state, ...patch };
  subs.forEach(f => f());
  return putMany(patch as Record<string, unknown>).then(() => { try { localStorage.setItem(MARK, '1'); } catch { /* only a hint */ } if (saveError) { saveError = null; subs.forEach(f => f()); } return true; })
    .catch(e => { saveError = String(e?.message ?? e); subs.forEach(f => f()); return false; });
}
export const forgetData = () => localStorage.removeItem(MARK);
export const setSettings = (p: Partial<Settings>) => set({ settings: { ...state.settings, ...p } });
export async function load() {
  const v = (await getAll()) as Partial<Data>;
  // Never treat a storage hiccup as a new user: that could overwrite existing data.
  if (!v.settings && localStorage.getItem(MARK)) throw new Error('Saved data could not be read');
  state = { ...structuredClone(DEFAULTS), ...v, settings: { ...DEFAULTS.settings, ...(v.settings ?? {}) } };
  subs.forEach(f => f());
}
export function useStore(): Data {
  const [, tick] = useState(0);
  useEffect(() => { const f = () => tick(n => n + 1); subs.add(f); return () => { subs.delete(f); }; }, []);
  return state;
}
const builtIn = new Map(EXERCISES.map(e => [e.id, e]));
export const exById = (id: string): Exercise | undefined => builtIn.get(id) ?? state.exercises.find(e => e.id === id);
export const exName = (id: string) => exById(id)?.name ?? 'Deleted exercise';
export const allExercises = () => [...EXERCISES, ...state.exercises];

/* ---- Backup ---- */
const KEYS = Object.keys(DEFAULTS) as (keyof Data)[];
export const exportJson = () => JSON.stringify({ app: 'ClimbingHub', version: 1, exported: new Date().toISOString(), data: state });
export function parseBackup(text: string): Data {
  let j: any;
  try { j = JSON.parse(text); } catch { throw new Error('This file is not a ClimbingHub backup.'); }
  if (j?.app !== 'ClimbingHub' || typeof j.data !== 'object' || !j.data) throw new Error('This file is not a ClimbingHub backup.');
  if (j.version > 1) throw new Error('This backup comes from a newer version. Update the app first.');
  const out: any = structuredClone(DEFAULTS);
  for (const k of KEYS) {
    const v = j.data[k]; if (v === undefined || v === null) continue;
    if (Array.isArray(out[k])) {
      if (!Array.isArray(v) || v.some((e: any) => !e || typeof e.id !== 'string')) throw new Error(`The backup is damaged (${k}).`);
      out[k] = v;
    } else if (typeof v === 'object' && !Array.isArray(v)) out[k] = k === 'settings' ? { ...out.settings, ...v } : v;
    else throw new Error(`The backup is damaged (${k}).`);
  }
  if (out.sessions.some((s: any) => typeof s.date !== 'string' || !Array.isArray(s.entries))) throw new Error('The backup is damaged (sessions).');
  if (out.videos.some((v: any) => !/^[\w-]{11}$/.test(v.id) || typeof v.title !== 'string')) throw new Error('The backup is damaged (videos).');
  if (out.workouts.some((w: any) => !Array.isArray(w.blocks))) throw new Error('The backup is damaged (workouts).');
  return out;
}
export const summary = (d: Data) => `${d.sessions.length} sessions, ${d.climbs.length} climbs, ${d.tests.length} test results`;
export function restore(d: Data) { set(d); }
