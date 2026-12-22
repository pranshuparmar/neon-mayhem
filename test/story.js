// The story, end to end — a new game played from the title screen to the
// epilogue with the game as it ships (the scenes on, the jobs in all their
// parts, the gangs on their corners, the strangers about, the big score),
// and then the ways a real player wanders off the path.
//
//   node test/story.js
//
// Same setup as smoke.js: the `playwright` npm package and a Chromium
// (CHROMIUM_PATH env var, or Playwright's own browser install), the repo
// served on an ephemeral port — no other setup, no network.
//
// Where regressions.js holds particular bugs dead, this asks one question:
// can the story be played through? Each job is played the quick way — a
// car set down at its ring, the checkpoints and drops reached in a hop, the
// people it sends put down where they stand, every line of every scene
// hurried along — but by the game's own rules: its rings, its countdowns,
// its acts, its scenes, its cards and its pager. What it holds the game to:
//   1. A NEW GAME  — the plane in, Teo's car, the drive with him talking,
//      the Señora, Lola's offer and her first day; then every story job in
//      order, Lola's three night calls (dark, her own line, the third ringing
//      out), the big score's four parts, HIGH TIDE and the epilogue, the
//      villa that comes with it, AFTER HOURS — Lola, the lighthouse, the
//      sunset — the credits, LEFTOVERS, and a replay. One ring out at a
//      time, each job passed once, the next one called, nothing failed.
//   2. A RELOAD    — saved part way through Act III and loaded again: the
//      story, the bridges and the streets as they were, and the rest of it
//      played from there, with a job walked away from and retried and a
//      death in the middle of another.
//   3. ITS EDGES   — the plane in: no walking away from it, and a death or
//      another car on the way in starts it again at the airport; a save
//      from before the chain, walked into it
//      where its record leaves off; one that had already finished Rico.
//   4. CLEAN       — no page errors and no console.error anywhere above.
var http = require('http');
var fs = require('fs');
var path = require('path');
var { chromium } = require('playwright');

var ROOT = path.join(__dirname, '..');
var MIME = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };

