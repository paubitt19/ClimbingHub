import type { Seg, Timer } from './player';
import { get } from './store';

/* Two ways to make sound:
   - Web Audio mixes with music, but iOS suspends it when the phone locks.
   - One audio file per exercise, with silence between the beeps, is played like a song and can go on while locked. */
let ctx: AudioContext | null = null;
let nodes: OscillatorNode[] = [];
let master: GainNode | null = null;
export const lockMode = () => { const s = get().settings; return !!s.lock && s.sound !== 'off'; };
/** Must run inside a tap, or iOS keeps the audio muted. */
export function unlock() {
  const mode = get().settings.sound;
  try { const s = (navigator as any).audioSession; if (s) s.type = lockMode() || mode === 'loud' ? 'playback' : 'ambient'; } catch { /* not supported */ }
  if (mode === 'off' || lockMode()) return;
  try {
    const AC = window.AudioContext ?? (window as any).webkitAudioContext;
    ctx ??= new AC(); if (ctx!.state !== 'running') void ctx!.resume();
    if (!master) { master = ctx!.createGain(); master.gain.value = 0.9; master.connect(ctx!.destination); }
  } catch { ctx = null; }
}
function tone(when: number, freq: number, dur: number, vol = 0.5) {
  if (!ctx || !master) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'triangle'; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(vol, when + 0.01); g.gain.setValueAtTime(vol, when + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  o.connect(g).connect(master); o.start(when); o.stop(when + dur + 0.02); nodes.push(o);
  o.onended = () => { nodes = nodes.filter(n => n !== o); };
}
export interface Cue { at: number; f: number; d: number; v: number }
/** All beeps of a sequence, in seconds from its start. */
export function cuesOf(segs: Seg[]): Cue[] {
  const out: Cue[] = []; let at = 0;
  const push = (t: number, f: number, d: number, v = 0.5) => out.push({ at: t, f, d, v });
  segs.forEach((s, i) => {
    const end = at + s.dur, next = segs[i + 1];
    if (s.k !== 'climb') for (let c = 1; c <= 3; c++) if (s.dur > c + (s.k === 'off' ? 0 : 1)) push(end - c, 660, 0.09, 0.3);
    if (s.k === 'work' && s.dur >= 40) push(at + s.dur / 2, 520, 0.12, 0.25);
    if (next) push(end, next.k === 'work' || next.k === 'each' ? 1050 : 440, next.k === 'work' || next.k === 'each' ? 0.35 : 0.3, 0.55);
    else { push(end, s.k === 'rest' ? 1050 : 520, 0.3); if (s.k !== 'rest') push(end + 0.34, 780, 0.35); }
    at = end;
  });
  return out.sort((a, b) => a.at - b.at);
}
const RATE = 8000;
/** Renders beeps and silence into a small 8-bit mono WAV file. */
export function wavOf(cues: Cue[], seconds: number): Uint8Array<ArrayBuffer> {
  const n = Math.ceil(seconds * RATE), b = new Uint8Array(44 + n), v = new DataView(b.buffer), str = (o: number, s: string) => [...s].forEach((c, i) => (b[o + i] = c.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + n, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, RATE, true); v.setUint32(28, RATE, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); str(36, 'data'); v.setUint32(40, n, true);
  b.fill(128, 44);
  for (const c of cues) {
    const from = Math.round(c.at * RATE), len = Math.round(c.d * RATE), fade = RATE * 0.01;
    for (let i = 0; i < len; i++) { const at = from + i; if (at < 0 || at >= n) continue; const env = Math.min(1, i / fade, (len - i) / fade); b[44 + at] = Math.round(128 + 127 * Math.min(1, c.v * 1.5) * env * Math.sin((2 * Math.PI * c.f * i) / RATE)); }
  }
  return b;
}
let el: HTMLAudioElement | null = null, track: { from: number; end: number; url: string } | null = null, remote: ((playing: boolean) => void) | null = null;
const MAX = 45 * 60;
/** Lock-screen play and pause buttons control the workout timer. */
export const setRemote = (f: typeof remote) => { remote = f; };
function dropTrack() { if (el) el.pause(); if (track) URL.revokeObjectURL(track.url); track = null; try { if (navigator.mediaSession) navigator.mediaSession.playbackState = 'none'; } catch { /* optional */ } }
function play(cues: Cue[], seconds: number, end: number, title: string) {
  dropTrack(); el ??= new Audio();
  const url = URL.createObjectURL(new Blob([wavOf(cues, seconds + 1)], { type: 'audio/wav' }));
  track = { from: Date.now(), end, url }; el.src = url;
  void el.play().then(() => { if (track?.url === url) track.from = Date.now() - el!.currentTime * 1000; }).catch(() => undefined);
  try {
    const m = navigator.mediaSession; if (!m) return;
    m.metadata = new MediaMetadata({ title, artist: 'ClimbingHub', artwork: [{ src: new URL('icon-512.png', document.baseURI).href, sizes: '512x512', type: 'image/png' }] }); m.playbackState = 'playing';
    m.setActionHandler('play', () => remote?.(true)); m.setActionHandler('pause', () => remote?.(false));
  } catch { /* no lock-screen controls */ }
}
/** How far the audio track really played. Sets after this point were never announced. */
export const heardUntil = () => (track && el ? (el.ended ? Infinity : track.from + el.currentTime * 1000) : 0);
export function clearCues() { nodes.forEach(n => { try { n.stop(); } catch { /* already stopped */ } }); nodes = []; dropTrack(); }
/** Schedules all cues of a timer ahead of time, so they stay exact when the page is busy. `follow` is what comes after it without a tap. */
export function scheduleCues(t: Timer, follow: Seg[] = [], title = 'Timer', now = Date.now()) {
  if (t.pausedAt || get().settings.sound === 'off') return clearCues();
  const segs = lockMode() ? [...t.segs, ...follow] : t.segs, end = t.t0 + segs.reduce((s, x) => s + x.dur, 0) * 1000, left = (end - now) / 1000, off = (now - t.t0) / 1000;
  if (lockMode() && left <= MAX) {
    if (track && el && Math.abs(track.end - end) < 80) { if (el.paused && !el.ended && left > 0.2) { el.currentTime = Math.max(0, (now - track.from) / 1000); void el.play().catch(() => undefined); } return; }
    if (left < -0.5) return clearCues();
    return play(cuesOf(segs).filter(c => c.at > off - 0.05).map(c => ({ ...c, at: Math.max(0, c.at - off) })), Math.max(0, left), end, title);
  }
  clearCues();
  if (!ctx) return;
  if (ctx.state !== 'running') void ctx.resume();
  for (const c of cuesOf(segs)) { const w = c.at - off; if (w > -0.05 && w < 3600) tone(ctx.currentTime + Math.max(0, w), c.f, c.d, c.v); }
}
/** Thirty seconds with a beep every five, to try with the phone locked. */
export function lockTest() {
  try { const s = (navigator as any).audioSession; if (s) s.type = 'playback'; } catch { /* not supported */ }
  play([5, 10, 15, 20, 25, 30].map(at => ({ at, f: 1050, d: 0.35, v: 0.55 })), 31, Date.now() + 31000, 'Lock test');
}
export function say(text: string) {
  const s = get().settings; if (!s.voice || s.sound === 'off') return;
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'en-GB'; u.rate = 1.05; speechSynthesis.speak(u); } catch { /* not available */ }
}
let lock: any = null, want = false;
export let lockState: 'on' | 'off' | 'unsupported' = 'off';
export async function keepAwake(on: boolean) {
  want = on;
  if (!on) { try { await lock?.release(); } catch { /* already released */ } lock = null; lockState = 'off'; return; }
  if (!('wakeLock' in navigator)) { lockState = 'unsupported'; return; }
  if (lock && !lock.released) return;
  try { const l = await (navigator as any).wakeLock.request('screen'); if (!want) { void l.release(); return; } lock = l; lockState = 'on'; } catch { lockState = 'off'; }
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && want) void keepAwake(true); });
