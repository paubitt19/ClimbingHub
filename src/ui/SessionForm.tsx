import { useState } from 'preact/hooks';
import type { ClimbKind, Limiter, SessionLog, Tape } from '../types';
import { KIND_LABEL, french, gradeIndex, gradesFor, isRope } from '../data/grades';
import { EXERCISES } from '../data/exercises';
import { get, set } from '../lib/store';
import { isClosed, key } from '../lib/plan';
import { iso, parse, uid } from '../lib/date';
import { Chips, Effort, Field, Icon, Row, Seg, Sheet, Stepper, TAPE, Text, go, toast } from './bits';
import { ClimbForm } from './Climbs';

export const LIMITS: Record<Limiter, string> = { fingers: 'Fingers', pull: 'Pulling', pump: 'Pump', technique: 'Technique', head: 'Head', skin: 'Skin', tired: 'Tired' };
const KINDS: [ClimbKind, string][] = [['boulder', 'Boulder'], ['kilter', 'Kilter'], ['lead', 'Lead'], ['toprope', 'Top rope']];
export const climbingTitle = (k: ClimbKind[]) => (k.length === 1 ? { boulder: 'Bouldering', kilter: 'Kilter Board', lead: 'Lead climbing', toprope: 'Top-rope climbing' }[k[0]] : k.length ? k.map((x, i) => (i ? KIND_LABEL[x].toLowerCase() : KIND_LABEL[x])).join(' and ') : 'Climbing');
const METHODS = EXERCISES.filter(e => (e.cat === 'climb' || e.cat === 'drill') && e.id !== 'freeclimb').map(e => [e.id, e.name] as [string, string]);
const at = (day: string) => (day === iso() ? Date.now() : parse(day).getTime() + 18 * 36e5);

