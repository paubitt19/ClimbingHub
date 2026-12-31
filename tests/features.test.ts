import { describe, expect, it } from 'vitest';
import { VIDEOS, youtubeId } from '../src/data/videos';
import { cuesOf, wavOf } from '../src/lib/audio';
import { group, merge, parseGrippy, readDate, seconds } from '../src/lib/grippy';
import { addSet, ahead, checklist, segsFor, startWorkout, tickOff } from '../src/lib/player';
import { SIX, buildSession, contentWeek, newPlan, nextUp, nextWeek, roll, sessionHardFingers, weekKind } from '../src/lib/plan';
import { climbMinutes, goalCounts, kindsOf, load } from '../src/lib/stats';
import { exportJson, parseBackup } from '../src/lib/store';
import type { SessionLog, Workout } from '../src/types';

const S = (date: string, o: Partial<SessionLog> = {}): SessionLog => ({ id: date + JSON.stringify(o).length, date, start: 0, minutes: 90, title: 'x', tape: 'power', entries: [], ...o });
const day = '2027-01-10';

describe('climbing sessions', () => {
  const hard = S('2027-01-09', { effort: 8, climbing: { kinds: ['boulder'] } }), easy = S('2027-01-09', { effort: 4, climbing: { kinds: ['lead'] } });
  it('count as climbing, with load and minutes', () => { expect(kindsOf(hard)).toEqual({ climb: true, strength: false, stretch: false }); expect(load(hard)).toBe(720); expect(climbMinutes(hard)).toBe(90); });
  it('protect the fingers after a hard session only', () => {
    expect(sessionHardFingers(hard)).toBe(true); expect(sessionHardFingers(easy)).toBe(false);
    const p = newPlan('2027-01-08'); expect(nextUp(p, [hard], day, 'gym').rest).toBe(true); expect(nextUp(p, [easy], day, 'gym').rest).toBeFalsy();
  });
  it('keep the plan from treating the time as a break', () => {
    const p = { ...newPlan('2027-01-01'), week: 3, weekStart: '2027-01-01' }, gym = S('2027-01-02', { slot: 'A' });
    expect(roll(p, [gym], '2027-01-13').note).toBeTruthy(); expect(roll(p, [gym, S('2027-01-10', { climbing: { kinds: ['lead'] } })], '2027-01-13').note).toBeUndefined();
  });
  it('counts weekly goals once per climbing day', () => {
    const c = goalCounts([hard, easy, S('2027-01-08', { tape: 'flex' }), S('2027-01-08', { tape: 'body' })], [{ id: 'c', date: '2027-01-09', t: 0, kind: 'boulder', grade: '6A', result: 'send', tries: 1 }, { id: 'd', date: '2027-01-07', t: 0, kind: 'boulder', grade: '6A', result: 'send', tries: 1 }], '2027-01-04', day);
    expect(c).toEqual({ climb: 2, strength: 1, stretch: 1 });
  });
});
describe('six-week block', () => {
  it('starts and ends with tests and finishes after week six', () => {
    let p = newPlan('2027-01-01', 1, 'six'); expect(weekKind(contentWeek(p))).toBe('test');
    for (let i = 0; i < 5; i++) p = nextWeek(p, day); expect(p.week).toBe(6); expect(weekKind(contentWeek(p))).toBe('test'); expect(nextWeek(p, day).finished).toBe(true);
    SIX.forEach(w => expect(buildSession('A', w).blocks.length).toBeGreaterThan(2));
  });
  it('treats plans saved before this version as the 12-week plan', () => { const { kind, ...old } = newPlan('2027-01-01'); expect(contentWeek({ ...old, week: 8 })).toBe(8); });
});
describe('locked-phone sound', () => {
  const w: Workout = { id: 'w', name: 'w', tape: 'fingers', place: 'any', summary: '', blocks: [{ title: 'a', items: [{ ex: 'maxhang', mode: 'time', sets: 3, work: 10, rest: 60 }, { ex: 'hollow', mode: 'time', sets: 1, work: 20, rest: 30 }] }] };
  it('covers every remaining set and the rest before the next exercise', () => {
    let a = { ...startWorkout(w), phase: 'work' as const }; expect(ahead(a).map(s => `${s.k}${s.dur}`)).toEqual(['rest60', 'work10', 'rest60', 'work10', 'rest60']);
    const r = { ...addSet(a, { sec: 10 }), phase: 'rest' as const }; expect(ahead(r).map(s => s.k)).toEqual(['work', 'rest', 'work', 'rest']);
    expect(ahead({ ...a, b: 0, i: 1 })).toHaveLength(1);
  });
  it('places a start signal exactly where each hang begins', () => {
    const a = { ...startWorkout(w), phase: 'work' as const }, c = cuesOf([...segsFor(w.blocks[0].items[0], 5), ...ahead(a)]); expect(c.filter(x => x.f === 1050).map(x => x.at)).toEqual([5, 75, 145, 215]);
  });
  it('renders a valid sound file with silence between beeps', () => {
    const b = wavOf([{ at: 1, f: 660, d: 0.1, v: 0.5 }], 2), v = new DataView(b.buffer); expect(String.fromCharCode(...b.slice(0, 4))).toBe('RIFF'); expect(v.getUint32(40, true)).toBe(16000); expect(b.length).toBe(16044);
    expect([...b.slice(44, 44 + 7900)].every(x => x === 128)).toBe(true); expect(Math.max(...b.slice(44 + 8000, 44 + 8800))).toBeGreaterThan(200);
  });
});
describe('warm-up checklist', () => it('ticks off the easy moves and leaves the finger ramp', () => {
  const a = startWorkout(buildSession('A', 2)), l = checklist(a); expect(l.length).toBe(4); const n = tickOff(a, l); expect(Object.keys(n.entries)).toHaveLength(4); expect(n.entries['0-3'].sets).toHaveLength(2); expect(checklist({ ...a, guided: true })).toEqual([]);
}));
describe('Grippy text', () => {
  it('reads durations', () => { expect(seconds('26:00')).toBe(1560); expect(seconds('1:02:03')).toBe(3723); expect(seconds('4m 30s')).toBe(270); expect(seconds('45 s')).toBe(45); });
  it('reads labels beside, above and below numbers', () => {
    expect(parseGrippy('9:41\nBeasty 6a\nIntermediate\n28 Dec 2026\nOverview\n8 Sets 26:00\nHang time 5:36\nMax load 72.5 kg', day)).toEqual({ name: 'Beasty 6a', date: '2026-12-28', minutes: 26, sets: 8, hangSec: 336, kg: 72.5 });
    expect(parseGrippy('Hang In There\nSets Hangs Duration\n6 36 18:20\nCompleted 34/36', day)).toMatchObject({ name: 'Hang In There', sets: 6, hangs: 36, minutes: 18, done: 94 });
    expect(parseGrippy('Short Rest\n10\nSets\n7:00\nHang time', day)).toMatchObject({ sets: 10, hangSec: 420 });
    expect(parseGrippy('Max Hang\n15 kilograms', day)).toMatchObject({ kg: 15 });
  });
  it('makes nothing up when nothing is there', () => { expect(parseGrippy('')).toEqual({}); expect(parseGrippy('9:41\n~~ ##')).toEqual({}); });
  it('reads dates and never one in the future', () => {
    expect(readDate('Tue 5 Jan', day)).toBe('2027-01-05'); expect(readDate('Dec 30th', day)).toBe('2026-12-30'); expect(readDate('03/01/2027', day)).toBe('2027-01-03'); expect(readDate('Yesterday', day)).toBe('2027-01-09'); expect(readDate('12.02.2027', day)).toBeUndefined();
  });
  it('sorts screenshots by day and workout', () => { const r = [{ name: 'A', date: '2027-01-01', sets: 3 }, { date: '2027-01-01', kg: 5 }, { name: 'B', date: '2027-01-02' }]; expect(group(r)).toEqual([[0, 1], [2]]); expect(merge(r.slice(0, 2))).toEqual({ name: 'A', date: '2027-01-01', sets: 3, kg: 5 }); });
});
describe('videos', () => {
  it('have unique, valid ids', () => { expect(new Set(VIDEOS.map(v => v.id)).size).toBe(VIDEOS.length); VIDEOS.forEach(v => expect(v.id).toMatch(/^[\w-]{11}$/)); });
  it('are found in common links', () => { for (const u of ['https://youtu.be/pq3X3Gl4nzE?si=x', 'https://www.youtube.com/watch?app=desktop&v=pq3X3Gl4nzE&t=3s', 'https://youtube.com/shorts/pq3X3Gl4nzE']) expect(youtubeId(u)).toBe('pq3X3Gl4nzE'); expect(youtubeId('https://example.com')).toBeUndefined(); });
  it('are checked in backups', () => {
    const j = JSON.parse(exportJson()); delete j.data.videos; expect(parseBackup(JSON.stringify(j)).videos).toEqual([]);
    j.data.videos = [{ id: 'x"><script>', title: 'a' }]; expect(() => parseBackup(JSON.stringify(j))).toThrow();
  });
});
