import { useState } from 'preact/hooks';
import type { Block, Cat, Equip, Exercise, Item, Tape, Workout } from '../types';
import { CAT_LABEL, EQUIP_LABEL } from '../data/exercises';
import { GRIPS } from '../data/poses';
import { WORKOUTS, defaultItem, hasHardFingers, isWall, itemTarget, methodWorkout, workoutMinutes } from '../data/workouts';
import { allExercises, exById, exName, get, set, useStore } from '../lib/store';
import { addItem, loadActive, saveActive } from '../lib/player';
import { fmtLoad, suggest } from '../lib/loads';
import type { Slot } from '../lib/plan';
import { VideoLink, Videos } from './Videos';
import { iso, relative, uid } from '../lib/date';
import { Figure, GripFigure, gripName } from './Figure';
import { Chips, Field, Icon, Page, Row, Seg, Sheet, Sources, Stepper, Strip, TAPE, Text, Tile, go, toast } from './bits';
import { begin, slotWorkout } from './session';

export const findWorkout = (id: string): Workout | undefined => { const m = /^plan-(A|B|C|F1|F2)$/.exec(id); return m ? slotWorkout(m[1] as Slot) : id.startsWith('m-') ? methodWorkout(id.slice(2)) : WORKOUTS.find(w => w.id === id) ?? get().workouts.find(w => w.id === id); };

export function ExerciseInfo({ id }: { id: string }) {
  const e = exById(id); if (!e) return <p>This exercise was deleted.</p>;
  return <div class="info">
    <div class={`figs ${(GRIPS[id]?.length ?? 0) > 0 ? 'multi' : ''}`}><Figure id={id} animate />{GRIPS[id]?.map(g => <figure key={g}><GripFigure grip={g} /><figcaption>{gripName[g]}</figcaption></figure>)}</div>
    {e.when && <p class="when"><b>When: </b>{e.when}</p>}
    <h3>How to do it</h3><ol>{e.steps.map(s => <li key={s}>{s}</li>)}</ol>
    {e.mistakes.length > 0 && <><h3>Common mistakes</h3><ul>{e.mistakes.map(s => <li key={s}>{s}</li>)}</ul></>}
    {(e.easier || e.harder) && <dl>{e.easier && <><dt>Easier</dt><dd>{e.easier}</dd></>}{e.harder && <><dt>Harder</dt><dd>{e.harder}</dd></>}</dl>}
    {e.why && <><h3>Why it is here</h3><p>{e.why}</p></>}
    {e.video && <><h3>Watch it</h3><VideoLink id={e.video} /></>}
    {!e.custom && <Sources level={e.evidence} refs={e.refs} links={e.links} />}
  </div>;
}
const onWall = (w: Workout) => w.id === 'w-warm' || w.blocks.some(b => b.items.some(i => isWall(i.ex)));
type Tab = 'workouts' | 'videos' | 'exercises';
export function Train() {
  const d = useStore(), [tab, setTab] = useState<Tab>(() => (sessionStorage.getItem('train-tab') as any) || 'workouts'), [tape, setTape] = useState<Tape | 'all'>('all'), [q, setQ] = useState('');
  const pick = (t: Tab) => { sessionStorage.setItem('train-tab', t); setTab(t); };
  const ws = WORKOUTS.filter(w => tape === 'all' || w.tape === tape), mine = d.workouts.filter(w => tape === 'all' || w.tape === tape);
  const ex = allExercises().filter(e => e.name.toLowerCase().includes(q.toLowerCase()) || e.muscles.some(m => m.includes(q.toLowerCase())));
  return <Page title="Train" action={tab !== 'videos' && <button class="icon-btn solid" aria-label={tab === 'workouts' ? 'Create a workout' : 'Create an exercise'} onClick={() => go(tab === 'workouts' ? '/build/new' : '/exercise-new')}><Icon n="plus" /></button>}>
    <Seg label="Library" value={tab} onChange={pick} options={[['workouts', 'Workouts'], ['videos', 'Videos'], ['exercises', 'Exercises']]} />
    {tab === 'videos' ? <Videos /> : tab === 'workouts' ? <>
      <div class="tapes" role="group" aria-label="Filter by type">{(['all', ...Object.keys(TAPE)] as (Tape | 'all')[]).map(t => <button key={t} aria-pressed={t === tape} class={`strip ${t === 'all' ? 't-all' : `t-${t}`} ${t === tape ? 'on' : tape === 'all' ? '' : 'off'}`} onClick={() => setTape(t)}>{t === 'all' ? 'All' : TAPE[t]}</button>)}</div>
      {mine.length > 0 && <section><h2>Your workouts</h2><div class="list">{mine.map(w => <WorkoutRow key={w.id} w={w} />)}</div></section>}
      {([['On the wall', ws.filter(onWall)], ['Strength, fingers and stretching', ws.filter(w => !onWall(w))]] as [string, Workout[]][]).map(([t, l]) => l.length > 0 && <section key={t}><h2>{t}</h2><div class="list">{l.map(w => <WorkoutRow key={w.id} w={w} />)}</div></section>)}
    </> : <>
      <Text type="search" value={q} onText={setQ} placeholder="Search exercises" aria-label="Search exercises" />
      {(Object.keys(CAT_LABEL) as Cat[]).map(c => { const l = ex.filter(e => e.cat === c); return l.length > 0 && <section key={c}><h2>{CAT_LABEL[c]}</h2><div class="ex-grid">{l.map(e => <button key={e.id} onClick={() => go('/exercise/' + e.id)}><Figure id={e.id} label={e.name} /><span>{e.name}</span></button>)}</div></section>; })}
      {!ex.length && <p class="empty">No exercise matches “{q}”.</p>}
    </>}
  </Page>;
}
const WorkoutRow = ({ w }: { w: Workout }) => <button class={`wk t-${w.tape}`} onClick={() => go('/workout/' + w.id)}><Tile t={w.tape} /><span class="grow"><b>{w.name}</b><small>{workoutMinutes(w)} min{w.place === 'home' ? ', at home' : w.place === 'any' ? ', gym or home' : ', gym'}</small></span><Icon n="chev" size={18} /></button>;

