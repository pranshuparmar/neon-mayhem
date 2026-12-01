// THE LAST SEAT: how a new story starts. Not on the strip with a stranger
// handing you work for no reason, but on the evening island hopper in, in
// the seat beside Teo Marín — gold chain, pink shirt, a friend to everybody
// — who asks what you do, hears that you are running, and says he will put
// in a word with his boss. You land, he carries your bag out to his car and
// tosses you the keys: he wants to see you drive before he vouches for you,
// and the club is a few blocks from the airport, so he has you take the long
// way — through Rico's harbour, up through downtown, onto the north end of
// the Señora's strip and down it — telling you whose streets are whose as
// you go, and watching how you drive. At the Neon Tide he walks you in, and
// what he tells her about your driving is what he saw. Celeste Navarro looks
// you over, remembers her own plane in '79, and hands you a pager: when it
// goes off, it's Lola.
//
// Kill him before he is in the car and it is over, and it starts again at
// the airport (he is somebody the story needs); wreck the car with him in it
// and he gets out and takes a cab. Every leg of the way has a clock on it —
// fair for somebody following the line on the map, no time to wander off
// with him — and so does the way to the club when he has taken a cab: run
// one out and that is no way to start either.
//
// It is the story's first step (story.js 'arrival'), and nothing else is on
// offer while it runs. Walking away (X twice) leaves the club's gold ring on
// the map: walk up to its door whenever you like and the meeting goes on.
GAME.prologue = (function () {
  var phase = null;        // 'getin', 'go', 'wait' (walked away), 'meet', 'again' (failed), or null
  var car = null, teo = null, plane = null, ring = null, route = null, routeT = 0;
  var aboard = false, waited = 0, introT = 0, said = {}, nagT = 0, abandonAsk = 0;
  var leg = 0, drive = null, againT = 0, legT = -1, legWarned = false;
  // the clock for a leg: the road there at a fair lick, and some to spare
  var LEG_PACE = 13, LEG_SLACK = 20, LEG_MIN = 35;

  function P() { return GAME.player; }
  function S() { return GAME.story; }
  function pending() { return !!(S() && S().enabled && S().next() === 'arrival'); }
  function say(text, dur) { if (GAME.hud && GAME.hud.pager) GAME.hud.pager('TEO', text, dur || 6, true); }
  function obj(t) { GAME.hud.missionStart('THE LAST SEAT', t); }
  function look(id) {
    var f = GAME.cast && GAME.cast.fig(id);
    return f ? { shirt: f.shirt, pants: f.pants, skin: f.skin, hair: f.hair, hairCol: f.hairCol } : null;
  }
  function getInKey() { return GAME.isTouch ? 'ENTER' : GAME.controls ? GAME.controls.label('KeyF') : 'F'; }

  // ---------- the places ----------
  // Teo's car waits on the apron east of the terminal, nose to the gate
  function apron() {
    var A = GAME.city.airport;
    return { x: A.gate.x + 16, z: A.cz + 21, h: Math.PI };
  }
  // the Neon Tide's front door, where he walks you in
  function door() {
    var L = GAME.landmarks, d = L && L.at ? L.at('tide', 2.5, 12) : null;
    return d || { x: 198, z: 430 };
  }
  // The long way round. The club is three hundred metres from the airport
  // gate, which is no drive at all; he wants to see what you can do, and he
  // wants you to see the town: Rico's harbour, the money downtown, and the
  // Señora's strip from its north end, the bridges out over the water.
  var STOPS = [
    { x: -300, z: 150, name: 'the harbour',
      line: 'Puerto Viejo — the harbour. Rico Salazar\'s. See the plum shirts on the corner? Don\'t stop here. Up into downtown next.' },
    { x: -40, z: -50, name: 'downtown',
      line: 'Centro Alto. The towers, the film lot, the money. None of it ours. Yet. Now the strip — the north end of it.' },
    { x: 300, z: -250, name: 'the north end of the strip',
      line: 'The Ocean Strip. That\'s ours — the Señora\'s, and her people wear pink. Out over the water, Isla Verde: the bridges are shut, Rico\'s friends at City Hall. Now down the strip to the Neon Tide.' }
  ];
  function stop(i) {
    var s = STOPS[i];
    if (!s.rp) { var r = GAME.city.nearestRoadPoint(s.x, s.z); s.rp = { x: r.x, z: r.z }; }
    return s.rp;
  }
  var STOP_R = 16;
  // where the way leads now: the next stop with him in the car, else the club
  function next() { return aboard && leg < STOPS.length ? stop(leg) : door(); }

  // ---------- the flight in (scenes.js, with a shot of its own) ----------
  // The island hopper — the airport's own white Skywhistle — circling out
  // over the sea and the city while the two of you talk, then on finals
  // from the west and down on the runway as the lights come on.
  function makePlane() {
    var A = GAME.city.airport;
    plane = GAME.vehicles.spawnCar('airplane', A.minX - 600, A.cz, Math.PI / 2, { mission: true, color: 0xf0f0f4 });
    if (plane) { plane.mesh.rotation.order = 'YXZ'; plane.occupied = null; plane.ai = null; }
  }
  function dropPlane() {
    if (plane && !plane.gone) GAME.vehicles.removeCar(plane);
    plane = null;
  }
  function putPlane(x, y, z, h, pitch, roll) {
    if (!plane) return;
    plane.pos.set(x, y, z); plane.heading = h;
    plane.mesh.position.set(x, y, z);
    plane.mesh.rotation.set(pitch || 0, h, roll || 0);
  }
  // around the island, out over the sea and back over the lights
  var CRUISE = { r: 560, y: 150, w: 0.075, a0: Math.PI / 2 };
  function cruiseAt(t) {
    var A = GAME.city.airport, a = CRUISE.a0 + CRUISE.w * t;
    return { x: A.cx + Math.cos(a) * CRUISE.r, z: A.cz + Math.sin(a) * CRUISE.r, h: Math.atan2(-Math.sin(a), Math.cos(a)) };
  }
  // Finals from the west, down a glide slope that crosses the airport fence
  // with height to spare (it came in on a curve that had it under the fence
  // and through it), a flare, wheels down well along the runway, and the
  // roll-out toward the terminal.
  var LAND = { app: 10, roll: 5, slope: 0.1, run: 700, past: 110, rollout: 130, flare: 40 };
  function landingAt(t) {
    var A = GAME.city.airport, x1 = A.minX + LAND.past, x0 = x1 - LAND.run, x2 = x1 + LAND.rollout;
    if (t < LAND.app) {
      var x = x0 + (x1 - x0) * (t / LAND.app), d = x1 - x;
      var y = 1.2 + LAND.slope * d * Math.min(1, d / LAND.flare);
      return { x: x, y: y, z: A.cz, pitch: -0.05 };
    }
    var r = Math.min(1, (t - LAND.app) / LAND.roll), e = 1 - (1 - r) * (1 - r);
    return { x: x1 + (x2 - x1) * e, y: 1.2, z: A.cz, pitch: 0 };
  }
  // the player's name, as he gives it and as they say it (cast.js)
  function me(full) { var C = GAME.cast; return C ? (full ? C.full('you') : C.first('you')) : (full ? 'Danny Byrne' : 'Danny'); }
  function flight() {
    var A = GAME.city.airport, ap = apron();
    return { id: 'last-seat', shots: [
      { set: null,
        act: function (dt, t) { var c = cruiseAt(t); putPlane(c.x, CRUISE.y, c.z, c.h, 0.02, -0.22); },
        view: function (t) {
          var c = cruiseAt(t), fx = Math.sin(c.h), fz = Math.cos(c.h), sx = Math.cos(c.h), sz = -Math.sin(c.h);
          return { pos: { x: c.x - fx * 17 + sx * 7, y: CRUISE.y + 4.5, z: c.z - fz * 17 + sz * 7 },
            look: { x: c.x + fx * 24, y: CRUISE.y - 9, z: c.z + fz * 24 }, fov: 50 };
        },
        lines: [
          ['teo', 'First time in Costa Rosa?'],
          ['you', 'That obvious?'],
          ['teo', 'You\'ve been looking at that ocean like it owes you money. I\'m Teo — Teo Marín. Born and raised down there.'],
          ['you', me(true) + '.'],
          ['teo', 'Good to know you, ' + me() + '. I\'m flying back from my mother\'s birthday. What brings you down here?'],
          ['you', 'Needed somewhere nobody knows me.'],
          ['teo', 'Well — somebody does now. Running from something?'],
          ['you', 'From everything. Put everything I had left on this ticket. Forty dollars says I\'m staying.'],
          ['teo', 'Then you picked the right town. Everybody in Costa Rosa is running from something. What do you do?'],
          ['you', 'Whatever pays. I can drive.'],
          ['teo', 'Everybody can drive.'],
          ['you', 'Not like me.'],
          ['teo', 'My boss is always looking for people who don\'t ask questions. I\'ll put in a word.']] },
      { set: null, minT: LAND.app + LAND.roll - 1,
        act: function (dt, t) { var l = landingAt(t); putPlane(l.x, l.y, l.z, Math.PI / 2, l.pitch, 0); },
        // (on the near side of the runway, between it and the fence, a little
        // short of where the wheels go down: the terminal and the tower stand
        // behind the plane as it rolls, not between it and the camera)
        view: function (t) {
          var l = landingAt(t);
          return { pos: { x: A.minX + LAND.past - 40, y: 4.5, z: A.cz - 22 }, look: { x: l.x, y: l.y + 1, z: l.z }, fov: 42 };
        },
        lines: [['teo', 'Welcome to Costa Rosa, rookie.']] },
      // (beside his car, on the driver's side, the car between them and the
      // terminal; the Teo stood by its other door keeps out of the shot)
      { set: function () { return { x: ap.x - 4.6, z: ap.z + 0.5, nx: -0.94, nz: 0.34 }; }, cast: ['teo', 'you'],
        act: function () { dropPlane(); if (teo && !teo.gone) teo.mesh.visible = false; },
        lines: [
          ['teo', 'Your bag. Old habits — I worked that baggage belt six years.'],
          ['you', 'Thanks.'],
          ['teo', 'That\'s my car. You drive. If I\'m putting my name next to yours, I want to see it.'],
          ['you', 'Where to?'],
          ['teo', 'The long way. I\'ll tell you where.']] }
    ] };
  }

  // ---------- starting ----------
  function begin(again) {
    var p = P(), C = GAME.city, ap = apron();
    if (p.inCar) GAME.exitCar();   // (out of his car before it goes)
    legT = -1; GAME.hud.missionTimer(null);
    if (car && !car.gone) GAME.vehicles.removeCar(car);
    if (teo && !teo.gone) GAME.peds.removePed(teo);
    car = null; teo = null;
    // clear the apron, and his car on it
    GAME.world.cars.slice().forEach(function (c) {
      if (c !== p.car && U.dist2(c.pos.x, c.pos.z, ap.x, ap.z) < 18 * 18) GAME.vehicles.removeCar(c);
    });
    if (p.inCar) GAME.exitCar();
    car = GAME.vehicles.spawnCar('sports', ap.x, ap.z, ap.h, { ai: { mode: 'parked' }, mission: true, color: 0xff6fb8 });
    var px = ap.x - 3, pz = ap.z + 1.5;
    p.pos.set(px, C.groundY(px, pz), pz);
    p.heading = Math.PI; p.velY = 0; p.airborne = false;
    GAME.cam.yaw = p.heading; GAME.cam.x = GAME.cam.y = GAME.cam.z = null;
    teo = GAME.peds.spawnPed(ap.x + 2.6, ap.z + 1.2, { look: look('teo') });
    if (teo) { teo.jobPed = true; teo.state = 'wait'; teo.speed = 0; teo.heading = -Math.PI / 2; teo.mesh.rotation.y = teo.heading; }
    aboard = false; waited = 0; said = {}; nagT = 0; leg = 0; drive = null;
    phase = 'getin';
    // (again, after it went wrong: straight to the car, no second flight)
    if (again) {
      GAME.police.clearWanted();
      obj('Get in Teo\'s car — ' + getInKey());
      say('Let\'s try that again, rookie. You drive, I vouch. That\'s the deal.', 6);
      return;
    }
    if (GAME.track) GAME.track('prologue-begun');
    makePlane();
    var go = function () { dropPlane(); if (teo && !teo.gone) teo.mesh.visible = true; obj('Get in Teo\'s car — ' + getInKey()); };
    if (GAME.scenes && GAME.scenes.play(flight(), go)) return;
    // (the scenes off: the talk on the pager, and straight to the car)
    dropPlane();
    flight().shots.forEach(function (sh) { sh.lines.forEach(function (l) { if (l[0] !== 'you') say(l[1], 4); }); });
    go();
  }

  // ---------- him, getting in and out ----------
  function walkTo(q, x, z, pace, dt) {
    var dx = x - q.pos.x, dz = z - q.pos.z, dd = Math.sqrt(dx * dx + dz * dz);
    if (dd < 0.5) return true;
    var step = Math.min(dd, pace * dt), nx = q.pos.x + dx / dd * step, nz = q.pos.z + dz / dd * step;
    if (dd > 1.2) { var r = GAME.resolveCircle(nx, nz, 0.4); nx = r.x; nz = r.z; }
    q.heading = Math.atan2(dx, dz);
    q.pos.x = nx; q.pos.z = nz; q.pos.y = GAME.city.groundY(nx, nz);
    q.mesh.rotation.y = q.heading;
    q.walkPhase = (q.walkPhase || 0) + pace * dt * 2.4;
    var j = q.mesh.userData.joints, sw = Math.sin(q.walkPhase) * 0.7;
    j.legL.rotation.x = sw; j.legR.rotation.x = -sw;
    return false;
  }
  function passengerDoor(c) {
    // (the right-hand side, looking where it points: forward × up)
    var h = c.heading, px = -Math.cos(h), pz = Math.sin(h), off = (c.spec.w || 1.8) / 2 + 0.45;
    return { x: c.pos.x + px * off, z: c.pos.z + pz * off };
  }
  function inHisCar() { var p = P(); return p.inCar && p.car === car && car && !car.dead; }

  // ---------- each tick ----------
  function update(dt) {
    if (!GAME.started) return;
    var p = P();
    if (!phase) {
      if (!pending() || GAME.sceneOpen || p.state !== 'alive') { introT = 0; return; }
      introT += dt;
      if (introT > 0.4) begin();
      return;
    }
    if (!pending()) { tidy(); return; }
    // gone wrong: a moment, a blackout, and back at the airport
    if (phase === 'again') {
      if (p.state !== 'alive') return;
      againT -= dt;
      if (againT <= 0.5 && !said.fade) { said.fade = true; GAME.hud.fadeSet(1); }
      if (againT <= 0) { begin(true); GAME.hud.fadeSet(0); }
      return;
    }
    // he is somebody the story needs: dead, and it is over
    if (teo && teo.dead && (phase === 'getin' || phase === 'go')) { fail('Teo\'s dead — nobody vouches for you now.'); return; }
    if (p.state !== 'alive') {
      // down on the way: he takes a cab, and waits at the club
      if (phase === 'getin' || phase === 'go') { aboard = false; lose(); phase = 'go'; said.cab = true; legT = -1; }
      return;
    }
    if (phase === 'meet') return;
    // X twice walks away from it, as from a favour or a part of the big score
    if ((phase === 'getin' || phase === 'go') && GAME.keyPressed('KeyX')) {
      if (GAME.time < abandonAsk) { abandon(); return; }
      abandonAsk = GAME.time + 3;
      GAME.hud.message((GAME.controls ? GAME.controls.label('KeyX') : 'X') + ' again to walk away from THE LAST SEAT', 3);
    }
    stepRing();
    var d = door(), f = GAME.focus(), dd = Math.sqrt(U.dist2(f.x, f.z, d.x, d.z));

    if (phase === 'getin') {
      if (inHisCar()) {
        if (teo && !teo.gone) {
          if (Math.abs(car.speed) > 3) {
            if (!said.wait) { said.wait = true; say('Hey — wait for me!', 3); }
          } else {
            var pd = passengerDoor(car);
            if (walkTo(teo, pd.x, pd.z, 3.4, dt)) { GAME.peds.removePed(teo); teo = null; }
          }
          return;
        }
        aboard = true; phase = 'go'; routeT = 0; leg = 0;
        drive = { t: 0, hp0: car.hp, stars: 0 };
        startLeg();
        obj('The long way — ' + STOPS[0].name + ' (1 of ' + STOPS.length + ')');
        say('Not straight there — the club\'s round the corner, and I want to see what you can do. The long way. Out the gate, the harbour first. Don\'t scratch it.', 8);
        return;
      }
      waited += dt;
      // took something else, or wandered off: he gets a cab
      var far = teo && !teo.gone ? Math.sqrt(U.dist2(f.x, f.z, teo.pos.x, teo.pos.z)) > 90 : true;
      if (waited > 75 || far || (p.inCar && p.car !== car)) {
        lose();
        if (GAME.track) GAME.track('prologue-cab');
        say('Fine — I\'ll get a cab. The Neon Tide, south end of the strip. Don\'t be long.', 7);
        phase = 'go'; routeT = 0; startLeg();
        obj('Get to the Neon Tide — Teo\'s meeting you there');
      }
      return;
    }

    if (phase === 'go' || phase === 'wait') {
      // his car wrecked with him in it: he is out of it, and done with you
      // driving him anywhere
      if (aboard && car && car.dead) {
        aboard = false;
        say('My car! Look at it! Forget it — I\'ll get a cab. The Neon Tide. Try not to wreck anything on the way.', 7);
        obj('Get to the Neon Tide — Teo\'s meeting you there');
        routeT = 0; startLeg();
      }
      if (aboard && !inHisCar()) aboard = car && !car.dead && U.dist2(f.x, f.z, car.pos.x, car.pos.z) < 30 * 30 && !p.inCar;
      if (aboard && inHisCar()) { watch(dt); talk(f, dd); }
      if (phase === 'go') {
        stepRoute(dt);
        if (legT < 0) startLeg();
        legT -= dt;
        GAME.hud.missionTimer(legT, true);
        if (legT < 12 && !legWarned) {
          legWarned = true;
          say(aboard ? 'Clock\'s ticking, rookie. I said I wanted to see you drive.' : 'Where are you? I\'m not standing outside this club all night.', 5);
        }
        if (legT <= 0) {
          fail(aboard ? 'too slow — Teo got out and called a cab. That\'s no way to start.' : 'Teo got tired of waiting outside the club.');
          return;
        }
      }
      // the long way, a stop at a time
      if (aboard && leg < STOPS.length) {
        var sp = stop(leg);
        if (U.dist2(f.x, f.z, sp.x, sp.z) < STOP_R * STOP_R) {
          say(STOPS[leg].line, 9);
          leg++; routeT = 0; startLeg();
          obj(leg < STOPS.length ? 'The long way — ' + STOPS[leg].name + ' (' + (leg + 1) + ' of ' + STOPS.length + ')' : 'Drive Teo to the Neon Tide');
          if (GAME.audio.pickup) GAME.audio.pickup();
        } else if (dd < 15 && !said.early) {
          said.early = true;
          say('Not yet — I said the long way. ' + STOPS[leg].name.charAt(0).toUpperCase() + STOPS[leg].name.slice(1) + ' first.', 5);
        }
        return;
      }
      // at the door, stopped, and clean
      var slow = !p.inCar || Math.abs(p.car.speed) < 4;
      if (dd < 15 && slow) {
        if (GAME.police.wanted > 0) {
          nagT -= dt;
          if (nagT <= 0) { nagT = 6; GAME.hud.message('Lose the cops first — Teo isn\'t walking you in to the Señora with the law on your tail.', 4); }
          return;
        }
        meet();
      }
    }
  }
  // what he says on the way that is not about a stop: a cruiser going by,
  // the club coming up
  function talk(f, dd) {
    if (!said.cops) {
      var cop = GAME.world.cars.filter(function (c) { return c.isPolice && !c.dead && U.dist2(c.pos.x, c.pos.z, f.x, f.z) < 70 * 70; })[0];
      if (cop) { said.cops = true; say('Cops. Stars on you and they come. Don\'t give them a reason tonight.', 6); return; }
    }
    if (leg >= STOPS.length && dd < 90 && !said.club) { said.club = true; say('The Neon Tide. Pull up out front.', 4); }
  }
  // and how you drive it: the clock, the dents, the law
  function watch(dt) {
    if (!drive) return;
    drive.t += dt;
    drive.stars = Math.max(drive.stars, GAME.police.wanted);
  }
  // what he tells her about it, from what he saw
  var PAR = 120;   // seconds for the long way, driven like you mean it
  function verdict() {
    if (!drive || !car) return 'Drives like the devil — I watched.';
    var dent = Math.max(0, 1 - car.hp / Math.max(1, drive.hp0));
    if (drive.stars > 0) return 'Drives like the devil — the cops thought so too.';
    if (dent > 0.35) return 'Drives like the devil. My car does not agree.';
    if (drive.t > PAR * 1.6) return 'Drives like my mother — but gets there, and not a scratch on the car.';
    return 'Drives like the devil — I watched.';
  }
  // a leg's clock, from where you are to where it goes
  function startLeg() {
    var f = GAME.focus(), to = next(), nodes = GAME.nav.roadPath(f.x, f.z, to.x, to.z), len = 0;
    for (var i = 1; i < nodes.length; i++) len += Math.sqrt(U.dist2(nodes[i].x, nodes[i].z, nodes[i - 1].x, nodes[i - 1].z));
    len += Math.sqrt(U.dist2(f.x, f.z, to.x, to.z)) * (nodes.length ? 0 : 1);
    legT = Math.max(LEG_MIN, Math.round(len / LEG_PACE + LEG_SLACK));
    legWarned = false;
  }
  // gone wrong: said, and back to the airport in a moment
  function fail(reason) {
    legT = -1; GAME.hud.missionTimer(null);
    phase = 'again'; againT = 3; said.fade = false; aboard = false;
    if (teo && !teo.gone && !teo.dead) { GAME.peds.removePed(teo); teo = null; }
    GAME.hud.missionEnd();
    GAME.audio.sting('wasted');
    GAME.hud.message('THE LAST SEAT FAILED — ' + reason.charAt(0).toUpperCase() + reason.slice(1), 4);
    if (GAME.track) GAME.track('prologue-failed');
  }
  // he gets out of it (and out of the street): there is a cab in his future
  function lose() {
    if (teo && !teo.gone) GAME.peds.removePed(teo);
    teo = null;
  }

  // ---------- the club, and the Señora ----------
  function meetScene() {
    var first = aboard
      ? [['teo', 'Celeste — this is ' + me(true) + ', the kid from the plane. Needs work. ' + verdict()]]
      : [['teo', 'There you are. Took a cab — what kept you?'], ['teo', 'Celeste — this is ' + me(true) + ', the kid from the plane. Needs work. Drives like the devil.']];
    // (the three of them, out front of the club: one shot, nobody trading places)
    return { id: 'the-senora', shots: [
      { set: 'tide', cast: ['celeste', 'teo', 'you'], lines: first.concat([
        ['celeste', 'Teo brings me strays from that airport.'],
        ['teo', 'Some of us turned out all right.'],
        ['celeste', 'Celeste Navarro. On the strip they call me the Señora. Where are you from, ' + me() + '?'],
        ['you', 'Nowhere, now.'],
        ['celeste', 'I got off a plane in this town in \'79 with one suitcase. A kid on the baggage ramp carried it out to the taxis and wouldn\'t take a tip.'],
        ['celeste', 'So I hired him instead.'],
        ['celeste', 'We start small. Here — a pager. When it goes off, it\'s Lola. She runs my phones.'],
        ['celeste', 'Don\'t make Teo look stupid.'],
        ['teo', 'Keep the car tonight. Don\'t scratch it.']]) }
    ] };
  }
  function meet() {
    phase = 'meet';
    legT = -1; GAME.hud.missionTimer(null);
    GAME.hud.missionEnd();
    var done = function () { finishUp(); };
    var sc = meetScene();
    if (GAME.scenes && GAME.scenes.play(sc, done)) return;
    sc.shots.forEach(function (sh) { sh.lines.forEach(function (l) { if (l[0] !== 'you' && GAME.hud.pager) GAME.hud.pager(GAME.cast.name(l[0]), l[1], 4); }); });
    done();
  }
  function finishUp() {
    // (he goes in to the bar with her, inside the scene: no Teo is left in the
    // street to be run over, and turn up alive in the next one)
    if (car && !car.gone) car.mission = false;   // his car is yours tonight
    car = null;
    GAME.prefs = GAME.prefs || {};
    GAME.prefs.storyIntro = true;
    tidy();
    if (S()) S().advance('arrival');
    GAME.audio.sting('win');
    GAME.save();
    if (GAME.track) GAME.track('prologue-done');
    // Lola, on the new pager, and straight to the first job (guide.js)
    if (GAME.guide && GAME.guide.offer && GAME.guide.offer()) return;
  }

  // ---------- the ring, and the way there ----------
  function stepRing() {
    var d = next();
    if (!ring) {
      ring = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 6, 20, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xffc21a, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }));
      GAME.scene.add(ring);
    }
    ring.visible = phase === 'go' || phase === 'wait';
    ring.position.set(d.x, GAME.city.groundY(d.x, d.z) + 3, d.z);
    ring.material.opacity = 0.25 + 0.12 * Math.sin(GAME.time * 3);
  }
  function stepRoute(dt) {
    routeT -= dt;
    if (routeT > 0) return;
    routeT = 1;
    var f = GAME.focus(), d = next();
    var nodes = GAME.nav.roadPath(f.x, f.z, d.x, d.z), pts = [];
    for (var i = 0; i < nodes.length; i++) pts.push([nodes[i].x, nodes[i].z]);
    pts.push([d.x, d.z]);
    route = pts;
  }
  function tidy() {
    if (teo && !teo.gone) GAME.peds.removePed(teo);
    teo = null;
    dropPlane();
    if (ring) { GAME.scene.remove(ring); ring.geometry.dispose(); ring.material.dispose(); ring = null; }
    if (phase && phase !== 'meet') GAME.hud.missionEnd();
    phase = null; route = null;
  }
  // X twice: he lets you go, and the club's ring waits for you
  function abandon() {
    if (phase !== 'getin' && phase !== 'go') return false;
    lose();
    aboard = false;
    if (car && !car.gone) car.mission = false;   // (his car stays where it is, anybody's)
    phase = 'wait'; route = null; legT = -1; GAME.hud.missionTimer(null);
    if (GAME.track) GAME.track('prologue-walked-away');
    GAME.hud.missionEnd();
    say('Suit yourself, rookie. The Neon Tide, south end of the strip — any time. The ring\'s on your map.', 7);
    return true;
  }

  return {
    update: update,
    abandon: abandon,
    get pending() { return pending(); },
    // (walked away, it is not a job you are on: the street is yours)
    get busy() { return phase === 'getin' || phase === 'go' || phase === 'meet' || phase === 'again'; },
    get phase() { return phase; },
    // (what the pause screen's ABANDON walks away from: hud.js)
    get activeJob() { return phase === 'getin' || phase === 'go' ? { def: { job: false } } : null; },
    get aboard() { return aboard; },
    get teo() { return teo; },
    get legTime() { return legT; },
    get car() { return car; },
    route: function () { return phase === 'go' ? route : null; },
    target: function () { if (phase !== 'go' && phase !== 'wait') return null; var d = next(); return [d.x, d.z]; },
    get leg() { return leg; },
    stops: function () { return STOPS.map(function (s, i) { return stop(i); }); },
    get verdict() { return verdict(); },
    // headless: the landing, sampled (seconds into the shot), and its shape
    landing: landingAt, LAND: LAND,
    // headless: the scripts as they would play — the flight, or the meeting
    script: function (id) { return id === 'meet' ? meetScene() : flight(); },
    // headless: the whole of it put away
    reset: tidy,
    door: door,
    apron: apron
  };
})();
