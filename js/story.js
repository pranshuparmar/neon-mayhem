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
  // and 'heist' (heist.js: the Savings & Loan, four parts of its own), the
  // night calls (call1-3: a call to Lola's own line, after dark — below) and
  // 'afterhours' (strangers.js: Lola, the lighthouse and the sunset, and the
  // credits after it).
  var CHAIN = [
    // ACT I — THE STRIP
    'arrival', 'courier2', 'race0', 'rampage0', 'courier1', 'tide', 'call1',
    // ACT II — THE HARBOUR
    'rampage1', 'hit0', 'hit1', 'vega', 'villa', 'call2',
    // ACT III — ISLA VERDE
    'race3', 'courier3', 'rampage3', 'heist', 'rat', 'call3', 'hit2', 'afterhours'
  ];
  // (the chain as it was before the calls and AFTER HOURS: a save holds its
  // place in it as a number, so one from then is read along this one)
  var OLD = ['arrival', 'courier2', 'race0', 'rampage0', 'courier1', 'tide', 'rampage1', 'hit0', 'hit1', 'vega', 'villa',
    'race3', 'courier3', 'rampage3', 'heist', 'rat', 'hit2'];
  var ACTS = [{ name: 'THE STRIP', from: 'arrival' }, { name: 'THE HARBOUR', from: 'rampage1' }, { name: 'ISLA VERDE', from: 'race3' }];
  var NAMES = { arrival: 'THE LAST SEAT', heist: 'THE BIG SCORE', call1: 'OFF THE RECORD', call2: 'THE PIN ON THE MAP', call3: 'RINGING OUT', afterhours: 'AFTER HOURS' };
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
    hit3: 'afterhours'    // LEFTOVERS — Rico's loyalists, after the story (its ring is at the
                          // lock-up, where Lola waits for AFTER HOURS: not out until she has gone)
  };
  // what Lola pages when the next of them is ready for you: who wants you,
  // and where (the ring is on the map by then)
  var CALLS = {
    courier2: 'Lola, at the lock-up. The beach bars need their supplies — the ring\'s on your map. Then the takings come to me.',
    race0: 'The strip racers meet tonight. Teo put your name down — the ring\'s on the strip. Win it.',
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
    hit2: ['CELESTE', 'This ends today, kid. Rico runs for the marina at high tide. The ring is on your map.'],
    // the night calls: hers to ask for, yours to make (and the last of them
    // the Señora's, because after the docks Lola won't)
    call1: function () { return 'Call me tonight, once it\'s dark. My own line — not the switchboard. (' + lKey() + ')'; },
    call2: function () { return 'Before you go over the bridges — call me tonight. Late. My line. (' + lKey() + ')'; },
    call3: function () { return ['CELESTE', 'Rico sails at six tomorrow, on the tide. Tonight, call Lola. She won\'t call you — not after the docks. (' + lKey() + ')']; },
    afterhours: 'I\'m off the switchboard tomorrow, one till five. Outside the lock-up. Bring a car — a nice one.'
  };
  // (and the last of it, after the lighthouse and the credits: what is left)
  var AFTER = 'Thank you for the lighthouse. That was the last of it — the town is yours. One of Rico\'s leftovers is still driving round like he owns the place — there\'s a ring at the lock-up whenever you want him. Any story job you want to play again: call me, REPLAY. And somebody told me about tapes hidden all over town…';
  var enabled = true;
  var callT = -1, called = null, backT = -1;
  // how she is reached, said the way this player reaches her
  function lKey() {
    if (GAME.isTouch) return 'the 📟 button';
    if (GAME.controls && GAME.controls.usingPad && GAME.controls.usingPad()) return 'ASK LOLA on the pause screen';
    return GAME.controls ? GAME.controls.label('KeyL') : 'L';
  }

  function bests() { return GAME.bests || {}; }
  function anyBest() { for (var k in bests()) return true; return false; }
  function heistStep() { return (GAME.prefs && GAME.prefs.heist && GAME.prefs.heist.step) || 0; }
  // the record from before there was a chain: a best on file was a job done
  function didBefore(id) {
    if (id === 'heist') return heistStep() >= 4;
    if (id === 'arrival') return true;            // an old save is already in town
    // (a call from before there were calls: made, if what came after it was)
    if (isCall(id)) return didBefore(CHAIN[index(id) + 1]);
    if (id === 'afterhours') return false;
    return bests()[id] !== undefined;
  }
  // and the bridges as the old rule had them: four marked jobs, or every jump
  function oldBridges() {
    var n = 0, M = GAME.missions, b = bests();
    if (M) M.DEFS.forEach(function (d) { if (!d.isNew && b[d.id] !== undefined) n++; });
    var st = GAME.prefs && GAME.prefs.stunts;
    return n >= 4 || !!(st && st.rewarded) || !!(GAME.stunts && GAME.stunts.complete);
  }
  // ...and the rest of what a save from before the chain can hold that is
  // not a mission best: jumps found, tapes, favours done, a home, a car in
  // the garage, a business. Somebody with any of that has been in town a
  // while — not off the plane, and not on a first day with it all shut.
  function some(o) {
    if (!o) return false;
    if (Array.isArray(o)) return o.length > 0;
    for (var k in o) if (o[k]) return true;
    return false;
  }
  function playedBefore(pr) {
    var st = pr.stunts || {};
    return some(st.found) || some(st.isla) || !!st.rewarded || some(pr.strangers) || some(pr.safehouses) ||
      some(pr.garage) || some(pr.tapes && pr.tapes.got) || some(pr.business && pr.business.owned);
  }
  function migrate() {
    var s = { step: 0, v: 2 }, pr = GAME.prefs || {};
    if (anyBest() || pr.storyIntro || heistStep() > 0 || playedBefore(pr)) {
      s.legacy = true;
      // Rico already went down on his marina: all that is left is the
      // evening off with Lola (AFTER HOURS), and the credits
      if (bests().hit2 !== undefined) s.step = index('afterhours');
      else while (s.step < CHAIN.length && didBefore(CHAIN[s.step])) s.step++;
    }
    // and bridges that were open stay open, whatever else the save had done:
    // nobody is shut out of a place they have already been
    if (oldBridges()) s.bridges = true;
    return s;
  }
  function state() {
    GAME.prefs = GAME.prefs || {};
    if (!GAME.prefs.story) GAME.prefs.story = migrate();
    var s = GAME.prefs.story;
    if (!s.v) restep(s);
    return s;
  }
  // A save from before the night calls had its place as a number along the
  // old chain: the same job, along this one. One just past a job that a call
  // now follows is put on the call (you have just come from the Tide, the
  // villa or the docks); a finished story has AFTER HOURS still to come.
  function restep(s) {
    var n = typeof s.step === 'number' ? s.step : 0;
    if (n >= OLD.length) s.step = index('afterhours');
    else {
      var i = index(OLD[n]);
      if (i > 0 && isCall(CHAIN[i - 1])) i--;
      s.step = Math.max(0, i);
    }
    s.v = 2;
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
  function isCall(id) { return /^call\d$/.test(id || ''); }
  // The first day: from the plane until BEACH RUN is delivered, the city
  // keeps its side business to itself, so the way in is one road. No street
  // happenings (streetlife.js), no strangers, no cheats, every door shut
  // (shops.js) and the respray, no side jobs, shifts, jumps, tapes, export
  // or toy race, nothing lying about to pick up, and no front pages. It all
  // comes out the moment the first delivery is in. (A save from before the
  // chain has had its first day: its BEACH RUN may still be to run, but its
  // homes, shops and the rest stay open.)
  function firstDay() { return enabled && !passed('courier2') && !state().legacy; }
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

  // ---------- the night calls ----------
  // Three times the story waits on a call: after the Neon Tide, before the
  // bridges, and the night before high tide. No ring on the map — Lola asks
  // you to call her own line, not the switchboard, once it is dark (seven at
  // night to five in the morning, the hours her hello calls late; any time
  // with the clock pinned), and calling her then (L, her 📟, ASK LOLA) is the
  // call: a scene on the phone, and the story goes on. The third time she
  // does not pick up — it rings out, and a little later she pages to say
  // sorry, call back.
  function hourNow() { return ((((GAME.dayPhase || 0) % 1) + 1) % 1) * 24; }
  function dark() {
    if (GAME.timeMode && GAME.timeMode !== 'auto') return true;
    var h = hourNow();
    return h >= 19 || h < 5;
  }
  // nothing else on: a job, the law, a scene, a card
  function free() {
    var P = GAME.player;
    return !!GAME.started && !GAME.sceneOpen && !GAME.shareOpen && !(GAME.missions && GAME.missions.active) &&
      !(GAME.onJob && GAME.onJob()) && !!P && P.state === 'alive' && !(GAME.police && GAME.police.wanted > 0) && !(GAME.credits && GAME.credits.active);
  }
  function ringing() { var n = next(); return enabled && isCall(n) && dark() && free() ? n : null; }
  function me() { return GAME.cast ? GAME.cast.first('you') : 'Danny'; }
  var NIGHT = {
    // after the Neon Tide: the first time anybody called her back
    call1: function () { return [
      ['lola', 'You called.', 'surprised'],
      ['you', 'You said to.', 'warm'],
      ['lola', 'I say a lot of things to a lot of people. Most of them don\'t.', 'warm'],
      ['lola', 'This isn\'t the switchboard. Nobody logs this line. The Señora has one rule about her phones — nobody gets special treatment.', 'neutral'],
      ['you', 'Is that what this is?', 'smug'],
      ['lola', 'This is me not sleeping.', 'shy'],
      ['lola', 'I was nineteen when I walked into the Tide looking for work. She put me on the phone behind the bar, and I never got off it.', 'sad'],
      ['lola', 'Every page in this town goes through me. Nobody ever calls back.', 'sad'],
      ['you', 'Somebody just did.', 'warm'],
      ['lola', '…Go to sleep, ' + me() + '.', 'shy']]; },
    // before the bridges: the pin on her map
    call2: function () { return [
      ['lola', 'You\'re going over tomorrow.', 'worried'],
      ['you', 'That\'s the job.', 'neutral'],
      ['lola', 'I\'ve never been. All the people I\'ve sent across that water, and I\'ve never been across it.', 'sad'],
      ['you', 'Never?', 'surprised'],
      ['lola', 'I don\'t drive. Don\'t laugh. The girl who sends every car in Costa Rosa somewhere has never driven one.', 'shy'],
      ['you', 'I\'ll take you. When this is done.', 'warm'],
      ['lola', 'There\'s a lighthouse on the island\'s south-west point. I\'ve had a pin in it on my map for years. It doesn\'t mean anything. I just like the pin.', 'warm'],
      ['you', 'Then that\'s where.', 'happy'],
      ['lola', 'Come back from the island, ' + me() + '. That\'s not a request.', 'worried']]; },
    // the night before high tide, after the docks
    call3: function () { return [
      ['lola', 'I didn\'t pick up. I\'m sorry.', 'sad'],
      ['you', 'I watched your docks.', 'sad'],
      ['lola', 'I know. I watched you watch them, from the window. I have never wanted anybody to find nothing so badly.', 'sad'],
      ['lola', 'Teo taught me to play cards. Did you know that? He let me win for a year before I noticed.', 'warm'],
      ['you', 'He said something. At the end.', 'sad'],
      ['lola', 'What?', 'worried'],
      ['you', 'That you were sweet on me. Since the beach bars.', 'shy'],
      ['lola', '…He always did talk too much.', 'shy'],
      ['lola', 'Six o\'clock. Rico\'s boat. Come back from the marina — and then come and find me.', 'warm']]; }
  };
  // with the scenes switched off, the call is her last word, on the pager
  var NIGHT_PAGE = {
    call1: 'This line isn\'t the switchboard — nobody logs it. Nobody ever calls back, you know. You did. …Go to sleep.',
    call2: 'I\'ve never been over that water. There\'s a lighthouse on the island I\'ve had a pin in for years. Come back from the island. That\'s not a request.',
    call3: 'I watched you watch my docks. Come back from the marina tomorrow — and then come and find me.'
  };
  // Calling her when a call is what the story is waiting on: true if it was
  // that (the call, or her line ringing out), false for her menu as usual
  function ring() {
    var id = ringing();
    if (!id) return false;
    var s = state();
    if (id === 'call3' && !s.back) {
      if (!s.rang && GAME.track) GAME.track('story-started-call3', 'Story started: ' + NAMES.call3);
      s.rang = (s.rang || 0) + 1;
      if (GAME.audio && GAME.audio.pagerBeep) GAME.audio.pagerBeep();
      GAME.hud.message(s.rang > 1 ? 'Still nothing. Her line rings until it stops.' : 'Her line rings and rings. Nobody picks up.', 3.5);
      if (backT < 0) backT = 25;
      if (GAME.save) GAME.save();
      return true;
    }
    if (GAME.track && id !== 'call3') GAME.track('story-started-' + id, 'Story started: ' + NAMES[id]);
    var ok = GAME.scenes && GAME.scenes.play({ id: 'night-' + id, shots: [{ set: null, lines: NIGHT[id]() }] }, function () { advance(id); });
    if (!ok) {
      if (GAME.hud && GAME.hud.pager) GAME.hud.pager('LOLA', NIGHT_PAGE[id], 9);
      advance(id);
    }
    return true;
  }
  // what she says about it from the switchboard, in the daytime (lola.js)
  function callHint() {
    var n = next();
    if (!isCall(n)) return '';
    if (dark()) {
      if (GAME.police && GAME.police.wanted > 0) return 'Lose the law first. Then call me — my own line, not this one.';
      return 'It\'s dark. Call me — my own line, not this one. (' + lKey() + ', once you\'re done here.)';
    }
    var h = hourNow(), mins = Math.max(1, Math.ceil((19 - h) * (GAME.DAY_SECONDS || 720) / 24 / 60));
    var when = 'It gets dark about seven — that\'s ' + (mins === 1 ? 'a minute' : 'about ' + mins + ' minutes') + ' from now.';
    if (n === 'call3') return 'Rico sails on tomorrow\'s tide, at six. Tonight… call, if you want. I don\'t know if I\'ll pick up. ' + when;
    return 'Tonight, once it\'s dark — call me. My own line, not the switchboard. ' + when + ' Plenty in town to keep you busy till then.';
  }
  // the third call's ring-out: a little later, she pages to say sorry
  function stepCalls(dt) {
    var n = next(), s = state();
    if (n !== 'call3' || !s.rang || s.back) { backT = -1; return; }
    if (backT < 0) backT = 25;
    if (!free() || GAME.lolaOpen || GAME.paused) return;
    backT -= dt;
    if (backT > 0) return;
    backT = -1;
    s.back = true;
    if (GAME.hud && GAME.hud.pager) GAME.hud.pager('LOLA', '…Sorry. I saw it was you. Call me back. (' + lKey() + ')', 9);
    if (GAME.save) GAME.save();
  }
  // and once it is dark, if the call has not been made: a word to say so
  // (once per call — and after a reload too, when her first page is gone)
  function nudge() {
    var n = next(), s = state();
    if (!isCall(n) || s.nudged === n || !dark() || !free() || GAME.lolaOpen || GAME.paused || callT >= 0) return;
    s.nudged = n;
    if (n === 'call3') GAME.hud.message('It\'s dark. Call Lola — ' + lKey() + '.', 4);
    else if (GAME.hud && GAME.hud.pager) GAME.hud.pager('LOLA', 'It\'s dark. Call me. (' + lKey() + ')', 7);
  }

  // A story job done: the chain moves on — past anything an old save had
  // already done out of order — and the next one is called in a moment.
  function advance(id) {
    if (!enabled || next() !== id) return false;
    var s = state();
    s.step++;
    if (s.legacy) while (s.step < CHAIN.length && didBefore(CHAIN[s.step])) s.step++;
    if (GAME.track) GAME.track('story-' + id, 'Story passed: ' + GAME.story.name(id));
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
    if (!enabled || !GAME.started) return;
    stepCalls(dt);
    nudge();
    if (callT < 0) return;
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
      var c = typeof CALLS[n] === 'function' ? CALLS[n]() : CALLS[n], from = Array.isArray(c) ? c[0] : 'LOLA', text = Array.isArray(c) ? c[1] : c;
      if (GAME.hud && GAME.hud.pager) GAME.hud.pager(from, text, 9);
      // (dark already: that was the word to call, there is no other)
      if (isCall(n) && dark()) s.nudged = n;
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
    call: function (id) { var c = typeof CALLS[id] === 'function' ? CALLS[id]() : CALLS[id]; return Array.isArray(c) ? c[1] : c || ''; },
    // the night calls
    isCall: isCall,
    get dark() { return dark(); },
    get ringing() { return ringing(); },
    ring: ring,
    callHint: callHint,
    get rangOut() { var s = state(); return { rang: s.rang || 0, back: !!s.back }; },
    // somebody else has called you about this one already (guide.js)
    hush: function (id) { called = id; },
    // how far along, for the pause screen and Lola's tally
    get step() { return Math.min(state().step, CHAIN.length); },
    // headless: put the story at a step (an index or a chain id)
    set step(v) { var s = state(); s.step = typeof v === 'string' ? Math.max(0, index(v)) : Math.max(0, Math.min(CHAIN.length, v | 0)); callT = -1; s.rang = 0; s.back = false; s.nudged = null; backT = -1; },
    get total() { return CHAIN.length; },
    get legacy() { return !!state().legacy; },
    // the record as an old save would be walked into it (headless)
    testMigrate: function () { return migrate(); },
    // (and a place on the old chain, read along this one)
    testRestep: function (n) { var s = { step: n }; restep(s); return CHAIN[s.step] || null; }
  };
})();
// (the same question, from anywhere, story or no story)
GAME.firstDay = function () { return !!(GAME.story && GAME.story.firstDay()); };