export function StartSheet({ w, slot, onClose }: { w: Workout; slot?: Slot; onClose: () => void }) {
  const [f, setF] = useState<'fine' | 'tender' | 'painful'>('fine'), active = loadActive(), hard = hasHardFingers(w);
  return <Sheet title={hard ? 'How do your fingers feel?' : 'Ready to start?'} onClose={onClose}>
    {hard && <><p>Press lightly along each finger and make a gentle fist.</p><Seg label="Finger check" value={f} onChange={setF} options={[['fine', 'Fine'], ['tender', 'Tender'], ['painful', 'Painful']]} />
      <p class="note">{f === 'fine' ? 'Good. Build up in the warm-up and stop a set if you feel sharp pain. Tape is fine, but it does not replace the warm-up.' : f === 'tender' ? 'The app lowers finger loads, halves the hang sets and swaps limit climbing for easy volume. Stop if it gets worse.' : 'The app removes finger training and climbing today. A pop, swelling or pain that lasts more than a few days should be checked by a doctor or physio.'}</p></>}
    {active && <p class="note">You still have “{active.workout.name}” open. Starting this workout deletes it.</p>}
    <button class="btn big" onClick={() => begin(w, slot, f)}>Start workout</button>{active && <button class="btn ghost" onClick={() => go('/play')}>Continue the open workout</button>}
  </Sheet>;
}
export function WorkoutPage({ id }: { id: string }) {
  const d = useStore(), w = findWorkout(id), [start, setStart] = useState(false), [info, setInfo] = useState<string | null>(null), [plan, setPlan] = useState(false), [day, setDay] = useState(iso());
  if (!w) return <Page title="Workout" onBack="/train"><p>This workout no longer exists.</p></Page>;
  const m = /^plan-(.+)$/.exec(id), slot = m ? (m[1] as Slot) : undefined, ctx = { tests: d.tests, sessions: d.sessions, bw: d.settings.bodyweight, step: d.settings.step, ease: slot ? d.plan?.ease : 1 };
  const last = d.sessions.filter(s => s.workoutId === w.id).at(-1);
  const copy = () => { const c: Workout = { ...structuredClone(w), id: uid(), name: `${w.name} (copy)`, custom: true, evidence: undefined, refs: undefined }; set({ workouts: [...d.workouts, c] }); go('/build/' + c.id); };
  return <Page title={w.name} onBack="/train">
    <div class="wk-top"><Strip tape={w.tape} /><span>{workoutMinutes(w)} minutes</span>{last && <span class="dim">Last done {relative(last.date).toLowerCase()}</span>}</div>
    {w.summary && <p class="lead">{w.summary}</p>}
    <div class="sticky-go"><button class="btn big" onClick={() => setStart(true)}>Start</button></div>
    {w.blocks.map((b, x) => <section key={x}><h2>{b.title}</h2><div class="list">{b.items.map((i, y) => { const s = i.pct ? suggest(i, ctx) : null, e = exById(i.ex); return <Row key={y} onClick={() => setInfo(i.ex)} left={<span class="thumb"><Figure id={i.ex} /></span>} title={exName(i.ex)} sub={<>{itemTarget(i)}{s?.w !== undefined && e ? `, ${fmtLoad(s.w, e.load)}` : i.pct ? `, ${Math.round(i.pct * 100)}% of max` : ''}{i.note && <em>{i.note}</em>}</>} />; })}</div></section>)}
    {!slot && <button class="btn ghost" onClick={() => setPlan(true)}>Put it in the calendar</button>}
    {w.custom ? <><button class="btn ghost" onClick={() => go('/build/' + w.id)}>Edit workout</button><button class="btn danger" onClick={() => { if (confirm(`Delete “${w.name}”? Your logged sessions stay.`)) { set({ workouts: d.workouts.filter(q => q.id !== w.id), planned: d.planned.filter(q => q.workoutId !== w.id) }); go('/train'); } }}>Delete workout</button></> : <button class="btn ghost" onClick={copy}>Copy and change it</button>}
    <Sources level={w.evidence} refs={w.refs ?? (slot ? [...new Set(w.blocks.flatMap(b => b.items.flatMap(i => exById(i.ex)?.refs ?? [])))].slice(0, 8) : [])} />
    {start && <StartSheet w={w} slot={slot} onClose={() => setStart(false)} />}{info && <Sheet title={exName(info)} onClose={() => setInfo(null)}><ExerciseInfo id={info} /></Sheet>}
    {plan && <Sheet title="Choose a day" onClose={() => setPlan(false)}><input type="date" value={day} min={iso()} aria-label="Date" onInput={e => setDay(e.currentTarget.value)} /><button class="btn big" disabled={!day} onClick={() => { set({ planned: [...d.planned, { id: uid(), date: day, workoutId: w.id }] }); setPlan(false); toast(`Planned for ${relative(day)}`); }}>Add to calendar</button></Sheet>}
  </Page>;
}
export function ExercisePage({ id }: { id: string }) {
  const d = useStore(), e = exById(id); if (!e) return <Page title="Exercise" onBack="/train"><p>This exercise no longer exists.</p></Page>;
  const active = loadActive(), open = active && active.phase !== 'finish' ? active : null;
  const hist = d.sessions.flatMap(s => s.entries.filter(x => x.ex === id).map(x => ({ s, x }))).slice(-8).reverse();
  return <Page title={e.name} onBack="/train"><p class="dim">{[CAT_LABEL[e.cat], ...e.equip.map(q => EQUIP_LABEL[q])].join(', ')}</p>{isWall(id) && <div class="two">{open ? <button class="btn" onClick={() => { saveActive(addItem(open, defaultItem(id))); toast(`Added to “${open.workout.name}”`); go('/play'); }}>Add to my open workout</button> : <button class="btn" onClick={() => go('/workout/' + methodWorkout(id)!.id)}>Do it as a workout</button>}</div>}<ExerciseInfo id={id} />
    {hist.length > 0 && <section><h2>Your last sets</h2><div class="list">{hist.map(({ s, x }, i) => <Row key={i} title={relative(s.date)} sub={x.sets.filter(q => !q.skipped).map(q => [q.reps !== undefined ? `${q.reps}×` : q.sec && x.mode !== 'climb' ? `${q.sec}s` : '', q.w !== undefined ? fmtLoad(q.w, e.load) : ''].filter(Boolean).join(' ')).filter(Boolean).join(', ') || (x.minutes ? `${x.minutes} min` : 'Done')} onClick={() => go('/session/' + s.id)} />)}</div></section>}
    {e.custom && <><button class="btn ghost" onClick={() => go('/exercise-new/' + id)}>Edit exercise</button><button class="btn danger" onClick={() => { const used = d.workouts.some(w => w.blocks.some(b => b.items.some(i => i.ex === id))); if (used) return toast('Remove it from your workouts first'); if (confirm(`Delete “${e.name}”?`)) { set({ exercises: d.exercises.filter(x => x.id !== id) }); go('/train'); } }}>Delete exercise</button></>}
  </Page>;
}
export function ExerciseForm({ id }: { id?: string }) {
  const old = id ? exById(id) : undefined;
  const [name, setN] = useState(old?.name ?? ''), [cat, setC] = useState<Cat>(old?.cat ?? 'pull'), [mode, setM] = useState<Exercise['mode']>(old?.mode ?? 'reps'), [load, setL] = useState<Exercise['load']>(old?.load ?? 'external'), [sides, setS] = useState(old?.sides ? 'yes' : 'no'), [hard, setH] = useState(old?.hardFingers ? 'yes' : 'no'), [how, setHow] = useState(old?.steps.join('\n') ?? '');
  const save = () => { const e: Exercise = { id: old?.id ?? uid(), name: name.trim(), cat, equip: [], muscles: old?.muscles ?? [], steps: how.split('\n').map(s => s.trim()).filter(Boolean), mistakes: [], evidence: 'coaching', refs: [], load, mode, sides: sides === 'yes', hardFingers: hard === 'yes', custom: true };
    if (!e.steps.length) e.steps = ['Add your own instructions by editing this exercise.']; const l = get().exercises; set({ exercises: old ? l.map(x => (x.id === e.id ? e : x)) : [...l, e] }); toast('Exercise saved'); location.replace('#/exercise/' + e.id); };
  return <Page title={old ? 'Edit exercise' : 'New exercise'} onBack="/train"><label class="field"><span class="label">Name</span><Text value={name} onText={setN} maxLength={60} /></label>
    <label class="field"><span class="label">Group</span><select value={cat} onChange={e => setC(e.currentTarget.value as Cat)}>{Object.entries(CAT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
    <Field label="Measured in"><Seg label="Measured in" value={mode} onChange={setM} options={[['reps', 'Reps'], ['time', 'Seconds'], ['climb', 'Minutes']]} /></Field>
    <Field label="Weight"><Seg label="Weight" value={load} onChange={setL} options={[['external', 'Weight'], ['added', 'Added to body'], ['none', 'None']]} /></Field>
    <Field label="One side at a time"><Seg label="One side at a time" value={sides} onChange={setS} options={[['no', 'No'], ['yes', 'Yes']]} /></Field>
    <Field label="Hard on your fingers" hint="The plan then keeps a rest day after it."><Seg label="Hard on your fingers" value={hard} onChange={setH} options={[['no', 'No'], ['yes', 'Yes']]} /></Field>
    <label class="field"><span class="label">Instructions, one step per line</span><textarea rows={4} value={how} onInput={e => setHow(e.currentTarget.value)} /></label><button class="btn big" disabled={!name.trim()} onClick={save}>Save exercise</button></Page>;
}
export function Builder({ id }: { id: string }) {
  const old = id === 'new' ? undefined : get().workouts.find(w => w.id === id);
  const [w, setW] = useState<Workout>(() => (old ? structuredClone(old) : { id: uid(), name: '', tape: 'body', place: 'any', summary: '', blocks: [{ title: 'Main', items: [] }], custom: true }));
  const [pick, setPick] = useState<number | null>(null), [sel, setSel] = useState<string[]>([]), [adv, setAdv] = useState(!!old), [edit, setEdit] = useState<[number, number] | null>(null), [q, setQ] = useState('');
  const blocks = (f: (b: Block[]) => void) => { const c = structuredClone(w); f(c.blocks); setW(c); };
  const it = edit && w.blocks[edit[0]]?.items[edit[1]], patch = (p: Partial<Item>) => blocks(b => Object.assign(b[edit![0]].items[edit![1]], p));
  const move = (b: number, i: number, by: number) => blocks(bs => { const l = bs[b].items, j = i + by; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; });
  const n = w.blocks.reduce((s, b) => s + b.items.length, 0);
  const save = () => { const c = { ...w, name: w.name.trim(), blocks: w.blocks.filter(b => b.items.length) }, l = get().workouts; set({ workouts: l.some(x => x.id === c.id) ? l.map(x => (x.id === c.id ? c : x)) : [...l, c] }); toast('Workout saved'); location.replace('#/workout/' + c.id); };
  return <Page title={old ? 'Edit workout' : 'New workout'} onBack="/train" sub={n ? `About ${workoutMinutes(w)} minutes` : undefined}>
    <label class="field"><span class="label">Name</span><Text value={w.name} onText={name => setW({ ...w, name })} maxLength={60} /></label>
    {!adv && <button class="link" onClick={() => setAdv(true)}>Set type, place and sections</button>}
    {adv && <><label class="field"><span class="label">Type</span><select value={w.tape} onChange={e => setW({ ...w, tape: e.currentTarget.value as Tape })}>{Object.entries(TAPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
    <Field label="Where"><Seg label="Where" value={w.place} onChange={place => setW({ ...w, place })} options={[['gym', 'Gym'], ['home', 'Home'], ['any', 'Both']]} /></Field></>}
    {w.blocks.map((b, x) => <section key={x} class="bblock">{(adv || w.blocks.length > 1) && <div class="bhead"><Text value={b.title} aria-label="Section name" onText={t => blocks(bs => { bs[x].title = t; })} />{w.blocks.length > 1 && <button class="icon-btn" aria-label={`Delete section ${b.title}`} onClick={() => blocks(bs => { bs.splice(x, 1); })}><Icon n="trash" /></button>}</div>}
      <div class="list">{b.items.map((i, y) => <div class="bitem" key={y}><button class="grow" onClick={() => setEdit([x, y])}><b>{exName(i.ex)}</b><small>{itemTarget(i)}{i.rest ? `, ${i.rest}s rest` : ''}</small></button><button class="icon-btn" aria-label={`Move ${exName(i.ex)} up`} disabled={!y} onClick={() => move(x, y, -1)}><Icon n="up" /></button><button class="icon-btn" aria-label={`Move ${exName(i.ex)} down`} disabled={y === b.items.length - 1} onClick={() => move(x, y, 1)}><Icon n="down" /></button></div>)}</div>
      <button class="btn ghost" onClick={() => { setSel([]); setPick(x); }}>Add exercises</button></section>)}
    {adv && <button class="link" onClick={() => blocks(b => { b.push({ title: `Section ${b.length + 1}`, items: [] }); })}>Add a section</button>}
    <button class="btn big" disabled={!w.name.trim() || !n} onClick={save}>Save workout</button>{(!w.name.trim() || !n) && <p class="dim">Give it a name and add at least one exercise.</p>}
    {pick !== null && <Sheet title="Add exercises" onClose={() => { setPick(null); setQ(''); }}><Text type="search" value={q} onText={setQ} placeholder="Search exercises" aria-label="Search exercises" />{(Object.keys(CAT_LABEL) as Cat[]).map(c => { const l = allExercises().filter(e => e.cat === c && e.name.toLowerCase().includes(q.toLowerCase())); return l.length > 0 && <div key={c}><h3>{CAT_LABEL[c]}</h3>{l.map(e => <Row key={e.id} left={<span class="thumb"><Figure id={e.id} /></span>} title={e.name} right={sel.includes(e.id) ? <Icon n="check" /> : null} onClick={() => setSel(sel.includes(e.id) ? sel.filter(z => z !== e.id) : [...sel, e.id])} />)}</div>; })}<div class="sheet-go"><button class="btn big" disabled={!sel.length} onClick={() => { blocks(b => { b[pick].items.push(...sel.map(defaultItem)); }); setPick(null); setQ(''); }}>{sel.length ? `Add ${sel.length} ${sel.length === 1 ? 'exercise' : 'exercises'}` : 'Choose exercises'}</button></div></Sheet>}
    {it && <Sheet title={exName(it.ex)} onClose={() => setEdit(null)}><ItemEditor it={it} patch={patch} /><button class="btn big" onClick={() => setEdit(null)}>Done</button><button class="btn danger" onClick={() => { const [x, y] = edit!; setEdit(null); blocks(b => { b[x].items.splice(y, 1); }); }}>Remove from workout</button></Sheet>}
  </Page>;
}
function ItemEditor({ it, patch }: { it: Item; patch: (p: Partial<Item>) => void }) {
  const e = exById(it.ex);
  if (it.mode === 'climb' && !e?.custom) return <><Field label="Rounds"><Stepper label="Rounds" value={it.sets} min={1} max={20} onChange={sets => patch({ sets, rest: sets > 1 ? it.rest || 240 : it.rest })} /></Field>
    {it.every ? <><Field label="Problems per round"><Stepper label="Problems per round" value={it.reps![1]} min={1} max={40} onChange={v => patch({ reps: [v, v] })} /></Field><Field label="A new problem every"><Stepper label="Seconds per problem" value={it.every} min={20} max={600} step={10} unit="s" onChange={every => patch({ every })} /></Field></>
      : <Field label={it.sets > 1 ? 'Minutes per round, roughly' : 'Minutes'}><Stepper label="Minutes" value={it.minutes} min={1} max={240} step={it.sets > 1 ? 1 : 5} onChange={minutes => patch({ minutes })} /></Field>}
    {it.sets > 1 && <Field label="Rest between rounds"><Stepper label="Rest" value={it.rest} min={0} max={1800} step={30} unit="s" onChange={rest => patch({ rest })} /></Field>}
    <label class="field"><span class="label">Note</span><Text value={it.note ?? ''} onText={note => patch({ note: note || undefined })} /></label></>;
  if (it.mode === 'climb' || it.mode === 'grippy') return <><Field label="Minutes"><Stepper label="Minutes" value={it.minutes} min={1} max={240} step={5} onChange={minutes => patch({ minutes })} /></Field><label class="field"><span class="label">Note</span><Text value={it.note ?? ''} onText={note => patch({ note: note || undefined })} /></label></>;
  return <><Field label="Sets"><Stepper label="Sets" value={it.sets} min={1} max={30} onChange={sets => patch({ sets })} /></Field>
    {it.mode === 'reps' && <><Field label="Reps from"><Stepper label="Lowest reps" value={it.reps![0]} min={1} max={100} onChange={v => patch({ reps: [v, Math.max(v, it.reps![1])] })} /></Field><Field label="Reps to"><Stepper label="Highest reps" value={it.reps![1]} min={1} max={100} onChange={v => patch({ reps: [Math.min(v, it.reps![0]), v] })} /></Field></>}
    {it.mode === 'repeater' && <><Field label="Hangs per set"><Stepper label="Hangs per set" value={it.reps![1]} min={1} max={40} onChange={v => patch({ reps: [v, v] })} /></Field><Field label="Pause between hangs"><Stepper label="Pause between hangs" value={it.off} min={1} max={60} unit="s" onChange={off => patch({ off })} /></Field></>}
    {it.mode !== 'reps' && <Field label={e?.sides ? 'Seconds per side' : 'Seconds'}><Stepper label="Seconds" value={it.work} min={3} max={600} step={it.work! >= 30 ? 5 : 1} unit="s" onChange={work => patch({ work })} /></Field>}
    <Field label="Rest after each set"><Stepper label="Rest" value={it.rest} min={0} max={900} step={15} unit="s" onChange={rest => patch({ rest })} /></Field>
    {e?.max && <Field label="Load" hint="A percentage calculates the weight from your tests."><Seg label="Load" value={it.pct ? 'pct' : 'free'} onChange={v => patch({ pct: v === 'pct' ? 0.8 : undefined })} options={[['free', 'Choose myself'], ['pct', '% of max']]} />{it.pct && <Stepper label="Percent of max" value={Math.round(it.pct * 100)} min={30} max={100} step={1} unit="%" onChange={v => patch({ pct: v / 100 })} />}</Field>}
    <label class="field"><span class="label">Note</span><Text value={it.note ?? ''} onText={note => patch({ note: note || undefined })} /></label></>;
}
export type { Equip };
export { Chips };
