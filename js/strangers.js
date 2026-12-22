// Strangers with a favour to ask. Six people round the mainland, each where
// you can find them — a ? over their head, and on the radar once you are
// near — with one odd job apiece: a salesman late for a plane, a wife who
// wants a car followed, a kid whose bike has been taken, an old lady's lost
// dog, a crew whose driver never showed, and a nervous man with a date.
// And six more on Isla Verde, once the bridges are open — a photographer, an
// astronomer, the ice cream factory, a fisherman's lost brother, a film star
// with a photographer on her tail, and a man owed money down at the port.
//
// Walk up (or pull up) and they ask — face to face, the way Lola's jobs
// open (scenes.js). A favour runs like a job: a title, an objective, a route
// on the map; X twice walks away from it. Done is done — they thank you,
// face to face again, and go about their business: out of your car and off
// up the street, through the door they were making for, or away on what you
// brought back. Nobody blinks out of the street in front of you. Lola keeps
// the tally.
GAME.strangers = (function () {
  var NEAR_R = 120, KEEP_R = 170, TALK_R = 4.5, CAR_TALK_R = 8;
  var people = null;        // { def, at, ped, mark, asked }
  var job = null;           // the favour under way
  var routeT = 0, route = null, ring = null, abandonAsk = 0;
  var leavers = [];         // a dog at its owner's heel, or running off
  // (the regression suite stands them down, the way it pins the CITY knob)
  var enabled = true;

  function P() { return GAME.player; }
  function prefs() { GAME.prefs = GAME.prefs || {}; return GAME.prefs; }
  function done(id) { var s = prefs().strangers || {}; return !!s[id]; }
  // (Lola's evening off is the story's, not a favour: nobody counts her)
  function counted(d) { return !d.story; }
  function doneCount() { var n = 0; for (var i = 0; i < DEFS.length; i++) if (counted(DEFS[i]) && done(DEFS[i].id)) n++; return n; }
  // the island's six are there once the bridges are
  // (and in the story, nobody asks a favour of somebody who has not done
  // their first job yet: they are about once BEACH RUN is passed)
  function avail(d) {
    // AFTER HOURS: out when it is what the story is waiting on, and only then
    if (d.story) return !!(GAME.story && GAME.story.enabled && GAME.story.next() === d.story);
    if (GAME.firstDay()) return false;
    return !d.isla || !!(GAME.isla && GAME.isla.isOpen());
  }
  function reachable() { var n = 0; for (var i = 0; i < DEFS.length; i++) if (counted(DEFS[i]) && avail(DEFS[i])) n++; return n; }
  // Each of them keeps their own hours (DEFS: from, to on the town clock,
  // to not included, round midnight if it comes first): the salesman with a
  // plane to catch is out in the morning, the stargazer at night. Out of
  // them their spot is empty, and anyone stood on it as their hours end
  // walks off. A favour done is done: that one never asks again.
  function hourNow() { return (((GAME.dayPhase || 0) % 1) + 1) % 1 * 24; }
  var allHours = false;   // (headless: the suites meet them at any hour)
  function onHours(d) {
    if (allHours || !d.hours) return true;
    // (with the clock pinned, Lola does not keep you waiting for a day that never comes)
    if (d.story && GAME.timeMode && GAME.timeMode !== 'auto') return true;
    var h = hourNow(), a = d.hours[0], b = d.hours[1];
    return a <= b ? h >= a && h < b : h >= a || h < b;
  }
  function hoursText(d) {
    var f = function (h) { h = h % 24; return h === 0 ? 'midnight' : h === 12 ? 'noon' : h < 12 ? h + 'am' : (h - 12) + 'pm'; };
    return f(d.hours[0]) + '–' + f(d.hours[1]);
  }
  function onIsla(x, z) { return !!(GAME.isla && GAME.isla.contains(x, z)); }
  function say(t, s) { GAME.hud.message(t, s || 3.5); }
  function dist(a, x, z) { return Math.sqrt(U.dist2(a.x, a.z, x, z)); }
  function land(car) { return !!car && !car.dead && !car.spec.boat && !car.spec.heli && !car.spec.plane; }
  function inLand() { var p = P(); return p.inCar && land(p.car) ? p.car : null; }

  // ---------- places ----------
  // A pavement spot near (x, z): off the nearest road, clear of anything solid.
  function pavement(x, z) {
    var C = GAME.city, rp = C.nearestRoadPoint(x, z);
    // a corner first: if this stretch is a crossing, step along the road
    // until it is not
    for (var w = 0; w < 6; w++) {
      var tryAt = pavementAt(rp);
      if (tryAt) return tryAt;
      var hh = roadHeading(rp);
      rp = C.nearestRoadPoint(rp.x + Math.sin(hh) * 14, rp.z + Math.cos(hh) * 14);
    }
    var h0 = roadHeading(rp);
    return { x: rp.x + Math.cos(h0) * 7.8, z: rp.z - Math.sin(h0) * 7.8 };
  }
  function pavementAt(rp) {
    var C = GAME.city;
    var h = rp.axis === 'z' ? 0 : rp.axis === 'x' ? Math.PI / 2 : rp.heading || 0;
    var sx = Math.cos(h), sz = -Math.sin(h);
    var sides = [1, -1], offs = [7.8, 8.6, 7];
    for (var i = 0; i < 2; i++) for (var k = 0; k < offs.length; k++) {
      var px = rp.x + sx * offs[k] * sides[i], pz = rp.z + sz * offs[k] * sides[i];
      if (C.isInWater(px, pz) || C.inAirport(px, pz)) continue;
      // (off every road, not only this one: a corner has a cross street)
      var rq = C.nearestRoadPoint(px, pz);
      if (U.dist2(rq.x, rq.z, px, pz) < 6.6 * 6.6) continue;
      var r = GAME.resolveCircle(px, pz, 0.5);
      if (Math.abs(r.x - px) + Math.abs(r.z - pz) < 0.05) return { x: px, z: pz };
    }
    return null;
  }
  // a road point some way off, on the mainland, for a job to send you to
  function roadAway(from, r0, r1) {
    var C = GAME.city;
    for (var t = 0; t < 30; t++) {
      var a = Math.random() * Math.PI * 2, r = U.randRange(Math.random, r0, r1);
      var rp = C.nearestRoadPoint(from.x + Math.cos(a) * r, from.z + Math.sin(a) * r);
      if (!rp || rp.kind === 'local' || C.isInWater(rp.x, rp.z) || C.inAirport(rp.x, rp.z)) continue;
      // (on the same island as wherever it is from)
      if (onIsla(rp.x, rp.z) !== onIsla(from.x, from.z)) continue;
      var d = dist(from, rp.x, rp.z);
      if (d < r0 * 0.75 || d > r1 * 1.25) continue;
      return rp;
    }
    return null;
  }
  function roadHeading(rp) { return rp.axis === 'net' ? rp.heading : rp.axis === 'z' ? 0 : Math.PI / 2; }

  // ---------- the six ----------
  var LOOK = {
    ray: { shirt: 0xf0f0e8, pants: 0x2a2a34, skin: 0xeac8a8, hair: 'crew', hairCol: 0x5a3c22 },
    dani: { shirt: 0xf7a8c4, pants: 0xd8d0c0, skin: 0xc89878, hair: 'ponytail', hairCol: 0x1c1a18 },
    tito: { shirt: 0x9fe8d8, pants: 0x3a4a68, skin: 0x8a6848, hair: 'afro', hairCol: 0x1c1a18 },
    rosa: { shirt: 0x8a6ae8, pants: 0x684a3a, skin: 0xf0d8c0, hair: 'pompadour', hairCol: 0x8a8a90 },
    vince: { shirt: 0x2a2a34, pants: 0x2a2a34, skin: 0xeac8a8, hair: 'flattop', hairCol: 0x2e2018 },
    marco: { shirt: 0xf9d99a, pants: 0x3a4a68, skin: 0x6a4c34, hair: 'pompadour', hairCol: 0x1c1a18 },
    nina: { shirt: 0x60c890, pants: 0xd8d0c0, skin: 0xeac8a8, hair: 'ponytail', hairCol: 0xd8b86a },
    sal: { shirt: 0xf0f0e8, pants: 0x684a3a, skin: 0xc89878, hair: 'crew', hairCol: 0x8a8a90 },
    cookie: { shirt: 0xf7a8c4, pants: 0xf0f0e8, skin: 0x8a6848, hair: 'afro', hairCol: 0x2e2018 },
    gus: { shirt: 0x8fd0f0, pants: 0x3a4a68, skin: 0x6a4c34, hair: 'crew', hairCol: 0x1c1a18 },
    lupe: { shirt: 0xe86a8a, pants: 0x2a2a34, skin: 0xc89878, hair: 'ponytail', hairCol: 0x1c1a18 },
    walt: { shirt: 0x9fe8d8, pants: 0x684a3a, skin: 0xf0d8c0, hair: 'flattop', hairCol: 0x8a8a90 },
    lola: { shirt: 0xff4fa3, pants: 0xf2eee4, skin: 0xc8916a, hair: 'afro', hairCol: 0x24160f }
  };
  // The body is the portrait. Each stranger was drawn twice — a portrait for
  // the talking-head card (cast.js) and a body for the street and the scenes
  // (above) — and the two had drifted: Marco and Nina, Cookie and Gus wore
  // each other's skin, and a stranger asked you a favour in one tone and
  // thanked you on the phone in another. Skin, hair colour and shirt now come
  // from the portrait; the style is the nearest the street has.
  var HAIR3D = { short: 'crew', slick: 'crew', pomp: 'pompadour', bob: 'ponytail', cap: 'afro', bun: 'pompadour',
    mullet: 'mullet', curly: 'afro', bald: 'buzz', paper: 'crew', beanie: 'crew', long: 'ponytail', big: 'afro' };
  function hexOf(c) { return typeof c === 'string' ? parseInt(c.replace('#', ''), 16) : c; }
  (function matchPortraits() {
    if (!GAME.cast || !GAME.cast.face) return;
    for (var id in LOOK) {
      var f = GAME.cast.face(id), L = LOOK[id];
      if (!f) continue;
      L.skin = hexOf(f.skin);
      if (f.hairCol) L.hairCol = hexOf(f.hairCol);
      if (f.col) L.shirt = hexOf(f.col);
      if (HAIR3D[f.hair]) L.hair = HAIR3D[f.hair];
    }
  })();
  var DEFS = [
    { id: 'ray', hours: [6, 11], who: 'RAY', title: 'AIRPORT RUSH', pay: 400, where: [262, -40],
      ask: 'My flight leaves in a couple of minutes and the cab never came. The airport — please! It\'s worth your while.',
      begin: rayBegin, step: rayStep },
    { id: 'dani', hours: [18, 23], who: 'DANI', title: 'FOLLOW THAT CAR', pay: 350, where: [60, -205],
      ask: 'My husband says he\'s working late. That\'s his car — the white one. Follow him, and for God\'s sake don\'t let him see you.',
      begin: daniBegin, step: daniStep },
    { id: 'tito', hours: [14, 19], who: 'TITO', title: 'STOLEN BIKE', pay: 300, where: [-250, 150],
      ask: 'Some creep just took my bike — the red one! There he goes! Get it back for me? Please?',
      begin: titoBegin, step: titoStep },
    { id: 'rosa', hours: [7, 12], who: 'MRS. ALBESCU', title: 'BISCUIT', pay: 200, where: [-150, -300],
      ask: 'Have you seen my Biscuit? Little brown dog, this high. He slipped his lead and ran off. He\'ll come to anybody kind.',
      begin: rosaBegin, step: rosaStep },
    { id: 'vince', hours: [10, 15], who: 'VINCE', title: 'THE NO-SHOW', pay: 1200, where: [150, 250],
      ask: 'Our driver never showed, and the job\'s on. The bank\'s round the corner. Wait outside with the engine running, then get us out of there.',
      begin: vinceBegin, step: vinceStep },
    { id: 'marco', hours: [19, 24], who: 'MARCO', title: 'A DATE IN STYLE', pay: 500, where: [340, 160],
      ask: 'I\'ve a date with the girl of my dreams and my car\'s in the shop. Pick her up in something classy — a limo, something fast — and get her to the casino. Gently.',
      begin: marcoBegin, step: marcoStep },
    // Isla Verde, once the bridges are open: placed off its own landmarks
    { id: 'nina', hours: [16, 20], who: 'NINA', title: 'THE LIGHTHOUSE SHOT', pay: 450, isla: true, near: function (I) { return [I.lighthouse.x - 70, I.lighthouse.z - 40]; },
      ask: 'I\'m on assignment for a travel magazine and my camera\'s just died on me. You\'ve got one? Get me the lighthouse — the whole tower, in the frame. I\'ll buy it off you.',
      begin: ninaBegin, step: ninaStep },
    { id: 'sal', hours: [20, 2], who: 'SAL', title: 'STARGAZER', pay: 500, isla: true, near: function (I) { return [I.police.x + 30, I.police.z + 40]; },
      ask: 'Forty years I\'ve waited for this comet and my bus broke down. The observatory, up the hill — it\'s low in the sky and sinking. Please.',
      begin: salBegin, step: salStep },
    { id: 'cookie', hours: [11, 16], who: 'COOKIE', title: 'MELTDOWN', pay: 400, isla: true, near: function (I) { return [I.factory.x - 40, I.factory.z - 30]; },
      ask: 'The freezer van\'s dead and there\'s a beach full of kids at the cove waiting on this cooler. Get it there before it\'s soup — and gently, it\'s packed in ice.',
      begin: cookieBegin, step: cookieStep },
    { id: 'gus', hours: [8, 14], who: 'GUS', title: 'MAN OVERBOARD', pay: 550, isla: true, near: function (I) { return [I.marina.x + 10, I.marina.z - 45]; },
      ask: 'My brother took the dinghy out and the engine\'s quit on him — he\'s drifting out past the point. Take a boat off the jetty and bring him in?',
      begin: gusBegin, step: gusStep },
    { id: 'lupe', hours: [13, 18], who: 'LUPE', title: 'NO PICTURES', pay: 600, isla: true, near: function (I) { return [I.hospital.x - 40, I.hospital.z + 30]; },
      ask: 'Don\'t look — that man with the camera has been on me since the marina. I\'m supposed to be on a set in Hollywood, not here. Drive me somewhere and lose him.',
      begin: lupeBegin, step: lupeStep },
    { id: 'walt', hours: [9, 14], who: 'WALT', title: 'WHAT HE OWES', pay: 450, isla: true, near: function (I) { return [I.container.x - 20, I.container.z + 55]; },
      ask: 'A fella down at the container yard has owed me for a boat engine since spring. He\'ll run when he sees you coming. Bring me back my money.',
      begin: waltBegin, step: waltStep },
    // AFTER HOURS — the last of the story (story.js), not a favour: Lola, off
    // the switchboard, outside her lock-up from one till five; the pin on her
    // map, the lighthouse on the island's south-west point, before the sun
    // goes down; and the sunset, and the credits (credits.js)
    { id: 'lola', story: 'afterhours', hours: [13, 17], who: 'LOLA', title: 'AFTER HOURS', pay: 0, spot: lolaSpot,
      ask: 'The lighthouse on Isla Verde, before the sun goes down. You promised.',
      pitch: function () { return [['lola', 'You came.', 'happy'], ['you', 'You said one till five.', 'warm'],
        ['lola', 'First afternoon off I can remember. Nobody can page me — I\'d have to page myself.', 'happy'],
        ['lola', 'You promised me a lighthouse. The pin on my map. Before the sun goes down.', 'shy']]; },
      yes: '✓ GET IN', no: '✗ NOT YET',
      begin: lolaBegin, step: lolaStep, finale: lolaFinale }
  ];
  function def(id) { for (var i = 0; i < DEFS.length; i++) if (DEFS[i].id === id) return DEFS[i]; return null; }

  // Marco's date, and the two Vince brought along
  var GINA = { shirt: 0xe86a8a, pants: 0x2a2a34, skin: 0xc89878, hair: 'ponytail', hairCol: 0xa8482a };
  var CREW = [{ shirt: 0x3a3a46, pants: 0x2a2a34, skin: 0xc89878, hair: 'crew', hairCol: 0x1c1a18 },
    { shirt: 0x4a3a2a, pants: 0x2a2a34, skin: 0x8a6848, hair: 'mullet', hairCol: 0x2e2018 }];
  // the two who are nowhere near you when it is done: they ring
  var PHONE = { dani: true, nina: true };
  // what they say when it is done
  var THANKS = {
    ray: function () { return [['ray', 'The airport — with time to spare! I don\'t believe it.', 'happy'], ['you', 'Go on. Run.', 'happy'], ['ray', 'For the ride. And the driving — don\'t ever change.']]; },
    dani: function (j, line) {
      return /motel/i.test(line || '')
        ? [['dani', 'Well? Where did he go?'], ['you', 'A motel. Off the boulevard.'], ['dani', 'Of course it\'s a motel. ... Thank you. Really. I\'ll wire you the money.', 'sad']]
        : [['dani', 'Well? Where did he go?'], ['you', 'Round in circles, mostly. Nowhere.', 'smug'], ['dani', 'Nowhere. Well — that\'s a relief. I think. I\'ll wire you the money.', 'warm']];
    },
    tito: function () { return [['tito', 'My bike! Not a scratch on her — well, hardly.', 'happy'], ['you', 'That creep won\'t be taking anything else today.', 'smug'], ['tito', 'You\'re the best, man. Here — and I\'m buying a better lock.']]; },
    rosa: function () { return [['rosa', 'Biscuit! Oh, you naughty, naughty boy.', 'happy'], ['rosa', 'Thank you, dear. No, I insist — he\'d have been halfway to the harbour by now.', 'warm']]; },
    vince: function () { return [['vince', 'Clean as a whistle. You drive like you were born behind the wheel.', 'happy'], ['you', 'Just don\'t ask me again.', 'stern'], ['vince', 'Your cut. Same time next year?', 'smug']]; },
    marco: function () { return [['marco', 'There she is. Gina, you look — wow.', 'surprised'], ['marco', 'And you: not a scratch, right on time. I owe you one, friend.', 'happy']]; },
    nina: function () { return [['nina', 'I\'m looking at it now — the whole tower, the light just right.', 'happy'], ['nina', 'That\'s the cover. The money\'s yours. If you ever want a job, call the magazine.']]; },
    sal: function () { return [['sal', 'Look — there! Just over the ridge. Forty years.', 'happy'], ['you', 'I see it.', 'warm'], ['sal', 'Thank you, my friend. Thank you.', 'warm']]; },
    cookie: function () { return [['cookie', 'Still frozen! Listen to them — a beach full of happy kids.', 'happy'], ['cookie', 'You\'re a hero to every one of them. Here — and a cone on me.']]; },
    gus: function () { return [['gus', 'You brought him back! Soaked through and grinning like an idiot.', 'happy'], ['gus', 'Thank you. I\'m keeping the dinghy keys myself from now on.']]; },
    lupe: function () { return [['lupe', 'Gone. Not a single picture. Darling, you\'re wasted on this island.', 'happy'], ['lupe', 'Something for your trouble. And if anybody asks — you never saw me.', 'smug']]; },
    walt: function () { return [['walt', 'Every cent? Let me count it. ... Every cent.', 'surprised'], ['walt', 'Been after that fella since spring. Your share — and then some.', 'happy']]; }
  };
  // and then they go about their business
  var AFTER = {
    ray: function (j) {
      var car = inLand() || j.car, r = car && outOf(car, LOOK.ray, 1, 0);
      if (r) goIn(r, GATE.x, GATE.z + 12, 8);
    },
    sal: function (j) {
      var car = inLand() || j.car, r = car && outOf(car, LOOK.sal, 1, 0), O = GAME.city.islaPois.observatory;
      if (r) goIn(r, O.x, O.z, 14);
    },
    cookie: function (j) {
      var car = inLand() || j.car, r = car && outOf(car, LOOK.cookie, 1, 0), V = GAME.city.islaPois.cove;
      if (r) goIn(r, V.x, V.z, 12);
    },
    lupe: function (j) { var car = inLand() || j.car; if (car) walkOff(outOf(car, LOOK.lupe, 1, 0)); },
    vince: function (j) {
      var car = inLand() || j.car;
      if (car) [LOOK.vince, CREW[0], CREW[1]].forEach(function (lk, i) { walkOff(outOf(car, lk, i % 2 ? -1 : 1, i)); });
    },
    // Gina out of the car, Marco waiting for her at the foot of the pier,
    // and up it to the casino together
    marco: function (j) {
      var car = inLand() || j.car, g = car && outOf(car, GINA, 1, 0);
      var spot = pavement(CASINO.x, CASINO.z + 4), m = GAME.peds.spawnPed(spot.x, spot.z, { look: LOOK.marco });
      var door = { x: 452, z: 255.3 };
      if (g) goIn(g, door.x, door.z, 40);
      if (m) goIn(m, door.x, door.z + 1.2, 40);
      // (the Marco back on his corner, if nobody can see him go)
      var w = j.who;
      if (w.ped && !GAME.inPlainView(w.ped.pos.x, w.ped.pos.y + 1, w.ped.pos.z)) takeIn(w);
    },
    // Tito takes his bike back and rides off on it; you are on your feet
    tito: function (j) {
      var b = j.bike, P0 = P();
      if (!b || b.gone || b.dead) return;
      if (P0.inCar && P0.car === b) GAME.exitCar();
      j.bits = j.bits.filter(function (x) { return x.o !== b; });
      takeIn(j.who);
      b.mission = false; b.outlaw = false; b.speed = 0;
      GAME.vehicles.seatOccupant(b, LOOK.tito);
      b.ai = { mode: 'traffic', desired: 12, laneX: 0, laneZ: 0 };
    },
    // Mrs. Albescu walks off with Biscuit at her heel
    rosa: function (j) {
      if (!j.dog) return;
      j.bits = j.bits.filter(function (x) { return x.o !== j.dog; });
      var w = j.who, owner = w.ped;
      if (owner) { release(w); leavers.push({ mesh: j.dog, follow: owner }); }
      else leavers.push({ mesh: j.dog, flee: true });
    },
    // his brother out of your boat and onto the quay beside him
    gus: function (j) {
      var at = j.who.at, s = pavement(at.x + 1.5, at.z + 1.5);
      var bro = GAME.peds.spawnPed(s.x, s.z, { look: { shirt: 0xf0f0e8, pants: 0x3a4a68, skin: 0x6a4c34, hair: 'crew', hairCol: 0x1c1a18 } });
      walkOff(bro);
    }
  };

  // ---------- the people on the pavement ----------
  // Who stands where. A spot of its own that is not there yet (Lola's, off
  // the lock-up, which heist.js builds on its first tick — after this one's)
  // is looked for again each tick until it is, and she joins them then.
  var missing = false;
  function setup() {
    var I = GAME.city.islaPois;
    people = people || [];
    missing = false;
    DEFS.forEach(function (d) {
      if (people.some(function (q) { return q.def === d; })) return;
      if (d.isla && !I) return;
      var at = null;
      if (d.spot) { at = d.spot(); if (!at) { missing = true; return; } }
      else { var w = d.isla ? d.near(I) : d.where; at = pavement(w[0], w[1]); }
      people.push({ def: d, at: at, ped: null, mark: null, asked: false });
    });
  }
  var markGeo = null, markMat = null, markPink = null;
  function markMesh(d) {
    if (!markGeo) {
      markGeo = new THREE.OctahedronGeometry(0.32, 0); markGeo.userData.shared = true;
      markMat = new THREE.MeshBasicMaterial({ color: 0xc86bff }); markMat.userData.shared = true;
      markPink = new THREE.MeshBasicMaterial({ color: 0xff6fb8 }); markPink.userData.shared = true;
    }
    var m = new THREE.Mesh(markGeo, d && d.story ? markPink : markMat);
    GAME.scene.add(m);
    return m;
  }
  function putOut(p) {
    var ped = GAME.peds.spawnPed(p.at.x, p.at.z, { look: LOOK[p.def.id] });
    if (!ped) return;
    ped.jobPed = true; ped.state = 'wait'; ped.speed = 0; ped.stranger = p.def.id;
    p.ped = ped; p.mark = markMesh(p.def);
  }
  function takeIn(p) {
    if (p.ped && !p.ped.gone && !p.ped.dead) GAME.peds.removePed(p.ped);
    p.ped = null;
    if (p.mark) { GAME.scene.remove(p.mark); p.mark = null; }
  }
  function tend(dt) {
    var f = GAME.focus();
    for (var i = 0; i < people.length; i++) {
      var p = people[i], d2 = U.dist2(p.at.x, p.at.z, f.x, f.z);
      var off = !onHours(p.def) && !(job && job.def === p.def);
      var gone = done(p.def.id) || !avail(p.def) || off || (job && job.def === p.def && job.away);
      // killed (or cleared away): the spot stays empty until you have left
      // it, not refilled the next frame beside the body — a copy of somebody
      // you just shot getting up off the pavement
      if (p.ped && (p.ped.dead || p.ped.gone)) { if (p.mark) { GAME.scene.remove(p.mark); p.mark = null; } p.ped = null; p.hold = true; }
      // (someone who got out of your car on a favour that went wrong is
      // walking off up the street: not back on their spot until you have gone)
      if (p.hold && d2 > KEEP_R * KEEP_R) p.hold = false;
      if (!p.ped && !gone && !p.hold && d2 < NEAR_R * NEAR_R) putOut(p);
      else if (p.ped && (gone || d2 > KEEP_R * KEEP_R)) {
        // done, and stood there in front of you: off about their business on
        // foot, not out of the world
        // (and so is somebody whose hours are up)
        if ((done(p.def.id) || off) && d2 < KEEP_R * KEEP_R) release(p); else takeIn(p);
      }
      if (p.ped && p.mark) {
        p.mark.visible = !job && !GAME.onJob();
        p.mark.position.set(p.ped.pos.x, p.ped.pos.y + 2.5 + Math.sin(GAME.time * 3 + i) * 0.12, p.ped.pos.z);
        p.mark.rotation.y += dt * 1.6;
        // and they face whoever is coming up to them
        if (d2 < 30 * 30) {
          p.ped.heading = Math.atan2(f.x - p.ped.pos.x, f.z - p.ped.pos.z);
          p.ped.mesh.rotation.y = p.ped.heading;
        }
      }
      if (p.asked && d2 > 14 * 14) p.asked = false;
    }
  }
  // close enough, at the right pace, with nothing else going on: they ask
  function canAsk() {
    var p = P(), M = GAME.missions;
    if (job || p.state !== 'alive' || p.interior || p.swimming || GAME.lolaOpen || GAME.shopOpen || GAME.mapOpen) return false;
    if (M && M.active) return false;
    if (GAME.heist && GAME.heist.busy) return false;
    if (GAME.police.wanted > 0) return false;
    if (GAME.guide && GAME.guide.step) return false;
    if (p.inCar && (!land(p.car) || Math.abs(p.car.speed) > 2.5)) return false;
    return true;
  }
  function listen() {
    if (!canAsk()) return;
    var p = P(), at = p.inCar ? p.car.pos : p.pos, r = p.inCar ? CAR_TALK_R : TALK_R;
    for (var i = 0; i < people.length; i++) {
      var q = people[i];
      if (!q.ped || q.asked || done(q.def.id) || !avail(q.def) || !onHours(q.def)) continue;
      if (dist(q.ped.pos, at.x, at.z) > r) continue;
      q.asked = true;
      ask(q);
      return;
    }
  }
  function ask(q) {
    var d = q.def;
    face(d.id, q.ped ? spotSet(q.ped.pos.x, q.ped.pos.z) : 'here', d.pitch ? d.pitch() : pitch(d), function () { offer(q); }, [q.ped, q.mark]);
  }
  function offer(q) {
    var d = q.def;
    if (job || !canAsk()) return;
    GAME.lola.offer({
      from: '🗣 ' + d.who,
      face: d.id,
      say: d.ask,
      top: true,
      escSays: d.story ? 'for not yet' : 'to walk on',
      list: [
        { label: d.yes || '✓ I\'LL DO IT', fn: function () { GAME.lola.close(); begin(q); } },
        { label: d.no || '✗ NOT RIGHT NOW', fn: function () { GAME.lola.close(); } }
      ]
    });
  }

  // ---------- a favour under way ----------
  // For the counter: each favour by who asked it — and AFTER HOURS, which is
  // the story's, along with the rest of the story
  function countFavour(d, what) {
    if (!GAME.track) return;
    if (d.story) GAME.track('story-' + what + '-' + d.story, 'Story ' + what + ': ' + d.title);
    else GAME.track('stranger-' + what + '-' + d.id, 'Favour ' + what + ': ' + d.who + ', ' + d.title);
  }
  function begin(q) {
    var d = q.def;
    job = { def: d, who: q, t: 0, phase: '', target: null, timer: null, away: false, bits: [] };
    GAME.hud.missionStart(d.title, '');
    GAME.audio.pickup();
    if (!d.story && GAME.track) GAME.track('stranger-started');
    countFavour(d, 'started');
    d.begin(job);
  }
  function objective(t) { if (job) { job.obj = t; GAME.hud.missionObjective(t); } }
  function target(x, z) {
    if (!job) return;
    if (x === null) { job.target = null; route = null; if (ring) ring.visible = false; return; }
    job.target = [x, z]; routeT = 0;
  }
  function tidy() {
    if (!job) return;
    for (var i = 0; i < job.bits.length; i++) {
      var b = job.bits[i];
      if (b.kind === 'car' && !b.o.gone) {
        // back to being nobody's business: traffic, or towed away
        b.o.mission = false; b.o.outlaw = false;
        if (b.o.ai && b.o.occupied === 'ai') { b.o.ai = { mode: 'traffic', desired: 11, laneX: 0, laneZ: 0 }; }
      } else if (b.kind === 'mesh') leavers.push({ mesh: b.o, flee: true });
      else if (b.kind === 'ped') walkOff(b.o);
    }
    GAME.hud.missionEnd();
    target(null);
    job = null;
  }
  function win(line) {
    var j = job, d = j.def;
    if (j.ending) return;
    j.ending = true;
    target(null);
    GAME.hud.missionTimer && GAME.hud.missionTimer(null);
    if (d.finale) { d.finale(j, function () { paid(j, line); }); return; }
    var set = PHONE[d.id] ? null : d.id === 'gus' ? spotSet(j.who.at.x, j.who.at.z) : 'here';
    var ls = THANKS[d.id] ? THANKS[d.id](j, line) : [[d.id, 'Thank you.']];
    face(d.id, set, ls, function () { paid(j, line); }, PHONE[d.id] ? [] : [j.who.ped, j.who.mark]);
  }
  function paid(j, line) {
    if (job !== j) return;
    // the story's own: no pay and no tally — the chain moves on, and the
    // credits roll (credits.js); the town is yours after them
    if (j.def.story) {
      var st = j.def.story;
      if (GAME.track) GAME.track('stranger-done-' + j.def.id);
      tidy();
      if (GAME.story) GAME.story.advance(st);
      if (GAME.save) GAME.save();
      var back = function () { if (j.pinned) GAME.setTimeMode(GAME.timeMode); };
      if (!(GAME.credits && GAME.credits.roll(back))) back();
      return;
    }
    if (AFTER[j.def.id]) AFTER[j.def.id](j);
    var d = job.def, s = prefs();
    s.strangers = s.strangers || {};
    s.strangers[d.id] = true;
    GAME.addCash(d.pay);
    GAME.audio.sting('win');
    if (GAME.haptics && GAME.haptics.win) GAME.haptics.win();
    say('FAVOUR DONE — ' + d.title + '  +$' + d.pay + (line ? '  ·  ' + line : '') + '  ·  strangers ' + doneCount() + ' of ' + reachable(), 5);
    if (GAME.track) GAME.track('stranger-done');
    countFavour(d, 'done');
    GAME.save();
    tidy();
    // every one of them, both islands: the papers have heard about you
    if (doneCount() === DEFS.filter(counted).length) {
      if (GAME.track) GAME.track('all-strangers');
      if (GAME.herald) GAME.herald.front('samaritan');
    }
  }
  function fail(reason) {
    var j = job, car = (P().inCar && P().car) || (j.car && !j.car.gone ? j.car : null);
    // anyone sat in your car is out of it and off up the street, and not
    // back on their spot until you have gone
    if (car && !car.dead && dist(car.pos, GAME.focus().x, GAME.focus().z) < 30) {
      if (j.away) (j.def.id === 'vince' ? [LOOK.vince, CREW[0], CREW[1]] : [LOOK[j.def.id]]).forEach(function (lk, i) { walkOff(outOf(car, lk, i % 2 ? -1 : 1, i)); });
      if (j.def.id === 'marco' && j.phase === 'drive') walkOff(outOf(car, GINA, 1, 0));
    }
    if (j.away) j.who.hold = true;
    countFavour(j.def, 'failed');
    GAME.audio.sting('wasted');
    say(j.def.story ? j.def.title + ' — ' + reason + '  ·  she\'ll be outside the lock-up again, one till five' : 'FAVOUR FAILED — ' + reason + '  ·  they may ask again', 4);
    var q = job.who;
    tidy();
    if (q) q.asked = true;   // (not again until you have walked off and come back)
  }
  function abandon() {
    if (!job) return false;
    abandonAsk = 0;
    fail('you walked away from it');
    return true;
  }

  // what the way there looks like on the map, along the streets
  function stepRoute(dt) {
    if (!job || !job.target) return;
    routeT -= dt;
    if (routeT > 0) return;
    routeT = 1;
    var f = GAME.focus(), t = job.target;
    var nodes = GAME.nav.roadPath(f.x, f.z, t[0], t[1]), pts = [];
    for (var i = 0; i < nodes.length; i++) pts.push([nodes[i].x, nodes[i].z]);
    pts.push([t[0], t[1]]);
    route = pts;
    if (!ring) {
      ring = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 6, 20, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xc86bff, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }));
      GAME.scene.add(ring);
    }
    ring.visible = true;
    ring.position.set(t[0], GAME.city.groundY(t[0], t[1]) + 3, t[1]);
  }

  // ---------- a ride against the clock (RAY, SAL, COOKIE) ----------
  // Into a car near them; then wherever it is, before time runs out. A clock
  // fitted to the drive (the route, at a fair lick, and some to spare), and
  // — for anything fragile — a limit on what the car can take on the way.
  function ferryBegin(j, o) {
    j.ferry = o;
    j.phase = 'car';
    objective(inLand() ? o.needCar.replace(/^Get a car — /, '') : o.needCar);
  }
  function ferryAboard(j) {
    var o = j.ferry, to = o.to();
    takeIn(j.who); j.away = true;
    say(o.aboard, 3);
    var f = GAME.focus(), nodes = GAME.nav.roadPath(f.x, f.z, to.x, to.z), len = 0;
    for (var i = 1; i < nodes.length; i++) len += Math.sqrt(U.dist2(nodes[i].x, nodes[i].z, nodes[i - 1].x, nodes[i - 1].z));
    j.timer = Math.max(70, Math.round(len / (o.pace || 13) + 30));
    // (before the sun goes down: until then, if that is longer)
    if (o.sunset && GAME.timeMode === 'auto') j.timer = Math.max(j.timer, Math.round((o.sunset - hourNow()) * (GAME.DAY_SECONDS || 720) / 24));
    j.to = to; j.phase = 'drive'; j.car = inLand(); j.hp0 = j.car.hp;
    objective(o.go);
    target(to.x, to.z);
  }
  function ferryStep(j, dt) {
    var car = inLand(), o = j.ferry;
    if (j.phase === 'car') {
      if (boardNear(car, j.who.ped)) boardStart(j, [j.who.ped], car, o.walk || 3.6, ferryAboard);
      else if (car && !j.who.ped && dist(car.pos, j.who.at.x, j.who.at.z) < 30) ferryAboard(j);   // (nobody there to walk)
      else target(j.who.at.x, j.who.at.z);
      return;
    }
    j.timer -= dt;
    GAME.hud.missionTimer(j.timer, true);
    if (!car) { j.outT = (j.outT || 0) + dt; if (j.outT > 6) return fail(o.left); }
    else j.outT = 0;
    if (P().car && P().car.dead) return fail(o.wreck);
    if (o.fragile && j.car && j.car.hp < j.hp0 - j.car.spec.hp * o.fragile) return fail(o.broke);
    if (j.timer <= 0) return fail(o.late);
    if (car && dist(car.pos, j.to.x, j.to.z) < 14) win(o.there);
  }

  // RAY: the airport
  var GATE = { x: -160, z: 396 };
  function rayBegin(j) {
    ferryBegin(j, { to: function () { return GATE; },
      needCar: 'Get a car — Ray is coming with you.',
      aboard: 'Ray piles in with his sample case. "The airport — step on it!"',
      go: 'Get Ray to the airport gate before his flight goes.',
      left: 'Ray grabbed a cab.', wreck: 'Ray is not getting in another wreck with you.',
      late: 'He missed his flight.', there: 'Ray runs for the gate, case and all.' });
  }
  function rayStep(j, dt) { ferryStep(j, dt); }

  // SAL: the observatory, up the hill, before the comet sets
  function obsGate() { var O = GAME.city.islaPois.observatory, rp = GAME.city.nearestRoadPoint(O.x, O.z); return { x: rp.x, z: rp.z }; }
  function salBegin(j) {
    ferryBegin(j, { to: obsGate, pace: 11,
      needCar: 'Get a car — Sal is coming up the hill with you.',
      aboard: 'Sal folds himself in with a telescope case. "Up! Up the hill!"',
      go: 'Get Sal up to the observatory before the comet sets.',
      left: 'Sal flags down a farm truck.', wreck: 'Sal walks. "Forty years. I can wait for the next one."',
      late: 'The comet has set. Sal says it\'s fine. It isn\'t.', there: 'Sal is through the door before you stop. "Thank you, thank you!"' });
  }
  function salStep(j, dt) { ferryStep(j, dt); }

  // COOKIE: a cooler of ice cream to the cove, against the melt, and gently
  function coveKiosk() { var V = GAME.city.islaPois.cove, rp = GAME.city.nearestRoadPoint(V.x, V.z); return { x: rp.x, z: rp.z }; }
  function cookieBegin(j) {
    ferryBegin(j, { to: coveKiosk, pace: 12, fragile: 0.2,
      needCar: 'Get a car — Cookie will load the cooler.',
      aboard: 'Cookie wedges the cooler in. "Smooth driving. It\'s melting as we speak."',
      go: 'Get the cooler to the cove before it melts — and don\'t knock it about.',
      left: 'Cookie hails a fruit lorry.', wreck: 'The cooler is everywhere. So is the ice cream.',
      broke: 'You knocked it about. It\'s soup.', late: 'Too late. It\'s soup.',
      there: 'A beach full of kids cheers the cooler in.' });
  }
  function cookieStep(j, dt) { ferryStep(j, dt); }

  // ---------- AFTER HOURS: Lola, the lighthouse, the sun going down ----------
  // Where she waits: a pace off her lock-up's door toward the road, where she
  // stands in the scenes (heist.js has the shed)
  var lolaAt = null;
  function lolaSpot() {
    if (lolaAt) return lolaAt;
    var sh = GAME.heist && GAME.heist.shed ? GAME.heist.shed() : null;
    if (!sh) return null;
    var d = sh.door, rp = GAME.city.nearestRoadPoint(d.x, d.z), nx = rp.x - d.x, nz = rp.z - d.z, nl = Math.hypot(nx, nz) || 1;
    var r = GAME.resolveCircle(d.x + nx / nl * 3.2, d.z + nz / nl * 3.2, 0.5);
    lolaAt = { x: r.x, z: r.z };
    return lolaAt;
  }
  // Where they watch it: off the lighthouse toward the nearest open sea, a
  // few paces short of the water — and which way the water is
  var viewAt = null;
  function viewpoint() {
    if (viewAt) return viewAt;
    var C = GAME.city, L = C.islaPois && C.islaPois.lighthouse, best = null;
    if (!L) return null;
    for (var a = 0; a < 32; a++) {
      var ang = a / 32 * Math.PI * 2, dx = Math.sin(ang), dz = Math.cos(ang);
      for (var r = 10; r < 140; r += 2) {
        if (C.isInWater(L.x + dx * r, L.z + dz * r)) { if (!best || r < best.r) best = { r: r, dx: dx, dz: dz }; break; }
      }
    }
    if (!best) return null;
    var st = Math.max(11, best.r - 7), x = L.x + best.dx * st, z = L.z + best.dz * st;
    for (var k = 0; k < 10 && C.isInWater(x, z); k++) { x -= best.dx * 1.5; z -= best.dz * 1.5; }
    var rr = GAME.resolveCircle(x, z, 0.6);
    viewAt = { x: rr.x, z: rr.z, fx: best.dx, fz: best.dz, back: Math.max(6, st - 6) };
    return viewAt;
  }
  function lighthouseRoad() { var L = GAME.city.islaPois.lighthouse, rp = GAME.city.nearestRoadPoint(L.x, L.z); return { x: rp.x, z: rp.z }; }
  function lolaBegin(j) {
    ferryBegin(j, { to: lighthouseRoad, pace: 12, sunset: 19.5,
      needCar: 'Get a car — a nice one. Lola is coming with you.',
      aboard: 'Lola gets in and kicks off her shoes. "The pin on my map. Drive."',
      go: 'Get Lola to the lighthouse on Isla Verde before the sun goes down.',
      left: 'Lola takes a cab home. "Tomorrow, then."', wreck: 'Lola climbs out of the wreck. "Tomorrow. Something with all its doors."',
      late: 'The sun\'s gone. "Tomorrow," she says. "Same time."', there: '' });
  }
  function lolaStep(j, dt) { ferryStep(j, dt); }
  // the sun, low over the water out there: a glow on the horizon and its
  // road across the sea (the sky has no sun of its own)
  var sunTex = null;
  function sunGlow() {
    if (sunTex) return sunTex;
    var cv = document.createElement('canvas'); cv.width = cv.height = 128;
    var g = cv.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(0.16, 'rgba(255,214,120,1)'); gr.addColorStop(0.3, 'rgba(255,140,70,0.75)');
    gr.addColorStop(0.6, 'rgba(255,80,90,0.22)'); gr.addColorStop(1, 'rgba(255,60,120,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    sunTex = new THREE.CanvasTexture(cv);
    return sunTex;
  }
  function sunset(v) {
    return function () {
      var tex = sunGlow();
      var sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      sun.position.set(v.x + v.fx * 700, 16, v.z + v.fz * 700);
      sun.scale.set(190, 190, 1);
      var road = new THREE.Mesh(new THREE.PlaneGeometry(34, 640), new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.5 }));
      road.rotation.order = 'YXZ'; road.rotation.y = Math.atan2(v.fx, v.fz); road.rotation.x = -Math.PI / 2;
      road.position.set(v.x + v.fx * 360, 0.06, v.z + v.fz * 360);
      return [sun, road];
    };
  }
  // the camera behind them and off to one side, easing back and up as the
  // sun goes, out over the water
  function drift(v) {
    return function (t) {
      var k = Math.min(1, t / 12), e = k * k * (3 - 2 * k), y0 = GAME.city.groundY(v.x, v.z);
      var a = Math.atan2(-v.fx, -v.fz) + 0.42, d = 3.6 + (v.back - 3.6) * e;
      return { pos: { x: v.x + Math.sin(a) * d, y: y0 + 1.9 + 1.6 * e, z: v.z + Math.cos(a) * d },
        look: { x: v.x + v.fx * 60, y: y0 + 3.2, z: v.z + v.fz * 60 }, fov: 46 };
    };
  }
  // what Danny tells her: nobody else hears it, and neither do you — his
  // voice, his hands, and not a word on the screen
  function confess() {
    var acc = 0;
    return function (dt, t, who) {
      var m = who('you');
      if (!m) return;
      var talking = t > 0.5 && t < 5.8;
      // (scenes.js does the hands and the mouth for somebody talking)
      m.userData.talk = talking;
      m.userData.flap = talking && Math.sin(t * 23) > 0;
      acc += dt;
      if (talking && acc > 0.12 && GAME.audio && GAME.audio.babble && GAME.cast) { acc = 0; GAME.audio.babble(GAME.cast.voice('you'), 'aeiourlmnst'.charAt(Math.floor(Math.random() * 11))); }
    };
  }
  function lolaFinale(j, then) {
    var v = viewpoint(), car = inLand();
    if (car) { car.speed = 0; car.vx = 0; car.vz = 0; }
    // sundown, wherever the clock had got to on the way (and a pinned clock
    // goes back to its pin once the credits are done: paid)
    j.pinned = GAME.timeMode !== 'auto';
    var h = hourNow();
    if (h < 18 || h > 18.8) GAME.dayPhase = 18.5 / 24;
    GAME.applyTimeOfDay(0.5 - 0.5 * Math.cos(GAME.dayPhase * Math.PI * 2));
    if (!v || !GAME.scenes) { then(); return; }
    var set = function () { return { x: v.x, z: v.z, nx: -v.fx, nz: -v.fz }; };
    var ok = GAME.scenes.play({ id: 'after-hours', shots: [
      { set: set, cast: ['lola', 'you'], delay: 0.8, lines: [
        ['lola', 'So this is what it looks like from here.', 'happy'],
        ['you', 'Worth the pin?', 'warm'],
        ['lola', 'Ask me when the sun\'s down.', 'smug'],
        ['lola', 'The Señora asked you once what you were running from. You never told her.', 'warm'],
        ['lola', 'Tell me.', 'worried']] },
      { set: set, cast: ['lola', 'you'], minT: 6.4, act: confess(), moods: { you: 'sad', lola: 'worried' }, lines: [['you', '…']] },
      { set: set, cast: ['lola', 'you'], fadeOut: 1.1, lines: [
        ['lola', 'Oh.', 'surprised'],
        ['lola', '…That was a bit of a surprise.', 'surprised'],
        ['lola', 'But whatever the case is — I\'m always with you.', 'warm', { you: 'shy' }]] },
      { set: set, cast: ['you', 'lola'], side: { fx: v.fx, fz: v.fz }, hands: true, moods: { you: 'happy' }, props: sunset(v), view: drift(v), delay: 4.5, minT: 8,
        lines: [['lola', 'Drive me home the long way.', 'happy']] }
    ] }, function () { then(); });
    if (!ok) then();
  }

  // ---------- DANI: follow that car ----------
  function daniBegin(j) {
    var at = j.who.at, rp = roadAway(at, 35, 70);
    // (a junction, not mid-block: making for a node, a driver gets there)
    var far = roadAway(at, 520, 720), to = far ? GAME.city.nearestNode(far.x, far.z) : null;
    if (!rp || !to) return fail('He is nowhere to be seen.');
    var car = GAME.vehicles.spawnCar('sedan', rp.x, rp.z, roadHeading(rp), { occupied: 'ai', mission: true, color: 0xf0f0f4,
      ai: { mode: 'traffic', desired: 0.01, laneX: 0, laneZ: 0, toward: { x: to.x, z: to.z } } });
    if (!car) return fail('He is nowhere to be seen.');
    j.husband = car; j.dest = to; j.bits.push({ kind: 'car', o: car });
    j.phase = 'car';
    objective(inLand() ? 'Follow the white car — not too close.' : 'Get a car — he is about to pull out.');
  }
  function daniStep(j, dt) {
    var h = j.husband, car = P().inCar ? P().car : null;
    if (!h || h.gone || h.dead) return fail('Something happened to his car. Dani is not paying for that.');
    if (j.phase === 'car') {
      target(h.pos.x, h.pos.z);
      if (car && !car.dead) { j.phase = 'tail'; h.ai.desired = 11; objective('Follow the white car — not too close.'); }
      return;
    }
    j.t += dt;
    target(null);
    if (!car || car.dead) { j.outT = (j.outT || 0) + dt; if (j.outT > 8) return fail('You lost him.'); }
    else j.outT = 0;
    var at = car ? car.pos : P().pos, d = dist(at, h.pos.x, h.pos.z);
    if (d < 14) { j.closeT = (j.closeT || 0) + dt; if (j.closeT > 3) return fail('He saw you. Dani will never hear the end of it.'); }
    else j.closeT = Math.max(0, (j.closeT || 0) - dt);
    if (d > 110) { j.farT = (j.farT || 0) + dt; if (j.farT > 5) return fail('You lost him.'); }
    else j.farT = 0;
    if (GAME.frame % 20 === 0) objective(d < 18 ? 'Too close — drop back!' : d > 80 ? 'You are losing him…' : 'Follow the white car — not too close.');
    // he gets where he is going, or goes nowhere in particular for long enough
    if (dist(h.pos, j.dest.x, j.dest.z) < 25) {
      h.ai.desired = 0.01;
      j.parkedT = (j.parkedT || 0) + dt;
      if (j.parkedT > 2) win('A motel. Of course it is a motel.');
    } else if (j.t > 150) win('He only drove round in circles. Dani is relieved — she thinks.');
  }

  // ---------- TITO: the stolen bike ----------
  function titoBegin(j) {
    var at = j.who.at, rp = roadAway(at, 45, 80), to = roadAway(at, 500, 700);
    if (!rp || !to) return fail('The thief is long gone.');
    var bike = GAME.vehicles.spawnCar('motorcycle', rp.x, rp.z, roadHeading(rp), { occupied: 'ai', mission: true, color: 0xe83838,
      ai: { mode: 'traffic', desired: 14, laneX: 0, laneZ: 0, reckless: true, toward: { x: to.x, z: to.z } } });
    if (!bike) return fail('The thief is long gone.');
    bike.outlaw = true;
    j.bike = bike; j.bits.push({ kind: 'car', o: bike });
    j.phase = 'chase';
    objective('Get Tito\'s red bike back off the thief.');
  }
  function titoStep(j) {
    var b = j.bike, p = P();
    if (!b || b.gone) return fail('The thief got clean away.');
    if (b.dead) return fail('The bike is wrecked.');
    if (j.phase === 'chase') {
      target(b.pos.x, b.pos.z);
      if (b.occupied !== 'ai') { j.phase = 'back'; objective('Ride the bike back to Tito.'); say('He\'s off it! Now get it back to Tito.', 2.5); }
      else if (U.dist2(b.pos.x, b.pos.z, GAME.focus().x, GAME.focus().z) > 320 * 320) return fail('The thief got clean away.');
      return;
    }
    var at = j.who.at;
    if (p.inCar && p.car === b) {
      target(at.x, at.z);
      if (dist(b.pos, at.x, at.z) < 9) win('Tito\'s grin is the size of the bay.');
    } else target(b.pos.x, b.pos.z);
  }

  // ---------- MRS. ALBESCU: Biscuit ----------
  // a little brown dog: a body, a head with ears, four legs that trot, a tail
  function dogMesh() {
    var g = new THREE.Group(), fur = sharedLambert(0x8a5a32), dark = sharedLambert(0x3a2414);
    function box(w, h, d, x, y, z, m) { var b = new THREE.Mesh(sharedBoxGeo(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; }
    box(0.3, 0.26, 0.62, 0, 0.36, 0, fur);
    box(0.24, 0.22, 0.24, 0, 0.56, 0.38, fur);
    box(0.12, 0.1, 0.14, 0, 0.5, 0.54, dark);                 // nose
    box(0.06, 0.12, 0.06, 0.09, 0.7, 0.36, dark);              // ears
    box(0.06, 0.12, 0.06, -0.09, 0.7, 0.36, dark);
    var tail = box(0.06, 0.06, 0.24, 0, 0.48, -0.38, fur);
    tail.rotation.x = -0.6;
    var legs = [];
    [[0.1, 0.22], [-0.1, 0.22], [0.1, -0.22], [-0.1, -0.22]].forEach(function (q) {
      var pv = new THREE.Group(); pv.position.set(q[0], 0.26, q[1]);
      var l = new THREE.Mesh(sharedBoxGeo(0.07, 0.26, 0.07), fur); l.position.y = -0.13; pv.add(l);
      g.add(pv); legs.push(pv);
    });
    g.userData.legs = legs; g.userData.tail = tail;
    GAME.scene.add(g);
    return g;
  }
  function rosaBegin(j) {
    var at = j.who.at, rp = roadAway(at, 110, 180);
    if (!rp) return fail('Biscuit is nowhere about.');
    var spot = pavement(rp.x, rp.z);
    var dog = dogMesh();
    dog.position.set(spot.x, GAME.city.groundY(spot.x, spot.z), spot.z);
    j.dog = dog; j.home = { x: spot.x, z: spot.z }; j.bits.push({ kind: 'mesh', o: dog });
    var a = Math.random() * Math.PI * 2, r = U.randRange(Math.random, 8, 26);
    j.area = [spot.x + Math.cos(a) * r, spot.z + Math.sin(a) * r];
    j.phase = 'find'; j.wagT = 0;
    objective('Find Biscuit — somewhere round the marked spot. Walk up to him.');
    target(j.area[0], j.area[1]);
  }
  function rosaStep(j, dt) {
    var dog = j.dog, p = P(), dp = dog.position, at = j.who.at;
    var tx = dp.x, tz = dp.z, run = 0;
    if (j.phase === 'find') {
      // pottering about where he got to
      j.wagT -= dt;
      if (j.wagT <= 0) { j.wagT = U.randRange(Math.random, 1.5, 3.5); var a = Math.random() * Math.PI * 2; j.sniff = [j.home.x + Math.cos(a) * 4, j.home.z + Math.sin(a) * 4]; }
      if (j.sniff) { tx = j.sniff[0]; tz = j.sniff[1]; run = 1.4; }
      if (!p.inCar && dist(p.pos, dp.x, dp.z) < 5) {
        j.phase = 'home'; say('Biscuit wags his whole back end and trots after you.', 3);
        objective('Walk Biscuit home to Mrs. Albescu.');
        target(at.x, at.z);
      }
    } else {
      if (p.inCar) {
        if (!j.toldCar) { j.toldCar = true; say('Biscuit won\'t get in a car — walk him home.', 3); }
      } else {
        // at your heel, a couple of metres back
        var bx = p.pos.x - Math.sin(p.heading) * 1.6, bz = p.pos.z - Math.cos(p.heading) * 1.6;
        var gap = dist(p.pos, dp.x, dp.z);
        if (gap < 80) { tx = bx; tz = bz; run = Math.min(8, dist(dp, bx, bz) * 2.2); }
        // A dog finds his own way round a corner: hung up on a wall with you
        // getting away, he turns up at your heel rather than sitting there.
        if (gap > 12 && run > 0) {
          j.lastGap = j.lastGap === undefined ? gap : j.lastGap;
          if (gap >= j.lastGap - 0.05) j.stuckT = (j.stuckT || 0) + dt; else j.stuckT = 0;
          j.lastGap = gap;
          if (j.stuckT > 1.5) {
            j.stuckT = 0; j.lastGap = undefined;
            var r0 = GAME.resolveCircle(bx - Math.sin(p.heading) * 1.5, bz - Math.cos(p.heading) * 1.5, 0.3);
            dp.x = r0.x; dp.z = r0.z;
          }
        } else j.stuckT = 0;
      }
      if (dist(dp, at.x, at.z) < 6) return win('"Biscuit!" He licks her face all over.');
    }
    var dx = tx - dp.x, dz = tz - dp.z, dd = Math.sqrt(dx * dx + dz * dz);
    var legs = dog.userData.legs;
    if (dd > 0.3 && run > 0) {
      var step = Math.min(dd, run * dt);
      var nx = dp.x + dx / dd * step, nz = dp.z + dz / dd * step;
      var r = GAME.resolveCircle(nx, nz, 0.3);
      dp.x = r.x; dp.z = r.z;
      dp.y = GAME.city.groundY(dp.x, dp.z);
      dog.rotation.y = Math.atan2(dx, dz);
      var sw = Math.sin(GAME.time * 16) * 0.6;
      legs[0].rotation.x = legs[3].rotation.x = sw; legs[1].rotation.x = legs[2].rotation.x = -sw;
    } else for (var i = 0; i < 4; i++) legs[i].rotation.x = 0;
    dog.userData.tail.rotation.y = Math.sin(GAME.time * 12) * 0.5;
  }

  // ---------- VINCE: the no-show ----------
  function vinceBegin(j) {
    var at = j.who.at, bank = roadAway(at, 150, 240), lock = roadAway(at, 420, 620);
    if (!bank || !lock) return fail('The job is off.');
    j.bank = bank; j.lock = lock;
    j.phase = 'car';
    objective(vinceCar() ? 'Pull up by Vince and let them in.' : 'Get a car — four doors, nothing on two wheels.');
  }
  // his two friends were only ever words — "Vince and two friends climb in"
  // — with nobody there: they step out from behind him to get in
  function vinceCrew(j) {
    var w = j.who.ped, out = [w];
    if (!w) return out;
    // (pull up a second time and it is the same two, not two more)
    if (j.crew) return out.concat(j.crew.filter(function (q) { return !q.gone; }));
    j.crew = [];
    for (var i = 0; i < 2; i++) {
      var a = w.heading + Math.PI + (i ? 0.6 : -0.6);
      var r = GAME.resolveCircle(w.pos.x + Math.sin(a) * 1.3, w.pos.z + Math.cos(a) * 1.3, 0.35);
      var m = GAME.peds.spawnPed(r.x, r.z, { look: CREW[i] });
      if (m) { m.jobPed = true; m.state = 'wait'; j.bits.push({ kind: 'ped', o: m }); j.crew.push(m); out.push(m); }
    }
    return out;
  }
  function vinceCar() { var c = inLand(); return c && !c.spec.bike ? c : null; }
  function vinceGo(j) {
    takeIn(j.who); j.away = true;
    say('In they get, holdall and all. "The bank. Nice and easy."', 3);
    j.phase = 'bank';
    objective('Drive to the bank and stop outside.');
    target(j.bank.x, j.bank.z);
  }
  function vinceStep(j, dt) {
    var car = vinceCar();
    if (j.phase === 'car') {
      if (boardNear(car, j.who.ped)) boardStart(j, vinceCrew(j), car, 3.4, vinceGo, 'The job is off — somebody is down.');
      else if (car && !j.who.ped && dist(car.pos, j.who.at.x, j.who.at.z) < 30) vinceGo(j);
      else target(j.who.at.x, j.who.at.z);
      return;
    }
    if (!car) { j.outT = (j.outT || 0) + dt; if (j.outT > 4) return fail('The crew bolts on foot. No driver, no cut.'); }
    else j.outT = 0;
    if (!car) return;
    if (j.phase === 'bank') {
      if (dist(car.pos, j.bank.x, j.bank.z) < 10 && Math.abs(car.speed) < 2) {
        j.phase = 'wait'; j.waitT = 8;
        target(null);
        objective('Keep the engine running…');
        say('They\'re in. Keep it running.', 2.5);
      }
      return;
    }
    if (j.phase === 'wait') {
      j.waitT -= dt;
      GAME.hud.missionTimer(j.waitT, false);
      if (dist(car.pos, j.bank.x, j.bank.z) > 25) return fail('You left them behind. They will remember that.');
      if (j.waitT <= 0) {
        j.phase = 'run';
        GAME.police.setWanted(Math.max(GAME.police.wanted, 3));
        say('"GO! GO! GO!" — the alarm is ringing down the street.', 3);
        objective('Lose the heat, then get them to the lock-up.');
        target(j.lock.x, j.lock.z);
      }
      return;
    }
    // the getaway
    var hot = GAME.police.wanted > 0;
    if (GAME.frame % 20 === 0) objective(hot ? 'Lose the heat, then get them to the lock-up.' : 'Clean. Now the lock-up.');
    if (dist(car.pos, j.lock.x, j.lock.z) < 12) {
      if (hot) { if (!j.toldHot) { j.toldHot = true; say('Not with the cops on us! Lose them first.', 2.5); } }
      else win('Vince counts out your cut. "Same time next year?"');
    }
  }

  // ---------- MARCO: a date in style ----------
  var CLASSY = { limo: 1, sports: 1 };
  var CASINO = { x: 346, z: 250 };   // the kerb at the foot of the casino pier
  function marcoCar() { var c = inLand(); return c && CLASSY[c.type] ? c : null; }
  function marcoBegin(j) {
    // a drive worth the name: she is picked from round the CASINO, not round
    // Marco — he stands ninety metres from it, and a spot a couple of hundred
    // metres from him could be a minute's walk from the door
    var her = roadAway(CASINO, 520, 700);
    if (!her) return fail('She cancelled.');
    j.her = pavement(her.x, her.z);
    var gina = GAME.peds.spawnPed(j.her.x, j.her.z, { look: GINA });
    if (gina) { gina.jobPed = true; gina.state = 'wait'; gina.speed = 0; j.gina = gina; j.bits.push({ kind: 'ped', o: gina }); }
    j.phase = 'car';
    marcoNext(j);
  }
  function marcoNext(j) {
    if (j.phase === 'car' && marcoCar()) j.phase = 'pick';
    if (j.phase === 'car') { objective('Find something classy — a limo or a sports car.'); target(null); }
    else if (j.phase === 'pick') { objective('Pick up Gina.'); target(j.her.x, j.her.z); }
  }
  function marcoStep(j, dt) {
    var car = marcoCar();
    if (j.phase === 'car' || j.phase === 'pick') {
      // shot where she waited: there is no date, and no body sliding in
      if (j.gina && (j.gina.dead || j.gina.gone)) { j.gina = null; return fail('Gina is not coming. Not ever.'); }
      var was = j.phase;
      j.phase = car ? 'pick' : 'car';
      if (j.phase !== was) marcoNext(j);
      var aboard = function () {
        j.gina = null;
        j.phase = 'drive'; j.hp0 = car.hp; j.car = car; j.heat0 = GAME.police.wanted;
        say('Gina slides in. "Marco sent a car? Classy."', 3);
        objective('Get Gina to the casino — smoothly.');
        target(CASINO.x, CASINO.z);
      };
      // she walks over, in those heels, and gets in
      if (j.gina && boardNear(car, j.gina)) {
        if (j.phase === 'pick') { boardStart(j, [j.gina], car, 2.6, aboard, 'Gina is not coming. Not ever.'); objective('Gina is coming over.'); }
      } else if (!j.gina && car && dist(car.pos, j.her.x, j.her.z) < 9 && Math.abs(car.speed) < 2) aboard();
      return;
    }
    var c = P().inCar ? P().car : null;
    if (c !== j.car) return fail('Gina is not walking anywhere in those heels.');
    if (c.dead || c.hp < j.hp0 - c.spec.hp * 0.15) return fail('She has had enough of your driving and gets out.');
    if (GAME.police.wanted > j.heat0) return fail('Cops? On a first date? She gets out at the lights.');
    if (dist(c.pos, CASINO.x, CASINO.z) < 12 && Math.abs(c.speed) < 3) win('She\'s smiling. Marco owes you.');
  }

  // ---------- NINA: the lighthouse, in the frame ----------
  // Your camera (photo.js): a picture taken from near enough, with the tower
  // in the view, is the one she wants.
  function ninaBegin(j) {
    var L = GAME.city.islaPois.lighthouse;
    j.tower = { x: L.x, z: L.z, y: GAME.city.groundY(L.x, L.z) + 8 };
    j.snap0 = GAME.photo ? GAME.photo.lastSnap : 0;
    j.phase = 'shoot';
    objective('Take a photo with the lighthouse in it (' + (GAME.isTouch ? '📷' : GAME.controls ? GAME.controls.label('KeyC') : 'C') + ') — from close enough to count.');
    target(L.x, L.z);
  }
  function ninaStep(j) {
    var snap = GAME.photo ? GAME.photo.lastSnap : 0;
    if (snap === j.snap0) return;
    j.snap0 = snap;
    var t = j.tower, f = GAME.focus(), d = dist(f, t.x, t.z);
    if (d > 170) { say('Too far — she wants the tower, not a speck.', 2.5); return; }
    // (looked at a few metres in front of it: a line to its middle runs
    // into the tower itself, which hides nothing)
    var cam = GAME.cameraObj.position, cd = Math.max(1, dist(cam, t.x, t.z));
    var ax = t.x + (cam.x - t.x) / cd * 7, az = t.z + (cam.z - t.z) / cd * 7;
    if (!GAME.inPlainView(ax, t.y, az)) { say('No lighthouse in that one. Try again.', 2.5); return; }
    win('"That\'s the cover," says Nina.');
  }

  // ---------- GUS: his brother, adrift ----------
  // A boat off the jetty (the marina keeps one), out to the dinghy, and back.
  function gusBegin(j) {
    var M = GAME.city.islaPois.marina, SL = GAME.sealife, spot = null;
    for (var t = 0; t < 60 && !spot; t++) {
      var a = Math.random() * Math.PI * 2, r = U.randRange(Math.random, 150, 260);
      var x = M.x + Math.cos(a) * r, z = M.z + Math.sin(a) * r;
      if (SL && SL.roomy(x, z, 14)) spot = { x: x, z: z };
    }
    if (!spot) return fail('The coastguard got to him first.');
    var dinghy = GAME.vehicles.spawnCar('boat', spot.x, spot.z, Math.random() * 6.28, { occupied: 'ai', mission: true, color: 0x2a2e3a, ai: { mode: 'parked' } });
    if (!dinghy) return fail('The coastguard got to him first.');
    dinghy.pos.y = GAME.city.seaY(spot.x, spot.z);
    j.dinghy = dinghy; j.bits.push({ kind: 'car', o: dinghy });
    j.home = { x: M.x, z: M.z };
    j.phase = 'out';
    objective('Take a boat and get out to the dinghy.');
    target(spot.x, spot.z);
  }
  function gusStep(j) {
    var p = P(), boat = p.inCar && p.car && p.car.spec.boat ? p.car : null, dg = j.dinghy;
    if (!dg || dg.gone) return fail('The dinghy has gone under.');
    if (j.phase === 'out') {
      target(dg.pos.x, dg.pos.z);
      if (boat && dist(boat.pos, dg.pos.x, dg.pos.z) < 12) {
        // over the side and into yours
        if (dg.riderMesh) { dg.mesh.remove(dg.riderMesh); disposeTree(dg.riderMesh); dg.riderMesh = null; }
        dg.occupied = null; dg.ai = null;
        j.phase = 'back';
        say('He scrambles across, soaked. "Thought I was a goner."', 3);
        objective('Bring him back in to the marina.');
        target(j.home.x, j.home.z);
      }
      return;
    }
    if (boat && dist(boat.pos, j.home.x, j.home.z) < 45) win('Gus hugs his brother, then cuffs him round the ear.');
  }

  // ---------- LUPE: no pictures ----------
  // A photographer on a moped, on your bumper. Get far enough away for long
  // enough and he has lost you; let him sit beside you and he has his shot.
  function lupeBegin(j) {
    j.phase = 'car';
    objective(inLand() ? 'Lupe is coming with you.' : 'Get a car — Lupe is coming with you.');
  }
  function lupeGo(j) {
    var car = inLand(), C = GAME.city;
    takeIn(j.who); j.away = true;
    var fx = Math.sin(car.heading), fz = Math.cos(car.heading);
    var rp = C.nearestRoadPoint(car.pos.x - fx * 45, car.pos.z - fz * 45);
    var pap = GAME.vehicles.spawnCar('motorcycle', rp.x, rp.z, car.heading, { occupied: 'ai', mission: true, color: 0xf0f0f4,
      ai: { mode: 'traffic', desired: 21, laneX: 0, laneZ: 0, reckless: true, follow: car } });
    if (!pap) return fail('He has gone. Lupe is almost disappointed.');
    j.pap = pap; j.bits.push({ kind: 'car', o: pap });
    j.phase = 'lose'; j.timer = 120; j.awayT = 0; j.closeT = 0;
    say('Lupe ducks in behind her sunglasses. "Him — on the moped. Lose him."', 3);
    objective('Lose the photographer.');
    target(null);
  }
  function lupeStep(j, dt) {
    var car = inLand();
    if (j.phase === 'car') {
      if (boardNear(car, j.who.ped)) boardStart(j, [j.who.ped], car, 3.2, lupeGo, 'Lupe is down. That picture will be in every paper.');
      else if (car && !j.who.ped && dist(car.pos, j.who.at.x, j.who.at.z) < 30) lupeGo(j);
      else target(j.who.at.x, j.who.at.z);
      return;
    }
    var pap = j.pap;
    if (!pap || pap.gone || pap.dead || pap.occupied !== 'ai') return win('Not a single picture. Lupe blows you a kiss.');
    if (!car) { j.outT = (j.outT || 0) + dt; if (j.outT > 5) return fail('You left her in the car — he got his picture.'); }
    else j.outT = 0;
    j.timer -= dt;
    GAME.hud.missionTimer(j.timer, true);
    var at = car ? car.pos : P().pos, d = dist(at, pap.pos.x, pap.pos.z);
    // Further back he rides the streets after you; close up he rides at your
    // shoulder, matching your pace — the streets' own driving would carry
    // him straight past a car that had stopped, never to come back round.
    var tgt = car || P();
    if (d < 30) {
      if (pap.ai.mode !== 'race') pap.ai = { mode: 'race' };
      alongside(pap, tgt.pos || tgt.pos, car ? car.heading : P().heading, car ? car.speed : 0);
    } else if (pap.ai.mode !== 'traffic') {
      pap.ai = { mode: 'traffic', desired: 21, laneX: 0, laneZ: 0, reckless: true, follow: car };
    } else if (car) pap.ai.follow = car;
    if (d < 12 && Math.abs((car ? car.speed : 0)) < 6) { j.closeT += dt; if (j.closeT > 4) return fail('He got his picture.'); }
    else j.closeT = Math.max(0, j.closeT - dt);
    if (d > 160) { j.awayT += dt; if (j.awayT > 4 || d > 240) return win('Not a single picture. Lupe blows you a kiss.'); }
    else j.awayT = 0;
    if (GAME.frame % 20 === 0) objective(d < 40 ? 'Lose the photographer — he\'s right behind you!' : 'Lose the photographer — keep going…');
    if (j.timer <= 0) return fail('He hung on long enough. Tomorrow\'s papers, page three.');
  }

  // ride at somebody's left shoulder: steer for the spot, at their pace
  function alongside(rider, at, heading, speed) {
    var c = rider.controls, fx = Math.sin(heading), fz = Math.cos(heading);
    var tx = at.x + fz * 3 + fx * 0.5, tz = at.z - fx * 3 + fz * 0.5;
    var dx = tx - rider.pos.x, dz = tz - rider.pos.z, d = Math.sqrt(dx * dx + dz * dz);
    var dh = U.wrapPI((d > 2 ? Math.atan2(dx, dz) : heading) - rider.heading);
    var vd = Math.min(24, Math.max(0, speed) + d * 0.8);
    c.steer = U.clamp(dh * 2.2, -1, 1);
    c.throttle = U.clamp((vd - rider.speed) * 0.35, -1, 1);
    c.handbrake = false;
  }

  // ---------- WALT: what he owes ----------
  // The man at the container yard runs when you come for him. Put him down —
  // he is fair game — and the money is yours to take back.
  function waltBegin(j) {
    var K = GAME.city.islaPois.container, spot = pavement(K.x + 20, K.z - 20);
    var man = GAME.peds.spawnPed(spot.x, spot.z, { look: { shirt: 0x684a3a, pants: 0x2a2a34, skin: 0xc89878, hair: 'mullet', hairCol: 0x5a3c22 } });
    if (!man) return fail('He has skipped the island.');
    man.jobPed = true; man.state = 'wait'; man.speed = 0; man.outlaw = true; man.hp0 = man.hp;
    j.man = man; j.bits.push({ kind: 'ped', o: man });
    j.phase = 'find';
    objective('Find the man at the container yard. He will run.');
    target(spot.x, spot.z);
  }
  function waltStep(j) {
    var m = j.man, f = GAME.focus();
    if (j.phase === 'find') {
      if (!m || m.gone) return fail('He has skipped the island.');
      target(m.pos.x, m.pos.z);
      if (dist(m.pos, f.x, f.z) < 25 && m.state === 'wait') {
        m.jobPed = false;
        GAME.peds.startFlee(m, f.x, f.z, 40);
        say('He sees you coming and bolts!', 2);
        objective('Catch him.');
      }
      if (m.dead || (m.knockT || 0) > 0 || m.hp < (m.hp0 || 30) * 0.6) {
        j.phase = 'back';
        say('He coughs up — a roll of notes, damp with sweat.', 3);
        objective('Take the money back to Walt.');
        target(j.who.at.x, j.who.at.z);
        return;
      }
      if (m.state !== 'wait' && dist(m.pos, f.x, f.z) > 150) return fail('He got away into the yard.');
      return;
    }
    if (dist(f, j.who.at.x, j.who.at.z) < 8) win('Walt counts it twice. "Every cent."');
  }

  // ---------- face to face ----------
  // A cut to the two of you (scenes.js), the stranger as they stand in the
  // street; the real one is hidden while their double talks. With scenes
  // off, or nothing to say, it goes straight on.
  function face(id, set, ls, then, hide) {
    hide = hide || [];
    // (a ped, or a bare mesh like their marker)
    hide.forEach(function (h) { if (h) (h.mesh || h).visible = false; });
    var back = function () {
      hide.forEach(function (h) { if (h && !h.gone) (h.mesh || h).visible = true; });
      then();
    };
    var ok = GAME.scenes && GAME.scenes.play({ id: 'stranger-' + id, shots: [{ set: set, cast: [id, 'you'], lines: ls }] }, back);
    if (!ok) back();
  }
  // a set where somebody stands, the camera out toward the road
  function spotSet(x, z) {
    return function () {
      var rp = GAME.city.nearestRoadPoint(x, z), nx = rp.x - x, nz = rp.z - z, nl = Math.hypot(nx, nz);
      if (nl < 1) { nx = 1; nz = 0; nl = 1; }
      return { x: x, z: z, nx: nx / nl, nz: nz / nl };
    };
  }
  // what they want, a sentence or two at a time
  function pitch(d) {
    var parts = d.ask.match(/[^.!?—]+[.!?—]+["”']?\s*/g) || [d.ask], out = [], cur = '';
    parts.forEach(function (t) {
      if (cur && (cur + t).length > 110) { out.push([d.id, cur.trim()]); cur = ''; }
      cur += t;
    });
    if (cur.trim()) out.push([d.id, cur.trim()]);
    return out;
  }
  // Out of your car, at the kerb side — n spaces a party along it
  function outOf(car, look, side, n) {
    var h = car.heading + (side || 1) * Math.PI / 2, off = (car.spec.w || 1.8) / 2 + 0.9, back = (n || 0) * 1.1;
    var x = car.pos.x + Math.sin(h) * off - Math.sin(car.heading) * back, z = car.pos.z + Math.cos(h) * off - Math.cos(car.heading) * back;
    var r = GAME.resolveCircle ? GAME.resolveCircle(x, z, 0.35) : { x: x, z: z };
    var ped = GAME.peds.spawnPed(r.x, r.z, { look: look });
    if (ped) { ped.heading = car.heading; ped.mesh.rotation.y = ped.heading; }
    return ped;
  }
  // ---------- getting in ----------
  // Whoever you pick up walks to the car and gets in at a door on your side,
  // rather than being lifted out of the street the moment you pull up within
  // thirty metres (and the instant they asked, if you were sat in a car).
  // Stop near enough, and stay stopped: drive off and they wait where they
  // are. A second and third take the back doors.
  var BOARD_R = 24;
  function doorOf(car, from, n) {
    var h = car.heading, fx = Math.sin(h), fz = Math.cos(h), px = Math.cos(h), pz = -Math.sin(h);
    var side = ((from.x - car.pos.x) * px + (from.z - car.pos.z) * pz) >= 0 ? 1 : -1;
    if (n === 2) side = -side;                       // the third goes round
    var off = (car.spec.w || 1.8) / 2 + 0.45, back = n ? -0.9 : 0.5;
    return { x: car.pos.x + px * side * off + fx * back, z: car.pos.z + pz * side * off + fz * back };
  }
  function boardNear(car, ped) {
    return !!car && !!ped && !ped.gone && !ped.dead && dist(car.pos, ped.pos.x, ped.pos.z) < BOARD_R && Math.abs(car.speed) < 2;
  }
  function boardStart(j, peds, car, pace, then, dead) {
    var on = peds.filter(function (q) { return q && !q.gone && !q.dead; });
    if (!on.length) { then(j); return; }
    on.forEach(function (q) { q.jobPed = true; q.state = 'wait'; q.speed = 0; q.roundT = 0; });
    j.boarding = { peds: on, car: car, pace: pace || 3.4, then: then, dead: dead || 'Nobody is getting in now.', t: 0, back: j.obj };
  }
  // one step toward the door, or 70 degrees off it to one side (side 1 or
  // -1), pushed out of anything solid on the way. At the ped loop's own
  // 0.4 m (peds.js): at 0.35 the step went 4 cm into a post that the ped
  // loop then pushed them back out of, every frame, so here it looked like
  // a full stride and nobody was ever in the way.
  function boardMove(q, ux, uz, side, step, dd) {
    var c = side ? 0.34 : 1, s = side ? 0.94 * side : 0;
    var vx = ux * c + uz * s, vz = uz * c - ux * s;
    var x = q.pos.x + vx * step, z = q.pos.z + vz * step;
    // (the car itself is solid: right at the door they may brush it)
    if (dd > 1.2) { var rp = GAME.resolveCircle(x, z, 0.4); x = rp.x; z = rp.z; }
    return { x: x, z: z, got: Math.sqrt((x - q.pos.x) * (x - q.pos.x) + (z - q.pos.z) * (z - q.pos.z)) };
  }
  function boardStep(j, dt) {
    var b = j.boarding, car = inLand();
    for (var k = 0; k < b.peds.length; k++) if (b.peds[k].dead) { j.boarding = null; fail(b.dead); return; }
    // drove off before they were in: they stop and wait where they are
    if (car !== b.car || Math.abs(car.speed) > 3 || dist(car.pos, b.peds[0].pos.x, b.peds[0].pos.z) > BOARD_R * 1.6) {
      b.peds.forEach(function (q) { if (!q.gone) { q.speed = 0; var jt = q.mesh.userData.joints; jt.legL.rotation.x = jt.legR.rotation.x = 0; } });
      j.boarding = null;
      if (b.back) objective(b.back);
      return;
    }
    b.t += dt;
    var waiting = 0;
    for (var i = 0; i < b.peds.length; i++) {
      var q = b.peds[i];
      if (q.gone) continue;
      var d = doorOf(car, q.pos, i), dx = d.x - q.pos.x, dz = d.z - q.pos.z, dd = Math.sqrt(dx * dx + dz * dz);
      // at the door (or stuck short of it for longer than any walk takes)
      if (dd < 0.55 || b.t > 14) { GAME.peds.removePed(q); continue; }
      waiting++;
      var step = Math.min(dd, b.pace * dt), ux = dx / dd, uz = dz / dd, mv;
      if ((q.roundT || 0) > 0) {
        q.roundT -= dt;
        mv = boardMove(q, ux, uz, q.roundS, step, dd);
      } else {
        mv = boardMove(q, ux, uz, 0, step, dd);
        // Something in the way: a street lamp square on the line to the
        // door held her against it, nose to the post, until the fallback
        // above. Round it, to whichever side is open, for a stride or two.
        if (dd > 1.2 && mv.got < step * 0.3) {
          var mL = boardMove(q, ux, uz, 1, step, dd), mR = boardMove(q, ux, uz, -1, step, dd);
          q.roundS = mL.got >= mR.got ? 1 : -1; q.roundT = 0.5;
          mv = q.roundS > 0 ? mL : mR;
        }
      }
      q.heading = mv.got > 0.001 ? Math.atan2(mv.x - q.pos.x, mv.z - q.pos.z) : Math.atan2(dx, dz);
      q.pos.x = mv.x; q.pos.z = mv.z;
      q.pos.y = GAME.city.groundY(q.pos.x, q.pos.z);
      q.mesh.rotation.y = q.heading;
      q.walkPhase = (q.walkPhase || 0) + b.pace * dt * 2.4;
      var jn = q.mesh.userData.joints, sw = Math.sin(q.walkPhase) * 0.7;
      jn.legL.rotation.x = sw; jn.legR.rotation.x = -sw;
      jn.armL.rotation.x = -sw * 0.8; jn.armR.rotation.set(sw * 0.8, 0, 0);
    }
    if (!waiting) { var then = b.then; j.boarding = null; GAME.audio.pickup(); then(j); }
  }
  // back to being somebody in the street: walking, and gone by the usual
  // way of things once you are well off
  function walkOff(ped) {
    if (!ped || ped.gone || ped.dead) return;
    ped.jobPed = false; ped.stranger = null; ped.outlaw = false;
    ped.state = 'walk'; ped.wpT = 0; ped.mesh.visible = true;
  }
  // through a door: the airport gate, the observatory, the casino
  function goIn(ped, x, z, t) {
    if (!ped || ped.gone || ped.dead) return;
    ped.stranger = null; ped.jobPed = true; ped.mesh.visible = true;
    GAME.peds.walkInto(ped, x, z, t || 20);
  }
  function release(p) {
    walkOff(p.ped);
    p.ped = null;
    if (p.mark) { GAME.scene.remove(p.mark); p.mark = null; }
  }
  // the dog: at his owner's heel until they are well off, or off and away
  // from you until he is out of sight
  function stepLeavers(dt) {
    var f = GAME.focus();
    for (var i = leavers.length - 1; i >= 0; i--) {
      var L = leavers[i], m = L.mesh, dp = m.position, tx, tz, run;
      var far = dist(dp, f.x, f.z);
      var owner = L.follow && !L.follow.gone && !L.follow.dead ? L.follow : null;
      if ((L.follow && !owner) || far > 90 || (L.flee && far > 25 && !GAME.inPlainView(dp.x, dp.y + 0.4, dp.z))) {
        GAME.scene.remove(m); disposeTree(m); leavers.splice(i, 1); continue;
      }
      if (owner) {
        tx = owner.pos.x - Math.sin(owner.heading) * 1.2; tz = owner.pos.z - Math.cos(owner.heading) * 1.2;
        run = Math.min(7, dist(dp, tx, tz) * 2.4);
      } else {
        var ax = dp.x - f.x, az = dp.z - f.z, al = Math.hypot(ax, az) || 1;
        tx = dp.x + ax / al * 5; tz = dp.z + az / al * 5; run = 6;
      }
      var dx = tx - dp.x, dz = tz - dp.z, dd = Math.hypot(dx, dz), legs = m.userData.legs;
      if (dd > 0.3 && run > 0.2) {
        var st = Math.min(dd, run * dt), r = GAME.resolveCircle(dp.x + dx / dd * st, dp.z + dz / dd * st, 0.3);
        dp.x = r.x; dp.z = r.z; dp.y = GAME.city.groundY(dp.x, dp.z);
        m.rotation.y = Math.atan2(dx, dz);
        var sw = Math.sin(GAME.time * 16) * 0.6;
        if (legs) { legs[0].rotation.x = legs[3].rotation.x = sw; legs[1].rotation.x = legs[2].rotation.x = -sw; }
      } else if (legs) for (var k = 0; k < 4; k++) legs[k].rotation.x = 0;
      if (m.userData.tail) m.userData.tail.rotation.y = Math.sin(GAME.time * 12) * 0.5;
    }
  }

  // ---------- each tick ----------
  function update(dt) {
    if (!GAME.started) return;
    if (!enabled) { if (people) { if (job) tidy(); people.forEach(takeIn); } return; }
    if (!people || missing) setup();
    tend(dt);
    stepLeavers(dt);
    if (!job) { listen(); return; }
    if (job.ending) return;
    var p = P();
    job.t0 = (job.t0 || 0) + dt;
    if (p.state !== 'alive') return fail(p.state === 'busted' ? 'you got busted' : 'you went down');
    // X twice walks away from it, as from any job
    if (GAME.keyPressed('KeyX')) {
      if (GAME.time < abandonAsk) { abandon(); return; }
      abandonAsk = GAME.time + 3;
      say((GAME.controls ? GAME.controls.label('KeyX') : 'X') + ' again to walk away from ' + job.def.title, 3);
    }
    // somebody walking over to get in: the favour waits for them
    if (job.boarding) boardStep(job, dt);
    else job.def.step(job, dt);
    if (!job) return;
    stepRoute(dt);
    if (ring && ring.visible) ring.material.opacity = 0.25 + 0.12 * Math.sin(GAME.time * 4);
  }

  // the radar: the strangers waiting, and the white car / the bike / the dog
  var blipBuf = [];
  function blips() {
    var n = 0, f = GAME.focus();
    function put(x, z, color, size) {
      var b = blipBuf[n] || (blipBuf[n] = { x: 0, z: 0, color: '', size: 0 });
      b.x = x; b.z = z; b.color = color; b.size = size; n++;
    }
    if (people && !job && !GAME.onJob()) {
      for (var i = 0; i < people.length; i++) {
        var q = people[i];
        if (done(q.def.id) || !avail(q.def) || !onHours(q.def)) continue;
        if (q.def.story) put(q.at.x, q.at.z, '#ff6fb8', 4.5);   // (Lola: wherever you are)
        else if (U.dist2(q.at.x, q.at.z, f.x, f.z) < 220 * 220) put(q.at.x, q.at.z, '#c86bff', 3.5);
      }
    }
    if (job && job.husband && !job.husband.gone) put(job.husband.pos.x, job.husband.pos.z, '#f0f0f4', 3.5);
    blipBuf.length = n;
    return blipBuf;
  }

  return {
    update: update,
    blips: blips,
    abandon: abandon,
    get busy() { return !!job; },
    get enabled() { return enabled; },
    set enabled(v) { enabled = !!v; },
    get allHours() { return allHours; },
    set allHours(v) { allHours = !!v; },
    get job() { return job; },
    // the pause screen's ABANDON button, and the map's route and marker
    get activeJob() { return job ? { def: { job: false, name: job.def.title } } : null; },
    route: function () { return job && job.target ? route : null; },
    target: function () { return job ? job.target : null; },
    get done() { return doneCount(); },
    // who is still to be helped, and when they are about (Lola's TELL ME
    // ABOUT…), and whether one of them is out right now
    hours: function () {
      return DEFS.filter(function (d) { return counted(d) && avail(d) && !done(d.id); }).map(function (d) {
        return { id: d.id, who: d.who, title: d.title, hours: d.hours.slice(), text: hoursText(d), out: onHours(d) };
      });
    },
    onHours: function (id) { var d = def(id); return !!d && onHours(d); },
    isDone: function (id) { return done(id); },
    // where Lola waits for AFTER HOURS, and where the two of them watch the sun go down
    lolaSpot: function () { return lolaSpot(); },
    // (headless: her spot forgotten, as on a fresh boot before the lock-up is built)
    testForgetSpot: function () { lolaAt = null; },
    viewpoint: function () { return viewpoint(); },
    // how each of them looks in the street, for the scenes (cast.js)
    look: function (id) { return LOOK[id] || null; },
    get leavers() { return leavers.length; },
    // as many as can be reached: the mainland's, and the island's once it is open
    get total() { return reachable(); },
    // headless: who is where, and asking one of them straight away
    people: function () { if (!people || missing) setup(); return people; },
    ask: function (id) { if (!people) setup(); for (var i = 0; i < people.length; i++) if (people[i].def.id === id) { begin(people[i]); return true; } return false; },
    // headless: the favour under way, done (its thanks and its going)
    finish: function (line) { if (job && !job.ending) { win(line || ''); return true; } return false; },
    reset: function () {
      if (job) tidy(); if (people) people.forEach(takeIn); people = null; missing = false;
      leavers.forEach(function (L) { GAME.scene.remove(L.mesh); disposeTree(L.mesh); }); leavers = [];
    }
  };
})();
