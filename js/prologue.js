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
// There is one way through it: in his car, with him in it, to the club.
// Kill him, wreck his car, leave him standing at the airport or sitting in
// it, get yourself killed or arrested, or run out a leg's clock (fair for
// somebody following the line on the map, no time to wander off with him),
// and it is over and starts again at the airport — no flight the second
// time. There is no cab, and no walking away from it.
//
// It is the story's first step (story.js 'arrival'), and nothing else is on
// offer while it runs. A new game opens on it cold: no frame of the town
// before the first shot of the plane (main.js asks for it, cue()).
//
// Out front of the club afterwards you are on your feet, his car at the
// kerb and yours for the night; Lola pages a few seconds later (guide.js).
GAME.prologue = (function () {
  var phase = null;        // 'getin', 'go', 'meet', 'again' (failed), or null
  var car = null, teo = null, plane = null, ring = null, route = null, routeT = 0;
  var aboard = false, waited = 0, introT = 0, said = {}, nagT = 0, outT = 0, cued = false;
  var leg = 0, drive = null, againT = 0, legT = -1, legWarned = false, heat = false;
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
  // The island hopper — the airport's own white Skywhistle — in over Isla
  // Verde and along the coast while the two of you talk, then round onto
  // finals from the west and down on the runway as the lights come on.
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
  // In from the east, low: up off the sea beyond Isla Verde and across the
  // south of it — Puerto Dorado's towers off the right wing — then down the
  // channel and out along the south coast, a couple of hundred metres off
  // the beach: the strip, the stadium and the town off the right wing, and
  // on past the airport, downwind, to turn back in to it (the landing shot).
  // (It went round and round the airport at 150 metres, then straight over
  // the middle of town past the downtown towers.) A smooth line through
  // these, (x, height, z), the plane at so many seconds along it at its
  // speed, and on in a straight line if the talk outlasts it.
  var ROUTE = [
    [1700, 72, 380], [1450, 70, 372], [1150, 68, 380], [900, 66, 420], [700, 62, 480],
    [480, 58, 570], [200, 56, 620], [-100, 55, 630], [-400, 52, 625], [-700, 50, 640], [-1000, 48, 660]
  ];
  var CRUISE = { v: 45 };
  var track = null;
  function trackOf() {
    if (track) return track;
    var R = ROUTE, pts = [], s = 0;
    function cr(a, b, c, d, t) { var t2 = t * t, t3 = t2 * t; return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3); }
    for (var i = 0; i < R.length - 1; i++) {
      var a = R[Math.max(0, i - 1)], b = R[i], c = R[i + 1], d = R[Math.min(R.length - 1, i + 2)];
      for (var k = 0; k < 24; k++) {
        var t = k / 24, q = { x: cr(a[0], b[0], c[0], d[0], t), y: cr(a[1], b[1], c[1], d[1], t), z: cr(a[2], b[2], c[2], d[2], t) };
        if (pts.length) { var l = pts[pts.length - 1]; s += Math.hypot(q.x - l.x, q.z - l.z); }
        q.s = s; pts.push(q);
      }
    }
    var e = R[R.length - 1], l2 = pts[pts.length - 1];
    s += Math.hypot(e[0] - l2.x, e[2] - l2.z);
    pts.push({ x: e[0], y: e[1], z: e[2], s: s });
    track = pts;
    return pts;
  }
  function along(s) {
    var T = trackOf(), n = T.length, L = T[n - 1].s;
    if (s > L) {
      // (past the last point: on the way it was going)
      var e = T[n - 1], q = T[n - 2], ql = Math.hypot(e.x - q.x, e.z - q.z) || 1;
      return { x: e.x + (e.x - q.x) / ql * (s - L), y: e.y, z: e.z + (e.z - q.z) / ql * (s - L) };
    }
    s = Math.max(0, s);
    var lo = 0, hi = n - 1;
    while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (T[mid].s <= s) lo = mid; else hi = mid; }
    var A = T[lo], B = T[hi], f = B.s > A.s ? (s - A.s) / (B.s - A.s) : 0;
    return { x: A.x + (B.x - A.x) * f, y: A.y + (B.y - A.y) * f, z: A.z + (B.z - A.z) * f };
  }
  function headingAt(s) {
    var T = trackOf(), L = T[T.length - 1].s;
    s = Math.max(6, Math.min(L - 6, s));   // (off either end of the line, its end's heading)
    var a = along(s - 6), b = along(s + 6);
    return Math.atan2(b.x - a.x, b.z - a.z);
  }
  function cruiseAt(t) {
    var s = CRUISE.v * t, p = along(s), h = headingAt(s);
    // banked into the turns, and the nose with the climb or the descent
    var dh = headingAt(s + 25) - headingAt(s - 25);
    while (dh > Math.PI) dh -= Math.PI * 2;
    while (dh < -Math.PI) dh += Math.PI * 2;
    var turn = dh / (50 / CRUISE.v), a = along(s - 10), b = along(s + 10);
    // (a turn to the right takes the heading down, and the right wing down
    // is a positive roll on this model: it leaned out of its turns)
    return { x: p.x, y: p.y, z: p.z, h: h, roll: Math.max(-0.5, Math.min(0.5, -turn * 3)), pitch: 0.02 - (b.y - a.y) / 20 };
  }
  // Back in to the airport: a short leg north off the sea west of it, a
  // banked turn to the right onto the runway's line, and finals from the
  // west, down a glide slope that crosses the airport fence with height to
  // spare, a flare, wheels down a hundred metres along the runway — a puff
  // of smoke off the tyres — and the roll-out, braking down to a taxi toward
  // the terminal. (It came straight in, out of nowhere, on a line already
  // drawn: no turn, nothing to say it was coming here.)
  // (braked hard enough to be down to a taxi well short of the boost ramp
  // at the runway's east end)
  var LAND = { past: 110, base: 50, R: 115, run: 280, slope: 0.1, sink: 0.07, bank: 0.45, flare: 40, v: 44, taxi: 7, roll: 7 };
  LAND.arc = Math.PI / 2 * LAND.R;
  LAND.level = (LAND.base + LAND.arc) / LAND.v;     // wings level, on finals
  LAND.app = LAND.level + LAND.run / LAND.v;        // wheels down
  function ease(k) { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }
  function landingAt(t) {
    var A = GAME.city.airport, x1 = A.minX + LAND.past, x0 = x1 - LAND.run;
    var yF = 1.2 + LAND.slope * LAND.run, s = LAND.v * t;
    if (t < LAND.level) {
      // the leg north and the turn, coming down to the top of the slope
      var yT = yF + (LAND.base + LAND.arc - s) * LAND.sink, zc = A.cz + LAND.R;
      if (s < LAND.base) return { x: x0 - LAND.R, y: yT, z: zc + LAND.base - s, h: Math.PI, pitch: -0.03, roll: 0, v: LAND.v };
      var th = (s - LAND.base) / LAND.R;   // a quarter turn, north round to east
      var into = ease(Math.min(th, Math.PI / 2 - th) / 0.4);
      return { x: x0 - LAND.R * Math.cos(th), y: yT, z: zc - LAND.R * Math.sin(th), h: Math.PI - th, pitch: -0.03, roll: LAND.bank * into, v: LAND.v };
    }
    var tf = t - LAND.level;
    if (t < LAND.app) {
      var x = x0 + LAND.v * tf, d = x1 - x, fl = Math.min(1, d / LAND.flare);
      var y = 1.2 + LAND.slope * d * fl;
      // nose up a touch on the way down, and more in the flare
      return { x: x, y: y, z: A.cz, h: Math.PI / 2, pitch: -0.05 - 0.07 * (1 - fl), roll: 0, v: LAND.v };
    }
    var r = t - LAND.app, dec = (LAND.v - LAND.taxi) / LAND.roll, rx, v;
    if (r < LAND.roll) { v = LAND.v - dec * r; rx = LAND.v * r - 0.5 * dec * r * r; }
    else { v = LAND.taxi; rx = (LAND.v + LAND.taxi) / 2 * LAND.roll + LAND.taxi * (r - LAND.roll); }
    // the mains first, and the nose down a second after
    return { x: x1 + rx, y: 1.2, z: A.cz, h: Math.PI / 2, pitch: -0.12 * Math.max(0, 1 - r / 1.2), roll: 0, v: v };
  }
  // the player's name, as he gives it and as they say it (cast.js)
  function me(full) { var C = GAME.cast; return C ? (full ? C.full('you') : C.first('you')) : (full ? 'Danny Byrne' : 'Danny'); }
  // (you and Teo are still on the plane: nobody stands by his car yet)
  function offStage() {
    if (teo && !teo.gone) teo.mesh.visible = false;
    P().mesh.visible = false;
  }
  // (the picture comes up out of black, and nobody says a word for a few
  // seconds after it has: the talk began the moment there was a picture)
  var FADE_IN = 1.6, LEAD = 3;
  // the lens on the plane from a camera on the ground: closing in with the
  // distance, to keep it big
  function lens(d) { return Math.max(9, Math.min(50, 2 * Math.atan(16 / d) * 180 / Math.PI)); }
  function flight() {
    var A = GAME.city.airport, ap = apron(), touched = false, chirp = 0;
    // (the camera on the grass between the runway and the fence, fifty
    // metres on from where the wheels go down: it comes in at you, touches
    // in front of you — the stunt ramp beside the touchdown off to one side,
    // not stood behind the plane — and rolls past and away toward the
    // terminal)
    var CAM = { x: A.minX + LAND.past + 55, z: A.cz - 24 };
    CAM.y = GAME.city.groundY(CAM.x, CAM.z) + 2.2;
    // (and before it, for the turn, a camera off the plane's outside wing
    // and a little above, looking on ahead of it: banked round to the right
    // over the sea, the shore and then the runway swing into the frame in
    // front of it. From the ground it was a plane leaning over against an
    // empty sky, going nowhere you could see.)
    var CUT = LAND.level + 1.2;
    function turnView(t) {
      var l = landingAt(t), fx = Math.sin(l.h), fz = Math.cos(l.h), lx = Math.cos(l.h), lz = -Math.sin(l.h);
      return { pos: { x: l.x - fx * 24 + lx * 10, y: l.y + 8, z: l.z - fz * 24 + lz * 10 },
        look: { x: l.x + fx * 45, y: l.y - 12, z: l.z + fz * 45 }, fov: 50 };
    }
    return { id: 'last-seat', cold: true, shots: [
      { set: null, fadeOut: 0.7, delay: FADE_IN + LEAD,
        act: function (dt, t) { offStage(); var c = cruiseAt(t); putPlane(c.x, c.y, c.z, c.h, c.pitch, c.roll); },
        view: function (t) {
          var c = cruiseAt(t), fx = Math.sin(c.h), fz = Math.cos(c.h), sx = Math.cos(c.h), sz = -Math.sin(c.h);
          return { pos: { x: c.x - fx * 19 + sx * 8, y: c.y + 5, z: c.z - fz * 19 + sz * 8 },
            look: { x: c.x + fx * 30, y: c.y - 14, z: c.z + fz * 30 }, fov: 52 };
        },
        lines: [
          ['teo', 'Hey there! First time in Costa Rosa?', 'happy'],
          ['you', 'That obvious?', 'smug'],
          ['teo', 'You\'ve been looking at that ocean like it owes you money. I\'m Teo — Teo Marín. Born and raised down there.', 'happy'],
          ['you', me(true) + '.', 'warm'],
          ['teo', 'Good to know you, ' + me() + '. I\'m flying back from my mother\'s birthday. What brings you down here?', 'warm'],
          ['you', 'Needed somewhere nobody knows me.', 'sad'],
          ['teo', 'Well — somebody does now. Running from something?', 'warm'],
          ['you', 'From everything. Put everything I had left on this ticket. Forty dollars says I\'m staying.', 'stern'],
          ['teo', 'Then you picked the right town. Everybody in Costa Rosa is running from something. What do you do?', 'happy'],
          ['you', 'Whatever pays. I can drive.', 'neutral'],
          ['teo', 'Everybody can drive.', 'smug'],
          ['you', 'Not like me.', 'smug'],
          ['teo', 'My boss is always looking for people who don\'t ask questions. I\'ll put in a word.', 'happy']] },
      // the turn in and the touchdown, with nothing said over it: the line
      // comes once the wheels are down, and the shot stays until it has
      // slowed (a press cannot hurry it; scenes.js)
      { set: null, delay: LAND.app + 0.9, minT: LAND.app + 6.5, fadeOut: 0.7,
        act: function (dt, t) {
          offStage();
          var l = landingAt(t);
          putPlane(l.x, l.y, l.z, l.h, l.pitch, l.roll);
          if (!touched && t >= LAND.app) { touched = true; chirp = 0.45; if (GAME.audio.skid) GAME.audio.skid(0.9); }
          // smoke off the tyres for the first half second on the ground
          if (touched && t < LAND.app + 0.5) {
            for (var side = -1; side <= 1; side += 2) {
              GAME.fx.spawn(l.x - 1, 0.5, l.z + side * 1.6, { count: 4, life: 1.8, spread: 2.6, vy: 0.9, vx: 5, grav: 0.15, color: 0xe4e4e8 });
            }
          }
          if (chirp > 0) { chirp -= dt; if (chirp <= 0 && GAME.audio.skid) GAME.audio.skid(0); }
          // (the world is held while a scene plays: the smoke is moved here)
          if (GAME.fx.update) GAME.fx.update(dt);
        },
        view: function (t) {
          if (t < CUT) return turnView(t);
          var l = landingAt(t), d = Math.hypot(l.x - CAM.x, l.y - CAM.y, l.z - CAM.z);
          return { pos: { x: CAM.x, y: CAM.y, z: CAM.z }, look: { x: l.x, y: l.y + 1.2, z: l.z }, fov: lens(d) };
        },
        lines: [['teo', 'Welcome to Costa Rosa, rookie.', 'happy']] },
      // (beside his car, on the driver's side, the car between them and the
      // terminal; the Teo stood by its other door keeps out of the shot)
      { set: function () { return { x: ap.x - 4.6, z: ap.z + 0.5, nx: -0.94, nz: 0.34 }; }, cast: ['teo', 'you'],
        act: function () { dropPlane(); if (teo && !teo.gone) teo.mesh.visible = false; },
        lines: [
          ['teo', 'Your bag. Old habits — I worked that baggage belt six years.', 'happy'],
          ['you', 'Thanks.', 'warm'],
          ['teo', 'That\'s my car. You drive. If I\'m putting my name next to yours, I want to see it.', 'smug'],
          ['you', 'Where to?', 'neutral'],
          ['teo', 'The long way. I\'ll tell you where.', 'happy']] }
    ] };
  }

  // ---------- starting ----------
  function begin(again) {
    var p = P(), C = GAME.city, ap = apron();
    if (p.inCar) GAME.exitCar();   // (out of his car before it goes)
    legT = -1; heat = false; GAME.hud.missionTimer(null);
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
    aboard = false; waited = 0; said = {}; nagT = 0; outT = 0; leg = 0; drive = null;
    phase = 'getin';
    // (again, after it went wrong: straight to the car, no second flight)
    if (again) {
      GAME.police.clearWanted();
      obj('Get in Teo\'s car — ' + getInKey());
      say('Let\'s try that again, rookie. You drive, I vouch. That\'s the deal.', 6);
      return;
    }
    if (GAME.track) GAME.track('prologue-begun', 'Story started: THE LAST SEAT');
    makePlane();
    var go = function () { dropPlane(); if (teo && !teo.gone) teo.mesh.visible = true; obj('Get in Teo\'s car — ' + getInKey()); };
    // (up out of the black the game started in: cue())
    var played = GAME.scenes && GAME.scenes.play(flight(), go);
    if (cued) { cued = false; GAME.hud.fadeSet(0, played ? FADE_IN : 0.5); }
    if (played) return;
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
  // (on fire is wrecked: it only goes on to blow up)
  function wrecked() { return !car || car.dead || car.stage >= 2; }

  // ---------- each tick ----------
  function update(dt) {
    if (!GAME.started) return;
    var p = P();
    if (!phase) {
      if (!pending() || GAME.sceneOpen || p.state !== 'alive') {
        introT = 0;
        // (cued, and then there was nothing to open on: no black screen)
        if (cued && !pending()) { cued = false; GAME.hud.fadeSet(0, 0); }
        return;
      }
      introT += dt;
      if (cued || introT > 0.4) begin();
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
      // down on the way, or picked up: over, and back to the airport once
      // you are on your feet again
      if (phase === 'getin' || phase === 'go') fail(p.state === 'busted' ? 'busted, with Teo watching.' : 'wasted. That\'s no way to start.');
      return;
    }
    if (phase === 'meet') return;
    stepRing();
    var d = door(), f = GAME.focus(), dd = Math.sqrt(U.dist2(f.x, f.z, d.x, d.z));

    if (phase === 'getin') {
      // his car wrecked, or him left behind: over
      if (wrecked()) { fail('you wrecked Teo\'s car before you\'d left the airport.'); return; }
      var leftHim = (p.inCar && p.car !== car) || (teo && !teo.gone && U.dist2(f.x, f.z, teo.pos.x, teo.pos.z) > 90 * 90);
      if (leftHim) { fail('you left Teo standing at the airport.'); return; }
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
      // (the keys are in it: he waits, and says so)
      if (waited > 20 && !said.keys) { said.keys = true; say('Keys are in it, ' + me() + '. Any time you\'re ready.', 5); }
      return;
    }

    if (phase === 'go') {
      // his car wrecked, or him left sitting in it: over
      if (wrecked()) { fail('you wrecked Teo\'s car.'); return; }
      if (!inHisCar()) {
        if (p.inCar) { fail('you left Teo sitting in his car.'); return; }
        outT += dt;
        if (!said.out) { said.out = true; say('Where are you going? Get back in the car.', 4); }
        if (outT > 20 || U.dist2(f.x, f.z, car.pos.x, car.pos.z) > 30 * 30) { fail('you left Teo sitting in his car.'); return; }
      } else {
        outT = 0; said.out = false;
        watch(dt); talk(f, dd);
      }
      stepRoute(dt);
      if (legT < 0) startLeg();
      // The law on you, and the clock waits: Teo won't be walked in to the
      // Señora with them on your tail, and shaking a star took longer than a
      // leg's slack, so the clock ran out at the door while the game said to
      // lose them. Once they are gone, a fresh clock from wherever the chase
      // took you.
      if (GAME.police.wanted > 0) heat = true;
      else {
        if (heat) { heat = false; startLeg(); }
        legT -= dt;
      }
      GAME.hud.missionTimer(legT, true);
      if (legT < 12 && !legWarned) { legWarned = true; say('Clock\'s ticking, rookie. I said I wanted to see you drive.', 5); }
      if (legT <= 0) { fail('too slow. Teo wanted a driver, not a sightseer.'); return; }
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
      // at the door in his car, stopped, and clean
      if (dd < 15 && inHisCar() && Math.abs(car.speed) < 4) {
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
    if (P().state === 'alive') GAME.audio.sting('wasted');
    GAME.hud.message('THE LAST SEAT FAILED — ' + reason.charAt(0).toUpperCase() + reason.slice(1), 4);
    if (GAME.track) GAME.track('prologue-failed', 'Story failed: THE LAST SEAT');
  }
  // ---------- the club, and the Señora ----------
  function meetScene() {
    var first = [['teo', 'Celeste — this is ' + me(true) + ', the kid from the plane. Needs work. ' + verdict()]];
    // (the three of them, out front of the club: one shot, nobody trading places)
    return { id: 'the-senora', shots: [
      { set: 'tide', cast: ['celeste', 'teo', 'you'], lines: first.concat([
        ['celeste', 'Teo brings me strays from that airport.', 'smug'],
        ['teo', 'Some of us turned out all right.', 'happy'],
        ['celeste', 'Celeste Navarro. On the strip they call me the Señora. Where are you from, ' + me() + '?', 'warm'],
        ['you', 'Nowhere, now.', 'sad'],
        ['celeste', 'I got off a plane in this town in \'79 with one suitcase. A kid on the baggage ramp carried it out to the taxis and wouldn\'t take a tip.', 'warm'],
        ['celeste', 'So I hired him instead.', 'happy', { teo: 'happy' }],
        ['celeste', 'We start small. Here — a pager. When it goes off, it\'s Lola. She runs my phones.', 'neutral'],
        ['celeste', 'Don\'t make Teo look stupid.', 'stern'],
        ['teo', 'Keep the car tonight. Don\'t scratch it.', 'happy']]) }
    ] };
  }
  // (stopped at the kerb is stopped: it came in at a walking pace, and the
  // pace was still in it after the scene, so it crept off down the street
  // with nobody in it)
  function park(c) {
    if (!c || c.gone) return;
    c.speed = 0; c.lat = 0; c.vx = 0; c.vz = 0;
    c.controls = { throttle: 0, steer: 0, handbrake: false };
  }
  function meet() {
    phase = 'meet';
    // (the ring you pulled up in stood round you, a gold drum, through the
    // whole of the scene: nothing steps it once the meet is on)
    if (ring) ring.visible = false;
    park(car);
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
    // street to be run over, and turn up alive in the next one.) You are out
    // of the car on the pavement out front, and the car stays at the kerb:
    // it is yours tonight. It was the car you came out of the scene sat in,
    // and a ring on the map was all there was to say what came next.
    if (P().inCar) GAME.exitCar();
    var kept = car && !car.gone && !car.dead ? car : null;
    if (kept) { kept.mission = false; park(kept); }
    car = null;
    GAME.prefs = GAME.prefs || {};
    GAME.prefs.storyIntro = true;
    tidy();
    if (S()) S().advance('arrival');
    GAME.audio.sting('win');
    GAME.save();
    if (GAME.track) GAME.track('prologue-done');
    // Lola, on the new pager in a few seconds: who she is, and the first job
    // (guide.js), with his car to do it in
    if (GAME.guide && GAME.guide.offer && GAME.guide.offer({ car: kept, delay: 10 })) return;
  }

  // ---------- the ring, and the way there ----------
  function stepRing() {
    var d = next();
    if (!ring) {
      ring = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 6, 20, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xffc21a, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }));
      GAME.scene.add(ring);
    }
    ring.visible = phase === 'go';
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
  // A new game, from the title: black at once, so not a frame of the town
  // shows before the plane (main.js), and the first tick opens on it.
  function cue() {
    if (!pending()) return false;
    cued = true;
    GAME.hud.fadeSet(1, 0);
    return true;
  }

  return {
    update: update,
    cue: cue,
    // (there is no walking away from it: X twice and the pause screen's
    // ABANDON have nothing to say about it — missions.js, hud.js)
    abandon: function () { return false; },
    get pending() { return pending(); },
    get busy() { return phase === 'getin' || phase === 'go' || phase === 'meet' || phase === 'again'; },
    get phase() { return phase; },
    get activeJob() { return null; },
    get aboard() { return aboard; },
    get teo() { return teo; },
    get legTime() { return legT; },
    get car() { return car; },
    // (headless: the drop-off ring up in the street)
    get ringShown() { return !!ring && ring.visible; },
    route: function () { return phase === 'go' ? route : null; },
    target: function () { if (phase !== 'go') return null; var d = next(); return [d.x, d.z]; },
    get leg() { return leg; },
    stops: function () { return STOPS.map(function (s, i) { return stop(i); }); },
    get verdict() { return verdict(); },
    // headless: the landing, sampled (seconds into the shot), and its shape
    landing: landingAt, LAND: LAND,
    // headless: the flight in, sampled (seconds into the shot), and its line
    cruise: cruiseAt, ROUTE: ROUTE,
    // headless: the scripts as they would play — the flight, or the meeting
    script: function (id) { return id === 'meet' ? meetScene() : flight(); },
    // headless: the whole of it put away
    reset: tidy,
    door: door,
    apron: apron
  };
})();
