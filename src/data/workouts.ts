import type { Block, Item, Workout } from '../types';
import { exById } from '../lib/store';

type O = Partial<Item>;
export const R = (ex: string, sets: number, lo: number, hi: number, rest: number, o: O = {}): Item => ({ ex, mode: 'reps', sets, reps: [lo, hi], rest, ...o });
export const H = (ex: string, sets: number, work: number, rest: number, o: O = {}): Item => ({ ex, mode: 'time', sets, work, rest, ...o });
export const C = (ex: string, minutes: number, note?: string): Item => ({ ex, mode: 'climb', sets: 1, minutes, rest: 0, note });
export const G = (minutes: number, note: string): Item => ({ ex: 'grippy', mode: 'grippy', sets: 1, minutes, rest: 0, note });

export const GENERAL: Item[] = [H('pulse', 1, 120, 0), R('legswing', 1, 10, 10, 0), R('squatopen', 1, 6, 6, 0), R('scappull', 2, 6, 8, 30)];
export const RAMP: Item = H('fingerramp', 3, 10, 40, { note: 'Three grips or edges, each a little harder. Stop if anything feels sharp.' });
export const warm = (climbMin = 10, ramp = true): Block => ({ title: 'Warm-up', items: [...GENERAL, ...(climbMin ? [C('easyclimb', climbMin)] : []), ...(ramp ? [RAMP] : [])] });
export const post: Block = { title: 'Stretch', items: [
  H('hipflexor', 2, 45, 10), H('frog', 2, 60, 15, { note: 'Contract–relax: press down for 5–10 seconds, relax, sink deeper.' }), H('halfsplit', 2, 45, 10), H('pancake', 2, 60, 15), H('pigeon', 1, 60, 10) ] };

export const FLEX_FRONT: Block[] = [
  { title: 'Loosen up', items: [R('legswing', 1, 12, 12, 0), R('squatopen', 1, 6, 6, 0)] },
  { title: 'Open the hips', items: [H('hipflexor', 2, 60, 10), H('lizard', 2, 45, 10), H('halfsplit', 2, 60, 10)] },
  { title: 'Front split', items: [H('frontsplit', 3, 45, 20, { note: 'Press both feet into the floor for 5–10 seconds, relax, then slide a little further.' })] },
  { title: 'Use the range', items: [R('liftoff', 2, 6, 6, 30), H('highstep', 2, 30, 10)] },
];
export const FLEX_SIDE: Block[] = [
  { title: 'Loosen up', items: [R('squatopen', 1, 6, 6, 0), R('cossack', 2, 6, 6, 30, { note: 'Slow and controlled, without weight.' })] },
  { title: 'Inner thighs', items: [H('butterfly', 2, 60, 10), H('frog', 3, 60, 15, { note: 'Contract–relax in each set.' }), H('pancake', 2, 60, 15)] },
  { title: 'Side split', items: [H('sidesplit', 3, 60, 30, { note: 'Press your feet into the floor for 5–10 seconds, relax, then slide wider.' }), H('horse', 2, 30, 30)] },
  { title: 'Finish', items: [R('goodmorning', 2, 8, 8, 30), H('couch', 1, 60, 10)] },
];

