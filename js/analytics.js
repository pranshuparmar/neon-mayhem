// Optional, anonymous visit counting via GoatCounter (goatcounter.com).
//
// The game must never depend on this. When the counter script is blocked,
// offline, or absent, every call here is a silent no-op — nothing is retried
// forever, nothing throws, and nothing is stored in the visitor's browser.
//
// The counter is only reached for on a real deployment: opened from file://,
// localhost, or a LAN address, this module does nothing at all and never
// touches the network, so the game keeps working offline and local play does
// not land in the numbers.
//
// It is asked for as the page loads, so a visit is anybody who opened the
// page; started-desktop and started-touch are the ones who went on to play.
//
// count.js ignores pages shown inside an iframe unless told otherwise. Game
// portals embed the live URL in one, so allow_frame is switched on: those
// plays are counted, with the portal's page as the referrer. A copy a portal
// scraped before this setting existed carries the old file, so when it is
// shown in a frame it still goes uncounted.
//
// GoatCounter takes four hits a second from one browser (its address and its
// name) and refuses the rest — and a beacon never hears the refusal, so what
// is over the limit is lost without a word. Things happen in clumps here: a
// job passed is its own event, the story's, the bridges', the card's and a
// tip, all in one tick. So events wait their turn: one every GAP, never more
// than three in a second, which leaves the fourth for the page's own count,
// sent by count.js itself. Only on the way out of the page, with no later to
// wait for, does what is left go at once, up to the limit.
//
// count.js loads async, so events fired before it arrives wait in the same
// line; if it never arrives they are quietly dropped. Each event counts at
// most once per page load — the interesting figures are per-visit ratios
// (started vs finished), not repeat presses.
//
// An event has a name, which is what is counted and never changes, and may
// have a title, which is only how it reads on the dashboard: 'race2' is
// nobody's idea of DOWNTOWN DASH. Without one, the name with its dashes out.
GAME.analytics = (function () {
  var ENDPOINT = 'https://neon-mayhem.goatcounter.com/count';
  var LIMIT = 4, WINDOW = 1100, GAP = 400;   // hits, and ms (a second, and some for the road)
  var seen = {}, queue = [], sent = [], timer = null, ready = false, dead = false;

  // Where the page was opened from does not change while it is open, and
  // track() is asked every tick in the air: the answer is worked out once.
  var local = null;
  function isLocal() {
    if (local === null) local = checkLocal();
    return local;
  }
  function checkLocal() {
    try {
      if (location.protocol === 'file:') return true;
      var h = location.hostname;
      if (!h || h === 'localhost' || h === '127.0.0.1' || h === '0.0.0.0' || h === '[::1]' || h === '::1') return true;
      if (h.slice(-6) === '.local') return true;
      return /^192\.168\./.test(h) || /^10\./.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h);
    } catch (e) { return true; }
  }

  function start() {
    if (isLocal()) return;
    var s = document.createElement('script');
    s.async = true;
    s.setAttribute('data-goatcounter', ENDPOINT);
    s.setAttribute('data-goatcounter-settings', '{"allow_frame": true}');
    s.src = 'https://gc.zgo.at/count.js';
    s.onload = loaded;
    s.onerror = giveUp;   // blocked: stop caring
    (document.head || document.documentElement).appendChild(s);
    window.addEventListener('pagehide', leaving);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') leaving(); });
  }
  function giveUp() { dead = true; queue.length = 0; }
  function loaded() {
    var gc = window.goatcounter;
    // (some blockers answer with an empty script)
    if (!gc || typeof gc.count !== 'function') { giveUp(); return; }
    ready = true;
    sent.push(performance.now());   // it counted the page as it ran
    pump();
  }

  // how long until one more would still be no more than n in the window
  function wait(n) {
    return sent.length < n ? 0 : Math.max(0, sent[sent.length - n] + WINDOW - performance.now());
  }
  function send() {
    var e = queue.shift();
    sent.push(performance.now());
    if (sent.length > LIMIT) sent.shift();
    try {
      window.goatcounter.count({ path: e.name, title: e.title, event: true });
    } catch (err) {
      // counting must never surface an error into the game
    }
  }
  function pump() {
    if (timer || !ready || !queue.length) return;
    var last = sent[sent.length - 1];
    var ms = Math.max(wait(LIMIT - 1), last + GAP - performance.now());
    if (ms > 0) { timer = setTimeout(function () { timer = null; pump(); }, ms); return; }
    send();
    pump();
  }
  function leaving() {
    while (ready && queue.length && wait(LIMIT) <= 0) send();
  }

  function track(name, title) {
    if (!name || dead || seen[name] || isLocal()) return;
    seen[name] = 1;
    queue.push({ name: name, title: title || name.replace(/-/g, ' ') });
    pump();
  }

  start();
  return { track: track };
})();

// one call site for the rest of the game; harmless everywhere
GAME.track = function (name, title) { GAME.analytics.track(name, title); };
