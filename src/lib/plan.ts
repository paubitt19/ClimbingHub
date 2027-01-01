import type { Block, Item, PlanState, SessionLog, Workout } from '../types';
import { C, FLEX_FRONT, FLEX_SIDE, G, GENERAL, H, M, R, RAMP, post, warm } from '../data/workouts';
import { exById } from './store';
import { addDays, diffDays } from './date';

export const WEEKS = 12;
export type Slot = 'A' | 'B' | 'C' | 'F1' | 'F2';
export const SLOTS: Slot[] = ['A', 'B', 'C', 'F1', 'F2'];
export const CORE: Slot[] = ['A', 'B'];
export const isGym = (s: Slot) => s === 'A' || s === 'B' || s === 'C';
export const PHASES = [
  { from: 1, to: 4, name: 'Base', focus: 'Find your starting loads, build finger and pulling strength, and add easy endurance.' },
  { from: 5, to: 8, name: 'Strength and power', focus: 'Heavier hangs and pull-ups, hard bouldering and the Kilter Board. Endurance is kept up.' },
  { from: 9, to: 12, name: 'Power endurance', focus: 'Intervals and routes for lead climbing, while short heavy sets keep your strength.' },
];
/** The six-week block reuses weeks of the full plan: tests, two base weeks, two heavy weeks, retest. */
export const SIX = [1, 2, 3, 5, 6, 12];
const SIX_PHASES = [
  { from: 1, to: 3, name: 'Base', focus: 'Find your starting loads and build up finger and pulling strength.' },
  { from: 4, to: 5, name: 'Heavy weeks', focus: 'Heavier hangs and pull-ups, hard bouldering and the Kilter Board.' },
  { from: 6, to: 6, name: 'Retest', focus: 'Less training, then the same tests again.' },
];
export const planLength = (p: PlanState) => (p.kind === 'six' ? SIX.length : WEEKS);
/** Which week of the full plan supplies the content. */
export const contentWeek = (p: PlanState, w = p.week) => (p.kind === 'six' ? SIX[w - 1] ?? 12 : w);
export const phasesOf = (p: PlanState) => (p.kind === 'six' ? SIX_PHASES : PHASES);
export const planPhase = (p: PlanState, w = p.week) => phasesOf(p).find(x => w >= x.from && w <= x.to)!;
export const planName = (p: PlanState) => (p.kind === 'six' ? 'Six-week strength block' : '12-week plan');
export const phaseOf = (w: number) => PHASES.find(p => w >= p.from && w <= p.to)!;
export const weekKind = (w: number): 'test' | 'build' | 'easy' => (w === 1 || w === 12 ? 'test' : w === 4 || w === 8 ? 'easy' : 'build');
export const SLOT_NAME: Record<Slot, string> = { A: 'Fingers and bouldering', B: 'Endurance and upper body', C: 'Grippy and power', F1: 'Front splits and high steps', F2: 'Side splits and hip opening' };

const HANG: Record<number, [number, number, number]> = { 2: [4, 0.8, 150], 3: [5, 0.82, 150], 4: [3, 0.75, 150], 5: [4, 0.85, 180], 6: [5, 0.87, 180], 7: [5, 0.9, 180], 8: [3, 0.75, 150], 9: [3, 0.87, 180], 10: [3, 0.87, 180], 11: [3, 0.88, 180] };
const PULL: Record<number, [number, number, number]> = { 2: [4, 5, 0.78], 3: [4, 5, 0.8], 4: [2, 5, 0.72], 5: [5, 3, 0.86], 6: [5, 3, 0.88], 7: [4, 2, 0.91], 8: [2, 3, 0.75], 9: [3, 4, 0.84], 10: [3, 4, 0.85], 11: [3, 4, 0.86] };
const BENCH: Record<number, [number, number, number, number]> = { 2: [3, 6, 8, 0.74], 3: [3, 6, 8, 0.76], 4: [2, 6, 6, 0.66], 5: [4, 5, 5, 0.81], 6: [4, 5, 5, 0.83], 7: [4, 4, 4, 0.85], 8: [2, 5, 5, 0.7], 9: [3, 6, 8, 0.76], 10: [3, 6, 8, 0.77], 11: [3, 6, 8, 0.78] };

