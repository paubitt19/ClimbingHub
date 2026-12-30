import { useRef, useState } from 'preact/hooks';
import { nice } from '../lib/date';

const W = 340, HH = 170, L = 38, Rr = 14, T = 14, B = 24;
const ticks = (lo: number, hi: number) => { const span = hi - lo || 1, raw = span / 3, mag = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw)!; const a = Math.floor(lo / st) * st, out: number[] = []; for (let v = a; v < hi + st * 0.999; v += st) out.push(Math.round(v * 100) / 100); return out; };

export interface Pt { date: string; t: number; v: number; note?: string }
export function LineChart({ data, unit, label, target }: { data: Pt[]; unit: string; label: string; target?: { v: number; name: string } }) {
  const [on, setOn] = useState<number | null>(null), ref = useRef<SVGSVGElement>(null);
  if (!data.length) return null;
  const vs = [...data.map(d => d.v), ...(target ? [target.v] : [])], tk = ticks(Math.min(...vs), Math.max(...vs) + (Math.min(...vs) === Math.max(...vs) ? 1 : 0));
  const lo = tk[0], hi = tk.at(-1)!, t0 = data[0].t, t1 = data.at(-1)!.t;
  const X = (t: number) => (t1 === t0 ? (L + W - Rr) / 2 : L + ((t - t0) / (t1 - t0)) * (W - L - Rr)), Y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (HH - T - B);
  const pick = (cx: number) => { const r = ref.current!.getBoundingClientRect(), x = ((cx - r.left) / r.width) * W; let b = 0; data.forEach((d, i) => { if (Math.abs(X(d.t) - x) < Math.abs(X(data[b].t) - x)) b = i; }); setOn(b); };
  const cur = on !== null && data[on] ? data[on] : null, last = data.at(-1)!;
  return <figure class="chart"><div class="chart-read" aria-live="polite">{cur ? <><b>{cur.v} {unit}</b> {nice(cur.date, { day: 'numeric', month: 'short', year: 'numeric' })}{cur.note ? `, ${cur.note}` : ''}</> : <><b>{last.v} {unit}</b> latest</>}</div>
    <svg viewBox={`0 0 ${W} ${HH}`} ref={ref} role="img" aria-label={`${label}: latest ${last.v} ${unit}`} tabIndex={0} onPointerDown={e => pick(e.clientX)} onPointerMove={e => { if (e.pointerType === 'mouse' || e.buttons) pick(e.clientX); }} onPointerLeave={() => setOn(null)} onKeyDown={e => { if (e.key === 'ArrowLeft') setOn(Math.max(0, (on ?? data.length) - 1)); if (e.key === 'ArrowRight') setOn(Math.min(data.length - 1, (on ?? -1) + 1)); }}>
      {tk.map(v => <g key={v}><path d={`M${L} ${Y(v)}H${W - Rr}`} class="grid" /><text x={L - 6} y={Y(v) + 4} text-anchor="end">{v}</text></g>)}
      <text x={X(t0)} y={HH - 6} text-anchor={t1 === t0 ? 'middle' : 'start'}>{nice(data[0].date, { day: 'numeric', month: 'short' })}</text>{t1 !== t0 && <text x={W - Rr} y={HH - 6} text-anchor="end">{nice(last.date, { day: 'numeric', month: 'short' })}</text>}
      {target && <g><path d={`M${L} ${Y(target.v)}H${W - Rr}`} class="refline" /><text x={W - Rr} y={Y(target.v) - 5} text-anchor="end">{target.name}</text></g>}
      {cur && <path d={`M${X(cur.t)} ${T}V${HH - B}`} class="cross" />}
      <path d={'M' + data.map(d => `${X(d.t).toFixed(1)} ${Y(d.v).toFixed(1)}`).join('L')} class="line" />
      {data.map((d, i) => (data.length < 16 || i === data.length - 1 || i === on) && <circle key={i} cx={X(d.t)} cy={Y(d.v)} r={i === on ? 5.5 : 4} class="dot" />)}
    </svg></figure>;
}
export interface BarRow { label: string; a: number; b?: number; full?: string }
/** Stacked columns with at most two series. */
export function Columns({ rows, names, unit, label, target }: { rows: BarRow[]; names: [string] | [string, string]; unit: string; label: string; target?: { v: number; name: string } }) {
  const [on, setOn] = useState<number | null>(null);
  const max = Math.max(1, target?.v ?? 0, ...rows.map(r => r.a + (r.b ?? 0))), tk = ticks(0, max).filter(v => Number.isInteger(v) || max < 3), hi = tk.at(-1)!;
  const slot = (W - L - Rr) / rows.length, bw = Math.min(22, slot * 0.62), Y = (v: number) => T + (1 - v / hi) * (HH - T - B);
  const col = (x: number, y0: number, y1: number, round: boolean) => { const r = round ? Math.min(4, (y0 - y1) / 2) : 0; return `M${x} ${y0}V${y1 + r}Q${x} ${y1} ${x + r} ${y1}H${x + bw - r}Q${x + bw} ${y1} ${x + bw} ${y1 + r}V${y0}Z`; };
  const c = on !== null ? rows[on] : null;
  return <figure class="chart"><div class="chart-read" aria-live="polite">{c ? <><b>{c.full ?? c.label}</b>: {names.map((n, i) => `${n} ${i ? c.b ?? 0 : c.a}${unit}`).join(', ')}</> : names.length > 1 ? names.map((n, i) => <span class="key" key={n}><i class={`k${i + 1}`} />{n}</span>) : <span class="dim">Tap a bar for details</span>}</div>
    <svg viewBox={`0 0 ${W} ${HH}`} role="img" aria-label={label}>{tk.map(v => <g key={v}><path d={`M${L} ${Y(v)}H${W - Rr}`} class="grid" /><text x={L - 6} y={Y(v) + 4} text-anchor="end">{v}</text></g>)}
      {rows.map((r, i) => { const x = L + slot * i + (slot - bw) / 2, b = r.b ?? 0; return <g key={i} class={on !== null && on !== i ? 'fade' : ''}>{r.a > 0 && <path d={col(x, Y(0), Y(r.a), !b)} class="s1" />}{b > 0 && <path d={col(x, Y(r.a) - (r.a ? 2 : 0), Y(r.a + b), true)} class="s2" />}{(rows.length < 9 || i % 2 === (rows.length - 1) % 2) && <text x={x + bw / 2} y={HH - 6} text-anchor="middle">{r.label}</text>}<rect x={L + slot * i} y={0} width={slot} height={HH} fill="transparent" onPointerEnter={() => setOn(i)} onPointerDown={() => setOn(i)} onPointerLeave={e => { if (e.pointerType === 'mouse') setOn(null); }} /></g>; })}
      {target && <g><path d={`M${L} ${Y(target.v)}H${W - Rr}`} class="refline" /><text x={W - Rr} y={Y(target.v) - 5} text-anchor="end">{target.name}</text></g>}</svg></figure>;
}
export function HBars({ rows, unit, max, goal }: { rows: { label: string; v: number; b?: number }[]; unit: string; max?: number; goal?: number }) {
  const m = Math.max(max ?? 0, goal ?? 0, ...rows.map(r => r.v + (r.b ?? 0)), 1);
  return <div class="hbars">{rows.map(r => <div key={r.label} class="hb"><span>{r.label}</span><div class="hb-track">{r.v > 0 && <i class="k1" style={{ width: `${(r.v / m) * 100}%` }} />}{!!r.b && <i class="k2" style={{ width: `${(r.b / m) * 100}%` }} />}{goal && <em style={{ left: `${(goal / m) * 100}%` }} />}</div><b>{Math.round((r.v + (r.b ?? 0)) * 10) / 10}{unit}</b></div>)}</div>;
}
export const DataTable = ({ head, rows }: { head: string[]; rows: (string | number)[][] }) => <details class="table"><summary>Show as a table</summary><table><thead><tr>{head.map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table></details>;
