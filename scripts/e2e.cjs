// Checks the main flows at iPhone size against `npm run preview`. Scenarios run side by side in separate browser profiles.
const { chromium } = require('playwright'); const assert = require('node:assert/strict'); const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const U = process.env.URL || 'http://localhost:4173/', OUT = process.env.SHOTS;
const only = process.argv[2];
(async () => {
  const b = await chromium.launch();
  const open = async (setup = true, clock = true, plan = '12-week plan') => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, acceptDownloads: true, serviceWorkers: clock ? 'block' : 'allow' }), p = await c.newPage();
    p.setDefaultTimeout(6000); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/ERR_INTERNET/.test(m.text()) && p.errs.push(m.text())); p.on('dialog', d => d.accept());
    if (clock) await p.clock.install({ time: new Date('2027-01-04T18:00:00') });
    await p.goto(U); await p.waitForSelector('.onboard');
    if (setup) { await p.click('text=Set up'); await p.fill('.stepper input', '70'); await p.click('text=Continue'); await p.click('text=Continue'); await p.click('text=Understood'); await p.click(`.options >> text=${plan}`); await p.click('.onboard .btn.big'); await p.waitForSelector('h1 >> text=Today'); }
    return { c, p };
  };
  const shot = (p, n) => OUT && p.screenshot({ path: path.join(OUT, n + '.png') });
  const logClimb = async p => { await p.click('.head >> text=Log'); await p.click('text=Single climb'); };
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
      await p.click('text=Start'); await p.click('text=Start workout'); await p.waitForSelector('.ready');
      for (let i = 0; i < 60 && !(await vis(p, '.ready h1 >> text=Max hang')); i++) { if (await vis(p, 'text=All done')) await p.click('text=All done'); else if (await vis(p, '.is-rest')) await p.click('text=Skip rest'); else await p.click('.foot-row >> text=Skip'); await p.waitForTimeout(40); }
      await p.locator('.ready input[aria-label=Load]').fill('10'); await p.click('text=Start timer'); await p.clock.runFor(6000); await p.waitForSelector('.is-work'); await shot(p, 'p-hang');
      await p.clock.runFor(10500); await p.waitForSelector('.is-rest'); await shot(p, 'p-rest');
      const read = async () => { const [m, s] = (await p.textContent('.t-big')).split(':').map(Number); return m * 60 + s; };
      const a = await read(); await p.clock.fastForward(60000); await p.waitForTimeout(50); await p.clock.runFor(200); const z = await read(); assert(Math.abs(a - z - 60) <= 1, `rest ${a} to ${z}`);
      await p.reload(); await p.waitForSelector('.is-rest'); const y = await read(); assert(Math.abs(z - y) <= 3, `reload ${z} to ${y}`);
      await p.click('text=Pause'); const q = await read(); await p.clock.fastForward(30000); await p.clock.runFor(200); assert.equal(await read(), q); await p.click('text=Resume');
      await p.click('[aria-label="Leave workout"]'); await p.click('text=Continue later'); await p.goto(U + '#/'); await p.click('.resume'); await p.waitForSelector('.play'); return p;
    },
    async 'home stretching, both sides'() {
      const { p } = await open(); await p.click('text=At home'); await p.click('.next-card >> text=Start'); await p.click('text=Start workout'); const n = await run(p); assert(n > 3); await p.click('text=Save workout'); await p.waitForSelector('.entry');
      const s = await stats(p); assert(s.plan.done['1-F1']); await p.goto(U + '#/'); await shot(p, 'p-stretch'); return p;
    },
    async 'climb log, custom exercise and workout'() {
      const { p } = await open(); await logClimb(p); await p.click('.sheet >> text=Lead'); await p.click('[aria-label="Higher grade"]'); await shot(p, 'p-climb'); await p.click('text=Save climb');
      await p.goto(U + '#/climbs'); await p.click('.row'); await p.click('.sheet >> text=Flash'); await p.click('text=Save climb'); assert.equal((await stats(p)).climbs[0].result, 'flash');
      await p.goto(U + '#/exercise-new'); await p.fill('input[maxlength]', 'Towel hang'); await p.click('text=Seconds'); await p.click('text=Save exercise'); await p.waitForSelector('h1 >> text=Towel hang');
      await p.goto(U + '#/build/new'); await p.fill('input[maxlength]', 'My session'); await p.click('text=Add exercises'); await p.fill('.sheet input[type=search]', 'Towel'); await p.click('.sheet .row'); await p.click('text=Add 1 exercise'); await shot(p, 'p-build'); await p.click('text=Save workout'); await p.waitForSelector('h1 >> text=My session');
      await p.click('text=Put it in the calendar'); await p.click('text=Add to calendar'); await p.click('.sticky-go >> text=Start'); await p.click('text=Start workout'); assert(await run(p) >= 1); await p.click('text=Save workout'); await p.waitForSelector('.entry');
      const s = await stats(p); assert.equal(s.sessions.length, 1); assert.equal(s.planned.length, 0); return p;
    },
    async 'backup out and back in'() {
      const { p } = await open(); await logClimb(p); await p.click('text=Save climb'); await p.goto(U + '#/settings'); const [d] = await Promise.all([p.waitForEvent('download'), p.click('text=Export backup')]); const f = path.join(os.tmpdir(), `ch-${process.pid}.json`); await d.saveAs(f);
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
      await logClimb(p); await p.click('text=Save climb'); await p.waitForTimeout(200); await p.close(); const q = await c.newPage(); await q.goto(U); await q.waitForSelector('.next-card'); assert.equal((await stats(q)).climbs.length, 1); q.errs = p.errs; return q;
    },
    async 'no sideways scrolling, down to 320 px'() {
      const { p } = await open(); await p.setViewportSize({ width: 320, height: 568 });
      for (const h of ['', 'plan', 'workout/plan-A', 'train', 'log', 'climbs', 'progress', 'tests', 'settings', 'evidence', 'exercise/maxhang', 'build/new', 'exercise-new', 'more', 'install', 'plans', 'grippy']) { await p.goto(U + '#/' + h); await p.waitForTimeout(60); const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert(o <= 0, `${h} is ${o}px too wide`); } return p;
    },
    async 'light, dark and as system, and the tab bar stays down'() {
      const c = await b.newContext({ viewport: { width: 393, height: 852 }, screen: { width: 393, height: 852 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', colorScheme: 'light' });
      await c.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true })); const p = await c.newPage(); p.setDefaultTimeout(6000); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
      const cdp = await c.newCDPSession(p); await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 59, bottom: 34 } });
      const theme = () => p.evaluate(() => [document.documentElement.dataset.theme, getComputedStyle(document.body).backgroundColor, document.querySelector('meta[name=theme-color]').content]);
      await p.goto(U); await p.click('text=Set up'); await p.click('text=Skip for now'); await p.click('text=Continue'); await p.click('text=Understood'); await p.click('.options >> text=No plan'); await p.click('.onboard .btn.big'); await p.waitForSelector('h1 >> text=Today');
      assert.equal(await p.locator('.head .btn').count(), 0);
      for (const t of ['/', '/train', '/log', '/progress', '/more']) {
        await p.goto(U + '#' + t); await p.waitForTimeout(80); const m = await p.evaluate(() => { const r = document.querySelector('.tabs').getBoundingClientRect(); return [r.bottom, r.height, document.documentElement.scrollHeight]; });
        assert.equal(Math.round(m[0]), 852, t); assert.ok(m[1] < 90, 'bar height ' + m[1]); assert.ok(m[2] >= 853, t + ' is taller than the screen'); await shot(p, 't-light' + t.replace('/', '-'));
      }
      assert.deepEqual(await theme(), ['light', 'rgb(233, 239, 238)', '#e9efee']); await p.click('.seg >> text=Dark'); assert.equal((await theme())[0], 'dark'); await shot(p, 't-dark-more'); await p.reload(); await p.waitForSelector('[aria-checked=true] >> text=Dark'); assert.equal((await theme())[1], 'rgb(22, 38, 43)');
      await p.goto(U + '#/'); await p.waitForSelector('h1 >> text=Today'); await shot(p, 't-dark-today'); await p.goto(U + '#/more'); await p.click('.seg >> text=As system'); assert.equal((await theme())[0], 'light'); await p.emulateMedia({ colorScheme: 'dark' }); await p.waitForFunction(() => document.documentElement.dataset.theme === 'dark'); await p.click('.seg >> text=Light'); assert.equal((await theme())[0], 'light'); return p;
    },
    async '4x4 with round timer, and a drill added on the way'() {
      const { p } = await open(); await p.goto(U + '#/train'); await p.waitForSelector('text=On the wall'); await shot(p, 'd-train'); await p.click('.wk >> text=Boulder 4×4'); await p.waitForSelector('text=4 rounds, 4 min rest'); await p.click('.sticky-go >> text=Start'); await p.click('text=Start workout'); await p.click('text=All done');
      await p.click('[aria-label="All exercises"]'); await p.click('text=Add a drill or climbing method'); await shot(p, 'd-add'); await p.click('.sheet .row >> text=Silent feet'); await p.waitForSelector('text=Added silent feet'); await p.click('.foot-row >> text=Skip');
      await p.waitForSelector('h1 >> text=Silent feet'); await shot(p, 'd-drill'); await p.click('text=Start climbing'); await p.clock.fastForward(8 * 60000); await p.clock.runFor(300); await p.click('text=Finish block');
      await p.waitForSelector('h1 >> text=Boulder 4×4'); await p.waitForSelector('text=Round 1 of 4'); await shot(p, 'd-44');
      for (let r = 1; r <= 4; r++) { await p.click('text=Start round'); await p.clock.fastForward(200000); await p.clock.runFor(200); await p.waitForSelector(`text=Round ${r} of 4`); if (r === 2) { assert.match(await p.textContent('.t-big'), /3:2/); await shot(p, 'd-round'); } await p.click('text=Round done'); if (r < 4) { await p.waitForSelector('.is-rest'); await p.click('text=Skip rest'); await p.waitForSelector('.ready'); } }
      await p.waitForSelector('text=Workout done'); await p.click('text=Save workout'); await p.waitForSelector('text=4 rounds, 13 min of climbing'); const s = (await stats(p)).sessions[0], e = s.entries.find(x => x.ex === 'fourbyfour'); assert.equal(e.sets.length, 4); assert.equal(e.minutes, 13); assert.ok(s.entries.find(x => x.ex === 'quietfeet')); return p;
    },
    async 'problems on the clock end a round by themselves'() {
      const { p } = await open(true, true, 'Casual weeks'); await p.goto(U + '#/exercise/onminute'); await p.waitForSelector('text=Described by'); await shot(p, 'd-info'); await p.click('text=Do it as a workout'); await p.waitForSelector('text=2 × 10 problems, one every minute'); await p.click('.sticky-go >> text=Start'); await p.click('text=Start workout'); await p.click('text=All done'); await p.click('.foot-row >> text=Skip');
      await p.waitForSelector('text=a new one every minute'); await p.click('text=Start round'); await p.clock.runFor(5300); await p.waitForSelector('text=Problem 1 of 10'); await p.clock.fastForward(60000); await p.clock.runFor(200); await p.waitForSelector('text=Problem 2 of 10'); await shot(p, 'd-clock');
      await p.clock.fastForward(540000); await p.clock.runFor(300); await p.waitForSelector('.is-rest'); await p.click('text=Skip rest'); await p.waitForSelector('text=Round 2 of 2'); await p.click('.foot-row >> text=Swap'); await p.click('.sheet .row >> text=Boulder 4×4'); await p.waitForSelector('text=Round 1 of 4');
      await p.goto(U + '#/exercise/threeways'); await p.click('text=Add to my open workout'); await p.click('[aria-label="All exercises"]'); await p.waitForSelector('.sheet >> text=Climb it three ways'); return p;
    },
    async 'whole climbing session: log, edit, delete'() {
      const { p } = await open(); await p.click('.head >> text=Log'); await shot(p, 'n-log'); await p.click('text=Climbing session'); await p.click('.sheet >> text=Lead'); await p.click('.five >> text=Hard'); await p.fill('[aria-label="Number of climbs"]', '14'); await p.click('.sheet .grade >> nth=0 >> [aria-label="Higher grade"]'); await shot(p, 'n-session');
      await p.click('text=Add metres'); await p.fill('[aria-label="Metres"]', '150'); await p.click('.sheet >> text=Pump'); await p.click('summary >> text=Drills and methods'); await p.click('.sheet .chips >> text=Silent feet'); await p.click('text=Count it as'); await shot(p, 'n-session2'); await p.click('text=Save session'); await p.waitForSelector('text=Session saved');
      let s = await stats(p); assert.equal(s.sessions.length, 1); assert.deepEqual(s.sessions[0].climbing.kinds, ['boulder', 'lead']); assert.equal(s.sessions[0].climbing.climbs, 14); assert.equal(s.sessions[0].effort, 8); assert.equal(s.sessions[0].climbing.metres, 150); assert.deepEqual(s.sessions[0].climbing.methods, ['quietfeet']); assert.ok(s.plan.done['1-C']);
      await p.waitForSelector('text=Done for today'); await p.goto(U + '#/log'); await p.click('.list .row'); await p.waitForSelector('.facts'); await shot(p, 'n-sessionpage'); await p.click('text=Edit session'); await p.fill('[aria-label="Minutes"]', '120'); await p.click('text=Save session'); await p.waitForSelector('text=120 minutes');
      await p.goto(U + '#/progress'); await p.waitForSelector('text=Training load per week'); await shot(p, 'n-progress'); await p.goto(U + '#/session/' + s.sessions[0].id); await p.click('text=Delete session'); s = await stats(p); assert.equal(s.sessions.length, 0); assert.ok(!s.plan.done['1-C']); return p;
    },
    async 'casual weeks, then a six-week block and back'() {
      const { p } = await open(true, true, 'Casual weeks'); await p.waitForSelector('text=This week'); await shot(p, 'n-casual'); await p.click('text=Log a session'); await p.click('text=Climbing session'); await p.click('text=Save session'); await p.waitForSelector('[aria-label="Climbing: 1 of 2"]');
      await p.click('text=change plan or goals'); await shot(p, 'n-plans'); await p.click('text=Six-week strength block'); await p.waitForSelector('text=Week 1 of 6'); await p.click('text=Whole plan'); await p.waitForSelector('.tw'); await shot(p, 'n-six'); assert.equal(await p.locator('.tw').count(), 6);
      await p.goto(U + '#/plans'); await p.click('text=No plan'); await p.waitForSelector('text=Ideas for today'); await p.goto(U + '#/plans'); await p.click('text=Six-week strength block'); await p.click('text=Continue in week 1'); await p.waitForSelector('text=Week 1 of 6'); return p;
    },
    async 'videos: filter, log one, add a link'() {
      const { p } = await open(); await p.context().route(/ytimg|youtube/, r => r.request().url().includes('oembed') ? r.fulfill({ json: { title: 'My stretch', author_name: 'Someone' }, headers: { 'access-control-allow-origin': '*' } }) : r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="9"/>' }));
      await p.goto(U + '#/train'); await p.click('.seg >> text=Videos'); await p.click('.chips >> text=Side splits'); assert.equal(await p.locator('.vids button').count(), 4); await p.click('.vids button'); assert.match(await p.getAttribute('.sheet a.btn', 'href'), /watch\?v=pq3X3Gl4nzE/); await p.click('text=I did it'); await p.click('text=Save session');
      await p.click('text=Add a YouTube link'); await p.fill('.sheet input[inputmode=url]', 'https://youtu.be/dQw4w9WgXcQ?si=1'); await p.waitForFunction(() => document.querySelectorAll('.sheet input[type=text]')[1].value === 'My stretch'); await p.click('.sheet >> text=Add video'); await p.click('.chips >> text=Yours'); assert.equal(await p.locator('.vids button').count(), 1);
      const s = await stats(p); assert.equal(s.sessions[0].video, 'pq3X3Gl4nzE'); assert.equal(s.sessions[0].tape, 'flex'); return p;
    },
    async 'Grippy screenshots are read on the device'() {
      const { p } = await open(); const q = await (await b.newContext({ viewport: { width: 390, height: 700 }, deviceScaleFactor: 3 })).newPage(), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ch-')), F = [];
      const html = [['Beasty 6a', '28 Dec 2026', '8', '26:00', '#fff', '#12183a'], ['Hang In There', '30 Dec 2026', '6', '18:20', '#1746d1', '#fff']];
      for (const [name, date, sets, dur, bg, fg] of html) { await q.setContent(`<body style="margin:0;padding:16px 24px;font:500 17px Barlow,Arial;background:${bg};color:${fg}"><p>9:41</p><h1 style="font-size:28px">${name}</h1><p>${date}</p><h2>Overview</h2><p style="font-size:20px"><b>${sets}</b> Sets</p><p style="font-size:20px">Duration ${dur}</p><p style="font-size:20px">Hang time 5:36</p>`); const f = path.join(dir, name + '.png'); await q.screenshot({ path: f }); F.push(f); }
      await q.close(); await p.goto(U + '#/grippy'); await p.setInputFiles('input[type=file]', F); await p.waitForSelector('.gcard', { timeout: 40000 }); assert.equal(await p.locator('.gcard').count(), 2); await shot(p, 'n-grippy'); await p.click('text=Save 2 workouts'); await p.waitForSelector('text=2 workouts saved');
      const s = (await stats(p)).sessions; assert.deepEqual(s.map(x => [x.title, x.date, x.minutes, x.grippy.sets, x.grippy.hangSec]), [['Beasty 6a', '2026-12-28', 26, 8, 336], ['Hang In There', '2026-12-30', 18, 6, 336]]); fs.rmSync(dir, { recursive: true }); return p;
    },
    async 'sets go on while the phone is locked'() {
      const { p } = await open(); await p.goto(U + '#/settings'); await p.click('[aria-label="Keep going when the phone locks"] >> text=On'); await shot(p, 'n-lock');
      // Stands in for a real track: playback moves with the test clock.
      await p.addInitScript(() => { const P = HTMLMediaElement.prototype; window.tracks = []; P.play = function () { this._s = Date.now(); this._p = true; window.tracks.push(this.src); return Promise.resolve(); }; P.pause = function () { this._p = false; }; Object.defineProperty(P, 'paused', { get() { return !this._p; } }); Object.defineProperty(P, 'currentTime', { get() { return this._p ? (Date.now() - this._s) / 1000 : 0; }, set() {} }); });
      await p.reload(); await p.goto(U + '#/workout/w-short'); await p.click('.sticky-go >> text=Start'); await p.click('text=Start workout'); await p.waitForSelector('.ready'); for (let i = 0; i < 20 && !(await vis(p, '.ready h1 >> text=frog')) && !(await vis(p, '.ready h1 >> text=Frog')); i++) { if (await vis(p, 'text=All done')) await p.click('text=All done'); else if (await vis(p, '.is-rest')) await p.click('text=Skip rest'); else await p.click('.foot-row >> text=Skip'); await p.waitForTimeout(40); }
      await p.click('text=Start timer'); await p.clock.runFor(1000); const n = await p.evaluate(() => window.tracks.length); assert(n >= 1); await p.clock.fastForward(5000 + 60000 + 15000 + 30000); await p.clock.runFor(300); await p.waitForSelector('.is-work'); const left = +(await p.textContent('.t-big')); assert(left >= 27 && left <= 31, 'left ' + left);
      assert.equal(await p.evaluate(() => window.tracks.length), n, 'one track for all sets'); return p;
    },
  };
  const T0 = Date.now(); const res = await Promise.all(Object.entries(S).filter(([n]) => !only || n.includes(only)).map(async ([n, f]) => { try { const p = await f(); assert.deepEqual(p.errs, []); return [true, `${n} (${Math.round((Date.now() - T0) / 1000)} s)`]; } catch (e) { return [false, `${n}\n   ${e.message.split('\n').slice(0, process.env.LONG ? 60 : 6).join('\n   ')}`]; } }));
  res.forEach(([ok, n]) => console.log(ok ? 'PASS' : 'FAIL', n)); await b.close(); process.exit(res.every(r => r[0]) ? 0 : 1);
})();
