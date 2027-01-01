import { useState } from 'preact/hooks';
import type { Goals, PlanState, Workout } from '../types';
import { GOAL_NAME, GOAL_PRESET } from '../data/videos';
import { newPlan, planLength, planName } from '../lib/plan';
import { get, set, setSettings, useStore } from '../lib/store';
import { goalCounts } from '../lib/stats';
import { addDays, iso, monday } from '../lib/date';
import { Field, Icon, Page, Row, Sheet, Stepper, Tile, go, toast } from './bits';
import { Figure } from './Figure';
import { LogSheet } from './SessionForm';
import { workoutMinutes } from '../data/workouts';
import { findWorkout } from './Library';

type Id = 'full' | 'six' | Goals['id'];
const OPTIONS: { id: Id; name: string; sub: string }[] = [
  { id: 'casual', name: 'Casual weeks', sub: 'Climb when you like. A few weekly goals, no fixed sessions and nothing to catch up on.' },
  { id: 'six', name: 'Six-week strength block', sub: 'Tests, two base weeks, two heavy weeks and a retest. Two key sessions a week.' },
  { id: 'full', name: '12-week plan', sub: 'Builds strength, then power, then endurance for routes, with two easy weeks.' },
  { id: 'flex', name: 'Flexibility first', sub: 'Four stretching days a week. One climbing and one strength session keep you ticking over.' },
  { id: 'free', name: 'No plan', sub: 'Just the workouts, videos and your log.' },
];
export const currentId = (d: { settings: { goals?: Goals | null }; plan: PlanState | null }): Id | null => d.settings.goals?.id ?? (d.plan ? d.plan.kind ?? 'full' : null);
export function choosePlan(id: Id, resume = false) {
  const d = get();
  if (id === 'full' || id === 'six') { void set({ settings: { ...d.settings, goals: null }, plan: resume && d.plan ? d.plan : newPlan(iso(), (d.plan?.cycle ?? 0) + 1, id) }); toast(resume ? 'Plan continued' : 'Plan started'); }
  else { setSettings({ goals: GOAL_PRESET[id] }); toast(`${GOAL_NAME[id]} chosen`); }
}
export const PlanOptions = ({ value, onPick }: { value: Id | null; onPick: (id: Id) => void }) => <div class="options" role="radiogroup" aria-label="Plan">{OPTIONS.map(o => <button key={o.id} role="radio" aria-checked={value === o.id} class={value === o.id ? 'on' : ''} onClick={() => onPick(o.id)}><span class="grow"><b>{o.name}</b><small>{o.sub}</small></span>{value === o.id && <Icon n="check" />}</button>)}</div>;
export function PlansPage() {
  const d = useStore(), cur = currentId(d), p = d.plan, g = d.settings.goals, [ask, setAsk] = useState<'full' | 'six' | null>(null);
  const open = p && !p.finished;
  const pick = (id: Id) => { if (id === cur && !(p?.finished && !g)) return; if ((id === 'full' || id === 'six') && open) return setAsk(id); choosePlan(id); go('/'); };
  return <Page title="Choose a plan" onBack="/"><p>You can change this at any time. Your log and test results always stay.</p>
    <PlanOptions value={cur} onPick={pick} />
    {g && g.id !== 'free' && <section><h2>Your weekly goals</h2>{([['climb', 'Climbing days'], ['strength', 'Strength sessions'], ['stretch', 'Stretching days']] as const).map(([k, t]) => <Field key={k} label={t}><Stepper label={t} value={g[k]} min={0} max={7} onChange={v => setSettings({ goals: { ...g, [k]: v } })} /></Field>)}</section>}
    {ask && <Sheet title={planName({ ...p!, kind: ask })} onClose={() => setAsk(null)}><p>Your {planName(p!)} is {g ? 'paused' : 'open'} in week {p!.week} of {planLength(p!)}.</p>
      {g && (p!.kind ?? 'full') === ask && <button class="btn big" onClick={() => { choosePlan(ask, true); go('/'); }}>Continue in week {p!.week}</button>}
      <button class={`btn ${g && (p!.kind ?? 'full') === ask ? 'ghost' : 'big'}`} onClick={() => { choosePlan(ask); go('/'); }}>Start at week 1</button><button class="btn ghost" onClick={() => setAsk(null)}>Cancel</button></Sheet>}
  </Page>;
}
/** The exercise that stands for a workout in pictures: the first one after the warm-up. */
export const faceOf = (w: Workout) => (w.blocks.find(b => b.title !== 'Warm-up' && b.title !== 'Loosen up') ?? w.blocks[0]).items[0].ex;
const Feature = ({ w, kind }: { w: Workout; kind: string }) => <button class={`feat t-${w.tape}`} onClick={() => go('/workout/' + w.id)}><span class="grow"><small>{kind}, {workoutMinutes(w)} min</small><b>{w.name}</b><em>{w.summary}</em></span><Figure id={faceOf(w)} /></button>;
/** Today without a fixed plan: weekly goals and one suggestion for each. */
export function GoalsToday() {
  const d = useStore(), g = d.settings.goals!, today = iso(), from = monday(today), c = goalCounts(d.sessions, d.climbs, from, addDays(from, 6)), [log, setLog] = useState(false);
  const last = (id: string) => d.sessions.filter(s => s.workoutId === id).at(-1)?.start ?? 0, oldest = (ids: string[]) => findWorkout([...ids].sort((a, b) => last(a) - last(b))[0])!;
  const st = oldest(['w-upper', 'w-pull', 'w-max', 'w-core', 'w-pinch']), fl = oldest(['w-side', 'w-front', 'w-short']), cl = oldest(['w-44', 'w-tech', 'w-minute', 'w-read', 'w-ninety', 'w-pyramid']), again = [...d.sessions].reverse().find(s => s.workoutId && !s.workoutId.startsWith('plan-') && findWorkout(s.workoutId));
  const rows = ([['climb', 'Climbing', 'endurance'], ['strength', 'Strength', 'body'], ['stretch', 'Stretching', 'flex']] as const).filter(r => g[r[0]] > 0), left = rows.filter(r => c[r[0]] < g[r[0]]).length;
  return <>
    {rows.length > 0 ? <article class="next-card rest"><h2>This week</h2>
      <div class="goals">{rows.map(([k, t, tape]) => <div key={k} class={`t-${tape}`} role="img" aria-label={`${t}: ${c[k]} of ${g[k]}`}><b>{t}</b><span>{Array.from({ length: Math.max(g[k], Math.min(7, c[k])) }, (_, i) => <i key={i} class={i < c[k] ? 'on' : ''}>{i < c[k] && <Icon n="check" size={16} />}</i>)}</span></div>)}</div>
      <p class="dim">{left ? 'Any order, any day. A new week starts on Monday.' : 'All goals reached. Anything more is a bonus.'}</p></article> : null}
    <button class="btn big" onClick={() => setLog(true)}>Log a session</button>
    <section><h2>Ideas for today</h2><Feature w={cl} kind="On the wall" />
      <div class="list">
      {again && again.workoutId !== st.id && again.workoutId !== fl.id && again.workoutId !== cl.id && <Row left={<Tile t={again.tape} />} title={again.title} sub="Repeat your last workout" onClick={() => go('/workout/' + again.workoutId)} />}
      <Row left={<Tile t={st.tape} />} title={st.name} sub={`Strength, ${workoutMinutes(st)} min`} onClick={() => go('/workout/' + st.id)} />
      <Row left={<Tile t="flex" />} title={fl.name} sub={`Stretching at home, ${workoutMinutes(fl)} min`} onClick={() => go('/workout/' + fl.id)} />
      <Row left={<Tile t="easy" n="video" />} title="Follow a video" sub="Stretching, Pilates and technique" onClick={() => { sessionStorage.setItem('train-tab', 'videos'); go('/train'); }} /></div></section>
    <button class="link" onClick={() => go('/plans')}>Change plan or goals</button>
    {log && <LogSheet onClose={() => setLog(false)} />}
  </>;
}
