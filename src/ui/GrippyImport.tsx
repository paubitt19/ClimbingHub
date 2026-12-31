import { useEffect, useState } from 'preact/hooks';
import type { GrippyResult, SessionLog } from '../types';
import { group, grippyText, merge, parseGrippy, type GrippyRead } from '../lib/grippy';
import { get, set } from '../lib/store';
import { iso, parse, uid } from '../lib/date';
import { Effort, Field, Page, Seg, Sheet, Stepper, Text, go, toast } from './bits';

interface Shot { url?: string; text: string; read: GrippyRead }
interface Card { shots: number[]; v: GrippyRead; effort?: number; off?: boolean }
const cards = (shots: Shot[], how: 'auto' | 'one' | 'each'): Card[] => (how === 'one' ? [shots.map((_, i) => i)] : how === 'each' ? shots.map((_, i) => [i]) : group(shots.map(s => s.read))).map(ix => ({ shots: ix, v: merge(ix.map(i => shots[i].read)) }));

/** Pick screenshots or paste text, check what was read, then hand the results over. */
function Importer({ single, onSave }: { single?: boolean; onSave: (c: Card[]) => void }) {
  const [shots, setS] = useState<Shot[]>([]), [cs, setC] = useState<Card[]>([]), [how, setH] = useState<'auto' | 'one' | 'each'>(single ? 'one' : 'auto'), [busy, setB] = useState<{ n: number; of: number; part: number } | null>(null), [err, setErr] = useState(''), [paste, setPaste] = useState<string | null>(null);
  useEffect(() => () => shots.forEach(s => s.url && URL.revokeObjectURL(s.url)), []);
  const take = (l: Shot[]) => { const all = [...shots, ...l]; setS(all); setC(cards(all, how)); };
  const read = async (files: File[]) => {
    if (!files.length) return; setErr(''); setB({ n: 0, of: files.length, part: 0 });
    try { const { readImages } = await import('../lib/ocr'), t = await readImages(files, (n, part) => setB({ n, of: files.length, part })); take(t.map((text, i) => ({ text, url: URL.createObjectURL(files[i]), read: parseGrippy(text) }))); }
    catch (e: any) { setErr(navigator.onLine ? `The screenshots could not be read (${e?.message ?? e}). You can paste the text or type the numbers instead.` : 'The text recognition has not been loaded on this phone yet. Go online once, or paste the text.'); }
    finally { setB(null); }
  };
  const up = (i: number, p: Partial<Card>) => setC(cs.map((c, x) => (x === i ? { ...c, ...p } : c))), val = (i: number, p: GrippyRead) => up(i, { v: { ...cs[i].v, ...p } });
  const ready = cs.filter(c => !c.off);
  return <>
    <label class={`btn big file ${busy ? 'busy' : ''}`}>{busy ? 'Reading…' : shots.length ? 'Add more screenshots' : 'Choose screenshots'}<input type="file" accept="image/*" multiple disabled={!!busy} onChange={e => { void read([...(e.currentTarget.files ?? [])]); e.currentTarget.value = ''; }} /></label>
    {busy && <div role="status"><p class="dim">Screenshot {Math.min(busy.n + 1, busy.of)} of {busy.of}. The first time takes longer.</p><div class="t-track"><i style={{ width: `${((busy.n + busy.part) / busy.of) * 100}%` }} /></div></div>}
    {err && <p class="alert">{err}</p>}
    {!busy && paste === null && <button class="link" onClick={() => setPaste('')}>Paste text instead</button>}
    {paste !== null && <><label class="field"><span class="label">Text from the screenshot</span><textarea rows={5} value={paste} onInput={e => setPaste(e.currentTarget.value)} /><small class="dim">In Photos, hold your finger on the text in the screenshot, choose Select All, then Copy.</small></label><button class="btn ghost" disabled={!paste.trim()} onClick={() => { take([{ text: paste, read: parseGrippy(paste) }]); setPaste(null); }}>Read this text</button></>}
    {shots.length > 1 && !single && <Field label="These screenshots show"><Seg label="These screenshots show" value={how} onChange={h => { setH(h); setC(cards(shots, h)); }} options={[['auto', 'Sort for me'], ['one', 'One workout'], ['each', 'One each']]} /></Field>}
    {cs.map((c, i) => <article class="gcard" key={c.shots.join('-')}>
      <div class="gthumbs">{c.shots.map(s => shots[s].url && <a key={s} href={shots[s].url} target="_blank"><img src={shots[s].url} alt={`Screenshot ${s + 1}`} /></a>)}</div>
      <p class="dim">{grippyText(c.v) || c.v.minutes ? 'Compare these numbers with your screenshot.' : 'No numbers were recognised. Type them in here.'}</p>
      <label class="field"><span class="label">Workout</span><Text value={c.v.name ?? ''} onText={name => val(i, { name })} maxLength={60} placeholder="Name in Grippy" /></label>
      {!single && <label class="field"><span class="label">Date</span><input type="date" value={c.v.date ?? iso()} max={iso()} onInput={e => e.currentTarget.value && val(i, { date: e.currentTarget.value })} />{!c.v.date && <small class="dim">No date was found, so today is set.</small>}</label>}
      <Field label="Duration"><Stepper label="Minutes" value={c.v.minutes} min={1} max={240} unit="min" onChange={minutes => val(i, { minutes })} /></Field>
      {([['sets', 'Sets', '', 100, 1], ['hangs', 'Hangs', '', 500, 1], ['hangSec', 'Total hang time', 's', 7200, 5], ['kg', 'Weight', 'kg', 200, 0.5], ['done', 'Completed', '%', 100, 5]] as [keyof GrippyResult, string, string, number, number][]).map(([k, t, u, max, step]) => <Field key={k} label={t}><Stepper label={t} value={c.v[k]} min={k === 'kg' ? -100 : 0} max={max} step={step} unit={u} onChange={x => val(i, { [k]: x })} /></Field>)}
      {!single && <><Effort value={c.effort} onChange={effort => up(i, { effort })} />{cs.length > 1 && <label class="check"><input type="checkbox" checked={!c.off} onChange={e => up(i, { off: !e.currentTarget.checked })} /><span>Save this workout</span></label>}</>}
    </article>)}
    {shots.length > 0 && <details class="raw"><summary>Text that was read</summary><pre>{shots.map((s, i) => `Screenshot ${i + 1}\n${s.text.trim()}`).join('\n\n')}</pre><button class="btn ghost" onClick={() => { navigator.clipboard?.writeText(shots.map(s => s.text).join('\n---\n')).then(() => toast('Text copied'), () => toast('Copying is not allowed here')); }}>Copy text</button></details>}
    {cs.length > 0 && <button class="btn big" disabled={!ready.length || !!busy} onClick={() => onSave(ready)}>{single ? 'Use these numbers' : ready.length === 1 ? 'Save workout' : `Save ${ready.length} workouts`}</button>}
  </>;
}
const result = (v: GrippyRead): GrippyResult => ({ sets: v.sets, hangs: v.hangs, hangSec: v.hangSec, kg: v.kg, done: v.done });
export function GrippyPage() {
  const save = (l: Card[]) => {
    const d = get(), out = l.map((c): SessionLog => { const date = c.v.date ?? iso(), minutes = c.v.minutes ?? 20, name = c.v.name?.trim() || 'Grippy workout'; return { id: uid(), date, start: date === iso() ? Date.now() : parse(date).getTime() + 18 * 36e5, minutes, title: name, tape: 'fingers', effort: c.effort, entries: [{ ex: 'grippy', mode: 'grippy', minutes, sets: [{ sec: minutes * 60 }], note: [name, grippyText(c.v)].filter(Boolean).join(' | ') }], grippy: result(c.v) }; });
    const dup = out.filter(s => d.sessions.some(x => x.grippy && x.date === s.date && x.title === s.title && x.minutes === s.minutes));
    if (dup.length && !confirm(`${dup.length === 1 ? `“${dup[0].title}” is` : `${dup.length} of these are`} already in your log for that day. Save anyway?`)) return;
    void set({ sessions: [...d.sessions, ...out] }); toast(out.length === 1 ? 'Workout saved' : `${out.length} workouts saved`); go('/log');
  };
  return <Page title="Grippy screenshots" onBack="/log"><p>Take a screenshot of your finished workout in Grippy. The app reads the numbers on your phone, and you check them before anything is saved. The pictures are not uploaded or stored.</p><Importer onSave={save} /></Page>;
}
export const GrippyScan = ({ onClose, onUse }: { onClose: () => void; onUse: (v: GrippyRead) => void }) => <Sheet title="Read a screenshot" onClose={onClose}><Importer single onSave={c => onUse(c[0].v)} /></Sheet>;