/** The single place to add something to the log. */
export function LogSheet({ date, onClose }: { date?: string; onClose: () => void }) {
  const [v, setV] = useState<'' | 'session' | 'climb' | 'other'>('');
  if (v === 'session') return <SessionForm date={date} onClose={onClose} />;
  if (v === 'climb') return <ClimbForm date={date} onClose={onClose} />;
  if (v === 'other') return <ActivityForm date={date} onClose={onClose} />;
  return <Sheet title="Log" onClose={onClose}><div class="list">
    <Row title="Climbing session" sub="Time, effort and roughly how much you climbed" onClick={() => setV('session')} />
    <Row title="Single climb" sub="Grade, result and tries" onClick={() => setV('climb')} />
    <Row title="Grippy screenshots" sub="Reads the numbers for you to check" onClick={() => go('/grippy')} />
    <Row title="Something else" sub="Pilates, a class, a run or a video" onClick={() => setV('other')} />
  </div></Sheet>;
}
function GradePick({ kind, value, onChange }: { kind: ClimbKind; value?: string; onChange: (g?: string) => void }) {
  const l = gradesFor(kind), i = value ? l.indexOf(value) : -1, start = [...get().climbs].reverse().find(c => isRope(c.kind) === isRope(kind))?.grade ?? (isRope(kind) ? '6+' : '6A');
  const step = (n: number) => onChange(value ? l[Math.min(l.length - 1, Math.max(0, i + n))] : l.includes(start) ? start : l[8]);
  return <div class="grade small"><button aria-label="Lower grade" onClick={() => step(-1)}><Icon n="minus" /></button><div aria-live="polite"><b>{value ?? '–'}</b><small>{value ? (isRope(kind) ? `UIAA, about French ${french(value)}` : 'Font') : 'Not set'}</small></div><button aria-label="Higher grade" onClick={() => step(1)}><Icon n="plus" /></button></div>;
}
export function SessionForm({ date, edit, onClose }: { date?: string; edit?: SessionLog; onClose: () => void }) {
  const d = get(), day0 = edit?.date ?? date ?? iso(), last = [...d.sessions].reverse().find(s => s.climbing), c0 = edit?.climbing;
  const logged = d.climbs.filter(c => c.date === day0), best = (rope: boolean) => logged.filter(c => isRope(c.kind) === rope && c.result !== 'attempt').sort((a, b) => gradeIndex(b.kind, b.grade) - gradeIndex(a.kind, a.grade))[0]?.grade;
  const [kinds, setK] = useState<ClimbKind[]>(c0?.kinds ?? (logged.length ? [...new Set(logged.map(c => c.kind))] : last?.climbing?.kinds ?? ['boulder']));
  const [min, setMin] = useState(edit?.minutes ?? last?.minutes ?? 90), [effort, setE] = useState(edit?.effort), [n, setN] = useState<number | undefined>(c0 ? c0.climbs : logged.length || undefined);
  const [boulder, setB] = useState(c0 ? c0.boulder : best(false)), [rope, setR] = useState(c0 ? c0.rope : best(true)), [metres, setM] = useState(c0?.metres), [energy, setEn] = useState(c0?.energy ? String(c0.energy) : ''), [limits, setL] = useState<Limiter[]>(c0?.limits ?? []);
  const [methods, setMe] = useState<string[]>(c0?.methods ?? []), [pain, setP] = useState(String(edit?.pain ?? 0)), [notes, setO] = useState(edit?.notes ?? ''), [day, setD] = useState(day0), [more, setMore] = useState(!!edit);
  const p = d.plan, bonus = !edit && !d.settings.goals && p && !p.finished && !isClosed(p, 'C') && day >= p.weekStart, [asC, setC] = useState(false);
  const ropes = kinds.some(isRope), walls = kinds.some(k => !isRope(k));
  const save = () => {
    const climbing = { kinds, climbs: n, metres, boulder: walls ? boulder : undefined, rope: ropes ? rope : undefined, energy: energy ? (+energy as 1 | 2 | 3) : undefined, limits: limits.length ? limits : undefined, methods: methods.length ? methods : undefined };
    const slot = asC && bonus ? { slot: 'C', week: p!.week, cycle: p!.cycle } : {};
    const s: SessionLog = { ...(edit ?? { id: uid(), start: at(day), entries: [] }), ...slot, date: day, start: edit && edit.date === day ? edit.start : at(day), minutes: min, title: climbingTitle(kinds), tape: ropes && !walls ? 'endurance' : 'power', effort, pain: +pain || undefined, notes: notes.trim() || undefined, climbing };
    const cur = get(); void set({ sessions: edit ? cur.sessions.map(x => (x.id === s.id ? s : x)) : [...cur.sessions, s], plan: slot.slot ? { ...p!, done: { ...p!.done, [key(p!.week, 'C')]: day } } : cur.plan }); toast('Session saved'); onClose();
  };
  return <Sheet title={edit ? 'Edit session' : 'Climbing session'} onClose={onClose}>
    <Chips label="What did you climb?" all={KINDS} value={kinds} onChange={setK} />
    <Field label="Time at the wall"><Stepper label="Minutes" value={min} min={5} max={480} step={15} unit="min" onChange={setMin} /></Field>
    <Effort value={effort} onChange={setE} label="How hard did you go?" />
    <Field label={ropes && !walls ? 'Routes climbed, roughly' : 'Climbs, roughly'}><Stepper label="Number of climbs" value={n} min={0} max={300} onChange={v => setN(v || undefined)} /></Field>
    {walls && <Field label="Hardest boulder sent"><GradePick kind="boulder" value={boulder} onChange={setB} /></Field>}{ropes && <Field label="Hardest route sent"><GradePick kind="lead" value={rope} onChange={setR} /></Field>}
    {more ? <><Field label="Metres climbed" hint="Number of routes times the wall height is close enough."><Stepper label="Metres" value={metres} min={0} max={5000} step={10} unit="m" onChange={v => setM(v || undefined)} /></Field>
      <Field label="Energy before you started"><Seg label="Energy" value={energy} onChange={setEn} options={[['1', 'Low'], ['2', 'Normal'], ['3', 'High']]} /></Field>
      <Field label="What held you back?"><Chips label="What held you back?" all={Object.entries(LIMITS) as [Limiter, string][]} value={limits} onChange={setL} /></Field>
      <details class="raw" open={methods.length > 0}><summary>Drills and methods{methods.length ? ` (${methods.length})` : ''}</summary><Chips label="Drills and methods" all={METHODS} value={methods} onChange={setMe} /></details>
      <Field label="Finger pain"><Seg label="Finger pain" value={pain} onChange={setP} options={[['0', 'None'], ['1', 'Slight'], ['2', 'Clear']]} /></Field>
      <label class="field"><span class="label">Notes</span><textarea rows={3} value={notes} onInput={e => setO(e.currentTarget.value)} /></label><label class="field"><span class="label">Date</span><input type="date" value={day} max={iso()} onInput={e => e.currentTarget.value && setD(e.currentTarget.value)} /></label></> : <button class="link" onClick={() => setMore(true)}>Add metres, drills, pain, notes or another date</button>}
    {bonus && <label class="check"><input type="checkbox" checked={asC} onChange={e => setC(e.currentTarget.checked)} /><span>Count it as this week’s bonus session in the plan</span></label>}
    <div class="sheet-go"><button class="btn big" disabled={!kinds.length || !day} onClick={save}>Save session</button></div>
  </Sheet>;
}
/** Anything without its own workout: a class, a run, or a video that was followed. */
export function ActivityForm({ date, video, edit, onClose }: { date?: string; video?: { id: string; title: string; minutes?: number; tape: Tape }; edit?: SessionLog; onClose: () => void }) {
  const [title, setT] = useState(edit?.title ?? video?.title ?? ''), [tape, setTape] = useState<Tape>(edit?.tape ?? video?.tape ?? 'flex'), [min, setM] = useState(edit?.minutes ?? video?.minutes ?? 30), [effort, setE] = useState(edit?.effort), [notes, setN] = useState(edit?.notes ?? ''), [day, setD] = useState(edit?.date ?? date ?? iso());
  const save = () => { const s: SessionLog = { ...(edit ?? { id: uid(), entries: [], video: video?.id }), date: day, start: edit && edit.date === day ? edit.start : at(day), minutes: min, title: title.trim(), tape, effort, notes: notes.trim() || undefined }, l = get().sessions; void set({ sessions: edit ? l.map(x => (x.id === s.id ? s : x)) : [...l, s] }); toast('Session saved'); onClose(); };
  return <Sheet title={video ? 'Log this video' : edit ? 'Edit session' : 'Something else'} onClose={onClose}>
    <label class="field"><span class="label">Name</span><Text value={title} onText={setT} maxLength={90} placeholder="For example Pilates class" /></label>
    <Field label="Counts as"><Seg label="Counts as" value={tape} onChange={setTape} options={(['flex', 'body', 'easy'] as Tape[]).map(t => [t, TAPE[t]] as [Tape, string])} /></Field>
    <Field label="Duration"><Stepper label="Minutes" value={min} min={1} max={480} step={5} unit="min" onChange={setM} /></Field><Effort value={effort} onChange={setE} />
    <label class="field"><span class="label">Notes</span><Text value={notes} onText={setN} /></label><label class="field"><span class="label">Date</span><input type="date" value={day} max={iso()} onInput={e => e.currentTarget.value && setD(e.currentTarget.value)} /></label>
    <button class="btn big" disabled={!title.trim()} onClick={save}>Save session</button></Sheet>;
}
