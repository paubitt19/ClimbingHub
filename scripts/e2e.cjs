// Checks the main flows at iPhone size against `npm run preview`. Scenarios run side by side in separate browser profiles.
const { chromium } = require('playwright'); const assert = require('node:assert/strict'); const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const U = process.env.URL || 'http://localhost:4173/', OUT = process.env.SHOTS;
const only = process.argv[2];
(async () => {
  const b = await chromium.launch();
  const open = async (setup = true, clock = true) => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, acceptDownloads: true, serviceWorkers: clock ? 'block' : 'allow' }), p = await c.newPage();
    p.setDefaultTimeout(6000); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/ERR_INTERNET/.test(m.text()) && p.errs.push(m.text())); p.on('dialog', d => d.accept());
    if (clock) await p.clock.install({ time: new Date('2027-01-04T18:00:00') });
    await p.goto(U); await p.waitForSelector('.onboard');
    if (setup) { await p.click('text=Set up'); await p.fill('.stepper input', '70'); await p.click('text=Continue'); await p.click('text=Continue'); await p.click('text=Start the 12-week plan'); await p.waitForSelector('.next-card'); }
    return { c, p };
  };
  const shot = (p, n) => OUT && p.screenshot({ path: path.join(OUT, n + '.png') });
  const vis = (p, s) => p.locator(s).first().isVisible();
  const stats = p => p.evaluate(() => new Promise((ok, no) => { const r = indexedDB.databases ? indexedDB.databases() : Promise.resolve([]); r.then(async l => { const o = {}; for (const { name } of l) await new Promise(f => { const q = indexedDB.open(name); q.onsuccess = () => { const db = q.result, s = [...db.objectStoreNames]; if (!s.length) return f(); const t = db.transaction(s); s.forEach(n => { const st = t.objectStore(n), k = st.getAllKeys(), v = st.getAll(); t.addEventListener('complete', () => k.result.forEach((x, i) => (o[x] = v.result[i]))); }); t.addEventListener('complete', () => { db.close(); f(); }); }; }); ok(o); }, no); }));
  /** Walks through a whole workout, pressing what a person would press. */
  const run = async (p, max = 400) => {
    let sets = 0;
    for (let k = 0; k < max; k++) {
      if (await vis(p, 'text=Workout done')) return sets;
      if (await vis(p, '.ready')) {
        const kg = p.locator('.ready input[aria-label=Load]'); if (await kg.count() && !(await kg.inputValue())) await kg.fill('20');
        if (await vis(p, 'text=Log my Grippy session')) { await p.click('text=Log my Grippy session'); await p.fill('.sheet input', 'Test workout'); await p.click('text=Save and continue'); sets++; continue; }
        await p.locator('.play-foot .btn.big').click(); sets++; continue;
      }
      if (await vis(p, '.is-rest')) { if (await vis(p, '.effort >> text=Good')) await p.locator('.effort button').nth(1).click(); await p.click('text=Skip rest'); continue; }
      if (await vis(p, 'text=Finish block')) { await p.clock.fastForward(600000); await p.click('text=Finish block'); continue; }
      await p.clock.fastForward(5000);
    }
    throw new Error('Workout did not end');
  };
  const S = {
    async 'test day from start to history'() {
      const { p } = await open(); await p.click('.next-card >> text=Start'); await p.click('text=Start workout'); await p.waitForSelector('.ready'); await shot(p, 'p-ready');
      const n = await run(p); assert(n > 12, 'sets ' + n); await shot(p, 'p-finish'); await p.click('text=Save workout'); await p.waitForSelector('.entry'); await shot(p, 'p-session');
      const s = await stats(p); assert.equal(s.sessions.length, 1); assert(s.tests.some(t => t.key === 'hang')); assert(s.tests.some(t => t.key === 'pullup')); assert(s.plan.done['1-A']);
      await p.goto(U + '#/'); await p.waitForSelector('text=Done for today'); await shot(p, 'p-after'); return p;
    },
    async 'timers survive a suspended app and a reload'() {
      const { p } = await open(); await p.goto(U + '#/workout/w-max'); 
      await p.click('text=Start'); await p.click('text=Start workout');
      for (let i = 0; i < 60 && !(await vis(p, '.ready h1 >> text=Max hang')); i++) { if (await vis(p, '.is-rest')) await p.click('text=Skip rest'); else await p.click('.foot-row >> text=Skip'); }
      await p.locator('.ready input[aria-label=Load]').fill('10'); await p.click('text=Start timer'); await p.clock.runFor(6000); await p.waitForSelector('.is-work'); await shot(p, 'p-hang');
      await p.clock.runFor(10500); await p.waitForSelector('.is-rest'); await shot(p, 'p-rest');
      const read = async () => { const [m, s] = (await p.textContent('.t-big')).split(':').map(Number); return m * 60 + s; };
      const a = await read(); await p.clock.fastForward(60000); await p.waitForTimeout(50); await p.clock.runFor(200); const z = await read(); assert(Math.abs(a - z - 60) <= 1, `rest ${a} to ${z}`);
      await p.reload(); await p.waitForSelector('.is-rest'); const y = await read(); assert(Math.abs(z - y) <= 3, `reload ${z} to ${y}`);
      await p.click('text=Pause'); const q = await read(); await p.clock.fastForward(30000); await p.clock.runFor(200); assert.equal(await read(), q); await p.click('text=Resume');
      await p.click('[aria-label="Leave workout"]'); await p.click('text=Continue later'); await p.goto(U + '#/'); await p.click('.resume'); await p.waitForSelector('.play'); return p;
    },
    async 'home stretching, both sides'() {
      const { p } = await open(); await p.click('text=At home'); await p.click('.next-card >> text=Start'); await p.click('text=Start workout'); const n = await run(p); assert(n > 4); await p.click('text=Save workout'); await p.waitForSelector('.entry');
      const s = await stats(p); assert(s.plan.done['1-F1']); await p.goto(U + '#/'); await shot(p, 'p-stretch'); return p;
    },
    async 'climb log, custom exercise and workout'() {
      const { p } = await open(); await p.click('text=Log a climb'); await p.click('.sheet >> text=Lead'); await p.click('[aria-label="Higher grade"]'); await shot(p, 'p-climb'); await p.click('text=Save climb');
      await p.goto(U + '#/climbs'); await p.click('.row'); await p.click('.sheet >> text=Flash'); await p.click('text=Save climb'); assert.equal((await stats(p)).climbs[0].result, 'flash');
      await p.goto(U + '#/exercise-new'); await p.fill('input[maxlength]', 'Towel hang'); await p.click('text=Seconds'); await p.click('text=Save exercise'); await p.waitForSelector('h1 >> text=Towel hang');
      await p.goto(U + '#/build/new'); await p.fill('input[maxlength]', 'My session'); await p.click('text=Add exercise'); await p.fill('.sheet input[type=search]', 'Towel'); await p.click('.sheet .row'); await p.click('text=Done'); await shot(p, 'p-build'); await p.click('text=Save workout'); await p.waitForSelector('h1 >> text=My session');
      await p.click('text=Put it in the calendar'); await p.click('text=Add to calendar'); await p.click('.sticky-go >> text=Start'); await p.click('text=Start workout'); assert(await run(p) >= 1); await p.click('text=Save workout'); await p.waitForSelector('.entry');
      const s = await stats(p); assert.equal(s.sessions.length, 1); assert.equal(s.planned.length, 0); return p;
    },
    async 'backup out and back in'() {
      const { p } = await open(); await p.click('text=Log a climb'); await p.click('text=Save climb'); await p.goto(U + '#/settings'); const [d] = await Promise.all([p.waitForEvent('download'), p.click('text=Export backup')]); const f = path.join(os.tmpdir(), `ch-${process.pid}.json`); await d.saveAs(f);
      const { p: q } = await open(); await q.goto(U + '#/settings'); await q.setInputFiles('input[type=file]', f); await q.click('text=Replace with backup'); await q.waitForSelector('text=Backup imported'); assert.equal((await stats(q)).climbs.length, 1);
      fs.writeFileSync(f, '{"x":1}'); await q.setInputFiles('input[type=file]', f); await q.waitForTimeout(100); assert.equal((await stats(q)).climbs.length, 1); fs.unlinkSync(f); p.errs.push(...q.errs); return p;
    },
    async 'unreadable storage never looks like a new app'() {
      const { p } = await open(); await p.evaluate(() => new Promise(ok => { const r = indexedDB.open('climbinghub'); r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); t.objectStore('kv').clear(); t.oncomplete = () => { r.result.close(); ok(); }; }; }));
      await p.reload(); await p.waitForSelector('text=could not be opened'); await p.click('text=Start with empty data'); await p.waitForSelector('.onboard'); return p;
    },
    async 'offline after the first visit'() {
      const { c, p } = await open(true, false); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForFunction(async () => (await caches.keys()).length > 0); await p.reload(); await p.waitForFunction(() => !!navigator.serviceWorker.controller);
      await c.setOffline(true); await p.reload(); await p.waitForSelector('.next-card'); assert(await p.evaluate(() => document.fonts.ready.then(() => document.fonts.check('600 20px "Barlow Condensed"'))));
      await p.click('text=Log a climb'); await p.click('text=Save climb'); await p.waitForTimeout(200); await p.close(); const q = await c.newPage(); await q.goto(U); await q.waitForSelector('.next-card'); assert.equal((await stats(q)).climbs.length, 1); q.errs = p.errs; return q;
    },
    async 'no sideways scrolling, down to 320 px'() {
      const { p } = await open(); await p.setViewportSize({ width: 320, height: 568 });
      for (const h of ['', 'plan', 'workout/plan-A', 'train', 'log', 'climbs', 'progress', 'tests', 'settings', 'evidence', 'exercise/maxhang', 'build/new', 'exercise-new', 'more', 'install']) { await p.goto(U + '#/' + h); await p.waitForTimeout(60); const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert(o <= 0, `${h} is ${o}px too wide`); } return p;
    },
  };
  const T0 = Date.now(); const res = await Promise.all(Object.entries(S).filter(([n]) => !only || n.includes(only)).map(async ([n, f]) => { try { const p = await f(); assert.deepEqual(p.errs, []); return [true, `${n} (${Math.round((Date.now() - T0) / 1000)} s)`]; } catch (e) { return [false, `${n}\n   ${e.message.split('\n').slice(0, 6).join('\n   ')}`]; } }));
  res.forEach(([ok, n]) => console.log(ok ? 'PASS' : 'FAIL', n)); await b.close(); process.exit(res.every(r => r[0]) ? 0 : 1);
})();
