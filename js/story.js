// The story: one road through Costa Rosa, walked in order.
//
// Every marked job used to be open from the first minute, in any order, as
// often as you liked: four of anything (or every stunt jump) opened the
// bridges, and HIGH TIDE — Rico's last stand — could be the first real job
// you took, and the tenth time you killed him. Now the jobs that tell the
// story are a chain. One ring is out at a time, each is played once, and
// what it changes in the town (whose streets, the bridges, Rico's price on
// you) follows where the chain has got to. The rest of the work — races,
// odd jobs, a rampage, the regatta — is side work: it opens as the story
// gets to it and can be run as often as you like for a better time.
//
// Where the story stands is its own record (GAME.prefs.story), not the
// table of best times it used to be read from. A save from before the
// chain is walked along it once: whatever it had already done counts.
GAME.story = (function () {
  // In the order it is played. Each is a mission def's id (missions.js),
  // but for 'arrival' (prologue.js: the flight in and the ride with Teo)
  // and 'heist' (heist.js: the Savings & Loan, four parts of its own).
  var CHAIN = [
    // ACT I — THE STRIP
    'arrival', 'courier2', 'race0', 'rampage0', 'courier1', 'tide',
    // ACT II — THE HARBOUR
    'rampage1', 'hit0', 'hit1', 'vega', 'villa',
    // ACT III — ISLA VERDE
    'race3', 'courier3', 'rampage3', 'heist', 'rat', 'hit2'
  ];
  var ACTS = [{ name: 'THE STRIP', from: 'arrival' }, { name: 'THE HARBOUR', from: 'rampage1' }, { name: 'ISLA VERDE', from: 'race3' }];
  var NAMES = { arrival: 'THE LAST SEAT', heist: 'THE BIG SCORE' };
  // Side work, and the story step that opens each: a job somebody hands you
  // once the town knows your name, not before.
  var SIDE = {
    race2: 'race0',       // DOWNTOWN DASH — the racers want a rematch
    rampage2: 'rampage0', // UPTOWN HAVOC
    courier0: 'courier1', // HOT PLATES
    race1: 'rampage1',    // HARBOUR LOOP — once the harbour has heard of you
    boat0: 'hit1',        // BAY REGATTA — the harbour is the Señora's
    boat1: 'hit1',        // CONTRABAND
    race4: 'villa',       // MIRADOR RUN — over the bridges
    hit3: 'hit2'          // LEFTOVERS — Rico's loyalists, after the story
  };
  // what Lola pages when the next of them is ready for you: who wants you,
  // and where (the ring is on the map by then)
  var CALLS = {
    courier2: 'Lola, at the lock-up. The beach bars need their supplies — the ring\'s on your map. Then the takings come to me.',
    race0: 'The strip racers meet tonight. Teo put your name down — the ring\'s on the strip. Win, kid.',
    rampage0: 'Somebody\'s selling on the Señora\'s strip without asking. Corner\'s on your map. Make a mess they\'ll remember.',
    courier1: 'Envelopes need moving. The ring\'s on your map. Don\'t open them, don\'t be late.',
    tide: 'Saturday at the Neon Tide, and the Señora wants you on the door. Teo\'s running late. Ring\'s at the club.',
    rampage1: 'Rico\'s crews walked into our warehouses on the harbour last night. The Señora wants them back. Ring\'s on your map.',
    hit0: 'Rico\'s collector is making his rounds on our strip. The Señora wants him out of business — ring\'s on your map.',
    hit1: 'A Salazar bookkeeper is skipping town with Rico\'s books. The Señora wants that book. Ring\'s on your map.',
    vega: 'It\'s Friday. Manny pays the councilman at the Lucky Gull tonight. Bring a camera — the ring\'s at the foot of the pier.',
    villa: 'The Señora says it\'s time. Villa Salazar, up in Las Colinas. Ring\'s on the road below it.',
    race3: 'You\'re on Isla Verde now. The rich kids race the Alta Verde switchbacks — win it, and the island hears your name.',
    courier3: 'The ice cream factory in Puerto Dorado moves Rico\'s product. The Señora wants it moving ours. Ring\'s on your map.',
    rampage3: 'Rico\'s lieutenant holds Puerto Dorado. The Señora wants the town shaken till he falls out of it.',
    heist: 'The Señora has something bigger than a ring on a map. Call me — THE BIG SCORE.',
    rat: 'The Señora wants you at the lock-up. Now. It\'s about the bank.',
    // (the Señora pages nobody — that is what Lola is for — but for this)
    hit2: ['CELESTE', 'This ends today, kid. Rico runs for the marina at high tide. The ring is on your map.']
  };
  // (and the last of it, once Rico is gone: what is left to do)
  var AFTER = 'That was the last of it, kid. The town is yours. One of Rico\'s leftovers is still driving round like he owns the place — there\'s a ring at the lock-up whenever you want him. Any story job you want to play again: call me, REPLAY. And somebody told me about tapes hidden all over town…';
  var enabled = true;
  var callT = -1, called = null;

  function bests() { return GAME.bests || {}; }
  function anyBest() { for (var k in bests()) return true; return false; }
  function heistStep() { return (GAME.prefs && GAME.prefs.heist && GAME.prefs.heist.step) || 0; }
  // the record from before there was a chain: a best on file was a job done
  function didBefore(id) {
    if (id === 'heist') return heistStep() >= 4;
    if (id === 'arrival') return true;            // an old save is already in town
    return bests()[id] !== undefined;
  }
  // and the bridges as the old rule had them: four marked jobs, or every jump
  function oldBridges() {
    var n = 0, M = GAME.missions, b = bests();
    if (M) M.DEFS.forEach(function (d) { if (!d.isNew && b[d.id] !== undefined) n++; });
    var st = GAME.prefs && GAME.prefs.stunts;
    return n >= 4 || !!(st && st.rewarded) || !!(GAME.stunts && GAME.stunts.complete);
  }
  function migrate() {
    var s = { step: 0 }, pr = GAME.prefs || {};
    if (anyBest() || pr.storyIntro || heistStep() > 0) {
      s.legacy = true;
      // Rico already went down on his marina: that story is over
      if (bests().hit2 !== undefined) s.step = CHAIN.length;
      else while (s.step < CHAIN.length && didBefore(CHAIN[s.step])) s.step++;
      // and bridges that were open stay open: nobody is shut out of a place
      // they have already been
      if (oldBridges()) s.bridges = true;
    }
    return s;
  }
  function state() {
    GAME.prefs = GAME.prefs || {};
    if (!GAME.prefs.story) GAME.prefs.story = migrate();
    return GAME.prefs.story;
  }

  function index(id) { return CHAIN.indexOf(id); }
  function next() { var s = state(); return s.step < CHAIN.length ? CHAIN[s.step] : null; }
  function complete() { return state().step >= CHAIN.length; }
  // done in the story. With the chain switched off (the regression suite plays
  // the jobs as they were), a job is done when it has a best on file.
  function passed(id) {
    if (!enabled) return id === 'heist' ? heistStep() >= 4 : id === 'arrival' || bests()[id] !== undefined;
    var i = index(id);
    return i >= 0 && i < state().step;
  }
  function isStory(id) { return index(id) >= 0; }
  // The first day: from the plane until BEACH RUN is delivered, the city
  // keeps its side business to itself, so the way in is one road. No street
  // happenings (streetlife.js), no strangers, no cheats, every door shut
  // (shops.js) and the respray, no side jobs, shifts, jumps, tapes, export
  // or toy race, nothing lying about to pick up, and no front pages. It all
  // comes out the moment the first delivery is in.
  function firstDay() { return enabled && !passed('courier2'); }
  // ...and what is said to anything tried meanwhile: Teo's ride, then
  // nothing in particular until Lola has said hello, then her first job
  function holdText() {
    if (!passed('arrival')) return 'Not now — Teo\'s waiting on his ride.';
    if (GAME.lola && GAME.lola.known && !GAME.lola.known()) return 'Not now.';
    return 'Not yet — BEACH RUN first. The gold ring on your map.';
  }
  // whether a mission's ring is out: the story's next one, or side work it
  // has opened (and any side job you had already run before the chain came)
  function available(d) {
    if (!enabled) return !d.isNew;
    if (isStory(d.id)) return next() === d.id;
    if (firstDay()) return false;
    var from = SIDE[d.id];
    return !from || passed(from) || bests()[d.id] !== undefined;
  }
  function sideFrom(id) { return SIDE[id] || null; }
  function bridgesOpen() { return enabled ? passed('vega') || !!state().bridges : oldBridges(); }
  function actOf(id) {
    var i = index(id), a = 0;
    for (var k = 0; k < ACTS.length; k++) if (i >= index(ACTS[k].from)) a = k;
    return a;
  }

  // A story job done: the chain moves on — past anything an old save had
  // already done out of order — and the next one is called in a moment.
  function advance(id) {
    if (!enabled || next() !== id) return false;
    var s = state();
    s.step++;
    if (s.legacy) while (s.step < CHAIN.length && didBefore(CHAIN[s.step])) s.step++;
    if (GAME.track) GAME.track('story-' + id);
    // what the step opened: side work, named once
    var opened = [];
    for (var k in SIDE) if (SIDE[k] === id && bests()[k] === undefined) opened.push(k);
    var M = GAME.missions, names = opened.map(function (k) {
      var d = M && M.DEFS.filter(function (x) { return x.id === k; })[0];
      return d ? d.name : k;
    });
    if (names.length) s.newSide = names;
    callT = 2.5; called = null;
    if (GAME.save) GAME.save();
    return true;
  }

  // Lola's call for whatever is next, once the screen is clear: after the
  // result card, any scene, and the job itself
  function update(dt) {
    if (!enabled || callT < 0 || !GAME.started) return;
    if (GAME.shareOpen || GAME.sceneOpen || GAME.lolaOpen || GAME.paused) return;
    if ((GAME.missions && GAME.missions.active) || (GAME.onJob && GAME.onJob())) return;
    if (GAME.player.state !== 'alive') return;
    callT -= dt;
    if (callT > 0) return;
    callT = -1;
    var s = state(), n = next();
    if (s.newSide && s.newSide.length) {
      GAME.hud.message('New on your map: ' + s.newSide.join(', ') + ' — side work, run it as often as you like.', 5);
      s.newSide = null;
    }
    // (the big score is begun from her menu: once it is, she has called)
    if (n === 'heist' && GAME.heist && (GAME.heist.busy || GAME.heist.step > 0)) called = n;
    if (n && CALLS[n] && called !== n) {
      called = n;
      var c = CALLS[n], from = Array.isArray(c) ? c[0] : 'LOLA', text = Array.isArray(c) ? c[1] : c;
      if (GAME.hud && GAME.hud.pager) GAME.hud.pager(from, text, 9);
    } else if (!n && called !== 'after') {
      called = 'after';
      if (GAME.hud && GAME.hud.pager) GAME.hud.pager('LOLA', AFTER, 10);
    }
    if (GAME.save) GAME.save();
  }

  return {
    CHAIN: CHAIN,
    get enabled() { return enabled; },
    set enabled(v) { enabled = !!v; },
    next: next,
    get complete() { return complete(); },
    passed: passed,
    firstDay: firstDay,
    holdText: holdText,
    isStory: isStory,
    available: available,
    sideFrom: sideFrom,
    bridgesOpen: bridgesOpen,
    advance: advance,
    update: update,
    index: index,
    actOf: actOf,
    actName: function (id) { return ACTS[actOf(id)].name; },
    name: function (id) {
      if (NAMES[id]) return NAMES[id];
      var M = GAME.missions, d = M && M.DEFS.filter(function (x) { return x.id === id; })[0];
      return d ? d.name : id;
    },
    call: function (id) { var c = CALLS[id]; return Array.isArray(c) ? c[1] : c || ''; },
    // somebody else has called you about this one already (guide.js)
    hush: function (id) { called = id; },
    // how far along, for the pause screen and Lola's tally
    get step() { return Math.min(state().step, CHAIN.length); },
    // headless: put the story at a step (an index or a chain id)
    set step(v) { var s = state(); s.step = typeof v === 'string' ? Math.max(0, index(v)) : Math.max(0, Math.min(CHAIN.length, v | 0)); callT = -1; },
    get total() { return CHAIN.length; },
    get legacy() { return !!state().legacy; },
    // the record as an old save would be walked into it (headless)
    testMigrate: function () { return migrate(); }
  };
})();
// (the same question, from anywhere, story or no story)
GAME.firstDay = function () { return !!(GAME.story && GAME.story.firstDay()); };
