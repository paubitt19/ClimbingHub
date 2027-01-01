import { useEffect, useState } from 'preact/hooks';
import type { Tape, Video, VideoKind } from '../types';
import { ARTICLES, VIDEOS, VIDEO_KIND, youtubeId } from '../data/videos';
import { EXERCISES } from '../data/exercises';
import { get, set, useStore } from '../lib/store';
import { relative } from '../lib/date';
import { Field, Icon, Seg, Sheet, Sources, Stepper, Text, go, toast } from './bits';
import { ActivityForm } from './SessionForm';

const tapeOf = (k: VideoKind): Tape => (k === 'pilates' || k === 'core' ? 'body' : k === 'technique' ? 'easy' : k === 'power' ? 'endurance' : 'flex');
type F = 'all' | 'climbers' | 'hard' | 'mine' | VideoKind;
const useOnline = () => { const [on, set] = useState(navigator.onLine); useEffect(() => { const f = () => set(navigator.onLine); addEventListener('online', f); addEventListener('offline', f); return () => { removeEventListener('online', f); removeEventListener('offline', f); }; }, []); return on; };
/** A video shown next to the exercise it explains. */
export function VideoLink({ id }: { id: string }) { const v = VIDEOS.find(x => x.id === id); return v ? <a class="vrow" href={`https://www.youtube.com/watch?v=${v.id}`} target="_blank" rel="noopener"><Thumb v={v} /><span><b>{v.title}</b><small>{v.channel} on YouTube</small></span></a> : null; }
function Thumb({ v }: { v: Video }) { const [bad, setBad] = useState(false); return <span class="vthumb">{!bad && <img src={`https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`} alt="" loading="lazy" decoding="async" onError={() => setBad(true)} />}<i><Icon n="play" size={22} /></i>{v.minutes && <b>{v.minutes} min</b>}</span>; }
export function Videos() {
  const d = useStore(), online = useOnline(), [f, setF] = useState<F>(() => (sessionStorage.getItem('vid') as F) || 'all'), [open, setOpen] = useState<Video | null>(null), [add, setAdd] = useState(false);
  const all = [...d.videos, ...VIDEOS], list = all.filter(v => f === 'all' || (f === 'climbers' ? v.climbers : f === 'hard' ? v.hard : f === 'mine' ? v.custom : v.kind === f));
  const opts: [F, string][] = [['all', 'All'], ['climbers', 'For climbers'], ...(Object.entries(VIDEO_KIND) as [VideoKind, string][]), ['hard', 'Intense'], ...(d.videos.length ? [['mine', 'Yours'] as [F, string]] : [])];
  const pick = (x: F) => { sessionStorage.setItem('vid', x); setF(x); };
  return <>
    <div class="chips scroll" role="group" aria-label="Filter videos">{opts.map(([v, t]) => <button key={v} aria-pressed={v === f} class={v === f ? 'on' : ''} onClick={() => pick(v)}>{t}</button>)}</div>
    {!online && <p class="note">You are offline. Videos need the internet. The stretching workouts under Workouts do not.</p>}
    <div class="vids">{list.map(v => <button key={v.id} onClick={() => setOpen(v)}><Thumb v={v} /><span><b>{v.title}</b><small>{v.channel}{v.hard ? ', intense' : ''}</small></span></button>)}</div>
    {!list.length && <p class="empty">No videos here.</p>}
    <button class="btn ghost" onClick={() => setAdd(true)}>Add a YouTube link</button>
    <section><h2>Routines to read</h2><div class="list">{ARTICLES.map(a => <a class="row" key={a.url} href={a.url} target="_blank" rel="noopener"><span class="grow"><b>{a.title}</b><small>{a.by}</small></span><Icon n="out" size={20} /></a>)}</div></section>
    <section><p class="dim">The videos were chosen by title, channel and description, and belong to their makers. The app cannot judge how well each one suits you. Stop if something pinches or hurts sharply.</p><Sources level="moderate" refs={['pilates']} /></section>
    {open && <VideoSheet v={open} online={online} onClose={() => setOpen(null)} />}{add && <AddVideo onClose={() => setAdd(false)} />}
  </>;
}
function VideoSheet({ v, online, onClose }: { v: Video; online: boolean; onClose: () => void }) {
  const d = useStore(), [play, setPlay] = useState(false), [log, setLog] = useState(false), last = d.sessions.filter(s => s.video === v.id).at(-1), teach = v.kind === 'technique' || v.kind === 'power', uses = EXERCISES.filter(e => e.video === v.id);
  if (log) return <ActivityForm video={{ id: v.id, title: v.title, minutes: v.minutes, tape: tapeOf(v.kind) }} onClose={onClose} />;
  return <Sheet title={v.title} onClose={onClose}>
    {play ? <iframe class="vframe" src={`https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&playsinline=1&rel=0`} title={v.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /> : <button class="vbig" disabled={!online} aria-label="Play here" onClick={() => setPlay(true)}><Thumb v={v} /></button>}
    <p>{v.channel}. {VIDEO_KIND[v.kind]}{v.minutes ? `, ${v.minutes} minutes` : ''}{v.hard ? ', intense' : ''}.{v.note ? ` ${v.note}` : ''}</p>{last && <p class="dim">Last done {relative(last.date).toLowerCase()}.</p>}
    <a class="btn big" href={`https://www.youtube.com/watch?v=${v.id}`} target="_blank" rel="noopener">Open in YouTube <Icon n="out" size={20} /></a>
    {!teach && <button class="btn ghost" onClick={() => setLog(true)}>I did it, log it</button>}{uses.map(e => <button key={e.id} class="btn ghost" onClick={() => go('/exercise/' + e.id)}>Practise: {e.name}</button>)}
    {v.custom && <button class="btn danger" onClick={() => { set({ videos: get().videos.filter(x => x.id !== v.id) }); onClose(); toast('Video removed'); }}>Remove video</button>}
  </Sheet>;
}
function AddVideo({ onClose }: { onClose: () => void }) {
  const [url, setU] = useState(''), [title, setT] = useState(''), [channel, setC] = useState(''), [kind, setK] = useState<VideoKind>('hips'), [min, setM] = useState<number | undefined>(), [hard, setH] = useState('no'), id = youtubeId(url), known = !!id && [...VIDEOS, ...get().videos].some(v => v.id === id);
  useEffect(() => { if (!id || known) return; let on = true; fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent('https://www.youtube.com/watch?v=' + id)}&format=json`).then(r => (r.ok ? r.json() : null)).then(j => { if (on && j) { setT(t => t || String(j.title ?? '')); setC(String(j.author_name ?? '')); } }).catch(() => undefined); return () => { on = false; }; }, [id]);
  return <Sheet title="Add a YouTube link" onClose={onClose}><label class="field"><span class="label">Link</span><Text value={url} onText={setU} inputMode="url" placeholder="https://youtu.be/…" /></label>
    {url && !id && <p class="note">This does not look like a link to a YouTube video.</p>}{known && <p class="note">This video is already in the list.</p>}
    <label class="field"><span class="label">Title</span><Text value={title} onText={setT} maxLength={100} /></label>
    <label class="field"><span class="label">Type</span><select value={kind} onChange={e => setK(e.currentTarget.value as VideoKind)}>{Object.entries(VIDEO_KIND).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
    <Field label="Length"><Stepper label="Length" value={min} min={0} max={240} step={5} unit="min" onChange={v => setM(v || undefined)} /></Field><Field label="Intense"><Seg label="Intense" value={hard} onChange={setH} options={[['no', 'No'], ['yes', 'Yes']]} /></Field>
    <button class="btn big" disabled={!id || known || !title.trim()} onClick={() => { set({ videos: [{ id: id!, title: title.trim(), channel: channel || 'YouTube', kind, minutes: min, hard: hard === 'yes', custom: true }, ...get().videos] }); toast('Video added'); onClose(); }}>Add video</button></Sheet>;
}