function serve() {
  return new Promise(function (resolve) {
    var srv = http.createServer(function (req, res) {
      var p = path.normalize(path.join(ROOT, decodeURIComponent(req.url.split('?')[0])));
      if (!p.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
      if (p === ROOT || p === ROOT + path.sep) p = path.join(ROOT, 'index.html');
      fs.readFile(p, function (err, data) {
        if (err) { res.writeHead(404); res.end(); return; }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
        res.end(data);
      });
    });
    srv.listen(0, '127.0.0.1', function () { resolve(srv); });
  });
}

// ---------- in the page: playing it the quick way ----------
// Installed after boot. Everything a job asks for is done by the game's own
// rules, only sooner: a car set down where it should be, a gate or a drop
// reached in a hop, the men it sends put down where they stand.
var IN_PAGE = function () {
  var M = GAME.missions, P = GAME.player, Sy = GAME.story, H = GAME.heist, C = GAME.city;
  var log = { pages: [], msgs: [], scenes: [], fails: [], closed: [], tracks: [] };
  var pg0 = GAME.hud.pager, ms0 = GAME.hud.message, sp0 = GAME.scenes.play, tr0 = GAME.track;
  // what would go to the counter (it sends nothing from localhost: analytics.js)
  GAME.track = function (name) { if (log.tracks.indexOf(name) < 0) log.tracks.push(name); return tr0.apply(GAME, arguments); };
  // (a page only if it went up: nothing from Lola before her hello, hud.js)
  GAME.hud.pager = function (f, t) { var up = pg0.apply(GAME.hud, arguments); if (up !== false) log.pages.push(f + ': ' + t); return up; };
  GAME.hud.message = function (t) {
    var s = String(t);
    log.msgs.push(s);
    if (/MISSION FAILED|is off:|FAVOUR FAILED/.test(s)) log.fails.push(s);
    return ms0.apply(GAME.hud, arguments);
  };
  GAME.scenes.play = function (script) {
    var ok = sp0.apply(GAME.scenes, arguments);
    if (ok) log.scenes.push((script && script.id) || '(lines)');
    return ok;
  };
  function ff(s) { GAME.test.fastForward(s); }
  function def(id) { return M.DEFS.filter(function (d) { return d.id === id; })[0]; }
  function dead(m) { return !m || m.dead || m.gone; }
  // a result card read and put away; a stranger's question answered no; the
  // pause screen closed; and the wounds of the last thing patched up
  function tidy() {
    if (GAME.shareOpen) GAME.share.hide();
    if (GAME.lolaOpen) { log.closed.push(GAME.lola.says.slice(0, 60)); GAME.lola.close(); }
    if (GAME.paused) GAME.togglePause();
    if (GAME.mapOpen) GAME.hud.toggleMap(false);
    if (P.state === 'alive') { P.health = 100; P.armor = 100; }
  }
  // every line of a scene hurried along, the way SPACE does it
  function scenes(max) {
    var n = 0;
    while (GAME.scenes.active && n++ < (max || 600)) { ff(0.3); GAME.scenes.advance(); }
    return !GAME.scenes.active;
  }
  function waitFor(fn, secs) {
    for (var t = 0; t < (secs || 5) * 30; t++) { if (fn()) return true; ff(1 / 30); }
    return !!fn();
  }
  function out() {
    if (GAME.interiors.current) { GAME.interiors.leave(); ff(0.8); }
    if (P.inCar) { GAME.exitCar(); ff(0.4); }
  }
  // a car under you: the one you are in, or one stood beside you
  function ride() {
    if (P.inCar && P.car && !P.car.dead && !P.car.spec.boat && !P.car.spec.heli && !P.car.spec.plane) return P.car;
    out();
    var c = GAME.test.spawnCar('sedan', 3, 0); ff(0.1);
    GAME.test.enterNearestCar(c); ff(1.3);
    return c;
  }
  // into the ring of a job: on foot for one you walk into, in a car for the
  // rest; then its scene, its blackout and its countdown
  function toRing(d) {
    tidy(); GAME.police.clearWanted();
    if (GAME.interiors.current) { GAME.interiors.leave(); ff(0.8); }
    var need = d.type === 'race' || d.type === 'courier' || d.type === 'takedown';
    if (need) {
      GAME.test.teleport(d.start.x + 14, d.start.z + 14); ff(0.3);
      ride();
      GAME.test.teleport(d.start.x, d.start.z);
    } else {
      if (P.inCar) { GAME.exitCar(); ff(0.4); }
      GAME.test.teleport(d.start.x, d.start.z);
    }
    waitFor(function () { return !!M.active || GAME.scenes.active; }, 4);
    scenes();
    waitFor(function () { return !M.active || M.active.state === 'run'; }, 8);
    return !!M.active;
  }
  // A night call: the story waits on dark and on you calling her own line.
  // Her page about tonight once the last card is away; then nightfall, the
  // word to call, and the call (the third rings out twice, and a little
  // later she pages back: then it is the call). And the next morning.
  function call(id) {
    var r = { id: id }, p0, m0, s0 = log.scenes.length;
    tidy(); GAME.police.clearWanted(); out();
    ff(3);
    p0 = log.pages.length; m0 = log.msgs.length;
    var h = GAME.dayPhase * 24;
    if (h >= 4 && h < 19) GAME.dayPhase = 21.5 / 24;
    ff(1.5);
    r.word = log.pages.slice(p0).concat(log.msgs.slice(m0)).some(function (s) { return /It's dark\. Call (me|Lola)/.test(s); }) ||
      log.pages.slice(-4).some(function (s) { return /tonight|Tonight/.test(s); });
    r.ringing = Sy.ringing;
    GAME.lola.call(); ff(0.3);
    r.menu = !!GAME.lolaOpen;
    if (id === 'call3') {
      r.out = log.msgs[log.msgs.length - 1];
      GAME.lola.call(); ff(0.3);
      r.out2 = log.msgs[log.msgs.length - 1];
      waitFor(function () { return Sy.rangOut.back; }, 40);
      r.back = log.pages[log.pages.length - 1];
      GAME.lola.call(); ff(0.3);
    }
    scenes(); tidy();
    r.scenes = log.scenes.slice(s0);
    r.passed = Sy.passed(id); r.next = Sy.next();
    GAME.dayPhase = 9 / 24; ff(0.5);
    return r;
  }
  // AFTER HOURS: Lola outside the lock-up one till five; a car, her pitch,
  // GET IN, the lighthouse before the sun goes down, the scene — and the
  // credits, run along with SPACE until they are done
  function afterHours() {
    var SG = GAME.strangers, r = {}, s0 = log.scenes.length;
    tidy(); GAME.police.clearWanted(); out();
    GAME.dayPhase = 14 / 24;
    var ls = SG.lolaSpot();
    GAME.test.teleport(ls.x + 30, ls.z); ff(1);
    var q = SG.people().filter(function (p) { return p.def.id === 'lola'; })[0];
    r.out = !!(q && q.ped);
    var car = GAME.test.spawnCar('sports', 3, 0); ff(0.1);
    GAME.test.enterNearestCar(car); ff(1.3);
    // (pulled up on her side of the road, the way you would)
    var rp = C.nearestRoadPoint(ls.x, ls.z);
    car.pos.x = ls.x + (rp.x - ls.x) * 0.6; car.pos.z = ls.z + (rp.z - ls.z) * 0.6; car.speed = 0; ff(0.5);
    r.pitch = GAME.scenes.active;
    scenes();
    r.card = GAME.lolaOpen ? GAME.lola.options() : null;
    if (GAME.lolaOpen) GAME.lola.choose(/GET IN/);
    waitFor(function () { car.speed = 0; car.vx = car.vz = 0; return !!SG.job && SG.job.phase === 'drive'; }, 12);
    r.drive = SG.job ? SG.job.phase : null;
    var to = SG.job && SG.job.to;
    if (to) { car.pos.x = to.x + 4; car.pos.z = to.z; car.speed = 0; }
    waitFor(function () { return GAME.scenes.active; }, 3);
    r.sundown = +(GAME.dayPhase * 24).toFixed(1);
    scenes();
    r.credits = GAME.credits.active;
    r.text = GAME.credits.text();
    r.links = GAME.credits.links();
    GAME.credits.key('Space');
    waitFor(function () { return !GAME.credits.active; }, 40);
    r.over = !GAME.credits.active && !GAME.sceneOpen;
    waitFor(function () { return log.pages.some(function (p) { return /Thank you for the lighthouse/.test(p); }); }, 6);
    r.page = log.pages.some(function (p) { return /Thank you for the lighthouse/.test(p); });
    r.scenes = log.scenes.slice(s0);
    r.complete = Sy.complete; r.next = Sy.next();
    tidy();
    return r;
  }
  function heavies(a) {
    var hv = a.heavies;
    if (!hv) return true;
    if (!hv.out) { if (!hv.car.gone && !hv.car.dead) { hv.car.hp = 1; GAME.test.teleport(hv.car.pos.x + 8, hv.car.pos.z + 8); } return false; }
    hv.men.forEach(function (m) { if (!dead(m)) GAME.peds.kill(m, 'e2e', true); });
    return hv.men.every(dead);
  }
  // the job's own part: the race, the run, the rampage, the takedown
  function own(a) {
    var d = a.def;
    if (d.type === 'race') { var cp = d.cps[a.cpIndex]; if (cp) GAME.test.teleport(cp[0], cp[1]); }
    else if (d.type === 'courier') { var st = a.stops[a.cpIndex]; if (st) GAME.test.teleport(st[0], st[1]); }
    else if (d.type === 'rampage') a.score = d.target + 1;
    else if (d.type === 'takedown') takedown(a);
  }
  function takedown(a) {
    if (a.phase === 'foot' && a.foot) { if (!dead(a.foot)) GAME.peds.kill(a.foot, 'e2e', true); return; }
    if (a.phase === 'ledger' && a.ledger) { GAME.test.teleport(a.ledger.x, a.ledger.z); return; }
    if (a.phase === 'deliver') { if (heavies(a)) GAME.test.teleport(a.drop.x, a.drop.z); return; }
    if (a.perp && !a.perp.dead && !a.perp.gone) {
      if (!P.inCar) ride();
      GAME.test.teleport(a.perp.pos.x + 10, a.perp.pos.z + 10);
      a.perp.hp = 1;
    }
  }
  // the parts after it, and a story job's own parts
  function act(a, s) {
    var x = s.a || {};
    if (s.kind === 'crew') {
      if (!s.spawned) { GAME.test.teleport(s.at.x + 18, s.at.z); return; }
      s.men.forEach(function (m) { if (!dead(m)) GAME.peds.kill(m, 'e2e', true); });
    } else if (s.kind === 'takedown') takedown(a);
    else if (s.kind === 'heavies') heavies(a);
    else if (s.kind === 'deliver') { if (!x.heavies || heavies(a)) GAME.test.teleport(s.to.x, s.to.z); }
    else if (s.kind === 'grab') GAME.test.teleport(s.item.x, s.item.z);
    else if (s.kind === 'heat') GAME.police.clearWanted();
    else if (s.kind === 'stake') { out(); GAME.test.teleport(s.at.x + 6, s.at.z); ff((x.wait || 10) + 0.5); }
    else if (s.kind === 'photo') {
      // from thirty metres off on the land side, facing them, and snap
      out();
      var mx = (s.men[0].pos.x + s.men[1].pos.x) / 2, mz = (s.men[0].pos.z + s.men[1].pos.z) / 2;
      var best = null;
      [[-30, 0], [0, 30], [0, -30], [30, 0], [-22, 22], [-22, -22]].forEach(function (o) {
        if (best || C.isInWater(mx + o[0], mz + o[1])) return;
        best = o;
      });
      GAME.test.teleport(mx + best[0], mz + best[1]); ff(0.2);
      P.heading = Math.atan2(-best[0], -best[1]); GAME.cam.yaw = P.heading; GAME.cam.pitch = 0.08; ff(0.5);
      GAME.photo.snap();
    }
  }
  // a job, from its ring to its card
  function play(id) {
    var d = def(id), r = { id: id, parts: [], obj: [] }, f0 = log.fails.length, s0 = log.scenes.length;
    if (!d) return { id: id, error: 'no such job' };
    if (!toRing(d)) { r.error = 'did not start: ' + JSON.stringify({ next: Sy.next(), wanted: GAME.police.wanted, inCar: P.inCar, state: P.state }); return r; }
    var g = 0;
    while (M.active && g++ < 900) {
      tidy();
      if (GAME.scenes.active) { scenes(); continue; }
      var a = M.active, s = a.stage;
      if (a.state !== 'run') { ff(0.2); continue; }
      var k = s ? s.kind : a.def.type;
      if (r.parts[r.parts.length - 1] !== k) { r.parts.push(k); r.obj.push(M.objectiveText()); }
      if (P.state !== 'alive') { ff(1); continue; }
      if (!s) own(a); else act(a, s);
      ff(0.25);
    }
    scenes(); tidy();
    r.loops = g;
    r.fails = log.fails.slice(f0);
    r.scenes = log.scenes.slice(s0);
    // (side work is passed when it has a time on file; it is not the story's)
    r.passed = Sy.isStory(id) ? Sy.passed(id) : (GAME.bests || {})[id] !== undefined; r.next = Sy.next();
    return r;
  }
  // what is on the map, by name, story jobs starred
  function rings() {
    return M.getBlips().filter(function (b) { return b.name; }).map(function (b) { return b.name + (b.kind === 'story' ? '*' : ''); });
  }
  return { log: log, ff: ff, def: def, tidy: tidy, scenes: scenes, waitFor: waitFor, out: out, ride: ride, toRing: toRing, play: play, rings: rings, heavies: heavies,
    call: call, afterHours: afterHours };
};

// back on your feet after the wasted screen: it waits six seconds of game,
// then fades on the real clock
var UP = 'window.E2E_up = async function () { var P = GAME.player; for (var i = 0; i < 80 && P.state !== "alive"; i++) { GAME.test.fastForward(0.5); await new Promise(function (r) { setTimeout(r, 100); }); } GAME.test.fastForward(1); window.E2E.tidy(); return P.state === "alive"; };';

// the big score's four parts, the quick way (as regressions.js plays them)
var HEIST = async function () {
  var r = {}, P = GAME.player, C = GAME.city, H = GAME.heist, E = window.E2E, ff = E.ff;
  var wait = function (ms) { return new Promise(function (res) { setTimeout(res, ms); }); };
  async function developed() { for (var i = 0; i < 80 && GAME.photo.pending; i++) await wait(100); }
  // (the browser letting the mouse go, a moment after a wait, is taken for an
  // Esc and pauses the game: and a paused game takes no pictures)
  function snap() { if (GAME.paused) GAME.togglePause(); GAME.photo.snap(); ff(0.3); }
  E.tidy(); E.out(); GAME.police.clearWanted();
  r.offered = H.offered();
  // from Lola's menu, the way a player starts it
  GAME.lola.open();
  r.menu = GAME.lola.options().some(function (o) { return /BIG SCORE/.test(o); });
  GAME.lola.choose(/BIG SCORE/);
  r.board = GAME.lola.says;
  GAME.lola.choose(/CASE IT/); ff(0.3);
  r.pitch = GAME.scenes.active;
  E.scenes(); ff(0.3);
  var b = H.bank(), rm = H.room();
  // 1. CASE IT
  var rp = C.nearestRoadPoint(b.at.x, b.at.z), dl = Math.hypot(b.at.x - rp.x, b.at.z - rp.z);
  var nx = (rp.x - b.at.x) / dl, nz = (rp.z - b.at.z) / dl;
  GAME.test.teleport(b.at.x + nx * 32, b.at.z + nz * 32); ff(0.3);
  P.heading = Math.atan2(b.at.x - P.pos.x, b.at.z - P.pos.z); GAME.cam.yaw = P.heading; GAME.cam.pitch = 0.1; ff(0.5);
  await developed();
  snap();
  await developed();
  GAME.interiors.enter(b); ff(0.8);
  var V = rm.bank.vaultFace;
  P.pos.x = V.x; P.pos.z = V.z - 6; P.heading = 0; GAME.cam.yaw = 0; GAME.cam.pitch = 0.05; ff(0.5);
  snap();
  await developed();
  E.out();
  r.cased = H.step;
  // 2. THE EAR
  E.tidy();
  H.begin(); ff(0.3); E.scenes();
  if (!H.job) { r.error = 'THE EAR did not start at step ' + H.step + ', story at ' + GAME.story.next(); return r; }
  var spot = H.job.spot, L = H.LOCKUP;
  var rp1 = C.nearestRoadPoint(spot.x, spot.z);
  GAME.test.teleport(rp1.x + 4, rp1.z); ff(0.3);
  var c1 = E.ride(); GAME.test.teleport(rp1.x, rp1.z); c1.speed = 0;
  for (var t = 0; t < 12 * 60 && H.job && H.job.phase !== 'ride'; t++) { ff(1 / 60); if (GAME.scenes.active) E.scenes(); }
  E.scenes();
  GAME.test.teleport(L.x, L.z); ff(0.6); E.scenes();
  r.ear = H.step;
  E.out(); E.tidy();
  // 3. THE WHEELS
  H.begin(); ff(0.3); E.scenes();
  var door = C.pois.resprays[0].door;
  GAME.test.teleport(door.x + 22, door.z); ff(0.3);
  var sc = GAME.vehicles.spawnCar('sports', door.x + 20, door.z, 0);
  GAME.test.enterNearestCar(sc); ff(1.3);
  P.cash = Math.max(P.cash, 500);
  GAME.test.teleport(door.x, door.z); ff(1.2);
  GAME.test.teleport(L.x, L.z); ff(0.6);
  r.wheels = H.step;
  E.out(); E.tidy();
  // 4. THE JOB
  H.begin(); ff(0.3); E.scenes();
  GAME.test.teleport(L.x + 3, L.z); ff(1);
  var hc = H.job && H.job.car;
  if (!hc) { r.error = 'no car at the lock-up'; return r; }
  GAME.test.enterNearestCar(hc); ff(1.3);
  GAME.test.teleport(b.at.x + nx * 6, b.at.z + nz * 6); ff(0.5);
  GAME.exitCar(); ff(0.3);
  GAME.interiors.enter(b); ff(0.8);
  for (var t2 = 0; t2 < 45 * 60 && H.job && H.job.phase === 'floor'; t2++) {
    var rr = H.job.reach;
    if (rr && !rr.seen) { rr.seen = true; P.pos.x = rr.x; P.pos.z = rr.z; }
    ff(1 / 60);
  }
  var vt = rm.bank.vault; P.pos.x = vt.x; P.pos.z = vt.z; ff(2);
  GAME.interiors.leave(); ff(0.8);
  GAME.police.clearWanted(); ff(0.3);
  var c0 = P.cash;
  GAME.test.teleport(L.x + 2, L.z); ff(0.8);
  r.paid = P.cash - c0;
  r.done = H.step;
  E.tidy();
  return r;
};

(async function () {
  var failures = [];
  function check(name, ok, detail) {
    console.log((ok ? '  PASS  ' : '  FAIL  ') + name + (detail && !ok ? '  —  ' + detail : ''));
    if (!ok) failures.push(name);
  }
  var srv = await serve();
  var origin = 'http://127.0.0.1:' + srv.address().port;
  var browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--enable-unsafe-swiftshader'] });
  var pageErrors = [], consoleErrors = [];
  async function open(ctx, saveBlob) {
    var page = await ctx.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('pageerror', function (e) { pageErrors.push(String(e.message).slice(0, 240) + ' @ ' + String(e.stack || '').split('\n').slice(1, 3).join(' ')); });
    page.on('console', function (m) { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 240)); });
    if (saveBlob) await page.addInitScript(function (b) { if (!sessionStorage.getItem('e2e-seeded')) { localStorage.setItem('neonMayhemSave', b); sessionStorage.setItem('e2e-seeded', '1'); } }, saveBlob);
    await page.goto(origin + '/index.html');
    await page.waitForFunction(function () { return window.GAME && GAME.test && GAME.city && GAME.city.nodes && GAME.city.nodes.length > 0; }, null, { timeout: 60000 });
    await page.evaluate(function () { GAME.test.hold(true); });
    await page.addScriptTag({ content: 'window.E2E = (' + IN_PAGE.toString() + ')();' + UP });
    return page;
  }
  var dump = [];
  async function play(page, id) {
    var r = await page.evaluate(function (id) { return window.E2E.play(id); }, id);
    dump.push({ id: id, parts: r.parts, obj: r.obj, scenes: r.scenes });
    var ok = !r.error && r.passed && !r.fails.length;
    check('story: ' + id + ' — played through (' + r.parts.join(' → ') + ')', ok, JSON.stringify(r).slice(0, 900));
    return r;
  }
  // a night call, and what it should have been
  async function call(page, id) {
    var r = await page.evaluate(function (id) { return window.E2E.call(id); }, id);
    var ok = r.word && r.ringing === id && !r.menu && r.scenes.indexOf('night-' + id) >= 0 && r.passed &&
      (id !== 'call3' || (/rings and rings/.test(r.out || '') && /Still nothing/.test(r.out2 || '') && /Call me back/.test(r.back || '')));
    check('story: ' + id + ' — dark, her own line' + (id === 'call3' ? ', rung out twice, her page back,' : '') + ' and the call', ok, JSON.stringify(r).slice(0, 900));
    return r;
  }
  // the story's own order, but for the flight in and the big score
  var ACT_I = ['courier2', 'race0', 'rampage0', 'courier1', 'tide'];
  var ACT_II = ['rampage1', 'hit0', 'hit1', 'vega', 'villa'];

  // ============ 1. A NEW GAME ============
  var ctx = await browser.newContext();
  var page = await open(ctx);
  var t0 = Date.now();
  // --- the title's music: the browser holds sound back until a press, and
  // the first press was also the one that started the game, so the title
  // never had a note of music. The first press wakes it now, and the next
  // starts the game (where the browser allows sound straight away, it is
  // playing already and one press starts it).
  var title = function () { return page.evaluate(function () { var c = GAME.audio.ctx; return { started: GAME.started, prompt: document.getElementById('press-enter').textContent, ctx: c && c.state, pads: GAME.audio.titleMusicOn }; }); };
  var tm = { before: await title() };
  if (tm.before.ctx !== 'running') {
    await page.mouse.click(640, 400); await page.waitForTimeout(400);
    tm.woke = await title();
  }
  check('title: music on the title — the first press wakes it where the browser held it back, and does not start the game',
    tm.before.pads && (tm.before.ctx === 'running' ? /PRESS ENTER|TAP TO START/.test(tm.before.prompt) :
      /PRESS ANY KEY|TAP FOR SOUND/.test(tm.before.prompt) && tm.woke && !tm.woke.started && tm.woke.ctx === 'running' && tm.woke.pads && /PRESS ENTER|TAP TO START/.test(tm.woke.prompt)),
    JSON.stringify(tm));
  // --- the plane in ---
  var a = await page.evaluate(function () {
    var r = {}, E = window.E2E, P = GAME.player;
    r.title = { step: GAME.story.step, next: GAME.story.next(), cash: P.cash };
    GAME.test.start();
    // black from the click, and the first tick is the plane: no frame of the
    // strip first (it stood you on the beach for a moment, then cut away)
    r.cold = { black: document.getElementById('fade-layer').style.opacity === '1', open: !!GAME.sceneOpen };
    E.ff(1 / 60);
    r.cold.shot = !!GAME.scenes.line && GAME.scenes.line.shot === 0;
    // (and a few seconds of the plane before anybody speaks: the talk began
    // the moment there was a picture)
    E.ff(1.2);
    r.quiet = { who: GAME.scenes.line && GAME.scenes.line.who, text: GAME.scenes.line && GAME.scenes.line.text };
    E.ff(3.8);
    r.flying = GAME.scenes.active && GAME.prologue.phase === 'getin';
    r.firstLine = GAME.scenes.line && GAME.scenes.line.who;
    r.hello = GAME.scenes.line && GAME.scenes.line.text;
    // the talk on the plane goes by at its own pace: watch it, hurrying nothing
    var shots = {}, n = 0;
    while (GAME.scenes.active && n++ < 4000) { E.ff(1 / 10); if (GAME.scenes.line) shots[GAME.scenes.line.shot] = (shots[GAME.scenes.line.shot] || 0) + 1; }
    r.shots = Object.keys(shots).length;
    r.flightSecs = +(n / 10).toFixed(1);
    var car = GAME.prologue.car, ap = GAME.prologue.apron();
    r.landed = { phase: GAME.prologue.phase, car: !!car && car.type === 'sports', near: Math.hypot(P.pos.x - ap.x, P.pos.z - ap.z) < 8, rings: E.rings().length };
    // in his car: he walks round and gets in
    GAME.test.enterNearestCar(car); E.ff(4);
    r.aboard = GAME.prologue.aboard && GAME.prologue.phase === 'go';
    // a star on the way in (a cop run down, say): she paged about it, and L
    // brought her menu up, before she had ever said hello. Not now.
    var lolaN = function () { return E.log.pages.filter(function (p) { return /^LOLA:/.test(p); }).length; }, l0 = lolaN();
    GAME.test.setWanted(1); E.ff(2);
    GAME.onKeyDown('KeyL'); E.ff(0.3);
    r.noLola = { pages: lolaN() - l0, menu: !!GAME.lolaOpen, tipSaved: !!(GAME.prefs.lolaSeen && GAME.prefs.lolaSeen.star), phase: GAME.prologue.phase };
    if (GAME.lolaOpen) GAME.lola.close();
    GAME.police.clearWanted(); E.ff(0.5);
    // and nothing else in town gets at you on the way: the security van on
    // its rounds paged a new player mid-drive. Until BEACH RUN is in there
    // are no street happenings, cheats or open doors (story.js firstDay)
    r.held = { day: GAME.firstDay(), quiet: GAME.streetlife.quiet, cheat: GAME.cheats.enter('ONSPEED'), shops: GAME.shops.blips().length,
      crane: !!GAME.exporter.blip(), hold: E.log.msgs.slice(-1)[0] || '' };
    // the drive: the long way he asks for, along the roads, a hop at a time —
    // the harbour, downtown, the north end of the strip, then the club
    var door = GAME.prologue.door(), legs = GAME.prologue.stops().concat([door]);
    r.drove = 0;
    legs.forEach(function (to) {
      var f = GAME.focus(), nodes = GAME.nav.roadPath(f.x, f.z, to.x, to.z);
      for (var i = 0; i < nodes.length; i++) {
        r.drove += i ? Math.hypot(nodes[i].x - nodes[i - 1].x, nodes[i].z - nodes[i - 1].z) : 0;
        GAME.test.teleport(nodes[i].x, nodes[i].z); E.ff(0.4);
      }
      if (to !== door) { GAME.test.teleport(to.x, to.z); E.ff(0.6); }
    });
    r.drove = Math.round(r.drove);
    r.teo = E.log.pages.filter(function (p) { return /^TEO:/.test(p); });
    r.ringOnDrive = GAME.prologue.ringShown;
    GAME.test.teleport(door.x - 8, door.z); E.ff(1);
    r.meeting = GAME.scenes.active;
    // (the gold drum you pulled up in is gone for the scene)
    r.ringInScene = GAME.prologue.ringShown;
    E.scenes();
    // on your feet out front, his car at the kerb, and Lola a few seconds on
    var lola0 = E.log.pages.filter(function (p) { return /^LOLA:/.test(p); }).length;
    r.met = { next: GAME.story.next(), offer: GAME.lolaOpen, guide: GAME.guide.step, onFoot: !P.inCar, calling: GAME.guide.calling };
    E.ff(10.5);
    r.met.pages = E.log.pages.filter(function (p) { return /^LOLA:/.test(p); }).slice(lola0);
    r.met.after = GAME.guide.step;
    r.met.arrow = !!GAME.guide.car && GAME.guide.car.type === 'sports';
    // and from her hello on, she is a button away
    GAME.onKeyDown('KeyL'); E.ff(0.2);
    r.met.menu = !!GAME.lolaOpen;
    if (GAME.lolaOpen) GAME.lola.close();
    // into his car, and she routes you to the ring
    if (GAME.guide.car) { GAME.test.enterNearestCar(GAME.guide.car); E.ff(1.5); }
    r.met.ring = GAME.guide.step;
    // and the way to the ring is on a clock, with ABANDON on the pause screen
    r.met.clock = +GAME.guide.reachTime.toFixed(1);
    r.met.abandon = !!GAME.guide.activeJob;
    return r;
  });
  check('new game: the story starts at the flight in, with $40', a.title.next === 'arrival' && a.title.cash === 40, JSON.stringify(a.title));
  check('new game: black from the click, and the first frame is the plane — no moment on the strip first', a.cold.black && !a.cold.open && a.cold.shot, JSON.stringify(a.cold));
  check('new game: the title opens on the plane — a few quiet seconds, then Teo\'s hello, a scene of three shots',
    !a.quiet.text && a.flying && a.firstLine === 'teo' && /^Hey there!/.test(a.hello) && a.shots === 3, JSON.stringify(a));
  check('new game: down at the airport by his pink car, and no rings out yet', a.landed.phase === 'getin' && a.landed.car && a.landed.near && a.landed.rings === 0, JSON.stringify(a.landed));
  check('new game: a star on the drive in brings no page from Lola, and L no menu — you have not met her yet',
    a.noLola && a.noLola.pages === 0 && !a.noLola.menu && !a.noLola.tipSaved && a.noLola.phase === 'go', JSON.stringify(a.noLola));
  check('new game: on the drive in, the town keeps to itself — no street happenings, no cheats, no shop doors',
    a.held && a.held.day && !a.held.quiet && a.held.cheat === null && a.held.shops === 0 && !a.held.crane && /Teo/.test(a.held.hold), JSON.stringify(a.held));
  check('new game: Teo gets in, and has you take the long way — the harbour, downtown, the strip — talking it through',
    a.aboard && a.drove > 1500 && a.teo.some(function (p) { return /Puerto Viejo/.test(p); }) && a.teo.some(function (p) { return /Centro Alto/.test(p); }) &&
    a.teo.some(function (p) { return /Ocean Strip/.test(p); }), JSON.stringify({ drove: a.drove, teo: a.teo }));
  check('new game: the drop-off ring is up on the drive, and gone for the Señora\'s scene — nobody stood in a gold drum',
    a.ringOnDrive && a.meeting && !a.ringInScene, JSON.stringify({ drive: a.ringOnDrive, scene: a.meeting, inScene: a.ringInScene }));
  check('new game: from Lola\'s page there is a clock to the ring, and ABANDON on the pause screen', a.met && a.met.clock > 30 && a.met.abandon, JSON.stringify(a.met));
  check('new game: at the Neon Tide the Señora — then on your feet by his car, and ten seconds on Lola pages: hello, then BEACH RUN, no question asked',
    a.meeting && a.met.next === 'courier2' && !a.met.offer && !a.met.guide && a.met.onFoot && a.met.calling > 8 &&
    a.met.pages.length >= 2 && /Hi, Danny/.test(a.met.pages[0]) && /BEACH RUN/.test(a.met.pages[1]) &&
    a.met.after === 'ride' && a.met.arrow && a.met.menu && a.met.ring === 'ring', JSON.stringify(a.met));
  console.log('  info  the flight in, unhurried: ' + a.flightSecs + ' s');

  // --- Lola's first day: shown around ---
  var g = await page.evaluate(function () {
    var r = {}, E = window.E2E, M = GAME.missions, G = GAME.guide, P = GAME.player;
    E.ff(0.5);
    r.step = G.step; r.rings = E.rings(); r.strangers = GAME.strangers.total;
    // and it is not a choice: drive off the other way and she sends you back
    var f = GAME.focus();
    GAME.test.teleport(f.x - 600, f.z - 400); E.ff(2);
    r.held = G.step === 'ring' && GAME.prefs.guide === 'on' && E.log.pages.some(function (p) { return /Wrong way, Danny\./.test(p); });
    // X twice on the way: back out front of the Neon Tide, on foot by his
    // car, Lola again, and a fresh clock
    var dr = GAME.prologue.door(), pg0 = E.log.pages.length;
    GAME.test.pressKey('KeyX', true); E.ff(1 / 60); GAME.test.pressKey('KeyX', false); E.ff(0.3);
    GAME.test.pressKey('KeyX', true); E.ff(1 / 60); GAME.test.pressKey('KeyX', false); E.ff(2.5);
    r.back = { step: G.step, onFoot: !P.inCar, near: +Math.hypot(P.pos.x - dr.x, P.pos.z - dr.z).toFixed(1), clock: +G.reachTime.toFixed(1),
      car: !!G.car && G.car.type === 'sports' && Math.hypot(G.car.pos.x - P.pos.x, G.car.pos.z - P.pos.z) < 20,
      msg: E.log.msgs.some(function (m) { return /BEACH RUN — starting over\. Back to the Neon Tide/.test(m); }),
      page: E.log.pages.slice(pg0).some(function (p) { return /^LOLA: Back out front of the Neon Tide/.test(p); }) };
    // and the clock run out: the same
    E.ff(G.reachTime + 3);
    r.late = { step: G.step, near: +Math.hypot(P.pos.x - dr.x, P.pos.z - dr.z).toFixed(1), msg: E.log.msgs.some(function (m) { return /too slow getting there/.test(m); }) };
    return r;
  });
  check('first day: Lola routes you to BEACH RUN, the one ring out, no favours on the streets yet', g.step === 'ring' && g.rings.join() === 'BEACH RUN*' && g.strangers === 0, JSON.stringify(g));
  check('first day: drive off the other way and Lola sends you back — the first job is not optional', g.held, JSON.stringify(g));
  check('first day: X twice on the way to BEACH RUN starts it over out front of the Neon Tide — on foot by his car, Lola again, a fresh clock',
    g.back && g.back.step === 'ride' && g.back.onFoot && g.back.near < 25 && g.back.car && g.back.clock > 30 && g.back.msg && g.back.page, JSON.stringify(g.back));
  check('first day: and running out the clock to the ring does the same', g.late && g.late.step === 'ride' && g.late.near < 25 && g.late.msg, JSON.stringify(g.late));
  var beach = await play(page, 'courier2');
  check('first day: BEACH RUN ends at the lock-up, with Lola at her switchboard', beach.scenes.indexOf('lola-meet') >= 0, JSON.stringify(beach.scenes));
  var g2 = await page.evaluate(function () {
    var r = {}, E = window.E2E, G = GAME.guide, P = GAME.player;
    E.waitFor(function () { return G.step === 'barber' || GAME.scenes.active; }, 6);
    r.paidScene = GAME.scenes.active; E.scenes();
    r.toBarber = G.step === 'barber';
    r.open = { day: GAME.firstDay(), shops: GAME.shops.blips().length, crane: !!GAME.exporter.blip() };
    var barber = GAME.shops.locations().filter(function (l) { return l.kind === 'barber'; })[0];
    E.out(); GAME.test.teleport(barber.at.x + 2, barber.at.z); E.ff(0.3);
    GAME.interiors.enter(barber); E.ff(1);
    r.inChair = G.step === 'counter';
    GAME.interiors.leave(); E.ff(1.5);
    E.waitFor(function () { return GAME.scenes.active || GAME.lolaOpen; }, 4);
    E.scenes();
    E.waitFor(function () { return GAME.lolaOpen; }, 3);
    if (GAME.lolaOpen) GAME.lola.choose(/ON MY OWN/);
    E.ff(1);
    r.done = GAME.prefs.guide;
    r.rings = E.rings();
    return r;
  });
  check('first day: paid, Lola sends you to the barber, then THREADS, then the town is yours',
    g2.paidScene && g2.toBarber && g2.inChair && g2.done === 'done' && g2.rings.indexOf('STRIP SPRINT*') >= 0, JSON.stringify(g2));
  check('first day over: BEACH RUN in, the town opens up — shop doors, the crane', g2.open && !g2.open.day && g2.open.shops > 0 && g2.open.crane, JSON.stringify(g2.open));

  // --- Act I and Act II ---
  for (var i = 1; i < ACT_I.length; i++) await play(page, ACT_I[i]);
  await call(page, 'call1');
  var mid = await page.evaluate(function () {
    return { rings: window.E2E.rings(), hostile: GAME.gangs.hostile(), open: GAME.isla.isOpen() };
  });
  check('act I done: Rico has a price on you, the bridges are still shut, and Act II\'s first ring is out',
    mid.hostile && !mid.open && mid.rings.indexOf('HARBOUR HAVOC*') >= 0 && mid.rings.filter(function (n) { return /\*$/.test(n); }).length === 1, JSON.stringify(mid));
  check('act I done: the side work it opened is out — DOWNTOWN DASH, UPTOWN HAVOC, HOT PLATES',
    ['DOWNTOWN DASH', 'UPTOWN HAVOC', 'HOT PLATES'].every(function (n) { return mid.rings.indexOf(n) >= 0; }), JSON.stringify(mid.rings));
  for (i = 0; i < ACT_II.length; i++) await play(page, ACT_II[i]);
  await call(page, 'call2');
  var act2 = await page.evaluate(function () {
    return { rings: window.E2E.rings(), open: GAME.isla.isOpen(), harbour: GAME.gangs.turfAt ? GAME.gangs.turfAt(-300, 250) : null };
  });
  check('act II done: the bridges open, the harbour is the Señora\'s, and the island\'s first ring is out',
    act2.open && act2.rings.indexOf('ALTA VERDE CLIMB*') >= 0 && act2.rings.indexOf('HIGH TIDE*') < 0, JSON.stringify(act2));
  // a side job, run the way it always was: twice, for the time
  var side = await page.evaluate(function () { var E = window.E2E; var r1 = E.play('race2'), r2 = E.play('race2'); return [r1.passed || GAME.bests.race2 !== undefined, !r2.error && !r2.fails.length, GAME.story.next()]; });
  check('side work: DOWNTOWN DASH runs, and runs again, and the story does not move', side[0] && side[1] && side[2] === 'race3', JSON.stringify(side));

  // --- Act III, to the big score ---
  await play(page, 'race3');
  await page.evaluate(function () { GAME.save(); });
  // ============ 2. A RELOAD, part way through Act III ============
  var before = await page.evaluate(function () { return { step: GAME.story.step, next: GAME.story.next(), open: GAME.isla.isOpen(), cash: GAME.player.cash, rings: window.E2E.rings() }; });
  if (process.env.STORY_DUMP) dump.push({ before: await page.evaluate(function () { return { pages: window.E2E.log.pages, scenes: window.E2E.log.scenes }; }) });
  var tracks = await page.evaluate(function () { return window.E2E.log.tracks.slice(); });
  await page.reload();
  await page.waitForFunction(function () { return window.GAME && GAME.test && GAME.city && GAME.city.nodes && GAME.city.nodes.length > 0; }, null, { timeout: 60000 });
  await page.evaluate(function () { GAME.test.hold(true); });
  await page.addScriptTag({ content: 'window.E2E = (' + IN_PAGE.toString() + ')();' + UP });
  var after = await page.evaluate(function () {
    var E = window.E2E;
    GAME.test.start(); E.ff(1);
    return { step: GAME.story.step, next: GAME.story.next(), open: GAME.isla.isOpen(), cash: GAME.player.cash, rings: E.rings(), plane: GAME.prologue.pending || !!GAME.prologue.phase, hostile: GAME.gangs.hostile() };
  });
  check('reload: the story, the bridges, the cash and the rings come back as they were — and nobody is on a plane',
    after.step === before.step && after.next === 'courier3' && after.open && after.cash === before.cash && !after.plane && after.hostile &&
    JSON.stringify(after.rings.slice().sort()) === JSON.stringify(before.rings.slice().sort()), JSON.stringify({ before: before, after: after }));
  // --- a job walked away from, and taken again with the retry ---
  var retry = await page.evaluate(function () {
    var E = window.E2E, M = GAME.missions, r = {};
    E.toRing(E.def('courier3'));
    r.on = !!M.active;
    GAME.test.pressKey('KeyX', true); E.ff(1 / 60); GAME.test.pressKey('KeyX', false); E.ff(0.3);
    GAME.test.pressKey('KeyX', true); E.ff(1 / 60); GAME.test.pressKey('KeyX', false); E.ff(0.3);
    r.walked = !M.active && GAME.story.next() === 'courier3';
    E.tidy();
    GAME.test.pressKey('KeyY', true); E.ff(1 / 60); GAME.test.pressKey('KeyY', false);
    E.waitFor(function () { return !!M.active; }, 3);
    r.back = !!(M.active && M.active.def.id === 'courier3');
    if (M.active) M.failActive('e2e');
    E.ff(0.5); E.tidy();
    return r;
  });
  check('a story job walked away from waits for you, and the retry puts you straight back in', retry.on && retry.walked && retry.back, JSON.stringify(retry));
  await play(page, 'courier3');
  // --- a death in the middle of a job: wasted, then the retry once you are up ---
  var death = await page.evaluate(async function () {
    var E = window.E2E, M = GAME.missions, P = GAME.player, r = {};
    E.toRing(E.def('rampage3'));
    r.on = !!M.active;
    P.health = 0; P.armor = 0; GAME.playerWasted('e2e');
    E.ff(1);
    r.failed = !M.active;
    await window.E2E_up();
    r.up = P.state === 'alive';
    r.next = GAME.story.next();
    return r;
  });
  check('a death in the middle of a story job fails it, and it waits for you after the hospital', death.on && death.failed && death.up && death.next === 'rampage3', JSON.stringify(death));
  await play(page, 'rampage3');
  // --- the big score ---
  var hz = await page.evaluate(HEIST);
  var hz2 = await page.evaluate(function () { return { next: GAME.story.next(), benny: window.E2E.log.pages.some(function (p) { return /^BENNY:.*Ask yourself who knew/.test(p); }) }; });
  check('the big score: from Lola\'s menu, on the Señora\'s pitch, all four parts, $25,000 — and Benny asks who knew',
    hz.offered && hz.menu && hz.pitch && hz.cased === 1 && hz.ear === 2 && hz.wheels === 3 && hz.done === 4 && hz.paid === 25000 && hz2.next === 'rat' && hz2.benny, JSON.stringify([hz, hz2]));
  // --- the rat, and the last of it ---
  await play(page, 'rat');
  await call(page, 'call3');
  var tide = await play(page, 'hit2');
  var ah = await page.evaluate(function () { return window.E2E.afterHours(); });
  check('AFTER HOURS: Lola outside the lock-up, her pitch, GET IN, the drive, the lighthouse at sundown',
    ah.out && ah.pitch && ah.card && ah.card.join() === '✓ GET IN,✗ NOT YET' && ah.drive === 'drive' && ah.sundown >= 18 && ah.sundown <= 19 && ah.scenes.indexOf('after-hours') >= 0,
    JSON.stringify(Object.assign({}, ah, { text: undefined })));
  check('AFTER HOURS: then the credits — the cast, who made it, what with, the links — run to the end, the town back, and Lola\'s last page',
    ah.credits && /THE END/.test(ah.text) && /Pranshu Parmar/.test(ah.text) && /three\.js and Claude/.test(ah.text) && ah.links.length === 4 && ah.over && ah.page && ah.complete && ah.next === null,
    JSON.stringify(Object.assign({}, ah, { text: (ah.text || '').slice(0, 120) })));
  var end = await page.evaluate(function () {
    var E = window.E2E, M = GAME.missions, S = GAME.shops, r = {};
    r.complete = GAME.story.complete;
    r.villa = S.owns('salazar');
    r.rings = E.rings();
    E.waitFor(function () { return E.log.pages.some(function (p) { return /leftovers/i.test(p); }); }, 6);
    r.after = E.log.pages.some(function (p) { return /leftovers/i.test(p); });
    // into Rico's house, by its mat at the portico
    var loc = S.locations().filter(function (l) { return l.id === 'home_salazar'; })[0];
    E.out(); GAME.test.teleport(loc.at.x, loc.at.z + 6); E.ff(0.5);
    GAME.test.teleport(loc.at.x, loc.at.z); E.ff(1.5);
    r.inside = GAME.interiors.current ? GAME.interiors.current.id : null;
    if (GAME.interiors.current) { GAME.interiors.leave(); E.ff(1); }
    r.turf = GAME.gangs.turfAt ? GAME.gangs.turfAt(900, 150) : null;
    return r;
  });
  check('HIGH TIDE: Rico\'s stand on the marina and the epilogue at the Neon Tide', tide.scenes.indexOf('epilogue') >= 0, JSON.stringify(tide.scenes));
  check('the end: the story is complete, Villa Salazar is yours and you can walk into it',
    end.complete && end.villa && end.inside === 'home_salazar', JSON.stringify(end));
  check('the end: no story ring left, every side job out and LEFTOVERS with them, and Lola says so',
    end.rings.every(function (n) { return !/\*$/.test(n); }) && end.rings.indexOf('LEFTOVERS') >= 0 && end.rings.indexOf('MIRADOR RUN') >= 0 && end.after, JSON.stringify(end.rings));
  await play(page, 'hit3').then(function () {}, function () {});
  var rep = await page.evaluate(function () {
    var E = window.E2E, M = GAME.missions, r = {}, cash = GAME.player.cash;
    E.tidy();
    GAME.lola.open();
    r.menu = GAME.lola.options().some(function (o) { return /REPLAY/.test(o); });
    GAME.lola.choose(/REPLAY/);
    r.list = GAME.lola.options().filter(function (o) { return /↺/.test(o); }).length;
    GAME.lola.choose(/THE NEON TIDE/);
    E.ff(0.3);
    r.on = !!(M.active && M.active.def.id === 'tide' && M.active.replay);
    var g = 0;
    while (M.active && g++ < 400) {
      E.tidy();
      if (GAME.scenes.active) { E.scenes(); continue; }
      var a = M.active, s = a.stage;
      if (s && s.kind === 'crew') { if (!s.spawned) GAME.test.teleport(s.at.x + 18, s.at.z); else s.men.forEach(function (m) { if (!m.dead) GAME.peds.kill(m, 'e2e', true); }); }
      if (s && s.kind === 'takedown') { if (a.phase === 'foot' && a.foot) GAME.peds.kill(a.foot, 'e2e', true); else if (a.perp && !a.perp.dead) { E.ride(); GAME.test.teleport(a.perp.pos.x + 10, a.perp.pos.z + 10); a.perp.hp = 1; } }
      E.ff(0.25);
    }
    E.scenes(); E.tidy();
    r.paid = GAME.player.cash - cash;
    r.complete = GAME.story.complete;
    return r;
  });
  check('after the story: a replay from Lola\'s menu plays the job again, pays nothing and changes nothing',
    rep.menu && rep.list === 15 && rep.on && rep.paid === 0 && rep.complete, JSON.stringify(rep));
  var pace = await page.evaluate(function () { return { fails: window.E2E.log.fails, closed: window.E2E.log.closed, scenes: window.E2E.log.scenes.length, pages: window.E2E.log.pages.length }; });
  // the counter's view of it: the story's funnel, step by step, both halves
  (await page.evaluate(function () { return window.E2E.log.tracks.slice(); })).forEach(function (t) { if (tracks.indexOf(t) < 0) tracks.push(t); });
  var chain = await page.evaluate(function () { return GAME.story.CHAIN.slice(); });
  var want = ['started-desktop', 'prologue-begun', 'prologue-done', 'scene-last-seat', 'scene-the-senora', 'guide-offered', 'isla-unlocked',
    'heist-done', 'villa-salazar', 'story-replay', 'mission-completed-story', 'interior-home_salazar', 'scene-epilogue',
    'scene-after-hours', 'stranger-done-lola', 'credits-rolled', 'credits-done',
    // the big score part by part, and the side job played after it all
    'heist-0', 'heist-1', 'heist-2', 'heist-3', 'heist-passed-0', 'heist-passed-1', 'heist-passed-2', 'side-started-hit3', 'side-passed-hit3'];
  chain.forEach(function (id) {
    want.push('story-' + id);
    if (id !== 'arrival' && id !== 'heist') want.push('story-started-' + id);
  });
  var missing = want.filter(function (t) { return tracks.indexOf(t) < 0; });
  check('analytics: every story step is counted started and passed, the flight in, the bridges, the villa and a replay — ' + want.length + ' events',
    missing.length === 0, 'missing ' + JSON.stringify(missing));
  // (a job played again after the story, or the side work, is not a step of it)
  var stray = tracks.filter(function (t) { var m = /^story-(?:started-|failed-)?(.+)$/.exec(t); return m && t !== 'story-replay' && chain.indexOf(m[1]) < 0; });
  check('analytics: nothing counted as a story step that is not one', stray.length === 0, JSON.stringify(stray));
  check('analytics: no scene goes to the counter without a name', tracks.indexOf('scene-untitled') < 0, JSON.stringify(tracks.filter(function (t) { return /^scene-/.test(t); })));
  console.log('  info  ' + tracks.length + ' kinds of event counted on the way');
  // (STORY_DUMP=file writes what was said and shown, in order, to read through)
  if (process.env.STORY_DUMP) fs.writeFileSync(process.env.STORY_DUMP, JSON.stringify(await page.evaluate(function () { return window.E2E.log; }), null, 1) + '\n' + JSON.stringify(dump, null, 1));
  check('the whole way: no job failed that was not meant to', pace.fails.filter(function (f) { return !/abandoned|e2e|went down|WASTED/i.test(f); }).length === 0, JSON.stringify(pace.fails));
  console.log('  info  ' + pace.scenes + ' scenes, ' + pace.pages + ' pages, ' + Math.round((Date.now() - t0) / 1000) + ' s; questions closed unanswered: ' + JSON.stringify(pace.closed));
  await ctx.close();

  // ============ 3. ITS EDGES ============
  // --- the plane in: no walking away from it, and a death on the way in ---
  ctx = await browser.newContext();
  page = await open(ctx);
  var edge = await page.evaluate(function () {
    var E = window.E2E, r = {}, P = GAME.player;
    GAME.test.start(); E.ff(0.6); E.scenes();
    GAME.test.enterNearestCar(GAME.prologue.car); E.ff(4);
    // X twice: nothing to walk away from (it left the club's ring and the
    // town to you)
    GAME.test.pressKey('KeyX', true); E.ff(1 / 60); GAME.test.pressKey('KeyX', false); E.ff(0.3);
    GAME.test.pressKey('KeyX', true); E.ff(1 / 60); GAME.test.pressKey('KeyX', false); E.ff(0.3);
    r.stayed = GAME.prologue.phase === 'go' && GAME.prologue.aboard && GAME.onJob();
    // die on the way: it is over, and once you are up it starts again at the
    // airport (he took a cab and waited at the club)
    P.health = 0; GAME.playerWasted('e2e'); E.ff(1);
    r.failed = GAME.prologue.phase === 'again';
    return r;
  });
  edge = Object.assign(edge, await page.evaluate(async function () {
    var E = window.E2E, r = {}, P = GAME.player;
    await window.E2E_up();
    E.ff(4);
    var ap = GAME.prologue.apron();
    r.back = GAME.prologue.phase === 'getin' && Math.hypot(P.pos.x - ap.x, P.pos.z - ap.z) < 10 && GAME.story.next() === 'arrival';
    r.cab = E.log.pages.some(function (p) { return /cab/i.test(p); });
    return r;
  }));
  check('edges: no walking away from the plane in, and a death on the way starts it again at the airport — no cab',
    edge.stayed && edge.failed && edge.back && !edge.cab, JSON.stringify(edge));
  await ctx.close();
  // --- another car: you left Teo at the airport, and it starts again ---
  ctx = await browser.newContext();
  page = await open(ctx);
  var cab = await page.evaluate(function () {
    var E = window.E2E, r = {};
    GAME.test.start(); E.ff(0.6); E.scenes();
    var c = GAME.test.spawnCar('sedan', -6, 4); E.ff(0.1);
    GAME.test.enterNearestCar(c); E.ff(1);
    r.failed = GAME.prologue.phase === 'again' && E.log.msgs.some(function (m) { return /LAST SEAT FAILED.*left Teo/i.test(m); });
    E.ff(4);
    r.back = GAME.prologue.phase === 'getin' && !!GAME.prologue.car && !GAME.player.inCar;
    r.cab = E.log.pages.some(function (p) { return /cab/i.test(p); });
    r.next = GAME.story.next();
    return r;
  });
  check('edges: driving off in another car leaves Teo at the airport — it starts again there, and nobody takes a cab',
    cab.failed && cab.back && !cab.cab && cab.next === 'arrival', JSON.stringify(cab));
  // --- the page closed in the middle of a story job: it is waiting again ---
  var mid2 = await page.evaluate(function () {
    var E = window.E2E, M = GAME.missions, r = {};
    E.tidy(); if (GAME.lolaOpen) GAME.lola.close();
    GAME.story.step = 'tide'; GAME.save();
    E.toRing(E.def('tide'));
    r.on = !!(M.active && M.active.def.id === 'tide');
    GAME.save();
    return r;
  });
  await page.reload();
  await page.waitForFunction(function () { return window.GAME && GAME.test && GAME.city && GAME.city.nodes && GAME.city.nodes.length > 0; }, null, { timeout: 60000 });
  await page.evaluate(function () { GAME.test.hold(true); });
  await page.addScriptTag({ content: 'window.E2E = (' + IN_PAGE.toString() + ')();' + UP });
  var mid3 = await page.evaluate(function () {
    var E = window.E2E, r = {};
    GAME.test.start(); E.ff(1);
    r.next = GAME.story.next(); r.active = !!GAME.missions.active; r.rings = E.rings();
    var p = E.play('tide');
    r.played = p.passed;
    return r;
  });
  check('edges: a page closed in the middle of a story job comes back with the job waiting, and it plays',
    mid2.on && mid3.next === 'tide' && !mid3.active && mid3.rings.indexOf('THE NEON TIDE*') >= 0 && mid3.played, JSON.stringify([mid2, mid3]));
  await ctx.close();
  // --- a save from before the chain ---
  var OLD = JSON.stringify({ cash: 9000, bests: { race0: 60, race1: 70, courier2: 90, rampage0: 3100, rampage1: 3600, hit0: 80, boat0: 120 },
    prefs: { storyIntro: true, guide: 'done', tipsSeen: true, stunts: { found: {}, v: 2 } }, health: 100, armor: 0, loadout: {} });
  ctx = await browser.newContext();
  page = await open(ctx, OLD);
  var old = await page.evaluate(function () {
    var E = window.E2E, r = {};
    GAME.test.start(); E.ff(1);
    r.plane = !!GAME.prologue.phase;
    r.next = GAME.story.next(); r.legacy = GAME.story.legacy; r.open = GAME.isla.isOpen(); r.rings = E.rings();
    var p = E.play('courier1');
    r.played = p.passed; r.after = GAME.story.next();
    return r;
  });
  check('edges: a save from before the chain walks into it where its record leaves off, bridges kept, no plane',
    !old.plane && old.next === 'courier1' && old.legacy && old.open && old.rings.indexOf('NIGHT MAIL*') >= 0 && old.played && old.after === 'tide', JSON.stringify(old));
  await ctx.close();
  var DONE = JSON.stringify({ cash: 50000, bests: { hit2: 100, hit1: 90, race0: 50 }, prefs: { storyIntro: true, guide: 'done', tipsSeen: true }, health: 100, armor: 0, loadout: {} });
  ctx = await browser.newContext();
  page = await open(ctx, DONE);
  var done = await page.evaluate(function () {
    var E = window.E2E, r = {};
    GAME.test.start(); E.ff(1);
    r.complete = GAME.story.complete; r.next = GAME.story.next(); r.rings = E.rings(); r.replays = GAME.missions.replays().map(function (d) { return d.id; });
    return r;
  });
  check('edges: a save that had already finished Rico has Lola\'s lighthouse still to come (LEFTOVERS after it), the new jobs on REPLAY',
    !done.complete && done.next === 'afterhours' && done.rings.indexOf('LEFTOVERS') < 0 && done.rings.every(function (n) { return !/\*$/.test(n); }) && ['tide', 'vega', 'villa', 'rat'].every(function (id) { return done.replays.indexOf(id) >= 0; }), JSON.stringify(done));
  await ctx.close();

  // ============ 4. CLEAN ============
  check('clean: zero page errors', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '));
  check('clean: zero console.error', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));

  await browser.close();
  srv.close();
  console.log(failures.length ? '\nSTORY: ' + failures.length + ' failure(s): ' + failures.join(', ') : '\nSTORY: all checks passed');
  process.exit(failures.length ? 1 : 0);
})().catch(function (e) { console.error('STORY: runner crashed —', e && e.message); process.exit(1); });
