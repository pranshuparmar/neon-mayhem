// THE LAST SEAT: how a new story starts. Not on the strip with a stranger
// handing you work for no reason, but on the evening island hopper in, in
// the seat beside Teo Marín — gold chain, pink shirt, a friend to everybody
// — who asks what you do, hears that you are running, and says he will put
// in a word with his boss. You land, he carries your bag out to his car and
// tosses you the keys (he wants to see you drive before he vouches for you),
// and you drive him through Rico's harbour onto the Señora's strip, with
// him telling you whose streets are whose on the way, to the Neon Tide. He
// walks you in, Celeste Navarro looks you over, remembers her own plane in
// '79, and hands you a pager: when it goes off, it's Lola.
//
// It is the story's first step (story.js 'arrival'), and nothing else is on
// offer while it runs. Walking away (X twice) leaves the club's gold ring on
// the map: walk up to its door whenever you like and the meeting goes on.
GAME.prologue = (function () {
  var phase = null;        // 'getin', 'go', 'wait' (walked away), 'meet', or null
  var car = null, teo = null, plane = null, ring = null, route = null, routeT = 0;
  var aboard = false, waited = 0, introT = 0, said = {}, nagT = 0, abandonAsk = 0;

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
  // finals from the west: down over the threshold, then the roll-out
  function landingAt(t) {
    var A = GAME.city.airport, x0 = A.minX - 560, x1 = A.minX + 10, x2 = A.minX + 120;
    if (t < 9) {
      var k = t / 9;
      return { x: x0 + (x1 - x0) * k, y: 1.2 + 70 * (1 - k) * (1 - k), z: A.cz, pitch: 0.08 * (1 - k) };
    }
    var r = Math.min(1, (t - 9) / 4), e = 1 - (1 - r) * (1 - r);
    return { x: x1 + (x2 - x1) * e, y: 1.2, z: A.cz, pitch: 0 };
  }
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
          ['teo', 'You\'ve been looking at that ocean like it owes you money. Teo.'],
          ['teo', 'Flying back from my mother\'s birthday. What brings you down here?'],
          ['you', 'Needed somewhere nobody knows me.'],
          ['teo', 'Running from something.'],
          ['you', 'From everything. Put everything I had left on this ticket. Forty dollars says I\'m staying.'],
          ['teo', 'Then you picked the right town. Everybody in Costa Rosa is running from something. What do you do?'],
          ['you', 'Whatever pays. I can drive.'],
          ['teo', 'Everybody can drive.'],
          ['you', 'Not like me.'],
          ['teo', 'My boss is always looking for people who don\'t ask questions. I\'ll put in a word.']] },
      { set: null, minT: 11,
        act: function (dt, t) { var l = landingAt(t); putPlane(l.x, l.y, l.z, Math.PI / 2, l.pitch, 0); },
        view: function (t) {
          var l = landingAt(t);
          return { pos: { x: A.minX + 40, y: 4.5, z: A.cz + 30 }, look: { x: l.x, y: l.y + 1, z: l.z }, fov: 42 };
        },
        lines: [['teo', 'Welcome to Costa Rosa, rookie.']] },
      // (beside his car, on the driver's side, the car between them and the
      // terminal; the Teo stood by its other door keeps out of the shot)
      { set: function () { return { x: ap.x - 4.6, z: ap.z + 0.5, nx: -0.94, nz: 0.34 }; }, cast: ['teo', 'you'],
        act: function () { dropPlane(); if (teo && !teo.gone) teo.mesh.visible = false; },
        lines: [
          ['teo', 'Your bag. Old habits — I worked that baggage belt six years.'],
          ['you', 'Thanks.'],
          ['teo', 'That\'s my car. You drive. If I\'m putting my name next to yours, I want to see it.']] }
    ] };
  }

  // ---------- starting ----------
  function begin() {
    var p = P(), C = GAME.city, ap = apron();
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
    aboard = false; waited = 0; said = {}; nagT = 0;
    phase = 'getin';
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
    if (p.state !== 'alive') {
      // down on the way: he takes a cab, and waits at the club
      if (phase === 'getin' || phase === 'go') { aboard = false; lose(); phase = 'go'; said.cab = true; }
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
        aboard = true; phase = 'go'; routeT = 0;
        obj('Drive Teo to the Neon Tide');
        say('Out the gate, rookie. I\'ll tell you where. Don\'t scratch it.', 5);
        return;
      }
      waited += dt;
      // took something else, or wandered off: he gets a cab
      var far = teo && !teo.gone ? Math.sqrt(U.dist2(f.x, f.z, teo.pos.x, teo.pos.z)) > 90 : true;
      if (waited > 75 || far || (p.inCar && p.car !== car)) {
        lose();
        if (GAME.track) GAME.track('prologue-cab');
        say('Fine — I\'ll get a cab. The Neon Tide, south end of the strip. Don\'t be long.', 7);
        phase = 'go'; routeT = 0;
        obj('Get to the Neon Tide — Teo\'s meeting you there');
      }
      return;
    }

    if (phase === 'go' || phase === 'wait') {
      if (aboard && !inHisCar()) aboard = car && !car.dead && U.dist2(f.x, f.z, car.pos.x, car.pos.z) < 30 * 30 && !p.inCar;
      if (aboard && inHisCar()) talk(f, dd);
      if (phase === 'go') stepRoute(dt);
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
  // what he says on the way, about where you are
  function talk(f, dd) {
    var dist = GAME.city.districtAt(f.x, f.z);
    if (dist === 'harbor' && !said.harbour) {
      said.harbour = true;
      say('This is Puerto Viejo, the harbour. Rico Salazar\'s. See the plum shirts on the corner? Don\'t stop here.', 8);
      return;
    }
    if (said.harbour && dist !== 'harbor' && !said.isla) {
      said.isla = true;
      say('Across the water east — Isla Verde. The bridges are shut. Rico\'s friends at City Hall. Nobody goes over: not by road, not by boat, not by air.', 9);
      return;
    }
    if (!said.cops) {
      var cop = GAME.world.cars.filter(function (c) { return c.isPolice && !c.dead && U.dist2(c.pos.x, c.pos.z, f.x, f.z) < 70 * 70; })[0];
      if (cop) { said.cops = true; say('Cops. Stars on you and they come. Don\'t give them a reason tonight.', 6); return; }
    }
    // (the club stands at the strip's own end: from the harbour side you are
    // on it for a block at most, so he says it as it comes into view)
    if ((dist === 'strip' || dd < 260) && !said.strip) {
      said.strip = true;
      say('And up ahead — the Ocean Strip. That\'s ours. The Señora\'s — and her people wear pink.', 7);
      return;
    }
    if (dd < 90 && said.strip && !said.club) { said.club = true; say('The Neon Tide. Pull up out front.', 4); }
  }
  // he gets out of it (and out of the street): there is a cab in his future
  function lose() {
    if (teo && !teo.gone) GAME.peds.removePed(teo);
    teo = null;
  }

  // ---------- the club, and the Señora ----------
  function meetScene() {
    var first = aboard
      ? [['teo', 'Celeste. This is the kid from the plane. Needs work. Drives like the devil — I watched.']]
      : [['teo', 'There you are. Took a cab — what kept you?'], ['teo', 'Celeste. This is the kid from the plane. Needs work. Drives like the devil.']];
    return { id: 'the-senora', shots: [
      { set: 'tide', cast: ['teo', 'celeste'], lines: first.concat([
        ['celeste', 'Teo brings me strays from that airport.'],
        ['teo', 'Some of us turned out all right.']]) },
      { set: 'tide', cast: ['celeste', 'you'], lines: [
        ['celeste', 'Where are you from, kid?'],
        ['you', 'Nowhere, now.'],
        ['celeste', 'I got off a plane in this town in \'79 with one suitcase. A kid on the baggage ramp carried it out to the taxis and wouldn\'t take a tip.'],
        ['celeste', 'So I hired him instead.'],
        ['celeste', 'We start small. Here — a pager. When it goes off, it\'s Lola. She runs my phones.'],
        ['celeste', 'Don\'t make Teo look stupid.']] },
      { set: 'tide', cast: ['teo', 'you'], lines: [
        ['teo', 'Keep the car tonight. Don\'t scratch it.']] }
    ] };
  }
  function meet() {
    phase = 'meet';
    GAME.hud.missionEnd();
    var done = function () { finishUp(); };
    var sc = meetScene();
    if (GAME.scenes && GAME.scenes.play(sc, done)) return;
    sc.shots.forEach(function (sh) { sh.lines.forEach(function (l) { if (l[0] !== 'you' && GAME.hud.pager) GAME.hud.pager(GAME.cast.name(l[0]), l[1], 4); }); });
    done();
  }
  function finishUp() {
    var d = door();
    // and in he goes, to the bar
    var q = GAME.peds.spawnPed(d.x + 1.5, d.z + 1, { look: look('teo') });
    if (q) { q.jobPed = true; GAME.peds.walkInto(q, d.x, d.z - 4, 12); }
    if (car && !car.gone) car.mission = false;   // his car is yours tonight
    car = null;
    GAME.prefs = GAME.prefs || {};
    GAME.prefs.storyIntro = true;
    tidy();
    if (S()) S().advance('arrival');
    GAME.audio.sting('win');
    GAME.save();
    if (GAME.track) GAME.track('prologue-done');
    // Lola, on the new pager: shown around, or your own way (guide.js)
    if (GAME.guide && GAME.guide.offer && GAME.guide.offer()) return;
  }

  // ---------- the ring, and the way there ----------
  function stepRing() {
    var d = door();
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
    var f = GAME.focus(), d = door();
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
    phase = 'wait'; route = null;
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
    get busy() { return phase === 'getin' || phase === 'go' || phase === 'meet'; },
    get phase() { return phase; },
    // (what the pause screen's ABANDON walks away from: hud.js)
    get activeJob() { return phase === 'getin' || phase === 'go' ? { def: { job: false } } : null; },
    get aboard() { return aboard; },
    get car() { return car; },
    route: function () { return phase === 'go' ? route : null; },
    target: function () { if (phase !== 'go' && phase !== 'wait') return null; var d = door(); return [d.x, d.z]; },
    // headless: the whole of it put away
    reset: tidy,
    door: door,
    apron: apron
  };
})();
