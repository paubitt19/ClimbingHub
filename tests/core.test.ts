import { describe, expect, it } from 'vitest';
import { EXERCISES } from '../src/data/exercises';
import { POSES, GRIPS } from '../src/data/poses';
import { REFS } from '../src/data/refs';
import { UIAA } from '../src/data/grades';
import { WORKOUTS, hasHardFingers, itemSides, workoutMinutes } from '../src/data/workouts';
import { SLOTS, buildSession, coreClosed, newPlan, nextUp, nextWeek, roll, type Slot } from '../src/lib/plan';
import { adaptFingers, addSet, nextPosition, partial, pause, pos, resume, segsFor, startWorkout, toLog, total } from '../src/lib/player';
import { currentMax, e1rm, roundTo, suggest } from '../src/lib/loads';
import { parseBackup, exportJson } from '../src/lib/store';
import { addDays, diffDays, monday } from '../src/lib/date';
import type { SessionLog, StretchArea, Workout } from '../src/types';

const ids = new Set(EXERCISES.map(e => e.id)), refs = new Set(REFS.map(r => r.id));
const plans = Array.from({ length: 12 }, (_, i) => SLOTS.map(s => buildSession(s, i + 1))).flat();
const sess = (date: string, slot: Slot, o: Partial<SessionLog> = {}): SessionLog => ({ id: date + slot, date, start: new Date(date + 'T18:00').getTime(), minutes: 90, title: slot, tape: 'fingers', slot, entries: [{ ex: 'maxhang', mode: 'time', sets: [{ sec: 10, w: 0 }] }], ...o });

