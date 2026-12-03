// The credits. Once the sun is down over the lighthouse (strangers.js:
// AFTER HOURS, the last of the story), the names go up over the town at
// dusk, the way a story ends — the people in it, who made it, where it
// lives — and then the town is yours: the world comes back up where you
// left it, and Lola pages to say so (story.js).
//
// They hold the world still the way a scene does (main.js hands them the
// tick while GAME.sceneOpen), the camera drifting high over Costa Rosa
// behind them, the title's music playing. SPACE / ENTER / a tap runs them
// faster; ESC (B, or SKIP) ends them. The links are links.
GAME.credits = (function () {
  var cur = null;
  var rolled = 0;           // (headless) how many times they have started
  var AUTHOR = { name: 'Pranshu Parmar', github: 'https://github.com/pranshuparmar', email: 'pranshu.parmar@gmail.com' };
  var REPO = 'https://github.com/pranshuparmar/neon-mayhem';
  var PLAY = 'https://pranshuparmar.github.io/neon-mayhem/';

  function $(id) { return document.getElementById(id); }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function link(href, text) {
    return '<a href="' + esc(href) + '" target="_blank" rel="noopener">' + esc(text) + '</a>';
  }
  function full(id, or) { return GAME.cast && GAME.cast.full ? GAME.cast.full(id) || or : or; }

  // what goes up, top to bottom
  function body() {
    var you = full('you', 'Danny Byrne');
    var rows = [
      ['logo', 'NEON MAYHEM'],
      ['sub', 'COSTA ROSA · 1986'],
      ['gap'],
      ['big', 'THE END'],
      ['p', 'From the last seat on the evening plane to the Señora\'s partner — and the lighthouse at sundown. You made it all the way.'],
      ['p', 'Congratulations, and thank you for playing.'],
      ['gap'],
      ['head', 'STARRING'],
      ['role', 'YOU', 'as ' + you],
      ['role', full('lola', 'Lola Reyes'), 'on the switchboard'],
      ['role', 'Celeste Navarro', 'the Señora'],
      ['role', full('teo', 'Teo Marín'), 'who carried the suitcase'],
      ['role', full('rico', 'Rico Salazar'), 'who ran out of tide'],
      ['role', 'Manny', 'at his elbow'],
      ['role', full('vega', 'Councilman Vega'), 'and his bridges'],
      ['role', full('benny', 'Benny "the Ear"'), 'who opens anything with a dial'],
      ['gap'],
      ['head', 'AND THE PEOPLE OF COSTA ROSA'],
      ['p', 'Ray · Dani · Tito · Mrs. Albescu and Biscuit · Vince · Marco and Gina'],
      ['p', 'Nina · Sal · Cookie · Gus · Lupe · Walt · Nacho, on the crane'],
      ['gap'],
      ['head', 'A GAME BY'],
      ['name', AUTHOR.name],
      ['link', AUTHOR.github, AUTHOR.github.replace(/^https:\/\//, '')],
      ['link', 'mailto:' + AUTHOR.email, AUTHOR.email],
      ['gap'],
      ['head', 'THE GAME'],
      ['link', REPO, REPO.replace(/^https:\/\//, '')],
      ['p', 'Star it, fork it, open an issue, tell a friend.'],
      ['link', PLAY, PLAY.replace(/^https:\/\//, '').replace(/\/$/, '')],
      ['gap'],
      ['head', 'BUILT WITH'],
      ['p', 'three.js and Claude'],
      ['p', 'a browser, and a lot of neon'],
      ['gap'], ['gap'],
      ['big', 'THANK YOU FOR PLAYING'],
      ['p', 'Costa Rosa is yours now. The side work, the strangers, the jumps, the tapes, the casino — the town\'s still open.'],
      ['gap']
    ];
    return rows.map(function (r) {
      switch (r[0]) {
        case 'gap': return '<div class="cr-gap"></div>';
        case 'logo': return '<div class="cr-logo">' + esc(r[1]) + '</div>';
        case 'sub': return '<div class="cr-sub">' + esc(r[1]) + '</div>';
        case 'big': return '<div class="cr-big">' + esc(r[1]) + '</div>';
        case 'head': return '<div class="cr-head">' + esc(r[1]) + '</div>';
        case 'role': return '<div class="cr-role"><span>' + esc(r[1]) + '</span><i>' + esc(r[2]) + '</i></div>';
        case 'name': return '<div class="cr-name">' + esc(r[1]) + '</div>';
        case 'link': return '<div class="cr-link">' + link(r[1], r[2]) + '</div>';
        default: return '<div class="cr-p">' + esc(r[1]) + '</div>';
      }
    }).join('');
  }

  var CSS = '#credits{position:fixed;inset:0;z-index:58;overflow:hidden;opacity:0;transition:opacity 1.2s ease;' +
    'background:linear-gradient(180deg,rgba(8,3,18,.92) 0%,rgba(14,5,30,.55) 22%,rgba(14,5,30,.55) 78%,rgba(8,3,18,.92) 100%);' +
    'font-family:"Segoe UI","Helvetica Neue",Arial,sans-serif;color:#f3eaff;text-align:center;cursor:pointer;user-select:none}' +
    '#credits.on{opacity:1}' +
    'body.credits-on #hud,body.credits-on #controls-bar,body.credits-on #touch-layer,body.credits-on #fs-btn,body.credits-on #pager,' +
    'body.credits-on #herald,body.credits-on #derby-tv{opacity:0!important;pointer-events:none!important;transition:opacity .6s}' +
    '#credits-roll{position:absolute;left:50%;top:0;width:min(640px,calc(100% - 32px));transform:translate(-50%,100vh);will-change:transform}' +
    '#credits .cr-logo{font-size:min(13vw,84px);font-weight:900;font-style:italic;letter-spacing:5px;line-height:1;' +
    'background:linear-gradient(180deg,#e8fbff 0%,#9df3ff 30%,#3ec7f0 48%,#173a66 52%,#9df3ff 60%,#ff7ac2 100%);' +
    '-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 0 14px rgba(80,220,255,.55)) drop-shadow(3px 5px 0 rgba(150,20,90,.85))}' +
    '#credits .cr-sub{color:#ffb3e2;font-weight:700;letter-spacing:5px;font-size:15px;margin-top:8px;text-shadow:0 0 10px rgba(255,80,170,.8)}' +
    '#credits .cr-big{font-size:min(8vw,40px);font-weight:900;letter-spacing:4px;color:#ffd36e;text-shadow:0 0 18px rgba(255,160,60,.7);margin:6px 0 14px}' +
    '#credits .cr-head{font-size:13px;font-weight:800;letter-spacing:5px;color:#8dffd8;text-shadow:0 0 10px rgba(60,255,190,.7);margin:0 0 12px}' +
    '#credits .cr-role{display:flex;justify-content:center;gap:14px;font-size:18px;line-height:1.9}' +
    '#credits .cr-role span{flex:1;text-align:right;font-weight:800;color:#ffffff}' +
    '#credits .cr-role i{flex:1;text-align:left;color:#ffb3e2;font-style:italic}' +
    '#credits .cr-name{font-size:min(8vw,34px);font-weight:900;letter-spacing:2px;color:#ffffff;text-shadow:0 0 16px rgba(255,111,184,.8);margin-bottom:8px}' +
    '#credits .cr-link{font-size:17px;line-height:1.9}' +
    '#credits .cr-link a{color:#9df3ff;text-decoration:none;border-bottom:1px solid rgba(157,243,255,.45);cursor:pointer}' +
    '#credits .cr-link a:hover{color:#ffffff;border-bottom-color:#ff7ac2}' +
    '#credits .cr-p{font-size:16px;line-height:1.7;color:#e6dcff;margin:0 auto 6px;max-width:560px}' +
    '#credits .cr-gap{height:16vh}' +
    '#credits-skip{position:absolute;right:calc(16px + env(safe-area-inset-right,0px));bottom:calc(14px + env(safe-area-inset-bottom,0px));' +
    'font-size:13px;font-weight:700;letter-spacing:2px;color:#e4e9ff;opacity:.85;padding:8px 6px;white-space:pre}' +
    '@media (max-width:520px){#credits .cr-role{flex-direction:column;gap:0;line-height:1.35;margin-bottom:10px}' +
    '#credits .cr-role span,#credits .cr-role i{text-align:center}#credits .cr-link,#credits .cr-p{font-size:15px}}';

  function build() {
    if (!$('credits-css')) {
      var st = document.createElement('style');
      st.id = 'credits-css'; st.textContent = CSS;
      document.head.appendChild(st);
    }
    var box = document.createElement('div');
    box.id = 'credits';
    box.innerHTML = '<div id="credits-roll">' + body() + '</div><div id="credits-skip"></div>';
    document.body.appendChild(box);
    // a tap or a click runs them faster; a link is a link; SKIP ends them
    box.addEventListener('pointerdown', function (e) {
      if (e.target && e.target.closest && e.target.closest('a')) return;
      e.preventDefault();
      if (e.target && e.target.id === 'credits-skip') { skip(); return; }
      faster();
    });
    var sk = $('credits-skip');
    sk.textContent = GAME.isTouch ? 'TAP · FASTER     SKIP ⏭' : 'SPACE · FASTER     ESC · SKIP';
    return box;
  }

  // ---------- rolling them ----------
  // Starts them and returns true, then calls done() when they are over; or
  // returns false at once (not in a game, already rolling) and calls nothing.
  function roll(done) {
    if (cur || !GAME.started) return false;
    var cam = GAME.cameraObj;
    var box = build(), rollEl = $('credits-roll');
    cur = { t: 0, y: 0, fast: false, done: done || null, box: box, el: rollEl, fov: cam.fov, h: 0, vh: 0, speed: 60, out: 0 };
    rolled++;
    GAME.sceneOpen = true;
    document.body.classList.add('credits-on');   // the HUD out of the way
    if (GAME.releasePointer) GAME.releasePointer();
    if (GAME.syncOverlayMusic) GAME.syncOverlayMusic();
    if (GAME.track) GAME.track('credits-rolled');
    // up from black, the names from below the screen
    requestAnimationFrame(function () { if (cur && cur.box === box) box.classList.add('on'); });
    measure();
    return true;
  }
  // about seventy seconds from the first line in to the last line out
  function measure() {
    var c = cur;
    c.vh = window.innerHeight || 720;
    c.h = c.el.offsetHeight || 2400;
    c.speed = Math.max(40, (c.h + c.vh) / 70);
  }
  function faster() { if (cur) cur.fast = !cur.fast; return true; }
  function skip() { if (cur) end(true); return true; }
  function end(skipped) {
    var c = cur;
    if (!c) return;
    cur = null;
    GAME.sceneOpen = false;
    document.body.classList.remove('credits-on');
    var cam = GAME.cameraObj;
    if (cam.fov !== c.fov) { cam.fov = c.fov; cam.updateProjectionMatrix(); }
    c.box.classList.remove('on');
    setTimeout(function () { if (c.box.parentNode) c.box.parentNode.removeChild(c.box); }, 1300);
    GAME.prefs = GAME.prefs || {};
    GAME.prefs.creditsSeen = true;
    if (GAME.save) GAME.save();
    if (GAME.syncOverlayMusic) GAME.syncOverlayMusic();
    if (GAME.regainPointer) GAME.regainPointer();
    if (GAME.track) GAME.track(skipped ? 'credits-skipped' : 'credits-done');
    if (c.done) c.done(!!skipped);
  }

  // ---------- each tick (main.js, in place of the world's) ----------
  function update(dt) {
    var c = cur;
    if (!c) return;
    c.t += dt;
    if (c.t < 0.4 || !c.h) measure();
    c.y += c.speed * (c.fast ? 5 : 1) * dt;
    c.el.style.transform = 'translate(-50%,' + Math.round(c.vh - c.y) + 'px)';
    shoot(c.t);
    if (c.y > c.h + c.vh) end(false);
  }
  // high over the town, round it slowly, the bay and the island beyond
  function shoot(t) {
    var cam = GAME.cameraObj, a = 0.6 + t * 0.03, cx = 260, cz = 60;
    cam.position.set(cx + Math.sin(a) * 560, 210, cz + Math.cos(a) * 560);
    cam.lookAt(cx + 120, 0, cz);
    if (cam.fov !== 50) { cam.fov = 50; cam.updateProjectionMatrix(); }
  }
  function key(code) {
    if (!cur) return false;
    if (code === 'Space' || code === 'Enter' || code === 'NumpadEnter') return faster();
    if (code === 'Escape' || code === 'Backspace' || code === 'KeyX') return skip();
    // (anything else is not theirs: the sound and the screen's own switches
    // go on through, as they do over a scene — main.js)
    return false;
  }

  return {
    roll: roll,
    update: update,
    key: key,
    skip: skip,
    get active() { return !!cur; },
    get rolled() { return rolled; },
    // headless: how far up they are (0..1), and what they say
    get progress() { return cur && cur.h ? Math.min(1, cur.y / (cur.h + cur.vh)) : 0; },
    text: function () { var b = $('credits-roll'); return b ? b.textContent : ''; },
    links: function () { var b = $('credits-roll'); return b ? Array.prototype.map.call(b.querySelectorAll('a'), function (a) { return a.getAttribute('href'); }) : []; },
    author: AUTHOR,
    repo: REPO
  };
})();
