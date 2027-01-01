import { useEffect, useState } from 'preact/hooks';
import type { Equip } from '../types';
import { EQUIP_LABEL } from '../data/exercises';
import { REFS, EVIDENCE } from '../data/refs';
import { exportJson, parseBackup, restore, setSettings, summary, useStore, type Data } from '../lib/store';
import { getTheme, setTheme, type Theme } from '../lib/theme';
import { iso, nice } from '../lib/date';
import { clearCues, lockTest, scheduleCues, unlock } from '../lib/audio';
import { Chips, Field, Page, Row, Seg, Sheet, Stepper, Tile, go, toast } from './bits';
import { saveWeight } from './Progress';
import { Figure } from './Figure';
import { PlanOptions, choosePlan } from './Plans';

const EQ = Object.entries(EQUIP_LABEL) as [Equip, string][];
export const standalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
export async function exportBackup() {
  const name = `climbinghub-${iso()}.json`, file = new File([exportJson()], name, { type: 'application/json' });
  try { if (navigator.canShare?.({ files: [file] }) && /iPhone|iPad|Android/.test(navigator.userAgent)) await navigator.share({ files: [file] }); else { const u = URL.createObjectURL(file), a = document.createElement('a'); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); } setSettings({ lastBackup: Date.now() }); toast('Backup created'); }
  catch (e: any) { if (e?.name !== 'AbortError') toast('The backup could not be created'); }
}
export function More() {
  const last = useStore().settings.lastBackup, [theme, setT] = useState<Theme>(getTheme);
  return <Page title="More"><Field label="Appearance"><Seg label="Appearance" value={theme} onChange={t => { setTheme(t); setT(t); }} options={[['light', 'Light'], ['dark', 'Dark'], ['system', 'As system']]} /></Field><div class="list"><Row left={<Tile t="fingers" n="log" />} title="Plan" sub="Choose a plan, weekly goals or neither" onClick={() => go('/plans')} /><Row left={<Tile t="endurance" n="out" />} title="Save a backup" sub={last ? `Last saved ${nice(iso(new Date(last)))}` : 'Not saved yet'} onClick={exportBackup} /><Row left={<Tile t="flex" n="book" />} title="Research" sub="The studies behind the training" onClick={() => go('/evidence')} /><Row left={<Tile t="easy" n="gear" />} title="Settings" sub="Body weight, equipment, timer sound, backup import" onClick={() => go('/settings')} />{!standalone() && <Row left={<Tile t="power" n="phone" />} title="Install on iPhone" sub="Use it offline and full screen" onClick={() => go('/install')} />}</div>
    <p class="dim">ClimbingHub is a training log, not medical advice. If something hurts, stop and have it checked. Version {__VERSION__}.</p></Page>;
}
export function SettingsPage() {
  const d = useStore(), s = d.settings, [imp, setImp] = useState<Data | null>(null), [pers, setPers] = useState<boolean | null>(null), [lt, setLt] = useState(false);
  useEffect(() => { navigator.storage?.persisted?.().then(setPers).catch(() => undefined); }, []);
  const read = async (f?: File) => { if (!f) return; try { setImp(parseBackup(await f.text())); } catch (e: any) { toast(e.message); } };
  return <Page title="Settings" onBack="/more">
    <section><h2>You</h2><Field label="Body weight" hint="Needed for hang and pull-up loads. It stays on this phone."><Stepper label="Body weight" value={s.bodyweight ?? undefined} min={30} max={200} step={0.5} unit="kg" onChange={saveWeight} /></Field>
      <Field label="Hangboard edge" hint="Always test and train on the same edge."><Stepper label="Edge" value={s.edge} min={6} max={45} unit="mm" onChange={edge => setSettings({ edge })} /></Field>
      <Field label="Smallest weight step"><Seg label="Weight step" value={String(s.step)} onChange={v => setSettings({ step: +v })} options={[['0.5', '0.5 kg'], ['1.25', '1.25 kg'], ['2.5', '2.5 kg']]} /></Field></section>
    <section><h2>Equipment</h2><Field label="At the gym"><Chips label="Gym equipment" all={EQ} value={s.gym} onChange={gym => setSettings({ gym })} /></Field><Field label="At home"><Chips label="Home equipment" all={EQ.filter(e => !['wall', 'rope', 'kilter'].includes(e[0]))} value={s.home} onChange={home => setSettings({ home })} /></Field></section>
    <section><h2>Timer</h2><Field label="Sound" hint={s.sound === 'mix' ? 'Plays with your music, but the silent switch mutes it.' : s.sound === 'loud' ? 'Plays even in silent mode, but may pause your music.' : 'No sound cues.'}><Seg label="Sound" value={s.sound} onChange={sound => { setSettings({ sound }); }} options={[['mix', 'With music'], ['loud', 'Always'], ['off', 'Off']]} /></Field>
      <button class="btn ghost" onClick={() => { unlock(); scheduleCues({ segs: [{ k: 'prep', dur: 4 }, { k: 'work', dur: 2 }], t0: Date.now() }); }}>Test the sound</button>
      {s.sound !== 'off' && <Field label="Keep going when the phone locks" hint={s.lock ? 'Beeps for all sets of an exercise play as one track, with controls on the lock screen. This pauses your music.' : 'Off: beeps mix with your music, but stop when the phone locks. The screen stays on during a workout.'}><Seg label="Keep going when the phone locks" value={s.lock ? 'on' : 'off'} onChange={v => { clearCues(); setSettings({ lock: v === 'on' }); }} options={[['off', 'Off'], ['on', 'On']]} /></Field>}
      {s.lock && s.sound !== 'off' && <><button class="btn ghost" onClick={() => { lockTest(); setLt(true); }}>Test it with the phone locked</button>{lt && <p class="note">Lock your phone now. You should hear a beep every 5 seconds, six in total. If they stop, your iPhone does not allow it for installed apps: turn this off and leave the screen on.</p>}</>}
      <Field label="Spoken cues"><Seg label="Spoken cues" value={s.voice ? 'on' : 'off'} onChange={v => setSettings({ voice: v === 'on' })} options={[['off', 'Off'], ['on', 'On']]} /></Field>
      <Field label="Time to get ready"><Stepper label="Get ready" value={s.prep} min={3} max={30} unit="s" onChange={prep => setSettings({ prep })} /></Field></section>
    <section><h2>Backup</h2><p>Your data is only on this phone. {pers ? 'The browser has marked it as permanent. ' : ''}Deleting the app from your Home Screen deletes the data too, so export a backup every few weeks.</p><p class="dim">{summary(d)}. {s.lastBackup ? `Last backup ${nice(iso(new Date(s.lastBackup)))}.` : 'No backup yet.'}</p>
      <button class="btn" onClick={exportBackup}>Export backup</button><label class="btn ghost file">Import backup<input type="file" accept="application/json,.json" onChange={e => { void read(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }} /></label></section>
    {imp && <Sheet title="Replace all data?" onClose={() => setImp(null)}><p>The backup contains {summary(imp)}.</p><p>This phone has {summary(d)}. They will be replaced.</p><button class="btn big" onClick={() => { restore(imp); setImp(null); toast('Backup imported'); }}>Replace with backup</button><button class="btn ghost" onClick={() => setImp(null)}>Cancel</button></Sheet>}
  </Page>;
}
export function EvidencePage() {
  return <Page title="Research" onBack="/more"><p>These studies shape the workouts and stretching routines. The summaries are based on abstracts and published summaries, not on a full reading of every paper. Follow the links to check them yourself.</p>
    <dl class="ev-key">{Object.entries(EVIDENCE).map(([k, v]) => <div key={k}><dt class={`ev ev-${k}`}>{v.label}</dt><dd>{v.text}</dd></div>)}</dl>
    {(['Stretching', 'Fingers and climbing', 'Strength and muscle', 'Injury and recovery'] as const).map(t => <section key={t}><h2>{t}</h2>{REFS.filter(r => r.topic === t).map(r => <article class="ref" key={r.id}><h3>{r.title}</h3><p class="dim">{r.short}, {r.where}. {r.design}. <span class={`ev ev-${r.level}`}>{EVIDENCE[r.level].label}</span></p><p>{r.finding}</p><p><b>Limits:</b> {r.limits}</p><a href={r.url} target="_blank" rel="noopener">Read the study</a></article>)}</section>)}
    <section><h2>What is not proven</h2><ul><li>No study tested these exact plans.</li><li>Pinch training, 4×4s, traverse intervals and limit bouldering rest on coaching practice.</li><li>Better flexibility has not been shown to directly raise climbing grades.</li><li>The way the app adjusts your loads is a rule of thumb.</li></ul></section></Page>;
}
export const InstallPage = () => <Page title="Install on iPhone" onBack="/more">{standalone() && <p class="note">You are already using the installed app.</p>}<ol class="big-list"><li>Open this page in Safari.</li><li>Tap the Share button. On newer iPhones it may be inside the menu with three dots.</li><li>Choose “Add to Home Screen”. If you see “Open as Web App”, leave it on.</li><li>Open ClimbingHub from your Home Screen once while online. After that it works offline.</li></ol><p>Install it before you log anything. Safari and the Home Screen app keep separate data. If you already have data here, export a backup and import it in the installed app.</p></Page>;

export function Onboarding() {
  const d = useStore(), s = d.settings, [n, setN] = useState(0), [kg, setKg] = useState<number | undefined>(s.bodyweight ?? undefined), [plan, setPlan] = useState<Parameters<typeof choosePlan>[0] | null>(null);
  const end = () => { if (kg) saveWeight(kg); setSettings({ onboarded: true }); if (plan) choosePlan(plan); navigator.storage?.persist?.().catch(() => undefined); go('/'); };
  return <main class="page onboard">
    {n === 0 && <><div class="hero"><Figure id="easyclimb" animate /></div><h1>Stronger fingers, harder climbs, deeper splits</h1><p class="lead">Structured plans or relaxed weekly goals, a log for everything you climb, and stretching days at home. It works offline, and your data stays on this phone.</p>{!standalone() && <p class="note">On iPhone, <a href="#/install">add it to your Home Screen</a> before you start, because the installed app keeps its own data.</p>}<button class="btn big" onClick={() => setN(1)}>Set up</button></>}
    {n === 1 && <><h1>Body weight</h1><p>The app needs it to calculate loads for hangs and pull-ups. You can skip this and add it later.</p><Stepper label="Body weight" value={kg} min={30} max={200} step={0.5} unit="kg" onChange={setKg} /><button class="btn big" onClick={() => setN(2)}>{kg ? 'Continue' : 'Skip for now'}</button></>}
    {n === 2 && <><h1>Your equipment</h1><Field label="At the gym"><Chips label="Gym equipment" all={EQ} value={s.gym} onChange={gym => setSettings({ gym })} /></Field><Field label="At home" hint="The stretching days need none of this."><Chips label="Home equipment" all={EQ.filter(e => !['wall', 'rope', 'kilter'].includes(e[0]))} value={s.home} onChange={home => setSettings({ home })} /></Field><button class="btn big" onClick={() => setN(3)}>Continue</button></>}
    {n === 3 && <><h1>Before you train</h1><ul class="big-list"><li>Warm up your fingers in steps, every time.</li><li>Stop a hang when your grip opens, not when you fall off.</li><li>Sharp pain, a pop or swelling ends the session.</li><li>The structured plans suit healthy adults with hangboard experience. If you are injured, ask a doctor or physio first.</li></ul><button class="btn big" onClick={() => setN(4)}>Understood</button></>}
    {n === 4 && <><h1>How do you want to train?</h1><p>You can change this at any time.</p><PlanOptions value={plan} onPick={setPlan} /><button class="btn big" disabled={!plan} onClick={end}>{plan === 'full' || plan === 'six' ? 'Start the plan' : 'Start'}</button></>}
    {n > 0 && <button class="link" onClick={() => setN(n - 1)}>Back</button>}
  </main>;
}
