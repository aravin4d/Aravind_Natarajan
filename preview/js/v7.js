/* v8 (23 Dec 2026): the film, and small repairs. Loaded late. Each piece is wrapped, so one failing never touches the rest.
   Switch all of it off with ?v7=off. The release game lives in release.js. */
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
     mountain is the set. Between worlds the camera flies into cloud and comes out somewhere else.
     The viewer can drag to look around, jump to any chapter, or step out into the part of the page a line is about. */
  safe(function(){
    var btn = $('.film-btn'); if (!btn) return;
    if (reduce){ $$('.film-btn, [data-film]').forEach(function(b){ b.hidden = true; }); return; }
    var fine = S.fine;
    /* t: seconds. w: world. ch: chapter. k: the big line. s: the line under it. m: the small line above. go: where "see it" leads. */
    var SHOTS = [
      { t: 0, w: 'night', ch: 0, m: 'Nearly a decade, in one climb', k: 'Aravind Natarajan', s: fine ? 'QA Manager. Drag anywhere to look around.' : 'QA Manager. Drag to look around.', name: 1 },
      { t: 5.6, w: 'night', ch: 0, m: 'Amazon, 2017', k: 'It started with a testing job.', s: 'By 2021 I was leading a team of more than ten.', go: '#work', gl: 'See the four roles' },
      { t: 11.6, w: 'night', ch: 0, m: 'Amazon, Alexa Identity', k: '{18} locales', s: 'Launched with zero launch-blocking defects, on 20+ devices.', go: '#proof', gl: 'See every result' },
      { t: 17.4, w: 'night', ch: 0, m: 'Amazon, 2020', k: '1,100 test cases became {180}', from: 1100, s: 'A full regression cycle down to one day.', go: '#proof', gl: 'See every result' },
      { t: 23.8, w: 'morning', ch: 1, m: 'Brightcove, 2021 to 2025', k: 'QA for the whole of APAC.', s: 'Ten enterprise accounts, 50+ projects.', go: '#work', gl: 'See the four roles' },
      { t: 30.4, w: 'morning', ch: 1, m: 'Brightcove, 2022', k: '10 hours became {4}', from: 10, s: 'The regression cycle, 60% faster.', go: '#proof', gl: 'See every result' },
      { t: 36.8, w: 'dusk', ch: 2, mood: 'cases', wind: 0.4, m: 'Buncha, 2025', k: 'Hotfixes went out daily.', s: 'No written process. Often several times a day.', go: 'case-governance', gl: 'Read how I fixed it' },
      { t: 43.4, w: 'dusk', ch: 2, mood: 'leadership', m: 'So I built one', k: 'Three signed gates. One release day.', s: 'And a go/no-go call that I owned.', go: 'case-governance', gl: 'Read how I built it' },
      { t: 49.8, w: 'dusk', ch: 2, m: 'The result', k: '{150}+ planned releases', from: 0, s: 'Defect leakage from 75%+ to under 20%.', high: 1, cut: 1, go: '#proof', gl: 'See every result' }
    ], END = 57.2, TAIL = 6, PRE = 1.0, CH = ['Amazon', 'Brightcove', 'Buncha'];
    /* where the camera is: [second, how far along the climb, height above the trail, sideways, 1 = a new place reached through cloud] */
    var CAM = [[0, 0.0, 86, -14], [5.6, 0.035, 16, 0], [11.6, 0.105, 6, 12], [17.4, 0.17, 20, -10], [23.8, 0.225, 36, 0], [30.4, 0.3, 14, 12], [36.8, 0.335, 10, -8], [43.4, 0.365, 26, 0], [49.79, 0.4, 60, 0], [49.8, 0.489, 18, 0, 1], [57.2, 0.512, 40, 0]];
    var ui = null, on = false, leaving = false, paused = false, t = 0, last = 0, raf = 0, shot = -1, home = '', keepY = 0, D = {}, back = null, crossed = 0, busy = false, fresh = false, camp = false, t2 = 0, done = false, lk = { x: 0, y: 0, tx: 0, ty: 0, on: false, px: 0, py: 0, seen: false };
    function W(){ return window.__world; }

    function camAt(tt){
      if (camp){ var g = 1 - Math.pow(1 - clamp(t2 / TAIL, 0, 1), 2.4); D.u = lerp(0.945, 1, g); D.lift = lerp(26, 2, g); D.side = 0; return; }
      tt = Math.min(tt, END - 0.001); var K = CAM, i = 0; while (i < K.length - 2 && tt >= K[i + 1][0]) i++;
      var a = K[i], b = K[i + 1], p0 = a[4] ? a : K[Math.max(0, i - 1)], p3 = (K[i + 2] || b)[4] ? b : K[Math.min(K.length - 1, i + 2)], f = clamp((tt - a[0]) / (b[0] - a[0]), 0, 1), f2 = f * f, f3 = f2 * f;
      function cr(n){ return 0.5 * ((2 * a[n]) + (-p0[n] + b[n]) * f + (2 * p0[n] - 5 * a[n] + 4 * b[n] - p3[n]) * f2 + (-p0[n] + 3 * a[n] - 3 * b[n] + p3[n]) * f3); }
      D.u = clamp(cr(1), 0, 0.52); D.lift = Math.max(0, cr(2)); D.side = cr(3); }
    /* the page's look changes with the world, but the reader's own choice is put back afterwards and never overwritten */
    function world(n){ if (root.getAttribute('data-time') === n) return; root.setAttribute('data-time', n); document.dispatchEvent(new CustomEvent('timechange', { detail: n }));
      $$('.tod button').forEach(function(b){ b.setAttribute('aria-pressed', b.getAttribute('data-time') === n ? 'true' : 'false'); }); }
    function words(txt){ return txt.split(' ').map(function(w, i){ return '<span class="fw"><span style="--w:' + i + '">' + w.replace(/\{([\d,]+)\}/, '<b data-n="$1">$1</b>') + '</span></span>'; }).join(' '); }

    function build(){
      ui = el('div', 'film'); ui.setAttribute('role', 'dialog'); ui.setAttribute('aria-modal', 'true'); ui.setAttribute('aria-label', 'The climb: a one-minute film of Aravind’s career'); ui.tabIndex = -1;
      ui.innerHTML = '<i class="fb fb-t"></i><i class="fb fb-b"></i><i class="f-cut"></i><div class="f-say" aria-live="polite"></div>' +
        '<div class="f-hud" aria-hidden="true"><b></b><span></span></div>' +
        '<div class="f-ctl"><button type="button" class="f-play" aria-label="Pause"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="p1" d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z"/><path class="p2" d="M8 5l11 7-11 7z"/></svg></button><div class="f-bar" role="group" aria-label="Chapters"></div><button type="button" class="f-x">Open the portfolio</button></div>' +
        '<div class="f-end" hidden><h2>If your team needs releases it can plan around, let’s talk.</h2><p>That was the short version. The numbers, case studies and tools are in the portfolio.</p><div class="f-row"><button type="button" class="btn primary" data-f="go">See the portfolio</button><a class="btn" data-f="cv" target="_blank" rel="noopener" href="assets/Aravind_Natarajan_Resume.pdf?v=20261206">View résumé</a><a class="btn" data-f="mail" href="mailto:Aravin4d@gmail.com">Email me</a><button type="button" class="btn f-ghost" data-f="again">Watch again</button></div></div>';
      document.body.appendChild(ui);
      var bar = $('.f-bar', ui); CH.forEach(function(name, c){ var g = el('div', 'f-ch'), b = el('button', 'f-cn', name), r = el('div', 'f-segs'); b.type = 'button'; g.appendChild(b); g.appendChild(r); bar.appendChild(g); var tot = 0, first = -1;
        SHOTS.forEach(function(s, i){ if (s.ch !== c) return; if (first < 0) first = i; var len = (SHOTS[i + 1] ? SHOTS[i + 1].t : END) - s.t; tot += len; var seg = el('button', 'f-seg', '<i><u></u></i>'); seg.type = 'button'; seg.tabIndex = -1; seg.style.flexGrow = len.toFixed(2); seg.title = s.k.replace(/[{}]/g, ''); seg.setAttribute('aria-label', seg.title); seg.addEventListener('click', function(){ jump(i); }); r.appendChild(seg); s.bar = $('u', seg); });
        g.style.flexGrow = tot.toFixed(2); b.addEventListener('click', function(){ jump(first ? first : 1); }); g.dataset.c = c; });
      $('.f-play', ui).addEventListener('click', function(){ pause(!paused); }); $('.f-x', ui).addEventListener('click', function(){ stop('portfolio'); });
      ui.addEventListener('click', function(e){ var b = e.target.closest('[data-f], .f-go'); if (!b) return; if (b.classList.contains('f-go')){ stop('story', b.getAttribute('data-go')); return; } var k = b.getAttribute('data-f'); S.track('film_end', { pick: k }); if (k === 'go') stop('portfolio'); if (k === 'again') again(); });
      ui.addEventListener('keydown', function(e){ if (e.key !== 'Tab') return; var f = $$('a[href], button', ui).filter(function(n){ return n.offsetParent !== null && n.tabIndex > -1; }); if (!f.length) return; var a = f[0], z = f[f.length - 1]; if (e.shiftKey && (document.activeElement === a || document.activeElement === ui)){ e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z){ e.preventDefault(); a.focus(); } });
      /* drag to look around; let go and the camera settles back on the trail */
      ui.addEventListener('pointerdown', function(e){ if (e.target.closest('button, a, .f-ctl') || e.button) return; lk.on = true; lk.px = e.clientX; lk.py = e.clientY; lk.bx = lk.tx; lk.by = lk.ty; ui.classList.add('look'); try { ui.setPointerCapture(e.pointerId); } catch (x){} });
      ui.addEventListener('pointermove', function(e){ if (!lk.on) return; lk.tx = clamp(lk.bx + (e.clientX - lk.px) / window.innerWidth * 1.9, -1.05, 1.05); lk.ty = clamp(lk.by + (e.clientY - lk.py) / window.innerHeight * 0.9, -0.32, 0.42); });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function(n){ ui.addEventListener(n, function(){ if (!lk.on) return; lk.on = false; ui.classList.remove('look'); }); });
    }
    function pause(v){ paused = v; ui.classList.toggle('paused', v); $('.f-play', ui).setAttribute('aria-label', v ? 'Play' : 'Pause'); }
    function count(b, from){ var to = +b.textContent.replace(/,/g, ''), t0 = performance.now(), d = 1500; if (from == null) from = 0; (function f(n){ var k = clamp((n - t0) / d, 0, 1), e = 1 - Math.pow(1 - k, 4); b.textContent = Math.round(lerp(from, to, e)).toLocaleString('en-US'); if (k < 1 && on) requestAnimationFrame(f); })(t0); }
    function clearLine(){ var old = $('.f-line:not(.out)', ui); if (old){ old.classList.add('out'); setTimeout(function(){ if (old.parentNode) old.parentNode.removeChild(old); }, 700); } }
    function show(i){ var s = SHOTS[i], late = fresh ? 950 : i ? 260 : 900; fresh = false; shot = i; clearLine(); D.mood = s.mood || 'clear'; D.wind = s.wind || 0; if (S.sfx) S.sfx('tap');
      $$('.f-ch', ui).forEach(function(g){ g.classList.toggle('now', +g.dataset.c === s.ch); });
      var ln = el('div', 'f-line' + (s.name ? ' f-name' : '') + (s.high ? ' f-high' : ''), '<p class="f-m">' + s.m + '</p><p class="f-k" aria-label="' + s.k.replace(/[{}]/g, '') + '">' + words(s.k) + '</p><p class="f-s">' + s.s + '</p>' + (s.go ? '<button type="button" class="f-go" data-go="' + s.go + '">' + s.gl + '</button>' : ''));
      setTimeout(function(){ if (!on || shot !== i) return; $('.f-say', ui).appendChild(ln); void ln.offsetWidth; ln.classList.add('in'); var b = $('b[data-n]', ln); if (b) count(b, s.from); }, late); }
    /* go to a shot: always through cloud, so it never looks like a skip */
    function jump(i){ if (busy || leaving || !on) return; busy = true; pause(false); if (S.sfx) S.sfx('whoosh'); S.track('film_jump', { shot: i }); clearLine(); hideEnd();
      W().cross(SHOTS[i].w, function(){ world(SHOTS[i].w); camp = false; t2 = 0; t = SHOTS[i].t; crossed = i; shot = i - 1; fresh = true; D.cut = true; lk.tx = lk.ty = 0; busy = false; }, 0.6); }
    function hideEnd(){ ui.classList.remove('ending'); var e3 = $('.f-end', ui); e3.classList.remove('in'); e3.hidden = true; done = false; $('.f-x', ui).textContent = 'Open the portfolio'; }
    function again(){ jump(0); }
    function hud(){ var P = S.peaks && S.peaks[root.getAttribute('data-time')], sp = S.summitP ? S.summitP() : 0.62, u = D.u; if (!P) return; var pr = u <= 0.5 ? u / 0.5 * sp : sp + (u - 0.5) / 0.5 * (1 - sp);
      $('.f-hud b', ui).textContent = Math.round(S.altitude(pr)).toLocaleString('en-US') + ' m'; $('.f-hud span', ui).textContent = P[0]; }
    function frame(n){
      if (!on) return; raf = requestAnimationFrame(frame); var dt = Math.min(0.05, Math.max(0, (n - last) / 1000)); last = n; if (document.hidden) return;
      /* looking around works while paused too */
      if (!lk.on){ var kb = 1 - Math.exp(-dt * 0.9); lk.tx -= lk.tx * kb; lk.ty -= lk.ty * kb; } var kl = 1 - Math.exp(-dt * 7); lk.x += (lk.tx - lk.x) * kl; lk.y += (lk.ty - lk.y) * kl; D.yaw = lk.x; D.pitch = lk.y;
      if (leaving) return; var run = paused || lk.on ? 0 : dt;
      if (camp) t2 += run; else if (!(busy && t >= (SHOTS[crossed + 1] ? 0 : END))) t += run;
      if (!camp && !busy){
        var nx = SHOTS[shot + 1], at = shot < 0 ? crossed : shot;
        /* a second before a new world, or before the walk down to camp, fly into cloud */
        if (nx && (SHOTS[at].w !== nx.w || nx.cut) && t >= nx.t - PRE && crossed <= at){ busy = true; clearLine(); if (S.sfx) S.sfx('whoosh'); (function(i){ W().cross(SHOTS[i].w, function(){ world(SHOTS[i].w); crossed = i; t = SHOTS[i].t; fresh = true; D.cut = true; busy = false; }, PRE); })(shot + 1); }
        else if (!nx && t >= END - PRE){ busy = true; clearLine(); W().cross(SHOTS[shot].w, function(){ camp = true; t2 = 0; D.cut = true; D.mood = 'clear'; D.wind = 0; busy = false; ui.classList.add('ending'); lk.tx = lk.ty = 0; }, PRE); } }
      if (busy && shot >= 0 && SHOTS[shot + 1]) t = Math.min(t, SHOTS[shot + 1].t - 0.01);   /* wait in the cloud if the next world is still arriving */
      if (!camp) for (var i = SHOTS.length - 1; i > shot; i--) if (t >= SHOTS[i].t && !busy){ show(i); break; }
      camAt(t); W().drive(D); D.cut = false;
      if (shot === 0 && t < 0.5 && W().morphing()) W().morphAt(0.999);   /* the first world is set while the screen is still black */
      $('.f-cut', ui).style.opacity = shot <= 0 && !crossed && !camp && t < 2 ? (1 - smooth((t - 0.5) / 1.4)).toFixed(3) : 0;
      SHOTS.forEach(function(s, k){ s.bar.style.transform = 'scaleX(' + (camp ? 1 : clamp((t - s.t) / ((SHOTS[k + 1] ? SHOTS[k + 1].t : END) - s.t), 0, 1)).toFixed(3) + ')'; });
      if ((n / 90 | 0) !== ((n - dt * 1000) / 90 | 0)) hud();
      if (camp && t2 > 1.5 && !done){ done = true; var e2 = $('.f-end', ui); e2.hidden = false; void e2.offsetWidth; e2.classList.add('in'); $('.btn.primary', e2).focus({ preventScroll: true }); S.track('film_done'); } }
    /* the page behind the film is put to sleep: nobody can see it, and restyling it for each world made the picture stop for a moment */
    var main = $('main'), slp = 0;
    function sleep(v){ if (!main || !('contentVisibility' in main.style)) return; if (v){ main.style.height = main.offsetHeight + 'px'; main.style.contentVisibility = 'hidden'; } else { main.style.contentVisibility = ''; main.style.height = ''; } }
    function start(src){
      if (on || !W() || !W().drive || !root.classList.contains('has-3d')) return;
      if (!ui) build(); on = true; leaving = false; back = document.activeElement; home = root.getAttribute('data-time'); keepY = window.pageYOffset; root.classList.add('film-on'); clearTimeout(slp); slp = setTimeout(function(){ if (on && !leaving) sleep(true); }, 700); ui.classList.remove('gone'); void ui.offsetWidth; ui.classList.add('live');
      t = 0; t2 = 0; shot = -1; crossed = 0; camp = false; busy = false; lk.x = lk.y = lk.tx = lk.ty = 0; D = { u: 0, lift: 86, side: -14, mood: 'clear', wind: 0, cut: true, yaw: 0, pitch: 0 }; $('.f-say', ui).innerHTML = ''; hideEnd(); pause(false); $('.f-cut', ui).style.opacity = 1; ui.focus({ preventScroll: true }); S.track('film_start', { from: src || 'hero' });
      W().ensure('night').then(function(){ if (!on) return; world('night'); last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); return W().ensure('morning').then(function(){ return W().ensure('dusk'); }).then(function(){ ['night', 'morning', 'dusk'].reduce(function(p, n){ return p.then(function(){ return W().sharpen(n); }); }, Promise.resolve()); }); }).catch(function(){ if (on) finish(); }); }
    function finish(){ clearTimeout(slp); sleep(false); on = false; leaving = false; cancelAnimationFrame(raf); ui.classList.remove('live'); ui.classList.add('gone'); root.classList.remove('film-on'); window.scrollTo({ top: keepY, behavior: 'instant' }); W().drive(null); S.remeasure(200); }
    /* leave the way it moves everywhere else: through cloud, and out onto the page */
    function stop(how, target){ if (!on || leaving) return; leaving = true; S.track('film_stop', { how: how, at: Math.round(t) }); clearLine(); if (S.sfx) S.sfx('whoosh'); ui.classList.add('ending'); ui.classList.remove('live'); var did = false;
      function out(){ if (did) return; did = true; clearTimeout(slp); sleep(false); world(home); if (target && target.charAt(0) === '#'){ var sc = $(target); if (sc) keepY = sc.getBoundingClientRect().top + window.pageYOffset; } finish(); if (W().jump) W().jump(); if (target && target.charAt(0) !== '#'){ var o = $('[data-open="' + target + '"]'); if (o) setTimeout(function(){ o.click(); }, 500); } else if (back && back.focus && !target) back.focus({ preventScroll: true }); }
      W().cross(home, out, how === 'esc' ? 0.4 : 0.7); setTimeout(out, 2500); }
    document.addEventListener('keydown', function(e){ if (!on) return; var k = e.key; if (k === 'Escape'){ e.preventDefault(); e.stopPropagation(); stop('esc'); } else if (k === ' ' && !/^(A|BUTTON)$/.test((document.activeElement || {}).tagName)){ e.preventDefault(); pause(!paused); } else if (k === 'ArrowRight'){ e.preventDefault(); if (shot < SHOTS.length - 1) jump(shot + 1); } else if (k === 'ArrowLeft'){ e.preventDefault(); jump(Math.max(0, camp ? SHOTS.length - 1 : shot - 1)); } else if (/^(PageDown|PageUp|Home|End|ArrowUp|ArrowDown)$/.test(k)) e.preventDefault(); else if (/^[a-z?]$/i.test(k) && !e.metaKey && !e.ctrlKey) e.stopPropagation(); }, true);
    $$('.film-btn, [data-film]').forEach(function(b){ b.addEventListener('click', function(){ start(b.getAttribute('data-film') || 'hero'); }); });
    function avail(){ if (root.classList.contains('no-3d')) $$('.film-btn, [data-film]').forEach(function(b){ b.hidden = true; }); }
    var tries = 0, wt = setInterval(function(){ var ok = root.classList.contains('has-3d'); if (ok || root.classList.contains('no-3d') || tries++ > 60){ clearInterval(wt); avail(); if (ok && /[?&]film(=|&|$)/.test(location.search)) setTimeout(function(){ start('link'); }, 900); } }, 250);
    window.__film = { start: start, stop: stop, jump: jump, state: function(){ return { on: on, t: +t.toFixed(2), shot: shot, camp: camp, busy: busy, t2: +t2.toFixed(2) }; }, seek: function(x){ t = x; } };
  });

  /* ---------- 2 · repairs ---------- */
  safe(function(){
    /* the climb time kept the old mountain's height after a change of world */
    var alt = $('.sm-made .sm-alt'), sm = $('#summit'); if (alt && sm) new MutationObserver(function(){ var st = $('.sm-stat', sm); if (st && st.textContent) st.textContent = st.textContent.replace(/^[\d,]+ m/, alt.textContent.trim()); }).observe(alt, { childList: true, characterData: true, subtree: true });
  });
  safe(function(){
    /* the header gets a solid edge once text can slide under it */
    var hd = $('.hdr'), wasOn = null; if (!hd) return; S.onScroll(function(){ var v = S.geo().y > S.geo().vh * 0.55; if (v !== wasOn){ wasOn = v; hd.classList.toggle('hdr-solid', v); } });
  });
})();
