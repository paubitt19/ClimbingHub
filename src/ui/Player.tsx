import { useEffect, useRef, useState } from 'preact/hooks';
import type { Item, SetLog } from '../types';
import { exById, exName, useStore } from '../lib/store';
import { addItem, addRound, addSet, ahead, checklist, editSet, restAfter, tickOff, elapsed, entryOf, itemAt, itemDone, loadActive, nextPosition, partial, patchItem, pause, pos, resume, saveActive, segsFor, setsDone, total, type Active, type SegKind, type Timer } from '../lib/player';
import { clearCues, heardUntil, keepAwake, lockMode, lockState, say, scheduleCues, setRemote, unlock } from '../lib/audio';
import { fmtLoad, suggest } from '../lib/loads';
import { defaultItem, isWall, itemSeconds, itemSides, itemTarget } from '../data/workouts';
import { CAT_LABEL, EXERCISES } from '../data/exercises';
import { Figure } from './Figure';
import { Effort, Icon, Page, Row, Seg, Sheet, Stepper, Text, back, go, toast } from './bits';
import { ExerciseInfo } from './Library';
import { ClimbForm } from './Climbs';
import { discard, finish } from './session';
import { clock } from '../lib/date';
import { grippyText, type GrippyRead } from '../lib/grippy';
import { GrippyScan } from './GrippyImport';

const LABEL: Record<SegKind, string> = { prep: 'Get ready', work: 'Hold', off: 'Shake out', switch: 'Change sides', rest: 'Rest', climb: 'Climb', each: 'Climb' };
const RIR: [number, string][] = [[4, 'Easy'], [2, 'Good'], [1, 'Hard'], [0, 'Limit']];
const GRIPPY = 'https://apps.apple.com/app/grippy-beastmaker-workouts/id1505768255';