/** One technique drill in each warm-up. It replaces part of the easy climbing, so sessions get no longer. */
const DRILL_A: Record<number, string> = { 2: 'quietfeet', 3: 'downclimb', 4: 'rooting', 5: 'flagging', 6: 'deadpoint', 7: 'rooting', 8: 'slowclimb', 9: 'flagging', 10: 'deadpoint', 11: 'quietfeet' };
const DRILL_B: Record<number, string> = { 2: 'straightarms', 3: 'hoverhands', 4: 'slowclimb', 5: 'straightarms', 6: 'hoverhands', 7: 'downclimb', 8: 'quietfeet', 9: 'straightarms', 10: 'downclimb', 11: 'rooting' };
const drillWarm = (id: string, ramp: boolean): Block => ({ title: 'Warm-up', items: [...GENERAL, C('easyclimb', 5), M(id, { minutes: 5 }), ...(ramp ? [RAMP] : [])] });

function dayA(w: number): Block[] {
  const k = weekKind(w), p = phaseOf(w).from;
  if (k === 'test') return [
    warm(10),
    { title: 'Finger test', items: [H('maxhang', 4, 10, 180, { test: 'hang', rir: 0, note: 'Add weight each set until 10 seconds is your clean limit. Stop when the grip opens. You need two or three real tries.' })] },
    { title: 'Pulling test', items: [R('wpullup', 4, 3, 5, 180, { test: 'pullup', rir: 1, note: 'Add weight each set until 3–5 clean reps are hard. Keep one rep in reserve.' })] },
    { title: 'Climb', items: [C('volume', 30, 'Easy to moderate volume. The tests were the hard part.')] }, post ];
  const [hs, hp, hr] = HANG[w], [ps, pr, pp] = PULL[w], [bs, bl, bh, bp] = BENCH[w], easy = k === 'easy';
  return [
    drillWarm(DRILL_A[w], true),
    { title: 'Fingers', items: [H('maxhang', hs, 10, hr, { pct: hp, rir: easy ? 3 : 1 })] },
    { title: 'Climb', items: [easy ? C('volume', 30, 'Easy week: stay well below your limit and climb with good technique.') : p === 5 ? C('kilterlimit', 30) : w % 2 ? C('kilterlimit', 32) : C('limit', 32)] },
    { title: 'Strength', items: [R('wpullup', ps, pr, pr, easy ? 120 : 150, { pct: pp, rir: easy ? 4 : 2 }), R('bench', bs, bl, bh, 120, { pct: bp, rir: easy ? 4 : 2 })] },
    { title: 'Core', items: [w % 2 ? H('lever', easy ? 2 : 3, 12, 60) : R('legraise', easy ? 2 : 3, 6, 10, 60, { rir: 2 })] },
    post ];
}
function dayB(w: number): Block[] {
  const k = weekKind(w), p = phaseOf(w).from, easy = k === 'easy', n = easy ? 2 : 3, rir = easy ? 4 : 2;
  if (k === 'test') return [
    warm(10),
    { title: 'Pinch test', items: [H('pinchlift', 4, 10, 120, { test: 'pinch', rir: 0, note: 'Add weight each set until 10 seconds is your clean limit. Always use the same block width. Log your weaker hand.' })] },
    { title: 'Bench test', items: [R('bench', 4, 4, 6, 180, { test: 'bench', rir: 1, note: 'Add weight each set until 4–6 clean reps are hard. Keep one rep in reserve and use safeties or a spotter.' })] },
    { title: 'Endurance test', items: [{ ex: 'repeater', mode: 'repeater', sets: 1, reps: [40, 40], work: 7, off: 3, rest: 0, pct: 0.6, rir: 0, test: 'endurance', note: 'Hang 7 seconds, rest 3 seconds, until you cannot finish a hang. Tap “End set” when you drop. Use the same load at every retest.' }] },
    { title: 'Climb', items: [C('routes', 30, 'Easy routes or traverses to finish.')] }, post ];
  const climb: Item = easy ? C('easytraverse', 25)
    : p === 1 ? (w % 2 ? M('ninety', { sets: 8, note: 'Use a traverse or a steep wall with big holds. Stay just below the pump.' }) : C('routes', 35, 'Four to five routes, one to two grades below your best.'))
    : p === 5 ? C('routes', 32, 'Four routes near a grade below your best, or traverse intervals without a partner.')
    : w === 9 ? M('intervals', { rest: 300 }) : w === 10 ? M('updownup', { rest: 420, note: 'No partner today? Swap it for traverse intervals.' }) : M('fourbyfour');
  return [
    drillWarm(DRILL_B[w], false),
    { title: 'Pinch', items: [H('pinchlift', p === 9 ? 3 : easy ? 2 : 4, 10, 90, { pct: easy ? 0.7 : p === 1 ? 0.8 : 0.86, rir: easy ? 3 : 1 })] },
    { title: 'Climb', items: [climb] },
    { title: 'Upper body', items: [R('row', n, 8, 12, 75, { rir }), R('press', n, 8, 12, 90, { rir }), R('lateral', n, 12, 15, 60, { rir: easy ? 4 : 1 }), ...(easy ? [] : [R('curl', 2, 10, 12, 60, { rir: 1 }), R('facepull', 2, 12, 15, 45, { rir: 2 })])] },
    { title: 'Core', items: [H('hollow', 2, 30, 30)] }, post ];
}
function dayC(w: number): Block[] {
  const k = weekKind(w), p = phaseOf(w).from, light = k !== 'build';
  if (light) return [
    warm(10, false),
    { title: 'Climb', items: [M('threeways'), C('freeclimb', 25, 'Easy and fun. Leave feeling fresh.')] },
    { title: 'Balance', items: [R('dip', 2, 6, 8, 90, { rir: 4 }), R('facepull', 2, 12, 15, 45, { rir: 3 }), R('extrot', 2, 12, 15, 30, { rir: 3 })] }, post ];
  const target = p === 1 ? 'Choose a repeater workout of 15–20 minutes. You should finish almost every hang.' : p === 5 ? 'Choose a strength workout with hard hangs and long rests, 15–20 minutes.' : 'Choose a repeater or endurance workout of 15–20 minutes that leaves you pumped.';
  return [
    warm(8),
    { title: 'Fingers in Grippy', items: [G(18, target)] },
    { title: 'Power', items: [R('powerpull', p === 5 ? 4 : 3, 3, 3, 120, { rir: 3, note: 'Fast reps only.' })] },
    { title: 'Climb', items: [p === 1 ? M('routeread', { minutes: 25, note: 'New climbs only, below your limit. Plan each one from the ground first.' }) : p === 5 ? C('volume', 25, 'Choose pinch-heavy and dynamic problems.') : C('project', 35)] },
    { title: 'Balance', items: [R('dip', 3, 6, 10, 90, { rir: 2 }), ...(p === 9 ? [] : [R('ringrow', 2, 8, 12, 60, { rir: 2 })]), R('extrot', 2, 12, 15, 30, { rir: 2 }), H('copenhagen', 2, 20, 20)] }, post ];
}
export function buildSession(slot: Slot, w: number): Workout {
  const blocks = slot === 'A' ? dayA(w) : slot === 'B' ? dayB(w) : slot === 'C' ? dayC(w) : slot === 'F1' ? FLEX_FRONT : FLEX_SIDE;
  const k = weekKind(w);
  const summary = slot === 'F1' || slot === 'F2' ? 'A stretching day at home. No equipment needed.' : k === 'test' && slot !== 'C' ? (w === 1 ? 'Find your starting loads. The plan calculates your weights from this.' : 'Repeat the tests and see what changed.')
    : k === 'easy' ? 'An easy week. Less volume and lighter loads so you can absorb the training.' : slot === 'A' ? 'Finger strength while fresh, hard bouldering, then heavy pulling and pressing.' : slot === 'B' ? 'Pinches, endurance climbing and upper-body work for size.' : 'A bonus day: Grippy, explosive pulling and shoulder balance.';
  return { id: `plan-${slot}-${w}`, name: k === 'test' && (slot === 'A' || slot === 'B') ? (slot === 'A' ? 'Test day: fingers and pulling' : 'Test day: pinch, bench and endurance') : SLOT_NAME[slot], tape: slot === 'A' ? 'fingers' : slot === 'B' ? 'endurance' : slot === 'C' ? 'power' : 'flex', place: isGym(slot) ? 'gym' : 'home', summary, blocks: structuredClone(blocks), evidence: isGym(slot) ? 'moderate' : 'strong' };
}

