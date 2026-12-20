/* Shreyash & Vaishnavi — Wedding Invitation
   Vanilla JS, no dependencies. */
(function () {
  'use strict';

  var root = document.documentElement;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var rmQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var reduce = rmQuery.matches;
  if (rmQuery.addEventListener) rmQuery.addEventListener('change', function (e) { reduce = e.matches; });
  var rand = function (a, b) { return a + Math.random() * (b - a); };
  var pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };

  var main = $('#main');
  var env = $('#envelope');
  if (main) main.inert = true; // keep page out of tab order until the envelope is opened

  /* ------------------------------------------------------------------
     MUSIC  (starts on the "Open Invitation" tap — a user gesture, so
     browsers allow it; the small round button mutes / unmutes)
     ------------------------------------------------------------------ */
  var bgm = $('#bgm');
  var musicBtn = $('#music-btn');
  var MUSIC_VOL = 0.55;
  var wantsMusic = false;      // the guest has not muted
  var fadeRaf = 0;

  function setMusicUI(on) {
    if (!musicBtn) return;
    musicBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    musicBtn.setAttribute('aria-label', on ? 'Mute music' : 'Play music');
    musicBtn.title = on ? 'Mute music' : 'Play music';
  }
  function fadeTo(target, ms, done) {
    cancelAnimationFrame(fadeRaf);
    if (!bgm) return;
    var from = bgm.volume, t0 = performance.now();
    (function step(t) {
      var k = Math.min(1, (t - t0) / ms);
      try { bgm.volume = Math.max(0, Math.min(1, from + (target - from) * k)); } catch (e) {}
      if (k < 1) fadeRaf = requestAnimationFrame(step); else if (done) done();
    })(t0);
  }
  function playMusic() {
    if (!bgm) return;
    try { bgm.volume = 0; } catch (e) {}
    var p = bgm.play();
    var ok = function () { wantsMusic = true; setMusicUI(true); fadeTo(MUSIC_VOL, 2200); };
    if (p && p.then) {
      p.then(ok).catch(function () { wantsMusic = false; setMusicUI(false); });
    } else { ok(); }
  }
  function pauseMusic() {
    wantsMusic = false; setMusicUI(false);
    fadeTo(0, 350, function () { if (!wantsMusic) bgm.pause(); });
  }
  if (musicBtn) musicBtn.addEventListener('click', function () {
    if (wantsMusic) pauseMusic(); else playMusic();
  });
  document.addEventListener('visibilitychange', function () {
    if (!bgm) return;
    if (document.hidden) { if (wantsMusic) bgm.pause(); }
    else if (wantsMusic) { var p = bgm.play(); if (p && p.catch) p.catch(function () {}); }
  });

  /* ------------------------------------------------------------------
     ENVELOPE
     ------------------------------------------------------------------ */
  var opened = false;
  function openInvitation() {
    if (opened || !env) return;
    opened = true;
    playMusic();                                   // inside the user's tap/click
    env.classList.add('opening');
    var wait = reduce ? 0 : 1750;
    setTimeout(function () {
      env.classList.add('gone');
      root.classList.remove('locked');             // restore scrolling immediately
      if (main) main.inert = false;
      if (musicBtn) musicBtn.hidden = false;
      window.scrollTo(0, 0);
      var s = $('#scratch'); if (s) { try { s.focus({ preventScroll: true }); } catch (e) {} }
      env.setAttribute('aria-hidden', 'true');
      setTimeout(function () { env.hidden = true; env.style.display = 'none'; }, 1000);
    }, wait);
  }
  var openBtn = $('#open-btn');
  if (openBtn) {
    openBtn.addEventListener('click', openInvitation);
    openBtn.focus({ preventScroll: true });
  }
  var envArt = $('#env-art');
  if (envArt) envArt.addEventListener('click', openInvitation);
  if (env) { // swallow stray scroll gestures while the envelope is closed
    env.addEventListener('touchmove', function (e) { if (!opened) e.preventDefault(); }, { passive: false });
  }

  /* ------------------------------------------------------------------
     SCRATCH TO REVEAL
     ------------------------------------------------------------------ */
  (function scratch() {
    var cv = $('#scratch-cv'), face = $('#date-face'), card = $('#date-card');
    var btn = $('#reveal-btn'), status = $('#reveal-status'), note = $('#scratch-note'), next = $('#reveal-next');
    if (!cv || !face) return;
    var ctx = cv.getContext('2d', { willReadFrequently: true });
    var w = 0, h = 0, dpr = 1, drawing = false, last = null, revealed = false, touched = false, lastCheck = 0, widthAtPaint = 0;
    var THRESHOLD = 0.5;            // reveal automatically at ~50% cleared
    var GX = 36, GY = 27, grid = new Uint8Array(GX * GY), gridCount = 0; // fallback tracker

    function paintFoil() {
      var r = face.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(10, Math.round(r.width * dpr)); h = Math.max(10, Math.round(r.height * dpr));
      widthAtPaint = r.width;
      cv.width = w; cv.height = h;
      ctx.globalCompositeOperation = 'source-over';
      var g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#c99a3c'); g.addColorStop(0.22, '#f3dc94'); g.addColorStop(0.45, '#c4912f');
      g.addColorStop(0.7, '#f6e3a6'); g.addColorStop(1, '#b8872e');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      // foil grain
      var n = Math.floor(w * h / 160), i;
      for (i = 0; i < n; i++) {
        ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,' + rand(0.05, 0.3) + ')' : 'rgba(110,70,10,' + rand(0.04, 0.16) + ')';
        ctx.fillRect(Math.random() * w, Math.random() * h, rand(1, 2.4) * dpr, rand(1, 2.4) * dpr);
      }
      // sheen streaks
      ctx.save(); ctx.globalAlpha = 0.18; ctx.strokeStyle = '#fff'; ctx.lineWidth = 6 * dpr;
      for (i = -2; i < 7; i++) { ctx.beginPath(); ctx.moveTo(i * w / 5, 0); ctx.lineTo(i * w / 5 + h * 0.5, h); ctx.stroke(); }
      ctx.restore();
      // engraved four-petal pattern
      var step = 38 * dpr; ctx.save(); ctx.strokeStyle = 'rgba(100,62,8,.22)'; ctx.lineWidth = 1.2 * dpr;
      for (var y = step / 2; y < h; y += step) for (var x = step / 2; x < w; x += step) {
        var rr = 9 * dpr; ctx.beginPath();
        ctx.moveTo(x, y - rr); ctx.quadraticCurveTo(x + rr * .5, y - rr * .5, x + rr, y);
        ctx.quadraticCurveTo(x + rr * .5, y + rr * .5, x, y + rr); ctx.quadraticCurveTo(x - rr * .5, y + rr * .5, x - rr, y);
        ctx.quadraticCurveTo(x - rr * .5, y - rr * .5, x, y - rr); ctx.stroke();
      }
      ctx.restore();
      // inner border
      ctx.strokeStyle = 'rgba(90,50,5,.55)'; ctx.lineWidth = 2 * dpr; ctx.strokeRect(8 * dpr, 8 * dpr, w - 16 * dpr, h - 16 * dpr);
      ctx.strokeStyle = 'rgba(255,245,200,.7)'; ctx.lineWidth = 1 * dpr; ctx.strokeRect(12 * dpr, 12 * dpr, w - 24 * dpr, h - 24 * dpr);
      // wax seal
      var sx = w / 2, sy = h * 0.3, sr = Math.min(w, h) * 0.12;
      var sg = ctx.createRadialGradient(sx - sr * .3, sy - sr * .3, sr * .1, sx, sy, sr);
      sg.addColorStop(0, '#b52f44'); sg.addColorStop(0.6, '#7a1628'); sg.addColorStop(1, '#4a0d18');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(243,217,143,.95)'; ctx.lineWidth = 2.2 * dpr; ctx.beginPath(); ctx.arc(sx, sy, sr * .82, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#f3d98f'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '700 ' + Math.round(sr * .68) + 'px "Cormorant Garamond", Georgia, serif'; ctx.fillText('S&V', sx, sy + sr * .04);
      // label
      ctx.fillStyle = 'rgba(74,13,24,.92)';
      ctx.font = '700 ' + Math.round(h * 0.105) + 'px "Cormorant Garamond", Georgia, serif'; ctx.fillText('Scratch Here', w / 2, h * 0.58);
      ctx.fillStyle = 'rgba(74,13,24,.78)';
      ctx.font = '700 ' + Math.round(h * 0.052) + 'px Nunito, system-ui, sans-serif';
      ctx.fillText('TO REVEAL THE DATES', w / 2, h * 0.7);
      ctx.font = Math.round(h * 0.09) + 'px Georgia, serif'; ctx.fillStyle = 'rgba(255,248,220,.9)'; ctx.fillText('✦  ✦  ✦', w / 2, h * 0.84);
      grid.fill(0); gridCount = 0;
    }

    function pos(e) {
      var r = cv.getBoundingClientRect();
      return { x: (e.clientX - r.left) * (w / r.width), y: (e.clientY - r.top) * (h / r.height) };
    }
    function brush() { return Math.max(18, Math.min(w, h) * 0.085); }
    function markGrid(p, rad) {
      var x0 = Math.max(0, Math.floor((p.x - rad * .7) / w * GX)), x1 = Math.min(GX - 1, Math.floor((p.x + rad * .7) / w * GX));
      var y0 = Math.max(0, Math.floor((p.y - rad * .7) / h * GY)), y1 = Math.min(GY - 1, Math.floor((p.y + rad * .7) / h * GY));
      for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) { var k = y * GX + x; if (!grid[k]) { grid[k] = 1; gridCount++; } }
    }
    function stroke(a, b) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = brush() * 2;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      markGrid(b, brush());
    }
    function clearedFraction() {
      try {
        var d = ctx.getImageData(0, 0, w, h).data, st = Math.max(4, Math.floor(Math.min(w, h) / 36)), c = 0, t = 0;
        for (var y = 0; y < h; y += st) for (var x = 0; x < w; x += st) { t++; if (d[(y * w + x) * 4 + 3] < 40) c++; }
        return c / t;
      } catch (err) { return (gridCount / (GX * GY)) * 0.8; }
    }
    function check(force) {
      var now = performance.now();
      if (!force && now - lastCheck < 160) return;
      lastCheck = now;
      if (clearedFraction() >= THRESHOLD) reveal('scratch');
    }

    // A flower follows the pointer over the scratch card — for mouse, pen AND touch, on every
    // screen (the card hides the OS cursor via CSS, so this flower is the only pointer shown here).
    var flower = document.createElement('div');
    flower.className = 'scratch-flower'; flower.setAttribute('aria-hidden', 'true');
    document.body.appendChild(flower);
    function moveFlower(e) { flower.style.left = e.clientX + 'px'; flower.style.top = e.clientY + 'px'; }
    function showFlower(e) { if (revealed) return; moveFlower(e); flower.classList.add('show'); }
    function hideFlower() { flower.classList.remove('show'); }

    function onDown(e) {
      if (revealed) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      drawing = true; last = pos(e);
      try { cv.setPointerCapture(e.pointerId); } catch (err) {}
      if (!touched) { touched = true; if (note) note.classList.add('hide'); }
      showFlower(e);
      stroke(last, { x: last.x + 0.1, y: last.y + 0.1 });
      e.preventDefault();
    }
    function onMove(e) {
      if (revealed) return;
      showFlower(e);                      // track on hover and while scratching
      if (!drawing) return;
      var evs = (e.getCoalescedEvents && e.getCoalescedEvents()) || [e];
      for (var i = 0; i < evs.length; i++) { var p = pos(evs[i]); stroke(last, p); last = p; }
      check(false);
      e.preventDefault();
    }
    function onUp(e) {
      // A mouse keeps hovering after release (keep the flower); a lifted finger/pen has no hover.
      if (!e || e.pointerType !== 'mouse') hideFlower();
      if (!drawing) return;
      drawing = false; last = null;
      if (!revealed) check(true);
    }
    function onLeave() { if (!drawing) hideFlower(); }
    cv.addEventListener('pointerover', showFlower);
    cv.addEventListener('pointerdown', onDown);
    cv.addEventListener('pointermove', onMove);
    cv.addEventListener('pointerup', onUp);
    cv.addEventListener('pointercancel', onUp);
    cv.addEventListener('pointerout', onLeave);
    cv.addEventListener('lostpointercapture', onUp);
    cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    function burst() {
      if (reduce || !card) return;
      var cols = ['#f3d98f', '#d9b25f', '#fff2c2', '#f4a300', '#e8a3b5'];
      for (var i = 0; i < 26; i++) {
        var s = document.createElement('span'), a = rand(0, Math.PI * 2), d = rand(70, 190);
        s.className = 'burst' + (i % 3 === 0 ? ' petal-b' : '');
        s.style.setProperty('--dx', Math.cos(a) * d + 'px'); s.style.setProperty('--dy', Math.sin(a) * d - 30 + 'px');
        s.style.setProperty('--s', rand(5, 11) + 'px'); s.style.setProperty('--c', pick(cols));
        s.style.animationDelay = rand(0, 0.25) + 's';
        card.appendChild(s);
        (function (el) { setTimeout(function () { el.remove(); }, 1900); })(s);
      }
    }
    function reveal(via) {
      if (revealed) return; revealed = true; drawing = false;
      hideFlower(); if (flower.parentNode) flower.remove();
      card.classList.add('revealed');
      cv.style.pointerEvents = 'none';
      cv.classList.add('fade');
      setTimeout(function () { if (cv.parentNode) cv.remove(); }, reduce ? 0 : 750);
      if (btn) { btn.classList.add('reveal-gone'); btn.hidden = true; }
      if (note) note.classList.add('hide');
      if (next) next.hidden = false;
      if (status) status.textContent = 'Wedding dates revealed: 3 and 4 January 2027.';
      burst();
      if (via === 'button' && next) { try { next.focus({ preventScroll: true }); } catch (e) {} }
    }
    if (btn) btn.addEventListener('click', function () { reveal('button'); });
    if (next) next.addEventListener('click', function (e) {
      e.preventDefault(); var h = $('#hero'); if (h) h.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    });

    var started = false;
    function init() { if (started && !revealed) return; paintFoil(); started = true; }
    init();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!touched && !revealed) paintFoil(); });
    window.addEventListener('resize', function () {
      if (revealed || touched) return;
      var r = face.getBoundingClientRect(); if (Math.abs(r.width - widthAtPaint) > 8) paintFoil();
    }, { passive: true });
  })();

  /* ------------------------------------------------------------------
     SMOOTH "Save the Date" etc. (keeps focus sensible)
     ------------------------------------------------------------------ */
  $$('a[href^="#"]').forEach(function (a) {
    var id = a.getAttribute('href');
    if (id.length < 2 || a.id === 'reveal-next') return;
    a.addEventListener('click', function (e) {
      var t = $(id); if (!t) return;
      e.preventDefault();
      t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1');
      try { t.focus({ preventScroll: true }); } catch (err) {}
    });
  });

  /* ------------------------------------------------------------------
     COUNTDOWN — fixed India-time target, never the visitor's local time
     ------------------------------------------------------------------ */
  (function countdown() {
    var TARGET = Date.parse('2027-01-04T12:30:00+05:30');
    var d = $('#cd-d'), hh = $('#cd-h'), m = $('#cd-m'), s = $('#cd-s'), box = $('#cd'), done = $('#cd-done'), note = $('.cd-note');
    if (!d) return;
    var pad = function (n) { return n < 10 ? '0' + n : String(n); };
    function tick() {
      var diff = TARGET - Date.now();
      if (diff <= 0) {
        box.hidden = true; if (note) note.hidden = true; done.hidden = false; return false;
      }
      var secs = Math.floor(diff / 1000);
      d.textContent = pad(Math.floor(secs / 86400));
      hh.textContent = pad(Math.floor(secs % 86400 / 3600));
      m.textContent = pad(Math.floor(secs % 3600 / 60));
      s.textContent = pad(secs % 60);
      return true;
    }
    (function loop() { if (tick()) setTimeout(loop, 1000 - (Date.now() % 1000) + 5); })();
  })();

  /* ------------------------------------------------------------------
     SCROLL REVEAL + pause off-screen animations
     ------------------------------------------------------------------ */
  var rvs = $$('.rv');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    rvs.forEach(function (el) { io.observe(el); });
    var io2 = new IntersectionObserver(function (es) {
      es.forEach(function (e) { e.target.classList.toggle('off-screen', !e.isIntersecting); });
    }, { rootMargin: '80px' });
    $$('[data-scene]').forEach(function (el) { io2.observe(el); });
  } else { rvs.forEach(function (el) { el.classList.add('in'); }); }

  /* ------------------------------------------------------------------
     CUTE DECORATIONS — butterflies, floating hearts, twinkles, petals
     ------------------------------------------------------------------ */
  var SVGNS = 'http://www.w3.org/2000/svg';
  function butterfly(layer) {
    var cols = [['#d46a86', '#e8a3b5'], ['#e0a93a', '#f3d98f'], ['#b3202d', '#e07a86'], ['#7a5aa6', '#b9a2d8']];
    var c = pick(cols), el = document.createElementNS(SVGNS, 'svg');
    el.setAttribute('viewBox', '0 0 40 30'); el.setAttribute('class', 'bf'); el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<g class="wl"><path d="M20 15C14 2 3 2 2 9c-1 7 8 9 18 6z" fill="' + c[0] + '"/><path d="M20 15c-8 1-14 6-11 12 3 4 10 0 11-12z" fill="' + c[1] + '"/><circle cx="9" cy="9" r="2" fill="#fff" opacity=".7"/></g>' +
      '<g class="wr"><path d="M20 15C26 2 37 2 38 9c1 7-8 9-18 6z" fill="' + c[0] + '"/><path d="M20 15c8 1 14 6 11 12-3 4-10 0-11-12z" fill="' + c[1] + '"/><circle cx="31" cy="9" r="2" fill="#fff" opacity=".7"/></g>' +
      '<rect x="19" y="8" width="2" height="16" rx="1" fill="#4a0d18"/>';
    for (var i = 0; i < 4; i++) { el.style.setProperty('--x' + i, rand(4, 88).toFixed(1)); el.style.setProperty('--y' + i, rand(6, 80).toFixed(1)); }
    el.style.setProperty('--dur', rand(22, 34).toFixed(1) + 's'); el.style.setProperty('--del', (-rand(0, 20)).toFixed(1) + 's');
    layer.appendChild(el);
  }
  function hearts(layer, n) {
    var cols = ['#d4506a', '#b3202d', '#e8809a', '#c9973a'];
    for (var i = 0; i < n; i++) {
      var s = document.createElement('span'); s.className = 'hrt';
      s.style.left = rand(14, 84).toFixed(1) + '%'; s.style.setProperty('--s', rand(12, 22).toFixed(0) + 'px');
      s.style.setProperty('--c', pick(cols)); s.style.setProperty('--dx', rand(-16, 16).toFixed(0) + 'px');
      s.style.setProperty('--dur', rand(6, 10).toFixed(1) + 's'); s.style.setProperty('--del', (-rand(0, 9)).toFixed(1) + 's');
      s.innerHTML = '<svg viewBox="0 0 24 22"><use href="#i-heart"/></svg>'; layer.appendChild(s);
    }
  }
  function stars(layer, n) {
    for (var i = 0; i < n; i++) {
      var s = document.createElement('span'); s.className = 'stw';
      s.style.left = rand(4, 94).toFixed(1) + '%'; s.style.top = rand(3, 70).toFixed(1) + '%';
      s.style.setProperty('--s', rand(8, 16).toFixed(0) + 'px'); s.style.setProperty('--dur', rand(2.6, 4.8).toFixed(1) + 's'); s.style.setProperty('--del', (-rand(0, 4)).toFixed(1) + 's');
      s.innerHTML = '<svg viewBox="0 0 24 24"><use href="#i-star"/></svg>'; layer.appendChild(s);
    }
  }
  $$('.deco-layer').forEach(function (layer) {
    var bf = +layer.getAttribute('data-bf') || 0, hr = +layer.getAttribute('data-hearts') || 0, st = +layer.getAttribute('data-stars') || 0;
    stars(layer, st);                       // stars stay (static glow) even with reduced motion
    if (reduce) return;
    for (var i = 0; i < bf; i++) butterfly(layer);
    if (hr) hearts(layer, hr);
  });
  var envBg = $('.env-bg'); if (envBg) stars(envBg, 16);

  (function petals() {
    var box = $('#petals'); if (!box || reduce) return;
    var n = window.innerWidth > 900 ? 16 : 10, cols = ['#f4a300', '#f6b93b', '#e8809a', '#fff2d6', '#d4506a'];
    for (var i = 0; i < n; i++) {
      var p = document.createElement('span'); p.className = 'petal';
      p.style.left = rand(0, 100).toFixed(1) + '%'; p.style.setProperty('--s', rand(9, 16).toFixed(0) + 'px');
      p.style.setProperty('--c', pick(cols)); p.style.setProperty('--dx', rand(-60, 80).toFixed(0) + 'px');
      p.style.setProperty('--dur', rand(12, 22).toFixed(1) + 's'); p.style.setProperty('--del', (-rand(0, 20)).toFixed(1) + 's');
      box.appendChild(p);
    }
  })();
})();
