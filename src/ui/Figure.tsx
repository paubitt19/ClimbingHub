import { useEffect, useRef, useState } from 'preact/hooks';
import { POSES, GRIPS, type Frame, type Grip, type Joint, type P, type Pose, type Prop, type T } from '../data/poses';
import { exName } from '../lib/store';

const L = { torso: 44, head: 16, ua: 25, fa: 24, th: 36, sh: 35, ft: 10 };
const rad = (d: number) => (d * Math.PI) / 180;
const at = (o: P, a: number, l: number): P => [o[0] + Math.sin(rad(a)) * l, o[1] - Math.cos(rad(a)) * l];
function ik(o: P, t: T, a: number, b: number): [P, P] {
  const dx = t[0] - o[0], dy = t[1] - o[1];
  const raw = Math.hypot(dx, dy) || 0.01, d = Math.max(Math.abs(a - b) + 0.5, Math.min(a + b - 0.1, raw));
  const base = Math.atan2(dy, dx), k = Math.acos((a * a + d * d - b * b) / (2 * a * d));
  const ang = base + (t[2] ?? 1) * k;
  return [[o[0] + Math.cos(ang) * a, o[1] + Math.sin(ang) * a], [o[0] + Math.cos(base) * d, o[1] + Math.sin(base) * d]];
}
export interface Solved { head: P; neck: P; pelvis: P; shL: P; shR: P; hipL: P; hipR: P; elL: P; elR: P; haL: P; haR: P; knL: P; knR: P; anL: P; anR: P; toL: P; toR: P }
export function solve(f: Frame, front: boolean): Solved {
  const neck = at(f.p, f.t, L.torso), head = at(neck, f.hd ?? f.t, L.head);
  const so = front ? 13 : 0, ho = front ? 7 : 0;
  const shL = at(neck, f.t - 90, so), shR = at(neck, f.t + 90, so), hipL = at(f.p, f.t - 90, ho), hipR = at(f.p, f.t + 90, ho);
  const [elL, haL] = ik(shL, f.aL, L.ua, L.fa), [elR, haR] = ik(shR, f.aR, L.ua, L.fa);
  const [knL, anL] = ik(hipL, f.lL, L.th, L.sh), [knR, anR] = ik(hipR, f.lR, L.th, L.sh);
  return { head, neck, pelvis: f.p, shL, shR, hipL, hipR, elL, elR, haL, haR, knL, knR, anL, anR, toL: at(anL, f.fL ?? (front ? 255 : 90), L.ft), toR: at(anR, f.fR ?? (front ? 105 : 90), L.ft) };
}
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
function lerp(a: Frame, b: Frame, k: number): Frame {
  const t = (x: T, y: T): T => [mix(x[0], y[0], k), mix(x[1], y[1], k), (k < 0.5 ? x[2] : y[2]) as 1 | -1];
  const n = (x?: number, y?: number) => (x === undefined && y === undefined ? undefined : mix(x ?? y!, y ?? x!, k));
  return { p: [mix(a.p[0], b.p[0], k), mix(a.p[1], b.p[1], k)], t: mix(a.t, b.t, k), hd: a.hd === undefined && b.hd === undefined ? undefined : mix(a.hd ?? a.t, b.hd ?? b.t, k),
    aL: t(a.aL, b.aL), aR: t(a.aR, b.aR), lL: t(a.lL, b.lL), lR: t(a.lR, b.lR), fL: n(a.fL, b.fL), fR: n(a.fR, b.fR) };
}
const JOINT: Record<Joint, keyof Solved> = { handL: 'haL', handR: 'haR', pelvis: 'pelvis', footL: 'anL', footR: 'anR', chest: 'neck', kneeL: 'knL', kneeR: 'knR', elbowL: 'elL', elbowR: 'elR' };

