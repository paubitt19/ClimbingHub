import { describe, expect, it } from 'vitest';
import { EXERCISES } from '../src/data/exercises';
import { POSES } from '../src/data/poses';
import { refById } from '../src/data/refs';
import { VIDEOS } from '../src/data/videos';
import { WORKOUTS, defaultItem, itemSeconds, itemTarget, methodWorkout, workoutMinutes } from '../src/data/workouts';
import { cuesOf } from '../src/lib/audio';
import { adaptFingers, addItem, addRound, ahead, itemDone, segsFor, startWorkout, total } from '../src/lib/player';
import { buildSession, sessionHardFingers } from '../src/lib/plan';
import { climbMinutes, kindsOf } from '../src/lib/stats';
import { toLog } from '../src/lib/player';

const wall = EXERCISES.filter(e => e.cat === 'climb' || e.cat === 'drill'), drills = EXERCISES.filter(e => e.cat === 'drill');
describe('climbing methods and drills', () => {
  it('are complete: steps, picture, studies, swaps, videos and a workout', () => {
    expect(drills.length).toBe(11); const ids = EXERCISES.map(e => e.id);
    for (const e of wall) { expect(e.steps.length, e.id).toBeGreaterThan(1); expect(POSES[e.id], e.id).toBeTruthy(); e.refs.forEach(r => expect(refById(r), r).toBeTruthy()); e.alts?.forEach(a => expect(ids, e.id).toContain(a)); if (e.video) expect(VIDEOS.some(v => v.id === e.video), e.id).toBe(true); expect(workoutMinutes(methodWorkout(e.id)!)).toBeGreaterThan(10); }
    for (const e of drills) { expect(e.hardFingers).toBeFalsy(); expect(e.why).toBeTruthy(); expect(['coaching', 'limited']).toContain(e.evidence); }
  });
  it('count their time with rounds and rests', () => { expect(itemSeconds(defaultItem('fourbyfour'))).toBe(28 * 60); expect(itemSeconds(defaultItem('intervals'))).toBe(42 * 60); expect(itemTarget(defaultItem('intervals'))).toBe('3 × 5 problems, one every 2 min'); });
  it('give a start signal for every problem on the clock', () => { const s = segsFor(defaultItem('onminute'), 5); expect(total({ segs: s, t0: 0 })).toBe(605); expect(cuesOf(s).filter(c => c.f === 1050).map(c => c.at)).toEqual([5, 65, 125, 185, 245, 305, 365, 425, 485, 545]); });
  it('log rounds as climbing time', () => {
    let a = startWorkout(methodWorkout('fourbyfour')!, { b: 1, i: 0 }); for (let i = 0; i < 4; i++) a = addRound(a, 200); expect(itemDone(a, 1, 0)).toBe(true); const l = toLog(a, { effort: 7 }); expect(climbMinutes(l)).toBe(13); expect(kindsOf(l).climb).toBe(true); expect(sessionHardFingers(l)).toBe(true);
  });
  it('chain timed rounds hands-free', () => { const a = { ...startWorkout(methodWorkout('ninety')!), b: 1, i: 0, phase: 'work' as const }; expect(ahead(a).filter(s => s.k === 'work')).toHaveLength(5); });
  it('can be added while training without moving logged sets', () => { const a = startWorkout(WORKOUTS.find(w => w.id === 'w-44')!), n = addItem(a, defaultItem('quietfeet')); expect(n.workout.blocks[0].items.at(-1)!.ex).toBe('quietfeet'); expect(n.workout.blocks[1]).toEqual(a.workout.blocks[1]); });
  it('turn into easy climbing with tender fingers and disappear with painful ones', () => {
    for (const id of ['fourbyfour', 'shortlinks', 'onminute', 'deadpoint']) { const t = adaptFingers(methodWorkout(id)!, 'tender').blocks.flatMap(b => b.items); expect(t.some(i => i.ex === id), id).toBe(false); t.forEach(i => expect(itemTarget(i)).not.toContain('undefined')); expect(adaptFingers(methodWorkout(id)!, 'painful').blocks.flatMap(b => b.items).some(i => wall.some(e => e.id === i.ex))).toBe(false); }
  });
  it('fit into the plan: one short drill in each normal key session', () => { for (let w = 2; w < 12; w++) for (const s of ['A', 'B'] as const) { const d = buildSession(s, w).blocks[0].items.filter(i => drills.some(e => e.id === i.ex)); expect(d, `${w}${s}`).toHaveLength(1); expect(d[0].minutes).toBe(5); } });
});
