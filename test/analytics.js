// Analytics test — what the published site would send to the counter.
//
//   node test/analytics.js
//
// Same setup as smoke.js (the `playwright` package and a Chromium). The game
// sends nothing from localhost, so this one opens it at a made-up public
// address: every request is answered from the repo or refused right here, and
// what the page hands to the browser to send is written down instead. Nothing
// reaches the network, and nothing reaches the real numbers.
//
// What it holds the game to:
//   1. THE LIMIT   — GoatCounter takes 4 hits a second from one browser and
//                    drops the rest without a word. However many things happen
//                    at once, no second holds more than four, and all arrive
//   2. NOT LOST    — an event from before the counter has loaded, or on the
//                    way out of the page (a reset, an import), still goes
//   3. ONCE        — each event once a page, however often it happens
//   4. LEFT ALONE  — a visit counts from the title screen; a blocked counter is a quiet no-op
//   5. THE EVENTS  — side jobs, favours, the big score, the docks, the toy
//                    race and the street: begun, done and failed, by name
var fs = require('fs');
var path = require('path');
var { chromium } = require('playwright');

var ROOT = path.join(__dirname, '..');
var HOST = 'http://neon-mayhem.example';
var MIME = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg' };
var LIMIT = 4;

// Stands in for gc.zgo.at/count.js, and does what it does as far as the game
// can tell: counts the page itself the moment it runs, then has count() there.
var COUNT_JS = '(' + function () {
  var s = document.querySelector('script[data-goatcounter]');
  window.goatcounter = window.goatcounter || {};
  goatcounter.count = function (v) {
    v = v || {};
    navigator.sendBeacon(s.dataset.goatcounter + '?p=' + encodeURIComponent(v.path || location.pathname) +
      '&t=' + encodeURIComponent(v.title === undefined ? document.title : v.title) + (v.event ? '&e=true' : ''));
  };
  goatcounter.count();
} + ')();';

// In the page before anything else: what is sent, and when. Kept in the
// tab's own storage, so a reload does not lose what went out on the way.
var RECORDER = function () {
  navigator.sendBeacon = function (url) {
    var q = new URL(url).searchParams, l = JSON.parse(sessionStorage.getItem('hits') || '[]');
    l.push({ at: Date.now(), p: q.get('p'), t: q.get('t'), e: q.get('e') === 'true', to: url.split('?')[0] });
    sessionStorage.setItem('hits', JSON.stringify(l));
    return true;
  };
};

