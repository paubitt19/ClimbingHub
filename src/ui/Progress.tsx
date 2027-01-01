import { useState } from 'preact/hooks';
import type { ClimbKind, Limiter, MaxKey, TestKey, TestLog } from '../types';
import { set, useStore } from '../lib/store';
import { currentMax, e1rm, est10, isHold, maxHistory, usesBody } from '../lib/loads';
import { climbMinutes, hardSets, kindsOf, load, stretchMinutes, weeksBack } from '../lib/stats';
import { addDays, iso, nice, parse, uid } from '../lib/date';
import { KIND_LABEL, gradesFor } from '../data/grades';
import { TARGETS } from '../data/exercises';
import { Columns, DataTable, HBars, LineChart } from './Charts';
import { Figure } from './Figure';
import { LIMITS } from './SessionForm';
import { Field, Page, Row, Seg, Sheet, Stepper, go, toast } from './bits';

const LIFT: Record<MaxKey, [string, string]> = { hang: ['Finger strength', 'Best 10-second hang, body weight included'], pullup: ['Pull-up', 'Estimated one-rep max, body weight included'], pinch: ['Pinch', 'Best 10-second pinch lift, one hand'], bench: ['Bench press', 'Estimated one-rep max'] };
const r1 = (n: number) => Math.round(n * 10) / 10;
export function Progress() {
  const d = useStore(), today = iso(), [lift, setLift] = useState<MaxKey>('hang'), [kind, setKind] = useState<ClimbKind>('boulder'), [range, setRange] = useState<'90' | '365' | 'all'>('all');
  const bw = d.settings.bodyweight, weeks = weeksBack(today, 10), hist = maxHistory(lift, d.tests, d.sessions, bw);
  const wk = weeks.map(w => { const s = d.sessions.filter(x => x.date >= w.from && x.date <= w.to), f = s.filter(x => x.tape === 'flex').length; return { label: nice(w.from, { day: 'numeric', month: 'numeric' }), full: `Week of ${nice(w.from, { day: 'numeric', month: 'short' })}`, a: s.length - f, b: f }; });
  const from = range === 'all' ? '0' : addDays(today, -+range), cl = d.climbs.filter(c => c.kind === kind && c.date >= from && c.result !== 'attempt');
  const pyr = gradesFor(kind).map(g => ({ label: g, v: cl.filter(c => c.grade === g && c.result === 'send').length, b: cl.filter(c => c.grade === g && c.result === 'flash').length })).filter(r => r.v + (r.b ?? 0) > 0).slice(-8).reverse();
  const sets = hardSets(d.sessions, addDays(today, -6), today), st = stretchMinutes(d.sessions, addDays(today, -27), today);
  const cur = currentMax(lift, d.tests, d.sessions, bw);
  const m4 = d.sessions.filter(s => s.date >= addDays(today, -27) && s.date <= today), climbs4 = m4.filter(s => kindsOf(s).climb), rated = m4.filter(s => s.effort), loads = weeks.map((w, i) => ({ label: wk[i].label, full: wk[i].full, a: d.sessions.filter(s => s.date >= w.from && s.date <= w.to).reduce((n, s) => n + load(s), 0) }));
  const limits = (Object.keys(LIMITS) as Limiter[]).map(k => ({ label: LIMITS[k], v: d.sessions.filter(s => s.date >= addDays(today, -90) && s.climbing?.limits?.includes(k)).length })).filter(x => x.v).sort((a, b) => b.v - a.v);
  if (!d.sessions.length && !d.climbs.length && !d.tests.length) return <Page title="Progress"><div class="empty"><p>Your charts appear here after your first workout, climb or test.</p><button class="btn" onClick={() => go(d.settings.goals || !d.plan ? '/train' : '/')}>{d.settings.goals || !d.plan ? 'Choose a workout' : 'Go to today’s session'}</button><button class="btn ghost" onClick={() => go('/tests')}>Enter known test results</button></div></Page>;
  return <Page title="Progress" action={<button class="btn small" onClick={() => go('/tests')}>Tests</button>}>
    <section><h2>Last four weeks</h2><div class="facts">{([[m4.length, m4.length === 1 ? 'session' : 'sessions'], [`${r1(climbs4.reduce((n, s) => n + climbMinutes(s), 0) / 60)} h`, 'climbing'], [rated.length ? r1(rated.reduce((n, s) => n + s.effort!, 0) / rated.length) : '–', 'average effort']] as [string | number, string][]).map(([v, t]) => <div key={t}><b>{v}</b><span>{t}</span></div>)}</div></section>
    <section><h2>Strength</h2><Seg label="Lift" value={lift} onChange={setLift} options={[['hang', 'Fingers'], ['pullup', 'Pull-up'], ['pinch', 'Pinch'], ['bench', 'Bench']]} /><p class="dim">{LIFT[lift][1]}.{usesBody(lift) && bw && cur ? ` That is ${Math.round((cur / bw) * 100)}% of your body weight.` : ''}</p>
      {hist.length ? <><LineChart label={LIFT[lift][0]} unit="kg" data={hist.map(h => ({ date: h.date, t: h.t, v: r1(h.value), note: h.test ? 'test' : 'from training' }))} /><DataTable head={['Date', 'kg', 'Source']} rows={hist.map(h => [nice(h.date), r1(h.value), h.test ? 'Test' : 'Training']).reverse()} /></> : <p class="empty">No {LIFT[lift][0].toLowerCase()} data yet. The test week fills this in.</p>}</section>
    <section><h2>Climbs by grade</h2><Seg label="Type of climbing" value={kind} onChange={setKind} options={[['boulder', 'Boulder'], ['kilter', 'Kilter'], ['lead', 'Lead'], ['toprope', 'Top rope']]} />
      <Seg label="Period" value={range} onChange={setRange} options={[['90', '3 months'], ['365', '1 year'], ['all', 'All time']]} />{pyr.length ? <><div class="chart-read"><span class="key"><i class="k1" />Sent</span><span class="key"><i class="k2" />Flash</span></div><HBars unit="" rows={pyr} /></> : <p class="empty">No sent {KIND_LABEL[kind].toLowerCase()} climbs in this period.</p>}</section>
    <section><h2>Sessions per week</h2><Columns label="Sessions per week" names={['Training', 'Stretching']} unit="" rows={wk} /><DataTable head={['Week of', 'Training', 'Stretching']} rows={wk.map(w => [w.label, w.a, w.b]).reverse()} /></section>
    {loads.some(l => l.a) && <section><h2>Training load per week</h2><p class="dim">Effort times minutes of every session you rated. Useful to see sudden jumps against your own past weeks. <a href="#/evidence">How reliable is it?</a></p><Columns label="Training load per week" names={['Load']} unit="" rows={loads} /><DataTable head={['Week of', 'Load']} rows={loads.map(l => [l.label, l.a]).reverse()} /></section>}
    {limits.length > 0 && <section><h2>What held you back</h2><p class="dim">Number of climbing sessions in the last three months.</p><HBars unit="" rows={limits} /></section>}
    <section><h2>Upper-body sets, last 7 days</h2><p class="dim">More weekly sets tend to build more muscle. Climbing adds pulling work that is not counted here.</p>{Object.keys(sets).length ? <HBars unit="" rows={['back', 'chest', 'shoulders', 'rear shoulder', 'biceps', 'triceps', 'fingers', 'pinch', 'core'].filter(m => sets[m]).map(m => ({ label: m[0].toUpperCase() + m.slice(1), v: sets[m] }))} /> : <p class="empty">No strength sets in the last 7 days.</p>}</section>
    <section><h2>Stretching, weekly average</h2><p class="dim">Average over the last four weeks. The marker is 10 minutes.</p><HBars unit=" min" goal={10} max={12} rows={TARGETS.map(t => ({ label: t.label, v: r1(st[t.area] / 4) }))} /></section>
    <BodyWeight />
  </Page>;
}
function BodyWeight() {
  const d = useStore(), [open, setOpen] = useState(false), [v, setV] = useState<number | undefined>(d.settings.bodyweight ?? undefined), data = [...d.body].sort((a, b) => a.date.localeCompare(b.date));
  return <section><div class="h-row"><h2>Body weight</h2><button class="link" onClick={() => setOpen(true)}>Update</button></div>{data.length > 1 ? <LineChart label="Body weight" unit="kg" data={data.map(b => ({ date: b.date, t: parse(b.date).getTime(), v: b.kg }))} /> : <p class="dim">{d.settings.bodyweight ? `${d.settings.bodyweight} kg. ` : ''}Used to calculate hang and pull-up loads. Update it every few weeks.</p>}
    {open && <Sheet title="Body weight" onClose={() => setOpen(false)}><Stepper label="Body weight" value={v} min={30} max={200} step={0.5} unit="kg" onChange={setV} /><button class="btn big" disabled={!v} onClick={() => { saveWeight(v!); setOpen(false); }}>Save weight</button></Sheet>}</section>;
}
import { get } from '../lib/store';
export function saveWeight(kg: number) { const d = get(), t = iso(); set({ settings: { ...d.settings, bodyweight: kg }, body: [...d.body.filter(b => b.date !== t), { id: uid(), date: t, kg }] }); toast('Body weight saved'); }

