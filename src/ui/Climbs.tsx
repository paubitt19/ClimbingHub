import { useState } from 'preact/hooks';
import type { Climb, ClimbKind } from '../types';
import { KIND_LABEL, french, gradeIndex, gradesFor, isRope } from '../data/grades';
import { get, set, useStore } from '../lib/store';
import { iso, relative, uid } from '../lib/date';
import { Icon, Page, Row, Seg, Sheet, Stepper, Text, toast } from './bits';

export const gradeText = (c: Pick<Climb, 'kind' | 'grade'>) => (isRope(c.kind) ? `UIAA ${c.grade} (${french(c.grade)})` : c.grade);
const RES: [Climb['result'], string][] = [['flash', 'Flash'], ['send', 'Sent'], ['attempt', 'Not yet']];
export function ClimbForm({ kind: k0, edit, onClose, date }: { kind?: ClimbKind; edit?: Climb; onClose: () => void; date?: string }) {
  const lastOf = (k: ClimbKind) => [...get().climbs].reverse().find(c => c.kind === k);
  const [kind, setK] = useState<ClimbKind>(edit?.kind ?? k0 ?? 'boulder');
  const def = (k: ClimbKind) => lastOf(k)?.grade ?? (isRope(k) ? '6+' : '6A');
  const [grade, setG] = useState(edit?.grade ?? def(kind)), [result, setR] = useState<Climb['result']>(edit?.result ?? 'send'), [tries, setT] = useState(edit?.tries ?? 2);
  const [angle, setA] = useState(edit?.angle ?? lastOf('kilter')?.angle ?? 40), [name, setN] = useState(edit?.name ?? ''), [note, setO] = useState(edit?.note ?? ''), [day, setD] = useState(edit?.date ?? date ?? iso()), [more, setM] = useState(!!edit);
  const list = gradesFor(kind), gi = Math.max(0, list.indexOf(grade));
  const save = (again: boolean) => {
    const c: Climb = { id: edit?.id ?? uid(), date: day || iso(), t: edit?.t ?? Date.now(), kind, grade, result, tries: result === 'flash' ? 1 : tries, angle: kind === 'kilter' ? angle : undefined, name: name.trim() || undefined, note: note.trim() || undefined };
    const cs = get().climbs; set({ climbs: edit ? cs.map(x => (x.id === edit.id ? c : x)) : [...cs, c] });
    toast(`${gradeText(c)} saved`); if (!again) onClose(); else { setN(''); setO(''); }
  };
  return <Sheet title={edit ? 'Edit climb' : 'Log a climb'} onClose={onClose}>
    <Seg label="Type" value={kind} onChange={k => { setK(k); setG(isRope(k) === isRope(kind) ? grade : def(k)); }} options={[['boulder', 'Boulder'], ['kilter', 'Kilter'], ['lead', 'Lead'], ['toprope', 'Top rope']]} />
    <div class="grade"><button aria-label="Lower grade" disabled={gi === 0} onClick={() => setG(list[gi - 1])}><Icon n="minus" /></button><div aria-live="polite"><b>{grade}</b><small>{isRope(kind) ? `UIAA, about French ${french(grade)}` : 'Font'}</small></div><button aria-label="Higher grade" disabled={gi === list.length - 1} onClick={() => setG(list[gi + 1])}><Icon n="plus" /></button></div>
    <Seg label="Result" value={result} onChange={setR} options={RES} />
    {result !== 'flash' && <div class="field"><span class="label">Tries</span><Stepper label="Tries" value={tries} min={1} max={99} onChange={setT} /></div>}
    {kind === 'kilter' && <div class="field"><span class="label">Angle</span><Stepper label="Angle" value={angle} min={0} max={70} step={5} unit="°" onChange={setA} /></div>}
    {more ? <><label class="field"><span class="label">Name or colour</span><Text value={name} onText={setN} /></label><label class="field"><span class="label">Notes</span><Text value={note} onText={setO} placeholder="Beta, crux, holds" /></label><label class="field"><span class="label">Date</span><input type="date" value={day} max={iso()} onInput={e => setD(e.currentTarget.value)} /></label></> : <button class="link" onClick={() => setM(true)}>Add name, notes or another date</button>}
    <button class="btn big" onClick={() => save(false)}>Save climb</button>{!edit && <button class="btn ghost" onClick={() => save(true)}>Save and log another</button>}
    {edit && <button class="btn danger" onClick={() => { set({ climbs: get().climbs.filter(c => c.id !== edit.id) }); onClose(); toast('Climb deleted'); }}>Delete climb</button>}
  </Sheet>;
}
export const ClimbRow = ({ c, onClick }: { c: Climb; onClick: () => void }) => <Row onClick={onClick} left={<span class={`grade-tag ${c.result}`}>{c.grade}</span>} title={c.name ?? KIND_LABEL[c.kind]} sub={[RES.find(r => r[0] === c.result)![1], c.result !== 'flash' && `${c.tries} ${c.tries === 1 ? 'try' : 'tries'}`, c.angle !== undefined && `${c.angle}°`, c.name && KIND_LABEL[c.kind]].filter(Boolean).join(', ')} />;
export function ClimbsPage() {
  const d = useStore(), [f, setF] = useState<'all' | ClimbKind>('all'), [e, setE] = useState<Climb | null>(null), [add, setAdd] = useState(false), [n, setN] = useState(60);
  const list = d.climbs.filter(c => f === 'all' || c.kind === f).sort((a, b) => b.date.localeCompare(a.date) || b.t - a.t), days = [...new Set(list.slice(0, n).map(c => c.date))];
  const best = (['boulder', 'kilter', 'lead', 'toprope'] as ClimbKind[]).map(k => ({ k, g: d.climbs.filter(c => c.kind === k && c.result !== 'attempt').sort((a, b) => gradeIndex(k, b.grade) - gradeIndex(k, a.grade))[0] })).filter(x => x.g);
  return <Page title="Climbs" onBack="/log" action={<button class="icon-btn solid" aria-label="Log a climb" onClick={() => setAdd(true)}><Icon n="plus" /></button>}>
    {best.length > 0 && <div class="facts">{best.map(b => <div key={b.k}><b>{b.g!.grade}</b><span>Best {KIND_LABEL[b.k].toLowerCase()}</span></div>)}</div>}
    <Seg label="Filter" value={f} onChange={setF} options={[['all', 'All'], ['boulder', 'Boulder'], ['kilter', 'Kilter'], ['lead', 'Lead'], ['toprope', 'Top rope']]} />
    {!list.length && <div class="empty"><p>No climbs here yet. Log your sends and projects to build your grade pyramid.</p><button class="btn" onClick={() => setAdd(true)}>Log a climb</button></div>}
    {days.map(day => <section key={day}><h3>{relative(day)}</h3><div class="list">{list.slice(0, n).filter(c => c.date === day).map(c => <ClimbRow key={c.id} c={c} onClick={() => setE(c)} />)}</div></section>)}
    {list.length > n && <button class="btn ghost" onClick={() => setN(n + 60)}>Show older climbs</button>}
    {add && <ClimbForm kind={f === 'all' ? undefined : f} onClose={() => setAdd(false)} />}{e && <ClimbForm edit={e} onClose={() => setE(null)} />}
  </Page>;
}