(async function () {
  var failures = [];
  function check(name, ok, detail) {
    console.log((ok ? '  PASS  ' : '  FAIL  ') + name + (detail ? '  —  ' + detail : ''));
    if (!ok) failures.push(name);
  }
  var browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--enable-unsafe-swiftshader', '--host-resolver-rules=MAP * ~NOTFOUND']
  });
  // o.gate: the counter answers once this is let go; o.block: it never does
  async function open(o) {
    o = o || {};
    var ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, hasTouch: !!o.touch, isMobile: !!o.touch });
    var st = { ctx: ctx, asked: 0, errors: [] };
    await ctx.addInitScript(RECORDER);
    await ctx.route('**/*', async function (route) {
      var u = new URL(route.request().url());
      if (u.hostname === 'gc.zgo.at') {
        st.asked++;
        if (o.block) return route.abort();
        if (o.gate) await o.gate;
        return route.fulfill({ contentType: 'text/javascript', body: COUNT_JS }).catch(function () { });
      }
      if (u.origin !== HOST) return route.abort();
      var p = path.normalize(path.join(ROOT, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname)));
      if (!p.startsWith(ROOT) || !fs.existsSync(p)) return route.fulfill({ status: 404, body: '' });
      return route.fulfill({ contentType: MIME[path.extname(p)] || 'application/octet-stream', body: fs.readFileSync(p) });
    });
    st.page = await ctx.newPage();
    st.page.on('pageerror', function (e) { st.errors.push(String(e.message).slice(0, 200)); });
    await st.page.goto(HOST + '/' + (o.hash || ''), { waitUntil: 'domcontentloaded' });
    if (!o.hash) await booted(st.page);
    return st;
  }
  function booted(page) {
    return page.waitForFunction(function () {
      return window.GAME && GAME.test && GAME.city && GAME.city.nodes && GAME.city.nodes.length > 0;
    }, null, { timeout: 60000 });
  }
  function hits(page) { return page.evaluate(function () { return JSON.parse(sessionStorage.getItem('hits') || '[]'); }); }
  function names(l) { return l.map(function (h) { return h.p; }); }
  // the most sent in any one second
  function busiest(l) {
    var most = 0;
    l.forEach(function (h) { most = Math.max(most, l.filter(function (k) { return k.at >= h.at && k.at < h.at + 1000; }).length); });
    return most;
  }
  // until nothing new has gone out for a second and a half
  async function settle(page) {
    var n = -1;
    for (var i = 0; i < 60; i++) {
      var l = await hits(page);
      if (l.length === n) return l;
      n = l.length;
      await page.waitForTimeout(1500);
    }
    return hits(page);
  }
  var BURST = [];
  for (var i = 0; i < 12; i++) BURST.push('burst-' + i);

  // ============ 1. THE LIMIT, 2. NOT LOST, 3. ONCE ============
  var s = await open(), page = s.page;
  await page.waitForFunction(function () { return !!sessionStorage.getItem('hits'); }, null, { timeout: 10000 });
  check('a visit is counted from the title screen, before anybody has pressed play',
    s.asked === 1 && names(await hits(page)).join() === '/' && !(await page.evaluate(function () { return GAME.started; })), names(await hits(page)).join());
  await s.ctx.close();
  // (and a counter slow enough to come after the game has begun)
  var slow = null, gate = new Promise(function (r) { slow = r; });
  s = await open({ gate: gate }); page = s.page;
  await page.evaluate(function (b) {
    GAME.test.hold(true);
    GAME.test.start();
    b.forEach(function (n) { GAME.track(n); GAME.track(n); });   // all in one tick, the counter not here yet
  }, BURST);
  check('a counter that has not answered yet holds nothing up', (await hits(page)).length === 0);
  slow();
  var l = await settle(page);
  check('the page itself is counted once, and to the right place',
    l.filter(function (h) { return !h.e; }).length === 1 && l.every(function (h) { return h.to === 'https://neon-mayhem.goatcounter.com/count'; }));
  check('everything tracked before the counter loaded goes out, in order, once each',
    names(l).filter(function (n) { return /^burst/.test(n); }).join() === BURST.join(), names(l).join());
  check('a burst as the counter arrives: never more than ' + LIMIT + ' in a second', busiest(l) <= LIMIT, 'busiest second: ' + busiest(l));
  await page.evaluate(function (b) { b.forEach(function (n) { GAME.track('late-' + n); }); }, BURST);
  l = (await settle(page)).slice(l.length);
  check('a burst with the counter there: all of it, never more than ' + LIMIT + ' in a second',
    names(l).join() === BURST.map(function (n) { return 'late-' + n; }).join() && busiest(l) <= LIMIT, l.length + ' sent, busiest second: ' + busiest(l));
  var before = (await hits(page)).length;
  await page.evaluate(function () { GAME.track('burst-0'); GAME.track('late-burst-3'); });
  l = await settle(page);
  check('an event already counted is not counted again', l.length === before, l.slice(before).map(function (h) { return h.p; }).join());
  // three at once, and the page gone in the same breath
  await page.evaluate(function () { sessionStorage.removeItem('hits'); ['bye-0', 'bye-1', 'bye-2'].forEach(function (n) { GAME.track(n); }); location.reload(); });
  await page.waitForTimeout(500);
  await booted(page);
  l = await hits(page);
  check('events on the way out of the page still go, inside the limit',
    names(l).join() === 'bye-0,bye-1,bye-2,/' && busiest(l) <= LIMIT, names(l).join());
  check('no errors in the page', s.errors.length === 0, s.errors[0]);
  await s.ctx.close();

  // ============ a phone's IMPORT SAVE page (main.js importScreen) ============
  s = await open({ touch: true, hash: '#import' }); page = s.page;
  await page.waitForSelector('#import-pick');
  await page.setInputFiles('#save-file', { name: 'neon-mayhem-save.json', mimeType: 'application/json',
    buffer: Buffer.from(await page.evaluate(function () { return GAME.exportSave(); })) });
  await page.waitForTimeout(1200);
  await booted(page);
  l = await hits(page);
  check('a save brought in on a phone is counted', names(l).indexOf('save-imported') >= 0, names(l).join());
  await s.ctx.close();

  // ============ 4. LEFT ALONE ============
  s = await open({ block: true }); page = s.page;
  await page.evaluate(function (b) { GAME.test.hold(true); GAME.test.start(); b.forEach(function (n) { GAME.track(n); }); }, BURST);
  await page.waitForTimeout(2500);
  l = await hits(page);
  check('a blocked counter: asked for once, nothing sent, no errors', s.asked === 1 && l.length === 0 && s.errors.length === 0,
    'asked ' + s.asked + ', sent ' + l.length + ', ' + (s.errors[0] || 'no errors'));
  await s.ctx.close();

  // ============ 5. THE EVENTS ============
  // What each thing you can take on says to the counter, played through the
  // game's own rules with the wait taken out. Read where the game says it:
  // how it is then sent is the checks above.
  s = await open(); page = s.page;
  var ev = await page.evaluate(function () {
    var P = GAME.player, M = GAME.missions, r = { said: {}, titles: {}, steps: {} };
    var tr0 = GAME.track, now = [];
    GAME.track = function (n, t) { now.push(n); if (t) r.titles[n] = t; return tr0.apply(GAME, arguments); };
    function ff(t) { GAME.test.fastForward(t); }
    function said(key, fn) { now = []; try { fn(); } catch (e) { now.push('ERROR ' + e.message); } r.said[key] = now.slice(); tidy(); }
    function tidy() {
      if (GAME.shareOpen) GAME.share.hide();
      if (GAME.lolaOpen) GAME.lola.close();
      if (GAME.credits.active) GAME.credits.skip();
      for (var g = 0; g < 20 && GAME.scenes.active; g++) GAME.scenes.skip();
      GAME.police.clearWanted();
      if (P.state === 'alive') P.health = 100;
    }
    // into a job's ring, in what it is done in, until it is under way
    function startJob(id) {
      var d = M.DEFS.filter(function (x) { return x.id === id; })[0], c = null;
      if (P.inCar) { GAME.exitCar(); ff(1); }
      GAME.test.teleport(d.start.x + 25, d.start.z + 25); ff(0.3);
      if (d.type !== 'rampage') { c = GAME.vehicles.spawnCar(d.boat ? 'boat' : 'sedan', d.start.x + 25, d.start.z + 25, 0, {}); GAME.seatInCar(c); }
      GAME.test.teleport(d.start.x, d.start.z);
      if (d.boat) c.pos.y = GAME.city.seaLevel;
      for (var t = 0; t < 40 && !M.active; t++) ff(0.1);
      if (!M.active || M.active.def.id !== id) throw new Error('did not start: ' + (M.active ? M.active.def.id : 'nothing'));
    }
    // the town after the story: every side job out, nobody waiting on you
    GAME.test.hold(true);
    GAME.prefs = GAME.prefs || {};
    GAME.prefs.story = { step: GAME.story.CHAIN.length, v: 2 };
    GAME.prefs.storyIntro = true; GAME.prefs.guide = 'done'; GAME.prefs.lolaMet = true;
    GAME.isla.checkUnlock();
    GAME.scenes.enabled = false;
    GAME.chaos.set(0);
    GAME.test.start(); ff(0.5); tidy();

    // --- every side job: begun and failed; and one of them won ---
    r.side = M.DEFS.filter(function (d) { return !GAME.story.isStory(d.id); }).map(function (d) { return d.id; });
    r.side.forEach(function (id) {
      said('side ' + id, function () {
        startJob(id);
        M.failActive('e2e');
      });
    });
    // --- a story job failed (the chain put back to it), and a replay not ---
    said('story fail', function () {
      GAME.story.step = 'courier2'; startJob('courier2'); M.failActive('e2e');
      GAME.story.step = GAME.story.CHAIN.length;
    });
    said('replay fail', function () { M.replay('courier2'); M.failActive('e2e'); });
    // --- favours: each one begun and walked out on, then done ---
    var SG = GAME.strangers;
    r.favours = SG.hours().map(function (h) { return h.id; });
    r.favours.forEach(function (id) {
      said('favour ' + id, function () {
        if (!SG.ask(id)) throw new Error('nobody there');
        if (SG.busy) SG.abandon();
        SG.ask(id); SG.finish(''); tidy();
      });
    });
    said('after hours', function () { GAME.story.step = 'afterhours'; SG.ask('lola'); SG.abandon(); GAME.story.step = GAME.story.CHAIN.length; });
    // --- the big score: a part begun and walked away from ---
    said('heist', function () {
      GAME.prefs.heist = { step: 0, pitched: true, told: true }; GAME.story.step = 'heist';
      GAME.heist.begin(); GAME.heist.abandon();
      GAME.story.step = GAME.story.CHAIN.length;
    });
    // --- the toy race: the controller put down ---
    said('rc', function () {
      var q = GAME.rc.site;
      there(q.ring.x + 6, q.ring.z);
      GAME.test.teleport(q.ring.x, q.ring.z); ff(0.3);
      GAME.rc.end();
    });
    // --- the docks: the last car of a list ---
    said('export', function () {
      var X = GAME.exporter;
      GAME.prefs.exported = {};
      X.LISTS[0].cars.forEach(function (t) { if (t !== 'sedan') GAME.prefs.exported[t] = true; });
      GAME.test.teleport(X.site.x + 30, X.site.z); ff(0.3);
      var c = GAME.test.spawnCar('sedan', 4, 0); GAME.test.enterNearestCar(c); ff(1.5);
      GAME.test.teleport(X.site.x, X.site.z); ff(1.5);
    });
    // --- the street: a chase, a thief and a van, seen to by you ---
    var node = GAME.city.nearestNode(60, 40), S = GAME.streetlife;
    function happen(kind) {
      for (var i = 0; i < 30; i++) { S.reset(); if (S.start(kind)) return S.event; ff(0.2); }
      throw new Error('no ' + kind);
    }
    function there(x, z) { if (P.inCar) { GAME.exitCar(); ff(1); } GAME.test.teleport(x, z); ff(0.3); }
    said('chase', function () { there(node.x, node.z); var e = happen('chase'); GAME.vehicles.damageCar(e.perp, e.perp.hp * 0.75, 'gun', true); ff(0.3); });
    said('thief', function () {
      var d = GAME.shops.locations().filter(function (l) { return l.id === 'dress0'; })[0].at, at = GAME.city.nearestRoadPoint(d.x + 70, d.z);
      there(at.x, at.z); var e = happen('robbery'); GAME.peds.kill(e.thief, 'gun', true); ff(0.3);
    });
    said('van', function () { there(node.x, node.z); var e = happen('van'); GAME.vehicles.damageCar(e.van, e.van.hp * 0.8, 'gun', true); ff(0.3); });
    // --- stars, however they were come by ---
    [3, 4, 5, 6].forEach(function (n) { said('stars ' + n, function () { GAME.police.setWanted(n); }); });
    said('stars down', function () { GAME.police.setWanted(5); now = []; GAME.police.setWanted(4); });
    return r;
  });
  function has(key, want) {
    var got = ev.said[key] || [], miss = want.filter(function (w) { return got.indexOf(w) < 0; });
    return miss.length ? key + ': no ' + miss.join(', ') + ' in [' + got.join(' ') + ']' : '';
  }
  function all(label, probs) { probs = probs.filter(Boolean); check(label, probs.length === 0, probs[0]); }
  all('side jobs (' + ev.side.length + '): each counted started and failed, by its own id',
    ev.side.map(function (id) { return has('side ' + id, ['side-started-' + id, 'side-failed-' + id]); }));
  all('a story job failed is counted against its step', [has('story fail', ['story-started-courier2', 'story-failed-courier2'])]);
  check('a replay that fails does not touch the story\'s funnel',
    ev.said['replay fail'].indexOf('story-replay') >= 0 && !ev.said['replay fail'].some(function (n) { return /^(story-(started|failed)|side)-/.test(n); }), ev.said['replay fail'].join());
  all('favours (' + ev.favours.length + '): each counted started, failed and done, by who asked, and all of them together',
    ev.favours.map(function (id) { return has('favour ' + id, ['stranger-started', 'stranger-started-' + id, 'stranger-failed-' + id, 'stranger-done', 'stranger-done-' + id]); })
      .concat(has('favour ' + ev.favours[ev.favours.length - 1], ['all-strangers'])));
  all('AFTER HOURS failed is the story\'s, not a favour', [has('after hours', ['story-started-afterhours', 'story-failed-afterhours'])]);
  all('the big score: a part begun and lost', [has('heist', ['heist-0', 'heist-failed-0'])]);
  all('the toy race, begun and lost', [has('rc', ['rc-started', 'rc-lost'])]);
  all('the docks: a car shipped, and the list it fills', [has('export', ['export-sedan', 'export-list-1'])]);
  all('the street: a chase, a thief and the security van', [has('chase', ['street-chase-stopped']), has('thief', ['street-thief-stopped']), has('van', ['street-van-robbed'])]);
  all('three stars and up, set or earned; not on the way down',
    [3, 4, 5, 6].map(function (n) { return has('stars ' + n, ['wanted-' + n]); }).concat(ev.said['stars down'].length ? 'on the way down: ' + ev.said['stars down'].join() : ''));
  check('and they read as what they are on the dashboard', ev.titles['side-started-race2'] === 'Side job started: DOWNTOWN DASH' &&
    ev.titles['story-failed-courier2'] === 'Story failed: BEACH RUN' && ev.titles['stranger-done-ray'] === 'Favour done: RAY, AIRPORT RUSH',
    JSON.stringify([ev.titles['side-started-race2'], ev.titles['story-failed-courier2'], ev.titles['stranger-done-ray']]));
  // GoatCounter takes a leading slash for a page; the rest is ours: one style
  var odd = [];
  Object.keys(ev.said).forEach(function (k) { ev.said[k].forEach(function (n) { if (!/^[a-z0-9_-]+$/i.test(n)) odd.push(k + ': ' + n); }); });
  check('every name is a plain one', odd.length === 0, odd[0]);
  check('no errors in the page while they happened', s.errors.length === 0, s.errors[0]);
  await s.ctx.close();

  await browser.close();
  if (failures.length) {
    console.log('\nANALYTICS: ' + failures.length + ' failure(s): ' + failures.join(', '));
    process.exit(1);
  }
  console.log('\nANALYTICS: all checks passed');
})().catch(function (e) { console.error('ANALYTICS: runner crashed — ' + (e.stack || e.message)); process.exit(1); });