function PropEl({ p, s }: { p: Prop; s: Solved }) {
  const j = (a: Joint | P): P => (typeof a === 'string' ? s[JOINT[a]] : a);
  switch (p.k) {
    case 'bar': return p.side ? <circle cx={p.x} cy={p.y} r="7" class="prop-solid" /> : <path d={`M30 ${p.y}H170`} class="prop" stroke-width="5" />;
    case 'edge': return <g class="prop-solid"><rect x={p.x} y={p.y} width={p.w ?? 34} height="13" rx="2" /></g>;
    case 'wall': return <path d={`M${p.x} ${p.top ?? 20}V176`} class="prop" stroke-width="4" />;
    case 'lean': return <path d={`M${p.x1} 184L${p.x2} 6`} class="prop" stroke-width="5" />;
    case 'box': return <rect x={p.x} y={p.y} width={p.w} height={p.h} rx="3" class="prop-solid" />;
    case 'mat': return <rect x="8" y="176" width="184" height="6" rx="3" class="prop-solid" />;
    case 'plate': { const [x, y] = s.pelvis; return <g><path d={`M${x - 7} ${y}L${x} ${y + 24}L${x + 7} ${y}`} class="prop" stroke-width="1.5" /><rect x={x - 11} y={y + 22} width="22" height="22" rx="5" class="prop-load" /></g>; }
    case 'db': { const [x, y] = j(p.at); return <g class="prop-load"><rect x={x - 9} y={y - 5} width="5" height="10" rx="1.5" /><rect x={x + 4} y={y - 5} width="5" height="10" rx="1.5" /><rect x={x - 6} y={y - 1.5} width="12" height="3" /></g>; }
    case 'kb': { const [x, y] = j(p.at); return <g><path d={`M${x - 5} ${y + 7}V${y}H${x + 5}V${y + 7}`} class="prop" stroke-width="2.5" /><circle cx={x} cy={y + 14} r="9" class="prop-load" /></g>; }
    case 'block': { const [x, y] = j(p.at); return <g><path d={`M${x} ${y + 5}V${y + 15}`} class="prop" stroke-width="1.5" /><rect x={x - 6} y={y - 3} width="12" height="9" rx="1.5" class="prop-solid" /><rect x={x - 11} y={y + 14} width="22" height="9" rx="2" class="prop-load" /></g>; }
    case 'ball': { const [x, y] = j(p.at); return <circle cx={x} cy={y - (y < 60 ? 7 : -9)} r="10" class="prop-load" />; }
    case 'barbell': { const [x, y] = j(p.at); return <g><circle cx={x} cy={y} r="15" class="prop-load" opacity=".85" /><circle cx={x} cy={y} r="3" class="prop-solid" /></g>; }
    case 'ring': { const [x, y] = j(p.at); return <g class="prop"><path d={`M${x} 0V${y - 6}`} stroke-width="1.5" /><circle cx={x} cy={y} r="6" fill="none" stroke-width="2.5" /></g>; }
    case 'band': { const a = j(p.from), b = j(p.to); return <path d={`M${a[0]} ${a[1]}L${b[0]} ${b[1]}`} class="prop-band" />; }
    case 'rope': { const b = j(p.to); return <path d={`M${p.from[0]} ${p.from[1]}Q${p.from[0] + 14} ${(p.from[1] + b[1]) / 2} ${b[0]} ${b[1]}`} class="prop-band" />; }
    case 'holds': return <g class="prop-solid">{p.pts.map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx={6 + (i % 3)} ry={4 + (i % 2)} transform={`rotate(${(i * 37) % 70 - 30} ${x} ${y})`} />)}</g>;
    case 'arrow': return <path d={p.d} class="prop-arrow" />;
    default: return null;
  }
}
function Body({ s, hi, front, ghost }: { s: Solved; hi: string[]; front: boolean; ghost?: boolean }) {
  const seg = (n: string, a: P, b: P, w: number, far = false) => <path key={n} d={`M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`} stroke-width={w} class={`limb${hi.includes(n) && !ghost ? ' hi' : ''}${far && !front ? ' far' : ''}`} />;
  return <g class={ghost ? 'ghost' : ''}>
    {seg('upperL', s.shL, s.elL, 6, true)}{seg('foreL', s.elL, s.haL, 5.5, true)}
    {seg('thighL', s.hipL, s.knL, 7, true)}{seg('shinL', s.knL, s.anL, 6, true)}{seg('footL', s.anL, s.toL, 5, true)}
    {front && <>{seg('sh', s.shL, s.shR, 6)}{seg('hp', s.hipL, s.hipR, 6)}</>}
    {seg('torso', s.neck, s.pelvis, 8)}
    {seg('thighR', s.hipR, s.knR, 7)}{seg('shinR', s.knR, s.anR, 6)}{seg('footR', s.anR, s.toR, 5)}
    <circle cx={s.head[0]} cy={s.head[1]} r="9" class="head" />
    {seg('upperR', s.shR, s.elR, 6)}{seg('foreR', s.elR, s.haR, 5.5)}
  </g>;
}
const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function Figure({ id, animate = false, label }: { id: string; animate?: boolean; label?: string }) {
  const pose: Pose | undefined = POSES[id];
  const grips = GRIPS[id];
  const [t, setT] = useState(0);
  const raf = useRef(0);
  const move = !!pose && animate && pose.f.length > 1 && !reduced();
  useEffect(() => {
    if (!move) return;
    let last = 0; const t0 = performance.now();
    const loop = (n: number) => { if (n - last > 32) { last = n; setT(Math.max(0, n - t0)); } raf.current = requestAnimationFrame(loop); };
    raf.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf.current);
  }, [move, id]);
  const name = label ?? exName(id);
  if (!pose) return grips ? <GripFigure grip={grips[0]} label={name} /> : <svg viewBox="0 0 200 200" class="fig" role="img" aria-label={name}><path d="M60 140L92 74l22 34 16-22 26 54Z" class="prop" fill="none" stroke-width="6" stroke-linejoin="round" /></svg>;
  const front = pose.v === 'f', n = pose.f.length;
  let frame = pose.f[0];
  if (move) {
    const ms = pose.ms ?? 1200, seq = n === 2 ? [0, 1] : pose.f.map((_, i) => i);
    const pos = (t / ms) % seq.length, i = Math.floor(pos), k0 = Math.min(1, (pos - i) * 1.35), k = k0 * k0 * (3 - 2 * k0);
    frame = lerp(pose.f[seq[i]], pose.f[seq[(i + 1) % seq.length]], k);
  }
  const s = solve(frame, front), props = pose.props ?? [];
  const behind = props.filter(p => ['wall', 'lean', 'box', 'mat', 'holds', 'edge'].includes(p.k)), over = props.filter(p => !behind.includes(p));
  return <svg viewBox="0 0 200 200" class="fig" role="img" aria-label={`Illustration: ${name}`}>
    {!props.some(p => p.k === 'nofloor' || p.k === 'mat') && <path d="M10 180H190" class="floor" />}
    {behind.map((p, i) => <PropEl key={i} p={p} s={s} />)}
    {!move && n > 1 && <Body s={solve(pose.f[1], front)} hi={[]} front={front} ghost />}
    {over.filter(p => p.k === 'bar').map((p, i) => <PropEl key={i} p={p} s={s} />)}
    <Body s={s} hi={pose.hi ?? []} front={front} />
    {over.filter(p => p.k !== 'bar').map((p, i) => <PropEl key={i} p={p} s={s} />)}
  </svg>;
}

