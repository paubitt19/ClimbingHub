import { useState } from 'preact/hooks';
import type { SessionLog } from '../types';
import { exById, exName, set, useStore } from '../lib/store';
import { fmtLoad } from '../lib/loads';
import { addDays, iso, monday, nice, pad, parse, relative } from '../lib/date';
import { streak } from '../lib/stats';
import { Icon, Page, Row, Seg, Strip, Tile, go, toast } from './bits';
import { ClimbForm, ClimbRow } from './Climbs';
import { ActivityForm, LIMITS, LogSheet, SessionForm } from './SessionForm';
import { grippyText } from '../lib/grippy';
import { load } from '../lib/stats';
import { KIND_LABEL, french } from '../data/grades';
import { findWorkout } from './Library';
import type { Climb } from '../types';

export function LogPage() {
  const d = useStore(), today = iso(), [m, setM] = useState(today.slice(0, 7)), [day, setDay] = useState(today), [e, setE] = useState<Climb | null>(null), [add, setAdd] = useState(false);
  const first = `${m}-01`, start = monday(first), y = +m.slice(0, 4), mo = +m.slice(5), len = new Date(y, mo, 0).getDate(), rows = Math.ceil(((parse(first).getDay() + 6) % 7 + len) / 7);
  const shift = (n: number) => { const x = new Date(y, mo - 1 + n, 1); setM(`${x.getFullYear()}-${pad(x.getMonth() + 1)}`); };
  const S = d.sessions.filter(s => s.date === day), C = d.climbs.filter(c => c.date === day), P = d.planned.filter(p => p.date === day);
  const month = d.sessions.filter(s => s.date.startsWith(m)), recent = [...d.sessions].sort((a, b) => b.start - a.start).slice(0, 8), run = streak(d.sessions, today);
  return <Page title="Log" action={<button class="icon-btn solid" aria-label="Log a session" onClick={() => { setDay(today); setM(today.slice(0, 7)); setAdd(true); }}><Icon n="plus" /></button>}>
    <div class="cal-head"><button class="icon-btn" aria-label="Previous month" onClick={() => shift(-1)}><Icon n="back" /></button><h2>{nice(first, { month: 'long', year: 'numeric' })}</h2><button class="icon-btn flip" aria-label="Next month" onClick={() => shift(1)}><Icon n="back" /></button></div>
    <div class="cal" role="grid" aria-label="Training calendar"><div class="cal-w" role="row">{['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map(x => <span role="columnheader" key={x}>{x}</span>)}</div>
      {Array.from({ length: rows }, (_, r) => <div role="row" class="cal-r" key={r}>{Array.from({ length: 7 }, (_, c) => { const dt = addDays(start, r * 7 + c), ss = d.sessions.filter(s => s.date === dt), cl = d.climbs.some(x => x.date === dt), pl = d.planned.some(x => x.date === dt); return <button key={dt} role="gridcell" aria-selected={dt === day} aria-label={`${nice(dt)}${ss.length ? `, ${ss.map(s => s.title).join(', ')}` : ''}${pl ? ', planned' : ''}`} class={`${dt.slice(0, 7) !== m ? 'out' : ''} ${dt === day ? 'sel' : ''} ${dt === today ? 'now' : ''}`} onClick={() => setDay(dt)}><span>{+dt.slice(8)}</span><i>{ss.slice(0, 3).map((s, i) => <b key={i} class={`t-${s.tape}`} />)}{!ss.length && cl && <b class="climbed" />}{pl && <b class="plan" />}</i></button>; })}</div>)}</div>
    <p class="dim">{month.length || 'No'} {month.length === 1 ? 'session' : 'sessions'} this month{run > 1 ? `, and ${run} weeks in a row with at least two` : ''}.</p>
    <section><h2>{relative(day)}</h2>{!S.length && !C.length && !P.length && <p class="dim">{day === today ? 'Nothing logged yet.' : day > today ? 'Nothing planned.' : 'Nothing logged on this day.'}</p>}
      <div class="list">{P.map(p => <Row key={p.id} title={findWorkout(p.workoutId)?.name ?? 'Deleted workout'} sub="Planned" onClick={() => go('/workout/' + p.workoutId)} right={undefined} />)}{S.map(s => <SessionRow key={s.id} s={s} />)}{C.map(c => <ClimbRow key={c.id} c={c} onClick={() => setE(c)} />)}</div>
      {P.length > 0 && <button class="link" onClick={() => { set({ planned: d.planned.filter(p => p.date !== day) }); toast('Removed from calendar'); }}>Remove planned workouts from this day</button>}
      {day < today && <button class="btn ghost" onClick={() => setAdd(true)}>Log a session on this day</button>}{day > today && <button class="btn ghost" onClick={() => go('/train')}>Plan a workout</button>}</section>
    <div class="list"><Row title="All single climbs" left={<Tile t="easy" n="list" />} onClick={() => go('/climbs')} /></div>
    {recent.length > 0 && !(day === today && S.length > 0) && <section><h2>Recent sessions</h2><div class="list">{recent.map(s => <SessionRow key={s.id} s={s} date />)}</div></section>}
    {add && <LogSheet date={day} onClose={() => setAdd(false)} />}{e && <ClimbForm edit={e} onClose={() => setE(null)} />}
  </Page>;
}
const SessionRow = ({ s, date }: { s: SessionLog; date?: boolean }) => <Row onClick={() => go('/session/' + s.id)} left={<Tile t={s.tape} />} title={s.title} sub={`${date ? relative(s.date) + ', ' : ''}${s.minutes} min${s.effort ? `, effort ${s.effort} of 10` : ''}${s.climbing?.climbs ? `, ${s.climbing.climbs} climbs` : ''}`} />;
export function SessionPage({ id }: { id: string }) {
  const d = useStore(), s = d.sessions.find(x => x.id === id), [edit, setEdit] = useState(false);
  if (!s) return <Page title="Session" onBack="/log"><p>This session was deleted.</p></Page>;
  const up = (p: Partial<SessionLog>) => set({ sessions: d.sessions.map(x => (x.id === id ? { ...x, ...p } : x)) }), tests = d.tests.filter(t => t.date === s.date && s.entries.some(e => e.test === t.key)), c = s.climbing, g = s.grippy, free = !s.entries.length || !!g;
  return <Page title={s.title} onBack="/log" sub={`${nice(s.date, { weekday: 'long', day: 'numeric', month: 'long' })}, ${s.minutes} minutes`}>
    <div class="wk-top"><Strip tape={s.tape} />{s.effort && <span>Effort {s.effort} of 10</span>}{!!s.pain && <span>{s.pain === 1 ? 'Slight' : 'Clear'} finger pain</span>}</div>
    {tests.length > 0 && <p class="note">New test results are saved. Your next loads are based on them. <a href="#/tests">See tests</a></p>}
    {c && <><div class="facts">{([[c.climbs, 'climbs'], [c.boulder, 'hardest boulder'], [c.rope && `${c.rope}`, `hardest route, French ${french(c.rope ?? '')}`], [c.metres && `${c.metres} m`, 'climbed'], [s.effort && load(s), 'session load']] as [string | number | undefined, string][]).filter(x => x[0]).map(([v, t]) => <div key={t}><b>{v}</b><span>{t}</span></div>)}</div>
      <p>{c.kinds.map(k => KIND_LABEL[k]).join(', ')}.{c.energy ? ` Energy at the start: ${['low', 'normal', 'high'][c.energy - 1]}.` : ''}{c.limits?.length ? ` Held back by: ${c.limits.map(l => LIMITS[l].toLowerCase()).join(', ')}.` : ''}</p>{c.methods && <p>Drills and methods: {c.methods.map((m, i) => <span key={m}>{i ? ', ' : ''}<a href={`#/exercise/${m}`}>{exName(m).toLowerCase()}</a></span>)}.</p>}</>}
    {g && <p class="lead">{grippyText(g) || 'No details logged.'}</p>}
    {s.video && <a class="btn ghost" href={`https://www.youtube.com/watch?v=${s.video}`} target="_blank" rel="noopener">Open the video in YouTube <Icon n="out" size={20} /></a>}
    {!g && <div class="list">{s.entries.map((e, i) => { const x = exById(e.ex); return <div class="entry" key={i}><b>{exName(e.ex)}</b>{e.minutes ? <span>{e.mode === 'climb' && e.sets.length > 1 ? `${e.sets.filter(q => !q.skipped).length} rounds, ` : ''}{e.minutes} min{e.mode === 'climb' && e.sets.length > 1 ? ' of climbing' : ''}{e.note ? `, ${e.note}` : ''}</span> : <span>{e.sets.filter(q => !q.skipped).map((q, n) => <em key={n}>{q.reps !== undefined ? `${q.reps}${e.mode === 'repeater' ? ' hangs' : ' reps'}` : `${q.sec} s`}{q.w !== undefined && x ? ` ${fmtLoad(q.w, x.load)}` : ''}</em>)}</span>}</div>; })}</div>}
    {edit && free ? (c ? <SessionForm edit={s} onClose={() => setEdit(false)} /> : <ActivityForm edit={s} onClose={() => setEdit(false)} />) : null}
    {edit && !free ? <><label class="field"><span class="label">Notes</span><textarea rows={4} value={s.notes ?? ''} onInput={e => up({ notes: e.currentTarget.value })} /></label><label class="field"><span class="label">Date</span><input type="date" value={s.date} max={iso()} onChange={e => { if (e.currentTarget.value) up({ date: e.currentTarget.value, start: parse(e.currentTarget.value).getTime() + 18 * 36e5 }); }} /></label><button class="btn" onClick={() => setEdit(false)}>Done</button></> : <>{s.notes && <><h2>Notes</h2><p class="pre">{s.notes}</p></>}<button class="btn ghost" onClick={() => setEdit(true)}>{free ? 'Edit session' : 'Edit notes and date'}</button></>}
    <button class="btn danger" onClick={() => { if (!confirm('Delete this session? This cannot be undone.')) return; const p = d.plan; let plan = p; if (p && s.slot && s.week && s.cycle === p.cycle) { const done = { ...p.done }; delete done[`${s.week}-${s.slot}`]; plan = { ...p, done }; } set({ sessions: d.sessions.filter(x => x.id !== id), plan }); go('/log'); toast('Session deleted'); }}>Delete session</button>
  </Page>;
}
export { Seg };