export function Player() {
  const d = useStore(), st = d.settings;
  const [a, setA] = useState<Active | null>(loadActive);
  const [, tick] = useState(0);
  const [sheet, setSheet] = useState<'' | 'list' | 'info' | 'swap' | 'climb' | 'quit' | 'grippy' | 'add'>(''), [info, setInfo] = useState<string | null>(null);
  const [ended, setEnded] = useState(false);
  const ref = useRef(a); ref.current = a;
  const up = (n: Active) => { ref.current = n; saveActive(n); setA(n); };

  /** Moves to an item and fills in the suggested load. */
  const ready = (n: Active, b: number, i: number, keep = false): Active => {
    const it = n.workout.blocks[b].items[i], ex = exById(it.ex), prev = n.entries[`${b}-${i}`]?.sets.at(-1);
    const s = suggest(it, { tests: d.tests, sessions: d.sessions, bw: st.bodyweight, step: st.step, ease: n.ease });
    let draft: SetLog = { w: s.w, reps: it.mode === 'reps' ? s.reps ?? it.reps?.[0] : undefined }, why = s.why;
    if (prev && !prev.skipped) {
      draft = { w: prev.w, reps: it.mode === 'reps' ? prev.reps : undefined };
      if (prev.rir === 0 && (it.rir ?? 2) > 0 && prev.w !== undefined && ex && !it.test) {
        const t = ex.load === 'added' ? (st.bodyweight ?? 70) * 0.04 : prev.w * 0.05, w = Math.floor((prev.w - t) / st.step) * st.step;
        draft.w = ex.load === 'external' ? Math.max(0, w) : w; why = 'The last set was at your limit, so this one is a little lighter.';
      }
    } else if (it.test && draft.w === undefined) draft.w = ex?.load === 'added' ? 0 : undefined;
    return { ...n, b, i, phase: 'ready', timer: undefined, ask: false, draft: keep ? n.draft : draft, why };
  };
  useEffect(() => { if (a && a.phase === 'ready' && a.draft.w === undefined && a.draft.reps === undefined && !entryOf(a)) up(ready(a, a.b, a.i)); }, []);

  useEffect(() => {
    if (!a) return; void keepAwake(true).then(() => tick(x => x + 1));
    if (a.timer) sched(a);
    setRemote(on => { const n = ref.current; if (n?.timer && !!n.timer.pausedAt === on) toggle(); });
    const h = setInterval(() => step(), 100);
    const vis = () => { if (document.visibilityState === 'visible') { step(); const n = ref.current; if (n?.timer) sched(n); } };
    document.addEventListener('visibilitychange', vis);
    return () => { clearInterval(h); document.removeEventListener('visibilitychange', vis); clearCues(); setRemote(null); void keepAwake(false); };
  }, []);

  const sched = (n: Active) => scheduleCues(n.timer!, ahead(n), exName(itemAt(n)!.ex));
  const toggle = () => { const n = ref.current!, t = n.timer!.pausedAt ? resume(n.timer!, Date.now()) : pause(n.timer!, Date.now()), m = { ...n, timer: t }; sched(m); up(m); };
  const startTimer = (n: Active, t: Timer, phase: Active['phase']): Active => { const m = { ...n, timer: t, phase }; sched(m); return m; };
  const rest = (n: Active, t0 = Date.now()): Active => {
    const it = itemAt(n)!, nx = nextPosition(n);
    if (!nx) { clearCues(); return { ...n, phase: 'finish', timer: undefined }; }
    const secs = restAfter(it, itemDone(n, n.b, n.i));
    if (!secs) { clearCues(); return { ...ready(n, ...nx), ask: true }; }
    say('Rest');
    return startTimer(n, { segs: [{ k: 'rest', dur: secs }], t0 }, 'rest');
  };
  const begin = (n: Active, prep = st.prep, t0 = Date.now()) => { const it = itemAt(n)!; return startTimer(n, { segs: segsFor(it, prep), t0 }, 'work'); };
  const logAuto = (n: Active, sec?: number, reps?: number, t0?: number): Active => { const it = itemAt(n)!; return rest(addSet(n, { w: exById(it.ex)?.load === 'none' ? undefined : n.draft.w, sec: sec ?? it.work, reps, bw: st.bodyweight ?? undefined }), t0); };

  const lastSeg = useRef('');
  function step() {
    const n = ref.current; tick(x => x + 1);
    if (!n?.timer) return;
    const p = pos(n.timer, Date.now()), it = itemAt(n)!;
    const id = `${n.timer.t0}-${p.i}`;
    if (id !== lastSeg.current) { lastSeg.current = id; if (p.seg.k === 'switch') say('Change sides'); if (p.seg.k === 'work' && !p.done && it.mode === 'time') say('Go'); }
    if (!p.done || n.timer.pausedAt) return;
    // With the locked-phone track, sets go on as long as their beeps were really played. Each timer starts exactly where the last one ended.
    const end = n.timer.t0 + total(n.timer) * 1000, heard = lockMode() && heardUntil() >= end - 1500, from = heard ? end : Date.now();
    if (n.phase === 'work' && it.mode !== 'climb') { up(logAuto(n, undefined, it.mode === 'repeater' ? it.reps![1] : undefined, from)); if (heard) step(); return; }
    if (n.phase === 'work' && it.every) return up(rest(addRound(n, it.every * it.reps![1], it.reps![1])));
    if (n.phase === 'rest') {
      const nx = nextPosition(n); if (!nx) return up({ ...n, phase: 'finish', timer: undefined });
      const same = nx[0] === n.b && nx[1] === n.i, r = ready(n, ...nx);
      // Hands-free: timed sets of the same exercise go straight on, unless the app was in the background.
      if (same && (it.mode === 'time' || it.mode === 'repeater') && !it.test && (p.over < 3 || heard)) { up(begin(r, 0, from)); if (heard) step(); return; }
      clearCues(); up(r);
    }
  }
  if (!a) return <Page title="Workout" onBack="/"><p>There is no workout in progress.</p><button class="btn" onClick={() => go('/train')}>Choose a workout</button></Page>;
  if (a.phase === 'finish' || ended) return <Finish a={a} step={st.step} onEdit={q => { const [b, i] = a.last!; up(editSet(a, b, i, setsDone(a, b, i) - 1, q)); }} onBack={() => { setEnded(false); const nx = nextPosition(a); up(nx ? ready(a, ...nx) : { ...ready(a, a.b, a.i), phase: 'ready' }); }} />;

  const it = itemAt(a)!, ex = exById(it.ex), now = Date.now(), p = a.timer ? pos(a.timer, now) : null;
  const done = setsDone(a), nx = nextPosition(a), nextIt = nx && a.workout.blocks[nx[0]].items[nx[1]];
  const all = a.workout.blocks.flatMap((b, x) => b.items.map((_, y) => itemDone(a, x, y))), progress = all.filter(Boolean).length / all.length;
  const loaded = ex?.load !== 'none' && it.mode !== 'climb' && it.mode !== 'grippy';
  const jump = (b: number, i: number) => { clearCues(); up(ready(a, b, i)); setSheet(''); };
  const skip = () => { const n = { ...a }; let m: Active = n; for (let k = done; k < it.sets; k++) m = addSet(m, { skipped: true }); const q = nextPosition(m); clearCues(); up(q ? ready(m, ...q) : { ...m, phase: 'finish', timer: undefined }); };
  const stopSet = () => {
    const r = partial(a.timer!, now); clearCues();
    if (it.mode === 'climb') { const prep = it.every ? st.prep : 0, sec = Math.max(0, Math.round(elapsed(a.timer!, now) - prep)); if (it.every && sec < 1) return up({ ...a, phase: 'ready', timer: undefined }); return up(rest(addRound(a, sec, it.every ? Math.min(it.reps![1], Math.ceil(sec / it.every)) : undefined))); }
    if (r.sec < 1) return up({ ...a, phase: 'ready', timer: undefined });
    up(logAuto(a, it.mode === 'repeater' ? it.work : r.sec, it.mode === 'repeater' ? r.hangs : undefined));
  };
  const addRest = (s: number) => { const t = { ...a.timer!, segs: [{ ...a.timer!.segs[0], dur: Math.max(1, a.timer!.segs[0].dur + s) }] }, m = { ...a, timer: t }; sched(m); up(m); };
  const rounds = it.mode === 'climb' && it.sets > 1 && !it.every, per = it.every ? (it.every === 60 ? 'minute' : it.every % 60 ? `${it.every} seconds` : `${it.every / 60} minutes`) : '';
  const ticks = a.phase === 'ready' ? checklist(a) : [];
  const flood = a.phase === 'work' && p && !p.done ? p.seg.k : a.phase === 'rest' ? 'rest' : '';

  const Header = <header class="play-head"><button class="icon-btn" aria-label="Leave workout" onClick={() => setSheet('quit')}><Icon n="close" /></button>
    <div class="bar" role="progressbar" aria-label="Workout progress" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${progress * 100}%` }} /></div>
    <button class="icon-btn" aria-label="All exercises" onClick={() => setSheet('list')}><Icon n="list" /></button></header>;

  return <main class={`play t-${a.workout.tape} ${flood ? 'is-' + flood : ''}`}>
    {Header}
    {ticks.length > 0 && <section class="ready"><h1>{a.workout.blocks[a.b].title}</h1><p>Do these at your own pace, one after the other.</p>
      <div class="list">{ticks.map(([x, y]) => { const m = a.workout.blocks[x].items[y]; return <Row key={y} left={<span class="thumb"><Figure id={m.ex} /></span>} title={exName(m.ex)} sub={itemTarget(m)} onClick={() => setInfo(m.ex)} right={<Icon n="info" />} />; })}</div>
      <div class="play-foot"><button class="btn big" onClick={() => { unlock(); const n = tickOff(a, ticks), q = nextPosition(n); up(q ? ready(n, ...q) : { ...n, phase: 'finish' }); }}>All done</button><div class="foot-row"><button class="link" onClick={() => up({ ...a, guided: true })}>Guide me with timers</button></div></div></section>}
    {a.phase === 'ready' && !ticks.length && <section class={`ready ${loaded && it.mode === 'reps' ? 'full' : ''}`}>
      {a.ask && a.last && <LastSet a={a} at={a.last} short step={st.step} onEdit={q => up(editSet(a, a.last![0], a.last![1], setsDone(a, ...a.last!) - 1, q))} />}
      <button class="play-fig" onClick={() => setSheet('info')} aria-label={`How to do: ${ex?.name}`}><Figure id={it.ex} animate /></button>
      <h1>{ex?.name ?? 'Exercise'}</h1>
      <p class="target">{it.sets > 1 && !it.test ? `${it.mode === 'climb' ? 'Round' : 'Set'} ${done + 1} of ${it.sets}. ` : it.test ? `Try ${done + 1}. ` : ''}{it.mode === 'reps' ? `${it.reps![0] === it.reps![1] ? it.reps![0] : it.reps!.join('–')} reps${itemSides(it) ? ' per side' : ''}` : it.mode === 'time' ? `${it.work} seconds${itemSides(it) ? ' per side' : ''}` : it.mode === 'repeater' ? (it.test ? 'As many hangs as you can' : `${it.reps![1]} hangs of ${it.work} seconds`) : it.every ? `${it.reps![1]} problems, a new one every ${per}` : rounds ? `About ${it.minutes} minutes` : `${it.minutes} minutes`}{it.rir !== undefined && st.rpeHints && !it.test ? `, stop with ${it.rir === 0 ? 'nothing' : it.rir >= 3 ? '3 or more' : it.rir} ${it.mode === 'reps' ? (it.rir === 1 ? 'rep' : 'reps') : ''} left` : ''}</p>
      {it.note && <p class="note">{it.note}</p>}
      {ex && isWall(it.ex) && !it.note && (ex.cat === 'drill' || rounds || it.every || it.mode === 'time' ? <ol class="how">{ex.steps.map(s => <li key={s}>{s}</li>)}</ol> : <p class="note">{ex.steps[0]}</p>)}
      {loaded && <div class="load"><Stepper label="Load" value={a.draft.w} step={st.step} min={ex?.load === 'added' ? -80 : 0} max={400} unit="kg" onChange={w => up({ ...a, draft: { ...a.draft, w } })} /><p>{ex?.load === 'added' && <b>{a.draft.w === undefined ? 'Added weight' : fmtLoad(a.draft.w, 'added')}. </b>}{a.why}</p></div>}
      {it.mode === 'reps' && <Stepper label="Reps" value={a.draft.reps} step={1} min={0} max={100} unit="reps" onChange={reps => up({ ...a, draft: { ...a.draft, reps } })} />}
      <div class="play-foot">
        {it.mode === 'grippy' ? <><a class="btn big" href={GRIPPY} target="_blank" rel="noopener">Open Grippy in the App Store <Icon n="out" size={20} /></a><button class="btn ghost" onClick={() => setSheet('grippy')}>Log my Grippy session</button></>
          : it.mode === 'reps' ? <button class="btn big" onClick={() => { unlock(); up(rest(addSet(a, { ...a.draft, w: loaded ? a.draft.w : undefined, bw: st.bodyweight ?? undefined }))); }}>Set done</button>
          : <button class="btn big" onClick={() => { unlock(); up(begin(a)); }}>{rounds || it.every ? 'Start round' : it.mode === 'climb' ? 'Start climbing' : it.mode === 'repeater' ? 'Start hangs' : 'Start timer'}</button>}
        <div class="foot-row"><button class="link" onClick={() => setSheet('info')}>How to</button><button class="link" onClick={() => setSheet('swap')}>Swap</button><button class="link" onClick={skip}>{it.test && done ? 'Test finished' : 'Skip'}</button></div>
      </div></section>}

    {a.phase === 'work' && p && <section class="timer">
      <p class="t-label">{it.mode === 'climb' && !(it.every && (p.seg.k === 'prep' || a.timer!.pausedAt)) ? (it.every ? `Problem ${p.seg.n} of ${it.reps![1]}` : rounds ? `Round ${done + 1} of ${it.sets}` : ex?.name) : a.timer!.pausedAt ? 'Paused' : p.seg.k === 'work' && ex?.cat !== 'stretch' && ex?.cat !== 'core' && it.mode === 'repeater' ? 'Hang' : p.seg.k === 'work' && isWall(it.ex) ? 'Climb' : LABEL[p.seg.k]}</p>
      <Big s={rounds ? clock(elapsed(a.timer!, now)) : (it.mode === 'climb' && !it.every) || p.left > 99 ? clock(p.left) : String(Math.ceil(p.left))} />
      <p class="t-sub">{it.every ? (p.seg.k === 'prep' ? 'Go to your first problem.' : p.seg.n === it.reps![1] ? 'Last problem of this round.' : 'Climb, then rest until the signal.') : rounds ? ex?.name : it.mode === 'climb' ? (p.done ? 'Time is up. Finish your last try.' : it.note ?? ex?.steps[1]) : it.mode === 'repeater' ? `Hang ${Math.min(p.seg.n ?? 1, it.reps![1])}${it.test ? '' : ` of ${it.reps![1]}`}` : `${ex?.name}${p.seg.side ? `, ${p.seg.side === 1 ? 'first' : 'second'} side` : p.seg.k === 'switch' ? ', second side next' : ''}`}</p>
      {it.mode !== 'climb' && loaded && <p class="t-load">{fmtLoad(a.draft.w, ex!.load)}</p>}
      <div class="t-track"><i style={{ width: `${Math.min(100, (elapsed(a.timer!, now) / total(a.timer!)) * 100)}%` }} /></div>
      <div class="play-foot">{rounds ? <button class="btn big" onClick={stopSet}>Round done</button> : it.mode === 'climb' && <button class="btn big" onClick={() => setSheet('climb')}>Log a climb</button>}
        <div class="two"><button class="btn ghost" onClick={toggle}>{a.timer!.pausedAt ? 'Resume' : 'Pause'}</button>{rounds ? <button class="btn ghost" onClick={() => setSheet('climb')}>Log a climb</button> : <button class={`btn ${it.mode === 'climb' ? 'ghost' : ''}`} onClick={stopSet}>{it.every ? 'End round' : it.mode === 'climb' ? 'Finish block' : 'End set'}</button>}</div></div>
    </section>}

    {a.phase === 'rest' && p && <section class="timer">
      <p class="t-label">{a.timer!.pausedAt ? 'Paused' : 'Rest'}</p>
      <Big s={clock(p.left)} />
      <div class="two slim"><button class="btn ghost" onClick={() => addRest(-15)}>−15 s</button><button class="btn ghost" onClick={toggle}>{a.timer!.pausedAt ? 'Resume' : 'Pause'}</button><button class="btn ghost" onClick={() => addRest(30)}>+30 s</button></div>
      {entryOf(a) && <LastSet a={a} at={[a.b, a.i]} step={st.step} onEdit={q => up(editSet(a, a.b, a.i, done - 1, q))} />}
      <div class="play-foot"><p class="next">Next: <b>{nextIt && exName(nextIt.ex)}</b>{nextIt === it ? `, ${it.mode === 'climb' ? 'round' : 'set'} ${done + 1}${it.test ? '' : ` of ${it.sets}`}` : nextIt ? `, ${itemTarget(nextIt)}` : ''}</p><button class="btn big" onClick={() => { unlock(); clearCues(); up(ready(a, ...nx!)); }}>Skip rest</button></div>
    </section>}

    {info && <Sheet title={exName(info)} onClose={() => setInfo(null)}><ExerciseInfo id={info} /></Sheet>}
    {sheet === 'info' && <Sheet title={ex?.name ?? ''} onClose={() => setSheet('')}><ExerciseInfo id={it.ex} /></Sheet>}
    {sheet === 'climb' && <ClimbForm kind={it.ex === 'kilterlimit' ? 'kilter' : it.ex === 'routes' || it.ex === 'project' ? 'lead' : 'boulder'} onClose={() => setSheet('')} />}
    {sheet === 'grippy' && <GrippyLog minutes={it.minutes ?? 20} onClose={() => setSheet('')} onSave={(min, rir, note) => { setSheet(''); up(rest(addSet(a, { sec: min * 60, rir }, { minutes: min, note }))); }} />}
    {sheet === 'list' && <Sheet title="This workout" onClose={() => setSheet('')}>{a.workout.blocks.map((b, x) => <div key={x}><h3>{b.title}</h3>{b.items.map((m, y) => <Row key={y} onClick={() => jump(x, y)} title={exName(m.ex)} sub={itemTarget(m)} right={itemDone(a, x, y) ? <Icon n="check" /> : x === a.b && y === a.i ? <span class="dim">Now</span> : null} />)}</div>)}
      <button class="btn ghost" onClick={() => setSheet('add')}>Add a drill or climbing method</button>
      <button class="btn ghost" onClick={() => { const q = patchItem(a, { sets: it.sets + 1 }); up(a.phase === 'ready' ? ready(q, a.b, a.i) : q); setSheet(''); toast(it.mode === 'climb' ? 'Added one round' : 'Added one set'); }}>{it.mode === 'climb' ? 'Add a round of' : 'Add a set to'} {ex?.name}</button><button class="btn" onClick={() => { clearCues(); setSheet(''); up({ ...a, timer: undefined, phase: 'ready' }); setEnded(true); }}>Finish workout</button></Sheet>}
    {sheet === 'add' && <Sheet title="Add to this workout" onClose={() => setSheet('')}><p class="dim">It comes at the end of “{a.workout.blocks[a.b].title}”.</p>{(['drill', 'climb'] as const).map(c => <div key={c}><h3>{CAT_LABEL[c]}</h3>{EXERCISES.filter(e => e.cat === c && e.id !== 'freeclimb').map(e => <Row key={e.id} left={<span class="thumb"><Figure id={e.id} /></span>} title={e.name} sub={itemTarget(defaultItem(e.id))} onClick={() => { up(addItem(a, defaultItem(e.id))); setSheet(''); toast(`Added ${e.name.toLowerCase()}`); }} />)}</div>)}</Sheet>}
    {sheet === 'swap' && <Swap it={it} place={a.workout.place} onClose={() => setSheet('')} onPick={id => { const e = exById(id)!; const same = e.mode === (it.mode === 'repeater' || it.mode === 'time' ? 'time' : it.mode === 'reps' ? 'reps' : 'climb');
      const q: Partial<Item> = id === 'grippy' ? { ex: id, mode: 'grippy', sets: 1, minutes: 18, note: 'Choose a workout with a similar goal to the hangs it replaces.', test: undefined } : isWall(id) ? { ...CLEAR, ...defaultItem(id), ...(e.item?.sets || e.item?.every ? {} : { minutes: Math.max(5, Math.round(itemSeconds({ ...it, sides: false }) / 60)) }) } : isWall(it.ex) ? { ...CLEAR, ...defaultItem(id) } : same && it.mode !== 'grippy' ? { ex: id, mode: it.mode === 'repeater' && id !== 'repeater' ? 'time' : it.mode, sides: undefined, pct: e.max && e.max === ex?.max ? it.pct : undefined, note: undefined, test: undefined, work: it.mode === 'repeater' && id !== 'repeater' ? 10 : it.work }
        : e.mode === 'reps' ? { ex: id, mode: 'reps', sets: 3, reps: [8, 12], rest: 75, pct: undefined, note: undefined, test: undefined, sides: undefined } : e.mode === 'climb' ? { ex: id, mode: 'climb', sets: 1, minutes: it.minutes ?? 20, rest: 0, note: undefined, test: undefined } : { ex: id, mode: 'time', sets: 4, work: 10, rest: 90, pct: undefined, note: undefined, test: undefined, sides: undefined };
      const n = patchItem(a, q), k = `${a.b}-${a.i}`, en = { ...n.entries }; delete en[k]; up(ready({ ...n, entries: en }, a.b, a.i)); setSheet(''); }} />}
    {sheet === 'quit' && <Sheet title="Leave this workout?" onClose={() => setSheet('')}><p>Your progress is saved on this phone. You can continue from the Today screen.</p><button class="btn" onClick={() => { if (a.timer && !a.timer.pausedAt) up({ ...a, timer: pause(a.timer, Date.now()) }); back('/'); }}>Continue later</button><button class="btn ghost" onClick={() => { setSheet(''); clearCues(); up({ ...a, timer: undefined, phase: 'ready' }); setEnded(true); }}>Finish and save now</button><button class="btn danger" onClick={() => { discard(); go('/'); toast('Workout deleted'); }}>Delete this workout</button></Sheet>}
    {lockState === 'off' && !lockMode() && a.phase !== 'ready' && <p class="lock-note">Keep the screen on while the timer runs.</p>}
  </main>;
}
/** The countdown, as large as its number of digits allows. */
const Big = ({ s }: { s: string }) => <div class="t-big" role="timer" aria-live="off" style={{ '--n': String(Math.max(2, s.length)) }}>{s}</div>;
const CLEAR: Partial<Item> = { every: undefined, reps: undefined, work: undefined, off: undefined, minutes: undefined, pct: undefined, rir: undefined, note: undefined, test: undefined, sides: undefined };
function LastSet({ a, at, short, step, onEdit }: { a: Active; at: [number, number]; short?: boolean; step: number; onEdit: (p: Partial<SetLog>) => void }) {
  const it = a.workout.blocks[at[0]]?.items[at[1]], s = entryOf(a, ...at)?.sets.at(-1), ex = it && exById(it.ex); const [open, setOpen] = useState(false);
  if (!it || !s || s.skipped || it.mode === 'climb' || it.mode === 'grippy') return null;
  const loaded = ex?.load !== 'none', effort = ex?.cat !== 'stretch' && ex?.cat !== 'warmup' && (loaded || it.rir !== undefined);
  if (short && !effort) return null;
  return <div class="last"><button class="last-top" onClick={() => setOpen(!open)} aria-expanded={open}><span>{short ? `${ex?.name}: ` : 'Last set: '}<b>{it.mode === 'reps' ? `${s.reps ?? 0} reps` : it.mode === 'repeater' ? `${s.reps ?? 0} hangs` : `${s.sec} s`}{loaded && s.w !== undefined ? `, ${fmtLoad(s.w, ex!.load)}` : ''}</b></span><span class="link">{open ? 'Close' : 'Edit'}</span></button>
    {open && <div class="edit">{loaded && <Stepper label="Load of last set" value={s.w} step={step} min={ex?.load === 'added' ? -80 : 0} unit="kg" onChange={w => onEdit({ w })} />}{it.mode === 'time' ? <Stepper label="Seconds of last set" value={s.sec} min={0} unit="s" onChange={sec => onEdit({ sec })} /> : <Stepper label="Reps of last set" value={s.reps} min={0} unit={it.mode === 'reps' ? 'reps' : 'hangs'} onChange={reps => onEdit({ reps })} />}</div>}
    {effort && <div class="effort" role="radiogroup" aria-label="How did it feel?"><span>How did it feel?</span>{RIR.map(([v, t]) => <button key={v} role="radio" aria-checked={s.rir === v} class={s.rir === v ? 'on' : ''} onClick={() => onEdit({ rir: v })}>{t}<small>{it.mode === 'reps' ? (v === 4 ? '3+ left' : v === 0 ? 'none left' : `${v} left`) : v === 4 ? 'much longer' : v === 2 ? 'solid' : v === 1 ? 'just made it' : 'grip opened'}</small></button>)}</div>}</div>;
}
function Swap({ it, onClose, onPick, place }: { it: Item; onClose: () => void; onPick: (id: string) => void; place: string }) {
  const d = useStore(), ex = exById(it.ex), have = place === 'home' ? d.settings.home : [...new Set([...d.settings.gym, ...d.settings.home])];
  const ids = [...new Set([...(ex?.alts ?? []), ...(ex?.cat === 'fingers' && it.ex !== 'grippy' ? ['grippy'] : [])])];
  return <Sheet title={`Instead of ${ex?.name}`} onClose={onClose}>{ids.length ? ids.map(id => { const e = exById(id)!, miss = e.equip.filter(q => !have.includes(q)); return <Row key={id} title={e.name} sub={miss.length ? `Needs equipment you have not selected: ${miss.join(', ')}` : e.steps[0]} onClick={() => onPick(id)} left={<span class="thumb"><Figure id={id} /></span>} />; }) : <p>There is no close alternative for this exercise. You can skip it.</p>}</Sheet>;
}
function GrippyLog({ minutes, onClose, onSave }: { minutes: number; onClose: () => void; onSave: (m: number, rir: number, note: string) => void }) {
  const [scan, setScan] = useState(false), use = (v: GrippyRead) => { if (v.name) setN(v.name); if (v.minutes) setM(v.minutes); const t = grippyText(v); if (t) setRes(t); setScan(false); };
  const d = useStore(), last = [...d.sessions].reverse().flatMap(s => s.entries).find(e => e.mode === 'grippy' && e.note)?.note ?? '';
  const [m, setM] = useState(minutes), [r, setR] = useState('2'), [n, setN] = useState(last.split(' | ')[0]), [res, setRes] = useState('');
  if (scan) return <GrippyScan onClose={() => setScan(false)} onUse={use} />;
  return <Sheet title="Log your Grippy session" onClose={onClose}><button class="btn ghost" onClick={() => setScan(true)}><Icon n="image" />Read from a screenshot</button><label class="field"><span class="label">Workout in Grippy</span><Text value={n} onText={setN} placeholder="Name of the workout" /></label><div class="field"><span class="label">Duration</span><Stepper label="Minutes" value={m} min={1} max={120} unit="min" onChange={setM} /></div>
    <div class="field"><span class="label">How did it feel?</span><Seg label="Effort" value={r} onChange={setR} options={[['4', 'Easy'], ['2', 'Good'], ['1', 'Hard'], ['0', 'Limit']]} /></div><label class="field"><span class="label">Result (optional)</span><Text value={res} onText={setRes} placeholder="Failed hangs, grips, weight" /></label><button class="btn big" onClick={() => onSave(m, +r, [n || 'Grippy workout', res].filter(Boolean).join(' | '))}>Save and continue</button></Sheet>;
}
function Finish({ a, step, onEdit, onBack }: { a: Active; step: number; onEdit: (p: Partial<SetLog>) => void; onBack: () => void }) {
  const [effort, setE] = useState<number | undefined>(), [pain, setP] = useState('0'), [notes, setN] = useState('');
  const entries = Object.values(a.entries), sets = entries.flatMap(e => e.sets).filter(s => !s.skipped).length, left = nextPosition(a);
  const flex = a.workout.tape === 'flex';
  return <Page title={left ? 'Finish early?' : 'Workout done'} sub={a.workout.name}>
    <p class="lead">{sets} {sets === 1 ? 'set' : 'sets'} in {Math.max(1, Math.round((Date.now() - a.start) / 60000))} minutes.</p>
    {a.last && <LastSet a={a} at={a.last} short step={step} onEdit={onEdit} />}
    <Effort value={effort} onChange={setE} label="How hard was the whole session?" />
    {!flex && <div class="field"><span class="label">Finger pain during or after</span><Seg label="Finger pain" value={pain} onChange={setP} options={[['0', 'None'], ['1', 'Slight'], ['2', 'Clear']]} />{pain === '2' && <p class="note">Rest your fingers until daily use and light crimping are pain-free. See a doctor or physio if you heard a pop, see swelling, or it does not improve within a few days.</p>}{pain === '1' && <p class="note">Choose “Tender” in the finger check next time and the plan will lighten the load.</p>}</div>}
    <label class="field"><span class="label">Notes</span><textarea rows={3} value={notes} onInput={e => setN(e.currentTarget.value)} placeholder="What went well? What to change?" /></label>
    <button class="btn big" disabled={!sets} onClick={() => { const id = a.id; finish({ effort, pain: +pain, notes: notes.trim() || undefined }); location.replace('#/session/' + id); toast('Workout saved'); }}>Save workout</button>{!sets && <p class="dim">Log at least one set to save this workout.</p>}
    <button class="btn ghost" onClick={onBack}>Back to the workout</button>{!sets && <button class="btn danger" onClick={() => { discard(); go('/'); }}>Delete this workout</button>}
  </Page>;
}