export const WORKOUTS: Workout[] = [
  { id: 'w-warm', name: 'Climbing warm-up', tape: 'easy', place: 'gym', summary: 'Raises your temperature, opens your hips and loads your fingers in steps.', evidence: 'coaching', refs: ['schweizer', 'chaabene'], blocks: [warm(12)] },
  { id: 'w-max', name: 'Max hangs', tape: 'fingers', place: 'any', summary: 'Heavy 10-second hangs with long rests for finger strength.', evidence: 'moderate', refs: ['mundry', 'devise', 'saeterbakken'],
    blocks: [{ title: 'Warm-up', items: [H('pulse', 1, 120, 0), R('scappull', 2, 6, 8, 30), RAMP] }, { title: 'Hangs', items: [H('maxhang', 5, 10, 180, { pct: 0.85, rir: 1 })] }, { title: 'Balance', items: [R('fingerext', 2, 15, 20, 30)] }] },
  { id: 'w-rep', name: 'Repeaters', tape: 'fingers', place: 'any', summary: 'Intermittent 7:3 hangs for finger stamina and forearm endurance.', evidence: 'moderate', refs: ['devise', 'hermans'],
    blocks: [{ title: 'Warm-up', items: [H('pulse', 1, 120, 0), R('scappull', 2, 6, 8, 30), RAMP] }, { title: 'Hangs', items: [{ ex: 'repeater', mode: 'repeater', sets: 4, reps: [6, 6], work: 7, off: 3, rest: 150, pct: 0.65, rir: 1 }] }, { title: 'Balance', items: [R('fingerext', 2, 15, 20, 30)] }] },
  { id: 'w-grippy', name: 'Grippy session', tape: 'fingers', place: 'any', summary: 'Warm up here, do your hangs in Grippy, then log the result in a few taps.', evidence: 'moderate', refs: ['hermans'],
    blocks: [{ title: 'Warm-up', items: [H('pulse', 1, 120, 0), R('scappull', 2, 6, 8, 30), RAMP] }, { title: 'Grippy', items: [G(20, 'Choose a strength or repeater workout that takes 15–20 minutes and leaves you able to finish most hangs.')] }] },
  { id: 'w-light', name: 'Light finger loading', tape: 'easy', place: 'any', summary: 'Ten easy minutes with your feet on the floor. An optional extra on rest days.', evidence: 'limited', refs: ['gilmore'],
    blocks: [{ title: 'Easy hangs', items: [H('fingerglide', 1, 40, 0), H('lighthang', 10, 10, 50, { note: 'Change grip every few sets. This should stay easy.' })] }] },
  { id: 'w-pinch', name: 'Pinch strength', tape: 'fingers', place: 'gym', summary: 'Measured pinch lifts, plate pinches and wrist work for wide holds.', evidence: 'coaching', refs: ['pinchgrip'],
    blocks: [{ title: 'Warm-up', items: [H('pulse', 1, 120, 0), H('fingerglide', 1, 40, 0), H('pinchlift', 2, 8, 45, { pct: 0.5, rir: 3, note: 'Two light warm-up sets.' })] }, { title: 'Pinch', items: [H('pinchlift', 5, 10, 90, { pct: 0.82, rir: 1 }), H('platepinch', 3, 25, 75, { rir: 2 })] }, { title: 'Wrists', items: [R('wristcurl', 2, 12, 15, 45, { rir: 2 }), R('fingerext', 2, 15, 20, 30)] }] },
  { id: 'w-pull', name: 'Weighted pulling', tape: 'power', place: 'gym', summary: 'Heavy pull-ups, lock-offs and rows for stronger pulling moves.', evidence: 'strong', refs: ['currier', 'saeterbakken'],
    blocks: [{ title: 'Warm-up', items: [H('pulse', 1, 120, 0), R('pullapart', 2, 15, 15, 20), R('scappull', 2, 6, 8, 30), R('pullup', 2, 5, 5, 60, { rir: 4, note: 'Easy sets with body weight.' })] }, { title: 'Strength', items: [R('wpullup', 5, 4, 5, 180, { pct: 0.82, rir: 2 }), H('lockoff', 3, 8, 90, { rir: 1 })] }, { title: 'Volume', items: [R('row', 3, 8, 12, 75, { rir: 2 }), R('facepull', 2, 12, 15, 45, { rir: 2 })] }] },
  { id: 'w-power', name: 'Explosive pulling and Kilter', tape: 'power', place: 'gym', summary: 'Fast pulling while fresh, then powerful board problems.', evidence: 'limited', refs: ['campus', 'saeterbakken'],
    blocks: [warm(10), { title: 'Speed', items: [R('powerpull', 5, 3, 3, 150, { rir: 3, note: 'Stop a set when you slow down.' })] }, { title: 'Board', items: [C('kilterlimit', 40)] }, { title: 'Core', items: [R('ballslam', 3, 6, 8, 60, { rir: 3 }), R('legraise', 3, 6, 10, 60, { rir: 2 })] }] },
  { id: 'w-kilter', name: 'Kilter Board limit session', tape: 'power', place: 'gym', summary: 'Few, hard tries with full rests at a steep angle.', evidence: 'coaching', blocks: [warm(12), { title: 'Board', items: [C('kilterlimit', 50)] }, { title: 'Core', items: [H('lever', 3, 12, 75), H('hollow', 2, 30, 45)] }] },
  { id: 'w-pe', name: 'Power endurance: boulder intervals', tape: 'endurance', place: 'gym', summary: 'Repeated hard climbing with short rests, for long boulders and pumpy cruxes.', evidence: 'coaching', refs: ['devise'], blocks: [warm(12, false), { title: 'Intervals', items: [C('intervals', 45, 'Three rounds of five problems. A new problem every 2 minutes, 6 minutes between rounds.')] }] },
  { id: 'w-44', name: 'Boulder 4×4', tape: 'endurance', place: 'gym', summary: 'Four problems back to back for four rounds.', evidence: 'coaching', blocks: [warm(12, false), { title: '4×4', items: [C('fourbyfour', 35)] }] },
  { id: 'w-trav', name: 'Traverse intervals', tape: 'endurance', place: 'gym', summary: 'Laps on traverses at different angles for forearm endurance. No partner needed.', evidence: 'coaching', blocks: [warm(8, false), { title: 'Intervals', items: [C('traverseint', 35, 'Two or three rounds of 4 laps. Rest as long as you climbed, and 5 minutes between rounds.')] }, { title: 'Easy laps', items: [C('easytraverse', 10)] }] },
  { id: 'w-arc', name: 'Easy endurance traverse', tape: 'endurance', place: 'gym', summary: 'Continuous easy climbing for a base of endurance and relaxed movement.', evidence: 'coaching', blocks: [{ title: 'Warm-up', items: GENERAL }, { title: 'Continuous climbing', items: [C('easytraverse', 20), C('easytraverse', 15, 'Rest for 5–10 minutes first, then climb a second round.')] }] },
  { id: 'w-lead', name: 'Lead endurance', tape: 'endurance', place: 'gym', summary: 'Route volume with enough pump to practise climbing on when tired.', evidence: 'coaching', blocks: [warm(10, false), { title: 'Routes', items: [C('routes', 75, '6–8 routes, one to two grades below your best. The last two should pump you.')] }] },
  { id: 'w-upper', name: 'Upper body: size and definition', tape: 'body', place: 'gym', summary: 'Chest, back, shoulders and arms with moderate loads, close to failure.', evidence: 'strong', refs: ['schoenfeld', 'refalo', 'singer', 'currier'],
    blocks: [{ title: 'Warm-up', items: [H('pulse', 1, 120, 0), R('pullapart', 2, 15, 15, 20), R('pushup', 1, 10, 10, 45, { rir: 4 })] }, { title: 'Main lifts', items: [R('bench', 4, 6, 10, 120, { pct: 0.74, rir: 2 }), R('row', 4, 8, 12, 90, { rir: 2 }), R('press', 3, 8, 12, 90, { rir: 2 })] }, { title: 'Arms and shoulders', items: [R('lateral', 3, 12, 15, 60, { rir: 1 }), R('curl', 3, 10, 12, 60, { rir: 1 }), R('triceps', 3, 10, 15, 60, { rir: 1 })] }] },
  { id: 'w-anta', name: 'Antagonists and shoulders', tape: 'body', place: 'gym', summary: 'Pushing, rear shoulders and wrists to balance all the pulling.', evidence: 'coaching', refs: ['saeterbakken'],
    blocks: [{ title: 'Warm-up', items: [R('pullapart', 2, 15, 15, 20)] }, { title: 'Push', items: [R('dip', 3, 6, 10, 90, { rir: 2 }), R('pushup', 3, 10, 15, 60, { rir: 2 })] }, { title: 'Shoulders and wrists', items: [R('facepull', 3, 12, 15, 45, { rir: 2 }), R('extrot', 2, 12, 15, 30, { rir: 2 }), R('wristcurl', 2, 12, 15, 45, { rir: 2 }), R('fingerext', 2, 15, 20, 30)] }] },
  { id: 'w-core', name: 'Core for steep walls', tape: 'body', place: 'any', summary: 'Body tension to keep your feet on, in about 20 minutes.', evidence: 'coaching',
    blocks: [{ title: 'Core', items: [H('lever', 3, 12, 75), R('legraise', 3, 6, 10, 60, { rir: 2 }), R('bodysaw', 3, 8, 12, 60, { rir: 2 }), H('sideplank', 2, 30, 30), H('hollow', 2, 30, 30)] }] },
  { id: 'w-home', name: 'Home strength, no equipment', tape: 'body', place: 'home', summary: 'Push-ups, core and leg strength for days without a gym.', evidence: 'coaching', refs: ['currier'],
    blocks: [{ title: 'Circuit', items: [H('pulse', 1, 90, 0), R('pushup', 4, 8, 20, 75, { rir: 2 }), R('cossack', 3, 6, 8, 45, { rir: 3 }), H('copenhagen', 2, 20, 30), H('hollow', 3, 30, 30), H('sideplank', 2, 30, 30)] }] },
  { id: 'w-post', name: 'Stretch after climbing', tape: 'flex', place: 'any', summary: 'Fifteen minutes for hips, hamstrings and splits while you are warm.', evidence: 'strong', refs: ['ingram', 'delphi', 'konrad'], blocks: [post] },
  { id: 'w-front', name: 'Front splits and high steps', tape: 'flex', place: 'home', summary: 'Hip flexors, hamstrings and active hip strength. No equipment, just a chair or books.', evidence: 'strong', refs: ['ingram', 'delphi', 'konrad', 'draga'], blocks: FLEX_FRONT },
  { id: 'w-side', name: 'Side splits and hip opening', tape: 'flex', place: 'home', summary: 'Inner thighs and wide-leg strength. No equipment, just a chair or books.', evidence: 'strong', refs: ['ingram', 'delphi', 'konrad', 'alizadeh'], blocks: FLEX_SIDE },
  { id: 'w-short', name: 'Ten-minute hips', tape: 'flex', place: 'home', summary: 'The short version for busy days.', evidence: 'strong', refs: ['ingram'], blocks: [{ title: 'Stretch', items: [R('squatopen', 1, 6, 6, 0), H('hipflexor', 1, 60, 10), H('frog', 2, 60, 15), H('halfsplit', 1, 60, 10), H('sidesplit', 1, 60, 10)] }] },
  { id: 'w-upperflex', name: 'Upper body mobility', tape: 'flex', place: 'home', summary: 'Lats, chest and forearms after a lot of pulling.', evidence: 'moderate', refs: ['ingram'], blocks: [{ title: 'Stretch', items: [H('armcircles', 1, 40, 0), H('lat', 3, 45, 15), H('chest', 2, 45, 10), H('forearm', 2, 30, 10), H('fingerglide', 1, 40, 0)] }] },
];
export const itemSides = (i: Item) => i.sides ?? exById(i.ex)?.sides ?? false;
export function itemSeconds(i: Item): number {
  const two = itemSides(i);
  if (i.mode === 'climb' || i.mode === 'grippy') return (i.minutes ?? 10) * 60;
  const work = i.mode === 'reps' ? ((i.reps![0] + i.reps![1]) / 2) * 3 * (two ? 2 : 1) + 5 : i.mode === 'repeater' ? i.reps![1] * (i.work! + i.off!) + 5 : (i.work! + 5) * (two ? 2 : 1);
  return i.sets * work + (i.sets - 1) * i.rest + 20;
}
export const workoutMinutes = (w: Pick<Workout, 'blocks'>) => Math.round(w.blocks.flatMap(b => b.items).reduce((s, i) => s + itemSeconds(i), 0) / 60);
export const hasHardFingers = (w: Pick<Workout, 'blocks'>) => w.blocks.some(b => b.items.some(i => exById(i.ex)?.hardFingers));
export function itemTarget(i: Item): string {
  const s = i.sets, side = itemSides(i) ? ' per side' : '';
  if (i.test && i.mode !== 'repeater') return 'Test';
  if (i.mode === 'climb' || i.mode === 'grippy') return `${i.minutes} min`;
  if (i.mode === 'reps') { const [a, b] = i.reps!; return `${s} × ${a === b ? a : `${a}–${b}`} reps${side}`; }
  if (i.mode === 'repeater') return i.test ? 'Test' : `${s} × ${i.reps![1]} hangs, ${i.work}s on, ${i.off}s off`;
  return `${s} × ${i.work}s${side}`;
}
