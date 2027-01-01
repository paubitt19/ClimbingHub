import { Component, render, type ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow-condensed/latin-600.css';
import './style.css';
import { watchTheme } from './lib/theme';
import { forgetData, load, useStore } from './lib/store';
import { Icon, Page, Toast, bumpNav, go } from './ui/bits';
import { PlanPage, Today } from './ui/Today';
import { Builder, ExerciseForm, ExercisePage, Train, WorkoutPage } from './ui/Library';
import { LogPage, SessionPage } from './ui/Log';
import { ClimbsPage } from './ui/Climbs';
import { Progress, TestsPage } from './ui/Progress';
import { EvidencePage, InstallPage, More, Onboarding, SettingsPage, exportBackup } from './ui/Settings';
import { Player } from './ui/Player';
import { PlansPage } from './ui/Plans';
import { GrippyPage } from './ui/GrippyImport';

const TABS: [string, string, string][] = [['/', 'Today', 'today'], ['/train', 'Train', 'train'], ['/log', 'Log', 'log'], ['/progress', 'Progress', 'progress'], ['/more', 'More', 'more']];
const PARENT: Record<string, string> = { workout: '/train', exercise: '/train', build: '/train', 'exercise-new': '/train', session: '/log', climbs: '/log', tests: '/progress', plan: '/', plans: '/', grippy: '/log', settings: '/more', evidence: '/more', install: '/more' };
const read = () => location.hash.slice(1) || '/';
class Guard extends Component<{ children: ComponentChildren }, { e?: Error }> {
  state: { e?: Error } = {};
  static getDerivedStateFromError(e: Error) { return { e }; }
  render() { return this.state.e ? <Page title="Something went wrong"><p>The app hit an error: {this.state.e.message}</p><p>Your saved data is not affected.</p><button class="btn" onClick={() => { location.hash = '/'; location.reload(); }}>Restart the app</button><button class="btn ghost" onClick={exportBackup}>Export backup</button></Page> : this.props.children; }
}
function App() {
  const d = useStore(), [path, setPath] = useState(read);
  useEffect(() => { const f = () => { bumpNav(); setPath(read()); scrollTo(0, 0); }; addEventListener('hashchange', f); if (read() !== path) setPath(read()); return () => removeEventListener('hashchange', f); }, []);
  const [, a, b] = path.split('/');
  if (!d.settings.onboarded && a !== 'install' && a !== 'evidence') return <Onboarding />;
  const view = a === '' ? <Today /> : a === 'train' ? <Train /> : a === 'log' ? <LogPage /> : a === 'progress' ? <Progress /> : a === 'more' ? <More /> : a === 'workout' ? <WorkoutPage id={b} key={b} /> : a === 'exercise' ? <ExercisePage id={b} key={b} /> : a === 'exercise-new' ? <ExerciseForm id={b} key={b} /> : a === 'build' ? <Builder id={b} key={b} /> : a === 'session' ? <SessionPage id={b} key={b} /> : a === 'climbs' ? <ClimbsPage /> : a === 'tests' ? <TestsPage /> : a === 'plan' ? <PlanPage /> : a === 'plans' ? <PlansPage /> : a === 'grippy' ? <GrippyPage /> : a === 'settings' ? <SettingsPage /> : a === 'evidence' ? <EvidencePage /> : a === 'install' ? <InstallPage /> : a === 'play' ? <Player /> : <Page title="Not found"><p>This page does not exist.</p><button class="btn" onClick={() => go('/')}>Go to Today</button></Page>;
  const tab = PARENT[a] ?? '/' + a;
  return <><div class="cap" aria-hidden="true" /><Guard key={path}>{view}</Guard>{a !== 'play' && d.settings.onboarded && <nav class="tabs" aria-label="Main">{TABS.map(([p, t, i]) => <a key={p} href={'#' + p} aria-current={tab === p ? 'page' : undefined}><Icon n={i} /><span>{t}</span></a>)}</nav>}<Toast /><Update /></>;
}
let waiting: ServiceWorker | null = null; let notify: (() => void) | null = null;
function Update() { const [, t] = useState(0); useEffect(() => { notify = () => t(x => x + 1); }, []); return waiting && read() !== '/play' ? <div class="update"><span>A new version is ready.</span><button class="btn small" onClick={() => waiting?.postMessage('skip')}>Update</button></div> : null; }
if ('serviceWorker' in navigator && import.meta.env.PROD) addEventListener('load', async () => {
  try {
    const r = await navigator.serviceWorker.register('./sw.js'); const had = !!navigator.serviceWorker.controller;
    const check = () => { if (r.waiting && had) { waiting = r.waiting; notify?.(); } }; check();
    r.addEventListener('updatefound', () => r.installing?.addEventListener('statechange', check));
    let once = false; navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !once) { once = true; location.reload(); } });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void r.update().catch(() => undefined); });
  } catch { /* the app still works online */ }
});
watchTheme();
const root = document.getElementById('app')!;
const Locked = () => <Page title="Your data could not be opened"><p>Your phone did not give the app access to its saved data. This is usually temporary. Close the app completely and open it again, or try now.</p><button class="btn big" onClick={() => location.reload()}>Try again</button><button class="btn danger" onClick={() => { if (confirm('Start empty? Only do this if you have a backup or no data to lose.')) { forgetData(); location.reload(); } }}>Start with empty data</button></Page>;
load().then(() => render(<App />, root), () => render(<Locked />, root));
