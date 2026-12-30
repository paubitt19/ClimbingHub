import type { Timer } from './player';
import { get } from './store';

let ctx: AudioContext | null = null;
let nodes: OscillatorNode[] = [];
let master: GainNode | null = null;
/** Must run inside a tap, or iOS keeps the audio muted. */
export function unlock() {
  const mode = get().settings.sound;
  try { const s = (navigator as any).audioSession; if (s) s.type = mode === 'loud' ? 'playback' : 'ambient'; } catch { /* not supported */ }
  if (mode === 'off') return;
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
export function clearCues() { nodes.forEach(n => { try { n.stop(); } catch { /* already stopped */ } }); nodes = []; }
/** Schedules all cues of a timer ahead of time, so they stay exact when the page is busy. */
export function scheduleCues(t: Timer, now = Date.now()) {
  clearCues();
  if (!ctx || t.pausedAt || get().settings.sound === 'off') return;
  if (ctx.state !== 'running') void ctx.resume();
  let at = t.t0;
  const push = (ms: number, f: number, d: number, v?: number) => { const w = (ms - now) / 1000; if (w > -0.05 && w < 3600) tone(ctx!.currentTime + Math.max(0, w), f, d, v); };
  t.segs.forEach((s, i) => {
    const end = at + s.dur * 1000, next = t.segs[i + 1];
    if (s.k !== 'climb') for (let c = 1; c <= 3; c++) if (s.dur > c + (s.k === 'off' ? 0 : 1)) push(end - c * 1000, 660, 0.09, 0.3);
    if (s.k === 'work' && s.dur >= 40) push(at + (s.dur / 2) * 1000, 520, 0.12, 0.25);
    if (next) push(end, next.k === 'work' ? 1050 : 440, next.k === 'work' ? 0.35 : 0.3, 0.55);
    else { push(end, s.k === 'rest' ? 1050 : 520, 0.3); if (s.k !== 'rest') push(end + 340, 780, 0.35); }
    at = end;
  });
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