/** Side view of one finger on an edge, or a pinch from the front. */
export function GripFigure({ grip, label }: { grip: Grip; label?: string }) {
  const chain = (o: P, angs: number[], lens: number[]) => { const pts: P[] = [o]; angs.forEach((a, i) => pts.push(at(pts[i], a, lens[i]))); return 'M' + pts.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L'); };
  const text: Record<Grip, string> = { half: 'Half crimp', open: 'Open hand', pinch: 'Pinch', glide: 'Straight, hook, fist', ext: 'Open against the band' };
  return <svg viewBox="0 0 200 200" class="fig" role="img" aria-label={`Grip: ${label ? label + ', ' : ''}${text[grip]}`}>
    {grip === 'half' && <><path d="M122 58H190V96H122Z" class="prop-solid" /><path d={chain([80, 178], [2, 8, 100, 128], [58, 52, 38, 22])} class="limb hand" /><path d="M85 74L122 64" class="limb hand hi" stroke-width="13" /></>}
    {grip === 'open' && <><path d="M118 62H190V100H118Z" class="prop-solid" /><path d={chain([92, 184], [0, 6, 22, 78], [56, 46, 34, 24])} class="limb hand" /><path d="M97 82L110 50L133 45" class="limb hand hi" stroke-width="13" fill="none" /></>}
    {grip === 'pinch' && <><rect x="76" y="92" width="48" height="66" rx="3" class="prop-solid" /><path d="M100 158v14" class="prop" stroke-width="3" /><rect x="70" y="170" width="60" height="18" rx="4" class="prop-load" /><path d="M100 14V46L62 74V132" class="limb hand" fill="none" /><path d="M100 46L138 72V120" class="limb hand hi" fill="none" /></>}
    {grip === 'glide' && <><path d={chain([34, 150], [0, 0, 0], [40, 34, 32])} class="limb hand" stroke-width="12" /><path d={chain([88, 150], [0, 4, 160], [40, 34, 30])} class="limb hand" stroke-width="12" /><path d={chain([142, 150], [0, 88, 178, 268], [44, 30, 26, 16])} class="limb hand" stroke-width="12" /></>}
    {grip === 'ext' && <><path d="M100 184V120" class="limb hand" stroke-width="30" />{[-52, -20, 2, 24, 46].map((a, i) => { const o = at([100, 118], a, 12), e = at(o, a, i ? 60 : 44); return <path key={a} d={`M${o[0]} ${o[1]}L${e[0]} ${e[1]}`} class="limb hand" stroke-width="12" />; })}<ellipse cx="102" cy="78" rx="46" ry="20" class="prop-band" fill="none" /></>}
  </svg>;
}
export const gripName: Record<Grip, string> = { half: 'Half crimp', open: 'Open hand', pinch: 'Pinch', glide: 'Finger glides', ext: 'Extension' };