interface T { key: TestKey; name: string; unit: string; fig: string; how: string[]; lower?: boolean }
export const TESTS: T[] = [
  { key: 'hang', name: 'Max hang, 10 seconds', unit: 'kg total', fig: 'maxhang', how: ['Warm up fully, including the finger ramp-up.', 'Use the same edge and half crimp every time.', 'Add weight until 10 seconds is your clean limit. Rest for 3 minutes between tries.'] },
  { key: 'pullup', name: 'Weighted pull-up', unit: 'kg estimated max', fig: 'wpullup', how: ['Work up to a hard set of 3–5 clean reps.', 'Start from straight arms, chin over the bar.', 'The app estimates your one-rep max.'] },
  { key: 'pinch', name: 'Pinch lift, 10 seconds', unit: 'kg per hand', fig: 'pinchlift', how: ['Use the same block width every time.', 'Add weight until 10 seconds is your clean limit.', 'Record your weaker hand.'] },
  { key: 'bench', name: 'Bench press', unit: 'kg estimated max', fig: 'bench', how: ['Work up to a hard set of 4–6 clean reps.', 'Use safety bars or a spotter.', 'The app estimates your one-rep max.'] },
  { key: 'endurance', name: 'Repeaters 7:3 to failure', unit: 'hangs', fig: 'repeater', how: ['Use about 60% of your max hang, and the same load at each retest.', 'Hang for 7 seconds, rest for 3 seconds, until you cannot finish a hang.', 'Count the completed hangs.'] },
  { key: 'side', name: 'Side split, height of hips', unit: 'cm', fig: 'sidesplit', lower: true, how: ['Warm up and use a support for your hands.', 'Slide into your widest comfortable side split.', 'Measure from the floor to your crotch. Lower is better.'] },
  { key: 'frontL', name: 'Front split, left leg forward', unit: 'cm', fig: 'frontsplit', lower: true, how: ['Warm up and use a support for your hands.', 'Keep your hips facing forward.', 'Measure from the floor to your crotch. Lower is better.'] },
  { key: 'frontR', name: 'Front split, right leg forward', unit: 'cm', fig: 'frontsplit', lower: true, how: ['Warm up and use a support for your hands.', 'Keep your hips facing forward.', 'Measure from the floor to your crotch. Lower is better.'] },
  { key: 'pancake', name: 'Pancake, forehead to floor', unit: 'cm', fig: 'pancake', lower: true, how: ['Sit in a comfortable straddle and note its width.', 'Lean forward with a long back.', 'Measure from your forehead to the floor. Lower is better.'] },
  { key: 'stepL', name: 'High step, left foot', unit: 'cm', fig: 'highstep', how: ['Stand facing a wall, close to it, hands on the wall.', 'Lift your left foot to the side of your body as high as you can and touch the wall.', 'Measure from the floor to your foot.'] },
  { key: 'stepR', name: 'High step, right foot', unit: 'cm', fig: 'highstep', how: ['Stand facing a wall, close to it, hands on the wall.', 'Lift your right foot to the side of your body as high as you can and touch the wall.', 'Measure from the floor to your foot.'] },
];
export function TestsPage() {
  const d = useStore(), [open, setOpen] = useState<T | null>(null);
  const row = (t: T) => { const h = d.tests.filter(x => x.key === t.key).sort((a, b) => a.t - b.t), l = h.at(-1), f = h[0], df = l && f && h.length > 1 ? r1(l.value - f.value) : null; return <Row key={t.key} left={<span class="thumb"><Figure id={t.fig} /></span>} title={t.name} sub={l ? `${l.value} ${t.unit}, ${nice(l.date, { day: 'numeric', month: 'short' })}${df ? `, ${df > 0 ? '+' : '−'}${Math.abs(df)} since the first test` : ''}` : 'Not tested yet'} onClick={() => setOpen(t)} />; };
  return <Page title="Tests" onBack="/progress"><p>Test at the start and end of the plan. Use the same time of day, warm-up and set-up so the numbers are comparable.</p><h2>Flexibility</h2><p class="dim">About 10 minutes at home, after a warm-up. All you need is a tape measure.</p><div class="list">{TESTS.slice(5).map(row)}</div><h2>Strength</h2><p class="dim">The two test days in the plan fill these in. You can also enter results yourself.</p><div class="list">{TESTS.slice(0, 5).map(row)}</div>{open && <TestSheet t={open} onClose={() => setOpen(null)} />}</Page>;
}
function TestSheet({ t, onClose }: { t: T; onClose: () => void }) {
  const d = useStore(), h = d.tests.filter(x => x.key === t.key).sort((a, b) => a.t - b.t), l = h.at(-1), k = t.key as MaxKey, isLift = ['hang', 'pullup', 'pinch', 'bench'].includes(t.key), body = isLift && usesBody(k), hold = isLift && isHold(k), bw = d.settings.bodyweight;
  const [w, setW] = useState<number | undefined>(body ? 0 : undefined), [n, setN] = useState(hold ? 10 : k === 'bench' ? 5 : 3), [v, setV] = useState<number | undefined>(l?.value);
  const val = isLift ? (w === undefined || (body && !bw) ? undefined : r1(hold ? (n >= 10 ? (body ? bw! + w : w) : est10(body ? bw! + w : w, n, 0)) : e1rm(body ? bw! + w : w, n, 1))) : v;
  const save = () => { const x: TestLog = { id: uid(), date: iso(), t: Date.now(), key: t.key, value: val!, detail: isLift ? `${n} ${hold ? 's' : 'reps'} at ${w} kg` : undefined }; set({ tests: [...d.tests, x] }); toast('Test saved'); onClose(); };
  return <Sheet title={t.name} onClose={onClose}><div class="figs"><Figure id={t.fig} animate /></div><ol>{t.how.map(s => <li key={s}>{s}</li>)}</ol>
    {isLift ? <>{body && !bw && <p class="alert">Enter your body weight in Settings first.</p>}<Field label={body ? 'Added weight (minus for assistance)' : 'Weight'}><Stepper label="Weight" value={w} min={body ? -80 : 0} max={400} step={d.settings.step} unit="kg" onChange={setW} /></Field><Field label={hold ? 'Seconds held' : 'Reps, with one left in reserve'}><Stepper label={hold ? 'Seconds' : 'Reps'} value={n} min={1} max={hold ? 30 : 12} onChange={setN} /></Field>{val !== undefined && <p>Result: <b>{val} {t.unit}</b></p>}</> : <Field label="Result"><Stepper label="Result" value={v} min={0} max={250} step={t.unit === 'cm' ? 0.5 : 1} unit={t.unit} onChange={setV} /></Field>}
    <button class="btn big" disabled={val === undefined || val <= 0 && !t.lower} onClick={save}>Save result</button>
    {h.length > 1 && <LineChart label={t.name} unit={t.unit} data={h.map(x => ({ date: x.date, t: x.t, v: x.value }))} />}
    {h.length > 0 && <><h3>History</h3>{[...h].reverse().map(x => <Row key={x.id} title={`${x.value} ${t.unit}`} sub={[nice(x.date), x.detail].filter(Boolean).join(', ')} right={<button class="link" aria-label={`Delete result from ${nice(x.date)}`} onClick={() => { if (confirm('Delete this result?')) set({ tests: d.tests.filter(q => q.id !== x.id) }); }}>Delete</button>} />)}</>}
  </Sheet>;
}
