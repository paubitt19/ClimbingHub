import { useEffect, useState } from 'preact/hooks';
import { exName, get, saveError, set, useStore } from '../lib/store';
import { CORE, SLOTS, SLOT_NAME, buildSession, contentWeek, coreClosed, isClosed, isDone, isGym, key, newPlan, nextUp, nextWeek, phasesOf, planLength, planName, planPhase, roll, weekKind, type Slot } from '../lib/plan';
import { loadActive } from '../lib/player';
import { workoutMinutes } from '../data/workouts';
import { TARGETS } from '../data/exercises';
import { addDays, diffDays, iso, monday, nice, relative } from '../lib/date';
import { stretchMinutes } from '../lib/stats';
import { HBars } from './Charts';
import { Icon, Page, Row, Seg, Sheet, Strip, go, toast } from './bits';
import { LogSheet } from './SessionForm';
import { GoalsToday, faceOf } from './Plans';
import { Figure } from './Figure';
import { exportBackup } from './Settings';
import { StartSheet, findWorkout } from './Library';

export function useRoll() {
  const [note, setNote] = useState<string>();
  useEffect(() => {
    const run = () => { const d = get(); if (!d.plan || d.settings.goals) return; const r = roll(d.plan, d.sessions, iso()); if (r.plan !== d.plan) set({ plan: r.plan }); if (r.note) setNote(r.note); };
    run(); const v = () => { if (document.visibilityState === 'visible') run(); }; document.addEventListener('visibilitychange', v); return () => document.removeEventListener('visibilitychange', v);
  }, []);
  return note;
}
export function Today() {
  const d = useStore(), today = iso(), note = useRoll(), [place, setPlace] = useState<'gym' | 'home'>(() => (sessionStorage.getItem('place') as any) || 'gym'), [start, setStart] = useState<Slot | null>(null), [climb, setClimb] = useState(false);
  const active = loadActive(), goals = d.settings.goals, p = d.plan, planned = d.planned.filter(x => x.date <= today && x.date >= addDays(today, -1)), done = d.sessions.filter(s => s.date === today);
  const backup = d.sessions.length >= 5 && (!d.settings.lastBackup || Date.now() - d.settings.lastBackup > 21 * 864e5);
  const st = stretchMinutes(d.sessions, addDays(today, -6), today);
  const setP = (v: 'gym' | 'home') => { sessionStorage.setItem('place', v); setPlace(v); };
  return <Page title="Today" sub={nice(today, { weekday: 'long', day: 'numeric', month: 'long' })} top={<WeekStrip />} action={!goals && <button class="btn small" onClick={() => setClimb(true)}>Log</button>}>
    {saveError && <p class="alert">Your phone could not save the last change ({saveError}). Export a backup in Settings now.</p>}
    {active && <button class={`resume t-${active.workout.tape}`} onClick={() => go('/play')}><Icon n="play" /><span><b>Continue {active.workout.name}</b><small>Started {relative(active.date).toLowerCase()}</small></span></button>}
    {note && <p class="note">{note}</p>}
    {goals ? <GoalsToday /> : !p ? <NoPlan /> : p.finished ? <Finished /> : (() => {
      const n = nextUp(p, d.sessions, today, place), w = n.slot && buildSession(n.slot, contentWeek(p));
      return <>
        <Seg label="Where are you today?" value={place} onChange={setP} options={[['gym', 'At the gym'], ['home', 'At home']]} />
        {w && !(n.rest) ? <article class={`next-card t-${w.tape}`}><div class="nc-top"><div class="grow"><Strip tape={w.tape} /><h2>{w.name}</h2></div><Figure id={faceOf(w)} /></div><p>{n.reason}</p><div class="two"><button class="btn big" onClick={() => setStart(n.slot)}>Start</button><button class="btn ghost" onClick={() => go('/workout/plan-' + n.slot)}>Details</button></div><p class="dim">{workoutMinutes(w)} minutes: {[...new Set(w.blocks.filter(b => !['Warm-up', 'Loosen up', 'Stretch'].includes(b.title)).flatMap(b => b.items.map(i => exName(i.ex))))].map((t, i) => (i ? t.toLowerCase().replace('kilter board', 'Kilter Board').replace('grippy', 'Grippy') : t)).join(', ')}</p>{place === 'home' && <button class="link" onClick={() => { sessionStorage.setItem('train-tab', 'videos'); go('/train'); }}>Follow a video instead</button>}</article>
          : <article class="next-card rest"><h2>{done.length ? 'Done for today' : n.slot ? 'Rest your fingers today' : 'Nothing due'}</h2><p>{n.reason}</p>{place === 'gym' && n.slot && <p>Next: {SLOT_NAME[n.slot]}{done.length ? '.' : `, best from ${relative(addDays(today, 1)).toLowerCase()}.`}</p>}
            <div class="two">{place === 'gym' ? <button class="btn" onClick={() => setP('home')}>Stretch at home</button> : <button class="btn" onClick={() => go('/workout/w-short')}>Ten-minute hips</button>}{n.slot && <button class="btn ghost" onClick={() => go('/workout/plan-' + n.slot)}>See it anyway</button>}</div></article>}
        <WeekLine /></>;
    })()}
    {planned.length > 0 && <section><h2>Planned by you</h2><div class="list">{planned.map(x => <Row key={x.id} title={findWorkout(x.workoutId)?.name ?? 'Deleted workout'} sub={relative(x.date)} onClick={() => go('/workout/' + x.workoutId)} />)}</div></section>}
    {!goals && place === 'home' && <section><h2>Stretching in the last 7 days</h2><p class="dim">The marker shows 10 minutes per muscle group. More than that a week brought no extra benefit in <a href="#/evidence">current research</a>.</p><HBars unit=" min" goal={10} max={12} rows={TARGETS.map(t => ({ label: t.label, v: Math.round(st[t.area] * 10) / 10 }))} /><p class="dim">Videos are not included, because the app does not know which stretches they contain.</p></section>}
    {backup && <Row title="Save a backup" sub="Your data exists only on this phone." onClick={exportBackup} right={<Icon n="out" />} />}
    {start && <StartSheet w={buildSession(start, contentWeek(p!))} slot={start} onClose={() => setStart(null)} />}{climb && <LogSheet onClose={() => setClimb(false)} />}
  </Page>;
}
/** The last days at a glance. Each dot is a session in the colour of its type. */
function WeekStrip() {
  const d = useStore(), today = iso(), m = monday(today);
  return <button class="week" aria-label="This week in your log" onClick={() => go('/log')}>{['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((t, i) => { const x = addDays(m, i), s = d.sessions.filter(q => q.date === x), c = !s.length && d.climbs.some(q => q.date === x); return <span key={t} class={x === today ? 'now' : x > today ? 'later' : ''}><small>{t}</small><b>{+x.slice(8)}</b><i>{s.slice(0, 3).map((q, n) => <u key={n} class={`t-${q.tape}`} />)}{c && <u class="t-easy" />}</i></span>; })}</button>;
}
function NoPlan() { return <article class="next-card rest"><h2>How do you want to train?</h2><p>Pick a structured plan, a few weekly goals, or no plan at all.</p><button class="btn big" onClick={() => go('/plans')}>Choose a plan</button></article>; }
function Finished() { const d = useStore(), p = d.plan!; return <article class="next-card t-flex"><h2>{p.kind === 'six' ? 'Six' : 'Twelve'} weeks done</h2><p>Compare your first and last tests in Progress. Take an easy week, then start again from your new numbers.</p><div class="two"><button class="btn" onClick={() => go('/plans')}>Choose what is next</button><button class="btn ghost" onClick={() => go('/progress')}>See progress</button></div></article>; }
function WeekLine() {
  const d = useStore(), p = d.plan!, [act, setAct] = useState<Slot | null>(null), today = iso(), cw = contentWeek(p);
  return <section><div class="h-row"><h2>Week {p.week} of {planLength(p)}</h2><button class="link" onClick={() => go('/plan')}>Whole plan</button></div>
    <p class="dim">{planPhase(p).name}{weekKind(cw) === 'easy' ? ', easy week' : weekKind(cw) === 'test' ? ', test week' : ''}. {coreClosed(p) ? 'Both key sessions are done, so the week is complete.' : `${CORE.filter(s => !isClosed(p, s)).length} key ${CORE.filter(s => !isClosed(p, s)).length === 1 ? 'session' : 'sessions'} left.`}</p>
    <ol class="route">{SLOTS.map(s => <li key={s} class={`t-${buildSession(s, cw).tape} ${isDone(p, s) ? 'done' : p.skipped[key(p.week, s)] ? 'skipped' : ''}`}><button onClick={() => setAct(s)}><span class="bolt">{isDone(p, s) && <Icon n="check" size={16} />}</span><span class="grow"><b>{buildSession(s, cw).name}</b><small>{isDone(p, s) ? relative(p.done[key(p.week, s)]) : p.skipped[key(p.week, s)] ? 'Skipped' : CORE.includes(s) ? 'Key session' : isGym(s) ? 'Bonus' : 'Home'}</small></span></button></li>)}</ol>
    {coreClosed(p) && diffDays(p.weekStart, today) < 7 && p.week < planLength(p) && <button class="link" onClick={() => { set({ plan: nextWeek(p, today) }); toast(`Week ${p.week + 1} started`); }}>Start week {p.week + 1} early</button>}
    {act && <Sheet title={buildSession(act, cw).name} onClose={() => setAct(null)}><p>{buildSession(act, cw).summary}</p><button class="btn big" onClick={() => go('/workout/plan-' + act)}>Open session</button>{!isDone(p, act) && <button class="btn ghost" onClick={() => { const k = key(p.week, act), sk = { ...p.skipped }; if (sk[k]) delete sk[k]; else sk[k] = true; set({ plan: { ...p, skipped: sk } }); setAct(null); }}>{p.skipped[key(p.week, act)] ? 'Bring it back' : 'Skip it this week'}</button>}</Sheet>}</section>;
}
export function PlanPage() {
  const d = useStore(), p = d.plan, [w, setW] = useState(p?.week ?? 1);
  if (!p) return <Page title="Plan" onBack="/"><NoPlan /></Page>;
  const L = planLength(p), PH = phasesOf(p), gap = 396 / L, cw = contentWeek(p, w), step = L > 6 ? 1 : 2;
  // A topo: weeks are bolts, easy weeks are belays, the last test is the anchor.
  const X = (i: number) => [52, 92, 126, 96, 60, 40, 78, 118, 146, 112, 84, 100][i * step - 1], Y = (i: number) => 418 - i * gap;
  const path = (n: number) => 'M66 418' + Array.from({ length: n }, (_, i) => { const a = i ? [X(i), Y(i)] : [66, 418], b = [X(i + 1), Y(i + 1)]; return `C${a[0]} ${a[1] - 16} ${b[0]} ${b[1] + 16} ${b[0]} ${b[1]}`; }).join('');
  return <Page title={planName(p)} onBack="/" sub={`Started ${nice(p.start, { day: 'numeric', month: 'long' })}${p.cycle > 1 ? `, cycle ${p.cycle}` : ''}`}>
    <div class="topo"><svg viewBox="0 0 200 440" role="group" aria-label="Weeks of the plan"><path d="M0 440V420Q50 412 100 420T200 418V440Z" class="ground" /><path d={path(L)} class="topo-line" /><path d={path(Math.max(1, p.finished ? L : p.week))} class="topo-done" />
      {Array.from({ length: L }, (_, i) => i + 1).map(n => { const k = weekKind(contentWeek(p, n)), cur = n === p.week && !p.finished; return <g key={n} role="button" tabIndex={0} aria-label={`Week ${n}`} aria-pressed={n === w} onClick={() => setW(n)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setW(n); } }} class={`tw ${n < p.week || p.finished ? 'past' : ''} ${cur ? 'cur' : ''} ${n === w ? 'sel' : ''}`}><rect x={X(n) - 24} y={Y(n) - 17} width="48" height="34" fill="transparent" />{k === 'easy' ? <path d={`M${X(n) - 14} ${Y(n)}h28`} class="belay" /> : <circle cx={X(n)} cy={Y(n)} r={n === L ? 10 : 7} />}<text x={X(n) + (X(n) > 110 ? -1 : 1) * (k === 'easy' ? 25 : 18)} y={Y(n) + 5} text-anchor={X(n) > 110 ? 'end' : 'start'}>{n}{k === 'easy' ? ' easy' : k === 'test' ? ' test' : ''}</text></g>; })}</svg>
      <div>{[...PH].reverse().map(f => <button key={f.name} class={w >= f.from && w <= f.to ? 'on' : ''} onClick={() => setW(f.from)}><b>{f.name}</b><span>{f.from === f.to ? `Week ${f.from}` : `Weeks ${f.from}–${f.to}`}</span></button>)}</div></div>
    <section><h2>Week {w}{w === p.week ? ', now' : ''}</h2><p>{planPhase(p, w).focus}{weekKind(cw) === 'easy' ? ' This is an easy week with less volume.' : ''}</p><div class="list">{SLOTS.map(s => { const b = buildSession(s, cw); return <details class="wk-d" key={s}><summary><Strip tape={b.tape} /><b>{b.name}</b><small>{workoutMinutes(b)} min</small></summary><ul>{b.blocks.filter(x => x.title !== 'Warm-up' && x.title !== 'Stretch').flatMap(x => x.items).map((i, n) => <li key={n}>{exName(i.ex)} <span class="dim">{i.mode === 'climb' || i.mode === 'grippy' ? `${i.minutes} min` : `${i.sets} sets${i.pct && !i.test ? ` at ${Math.round(i.pct * 100)}%` : ''}`}</span></li>)}</ul></details>; })}</div></section>
    <section class="prose"><h2>How the plan adapts</h2><ul><li>Sessions wait for you. There are no fixed weekdays.</li><li>A week is complete after the two key sessions. The third gym day is a bonus.</li><li>The next week starts seven days after the last one began, once both key sessions are done.</li><li>After hard finger work you get a full rest day before the next hard session.</li><li>After 10 days without the gym the loads drop a little. After 3 weeks the plan steps back a week.</li><li>Your loads move with how each set felt, by at most 3–5% per session.</li></ul><p class="dim">The order and progression follow coaching practice. The parts, such as heavy hangs twice a week and weekly stretching minutes, are based on <a href="#/evidence">studies</a>.</p></section>
    <button class="btn ghost" onClick={() => go('/plans')}>Change plan</button>
    <button class="btn ghost" onClick={() => { if (confirm(`Jump to week ${w}? Progress in this and later weeks is cleared. Your logged sessions stay.`)) { const keep = (o: Record<string, any>) => Object.fromEntries(Object.entries(o).filter(([k]) => +k.split('-')[0] < w)); set({ plan: { ...p, week: w, weekStart: iso(), done: keep(p.done), skipped: keep(p.skipped), ease: 1, finished: false } }); toast(`Now in week ${w}`); } }}>Continue from week {w}</button>
    <button class="btn danger" onClick={() => { if (confirm('Restart the plan at week 1? Your logged sessions stay.')) set({ plan: newPlan(iso(), p.cycle + 1, p.kind) }); }}>Restart the plan</button>
  </Page>;
}
export { monday };
