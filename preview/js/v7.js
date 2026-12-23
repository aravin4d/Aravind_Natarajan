/* v7 (23 Dec 2026): the film, the leakage simulation, and small repairs. Loaded last.
   Each piece is wrapped, so one failing never touches the rest. Switch all of it off with ?v7=off. */
(function(){
  'use strict';
  var S = window.__site; if (!S || /[?&]v7=off/.test(location.search)) return;
  var $ = S.$, $$ = S.$$, root = document.documentElement, reduce = S.reduce;
  function safe(fn){ try { fn(); } catch (e){ if (window.console) console.warn('v7:', e); } }
  function clamp(v, a, b){ return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t){ return a + (b - a) * t; }
  function smooth(t){ t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function el(tag, cls, html){ var n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; }

  /* ---------- 1 · the film: nearly a decade in one minute, flown through all three worlds ----------
     Amazon is the Nilgiri night near home, Brightcove is the Alpine morning, Buncha is the desert at dusk. The page's own
     mountain is the set: the film only takes the camera (window.__world.drive) and changes the world between companies. */
  safe(function(){
    var btn = $('.film-btn'); if (!btn) return;
    if (reduce){ btn.hidden = true; return; }
    /* t: seconds. world: which mountain. k: the big line. s: the line under it. m: small line above. */
    var SHOTS = [
      { t: 0,    world: 'night',   m: 'Nearly a decade, in one climb', k: 'Aravind Natarajan', s: S.fine ? 'QA Manager. Press Esc to leave at any time.' : 'QA Manager, quality and delivery leader.', name: 1 },
      { t: 5.6,  m: 'Amazon, 2017', k: 'It started with a testing job.', s: 'By 2021 I was leading a team of more than ten.' },
      { t: 11.6, m: 'Amazon, Alexa Identity', k: '{18} locales', s: 'Launched with zero launch-blocking defects, on 20+ devices.' },
      { t: 17.4, m: 'Amazon, 2020', k: '1,100 test cases became {180}', from: 1100, s: 'A full regression cycle down to one day.' },
      { t: 23.4, world: 'morning', m: 'Brightcove, 2021 to 2025', k: 'QA for the whole of APAC.', s: 'Ten enterprise accounts, 50+ projects.' },
      { t: 30.2, m: 'Brightcove, 2022', k: '10 hours became {4}', from: 10, s: 'The regression cycle, 60% faster.' },
      { t: 36.2, world: 'dusk', mood: 'cases', wind: 0.55, m: 'Buncha, 2025', k: 'Hotfixes went out daily.', s: 'No written process. Often several times a day.' },
      { t: 43.0, mood: 'leadership', m: 'So I built one', k: 'Three signed gates. One release day.', s: 'And a go/no-go call that I owned.' },
      { t: 49.4, m: 'The result', k: '{150}+ planned releases', from: 0, s: 'Defect leakage from 75%+ to under 20%.', high: 1 },
      { t: 56.6, end: 1 }
    ], END = 56.6, TAIL = 5;
    /* where the camera is: [second, how far along the climb, height above the trail, sideways] */
    var CAM = [[0, 0.0, 74, -10], [5.6, 0.035, 12, 0], [11.6, 0.105, 4, 10], [17.4, 0.17, 16, -8], [23.4, 0.235, 30, 0], [30.2, 0.3, 10, 10], [36.2, 0.355, 6, -6], [43, 0.41, 14, 0], [49.4, 0.488, 16, 0], [56.5, 0.512, 34, 0]];
    var TAILCAM = [[56.6, 0.955, 20, 0], [61.6, 1, 2, 0]];
    var ui = null, on = false, paused = false, t = 0, last = 0, raf = 0, shot = -1, home = '', keepY = 0, D = { u: 0, lift: 0, side: 0, mood: 'clear', wind: 0 }, ended = false, back = null;

    function camAt(tt){ var K = tt < END ? CAM : TAILCAM, i = 0; while (i < K.length - 2 && tt >= K[i + 1][0]) i++;
      var a = K[i], b = K[i + 1], p0 = K[Math.max(0, i - 1)], p3 = K[Math.min(K.length - 1, i + 2)], f = clamp((tt - a[0]) / (b[0] - a[0]), 0, 1), f2 = f * f, f3 = f2 * f;
      function cr(n){ return 0.5 * ((2 * a[n]) + (-p0[n] + b[n]) * f + (2 * p0[n] - 5 * a[n] + 4 * b[n] - p3[n]) * f2 + (-p0[n] + 3 * a[n] - 3 * b[n] + p3[n]) * f3); }
      if (K === TAILCAM){ var g = 1 - Math.pow(1 - f, 2.4); D.u = lerp(a[1], b[1], g); D.lift = lerp(a[2], b[2], g); D.side = 0; }
      else { D.u = clamp(cr(1), 0, 0.52); D.lift = Math.max(0, cr(2)); D.side = cr(3); } }
    /* the page's look changes with the world, but the reader's own choice is put back afterwards and never overwritten */
    function world(n){ if (root.getAttribute('data-time') === n) return; root.setAttribute('data-time', n); var ev; try { ev = new CustomEvent('timechange', { detail: n }); } catch (e){ return; } document.dispatchEvent(ev);
      $$('.tod button').forEach(function(b){ b.setAttribute('aria-pressed', b.getAttribute('data-time') === n ? 'true' : 'false'); }); }
    function words(txt){ return txt.split(' ').map(function(w, i){ return '<span class="fw"><span style="--w:' + i + '">' + w.replace(/\{([\d,]+)\}/, '<b data-n="$1">$1</b>') + '</span></span>'; }).join(' '); }
    function build(){
      ui = el('div', 'film'); ui.setAttribute('role', 'dialog'); ui.setAttribute('aria-modal', 'true'); ui.setAttribute('aria-label', 'The climb: a one-minute film of Aravind’s career'); ui.tabIndex = -1;
      ui.innerHTML = '<i class="fb fb-t"></i><i class="fb fb-b"></i><i class="f-cut"></i><div class="f-say" aria-live="polite"></div>' +
        '<div class="f-hud" aria-hidden="true"><b></b><span></span></div>' +
        '<div class="f-ctl"><button type="button" class="f-play" aria-label="Pause"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="p1" d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z"/><path class="p2" d="M8 5l11 7-11 7z"/></svg></button><div class="f-bar" aria-hidden="true"></div><button type="button" class="f-x">Skip the film</button></div>' +
        '<div class="f-end" hidden><h2>If your team needs releases it can plan around, let’s talk.</h2><p>QA Manager, available now. Coimbatore, remote or relocating.</p><div class="f-row"><a class="btn primary" data-f="cv" target="_blank" rel="noopener" href="assets/Aravind_Natarajan_Resume.pdf">View résumé</a><a class="btn" data-f="mail" href="mailto:Aravin4d@gmail.com">Email me</a><button type="button" class="btn" data-f="go">Explore the full climb</button><button type="button" class="btn f-ghost" data-f="again">Watch again</button></div></div>';
      document.body.appendChild(ui);
      var bar = $('.f-bar', ui); SHOTS.forEach(function(s, i){ if (s.end) return; var next = SHOTS[i + 1].t, seg = el('i'); seg.style.flexGrow = (next - s.t).toFixed(2); seg.innerHTML = '<u></u>'; bar.appendChild(seg); s.bar = seg.firstChild; });
      $('.f-play', ui).addEventListener('click', function(){ pause(!paused); }); $('.f-x', ui).addEventListener('click', function(){ stop('skip'); });
      ui.addEventListener('click', function(e){ var b = e.target.closest('[data-f]'); if (!b) return; var k = b.getAttribute('data-f'); S.track('film_end', { pick: k }); if (k === 'go') stop('explore'); if (k === 'again') begin(); });
      ui.addEventListener('keydown', function(e){ if (e.key === 'Tab'){ var f = $$('a[href], button', ui).filter(function(n){ return n.offsetParent !== null; }); if (!f.length) return; var a = f[0], z = f[f.length - 1]; if (e.shiftKey && (document.activeElement === a || document.activeElement === ui)){ e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z){ e.preventDefault(); a.focus(); } } });
    }
    function pause(v){ paused = v; ui.classList.toggle('paused', v); $('.f-play', ui).setAttribute('aria-label', v ? 'Play' : 'Pause'); }
    function count(b, from){ var to = +b.textContent.replace(/,/g, ''), t0 = performance.now(), d = 1500; if (from == null) from = 0; (function f(n){ var k = clamp((n - t0) / d, 0, 1), e = 1 - Math.pow(1 - k, 4); b.textContent = Math.round(lerp(from, to, e)).toLocaleString('en-US'); if (k < 1 && on) requestAnimationFrame(f); })(t0); }
    function show(i){ var s = SHOTS[i], say = $('.f-say', ui), old = $('.f-line:not(.out)', say); shot = i;
      if (old){ old.classList.add('out'); setTimeout(function(){ if (old.parentNode) old.parentNode.removeChild(old); }, 700); }
      if (s.world) world(s.world); if (s.mood) D.mood = s.mood; else if (s.world || s.high) D.mood = 'clear';
      D.wind = s.wind || 0;
      if (S.sfx) S.sfx(s.world && i ? 'whoosh' : 'tap');
      if (s.end){ ended = true; ui.classList.add('ending'); return; }
      var ln = el('div', 'f-line' + (s.name ? ' f-name' : '') + (s.high ? ' f-high' : ''), '<p class="f-m">' + s.m + '</p><p class="f-k" aria-label="' + s.k.replace(/[{}]/g, '') + '">' + words(s.k) + '</p><p class="f-s">' + s.s + '</p>');
      setTimeout(function(){ if (!on || shot !== i) return; say.appendChild(ln); void ln.offsetWidth; ln.classList.add('in'); var b = $('b[data-n]', ln); if (b) count(b, s.from); }, i ? 420 : 900); }
    function hud(){ var P = S.peaks && S.peaks[root.getAttribute('data-time')], sp = S.summitP ? S.summitP() : 0.62, u = D.u; if (!P) return; var pr = u <= 0.5 ? u / 0.5 * sp : sp + (u - 0.5) / 0.5 * (1 - sp);
      $('.f-hud b', ui).textContent = Math.round(S.altitude(pr)).toLocaleString('en-US') + ' m'; $('.f-hud span', ui).textContent = P[0]; }
    function frame(n){
      if (!on) return; raf = requestAnimationFrame(frame); var dt = Math.min(0.05, (n - last) / 1000); last = n; if (paused || document.hidden) return;
      var was = t; t += dt; if (t > END + TAIL) t = END + TAIL;
      var cut = was < END && t >= END - 0.0; for (var i = SHOTS.length - 1; i > shot; i--) if (t >= SHOTS[i].t){ show(i); break; }
      camAt(t); D.cut = cut; if (window.__world) window.__world.drive(D);
      /* a dip to black hides the jump from the summit to the last camp */
      if (shot === 0 && t < 0.5 && window.__world.morphing()) window.__world.morphAt(0.999);   /* the first world is set while the screen is still black */
      var c = t < END ? smooth((t - (END - 0.55)) / 0.5) : 1 - smooth((t - END - 0.15) / 1.1), o0 = t < 2 && shot === 0 ? 1 - smooth((t - 0.6) / 1.4) : 0; $('.f-cut', ui).style.opacity = Math.max(c, o0).toFixed(3);
      SHOTS.forEach(function(s, k){ if (s.bar) s.bar.style.transform = 'scaleX(' + clamp((t - s.t) / (SHOTS[k + 1].t - s.t), 0, 1).toFixed(3) + ')'; });
      if ((n / 90 | 0) !== ((n - dt * 1000) / 90 | 0)) hud();
      if (t > END + 1.3 && $('.f-end', ui).hidden){ var e2 = $('.f-end', ui); e2.hidden = false; void e2.offsetWidth; e2.classList.add('in'); $('.btn.primary', e2).focus({ preventScroll: true }); $('.f-x', ui).textContent = 'Close'; S.track('film_done'); }
    }
    function begin(){ t = 0; shot = -1; ended = false; D = { u: 0, lift: 74, side: 0, mood: 'clear', wind: 0, cut: true }; ui.classList.remove('ending'); var e3 = $('.f-end', ui); e3.classList.remove('in'); e3.hidden = true; $('.f-say', ui).innerHTML = ''; $('.f-x', ui).textContent = 'Skip the film'; pause(false); last = performance.now(); ui.focus({ preventScroll: true }); }
    function start(src){
      if (on || !window.__world || !window.__world.drive || !root.classList.contains('has-3d')) return;
      if (!ui) build(); on = true; back = document.activeElement; home = root.getAttribute('data-time'); keepY = window.pageYOffset; root.classList.add('film-on'); ui.classList.remove('gone'); void ui.offsetWidth; ui.classList.add('live');
      ['night', 'morning', 'dusk'].forEach(function(n, i){ if (!window.__world.ready(n)) setTimeout(function(){ window.__world.ensure(n); }, 30 + i * 500); });
      begin(); cancelAnimationFrame(raf); raf = requestAnimationFrame(function(n){ last = n; frame(n); }); S.track('film_start', { from: src || 'hero' }); }
    function stop(how){ if (!on) return; on = false; cancelAnimationFrame(raf); S.track('film_stop', { how: how, at: Math.round(t) }); ui.classList.remove('live'); ui.classList.add('gone'); world(home); root.classList.remove('film-on'); window.scrollTo({ top: keepY, behavior: 'instant' });
      window.__world.drive(null); if (back && back.focus) back.focus({ preventScroll: true }); S.remeasure(200); }
    document.addEventListener('keydown', function(e){ if (!on) return; if (e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); stop('esc'); } else if (e.key === ' ' && !/^(A|BUTTON)$/.test((document.activeElement || {}).tagName)){ e.preventDefault(); pause(!paused); } else if (/^(PageDown|PageUp|Home|End|ArrowUp|ArrowDown)$/.test(e.key)) e.preventDefault(); else if (/^[a-z?]$/i.test(e.key) && !e.metaKey && !e.ctrlKey) e.stopPropagation(); }, true);
    $$('.film-btn, [data-film]').forEach(function(b){ b.addEventListener('click', function(){ start(b.getAttribute('data-film') || 'hero'); }); });
    function avail(){ if (root.classList.contains('no-3d')) $$('.film-btn, [data-film]').forEach(function(b){ b.hidden = true; }); }
    var tries = 0, wt = setInterval(function(){ var ok = root.classList.contains('has-3d'); if (ok || root.classList.contains('no-3d') || tries++ > 40){ clearInterval(wt); avail(); if (ok && /[?&]film(=|&|$)/.test(location.search)) setTimeout(function(){ start('link'); }, 1600); } }, 250);
    window.__film = { start: start, stop: stop, seek: function(x){ t = x; for (var i = SHOTS.length - 1; i >= 0; i--) if (x >= SHOTS[i].t){ if (i !== shot) show(i); break; } }, state: function(){ return { on: on, t: t, shot: shot }; } };
  });

  /* ---------- 2 · turn my gates on: a hundred bugs, and how many reach customers ----------
     The two ends are the real figures (75%+ before, under 20% after). How the drop splits between the steps is a model,
     and the page says so. It runs only while it is on screen. */
  safe(function(){
    var box = $('#gates'); if (!box) return; var cv = $('canvas', box), g = cv.getContext('2d'), sws = $$('.gt-sw', box), all = $('.gt-all', box), num = $('.gt-n', box), say = $('.gt-say', box), meter = $('.gt-meter i', box);
    var KEEP = [0.7, 0.55, 0.7, 0.888], X = [0.27, 0.43, 0.59, 0.75], ON = [0, 0, 0, 0], glow = [0, 0, 0, 0], caught = [0, 0, 0, 0], W = 0, H = 0, dpr = 1, P = [], F = [], vis = false, raf = 0, last = 0, acc = 0, shown = 75, touched = false, auto = 0, played = false, C = {}, tx = [0, 0, 0, 0];
    function colors(){ var cs = getComputedStyle(root); ['ink', 'muted', 'line', 'accent', 'accent2', 'veil'].forEach(function(k){ C[k] = cs.getPropertyValue('--' + k).trim(); }); C.vert = W < 560; }
    function rate(){ var r = 0.75; for (var i = 0; i < 4; i++) if (ON[i]) r *= KEEP[i]; return r * 100; }
    function size(){ var r = cv.getBoundingClientRect(); if (!r.width) return; dpr = Math.min(2, window.devicePixelRatio || 1); W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); colors(); }
    /* on a wide screen bugs travel left to right; on a phone they fall */
    function pos(a, b){ return C.vert ? [b * W, a * H] : [a * W, b * H]; }
    function spawn(){ P.push({ a: -0.02, b: 0.16 + Math.random() * 0.6, v: 0.13 + Math.random() * 0.05, w: Math.random() * 6.28, r: C.vert ? 2.6 : 3 + Math.random() * 1.4, stop: decide() }); }
    function decide(){ if (Math.random() > 0.75) return 0.13; for (var i = 0; i < 4; i++) if (ON[i] && Math.random() > KEEP[i]) return X[i]; return 9; }
    /* flipping a gate acts on bugs already on their way */
    function redecide(i){ P.forEach(function(p){ if (ON[i]){ if (p.stop === 9 && p.a < X[i] && Math.random() > KEEP[i]) p.stop = X[i]; } else if (p.stop === X[i]) p.stop = 9; }); }
    function bug(x, y, r, a, col){ g.save(); g.translate(x, y); g.rotate(a); g.strokeStyle = g.fillStyle = col; g.lineWidth = 1; g.beginPath(); g.ellipse(0, 0, r * 1.25, r * 0.85, 0, 0, 6.283); g.fill(); g.beginPath(); for (var k = -1; k <= 1; k++){ g.moveTo(k * r * 0.7, -r * 0.7); g.lineTo(k * r * 1.05, -r * 1.6); g.moveTo(k * r * 0.7, r * 0.7); g.lineTo(k * r * 1.05, r * 1.6); } g.stroke(); g.restore(); }
    function step(dt){ acc += dt * (C.vert ? 13 : 18); while (acc > 1){ acc--; spawn(); }
      for (var i = P.length - 1; i >= 0; i--){ var p = P[i]; p.a += p.v * dt; p.w += dt * 3; p.b += Math.sin(p.w) * 0.02 * dt; if (p.a >= p.stop){ var q = X.indexOf(p.stop); if (q > -1){ caught[q]++; glow[q] = 1; } F.push({ a: p.stop, b: p.b, t: 0, vx: (Math.random() - 0.5) * 0.06, ok: 1 }); P.splice(i, 1); } else if (p.a > 1.03) P.splice(i, 1); }
      for (i = F.length - 1; i >= 0; i--){ F[i].t += dt; if (F[i].t > 0.9) F.splice(i, 1); }
      for (i = 0; i < 4; i++){ glow[i] *= Math.exp(-dt * 5); tx[i] += (ON[i] - tx[i]) * (1 - Math.exp(-dt * 7)); } }
    function draw(){ g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); var a, b, i;
      /* the customers' side */
      a = pos(0.885, 0); var gr = C.vert ? g.createLinearGradient(0, H * 0.87, 0, H) : g.createLinearGradient(W * 0.87, 0, W, 0); var heat = clamp((shown - 18) / 57, 0, 1); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, C.accent); g.globalAlpha = 0.08 + heat * 0.34; g.fillStyle = gr; if (C.vert) g.fillRect(0, H * 0.87, W, H * 0.13); else g.fillRect(W * 0.87, 0, W * 0.13, H); g.globalAlpha = 1;
      /* the last-minute check that was always there */
      a = pos(0.13, 0.06); b = pos(0.13, 0.9); g.strokeStyle = C.muted; g.globalAlpha = 0.5; g.lineWidth = 1.5; g.setLineDash([3, 6]); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
      for (i = 0; i < 4; i++){ var k = tx[i], L = 0.02 + 0.98 * smooth(k); a = pos(X[i], 0.06); b = pos(X[i], 0.06 + 0.84 * L);
        g.strokeStyle = C.line; g.lineWidth = 1; var z = pos(X[i], 0.9); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(z[0], z[1]); g.stroke();
        if (k > 0.01){ g.strokeStyle = C.accent2; g.globalAlpha = 0.16 + glow[i] * 0.22; g.lineWidth = 16; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); g.globalAlpha = 1; g.lineWidth = 2.5 + glow[i] * 1.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); } }
      P.forEach(function(p){ var q = pos(p.a, p.b); g.globalAlpha = clamp(p.a * 14 + 0.3, 0, 1); bug(q[0], q[1], p.r, (C.vert ? 1.57 : 0) + Math.sin(p.w) * 0.35, p.a > 0.86 ? C.accent : C.ink); }); g.globalAlpha = 1;
      F.forEach(function(f){ var q = pos(f.a, f.b), e = f.t / 0.9; g.globalAlpha = (1 - e); g.strokeStyle = f.a < 0.2 ? C.muted : C.accent2; g.lineWidth = 1.6; g.beginPath(); g.arc(q[0], q[1], 3 + 11 * (1 - Math.pow(1 - e, 3)), 0, 6.283); g.stroke(); }); g.globalAlpha = 1; }
    function read(){ var r = rate(), n = ON.filter(Boolean).length; num.textContent = n === 0 ? '75%+' : n === 4 ? 'Under 20%' : 'About ' + Math.round(shown) + '%'; meter.style.transform = 'scaleX(' + (shown / 100).toFixed(3) + ')'; box.classList.toggle('done', n === 4); return r; }
    function frame(n){ if (!vis){ raf = 0; return; } raf = requestAnimationFrame(frame); var dt = Math.min(0.05, (n - last) / 1000); last = n; shown += (rate() - shown) * (1 - Math.exp(-dt * 3)); step(dt); draw(); read(); }
    var LINES = ['With only a last-minute check, most bugs go out with the release.', 'Better. Every step you add stops bugs the last one missed.', 'Every step you add stops bugs the last one missed.', 'One more to go.', 'That is the process I put in at Buncha, within a year.'];
    function set(i, v){ if (ON[i] === v) return; ON[i] = v; sws[i].setAttribute('aria-pressed', v ? 'true' : 'false'); redecide(i); var n = ON.filter(Boolean).length; say.textContent = LINES[n]; all.textContent = n === 4 ? 'Turn them all off' : 'Turn them all on'; if (reduce){ shown = rate(); draw(); read(); } }
    function user(){ touched = true; clearInterval(auto); }
    sws.forEach(function(b, i){ b.addEventListener('click', function(){ user(); set(i, ON[i] ? 0 : 1); if (S.sfx) S.sfx('tap'); S.track('gate', { i: i, on: ON[i] }); }); });
    all.addEventListener('click', function(){ user(); var to = ON.filter(Boolean).length === 4 ? 0 : 1; ON.forEach(function(_, i){ if (reduce) set(i, to); else setTimeout(function(){ set(i, to); }, i * 260); }); if (S.sfx) S.sfx('tap'); });
    function demo(){ if (played || touched || reduce) return; played = true; var i = 0; setTimeout(function(){ if (touched) return; auto = setInterval(function(){ if (touched || i > 3){ clearInterval(auto); return; } set(i++, 1); }, 1500); }, 3200); }
    size(); if (reduce){ for (var z = 0; z < 300; z++) step(0.05); draw(); read(); }
    if ('ResizeObserver' in window) new ResizeObserver(function(){ size(); if (!raf) draw(); }).observe(cv);
    document.addEventListener('timechange', function(){ setTimeout(colors, 60); });
    if (!reduce) new IntersectionObserver(function(es){ vis = es[es.length - 1].isIntersecting; if (vis && !raf){ colors(); if (!P.length) for (var w = 0; w < 120; w++) step(0.05); last = performance.now(); raf = requestAnimationFrame(frame); } if (vis && es[es.length - 1].intersectionRatio > 0.6) demo(); }, { threshold: [0, 0.65] }).observe(cv);
    window.__gates = { set: set, rate: rate, on: ON };
  });

  /* ---------- 3 · repairs ---------- */
  safe(function(){
    /* the climb time kept the old mountain's height after a change of world */
    var alt = $('.sm-made .sm-alt'), sm = $('#summit'); if (alt && sm) new MutationObserver(function(){ var st = $('.sm-stat', sm); if (st && st.textContent) st.textContent = st.textContent.replace(/^[\d,]+ m/, alt.textContent.trim()); }).observe(alt, { childList: true, characterData: true, subtree: true });
  });
  safe(function(){
    /* the header gets a solid edge once text can slide under it */
    var hd = $('.hdr'), wasOn = null; if (!hd) return; S.onScroll(function(){ var v = S.geo().y > S.geo().vh * 0.55; if (v !== wasOn){ wasOn = v; hd.classList.toggle('hdr-solid', v); } });
  });
})();