describe('content', () => {
  it('has unique ids and valid links', () => {
    expect(ids.size).toBe(EXERCISES.length);
    for (const e of EXERCISES) {
      e.refs.forEach(r => expect(refs, e.id).toContain(r)); (e.alts ?? []).forEach(a => expect(ids, e.id).toContain(a));
      expect(POSES[e.id] || GRIPS[e.id], `figure for ${e.id}`).toBeTruthy(); expect(e.steps.length).toBeGreaterThan(0);
      if (e.evidence !== 'coaching') expect(e.refs.length, `${e.id} claims evidence`).toBeGreaterThan(0);
    }
  });
  it('workouts only use known exercises and complete items', () => {
    for (const w of [...WORKOUTS, ...plans]) for (const i of w.blocks.flatMap(b => b.items)) {
      expect(ids, w.id).toContain(i.ex); expect(i.sets).toBeGreaterThan(0);
      if (i.mode === 'reps') expect(i.reps).toBeTruthy(); if (i.mode === 'time') expect(i.work).toBeGreaterThan(0); if (i.mode === 'climb') expect(i.every ? i.every * i.reps![1] : i.minutes).toBeGreaterThan(0);
    }
  });
  it('converts UIAA 8- to French 7a', () => expect(UIAA.find(u => u[0] === '8-')![1]).toBe('7a'));
  it('home stretching needs no equipment', () => { for (const s of ['F1', 'F2'] as Slot[]) for (const i of buildSession(s, 3).blocks.flatMap(b => b.items)) expect(EXERCISES.find(e => e.id === i.ex)!.equip).toEqual([]); });
});
describe('session length', () => {
  it('keeps gym days near 90 + 15 minutes and home days under 30', () => {
    const out: string[] = [];
    for (let w = 1; w <= 12; w++) for (const s of SLOTS) { const m = workoutMinutes(buildSession(s, w)); out.push(`${w}${s}:${m}`); if (s[0] === 'F') expect(m).toBeLessThanOrEqual(30); else expect(m, `${w}${s}`).toBeLessThanOrEqual(112); }
    console.log(out.join(' ')); console.log(WORKOUTS.map(w => `${w.id}:${workoutMinutes(w)}`).join(' '));
  });
  it('two gym days plus two home days reach about 10 stretch minutes per area', () => {
    const area: Partial<Record<StretchArea, number>> = {};
    for (const s of ['A', 'B', 'F1', 'F2'] as Slot[]) for (const i of buildSession(s, 3).blocks.flatMap(b => b.items)) { const e = EXERCISES.find(x => x.id === i.ex)!; if (i.mode === 'time' && e.cat === 'stretch') e.stretch?.forEach(a => (area[a] = (area[a] ?? 0) + (i.sets * i.work!) / 60)); }
    console.log(area); for (const a of ['adductors', 'hips', 'hamstrings', 'hipflexors'] as StretchArea[]) expect(area[a], a).toBeGreaterThanOrEqual(8);
  });
});
describe('plan', () => {
  it('waits for the core sessions, then moves on after seven days', () => {
    let p = newPlan('2027-01-04'); const S: SessionLog[] = [];
    expect(nextUp(p, S, '2027-01-04', 'gym').slot).toBe('A');
    S.push(sess('2027-01-04', 'A')); p = { ...p, done: { '1-A': '2027-01-04' } };
    expect(nextUp(p, S, '2027-01-04', 'gym').rest).toBe(true); expect(nextUp(p, S, '2027-01-05', 'gym').rest).toBe(true);
    expect(nextUp(p, S, '2027-01-06', 'gym')).toMatchObject({ slot: 'B' });
    expect(roll(p, S, '2027-01-12').plan.week).toBe(1);
    S.push(sess('2027-01-07', 'B')); p = { ...p, done: { ...p.done, '1-B': '2027-01-07' } }; expect(coreClosed(p)).toBe(true);
    expect(roll(p, S, '2027-01-10').plan.week).toBe(1); expect(roll(p, S, '2027-01-11').plan).toMatchObject({ week: 2, weekStart: '2027-01-11' });
  });
  it('eases back in after a break', () => {
    const p = { ...newPlan('2027-01-04'), week: 6, weekStart: '2027-02-08', done: { '6-A': 'x', '5-A': 'x', '5-B': 'x' } };
    const S = [sess('2027-02-08', 'A')];
    expect(roll(p, S, '2027-02-20').plan).toMatchObject({ week: 6, ease: 0.92 });
    const r = roll(p, S, '2027-03-03').plan; expect(r).toMatchObject({ week: 5, ease: 0.85 }); expect(r.done).toEqual({});
    expect(roll(p, S, '2027-04-01').plan.week).toBe(5);
  });
  it('rolling twice on one day changes nothing more', () => { const p = { ...newPlan('2027-01-04'), week: 6, weekStart: '2027-02-08' }; const S = [sess('2027-02-08', 'A')]; const a = roll(p, S, '2027-03-03').plan; expect(roll(a, S, '2027-03-03').plan).toEqual(a); });
  it('ends after week 12', () => expect(nextWeek({ ...newPlan('2027-01-04'), week: 12 }, '2027-04-01').finished).toBe(true));
  it('stretching is allowed the day after hard fingers', () => { const p = newPlan('2027-01-04'); expect(nextUp(p, [sess('2027-01-04', 'A')], '2027-01-05', 'home')).toMatchObject({ slot: 'F1' }); });
});
describe('timer', () => {
  const item = { ex: 'repeater', mode: 'repeater' as const, sets: 1, reps: [6, 6] as [number, number], work: 7, off: 3, rest: 60 };
  it('derives position from timestamps', () => {
    const t = { segs: segsFor(item, 5), t0: 0 }; expect(total(t)).toBe(5 + 42 + 15);
    expect(pos(t, 4000).seg.k).toBe('prep'); expect(pos(t, 5001).seg).toMatchObject({ k: 'work', n: 1 }); expect(pos(t, 12500).seg.k).toBe('off'); expect(pos(t, 999999).done).toBe(true);
  });
  it('pauses and resumes', () => { let t: any = { segs: segsFor(item, 5), t0: 0 }; t = pause(t, 7000); expect(pos(t, 60000).left).toBeCloseTo(5); t = resume(t, 60000); expect(pos(t, 61000).left).toBeCloseTo(4); });
  it('counts a partial set', () => { const t = { segs: segsFor(item, 5), t0: 0 }; expect(partial(t, 26000)).toEqual({ sec: 15, hangs: 2 }); });
  it('counts one side only for two-sided holds', () => { const t = { segs: segsFor({ ex: 'pigeon', mode: 'time', sets: 1, work: 30, rest: 0 }, 0), t0: 0 }; expect(t.segs.length).toBe(3); expect(partial(t, 68000).sec).toBe(30); });
});
describe('player', () => {
  it('goes through the workout and builds a log', () => {
    let a = startWorkout(buildSession('A', 2)); let n = 0;
    while (true) { const p = nextPosition(a); if (!p) break; a = { ...a, b: p[0], i: p[1] }; a = addSet(a, { reps: 5, w: 10 }); if (++n > 200) throw new Error('loop'); }
    expect(toLog(a, {}).entries.length).toBe(a.workout.blocks.flatMap(b => b.items).length);
  });
  it('removes finger loading when painful', () => { for (const w of plans) expect(hasHardFingers(adaptFingers(w, 'painful'))).toBe(false); });
  it('reduces finger loading when tender', () => { const a = adaptFingers(buildSession('A', 6), 'tender').blocks.flatMap(b => b.items); expect(a.find(i => i.ex === 'maxhang')).toMatchObject({ sets: 3 }); expect(a.some(i => i.ex === 'kilterlimit')).toBe(false); });
  it('knows two-sided exercises', () => expect(itemSides({ ex: 'row', mode: 'reps', sets: 1, rest: 0 })).toBe(true));
});
describe('loads', () => {
  const tests = [{ id: 't', date: '2027-01-04', t: 1, key: 'pullup' as const, value: 100 }, { id: 'h', date: '2027-01-04', t: 1, key: 'hang' as const, value: 90 }];
  const c = { tests, sessions: [] as SessionLog[], bw: 70, step: 1.25 };
  it('rounds down to the plate step', () => { expect(roundTo(9.9, 1.25)).toBe(8.75); expect(roundTo(-3.1, 1.25)).toBe(-3.75); });
  it('uses percentages of total load', () => expect(suggest({ ex: 'wpullup', mode: 'reps', sets: 4, reps: [5, 5], rest: 1, pct: 0.8 }, c).w).toBe(10));
  it('gives assistance when needed', () => expect(suggest({ ex: 'maxhang', mode: 'time', sets: 4, work: 10, rest: 1, pct: 0.75 }, c).w).toBe(-2.5));
  const log = (rir: number, w = 10, reps = 5, t = 10): SessionLog => sess('2027-01-08', 'A', { start: t, entries: [{ ex: 'wpullup', mode: 'reps', target: '4 × 5 reps', pct: 0.8, rir: 2, sets: [{ w, reps, rir }, { w, reps, rir }] }] });
  it('stays stable when sets feel as planned, moves when they do not', () => {
    expect(currentMax('pullup', tests, [log(2)], 70)).toBeCloseTo(100.5); expect(currentMax('pullup', tests, [log(4)], 70)).toBeCloseTo(102.5);
    expect(currentMax('pullup', tests, [log(0)], 70)).toBeCloseTo(98); expect(currentMax('pullup', tests, [log(0, 10, 3)], 70)).toBeCloseTo(97);
  });
  it('never jumps more than the cap per session', () => expect(currentMax('pullup', tests, [log(4, 60)], 70)).toBeCloseTo(105));
  it('estimates one-rep max', () => expect(e1rm(100, 5, 1)).toBeCloseTo(120));
  it('uses double progression without a max', () => { const s = sess('2027-01-08', 'B', { entries: [{ ex: 'row', mode: 'reps', sets: [{ w: 20, reps: 12, rir: 2 }, { w: 20, reps: 12, rir: 1 }] }] }); expect(suggest({ ex: 'row', mode: 'reps', sets: 3, reps: [8, 12], rest: 60, rir: 2 }, { ...c, sessions: [s] })).toMatchObject({ w: 22.5, reps: 8 }); });
});
describe('backup and dates', () => {
  it('round-trips', () => expect(parseBackup(exportJson()).plan).toBe(null));
  it('rejects other files', () => { expect(() => parseBackup('{}')).toThrow(); expect(() => parseBackup('x')).toThrow(); expect(() => parseBackup(JSON.stringify({ app: 'ClimbingHub', version: 1, data: { sessions: [{}] } }))).toThrow(); });
  it('handles daylight saving', () => { expect(diffDays('2027-03-27', '2027-03-29')).toBe(2); expect(addDays('2027-03-27', 2)).toBe('2027-03-29'); expect(monday('2027-01-03')).toBe('2026-12-28'); });
});
void ({} as Workout);
