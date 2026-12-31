import type { GrippyResult } from '../types';
import { diffDays, iso, addDays, pad } from './date';

/** What could be read from one Grippy screenshot. Every field is a guess that the user checks. */
export interface GrippyRead extends GrippyResult { name?: string; date?: string; minutes?: number }

const T = String.raw`\d{1,2}:\d{2}(?::\d{2})?|\d+\s*h(?:\s*\d+\s*m(?:in)?)?|\d+\s*m(?:in(?:ute)?s?)?(?:\s*\d+\s*s(?:ec(?:ond)?s?)?)?|\d+\s*s(?:ec(?:ond)?s?)?`;
const N = String.raw`\d+(?:[.,]\d+)?`;
/** "26:00", "4m 30s" or "45 s" in seconds. */
export function seconds(s: string): number | undefined {
  const c = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(s.trim()); if (c) return c[3] ? +c[1] * 3600 + +c[2] * 60 + +c[3] : +c[1] * 60 + +c[2];
  const h = /(\d+)\s*h/i.exec(s), m = /(\d+)\s*m/i.exec(s), x = /(\d+)\s*s/i.exec(s); return h || m || x ? +(h?.[1] ?? 0) * 3600 + +(m?.[1] ?? 0) * 60 + +(x?.[1] ?? 0) : undefined;
}
type Key = 'sets' | 'hangs' | 'hangSec' | 'dur' | 'kg' | 'done';
/* Order matters: "hang time" must be tried before "hangs" and "time". */
const LABEL: [Key, RegExp][] = [
  ['hangSec', /(?:total\s+)?(?:hang\s?time|time\s+hanging|time\s+under\s+tension)/i], ['dur', /(?:total|workout|session|elapsed)\s+time|duration|time\s+taken/i], ['done', /complet(?:ed|ion)|success(?:\s+rate)?/i],
  ['kg', /(?:max|peak|average|added|extra)?\s*(?:load|weight|force)|kilograms?|max\s+hang/i], ['sets', /\b(?:sets?|rounds?)\b/i], ['hangs', /\b(?:hangs|reps?|repetitions)\b/i], ['dur', /\btime\b/i],
];
const num = (s: string) => parseFloat(s.replace(',', '.'));
function value(k: Key, s: string): number | undefined {
  if (k === 'dur' || k === 'hangSec') { const m = new RegExp(T, 'i').exec(s); return m ? seconds(m[0]) : undefined; }
  if (k === 'done') { const p = /(\d{1,3})\s*%/.exec(s); if (p) return Math.min(100, +p[1]); const f = /(\d+)\s*(?:\/|of)\s*(\d+)/i.exec(s); return f && +f[2] ? Math.round((+f[1] / +f[2]) * 100) : undefined; }
  if (k === 'kg') { const m = new RegExp(`([-+−]?\\s*${N})\\s*(?:kg|kilo)`, 'i').exec(s) ?? new RegExp(`^\\s*([-+−]?\\s*${N})\\s*$`).exec(s); return m ? num(m[1].replace('−', '-').replace(/\s/g, '')) : undefined; }
  if (/\d:\d/.test(s)) s = s.replace(/\d+:\d+(:\d+)?/g, ' ');
  const f = /(\d+)\s*(?:\/|of)\s*\d+/i.exec(s) ?? /(?<![\d.,])(\d{1,3})(?![\d.,]*\s*(?:%|kg|s\b|m\b|min))/i.exec(s); return f ? +f[1] : undefined;
}
const MONTH = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
export function readDate(text: string, today = iso()): string | undefined {
  const mk = (y: number | undefined, m: number, d: number) => {
    if (m < 1 || m > 12 || d < 1 || d > 31) return; let yy = y ?? +today.slice(0, 4); if (yy < 100) yy += 2000;
    let s = `${yy}-${pad(m)}-${pad(d)}`; if (!y && s > today) s = `${yy - 1}-${pad(m)}-${pad(d)}`; return s <= today && diffDays(s, today) < 3700 ? s : undefined;
  };
  const M = MONTH.join('|'); let r: RegExpExecArray | null;
  if ((r = /\b(20\d{2})-(\d{2})-(\d{2})\b/.exec(text))) return mk(+r[1], +r[2], +r[3]);
  if ((r = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\.?\\s+(${M})[a-z]*\\.?,?\\s*(20\\d{2})?`, 'i').exec(text))) return mk(r[3] ? +r[3] : undefined, MONTH.indexOf(r[2].toLowerCase()) + 1, +r[1]);
  if ((r = new RegExp(`\\b(${M})[a-z]*\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s*(20\\d{2}))?\\b`, 'i').exec(text))) return mk(r[3] ? +r[3] : undefined, MONTH.indexOf(r[1].toLowerCase()) + 1, +r[2]);
  if ((r = /\b(\d{1,2})[./](\d{1,2})[./](20\d{2}|\d{2})\b/.exec(text))) return +r[2] > 12 ? mk(+r[3], +r[1], +r[2]) : mk(+r[3], +r[2], +r[1]);
  if (/\byesterday\b/i.test(text)) return addDays(today, -1);
  if (/\btoday\b/i.test(text)) return today;
}
const NOISE = /^(workouts?|benchmarks?|timers?|profile|overview|summary|history|statistics|stats|results?|find a .*|done|share|back|save|finish(ed)?|start workout|beginner|intermediate|advanced|elite|congratulations.*|well done.*|great.*|nice.*|get ready|(short |long )?rest|today|yesterday|completed|see all|read more|finger tests|disciplines|dynamic|endurance|strength|crimp|slopers?|pockets?|hang)\W*$/i;
/** Reads the text of a screenshot. Written against general patterns: a label next to, above or below its number. */
export function parseGrippy(raw: string, today = iso()): GrippyRead {
  const lines = raw.split(/\r?\n/).map(l => l.replace(/[|•©®]/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean);
  // The first line of a phone screenshot is the status bar with the clock.
  if (lines[0] && /^\W*\d{1,2}[:.]\d{2}\b/.test(lines[0]) && !/set|hang|rep|min|workout/i.test(lines[0])) lines.shift();
  const out: Partial<Record<Key, number>> = {}, put = (k: Key, v?: number) => { if (v !== undefined && !isNaN(v) && out[k] === undefined) out[k] = v; };
  lines.forEach((l, i) => {
    let rest = l; const found: { k: Key; at: number }[] = [];
    for (const [k, re] of LABEL) { const m = re.exec(rest); if (m) { found.push({ k, at: m.index }); rest = rest.slice(0, m.index) + '~'.repeat(m[0].length) + rest.slice(m.index + m[0].length); } }
    if (!found.length) return;
    found.sort((a, b) => a.at - b.at);
    if (/\d/.test(rest)) {
      if (found.length === 1) return put(found[0].k, value(found[0].k, rest.replace(/~+/g, ' ')));
      // Several pairs in one line: decide whether numbers stand before or after their labels.
      const parts = rest.split(/~+/), before = /\d/.test(parts[0]);
      found.forEach((f, n) => put(f.k, value(f.k, parts[before ? n : n + 1] ?? ''))); return;
    }
    for (const near of [lines[i - 1], lines[i + 1]]) {
      if (!near || LABEL.some(([, re]) => re.test(near)) || !/\d/.test(near)) continue;
      const tok = near.match(new RegExp(`${T}|[-+−]?${N}(?:\\s*(?:%|kg|\\/\\s*\\d+))?`, 'gi')) ?? [];
      if (near.replace(new RegExp(`${T}|${N}|kg`, 'gi'), '').replace(/[^a-z]/gi, '').length > 2) continue;
      if (tok.length === found.length) { found.forEach((f, n) => put(f.k, value(f.k, tok[n]))); return; }
    }
  });
  const text = lines.join('\n');
  if (out.dur === undefined) { const m = /(?<![\d:])(\d{1,2}:\d{2}(?::\d{2})?)(?!\s*(?:am|pm))(?![\d:])/i.exec(text); if (m && !new RegExp(`(?:at|,)\\s*${m[1]}`).test(text)) put('dur', seconds(m[1])); }
  if (out.kg === undefined) { const m = new RegExp(`([-+−]?${N})\\s*kg\\b`, 'i').exec(text); if (m) put('kg', num(m[1].replace('−', '-'))); }
  const name = lines.map(l => l.replace(/\s+\d+(?:[.,]\d)?k?\W*$/, m => (/k|[.,]/.test(m) ? '' : m)).trim()).find(l => /[a-z]{3}/i.test(l) && /^[A-Z0-9]/.test(l) && l.length <= 40 && !NOISE.test(l) && !LABEL.some(([, re]) => re.test(l)) && !readDate(l, today) && !new RegExp(`^(?:${T})$`, 'i').test(l) && (l.match(/[a-z]/gi)?.length ?? 0) / l.length > 0.55);
  const r: GrippyRead = { name, date: readDate(text, today), minutes: out.dur ? Math.max(1, Math.round(out.dur / 60)) : undefined, sets: out.sets, hangs: out.hangs, hangSec: out.hangSec, kg: out.kg, done: out.done };
  return Object.fromEntries(Object.entries(r).filter(([, v]) => v !== undefined)) as GrippyRead;
}
/** Screenshots belong together unless they clearly show different days or workouts. Returns indexes per workout. */
export function group(reads: GrippyRead[]): number[][] {
  const out: number[][] = [], clash = (a?: string, b?: string) => !!a && !!b && a.toLowerCase() !== b.toLowerCase();
  reads.forEach((r, i) => { const g = out.find(ix => ix.every(j => !clash(reads[j].date, r.date) && !clash(reads[j].name, r.name))); g ? g.push(i) : out.push([i]); });
  return out;
}
export const merge = (reads: GrippyRead[]): GrippyRead => reads.reduce((a, r) => ({ ...r, ...a }), {});
export const grippyText = (g: GrippyResult) => [g.sets !== undefined && `${g.sets} sets`, g.hangs !== undefined && `${g.hangs} hangs`, g.hangSec !== undefined && `${g.hangSec >= 100 ? `${Math.floor(g.hangSec / 60)}:${pad(g.hangSec % 60)} min` : `${g.hangSec} s`} hang time`, g.kg !== undefined && `${g.kg} kg`, g.done !== undefined && `${g.done}% completed`].filter(Boolean).join(', ');
