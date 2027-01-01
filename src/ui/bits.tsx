import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Evidence, Tape } from '../types';
import { EVIDENCE, refById } from '../data/refs';

export const TAPE: Record<Tape, string> = { fingers: 'Fingers', power: 'Power', endurance: 'Endurance', body: 'Strength', flex: 'Flexibility', easy: 'Easy' };
export const go = (path: string) => { location.hash = path; };
export const back = (fallback = '/') => { if (history.length > 1 && navDepth > 0) history.back(); else go(fallback); };
let navDepth = 0; export const bumpNav = () => { navDepth++; };

const I: Record<string, string> = {
  today: 'M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z', train: 'M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12', log: 'M5 5h14v15H5zM5 9h14M9 3v4M15 3v4', progress: 'M4 19V5M4 19h16M8 15l4-5 3 3 4-6', more: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.5 1.5M16.9 16.9l1.5 1.5M5.6 18.4l1.5-1.5M16.9 7.1l1.5-1.5',
  /* One symbol for each type of training */
  fingers: 'M8 13V6a1.5 1.5 0 0 1 3 0v5-6.5a1.5 1.5 0 0 1 3 0V11 6a1.5 1.5 0 0 1 3 0v8a6 6 0 0 1-6 6c-3 0-4.5-2-6-5l-1.4-2.7a1.4 1.4 0 0 1 2.4-1.5L8 13', power: 'M13 3L5 14h6l-1 7 8-11h-6z', endurance: 'M3 12h4l3-7 4 14 3-7h4', body: 'M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12', flex: 'M12 3.2a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8zM5 9l7 1 7-1M12 10v4M12 14l-9 5M12 14l9 5', easy: 'M5 20c1.500-5.500 5-9 10-11M6.500 16.500C4 9 10 4 20 4c0 10-5 15-13.500 12.500z',
  chev: 'M9 6l6 6-6 6', book: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11M9 8h6', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', phone: 'M7 3h10v18H7zM11 18h2',
  back: 'M15 5l-7 7 7 7', close: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', check: 'M5 12.5l4.5 4.5L19 7.5', play: 'M8 5l11 7-11 7z', pause: 'M8 5v14M16 5v14', list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01', swap: 'M7 4L3 8l4 4M3 8h14M17 12l4 4-4 4M21 16H7', info: 'M12 11v6M12 7.5h.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6', video: 'M4 6h16v12H4zM10 9.5l5 2.5-5 2.5z', image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9h.01', out: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
};
export const Icon = ({ n, size = 24 }: { n: keyof typeof I | string; size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={I[n]} /></svg>;

/** Coloured square with the symbol for a type of training. */
export const Tile = ({ t, n }: { t: Tape; n?: string }) => <span class={`tile t-${t}`} title={n ? undefined : TAPE[t]}><Icon n={n ?? t} size={22} /></span>;
/** The title shrinks into a slim bar once the large one has scrolled away. */
function Bar({ title }: { title: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => { const f = () => setOn(scrollY > 52); f(); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f); }, []);
  return <div class={`nav ${on ? 'on' : ''}`} data-title={title} aria-hidden="true" />;
}
export function Page({ title, children, onBack, action, sub, top }: { title: string; children: ComponentChildren; onBack?: string; action?: ComponentChildren; sub?: string; top?: ComponentChildren }) {
  useEffect(() => { document.title = `${title} – ClimbingHub`; }, [title]);
  return <main class="page"><Bar title={title} />
    <div class="top"><header class="head">{onBack !== undefined && <button class="icon-btn" onClick={() => back(onBack)} aria-label="Back"><Icon n="back" /></button>}<div class="grow"><h1>{title}</h1>{sub && <p class="dim">{sub}</p>}</div>{action}</header>{top}</div>
    <div class="content">{children}</div>
  </main>;
}
export const Strip = ({ tape }: { tape: Tape }) => <span class={`strip t-${tape}`}>{TAPE[tape]}</span>;
export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return <div class="seg" role="radiogroup" aria-label={label}>{options.map(([v, t]) => <button key={v} role="radio" aria-checked={v === value} class={v === value ? 'on' : ''} onClick={() => onChange(v)}>{t}</button>)}</div>;
}
export function Stepper({ value, onChange, step = 1, min = -999, max = 9999, unit, label }: { value: number | undefined; onChange: (v: number) => void; step?: number; min?: number; max?: number; unit?: string; label: string }) {
  const v = value ?? 0, [text, setText] = useState<string | null>(null);
  const clamp = (n: number) => Math.min(max, Math.max(min, Math.round(n * 100) / 100));
  return <div class="stepper"><button aria-label={`Less: ${label}`} onClick={() => onChange(clamp(v - step))}><Icon n="minus" /></button>
    <label><input inputMode="decimal" aria-label={label} value={text ?? (value === undefined ? '' : String(value))} placeholder="–" onFocus={e => { setText(value === undefined ? '' : String(value)); e.currentTarget.select(); }} onInput={e => { const t = e.currentTarget.value, n = parseFloat(t.replace(',', '.')); setText(t); if (!isNaN(n) && n >= min && n <= max) onChange(clamp(n)); }}
      onBlur={() => { if (text !== null && text.trim() !== '') { const n = parseFloat(text.replace(',', '.')); if (!isNaN(n)) onChange(clamp(n)); } setText(null); }} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }} /><span>{unit ?? ''}</span></label>
    <button aria-label={`More: ${label}`} onClick={() => onChange(clamp(v + step))}><Icon n="plus" /></button></div>;
}
const EFFORT: [number, string][] = [[2, 'Very easy'], [4, 'Easy'], [6, 'Medium'], [8, 'Hard'], [10, 'Max']];
/** Five large buttons for a scale of 1 to 10. Nothing is chosen in advance. */
export const Effort = ({ value, onChange, label = 'How hard was it overall?' }: { value?: number; onChange: (v: number | undefined) => void; label?: string }) => <div class="field"><span class="label">{label}</span><div class="five" role="radiogroup" aria-label={label}>{EFFORT.map(([v, t]) => { const on = value !== undefined && (value === v || value === v - 1); return <button key={v} role="radio" aria-checked={on} class={on ? 'on' : ''} onClick={() => onChange(on ? undefined : v)}><b>{v}</b>{t}</button>; })}</div></div>;
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ComponentChildren }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const prev = document.activeElement as HTMLElement | null; ref.current?.focus();
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', k); document.body.classList.add('locked');
    return () => { removeEventListener('keydown', k); document.body.classList.remove('locked'); prev?.focus?.(); };
  }, []);
  return <div class="sheet-bg" onClick={e => { if (e.target === e.currentTarget) onClose(); }}><div class="sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
    <header><h2>{title}</h2><button class="icon-btn" onClick={onClose} aria-label="Close"><Icon n="close" /></button></header><div class="sheet-body">{children}</div></div></div>;
}
export function Row({ title, sub, onClick, right, left }: { title: ComponentChildren; sub?: ComponentChildren; onClick?: () => void; right?: ComponentChildren; left?: ComponentChildren }) {
  const inner = <>{left}<span class="grow"><b>{title}</b>{sub && <small>{sub}</small>}</span>{right}</>;
  return onClick ? <button class="row" onClick={onClick}>{inner}{!right && <Icon n="chev" size={18} />}</button> : <div class="row">{inner}</div>;
}
export function Sources({ level, refs, links }: { level?: Evidence; refs?: string[]; links?: { by: string; url: string }[] }) {
  if (!level) return null;
  return <div class="sources"><p><b class={`ev ev-${level}`}>{EVIDENCE[level].label}.</b> {EVIDENCE[level].text}</p>
    {refs?.map(refById).filter(Boolean).map(r => <details key={r!.id}><summary>{r!.short}: {r!.title}</summary><p>{r!.finding}</p><p class="dim">{r!.limits}</p><a href={r!.url} target="_blank" rel="noopener">Read the study</a></details>)}{!!links?.length && <p class="links">Described by {links.map((l, i) => <span key={l.url}>{i ? (i === links.length - 1 ? ' and ' : ', ') : ''}<a href={l.url} target="_blank" rel="noopener">{l.by}</a></span>)}.</p>}</div>;
}
export const Field = ({ label, children, hint }: { label: string; children: ComponentChildren; hint?: string }) => <div class="field"><span class="label">{label}</span>{children}{hint && <small class="dim">{hint}</small>}</div>;
export function Chips<T extends string>({ all, value, onChange, label }: { all: [T, string][]; value: T[]; onChange: (v: T[]) => void; label: string }) {
  return <div class="chips" role="group" aria-label={label}>{all.map(([v, t]) => <button key={v} aria-pressed={value.includes(v)} class={value.includes(v) ? 'on' : ''} onClick={() => onChange(value.includes(v) ? value.filter(x => x !== v) : [...value, v])}>{t}</button>)}</div>;
}
export const Text = (p: JSX.IntrinsicElements['input'] & { onText: (s: string) => void }) => { const { onText, ...r } = p; return <input type="text" autoComplete="off" {...r} onInput={e => onText(e.currentTarget.value)} />; };
let toastSet: ((s: string | null) => void) | null = null;
export const toast = (s: string) => toastSet?.(s);
export function Toast() {
  const [t, setT] = useState<string | null>(null);
  useEffect(() => { toastSet = setT; }, []);
  useEffect(() => { if (t) { const h = setTimeout(() => setT(null), 3200); return () => clearTimeout(h); } }, [t]);
  return <div class="toast" role="status" aria-live="polite">{t && <span>{t}</span>}</div>;
}
