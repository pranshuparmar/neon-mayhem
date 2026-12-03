// Lola's first day. A brand new save used to open on one line from her —
// "start with a race, and win it" — and two hints, and the nearest race was
// three hundred metres off with nothing pointing at it. Now she asks: SHOW
// ME AROUND, or I'LL FIND MY OWN WAY.
//
// Shown around, you are walked through one thing of each kind the town is
// made of: a ride (a bike at the kerb, marked, with the button for whatever
// you play on), a job (BEACH RUN, a few blocks in off the strip from where a
// new game starts, so there is a drive to it — three drops instead of four, on a kinder
// clock, because failing your first job is a bad first five minutes), and
// what the money is for (CORTES CUTS, a short drive up into Las Colinas: a new look with the
// pay). Then the wider picture: the other rings, what opens the bridges to
// Isla Verde, and that she is a button away. Until then the island is only
// mentioned as shut.
//
// It never holds you: abandon the job or wander off and she lets you go with
// a line, and SHOW ME THE ROPES on her menu picks it back up until it has
// been seen through once. A save with any job done is never offered it.
GAME.guide = (function () {
  var COURIER = 'courier2';           // BEACH RUN
  var step = null;                    // what she is waiting for, or null
  var car = null, arrow = null, hudText = '', hudTitle = '';
  var waitT = 0, stepT = 0, saidHeat = false, saidGo = false, saidWrongRide = false;
  var shopLook = null, ringAt = null, barberAt = null;
  // how far off the step's goal you were when it began: a job can end a
  // kilometre from the barber, and a failed run far from its ring, and only
  // heading further away than that is walking off
  var startD = 0;
  // the first job's page, a few seconds after the Señora (prologue.js), and
  // Teo's car, left at the kerb for you to do it in
  var callT = -1, teoCar = null;
  function walkedOff(at, slack) {
    if (!at) return false;
    var f = where(), d = Math.sqrt(U.dist2(f.x, f.z, at.x, at.z));
    return d > Math.max(slack, startD + 300);
  }
  function startFrom(at) {
    var f = where();
    startD = at ? Math.sqrt(U.dist2(f.x, f.z, at.x, at.z)) : 0;
  }

  function prefs() { GAME.prefs = GAME.prefs || {}; return GAME.prefs; }
  function story() { return !!(GAME.story && GAME.story.enabled); }
  function save() { if (GAME.save) GAME.save(); }
  function touch() { return !!GAME.isTouch; }
  function onPad() { return !!(GAME.controls && GAME.controls.usingPad && GAME.controls.usingPad()); }
  function K(code) { return GAME.controls ? GAME.controls.label(code) : code.replace(/^Key/, ''); }
  // the buttons as whatever you are playing on calls them
  function getIn() { return touch() ? 'ENTER' : K('KeyF'); }
  function mapKey() { return touch() ? 'a tap on the radar' : K('KeyP'); }
  function callMe() { return touch() ? 'ASK LOLA on the pause screen' : onPad() ? 'START, then ASK LOLA' : K('KeyL'); }
  function retryKey() { return touch() ? 'RETRY' : K('KeyY'); }
  function say(text, dur) { if (GAME.hud && GAME.hud.pager) GAME.hud.pager('LOLA', text, dur); }

  function courierDef() {
    var M = GAME.missions;
    return M ? M.DEFS.filter(function (d) { return d.id === COURIER; })[0] : null;
  }
  function barberLoc() {
    return GAME.shops ? GAME.shops.locations().filter(function (l) { return l.kind === 'barber'; })[0] : null;
  }
  function fresh() {
    for (var k in (GAME.bests || {})) return false;
    // (in the story, a save is new until its first job: story.js — the flight
    // in and the Señora are only the start of the first day)
    if (GAME.story && GAME.story.enabled && (GAME.story.step > 1 || GAME.story.legacy)) return false;
    return true;
  }
  function landCar(c) { return !!c && !c.dead && !c.spec.heli && !c.spec.plane && !c.spec.boat; }
  function where() { return GAME.focus(); }

  // ---------- the top of the screen and the map ----------
  // Her steps borrow the job panel while no job is using it.
  function objective(title, text) {
    if (GAME.missions && GAME.missions.active) { hudTitle = hudText = ''; return; }
    if (title === hudTitle && text === hudText) return;
    hudTitle = title; hudText = text;
    GAME.hud.missionStart(title, text);
  }
  function clearHud() {
    if (hudTitle && !(GAME.missions && GAME.missions.active)) GAME.hud.missionEnd();
    hudTitle = hudText = '';
  }
  function route(x, z) { if (GAME.nav) GAME.nav.setDest(x, z); }
  function unroute(x, z) {
    var d = GAME.nav && GAME.nav.dest;
    if (d && Math.abs(d.x - x) < 1 && Math.abs(d.z - z) < 1) GAME.nav.clear();
  }

  // a yellow arrow over the car she means, the same as over a fare
  function showArrow(c) {
    if (!arrow) {
      // big enough to find from forty metres off down a busy street
      var g = new THREE.ConeGeometry(0.9, 1.9, 4);
      g.rotateX(Math.PI);
      arrow = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffe14f }));
      GAME.scene.add(arrow);
    }
    arrow.visible = true;
    arrow.position.set(c.pos.x, c.pos.y + 3.4 + Math.sin(GAME.time * 3) * 0.25, c.pos.z);
    arrow.rotation.y += 0.04;
  }
  function hideArrow() { if (arrow) arrow.visible = false; }
  function dropArrow() {
    if (!arrow) return;
    GAME.scene.remove(arrow);
    arrow.geometry.dispose(); arrow.material.dispose();
    arrow = null;
  }

  // A bike for the first ride: the nearest one parked nearby, or one stood
  // at the kerb for you. (It was the nearest parked car, which is a sedan
  // more often than not; the strip on two wheels is a better first minute.)
  function pickCar() {
    var P = GAME.player, best = null, bd = 90 * 90;
    GAME.world.cars.forEach(function (c) {
      if (!landCar(c) || !c.spec.bike || c.occupied === 'ai' || c.mission || !c.ai || c.ai.mode !== 'parked') return;
      var d = U.dist2(c.pos.x, c.pos.z, P.pos.x, P.pos.z);
      if (d < bd) { bd = d; best = c; }
    });
    if (best) return best;
    var rp = GAME.city.nearestRoadPoint(P.pos.x, P.pos.z);
    var along = rp.axis === 'z', side = along ? (P.pos.x > rp.x ? 1 : -1) : (P.pos.z > rp.z ? 1 : -1);
    var x = rp.x + (along ? side * 4.6 : 0), z = rp.z + (along ? 0 : side * 4.6);
    return GAME.vehicles.spawnCar('motorcycle', x, z, along ? 0 : Math.PI / 2, { ai: { mode: 'parked' } });
  }

  // ---------- the steps ----------
  function go(s) { step = s; stepT = 0; }
  function toRide() {
    go('ride');
    car = usable(teoCar) ? teoCar : null;
  }
  function usable(c) { return !!c && landCar(c) && GAME.world.cars.indexOf(c) >= 0 && c.occupied !== 'ai'; }
  // what the arrow is over: Teo's car, a bike, or whatever she found
  function rideText() {
    var c = car;
    if (c && c === teoCar) return 'Get in Teo\'s car under the arrow — ' + getIn();
    if (c && !c.spec.bike) return 'Get in the car under the arrow — ' + getIn();
    return 'Get on the bike under the arrow — ' + getIn();
  }
  function title() { return story() ? 'BEACH RUN' : 'FIRST DAY'; }
  function toRing() {
    go('ring');
    hideArrow();
    var d = courierDef();
    ringAt = d ? { x: d.start.x, z: d.start.z } : null;
    startFrom(ringAt);
    if (ringAt) route(ringAt.x, ringAt.z);
  }
  // Paid: she comes to you and says so, face to face (scenes.js — the
  // pager in the corner undersold your first job), then marks the barber.
  var FIRST_PAY = { id: 'guide-paid', shots: [{ set: 'here', cast: ['lola', 'you'], lines: [
    ['lola', 'That\'s your first pay, and the Señora heard you counted it out to the dollar. You did good. I knew you would.', 'happy'],
    ['you', 'Easiest money I ever made.', 'smug'],
    ['lola', 'Don\'t get used to easy. And no offence — the Señora says you look like you just got off a plane. Nobody takes you seriously looking like that.', 'smug'],
    ['lola', 'Go get yourself a new look. Whatever you like, your money. CORTES CUTS does a good cut, up in Las Colinas by the hospital.', 'happy'],
    ['lola', 'I\'ve marked it on your map. Walk in off the mat at the door.', 'warm']
  ] }] };
  function toBarber() {
    go('barber');
    var b = barberLoc();
    barberAt = b ? { x: b.at.x, z: b.at.z } : null;
    startFrom(barberAt);
    if (barberAt) route(barberAt.x, barberAt.z);
    // she is about to say how a shop works herself: her general first-shop
    // tip would say it again on the way in
    var pr = prefs(); pr.lolaSeen = pr.lolaSeen || {}; pr.lolaSeen.shop = true;
    if (GAME.scenes && GAME.scenes.play(FIRST_PAY)) return;
    say('That\'s your first pay. Now — no offence — the Señora says you look like you just got off a plane. Get yourself a new look: CORTES CUTS does a good cut, up in Las Colinas by the hospital. I\'ve marked it. Walk in off the mat at the door.', 9);
  }
  function threadsLoc() {
    return GAME.shops ? GAME.shops.locations().filter(function (l) { return l.kind === 'dress'; })[0] : null;
  }
  // Out of the barber's: she is there on the pavement. The clothes are the
  // same deal at THREADS — does she mark it, or are you on your own now?
  function outro(bought) {
    go('outro');
    clearHud();
    var first = bought === true ? 'Now you look like you belong on the strip.' : bought === false ? 'Your money, your call.' : 'Not today? Your call.';
    var lines = [
      ['lola', first, 'happy'],
      ['lola', 'Same goes for the clothes. THREADS, on Centro Alto, will dress you head to toe — and what you buy hangs in your wardrobe at home.', 'warm'],
      ['lola', 'Want me to mark it for you, or are you finding your own way from here?', 'warm']
    ];
    var ask = function () { askThreads(); };
    if (GAME.scenes && GAME.scenes.play({ id: 'guide-threads', shots: [{ set: 'here', cast: ['lola', 'you'], lines: lines }] }, ask)) return;
    say(first + ' ' + lines[1][1], 7);
    ask();
  }
  function askThreads() {
    var th = threadsLoc();
    var ok = th && GAME.lola && GAME.lola.offer && GAME.lola.offer({
      say: 'THREADS, for the clothes — shall I mark it, or do you want to find your own way from here?',
      top: true,
      escSays: 'to find your own way',
      list: [
        { label: '🧭 MARK THREADS FOR ME', fn: function () {
          GAME.lola.close();
          route(th.at.x, th.at.z);
          wrap('Marked. Walk in off the mat, same as the barber\'s.');
        } },
        { label: '🗺 I\'LL EXPLORE ON MY OWN', fn: function () { GAME.lola.close(); wrap(null); } }
      ],
      // closing her without an answer is exploring on your own
      onClose: function () { if (step === 'outro') wrap(null); }
    });
    if (!ok) wrap(null);
  }
  // the island, while it is still shut: mentioned, and no more than that
  function islandTease(lead) {
    if (GAME.isla && GAME.isla.isOpen()) return '';
    return lead + 'Isla Verde. The bridges are shut for now — stick with the Señora and that changes.';
  }
  function islandLine() {
    if (GAME.isla && GAME.isla.isOpen()) return 'The bridges to Isla Verde are open — there\'s work over there too.';
    if (story()) return 'The bridges to Isla Verde are shut — City Hall\'s doing, and the Señora\'s working on it. Follow the gold rings and you\'ll get there.';
    return 'Win any four of them and the bridges to Isla Verde open — or clear every stunt jump in town, and they open for that too.';
  }
  // the end of it: the wider picture, and that she is a call away
  function wrap(first) {
    if (first) say(first, 6);
    say(story() ? 'From here, it\'s your town. The gold ring on your map is the Señora\'s business — the next thing she wants. Other rings are side work, and more of it opens as you go. ' + islandLine() + ' Need me? ' + callMe() + '.'
      : 'From here, it\'s your town. The other rings on my map are races, rampages and takedowns. ' + islandLine() + ' Need me? ' + callMe() + '.', 10);
    finishUp('done');
    if (GAME.track) GAME.track('guide-done');
  }
  // walked off part way: let them go, with the way back
  function leave(line) {
    say(line + ' I\'m on ' + callMe() + ' when you want me — SHOW ME THE ROPES picks this up again.', 8);
    finishUp('left');
    if (GAME.track) GAME.track('guide-left');
  }
  function finishUp(state) {
    if (reachT >= 0) GAME.hud.missionTimer(null);
    reachT = -1;
    if (ringAt) unroute(ringAt.x, ringAt.z);
    if (barberAt) unroute(barberAt.x, barberAt.z);
    clearHud();
    dropArrow();
    step = null; car = null; teoCar = null; shopLook = null;
    prefs().guide = state;
    save();
  }

  // ---------- the way to the ring, on a clock (the story) ----------
  // In the story there is no wandering off on the way to the first job.
  // From her page until you pull into BEACH RUN's ring a clock runs (sized
  // from the road there, on foot to the car first). Run it out, ask out of
  // it (X twice, or ABANDON on the pause screen), go down or get picked up
  // on the way, or walk out on the run itself, and it starts again out
  // front of the Neon Tide: on your feet by Teo's car, her page, a fresh
  // clock.
  var REACH_PACE = 9, REACH_SLACK = 40, REACH_MIN = 60;
  var reachT = -1, reachWarned = false, reachHeat = false, backT = -1, backFaded = false, kerb = null, xAsk = 0;
  // (down during the run itself: that is the run failed, and its retry —
  // not the way to the ring)
  var downOnRun = false;
  function reaching() { return held() && (step === 'ride' || step === 'ring'); }
  function startReach() {
    var d = courierDef(), f = where(), len = 0;
    if (!d) return;
    var nodes = GAME.nav ? GAME.nav.roadPath(f.x, f.z, d.start.x, d.start.z) : [];
    var last = f;
    for (var i = 0; i < nodes.length; i++) { len += Math.sqrt(U.dist2(nodes[i].x, nodes[i].z, last.x, last.z)); last = nodes[i]; }
    len += Math.sqrt(U.dist2(d.start.x, d.start.z, last.x, last.z));
    reachT = Math.max(REACH_MIN, Math.round(len / REACH_PACE + REACH_SLACK));
    reachWarned = false;
  }
  // out front of the club: where you stood and where his car stood when
  // the scene let you go (or, on a save loaded since, the club's door and
  // the road in front of it)
  function kerbSpot() {
    if (kerb) return kerb;
    var dr = GAME.prologue && GAME.prologue.door ? GAME.prologue.door() : { x: 198, z: 430 };
    var rp = GAME.city.nearestRoadPoint(dr.x, dr.z);
    return { me: { x: dr.x, z: dr.z }, car: { x: rp.x, z: rp.z, h: rp.axis === 'z' ? 0 : Math.PI / 2 } };
  }
  function back(why) {
    if (backT >= 0) return;
    backT = 1.4; backFaded = false; reachT = -1; reachHeat = false; xAsk = 0;
    GAME.hud.missionTimer(null);
    hideArrow();
    GAME.hud.message('BEACH RUN — ' + why + ' Back to the Neon Tide.', 3.5);
    if (GAME.player.state === 'alive') GAME.audio.sting('wasted');
    if (GAME.track) GAME.track('guide-back');
  }
  function stepBack(dt) {
    var P = GAME.player;
    // (a hospital or a cell first: back on your feet, then back to the club)
    if (P.state !== 'alive' || GAME.shareOpen) return;
    backT -= dt;
    if (backT <= 0.6 && !backFaded) { backFaded = true; GAME.hud.fadeSet(1); }
    if (backT > 0) return;
    backT = -1;
    putBack();
    GAME.hud.fadeSet(0);
  }
  function putBack() {
    var P = GAME.player, k = kerbSpot(), C = GAME.city;
    if (P.inCar) GAME.exitCar();
    if (GAME.interiors && GAME.interiors.reset) GAME.interiors.reset();
    GAME.police.clearWanted();
    // his car at the kerb again, mended — or another like it, if it is gone
    var c = usable(teoCar) && !teoCar.dead ? teoCar : null;
    if (!c) c = GAME.vehicles.spawnCar('sports', k.car.x, k.car.z, k.car.h, { ai: { mode: 'parked' }, color: 0xff6fb8 });
    c.pos.set(k.car.x, C.groundY(k.car.x, k.car.z), k.car.z);
    // (the heading as well as the mesh: the mesh is set from the heading
    // every frame, and Teo's car came back pointing the way it was last driven)
    c.heading = k.car.h; c.mesh.rotation.y = k.car.h;
    c.speed = 0; c.lat = 0; c.vx = 0; c.vz = 0; c.controls = { throttle: 0, steer: 0, handbrake: false };
    c.hp = c.spec.hp; c.stage = 0; c.fireFuse = 0;
    if (GAME.vehicles.mend) GAME.vehicles.mend(c);
    teoCar = c;
    P.pos.set(k.me.x, C.groundY(k.me.x, k.me.z), k.me.z);
    P.velY = 0; P.airborne = false;
    GAME.cam.x = GAME.cam.y = GAME.cam.z = null;
    if (ringAt) unroute(ringAt.x, ringAt.z);
    clearHud();
    step = null;
    begin(true);
    say('Back out front of the Neon Tide. Teo\'s car is at the kerb — BEACH RUN, the ring\'s on your map. And this time don\'t keep her waiting.', 8);
  }

  // ---------- her question ----------
  // Before the offer, she says who she is and where you are — the year, the
  // town, its neighbourhoods, Rico and his colours, the law (lola.js
  // introScene) — face to face. Without a scene to be had, the card says
  // the short of it itself.
  // (in the story nobody asks: the Señora said you start small, so Lola
  // pages and you are on your way to the first job — BEACH RUN is not a
  // choice, and until it is done she keeps you on it. The barber and
  // THREADS after it are hers to suggest and yours to skip.)
  // (Out front of the Neon Tide you are on your feet, and a few seconds
  // later the pager goes: hello first — you have never met her — and then
  // the job. It came the moment the scene ended, one line over a ring on the
  // map, and that was easy to miss.)
  function firstJob(o) {
    var pr = prefs();
    if (pr.guide || !fresh() || callT >= 0) return false;
    if (GAME.story.hush) GAME.story.hush('courier2');   // (this is the story's call for it)
    teoCar = o && o.car || null;
    var P = GAME.player;
    kerb = teoCar ? { me: { x: P.pos.x, z: P.pos.z }, car: { x: teoCar.pos.x, z: teoCar.pos.z, h: teoCar.mesh.rotation.y } } : null;
    callT = o && o.delay > 0 ? o.delay : 0;
    if (callT <= 0) call();
    return true;
  }
  function call() {
    callT = -1;
    var pr = prefs();
    pr.guide = 'offered';
    if (GAME.lola && GAME.lola.meet) GAME.lola.meet();   // (and from here on, there is a Lola)
    save();
    if (GAME.track) GAME.track('guide-offered');
    var me = GAME.cast ? GAME.cast.first('you') : 'Danny';
    say('Hi, ' + me + ' — welcome to the family. I\'m Lola. I run the Señora\'s phones from a switchboard on the harbour road: anything she wants from you comes through me, on this pager.', 9);
    say('And she wants you working today. Six bars on the beach need their supplies before the lunch crowd — BEACH RUN. ' +
      (usable(teoCar) ? 'Take Teo\'s car. ' : '') + 'The ring\'s on your map. Don\'t keep her waiting.', 9);
    begin(true);
  }
  // before the first job is passed, in the story, there is no walking off it
  function held() { return story() && GAME.story && !GAME.story.passed(COURIER); }
  var nagT = 0;
  function nag(line) {
    if (GAME.time < nagT) return;
    nagT = GAME.time + 25;
    say(line, 7);
  }
  function offer(o) {
    var pr = prefs();
    if (story()) return firstJob(o);
    if (pr.guide || !fresh() || !GAME.lola || !GAME.lola.offer) return false;
    function card(after) {
      return GAME.lola.offer({
        say: after ? 'So — I can show you how things go round here, or you can find your own feet. Your call.'
          : story() ? 'Lola, on your new pager. I run the Señora\'s phones. She says you\'re new — I can show you how things go round here, or you can find your own feet. Your call.'
            : 'Welcome to Costa Rosa. I\'m Lola — I run the Señora\'s phones. You look new. I can put you to work and show you how things go round here, or you can find your own feet. Your call.',
        top: true,
        escSays: 'to find your own way',
        list: [
          { label: '🧭 SHOW ME AROUND', fn: function () { GAME.lola.close(); begin(); } },
          { label: '🗺 I\'LL FIND MY OWN WAY', fn: function () { GAME.lola.close(); skip(); } }
        ],
        // closing her without an answer is finding your own way
        onClose: function () { skip(); }
      });
    }
    // (the story has told it already, on the way in from the airport)
    var scene = !story() && !!(GAME.lola.introScene && GAME.lola.introScene(function () { if (!card(true)) skip(); }));
    if (!scene && !card(false)) return false;
    pr.guide = 'offered';
    save();
    if (GAME.track) GAME.track('guide-offered');
    return true;
  }
  function skip() {
    // (and if she was part way through, that is over too)
    if (step) finishUp('skipped');
    else { prefs().guide = 'skipped'; save(); }
    say('Suit yourself. ' + (story() ? 'The gold ring on your map is what the Señora wants next' : 'The rings on your map are the Señora\'s jobs') + ' — ' + mapKey() + ' opens it. ' +
      islandTease('That island across the water, by the way? ') + (GAME.isla && GAME.isla.isOpen() ? '' : ' ') + 'Need me? ' + callMe() + '.', 10);
    if (GAME.track) GAME.track('guide-skipped');
  }
  function begin(quiet) {
    if (step) return;
    saidHeat = saidGo = saidWrongRide = false;
    prefs().guide = 'on';
    save();
    var P = GAME.player;
    if (P.inCar && landCar(P.car)) {
      toRing();
      if (!quiet) say('Good, you\'ve got wheels. I have a delivery for you — the ring\'s on your map. Follow the line, pull in and stop.', 7);
    } else {
      toRide();
      // (Teo's car: her page has said so already)
      if (!car) say((quiet ? 'First, wheels. ' : 'Good. First, wheels. ') + 'See the arrow? That bike\'s yours for the day — ' + getIn() + ' to get on.', 7);
    }
    var tease = !quiet && islandTease('And that island across the water? ');
    if (tease) say(tease, 7);
    if (GAME.track) GAME.track('guide-begun');
  }

  // ---------- the run, made kinder ----------
  // The ring starts BEACH RUN; while she is showing you around, the run it
  // starts is three drops on shorter legs and half again the clock. Same
  // job (its id, its pay, her lines, your record), easier first go.
  function jobFor(d) {
    if ((step !== 'ring' && step !== 'job') || d.id !== COURIER) return d;
    go('job');
    reachT = -1;
    hideArrow();
    var c = {};
    for (var k in d) c[k] = d[k];
    c.orig = d; c.drops = 3; c.legMin = 170; c.legMax = 340; c.time = 150;
    return c;
  }
  function finished(d, win, quit) {
    if (step !== 'job' || (d.orig || d).id !== COURIER) return;
    if (win) { go('paid'); waitT = 1.5; return; }
    if (quit) {
      if (held()) { step = 'ring'; back('walked out on.'); return; }
      leave('Fine — the ring\'s there when you want it.');
      return;
    }
    // a failed first run: go again, no lecture (and in the story, on a
    // fresh clock from wherever you are back on your feet)
    toRing();
    reachT = -1;
    if (GAME.player.state !== 'alive') downOnRun = true;
    say('Happens to everybody. ' + retryKey() + ' runs it again right away — or drive back to the ring.', 7);
  }

  // ---------- every tick ----------
  function update(dt) {
    // (a save kept in the seconds between the Señora and Lola's hello: she
    // has still to say it, and nothing of hers works until she has — lola.js)
    if (callT < 0 && !step && story() && !prefs().guide && GAME.started && !GAME.sceneOpen &&
        GAME.story.next() === COURIER && fresh()) firstJob({ delay: 4 });
    // the first job's page, waiting its few seconds (not over anything else)
    if (callT >= 0) {
      if (GAME.player.state === 'alive' && !GAME.sceneOpen && !(GAME.missions && GAME.missions.active)) {
        callT -= dt;
        if (callT <= 0) call();
      }
      return;
    }
    if (backT >= 0) { stepBack(dt); return; }
    if (!step) return;
    var P = GAME.player, M = GAME.missions, a = M && M.active;
    stepT += dt;
    if (P.state !== 'alive') {
      hideArrow();
      if (reaching() && !a && !downOnRun) back(P.state === 'busted' ? 'busted on the way.' : 'wasted on the way.');
      return;
    }
    downOnRun = false;
    var f = where();
    // the clock to the ring (the story's first job)
    if (reaching() && !a && !GAME.sceneOpen) {
      if (reachT < 0) startReach();
      // (stars on you, and the clock waits: the ring won't start a job with
      // the heat on, and the clock ran out while she said to lose them.
      // Clean again, a fresh clock from wherever you are)
      if (GAME.police.wanted > 0) reachHeat = true;
      else {
        if (reachHeat) { reachHeat = false; startReach(); }
        reachT -= dt;
      }
      GAME.hud.missionTimer(Math.max(0, reachT), true);
      if (reachT < 15 && !reachWarned) { reachWarned = true; say('Clock\'s running. The bars open for lunch whether you\'re there or not.', 5); }
      if (reachT <= 0) { back('too slow getting there.'); return; }
      if (GAME.keyPressed('KeyX')) {
        if (GAME.time < xAsk) { back('starting over.'); return; }
        xAsk = GAME.time + 3;
        GAME.hud.message(K('KeyX') + ' again to start BEACH RUN over from the Neon Tide', 3);
      }
    }

    if (step === 'ride') {
      if (P.inCar && landCar(P.car)) {
        toRing();
        say('Now we\'re moving. I have a delivery for you — the ring\'s on your map, a few blocks in off the strip by the Neon Tide. Follow the line, pull in and stop.', 7);
        return;
      }
      if (P.inCar && !saidWrongRide) { saidWrongRide = true; say('Something with wheels — this job\'s on the road.', 5); }
      // (Teo's car while it is there to be had; otherwise a bike)
      if (usable(teoCar) && U.dist2(teoCar.pos.x, teoCar.pos.z, f.x, f.z) < 140 * 140) car = teoCar;
      else if (!car || car === teoCar || car.dead || GAME.world.cars.indexOf(car) < 0 || car.occupied === 'ai' ||
        U.dist2(car.pos.x, car.pos.z, f.x, f.z) > 140 * 140) car = pickCar();
      if (car && !P.interior) showArrow(car); else hideArrow();
      objective(title(), rideText());
      if (a && !held()) leave('Already on something? Good.');
      return;
    }

    if (step === 'ring') {
      if (a) {
        // straight back in through a retry: the same gentler run
        if ((a.def.orig || a.def).id === COURIER) { go('job'); reachT = -1; return; }
        leave('Already found yourself something? Good.');
        return;
      }
      if (!P.inCar) {
        // out of the car: back to it (or another), without a fuss
        if (stepT > 1.5) { toRide(); }
        return;
      }
      objective(title(), 'Drive into the delivery ring on your map and stop');
      if (GAME.police.wanted > 0 && !saidHeat) { saidHeat = true; say('Lose the stars first — nobody starts a job with the heat on you.', 6); }
      if (ringAt && GAME.nav && !GAME.nav.dest && U.dist2(f.x, f.z, ringAt.x, ringAt.z) > 30 * 30) route(ringAt.x, ringAt.z);
      if (walkedOff(ringAt, 550)) {
        if (held()) { nag('Wrong way, ' + (GAME.cast ? GAME.cast.first('you') : 'Danny') + '. The bars need their supplies — BEACH RUN, the ring on your map. The Señora\'s waiting on those takings.'); route(ringAt.x, ringAt.z); }
        else leave('Changed your mind? No problem — the job\'s on your map whenever you want it.');
      }
      return;
    }

    if (step === 'job') {
      if (a && a.state === 'run' && !saidGo) {
        saidGo = true;
        say('Follow the line on your radar to each drop and stop in the ring. The clock\'s at the top — you\'ve got time.', 7);
      }
      return;
    }

    if (step === 'paid') {
      // after the result card, and a breath
      if (GAME.shareOpen) return;
      waitT -= dt;
      if (waitT <= 0) toBarber();
      return;
    }

    if (step === 'barber') {
      if (P.interior && P.interior.shop === 'barber') {
        go('counter');
        // the look you walked in with. The chair is a menu and the world (this
        // tick with it) holds still while it is open, so nothing here ever
        // saw you sit down: a cut came out as "Not today?"
        shopLook = JSON.stringify(prefs().outfit || {});
        say('Take a seat. A cut, a colour — your money, your look.', 5);
        return;
      }
      objective('A NEW LOOK', 'Walk in at CORTES CUTS — it\'s on your map');
      if (barberAt && GAME.nav && !GAME.nav.dest && U.dist2(f.x, f.z, barberAt.x, barberAt.z) > 30 * 30) route(barberAt.x, barberAt.z);
      if (a || stepT > 300 || walkedOff(barberAt, 700)) wrap(null);
      return;
    }

    if (step === 'counter') {
      var changed = shopLook !== null && shopLook !== JSON.stringify(prefs().outfit || {});
      // out of the chair: she waits for you on the pavement
      if (P.interior || (GAME.interiors && GAME.interiors.busy)) {
        if (!changed) objective('A NEW LOOK', 'Step up to the counter at the back');
        else clearHud();
        return;
      }
      // (a new look, paid for or on the house in a shop that is yours)
      outro(changed ? true : null);
      return;
    }
  }

  return {
    offer: offer,
    begin: begin,
    skip: skip,
    jobFor: jobFor,
    finished: finished,
    update: update,
    // her menu offers it until it has been seen through once
    canStart: function () {
      return !step && callT < 0 && prefs().guide !== 'done' && !!GAME.started && !(GAME.missions && GAME.missions.active);
    },
    // what she would tell you to do right now (her WHAT NEXT answer)
    now: function () {
      return {
        ride: rideText() + '.',
        ring: 'Drive into the delivery ring on your map and stop in it.',
        job: 'Get the deliveries done — follow the line on your radar.',
        paid: 'Nice work. Hang on a second.',
        barber: 'Get yourself to CORTES CUTS — it\'s on your map — and walk in off the mat.',
        counter: 'Step up to the counter at the back and pick a look.',
        outro: 'THREADS does the clothes — want it marked on your map?'
      }[step] || '';
    },
    get step() { return step; },
    // the way to the first ring, while its clock runs: the pause screen's
    // ABANDON takes you back to the club (hud.js, missions.abandon)
    get activeJob() { return reaching() && backT < 0 && !(GAME.missions && GAME.missions.active) ? { def: { name: 'BEACH RUN' } } : null; },
    abandon: function () { if (!reaching() || backT >= 0) return false; back('starting over.'); return true; },
    // (headless) the clock to the ring, and a restart under way
    get reachTime() { return reachT; },
    get goingBack() { return backT >= 0; },
    // (headless) the first job's page still to come, in so many seconds
    get calling() { return callT >= 0 ? callT : -1; },
    // headless
    get car() { return car; }
  };
})();
