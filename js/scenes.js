// Talking heads: the cut to somebody's place before a job. Black bars come in, the camera cuts away to two people standing
// face to face — Lola at her lock-up, the Señora at the Neon Tide, Rico on the marina or at his villa — and they talk:
// the speaker's face and name in the subtitle, the words typing out in time
// with a voice that is all pitch and no words (cast.js). Then it cuts back to
// you, wherever you were, and the job goes on from there.
//
// The world holds still while it plays. main.js hands every tick here instead
// of to the sim, so the traffic, the police, the mission clock and GAME.time
// itself stop where they were; a fast-forward in the tests drives it the same
// way. A line types out, sits long enough to read and moves on by itself, or
// SPACE / ENTER / a click / a tap / A hurries it; ESC (or B, or the SKIP in
// the corner on a touchscreen) cuts the whole thing short.
//
// A script is either a list of [who, line] — Lola and you at her lock-up — or
// { shots: [{ set, cast: [left, right], lines: [[who, line], ...] }] }, where
// each shot is a cut to somewhere else. A set nobody can stand on (the island
// still shut, a lot not built) plays its lines over the frozen game instead,
// and so does a shot with no set at all: somebody on the phone. So does a
// shot with you in it at a named place you are not at (more than AWAY off):
// a call, not a cut that stands you somewhere you are not.
//
// A line can say how it is said, and how the others take it — [who, line,
// mood, { id: mood }] — and a shot how they stand when it opens (`moods`);
// a mood holds for the rest of the scene until a line changes it, and
// whoever no line has touched is how they are (cast.js rest()). The moods
// are the portraits' (cast.js): neutral, warm, happy, sad, worried, scared,
// angry, surprised, smug, stern, shy. The face in the subtitle wears it, and
// so does the figure: brows, eyes, the mouth, a blush, the head, the arms.
//
// A shot can also have something happening in it — `act(dt, t)`, called each
// tick it plays (the world being frozen, it moves what it moves itself) — a
// camera of its own, `view(t)` → { pos, look, fov }, in place of the two-
// shot, and `minT`: the seconds its last line stays up for, so what is
// happening has time to happen (export.js: the crane loading a car) — a
// press cannot hurry it past that either, only ESC skips. `delay`: seconds
// of the shot before its first line, the subtitle down, so what is on
// screen is all there is to look at (the plane touching down). `fadeOut`:
// the shot ends in a dip to black and the next comes up out of it, for a
// cut that means time has gone by. `side: { fx, fz }`: the two of them stand
// shoulder to shoulder looking that way, rather than face to face, and with
// `hands` their inner hands meet (strangers.js: the lighthouse at sundown).
// `props()`: meshes put up for the shot and taken down after it (a low sun).
// And `act` is handed a third thing: who(id), the figure standing in for them.
// And a script with `cold: true` opens on
// its first shot straight away, without the bars coming in over the game
// (prologue.js: a new game is on the plane from its first frame).
GAME.scenes = (function () {
  var enabled = true;
  var cur = null;           // the scene playing
  var figs = {};            // the people who stand in them, built once each
  var played = 0;           // (headless) how many have started
  var OPEN = 0.45;          // the bars coming in before the cut
  var AWAY = 60;            // further than this from a place, you are not at it

  function $(id) { return document.getElementById(id); }
  function P() { return GAME.player; }

  // ---------- the scripts ----------
  function normal(script) {
    if (!script) return null;
    var s = Array.isArray(script) ? { id: script.id, shots: [{ set: 'lockup', cast: ['lola', 'you'], lines: script }] } : script;
    var shots = (s.shots || []).filter(function (sh) { return sh.lines && sh.lines.length; });
    return shots.length ? { id: s.id || '', shots: shots, cold: !!s.cold } : null;
  }

  // ---------- the places ----------
  // A set is a point to stand at and the way to the camera (n): the two of
  // them face each other across it, and the camera stands off to that side.
  var SETS = {
    // Lola's lock-up on the harbour road (heist.js): in front of the roll-up
    // door, the camera out on the pavement looking back at it
    lockup: function () {
      var sh = GAME.heist && GAME.heist.shed && GAME.heist.shed();
      if (!sh) return null;
      var d = sh.door, rp = GAME.city.nearestRoadPoint(d.x, d.z);
      var nx = rp.x - d.x, nz = rp.z - d.z, nl = Math.hypot(nx, nz) || 1;
      nx /= nl; nz /= nl;
      return { x: d.x + nx * 2.4, z: d.z + nz * 2.4, nx: nx, nz: nz };
    },
    // wherever you are: she comes to you. On the pavement where you stand,
    // or beside the car you are sat in, the camera out toward the road.
    here: function () {
      var p = P(), f = GAME.focus(), x = f.x, z = f.z;
      if (p.interior) return null;
      if (p.inCar && p.car) {
        var h = p.car.heading + Math.PI / 2, off = (p.car.spec.w || 1.8) / 2 + 2.2;
        x += Math.sin(h) * off; z += Math.cos(h) * off;
      }
      var rp = GAME.city.nearestRoadPoint(x, z), nx = rp.x - x, nz = rp.z - z, nl = Math.hypot(nx, nz);
      if (nl < 1) { nx = -Math.sin(GAME.cam.yaw); nz = -Math.cos(GAME.cam.yaw); nl = 1; }
      return { x: x, z: z, nx: nx / nl, nz: nz / nl };
    },
    // the Neon Tide, the Señora's club: out front under the marquee, the
    // camera out toward the strip
    tide: function () { return GAME.landmarks && GAME.landmarks.at ? GAME.landmarks.at('tide', 2.5, 11.5) : null; },
    // Villa Salazar, up in Las Colinas: in the gardens by the pool, with the
    // house behind them
    villa: function () { return GAME.landmarks && GAME.landmarks.at ? GAME.landmarks.at('villa', 6, 9) : null; },
    // the marina on Isla Verde, on the quay with the jetties and the boats
    // behind them — Rico's way out
    marina: function () {
      if (!GAME.isla || !GAME.isla.isOpen() || !GAME.isla.pois) return null;
      var M = GAME.isla.pois().marina;
      if (!M) return null;
      // (on the quay, clear of the jetties' decks, which start at the water)
      return { x: M.x + 13, z: M.z - 6, nx: 0.94, nz: 0.34 };
    }
  };
  // where a set is today, or null; the camera's side turned until nothing
  // solid stands between it and the two of them
  function stage(name) {
    // (a set can be a place of its own: a function handing back the spot and
    // the way to the camera, like the named ones above — a stranger's pitch)
    var at = typeof name === 'function' ? name() : SETS[name] ? SETS[name]() : null;
    if (!at) return null;
    var C = GAME.city;
    if (C.isInWater(at.x, at.z)) return null;
    var base = Math.atan2(at.nx, at.nz), turns = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05];
    for (var i = 0; i < turns.length; i++) {
      var a = base + turns[i], nx = Math.sin(a), nz = Math.cos(a);
      var cx = at.x + nx * 4.8, cz = at.z + nz * 4.8;
      if (!C.hash || C.hash.segmentClear(cx, cz, at.x - nz * 0.8, at.z + nx * 0.8) && C.hash.segmentClear(cx, cz, at.x + nz * 0.8, at.z - nx * 0.8)) {
        return { x: at.x, z: at.z, nx: nx, nz: nz, y: C.groundY(at.x, at.z) };
      }
    }
    return { x: at.x, z: at.z, nx: at.nx, nz: at.nz, y: C.groundY(at.x, at.z) };
  }

  // ---------- the people ----------
  // A face on the front of the head: a town of blank heads reads fine at
  // street distance, but a close-up of one is the back of somebody's head.
  // Brows, eyes and a mouth, and the mouth has corners, the brows a slant,
  // the eyes a lid, so a face can be glad or sorry or furious about what is
  // being said (MOOD below). It is all on the head, so the head can hang or
  // tip back or to one side with the mood, the hair going with it.
  var BLUSH = null;
  function dress(m, f) {
    var hcol = f.hairCol !== undefined ? f.hairCol : 0x2a1a14, H = m.userData.joints.head, F = {};
    if (!BLUSH) BLUSH = new THREE.MeshBasicMaterial({ color: 0xff5a7a, transparent: true, opacity: 0.55, depthWrite: false });
    function bit(w, h, mat, x, y, z) {
      var b = new THREE.Mesh(sharedBoxGeo(w, h, 0.012), mat);
      b.position.set(x, y, z);
      H.add(b);
      return b;
    }
    // (from the middle of the head, its front face at z 0.13)
    F.eyes = [-0.065, 0.065].map(function (x) {
      var e = bit(0.05, 0.038, sharedBasic(0x1a1210), x, 0.032, 0.132);
      // a glint, so they look at something
      var glint = new THREE.Mesh(sharedBoxGeo(0.014, 0.012, 0.004), sharedBasic(0xf4f0ea));
      glint.position.set(x < 0 ? 0.01 : -0.01, 0.007, 0.007);
      e.add(glint);
      e.userData.x = x;
      return e;
    });
    F.brows = [-0.065, 0.065].map(function (x) {
      var b = bit(0.074, 0.02, sharedBasic(hcol), x, 0.08, 0.133);
      b.userData.x = x;
      return b;
    });
    F.shades = !!f.shades;
    var lip = sharedBasic(f.lips || 0x5a2a24);
    F.mouth = bit(0.06, 0.022, lip, 0, -0.075, 0.132);
    F.corners = [-1, 1].map(function (s) { var k = bit(0.028, 0.02, lip, s * 0.041, -0.075, 0.1322); k.userData.s = s; return k; });
    F.teeth = bit(0.05, 0.01, sharedBasic(0xf6f2ea), 0, -0.07, 0.1336);
    F.teeth.visible = false;
    F.blush = [-0.085, 0.085].map(function (x) { var b = bit(0.05, 0.026, BLUSH, x, -0.035, 0.1334); b.visible = false; return b; });
    m.userData.mouth = F.mouth;
    m.userData.face = F;
    if (f.shades) {
      var s = new THREE.Mesh(sharedBoxGeo(0.28, 0.07, 0.04), sharedBasic(0x0c0a10));
      s.position.set(0, 0.04, 0.135);
      H.add(s);
    }
    if (f.hoops) {
      [-0.14, 0.14].forEach(function (x) {
        var e = new THREE.Mesh(sharedBoxGeo(0.03, 0.07, 0.03), sharedBasic(0xffd24a));
        e.position.set(x, -0.08, 0.02);
        H.add(e);
      });
    }
    // a white suit is a white suit: what is under it is dark
    if (f.shirt === 0xf4f1e8) {
      var v = new THREE.Mesh(sharedBoxGeo(0.14, 0.34, 0.02), sharedLambert(0x2a1830));
      v.position.set(0, 1.28, 0.135);
      m.add(v);
    }
  }

  // How a mood sits on a face and a body: the same moods the portraits
  // have (cast.js). Brows raised (bR, metres) and slanted (bT: + the inner
  // ends up, sorry; − down, cross), the far one cocked higher; the eyes how
  // open; the mouth's corners up or down (mC), how wide, how open shut and
  // how far it opens talking, the teeth, a smirk to one side; a blush; the
  // head hung (+) or up (−) and tipped over; the arms forward (−) and out,
  // and how much they go when the one talking talks.
  var MOOD = {
    neutral:   {},
    warm:      { bR: 0.004, bT: 0.06, eye: 0.85, mC: 0.45, mW: 1.1, tilt: 0.05 },
    happy:     { bR: 0.012, bT: 0.08, eye: 0.5, mC: 0.75, mW: 1.25, open: 1.7, talk: 2.4, teeth: true, tilt: 0.08, nod: -0.04, wave: 1.3 },
    sad:       { bT: 0.42, eye: 0.62, mC: -0.6, mW: 0.85, nod: 0.2, tilt: -0.04, wave: 0.4, ax: 0.04 },
    worried:   { bR: 0.006, bT: 0.34, eye: 0.95, mC: -0.3, mW: 0.85, nod: 0.07, tilt: -0.06, wave: 0.8, ax: -0.12, az: -0.12 },
    scared:    { bR: 0.024, bT: 0.36, eye: 1.4, mC: -0.4, mW: 0.75, open: 1.8, talk: 2.8, nod: -0.06, ax: -0.85, az: -0.08, wave: 0.5 },
    angry:     { bR: -0.014, bT: -0.5, eye: 0.62, mC: -0.5, mW: 1.1, talk: 3.2, teeth: true, nod: 0.1, ax: -0.22, az: 0.1, wave: 1.6 },
    surprised: { bR: 0.034, bT: 0.1, eye: 1.5, mC: 0.05, mW: 0.5, open: 2.8, talk: 3.6, nod: -0.12, ax: -0.5, az: 0.28, wave: 0.8 },
    smug:      { bT: -0.14, cock: 0.024, eye: 0.68, mC: 0.25, smirk: 0.5, mW: 1.05, nod: -0.09, tilt: 0.06, az: 0.16, wave: 0.9 },
    stern:     { bR: -0.008, bT: -0.24, eye: 0.74, mC: -0.15, mW: 1.0, nod: 0.03, wave: 0.7 },
    shy:       { bR: 0.006, bT: 0.18, eye: 0.62, mC: 0.4, mW: 0.75, blush: 1, nod: 0.16, tilt: 0.14, ax: -0.3, az: -0.26, wave: 0.5 }
  };
  var REST3 = { bR: 0, bT: 0, cock: 0, eye: 1, mC: 0, mW: 1, smirk: 0, open: 1, talk: 2.8, blush: 0, nod: 0, tilt: 0, ax: 0, az: 0, wave: 1 };
  // who is how, right now: what the lines have said so far in this scene,
  // or how they are when nothing has (cast.js)
  function moodOf(id) {
    var c = cur, md = c && c.moods[id];
    return md || (GAME.cast.rest ? GAME.cast.rest(id) : 'neutral');
  }
  // the face eased toward its mood, a blink every few seconds, the mouth as
  // open as the mood and the talking say; the head and the hair with it
  function wear(o, dt, talking, flap) {
    var F = o.m.userData.face, J = o.m.userData.joints;
    if (!F) return null;
    var md = MOOD[moodOf(o.id)] || MOOD.neutral, fx = o.fx || (o.fx = {}), e = 1 - Math.exp(-dt * 9);
    for (var k in REST3) {
      var to = md[k] !== undefined ? md[k] : REST3[k];
      fx[k] = fx[k] === undefined ? to : fx[k] + (to - fx[k]) * e;
    }
    o.blinkIn = (o.blinkIn === undefined ? 1 + Math.random() * 3 : o.blinkIn) - dt;
    if (o.blinkIn < -0.12) o.blinkIn = 2.2 + Math.random() * 3.2;
    var shut = o.blinkIn < 0 ? 0.12 : 1;
    F.brows.forEach(function (b) {
      var x = b.userData.x, inner = x < 0 ? 1 : -1;
      b.position.y = 0.08 + fx.bR + (x > 0 ? fx.cock : 0);
      b.rotation.z = inner * (fx.bT + (F.shades ? -0.12 : 0));
    });
    F.eyes.forEach(function (ey) {
      var inner = ey.userData.x < 0 ? 1 : -1;
      ey.scale.set(fx.eye > 1 ? 1 + (fx.eye - 1) * 0.35 : 1, Math.max(0.1, fx.eye * shut), 1);
      ey.rotation.z = inner * fx.bT * 0.35;
      ey.visible = !F.shades;
    });
    // the mouth: a bar, and two corners turned up or down off its ends
    var w = 0.06 * fx.mW, open = fx.open + (talking && flap ? fx.talk - 1 : 0);
    F.mouth.scale.set(fx.mW, open, 1);
    F.corners.forEach(function (kn) {
      // (a narrow mouth's corners come in with it: an O, not a cross)
      var s = kn.userData.s, cv = fx.mC + s * fx.smirk * 0.5, kw = Math.min(1, fx.mW * 1.15), narrow = Math.max(0, 1 - fx.mW) * 0.9;
      kn.scale.set(kw, 1 + (open - 1) * (0.35 + narrow), 1);
      kn.position.x = s * (w / 2 + 0.014 * kw - 0.003);
      kn.position.y = -0.075 + cv * 0.012;
      kn.rotation.z = s * cv * 0.75;
    });
    F.teeth.visible = !!md.teeth && open > 1.5;
    F.teeth.scale.x = fx.mW * 0.9;
    F.teeth.position.y = -0.075 + 0.011 * open - 0.006;
    F.blush.forEach(function (b) { b.visible = fx.blush > 0.15; b.scale.set(fx.blush, fx.blush, 1); });
    var nod = fx.nod + (talking ? Math.sin(cur.t * 5.3 + o.side) * 0.025 : 0), tilt = fx.tilt * (o.side < 0 ? 1 : -1);
    J.head.rotation.set(nod, 0, tilt);
    if (o.m.userData.hair) o.m.userData.hair.rotation.set(nod, 0, tilt);
    return fx;
  }

  function figure(id) {
    if (id === 'you') return double();
    if (figs[id]) return figs[id];
    var f = GAME.cast.fig(id);
    if (!f) return null;
    var m = GAME.peds.buildPedMesh({ look: { shirt: f.shirt, pants: f.pants, skin: f.skin, hair: f.hair, hairCol: f.hairCol } });
    dress(m, f);
    figs[id] = m;
    return m;
  }
  // you, as you are dressed today (shops.js): a stand-in, so the real you
  // can stay in the car at the ring while the scene is somewhere else
  function double() {
    var p = P(), j = p.mesh && p.mesh.userData.joints, o = (GAME.prefs && GAME.prefs.outfit) || {};
    if (!j) return null;
    var hm = p.hairMesh && p.hairMesh.children[0];
    var look = { shirt: j.torso.material.color.getHex(), pants: j.legL.children[0].material.color.getHex(),
      skin: j.head.material.color.getHex(), hair: o.hairStyle || 'crew', hairCol: hm ? hm.material.color.getHex() : 0x4a2c18 };
    var m = GAME.peds.buildPedMesh({ look: look });
    dress(m, look);
    return m;
  }

  // ---------- playing one ----------
  // Starts the scene and returns true, then calls done() when it is over —
  // or returns false at once (switched off, nothing to say) and calls
  // nothing, so a caller can run on as it always did.
  function play(script, done) {
    var s = normal(script);
    if (!enabled || !s || cur || !GAME.started || P().state !== 'alive') return false;
    cur = { s: s, shot: -1, line: -1, t: 0, done: done || null, fov: GAME.cameraObj.fov, playerVis: P().mesh.visible,
      on: [], at: null, typed: 0, hold: 0, after: 0, mouth: 0, lineT: 0, cam: null, faces: {}, moods: {} };
    played++;
    GAME.sceneOpen = true;
    // (nobody's last words from the car go on after it: hud.js)
    if (GAME.hud.hush) GAME.hud.hush();
    if (GAME.hud.cine) GAME.hud.cine(true, function () { advance(); });
    var sk = $('cine-skip');
    if (sk) {
      sk.textContent = GAME.isTouch ? 'TAP · NEXT     SKIP ⏭' : 'SPACE · NEXT     ESC · SKIP';
      sk.onpointerdown = function (e) { e.preventDefault(); e.stopPropagation(); skip(); };
    }
    var sub = $('scene-sub');
    if (sub) sub.classList.remove('on');
    if (GAME.releasePointer) GAME.releasePointer();
    if (GAME.syncOverlayMusic) GAME.syncOverlayMusic();
    if (GAME.track) GAME.track('scene-' + (s.id || 'untitled'));
    // (straight onto the first shot, the camera put there before the frame
    // is drawn: nothing of the game shows first)
    if (s.cold) {
      cutTo(0);
      var sh0 = s.shots[0];
      if (sh0.act) sh0.act(0, 0, figOf);
      shoot();
    }
    return true;
  }

  function cutTo(n) {
    var c = cur, sh = c.s.shots[n];
    clearStage();
    c.shot = n; c.line = -1; c.shotT0 = c.t;
    c.at = sh.set ? stage(sh.set) : null;
    // You are where you are. A shot with you in it at a place of its own —
    // Lola's lock-up, the Neon Tide — when you are nowhere near it is a
    // call: the lines over the street where you stand, the way a shot with
    // no set plays. It cut you to her door from the far side of the island
    // (a job starting on Isla Verde), stood you there for the talk, and put
    // you back. Somebody else's place with you not in it (Rico on his quay)
    // is still a cut away, and so is a shot made for where it is: a camera
    // of its own, something happening in it, a set that is a spot of its own.
    var mine = (sh.cast || []).indexOf('you') >= 0;
    if (c.at && mine && typeof sh.set === 'string' && sh.set !== 'here' && !sh.view && !sh.act && !sh.side && !c.s.cold) {
      var f = GAME.focus();
      if (U.dist2(f.x, f.z, c.at.x, c.at.z) > AWAY * AWAY) c.at = null;
    }
    // (on the phone: no set, or you in it and not there — 📞 by the name)
    c.call = !c.at && !sh.view && (!sh.set || mine);
    if (c.at) {
      var at = c.at, rx = at.nz, rz = -at.nx;      // the camera's right, along the ground
      // Two face to face; three in a row, the one in the middle to the
      // camera and the two either side turned in to them — so a scene with
      // three people in it is one shot, and nobody swaps places with anybody
      // on the cut (the Señora and Teo took turns on the same mark).
      var nCast = (sh.cast || []).length, three = nCast > 2, gap = three ? 1.15 : 0.8;
      var sd = sh.side;
      (sh.cast || []).forEach(function (id, i) {
        var m = figure(id);
        if (!m) return;
        var side = three ? i - 1 : i ? 1 : -1, x = at.x + rx * gap * side, z = at.z + rz * gap * side;
        // (shoulder to shoulder, both looking out the same way: the first
        // on the side the figures' own +x points away from)
        if (sd) { var ql = Math.hypot(sd.fx, sd.fz) || 1, qx = sd.fz / ql, qz = -sd.fx / ql; x = at.x + qx * 0.46 * side; z = at.z + qz * 0.46 * side; }
        var y = GAME.city.groundY(x, z);
        m.position.set(x, y, z);
        // facing the other one, cheated a little toward the camera
        var fx = -rx * side + at.nx * 0.85, fz = -rz * side + at.nz * 0.85;
        if (sd) { fx = sd.fx; fz = sd.fz; }
        m.rotation.set(0, Math.atan2(fx, fz), 0);
        var J = m.userData.joints;
        J.armL.rotation.set(0, 0, 0); J.armR.rotation.set(0, 0, 0); J.legL.rotation.set(0, 0, 0); J.legR.rotation.set(0, 0, 0);
        m.visible = true;
        GAME.scene.add(m);
        c.on.push({ id: id, m: m, x: x, y: y, z: z, side: side });
      });
      if (c.on.some(function (o) { return o.id === 'you'; })) P().mesh.visible = false;
    }
    c.props = sh.props ? (sh.props() || []) : [];
    c.props.forEach(function (pm) { GAME.scene.add(pm); });
    // (how they stand when the shot opens, if not how they were left)
    if (sh.moods) for (var mk in sh.moods) c.moods[mk] = sh.moods[mk];
    // (a shot can hold its first line back while something happens in it)
    c.wait = sh.delay || 0;
    if (c.wait > 0) {
      c.who = null; c.text = ''; c.typed = 0;
      var sub = $('scene-sub');
      if (sub) sub.classList.remove('on');
      return;
    }
    nextLine();
  }
  // the last line of a shot with something still happening in it stays up
  // until it has happened
  function holding() {
    var c = cur, sh = c.s.shots[c.shot];
    return !!(sh.minT && c.line === sh.lines.length - 1 && c.t - c.shotT0 < sh.minT);
  }
  function clearStage() {
    var c = cur;
    for (var i = 0; i < c.on.length; i++) { GAME.scene.remove(c.on[i].m); c.on[i].m.userData.talk = c.on[i].m.userData.flap = false; }
    c.on = [];
    (c.props || []).forEach(function (pm) { GAME.scene.remove(pm); });
    c.props = [];
    P().mesh.visible = c.playerVis;
  }
  function who(id) { for (var i = 0; i < cur.on.length; i++) if (cur.on[i].id === id) return cur.on[i]; return null; }
  function figOf(id) { var o = cur ? who(id) : null; return o ? o.m : null; }

  function nextLine() {
    var c = cur, sh = c.s.shots[c.shot];
    c.line++;
    if (c.line >= sh.lines.length) {
      if (c.shot + 1 < c.s.shots.length) {
        // a dip to black, and the next shot comes up out of it
        if (sh.fadeOut) {
          c.fadeT = sh.fadeOut; c.faded = true;
          if (GAME.hud.fadeSet) GAME.hud.fadeSet(1, sh.fadeOut * 0.85);
          return;
        }
        cutTo(c.shot + 1);
        return;
      }
      end(false);
      return;
    }
    var ln = sh.lines[c.line];
    c.who = ln[0]; c.text = String(ln[1]);
    // [who, line, how they say it, { how the others take it }]: a mood
    // holds until a line says otherwise, for the rest of the scene
    if (ln[2]) c.moods[c.who] = ln[2];
    if (ln[3]) for (var rk in ln[3]) c.moods[rk] = ln[3][rk];
    c.typed = 0; c.hold = 0; c.after = 0; c.lineT = 0; c.blips = 0;
    // the first line of a shot is the two of them; then over the listener's
    // shoulder onto whoever is talking, and back out every third line (every
    // other one with three of them, so nobody is out of the picture long)
    var wide = c.on.length > 2 ? c.line % 2 === 0 : c.line % 3 === 2;
    c.cam = c.line === 0 || wide || !who(c.who) || c.on.length < 2 ? 'two' : 'ots';
    var face = $('scene-face'), name = $('scene-name'), sub = $('scene-sub');
    if (face) {
      var fk = c.who + '|' + moodOf(c.who);
      if (!c.faces[fk]) c.faces[fk] = GAME.cast.portrait(c.who, moodOf(c.who));
      face.innerHTML = c.faces[fk];
    }
    if (name) { name.textContent = (c.call ? '📞 ' : '') + (GAME.cast.name(c.who) || String(c.who).toUpperCase()); name.style.color = GAME.cast.color(c.who); }
    if (sub) { sub.classList.add('on'); sub.style.borderColor = GAME.cast.color(c.who); }
    showText();
  }
  function showText() {
    var t = $('scene-text');
    if (t) t.textContent = cur.text.slice(0, Math.floor(cur.typed));
  }
  // how long a finished line stays up to be read
  function readFor(text) { return 1.0 + text.length * 0.02; }

  function advance() {
    var c = cur;
    if (!c || c.shot < 0) return false;
    if (c.wait > 0 || c.fadeT > 0) return true;   // nothing said yet, or on the way out
    if (c.lineT < 0.15) return true;       // the press that brought this line on
    if (c.typed < c.text.length) { c.typed = c.text.length; c.after = readFor(c.text); showText(); return true; }
    if (holding()) return true;            // (what is happening has not happened yet)
    nextLine();
    return true;
  }
  function skip() { if (cur) end(true); return true; }

  function end(skipped) {
    var c = cur;
    if (!c) return;
    clearStage();
    cur = null;
    GAME.sceneOpen = false;
    GAME.cast.hush();
    if (c.faded && GAME.hud.fadeSet) GAME.hud.fadeSet(0, 0.4);
    var cam = GAME.cameraObj;
    if (cam.fov !== c.fov) { cam.fov = c.fov; cam.updateProjectionMatrix(); }
    var sub = $('scene-sub');
    if (sub) sub.classList.remove('on');
    var sk = $('cine-skip');
    if (sk) sk.onpointerdown = null;
    if (GAME.hud.cine) GAME.hud.cine(false);
    if (GAME.syncOverlayMusic) GAME.syncOverlayMusic();
    if (GAME.regainPointer) GAME.regainPointer();
    if (GAME.track && skipped) GAME.track('scene-skipped');
    if (c.done) c.done(!!skipped);
  }

  // ---------- each tick (main.js, in place of the world's) ----------
  var PAUSE = { '.': 0.24, '!': 0.24, '?': 0.24, '—': 0.2, ',': 0.1, ';': 0.12, ':': 0.12 };
  function update(dt) {
    var c = cur;
    if (!c) return;
    c.t += dt;
    if (c.shot < 0) { if (c.t >= OPEN) cutTo(0); return; }
    c.lineT += dt;
    var shN = c.s.shots[c.shot];
    if (shN.act) shN.act(dt, c.t - c.shotT0, figOf);
    // on the way out to black: the shot plays on under it, then the cut
    if (c.fadeT > 0) {
      c.fadeT -= dt;
      pose(dt); shoot();
      if (c.fadeT <= 0) {
        c.fadeT = 0;
        cutTo(c.shot + 1);
        if (GAME.hud.fadeSet) GAME.hud.fadeSet(0, 0.6);
        if (cur) shoot();
      }
      return;
    }
    // a shot holding its first line back
    if (c.wait > 0) {
      c.wait -= dt;
      pose(dt); shoot();
      if (c.wait <= 0) { c.wait = 0; nextLine(); }
      return;
    }
    var v = GAME.cast.voice(c.who) || { cps: 34 };
    // the typewriter, a letter at a time, catching its breath at stops
    if (c.typed < c.text.length) {
      if (c.hold > 0) c.hold -= dt;
      else {
        var before = Math.floor(c.typed);
        c.typed = Math.min(c.text.length, c.typed + v.cps * dt);
        for (var i = before; i < Math.floor(c.typed); i++) {
          var ch = c.text.charAt(i);
          if (/[A-Za-z]/.test(ch) && (c.blips++ % 2 === 0)) {
            if (GAME.audio && GAME.audio.babble) GAME.audio.babble(v, ch);
            c.mouth = 0.075;
          }
          if (PAUSE[ch] && i < c.text.length - 1) { c.hold = PAUSE[ch]; c.typed = i + 1; break; }
        }
        showText();
        if (c.typed >= c.text.length) c.after = readFor(c.text);
      }
    } else {
      c.after -= dt;
      // (the last line of a shot that has something still happening in it
      // stays up until it has happened)
      if (c.after <= 0 && !holding()) { nextLine(); if (!cur) return; if (c.fadeT > 0) return; }
    }
    c.mouth -= dt;
    var face = $('scene-face');
    if (face) face.classList.toggle('talk', c.mouth > 0);
    pose(dt);
    shoot();
  }

  // the one talking talks with their hands; everybody breathes; and each
  // of them wears how they feel (wear, above) — with their arms too, up in
  // surprise or in front of them shy, more in it angry, hardly at all sad.
  // (A shot's act can have somebody talk with no line on the screen:
  // userData.talk, and userData.flap for the mouth — strangers.js.)
  function pose(dt) {
    var c = cur, sh = c.shot >= 0 ? c.s.shots[c.shot] : null, hands = !!(sh && sh.hands);
    dt = dt || 1 / 60;
    for (var i = 0; i < c.on.length; i++) {
      var o = c.on[i], u = o.m.userData, J = u.joints, byLine = o.id === c.who && c.typed < c.text.length;
      var talking = !hands && (byLine || !!u.talk), flap = byLine ? c.mouth > 0 : !!u.flap;
      var fx = wear(o, dt, talking || (byLine && hands), flap) || REST3;
      // hand in hand: the inner arm out to the other's (the first's right,
      // the second's left, by the figure's own sides), the other one down
      if (hands) { var inner = o.side < 0 ? J.armR : J.armL; inner.rotation.z = (o.side < 0 ? 1 : -1) * 0.3; inner.rotation.x = -0.08; }
      var k = c.t * 3.1 + i * 1.7, wv = fx.wave, ax = hands ? 0 : fx.ax, az = hands ? 0 : fx.az;
      J.armR.rotation.x += ((talking ? -0.35 * wv - 0.3 * wv * Math.abs(Math.sin(k)) : 0) + ax - J.armR.rotation.x) * 0.15;
      J.armL.rotation.x += ((talking ? -0.12 * wv - 0.12 * wv * Math.abs(Math.sin(k * 0.7)) : 0) + ax - J.armL.rotation.x) * 0.15;
      if (!hands) {
        J.armR.rotation.z += (az - J.armR.rotation.z) * 0.15;
        J.armL.rotation.z += (-az - J.armL.rotation.z) * 0.15;
      }
      J.torso.position.y = 1.12 + Math.sin(c.t * 1.6 + i) * 0.006;
    }
  }

  // the camera: the two-shot creeping in, or over a shoulder
  function shoot() {
    var c = cur, at = c.at, sh = c.s.shots[c.shot];
    if (sh.view) {
      var v = sh.view(c.t - c.shotT0), vc = GAME.cameraObj;
      vc.position.set(v.pos.x, v.pos.y, v.pos.z);
      vc.lookAt(v.look.x, v.look.y, v.look.z);
      var vf = v.fov || 45;
      if (vc.fov !== vf) { vc.fov = vf; vc.updateProjectionMatrix(); }
      return;
    }
    if (!at) return;
    var cam = GAME.cameraObj, k = Math.min(1, c.lineT / 6), y = at.y;
    var fov = 38;
    if (c.cam === 'ots') {
      var sp = who(c.who), ls = null, lsd = 1e9;
      // (over the shoulder of whoever stands nearest the one talking)
      for (var i = 0; i < c.on.length; i++) {
        if (c.on[i] === sp || !sp) continue;
        var ld = U.dist2(c.on[i].x, c.on[i].z, sp.x, sp.z);
        if (ld < lsd) { lsd = ld; ls = c.on[i]; }
      }
      if (sp && ls) {
        var bx = ls.x - sp.x, bz = ls.z - sp.z, bl = Math.hypot(bx, bz) || 1;
        bx /= bl; bz /= bl;
        var d = 1.75 - 0.15 * k;
        cam.position.set(ls.x + bx * d + at.nx * 0.95, ls.y + 1.72, ls.z + bz * d + at.nz * 0.95);
        cam.lookAt(sp.x - bx * 0.25, sp.y + 1.45, sp.z - bz * 0.25);
        fov = 30;
      }
    } else {
      var dd = (c.on.length > 2 ? 7.0 : 5.6) - 0.5 * k;
      cam.position.set(at.x + at.nx * dd, y + 1.45, at.z + at.nz * dd);
      cam.lookAt(at.x, y + 1.5, at.z);
    }
    if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
  }

  // ---------- the keys (main.js hands them over while one plays) ----------
  function key(code) {
    if (!cur) return false;
    if (code === 'Space' || code === 'Enter' || code === 'KeyF' || code === 'KeyE' || code === 'NumpadEnter') return advance();
    if (code === 'Escape' || code === 'Backspace' || code === 'KeyX') return skip();
    return false;
  }

  return {
    play: play,
    update: update,
    key: key,
    advance: advance,
    skip: skip,
    get enabled() { return enabled; },
    set enabled(v) { enabled = !!v; },
    get active() { return !!cur; },
    // headless: what is being said, how far it has typed, where it is
    get line() { return cur && cur.shot >= 0 ? { who: cur.who, text: cur.text, shown: cur.text.slice(0, Math.floor(cur.typed)), shot: cur.shot, cam: cur.cam, mood: cur.who ? moodOf(cur.who) : null } : null; },
    get on() { return cur ? cur.on.map(function (o) { return o.id; }) : []; },
    // (headless) whether this shot is on a set, or on the phone
    get call() { return !!(cur && cur.shot >= 0 && cur.call); },
    get staged() { return !!(cur && cur.at); },
    // (headless) how each of them is, and the figure standing in for one
    get moods() { var r = {}; if (cur) cur.on.forEach(function (o) { r[o.id] = moodOf(o.id); }); if (cur && cur.who) r[cur.who] = moodOf(cur.who); return r; },
    mood: function (id) { return moodOf(id); },
    fig: function (id) { return figOf(id); },
    moodNames: function () { return Object.keys(MOOD); },
    get played() { return played; },
    stage: stage
  };
})();