export const newPlan = (today: string, cycle = 1, kind: PlanState['kind'] = 'full'): PlanState => ({ kind, start: today, cycle, week: 1, weekStart: today, done: {}, skipped: {}, ease: 1 });
export const key = (w: number, s: Slot) => `${w}-${s}`;
export const isDone = (p: PlanState, s: Slot, w = p.week) => !!p.done[key(w, s)];
export const isClosed = (p: PlanState, s: Slot, w = p.week) => isDone(p, s, w) || !!p.skipped[key(w, s)];
export const coreClosed = (p: PlanState) => CORE.every(s => isClosed(p, s));
const clearWeeks = (p: PlanState, from: number) => { const f = (o: Record<string, any>) => Object.fromEntries(Object.entries(o).filter(([k]) => Number(k.split('-')[0]) < from)); return { done: f(p.done), skipped: f(p.skipped) }; };

export function nextWeek(p: PlanState, today: string): PlanState {
  if (p.week >= planLength(p)) return { ...p, finished: true };
  return { ...p, week: p.week + 1, weekStart: today, ease: 1 };
}
/** Moves the plan along with the calendar. Weeks wait for you: both core sessions first, then seven days. */
export function roll(p: PlanState, sessions: SessionLog[], today: string): { plan: PlanState; note?: string } {
  if (p.finished) return { plan: p };
  const inWeek = diffDays(p.weekStart, today);
  const gym = sessions.filter(s => s.date >= p.start && s.date <= today && ((s.slot && isGym(s.slot as Slot)) || s.climbing)).map(s => s.date).sort();
  const last = gym.at(-1), gap = last ? diffDays(last, today) : diffDays(p.weekStart, today);
  if (last && gap >= 10 && inWeek >= 7) {
    let week = p.week;
    if (gap >= 35) week = planPhase(p).from;
    else if (gap >= 21) week = Math.max(1, p.week - 1);
    else if (coreClosed(p)) week = Math.min(planLength(p), p.week + 1);
    if (week === 1 && p.week > 1) week = 2;
    const wiped = week <= p.week ? clearWeeks(p, week) : { done: p.done, skipped: p.skipped };
    if (p.week === planLength(p) && coreClosed(p)) return { plan: { ...p, finished: true } };
    return { plan: { ...p, ...wiped, week, weekStart: today, ease: gap >= 21 ? 0.85 : 0.92 }, note: gap >= 21 ? `You had ${gap} days without a gym session. The plan steps back to week ${week} and starts lighter.` : `Welcome back after ${gap} days. This week's loads are a little lighter.` };
  }
  if (inWeek >= 7 && coreClosed(p)) return { plan: nextWeek(p, today) };
  if (inWeek >= 14 && CORE.some(s => isClosed(p, s))) return { plan: nextWeek(p, today), note: `Week ${p.week} took two weeks, so the plan moves on.` };
  return { plan: p };
}
export const sessionHardFingers = (s: SessionLog) => (!!s.climbing && (s.effort ?? 0) >= 7) || s.entries.some(e => exById(e.ex)?.hardFingers && (e.minutes || e.sets.some(x => !x.skipped)));
export interface Pick { slot: Slot | null; reason: string; rest?: boolean }
/** What to do next at the gym or at home. */
export function nextUp(p: PlanState, sessions: SessionLog[], today: string, place: 'gym' | 'home'): Pick {
  const todays = sessions.filter(s => s.date === today);
  if (place === 'home') {
    const f = (['F1', 'F2'] as Slot[]).find(s => !isClosed(p, s));
    if (todays.some(s => s.tape === 'flex')) return { slot: null, reason: 'You already stretched today.', rest: true };
    return f ? { slot: f, reason: 'You can stretch on any day, also the day after hard climbing.' } : { slot: null, reason: 'Both stretching days are done this week. More is optional.' };
  }
  if (todays.some(s => s.slot && isGym(s.slot as Slot))) return { slot: null, reason: 'Your gym session is done for today.', rest: true };
  const slot = (['A', 'B', 'C'] as Slot[]).find(s => !isClosed(p, s)) ?? null;
  if (!slot) return { slot: null, reason: `All gym sessions of week ${p.week} are done. The next week starts on ${addDays(p.weekStart, 7)}.` };
  const hard = sessions.filter(sessionHardFingers).map(s => s.date).sort().at(-1);
  if (hard && hard <= today && diffDays(hard, today) < 2) return { slot, rest: true, reason: 'Your fingers worked hard yesterday or today. Give them a full day of rest before the next hard session.' };
  return { slot, reason: slot === 'C' ? 'Both key sessions are done, so this one is a bonus.' : CORE.some(s => isClosed(p, s)) ? 'The second key session. After this the week counts as complete.' : 'The most important session of the week comes first.' };
}
