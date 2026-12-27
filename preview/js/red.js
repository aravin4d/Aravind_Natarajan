/* The red button (27 Dec 2026). Told not to press it, the visitor presses it. Every element on the page throws an error, loses its
   colour, its letters and its shape until only an outline is left, and drops. The camera flies up through the landscape while that
   does the same, and falls with the last pieces. Then the QA manager gets the call: he reproduces it, follows every symptom down to one
   root cause, the team fixes that, he tests the fix and everything around it, approves it, it is deployed, and he tests production too.
   Everything on screen is worked out from one clock, T, so any moment can be drawn on its own. The mountain's half is breakup() in
   world.js. The page's half is one canvas: each element is hidden the moment it fails and drawn here instead, then handed back.
   Reduced motion: no flight and nothing falls; the same story in still cards. */
(function(){
  'use strict';
  var S = window.__site; if (!S) return;
  var pill = document.getElementById('red'); if (!pill) return;
  var $ = S.$, reduce = S.reduce, root = document.documentElement, btn = $('.rb-btn', pill), sign = $('.rb-sign', pill), more = $('.rb-more', pill);
  function clamp(v, a, b){ return v < a ? a : v > b ? b : v; }
  function ss(a, b, x){ x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
  function out3(x){ x = 1 - clamp(x, 0, 1); return 1 - x * x * x; }
  function lerp(a, b, t){ return a + (b - a) * t; }
  function rng(s){ return function(){ s |= 0; s = s + 0x6D2B79F5 | 0; var t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function world(){ var W = window.__world; return W && W.breakup && root.classList.contains('has-3d') && !reduce ? W : null; }
  function theme(){ var t = root.getAttribute('data-time'); return t === 'night' || t === 'morning' ? t : 'dusk'; }
  /* what the world looks like as a drawing: ink and paper, per world */
  var LOOK = { night: { ink: [0.74, 0.86, 1], pap: [0.018, 0.034, 0.075] }, morning: { ink: [0.10, 0.14, 0.22], pap: [0.93, 0.945, 0.957] }, dusk: { ink: [1, 0.86, 0.70], pap: [0.075, 0.043, 0.038] } };
  function css(c, a){ return 'rgba(' + c.map(function(v){ return Math.round(v * 255); }).join(',') + ',' + (a == null ? 1 : a) + ')'; }

  /* ---------- the invitation ---------- */
  var SAY = ['Please don’t press this.', 'No, really.', 'It’s wired to everything.', 'Even the mountain.', 'Please don’t press this.'], sayI = 0, sayT = 0, done = 0, show = null;
  function say(t){ if (sign.textContent === t) return; sign.classList.add('sw'); setTimeout(function(){ sign.textContent = t; sign.classList.remove('sw'); }, reduce ? 0 : 130); }
  function next(){ clearTimeout(sayT); if (show || done || sayI >= SAY.length - 1) return; sayI++; say(SAY[sayI]); sayT = setTimeout(next, 1700); }
  if (S.fine) btn.addEventListener('pointerenter', function(){ if (!done){ clearTimeout(sayT); if (sayI >= SAY.length - 1) sayI = 0; sayT = setTimeout(next, 350); } });
  btn.addEventListener('pointerleave', function(){ clearTimeout(sayT); if (!show && !done){ sayI = 0; say(SAY[0]); } });
  if ('IntersectionObserver' in window){ var io = new IntersectionObserver(function(es){ if (!es[0].isIntersecting) return; io.disconnect(); pill.classList.add('seen'); var W = world(); if (W && W.cutLand) (window.requestIdleCallback || setTimeout)(W.cutLand); }, { threshold: 0.9 }); io.observe(btn); }

  /* ---------- taking stock of the page: which elements are showing, and what they are made of ---------- */
  function paints(el, cs){ if (/^(IMG|svg|SVG|CANVAS|VIDEO|BUTTON|A|P|H1|H2|H3|H4|LI|FIGURE|BLOCKQUOTE|TABLE|ARTICLE)$/.test(el.tagName)) return true;
    if (parseFloat(cs.borderTopWidth) > 0 || !/, 0\)$|transparent/.test(cs.backgroundColor)) return true;
    for (var c = el.firstChild; c; c = c.nextSibling) if (c.nodeType === 3 && c.nodeValue.trim()) return true; return !el.children.length; }
  function rgb(v){ var m = /rgba?\(([^)]+)\)/.exec(v); if (!m) return [128, 128, 128, 1]; m = m[1].split(/[ ,\/]+/).map(parseFloat); return [m[0], m[1], m[2], m[3] == null ? 1 : m[3]]; }
  function stock(W, H){
    var U = [], rg = document.createRange();
    function add(el, op){ var r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return; var u = { el: el, x: r.left, y: r.top, w: r.width, h: r.height, B: [], L: [], n: 0 };
      (function inner(e, o){ var cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') return; o *= parseFloat(cs.opacity); if (o < 0.04) return; var b = e.getBoundingClientRect(); if (b.width && (b.bottom < -4 || b.top > H + 4)) return;
        var bg = rgb(cs.backgroundColor), bw = parseFloat(cs.borderTopWidth) || 0, pic = /^(svg|IMG|CANVAS|VIDEO)$/i.test(e.tagName); if (b.width > 1 && b.height > 1 && (bg[3] > 0.02 || bw > 0 || pic)) u.B.push({ x: b.left, y: b.top, w: b.width, h: b.height, r: Math.min(parseFloat(cs.borderTopLeftRadius) || 0, b.width / 2, b.height / 2) || (/%$/.test(cs.borderTopLeftRadius) ? b.height / 2 : 0), bg: bg, bd: bw ? rgb(cs.borderTopColor) : null, bw: bw, o: o, pic: pic });
        if (pic) return;
        for (var c = e.firstChild; c; c = c.nextSibling){ if (c.nodeType === 1) inner(c, o); else if (c.nodeType === 3 && c.nodeValue.trim()){ var s = c.nodeValue, col = rgb(cs.color), f = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily, px = parseFloat(cs.fontSize), ln = null, ly = -1e9; if (cs.textTransform === 'uppercase') s = s.toUpperCase();
            for (var i = 0; i < s.length; i++){ if (/\s/.test(s[i])) continue; rg.setStart(c, i); rg.setEnd(c, i + 1); var q = rg.getBoundingClientRect(); if (!q.width || q.bottom < 0 || q.top > H || q.right < 0 || q.left > W) continue;
              if (Math.abs(q.top - ly) > 3){ ly = q.top; ln = { f: f, px: px, c: col, o: o, y: q.top + q.height / 2, x0: q.left, x1: q.right, h: q.height, G: [] }; u.L.push(ln); } ln.x1 = Math.max(ln.x1, q.right); ln.G.push([s[i], q.left, q.width]); u.n++; } } } })(el, op);
      if (u.B.length || u.L.length) U.push(u); }
    (function walk(e, op, deep){ var r = e.getBoundingClientRect(); if ((r.width || r.height) && (r.bottom < 0 || r.top > H || r.right < 0 || r.left > W)) return; if (e.classList.contains('steps')) return; var cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') return; var o = op * parseFloat(cs.opacity); if (o < 0.04) return;
      if (deep > 1 && paints(e, cs)){ add(e, op); return; } for (var i = 0; i < e.children.length; i++) walk(e.children[i], o, deep + 1); })(document.querySelector('main'), 1, 0);
    ['.hdr', '.alt', '.trail-btn', '.cov', '.brief-fab'].forEach(function(q){ var e = document.querySelector(q); if (e && e.offsetWidth && getComputedStyle(e).visibility !== 'hidden') add(e, 1); });
    return U;
  }
  var ERR = ['Uncaught TypeError: colour is not a function', 'ReferenceError: layout is not defined', '404: font not found', 'Cannot read properties of undefined (reading “width”)', 'gravity.js loaded twice', 'Uncaught RangeError: too many letters', 'border-radius: NaN', 'Promise rejected. It said please.', 'style.css is no longer responding'];
  var ERRW = [[4.6, 'trees.js: 0 trees found', -150, 30, 620], [5.9, 'TypeError: polygons.map is not a function', 170, 70, 700], [7.1, 'sky: failed to load colour', 60, 420, 1100], [8.3, 'mountain is not defined', -60, 200, 620], [9.7, 'Maximum height exceeded', 90, 60, 480]];

  /* ---------- the timeline ---------- */
  var TT = { fly: 2.4, top: 10.4, call: 12.9, pick: 14.7, hunt: 15.4, cause: 18.2, team: 20.4, back: 20.8, home: 28.8, test: 25.9, ok: 28.2, ship: 29.6, page: 29.9, prod: 32.7, better: 34.8, end: 37.4 };
  if (reduce) TT = { fly: 1, top: 1.5, call: 1.2, pick: 2.8, hunt: 4, cause: 5.6, team: 7.2, back: 7.2, home: 14, test: 8.8, ok: 10.4, ship: 12, page: 13.2, prod: 13.6, better: 15.2, end: 17 };
  TT.build = TT.hunt; TT.live = TT.better;
  var SAID = [[TT.hunt, 'Finding the issue.', 'Reproduce it first. Then follow it down.'], [TT.cause, 'Root cause found.', 'One button, wired to everything, and no test around it.'], [TT.team, 'The team is fixing it.', 'The cause I found, not only the symptoms.'], [TT.test, 'Testing the fix.', 'And everything it touches.'],
    [TT.ok, 'Approved to deploy.', ''], [TT.ship, 'Deploying.', 'With a rollback ready.'], [TT.prod, 'Testing production.', 'The same checks, on the live site.'], [TT.better, 'Better than before.', 'And a new test, so this can’t happen twice.']];
  var TEAM = [['Frontend', '#8FD0FF', -0.55], ['Backend', '#FFC46B', 0.5], ['Data', '#D7A6FF', -0.16], ['DevOps', '#FF9E8A', 0.2]], SYM = [['font', -330, 260], ['layout', -170, 420], ['colour', 60, 470], ['letters', 250, 330], ['trees', 360, 120]];
  function el(tag, cls, html){ var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  function build(){
    var W = root.clientWidth, H = window.innerHeight, b = btn.getBoundingClientRect(), x = b.left + 24, y = b.top + b.height / 2, rr = rng(31 + done), far = Math.hypot(Math.max(x, W - x), Math.max(y, H - y)), s = { W: W, H: H, x: x, y: y, T: 0, y0: window.pageYOffset, ev: {}, word: -1, U: [], look: LOOK[theme()], small: W < 700 };
    s.box = el('div', 'rs' + (reduce ? ' calm' : '') + (s.small ? ' sm' : '')); s.box.setAttribute('role', 'dialog'); s.box.setAttribute('aria-modal', 'true'); s.box.setAttribute('aria-label', 'The site breaks, and Aravind gets it fixed');
    s.cv = el('canvas', 'rs-cv'); s.cv.setAttribute('aria-hidden', 'true'); var pr = Math.min(window.devicePixelRatio || 1, s.small ? 2 : 1.75); s.cv.width = Math.round(W * pr); s.cv.height = Math.round(H * pr); s.g = s.cv.getContext('2d'); s.pr = pr; s.box.appendChild(s.cv);
    if (!reduce){ root.classList.add('rs-now'); s.U = stock(W, H); root.classList.remove('rs-now'); var tags = 0;
      s.U.forEach(function(u){ var d = Math.hypot(clamp(x, u.x, u.x + u.w) - x, clamp(y, u.y, u.y + u.h) - y); u.d = d; u.me = u.el.contains(btn) || pill.contains(u.el); u.ts = u.me ? 0.15 : 0.45 + d / far * 1.7 + rr() * 0.3; u.k = rr(); u.k2 = rr(); u.L.forEach(function(l){ l.G.forEach(function(g){ g.push(rr(), rr() - 0.5, rr()); }); }); });
      s.U.slice().sort(function(a, c){ return a.d - c.d; }).forEach(function(u){ if (tags < (s.small ? 5 : 9) && u.w > 60 && u.h > 14 && u.y > 6 && u.y < H - 20){ u.tag = ERR[tags % ERR.length]; tags++; } });
      /* going back: read like a page, top to bottom, left to right */
      s.U.slice().sort(function(a, c){ return Math.round((a.y - c.y) / 60) || a.x - c.x; }).forEach(function(u, i, A){ u.tb = TT.page + i / A.length * 2.5; }); }
    s.cn = el('p', 'rs-n', '<b>0</b> errors'); s.cn.setAttribute('aria-hidden', 'true'); s.box.appendChild(s.cn); s.cnB = s.cn.firstChild;
    s.ca = el('div', 'rs-ca', '<svg viewBox="0 0 120 120" aria-hidden="true"><circle class="r1" cx="60" cy="60" r="34"/><circle class="r2" cx="60" cy="60" r="34"/><circle cx="60" cy="60" r="34"/><path d="M50 45l5 9-4 4c2 5 6 9 11 11l4-4 9 5c-1 6-5 9-10 8-13-2-22-11-24-24-1-5 3-8 9-9z"/></svg><strong>Calling Aravind</strong><em>QA manager on call</em>'); s.ca.setAttribute('aria-live', 'polite'); s.box.appendChild(s.ca);
    s.wd = el('div', 'rs-w', '<strong><span></span></strong><em><span></span></em><p class="rs-ok"><span>QA</span><span>Product</span><span>Leadership</span></p><i><b></b></i>'); s.wd.setAttribute('aria-live', 'polite'); s.box.appendChild(s.wd); s.bar = $('i b', s.wd); s.ok = [].slice.call(s.wd.querySelectorAll('.rs-ok span'));
    s.sk = el('button', 'rs-sk', 'Skip'); s.sk.type = 'button'; s.sk.addEventListener('click', function(){ end(true); }); s.box.appendChild(s.sk);
    s.box.style.setProperty('--ik', css(s.look.ink)); s.box.style.setProperty('--pp', css(s.look.pap)); s.box.style.setProperty('--pp0', css(s.look.pap, 0));
    /* some of the page's own letters end up out in the landscape, and the camera flies past them */
    var al = 'QAreleasetestbugsgateorderscustomersship'.split(''); s.D = []; for (var q = 0; q < (s.small ? 46 : 96); q++) s.D.push([al[Math.floor(rr() * al.length)], (rr() - 0.5) * 460, 14 + rr() * 170, rr(), 14 + rr() * 22, rr() * 6.3, (rr() - 0.5) * 3]);
    s.M = []; for (q = 0; q < 70; q++) s.M.push([rr(), rr(), rr(), rr()]);
    return s; }

  /* ---------- drawing the page ---------- */
  function rr2(g, x, y, w, h, r){ g.beginPath(); if (r > 0.5 && g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }
  function mixc(c, k, t){ return 'rgba(' + Math.round(lerp(c[0], k[0] * 255, t)) + ',' + Math.round(lerp(c[1], k[1] * 255, t)) + ',' + Math.round(lerp(c[2], k[2] * 255, t)) + ','; }
  function grey(c, t){ var l = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11; return [lerp(c[0], l, t), lerp(c[1], l, t), lerp(c[2], l, t), c[3]]; }
  function hide(u, v){ if (u.off === v) return; u.off = v; if (v){ u.was = [u.el.style.getPropertyValue('visibility'), u.el.style.getPropertyPriority('visibility')]; u.el.style.setProperty('visibility', 'hidden', 'important'); u.el.classList.add('rs-off'); } else { u.el.classList.remove('rs-off'); if (u.was && u.was[0]) u.el.style.setProperty('visibility', u.was[0], u.was[1]); else u.el.style.removeProperty('visibility'); if (!u.el.getAttribute('style')) u.el.removeAttribute('style'); } }
  function tag(g, t, x, y, a, rot, s){ g.save(); g.globalAlpha = a; g.font = '600 ' + (s.small ? 13 : 14.5) + 'px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'; var w = g.measureText(t).width + 38; x = clamp(x, 8, Math.max(8, s.W - w - 8)); g.translate(x, y); g.rotate(rot || 0); g.fillStyle = '#C5221B'; rr2(g, 0, -15, w, 30, 5); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(16, 0, 7, 0, 6.29); g.fill(); g.strokeStyle = '#C5221B'; g.lineWidth = 2; g.beginPath(); g.moveTo(13.4, -2.6); g.lineTo(18.6, 2.6); g.moveTo(18.6, -2.6); g.lineTo(13.4, 2.6); g.stroke(); g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(t, 29, 0.5); g.restore(); }
  function line(g, x0, y0, x1, y1, f, k){ /* one stroke of an outline, letting go */ if (f <= 0){ g.moveTo(x0, y0); g.lineTo(x1, y1); return; } var cx = (x0 + x1) / 2 + (k - 0.5) * 70 * f, cy = (y0 + y1) / 2 + 780 * f * f, a = (k - 0.5) * 3.4 * f, c = Math.cos(a), n = Math.sin(a), dx = (x1 - x0) / 2, dy = (y1 - y0) / 2; g.moveTo(cx - dx * c + dy * n, cy - dx * n - dy * c); g.lineTo(cx + dx * c - dy * n, cy + dx * n + dy * c); }

  function breaking(g, s, u, T){ var a = T - u.ts, ink = s.look.ink, H = s.H; if (a < 0){ hide(u, false); return; } hide(u, true); if (a > 5.2) return;
    var col = ss(0.25, 1.35, a), fill = 1 - ss(0.75, 1.6, a), wire = ss(0.5, 1.1, a), sh = a < 0.55 ? Math.sin(a * 90 + u.k * 9) * 5 * (1 - a / 0.55) : 0, i, j; g.save(); g.translate(sh, sh * 0.3);
    for (i = 0; i < u.B.length; i++){ var b = u.B[i], c = grey(b.bg, col); if (fill > 0.01 && b.bg[3] > 0.02 && !b.pic){ g.globalAlpha = fill * b.o; g.fillStyle = 'rgba(' + c.slice(0, 3).map(Math.round) + ',' + c[3] + ')'; rr2(g, b.x, b.y, b.w, b.h, b.r * (1 - wire)); g.fill(); }
      /* the outline: corners go square, a cross appears, like a box waiting for its content; then each stroke lets go */
      var f = a - 2.0 - u.k * 0.7 - (i % 4) * 0.12; if (f < 1.6){ g.globalAlpha = b.o * Math.max(wire * 0.9, b.bd ? 0.5 : 0); g.strokeStyle = css(ink); g.lineWidth = 1.2; g.beginPath(); var X = b.x + b.w, Y = b.y + b.h; line(g, b.x, b.y, X, b.y, f, u.k); line(g, X, b.y, X, Y, f - 0.1, u.k2); line(g, X, Y, b.x, Y, f - 0.18, 1 - u.k); line(g, b.x, Y, b.x, b.y, f - 0.05, 1 - u.k2);
        if (b.w > 26 && b.h > 26 && wire > 0.1){ line(g, b.x, b.y, lerp(b.x, X, wire), lerp(b.y, Y, wire), f + 0.12, u.k2); line(g, X, b.y, lerp(X, b.x, wire), lerp(b.y, Y, wire), f + 0.05, u.k); } g.stroke();
        if (f < 0 && b.w > 26 && b.h > 14 && wire > 0.5){ g.fillStyle = css(ink); [[b.x, b.y], [X, b.y], [X, Y], [b.x, Y]].forEach(function(p){ g.fillRect(p[0] - 2.5, p[1] - 2.5, 5, 5); }); } } }
    if (u.me || !u.B.length){ if (a < 0.9){ g.globalAlpha = 1 - ss(0.5, 0.9, a); g.strokeStyle = '#E0382E'; g.lineWidth = 1.6; g.strokeRect(u.x - 4, u.y - 3, u.w + 8, u.h + 6); } } else if (a < 0.9){ g.globalAlpha = 1 - ss(0.5, 0.9, a); g.strokeStyle = '#E0382E'; g.lineWidth = 2; g.strokeRect(u.x, u.y, u.w, u.h); }
    g.textBaseline = 'middle'; g.textAlign = 'center';
    for (i = 0; i < u.L.length; i++){ var l = u.L[i], q = grey(l.c, col), st = mixc(q, ink, col * 0.55); g.font = a > 0.42 ? '400 ' + (l.px * 0.94) + 'px "Courier New", Courier, monospace' : l.f; g.globalAlpha = l.o; g.fillStyle = st + q[3] + ')';
      for (j = 0; j < l.G.length; j++){ var G = l.G[j], t = a - 0.55 - G[3] * 1.75; if (t <= 0){ g.fillText(G[0], G[1] + G[2] / 2, l.y); continue; } var yy = l.y + 760 * t * t - 40 * t; if (yy > H + 40) continue; g.save(); g.translate(G[1] + G[2] / 2 + G[4] * 90 * t, yy); g.rotate(G[4] * 7 * t); g.fillText(G[0], 0, 0); g.restore(); } }
    g.restore(); }

  function rebuilding(g, s, u, T){ var a = T - u.tb, ink = s.look.ink, i, j; if (a >= 1.25){ hide(u, false); return; } hide(u, true); if (a < 0) return; var dr = out3(a / 0.5), fill = ss(0.35, 0.8, a), hand = 1;
    for (i = 0; i < u.B.length; i++){ var b = u.B[i], P = 2 * (b.w + b.h); g.globalAlpha = b.o; if (fill > 0 && !b.pic && b.bg[3] > 0.02){ g.fillStyle = mixc(b.bg, ink, 0) + b.bg[3] * fill + ')'; rr2(g, b.x, b.y, b.w, b.h, b.r); g.fill(); } var ol = 1 - ss(0.75, 1.2, a); g.globalAlpha = b.o * Math.max(ol, 0); if (ol > 0){ g.strokeStyle = css(ink); g.lineWidth = 1.3; g.setLineDash([P * dr, P]); rr2(g, b.x, b.y, b.w, b.h, b.r); g.stroke(); g.setLineDash([]); } if (b.bd && fill > 0){ g.globalAlpha = b.o * fill; g.strokeStyle = 'rgba(' + b.bd.slice(0, 3) + ',' + b.bd[3] + ')'; g.lineWidth = b.bw; rr2(g, b.x + b.bw / 2, b.y + b.bw / 2, b.w - b.bw, b.h - b.bw, b.r); g.stroke(); } }
    g.textBaseline = 'middle'; g.textAlign = 'center';
    for (i = 0; i < u.L.length; i++){ var l = u.L[i], k = out3((a - 0.42 - Math.min(i, 5) * 0.06) / 0.5); if (k <= 0) continue; g.save(); g.beginPath(); g.rect(l.x0 - 4, l.y - l.h * 0.7, l.x1 - l.x0 + 8, l.h * 1.4); g.clip(); g.font = l.f; g.globalAlpha = l.o; g.fillStyle = mixc(l.c, ink, 1 - ss(0.6, 1, k)) + l.c[3] + ')'; var dx = -(l.x1 - l.x0 + 12) * (1 - k); for (j = 0; j < l.G.length; j++) g.fillText(l.G[j][0], l.G[j][1] + l.G[j][2] / 2 + dx, l.y); g.restore(); if (k < 1){ g.globalAlpha = 1; g.fillStyle = css(ink); g.fillRect(l.x0 + (l.x1 - l.x0) * k, l.y - l.h * 0.42, 2, l.h * 0.84); } } }

  /* ---------- things drawn over the landscape, pinned to real places in it ---------- */
  function at3(W, s, x, y, z){ var p = W.screenOf(x, y, z); return p[2] > 1 ? null : [p[0] * s.W, p[1] * s.H, p[2]]; }
  function gnd(W, x, z, up){ return W.groundAt(x, z) + up; }
  function debris(g, s, W, T){ if (T < 2.9 || T > 11.2) return; var zc = s.zcam, H = s.H, f = H / 0.976, a0 = ss(2.9, 4, T) * (1 - ss(10.2, 11.2, T)); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = css(s.look.ink);
    for (var i = 0; i < s.D.length; i++){ var d = s.D[i], z = lerp(s.z0 - 120, s.zp + 60, d[3]), dist = zc - z; if (dist < 14 || dist > 620) continue; var p = at3(W, s, d[1] * 0.7, gnd(W, 0, z, d[2] + Math.sin(T * 0.9 + d[5]) * 8), z); if (!p) continue; var px = d[4] * f / dist; if (px > H * 0.7) continue;
      g.save(); g.translate(p[0], p[1]); g.rotate(d[5] + T * d[6]); g.scale(Math.max(0.12, Math.abs(Math.cos(T * d[6] * 0.8 + d[5]))), 1); g.globalAlpha = a0 * clamp((620 - dist) / 260, 0, 1) * clamp((dist - 14) / 50, 0, 1) * 0.85; g.font = '600 ' + px.toFixed(1) + 'px "Zilla Slab", Georgia, serif'; g.fillText(d[0], 0, 0); g.restore(); } }
  function hunt(g, s, W, T){ if (T < TT.hunt + 0.3 || T > TT.team + 1.4) return; var out = 1 - ss(TT.team + 0.5, TT.team + 1.4, T), R = s.root, q = at3(W, s, R[0], gnd(W, R[0], R[1], 4), R[1]); if (!q) return; g.lineCap = 'round';
    /* every symptom, and the line from each one down to the same place */
    SYM.forEach(function(m, n){ var t0 = TT.hunt + 0.5 + n * 0.28, a = ss(t0, t0 + 0.25, T); if (a <= 0) return; var x = R[0] + m[1] * (s.small ? 0.42 : 1), z = R[1] + m[2] * 0.7, p = at3(W, s, x, gnd(W, x, z, 26), z); if (!p) return; p[0] = clamp(p[0], 46, s.W - 46); p[1] = clamp(p[1], 40, s.H - (s.small ? 228 : 190)); var k = out3((T - TT.hunt - 1.5 - n * 0.12) / 0.9), mid = [q[0] + (p[0] - q[0]) * 0.5, p[1]], fix = ss(TT.team, TT.team + 0.5, T);
      if (k > 0){ g.globalAlpha = out * 0.9; g.strokeStyle = fix > 0.5 ? '#46D6A0' : '#FF4A3A'; g.lineWidth = 2; g.setLineDash([900 * k, 900]); g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo(mid[0], mid[1], q[0], q[1]); g.stroke(); g.setLineDash([]); var u = (T * 0.7 + n * 0.21) % 1; if (k >= 1){ var iu = 1 - u; g.fillStyle = g.strokeStyle; g.beginPath(); g.arc(iu * iu * p[0] + 2 * iu * u * mid[0] + u * u * q[0], iu * iu * p[1] + 2 * iu * u * mid[1] + u * u * q[1], 3.4, 0, 6.3); g.fill(); } }
      g.globalAlpha = a * out; g.font = '600 14.5px "Libre Franklin", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; var w = g.measureText(m[0]).width + 24; g.fillStyle = fix > 0.5 ? '#1F8F65' : '#C5221B'; rr2(g, p[0] - w / 2, p[1] - 14, w, 28, 5); g.fill(); g.fillStyle = '#fff'; g.fillText(m[0], p[0], p[1] + 0.5); });
    /* the sight closes on the cause */
    var c = ss(TT.cause - 0.9, TT.cause, T); if (c > 0){ var sz = lerp(230, 46, out3(c)), rot = (1 - c) * 1.4; g.save(); g.translate(q[0], q[1]); g.rotate(rot); g.globalAlpha = c * out; g.strokeStyle = css(s.look.ink); g.lineWidth = 2.6; for (var i = 0; i < 4; i++){ g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(sz, sz * 0.52); g.lineTo(sz, sz); g.lineTo(sz * 0.52, sz); g.stroke(); } g.restore(); var pu = (T * 1.1) % 1; g.globalAlpha = c * out * (1 - pu); g.strokeStyle = '#FF4A3A'; g.lineWidth = 2.4; g.beginPath(); g.arc(q[0], q[1], 8 + pu * 70, 0, 6.3); g.stroke(); } }
  /* the team: four lights that set out from the cause and draw the world behind them; a fifth, green, follows and checks */
  function team(g, s, W, T){ var a = ss(TT.team + 0.2, TT.team + 0.7, T) * (1 - ss(TT.home - 0.9, TT.home + 0.1, T)); if (a <= 0) return; g.lineCap = 'round'; g.lineJoin = 'round';
    TEAM.concat(T > TT.test ? [['QA', '#5BE8AE', 0]] : []).forEach(function(m, n){ var qa = n === TEAM.length, P = [], N = s.small ? 12 : 18; for (var i = 0; i < N; i++){ var t = T - i * 0.055 - (qa ? TT.test : TT.team); if (t < 0) break; var span = Math.max(60, s.zcam - s.root[1]), R = qa ? 30 + t * 760 : Math.min(30 + t * s.vb, span * (0.30 + 0.42 * Math.abs(Math.sin(t * 0.62 + n * 0.8)))), an = m[2] + Math.sin(t * (qa ? 1.6 : 1.15) + n * 1.9) * 0.24, x = s.root[0] + Math.sin(an) * R * 0.62, z = s.root[1] + Math.cos(an) * R; if (z > s.zcam - 26) continue; var p = at3(W, s, x, gnd(W, x, z, 13 + 9 * Math.sin(t * 2.6 + n)), z); if (p) P.push(p); }
      if (P.length < 2) return; for (i = 0; i < P.length - 1; i++){ var k = 1 - i / P.length; g.globalAlpha = a * k * k * 0.32; g.strokeStyle = m[1]; g.lineWidth = 13 * k; g.beginPath(); g.moveTo(P[i][0], P[i][1]); g.lineTo(P[i + 1][0], P[i + 1][1]); g.stroke(); g.globalAlpha = a * k; g.lineWidth = 3 * k; g.stroke(); }
      g.globalAlpha = a; g.fillStyle = '#fff'; g.beginPath(); g.arc(P[0][0], P[0][1], 4.6, 0, 6.3); g.fill(); g.font = '600 15px "Libre Franklin", system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; var w = g.measureText(m[0]).width + 18, low = 1 - ss(s.H - 235, s.H - 195, P[0][1]); if (P[0][0] + 21 + w > s.W || P[0][0] < 0) low = 0; if (low <= 0) return; g.globalAlpha = a * 0.9 * low; g.fillStyle = css(s.look.pap, 0.86); rr2(g, P[0][0] + 13, P[0][1] - 13, w, 26, 5); g.fill(); g.fillStyle = css(s.look.ink); g.fillText(m[0], P[0][0] + 22, P[0][1] + 0.5); }); }
  /* production, checked piece by piece, and then the light that was not there before */
  function prod(g, s, T){ var i, n = 0; if (T > TT.prod && T < TT.better + 0.7) s.U.forEach(function(u, k){ if (u.w < 40 || u.y > s.H - 20 || n > 22) return; n++; var a = T - TT.prod - 0.15 - n * 0.075; if (a < 0) return; var e = a < 0.22 ? out3(a / 0.22) * 1.25 : 1 + 0.25 * Math.exp(-(a - 0.22) * 12), x = clamp(u.x + u.w - 10, 24, s.W - 24), y = Math.max(20, u.y + 8); g.globalAlpha = 1 - ss(TT.better, TT.better + 0.6, T); g.save(); g.translate(x, y); g.scale(e, e); g.fillStyle = '#1F9C6C'; g.beginPath(); g.arc(0, 0, 12, 0, 6.3); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2.6; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(-5, 0.4); g.lineTo(-1.4, 4); g.lineTo(5.4, -3.8); g.stroke(); g.restore(); });
    var b = T - TT.better; if (b < 0) return; var v = Math.sin(clamp(b / (TT.end - TT.better), 0, 1) * Math.PI), th = theme(); g.globalCompositeOperation = th === 'morning' ? 'source-over' : 'lighter';
    var sw = ss(0, 1.5, b) * (s.W + s.H + 500) - 400, L = g.createLinearGradient(sw - 260, 0, sw + 120, 180); L.addColorStop(0, 'rgba(255,236,190,0)'); L.addColorStop(0.6, 'rgba(255,236,190,.22)'); L.addColorStop(1, 'rgba(255,236,190,0)'); g.globalAlpha = 1; g.fillStyle = L; g.fillRect(0, 0, s.W, s.H);
    for (i = 0; i < s.M.length; i++){ var m = s.M[i]; if (th === 'night' && i < 13){ var t = b - m[0] * 1.9; if (t < 0 || t > 0.75) continue; var x = (0.15 + m[1]) * s.W - t * 620, y = m[2] * s.H * 0.45 + t * 300, al = Math.sin(t / 0.75 * Math.PI); var G = g.createLinearGradient(x, y, x + 170, y - 82); G.addColorStop(0, 'rgba(255,255,255,.95)'); G.addColorStop(1, 'rgba(170,205,255,0)'); g.globalAlpha = al; g.strokeStyle = G; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 170, y - 82); g.stroke(); }
      else { var px = (m[0] * 1.1 + Math.sin(b * 0.9 + m[3] * 9) * 0.02) * s.W, py = s.H * (1.05 - ((m[1] + b * (0.10 + m[2] * 0.16)) % 1.1)), rs = 1.3 + m[2] * 2.6; g.globalAlpha = v * (0.35 + 0.6 * Math.abs(Math.sin(b * 2.4 + m[3] * 12))); g.fillStyle = th === 'night' ? '#FFE3A0' : th === 'morning' ? '#E79A2B' : '#FFB26B'; g.beginPath(); g.arc(px, py, rs, 0, 6.3); g.fill(); } } g.globalCompositeOperation = 'source-over'; }

  /* ---------- one moment of the show ---------- */
  function ev(k, at, T, fn){ if (T >= at && !show.ev[k]){ show.ev[k] = 1; if (!show.seek) fn(); } }
  function draw(T){ var s = show, g = s.g, W = world(), i, back = T >= TT.page;
    if (W) land(s, W, T); else s.box.style.setProperty('--v', (reduce ? ss(0.2, 0.9, T) * (1 - ss(TT.page, TT.page + 0.6, T)) : ss(2.2, 6, T) * (1 - ss(TT.team + 2, TT.page, T))).toFixed(3));
    g.setTransform(s.pr, 0, 0, s.pr, 0, 0); g.clearRect(0, 0, s.W, s.H);
    for (i = 0; i < s.U.length; i++) (back ? rebuilding : breaking)(g, s, s.U[i], T);
    if (!back) for (i = 0; i < s.U.length; i++){ var u = s.U[i], a = T - u.ts; if (!u.tag || a < 0.05 || a > 3.4) continue; var f = Math.max(0, a - 1.7 - u.k * 0.5); tag(g, u.tag, u.x + Math.min(24, u.w * 0.1), clamp(u.y + Math.min(u.h * 0.5, 40) + 26 * (u.k - 0.3) + 800 * f * f, 20, s.H + 60), ss(0.05, 0.12, a), (u.k2 - 0.5) * 2 * f, s); }
    if (W && !back) ERRW.forEach(function(e, n){ var q = T - e[0]; if (q < 0 || q > 2.6) return; var z = s.zc0 = zAt(W, e[0]) - e[4], x = e[2] * (s.small ? 0.35 : 1), p = W.screenOf(x, W.groundAt(x, z) + e[3], z); if (p[2] > 1) return; var f = Math.max(0, q - 1.7); tag(g, e[1], p[0] * s.W - 60, clamp(p[1] * s.H, 40, s.H - 60) + 700 * f * f, ss(0, 0.1, q), (n % 2 ? 0.7 : -0.7) * f, s); });
    if (W){ debris(g, s, W, T); hunt(g, s, W, T); team(g, s, W, T); } prod(g, s, T); g.globalAlpha = 1;
    /* how many errors so far, the call, and the log */
    var er = reduce ? 412 * ss(0, 1.1, T) : T < 0.15 ? 0 : 1 + Math.pow(clamp((T - 0.4) / 11, 0, 1), 1.7) * 2316; s.cnB.textContent = Math.round(er).toLocaleString('en-IN'); s.cn.classList.toggle('in', T > 0.15 && T < TT.call + 0.2);
    s.ca.classList.toggle('in', T > TT.call && T < TT.hunt - 0.05); s.ca.classList.toggle('ok', T > TT.pick); var ct = T > TT.pick ? '“On it.”' : 'Calling Aravind'; if (s.ct !== ct){ s.ct = ct; $('strong', s.ca).textContent = ct; }
    var w = -1; SAID.forEach(function(q, n){ if (T >= q[0]) w = n; }); if (w !== s.word){ s.word = w; if (w >= 0){ s.wd.classList.remove('in'); $('strong span', s.wd).textContent = SAID[w][1]; $('em span', s.wd).textContent = SAID[w][2]; void s.wd.offsetWidth; } s.wd.classList.toggle('in', w >= 0); s.wd.classList.toggle('live', w === SAID.length - 1); s.wd.classList.toggle('sign', w === 4); }
    s.ok.forEach(function(o, n){ o.classList.toggle('on', T > TT.ok + 0.3 + n * 0.28); });
    s.bar.style.transform = 'scaleX(' + ss(TT.hunt, TT.better, T).toFixed(4) + ')';
    s.box.classList.toggle('bye', T > TT.end - 0.45); root.classList.toggle('rs-void', !reduce && T > 3.4 && T < TT.page); root.classList.toggle('rs-gone', T > 0.1 && T < TT.page + 2.6); s.sk.hidden = T > TT.better;
    /* sound, in time with it */
    ev('err', 0.15, T, function(){ S.sfx('rberr', { n: reduce ? 3 : 12, d: 2.6 }); if (navigator.vibrate) try { navigator.vibrate([25, 60, 25, 60, 60]); } catch (e){} }); ev('patter', 1.0, T, function(){ if (!reduce) S.sfx('rbletters'); }); ev('fall', 2.2, T, function(){ if (!reduce) S.sfx('rbfall', { d: 10.2 }); }); ev('ring', TT.call + 0.15, T, function(){ S.sfx('rbring'); }); ev('pick', TT.pick, T, function(){ S.sfx('rbpick'); });
    ev('hunt', TT.hunt + 0.2, T, function(){ S.sfx('rbscan'); }); ev('cause', TT.cause - 0.1, T, function(){ S.sfx('rbcause'); }); ev('build', TT.team + 0.3, T, function(){ S.sfx('rbbuild', { d: reduce ? 3 : 7.6 }); }); ev('test', TT.test, T, function(){ S.sfx('rbtest', { n: 16, d: 1.9 }); }); ev('ok', TT.ok + 0.28, T, function(){ S.sfx('rbsign'); });
    ev('ship', TT.ship, T, function(){ S.sfx('rbship'); }); ev('prod', TT.prod + 0.15, T, function(){ S.sfx('rbtest', { n: 14, d: 1.4 }); }); ev('live', TT.better, T, function(){ S.sfx('rblive'); });
  }
  /* where the camera is on the climb: up to the summit while things break, back down to the reader while they are drawn again */
  function zAt(W, T){ var s = show; return lerp(s.z0, s.zp, clamp(ease((T - TT.fly) / (TT.top - TT.fly)), 0, 1)); }
  function ease(x){ x = clamp(x, 0, 1); var e = 0.14; return x < e ? x * x / (2 * e) / (1 - e) : x > 1 - e ? 1 - (1 - x) * (1 - x) / (2 * e) / (1 - e) : (x - e / 2) / (1 - e); }
  function land(s, W, T){ if (s.z0 == null){ s.u0 = window.__climb ? Math.min(window.__climb.u(), 0.46) : 0.09; s.z0 = W.zAt(s.u0); s.zp = W.peak().z - 6; s.v = (s.z0 - s.zp) / ((TT.top - TT.fly) * 0.86); s.root = [0, W.peak().z + 480]; s.vb = Math.max(150, (s.z0 - s.root[1]) / 6.3); s.zh = Math.min(s.z0, s.root[1] + 620); }
    var up = T < 14.9, fall = Math.max(0, T - TT.top - 0.35), z, u, sh = 0.006 * ss(0.3, 1.2, T) * (1 - ss(10.5, 12.4, T)) + 0.016 * Math.exp(-Math.abs(T - 0.25) * 9) + 0.010 * Math.exp(-Math.max(0, T - TT.ship - 0.9) * 3) * (T > TT.ship + 0.9 ? 1 : 0), o = { mood: s.mood, yaw: Math.sin(T * 41) * sh, pitch: Math.sin(T * 33 + 1) * sh, calm: true };
    if (up){ z = zAt(W, T); u = T < TT.fly ? s.u0 : W.uAtZ(z); o.lift = 34 * ss(TT.fly, TT.fly + 2, T) * (1 - ss(TT.top - 2, TT.top, T)) - 150 * fall * fall; o.fov = 20 * ss(TT.fly, TT.fly + 2.5, T) * (1 - ss(TT.top - 1.5, TT.top + 0.6, T)) + 16 * ss(0, 1.4, fall); o.roll = Math.sin((T - TT.fly) * 0.82) * 0.13 * ss(TT.fly, TT.fly + 1.5, T) * (1 - ss(TT.top - 1, TT.top, T)) + 0.5 * ss(0, 2.4, fall); o.pitch -= 0.62 * ss(0, 1.5, fall); }
    else { var k = ss(0, 1, (T - TT.back) / (TT.home - TT.back)), dive = ss(TT.hunt, TT.cause + 0.4, T); z = lerp(s.zh + (1 - dive) * 230, s.z0, k); u = T >= TT.home ? s.u0 : W.uAtZ(z); var hi = (1 - k) * (1 - ss(TT.home - 3, TT.home, T)); o.lift = (190 - 95 * dive) * hi + 40 * Math.sin(k * Math.PI); o.side = Math.sin((T - TT.hunt) * 0.34 - 0.5) * 210 * hi; o.look = [s.root[0], W.groundAt(s.root[0], s.root[1]) + 20, s.root[1]]; o.lookK = 0.86 * (1 - ss(TT.team + 0.3, TT.team + 4.2, T)); o.fov = 8 * Math.sin(k * Math.PI); o.roll = -Math.sin(k * Math.PI * 2) * 0.05; }
    o.u = u; s.zcam = z; W.drive(o);
    if (T < 0.12 || T > TT.prod + 0.4){ W.breakup(null); return; }
    var c = T < 2.4 ? T * 1.75 : T + 1.8, I = s.look.ink, P = s.look.pap;
    if (up) W.breakup({ mode: 1, t: c, z0: s.z0, v: s.v, far: 2300, ink: I, pap: P, sk: ss(3.4, 7.2, T), sp: ss(7.4, 10.9, T), gl: 0.85 * Math.exp(-Math.abs(T - 0.3) * 6) + 0.35 * Math.exp(-Math.abs(T - 3.1) * 9) + 0.4 * Math.exp(-Math.abs(T - 6.7) * 8) + 0.5 * Math.exp(-Math.abs(T - 10.2) * 7), live: T < 1.6 });
    else { var f = ss(TT.hunt - 0.4, TT.hunt + 0.5, T), hunting = T < TT.team + 1.2; W.breakup({ mode: 2, t: T < TT.team ? -9 : T - TT.team, z0: s.z0, v: s.vb, far: 1500, root: s.root, scan: hunting ? Math.max(0, T - TT.hunt - 0.2) * 560 % 1900 : 0, red: ss(TT.cause - 1.0, TT.cause, T) * (1 - ss(TT.team + 0.2, TT.team + 1.2, T)), ink: [lerp(P[0], I[0], f), lerp(P[1], I[1], f), lerp(P[2], I[2], f)], pap: P,
      test: T > TT.test ? T - TT.test : null, ship: T > TT.ship ? T - TT.ship : null, sk: 1 - ss(TT.ship + 0.4, TT.ship + 1.9, T), sp: 1 - ss(TT.team + 3.2, TT.ship - 0.8, T), live: T > TT.ship + 1.6 }); } }

  /* ---------- running it ---------- */
  function keys(e){ if (!show) return; if (e.key === 'Escape'){ e.preventDefault(); end(true); } else if (e.key === 'Tab'){ e.preventDefault(); show.sk.focus(); } else if (!((e.key === 'Enter' || e.key === ' ') && document.activeElement === show.sk)) e.preventDefault(); e.stopImmediatePropagation(); }
  function hold(e){ e.preventDefault(); }
  function press(){ if (show) return; if (window.__world && window.__world.morphing && window.__world.morphing()) return; clearTimeout(sayT); S.track('red_press', { again: done }); S.sfx('rbpress'); btn.classList.add('down'); root.style.scrollBehavior = 'auto';
    show = build(); show.seek = false; var W = world(); show.mood = 'clear'; if (W && W.mood){ var m = W.mood(); show.mood = m && m.name || 'clear'; }
    document.body.appendChild(show.box); root.classList.add('rs-on'); window.addEventListener('keydown', keys, true); window.addEventListener('wheel', hold, { passive: false }); window.addEventListener('touchmove', hold, { passive: false }); show.sk.focus({ preventScroll: true });
    show.last = performance.now(); draw(0); if (!window.__redHold) requestAnimationFrame(loop); }
  function loop(now){ if (!show || show.seek) return; var dt = Math.min(0.12, Math.max(0, (now - show.last) / 1000)); show.last = now; if (!document.hidden) show.T += dt; if (window.pageYOffset !== show.y0) window.scrollTo(0, show.y0); draw(show.T); if (show.T > TT.end) end(false); else requestAnimationFrame(loop); }
  function end(cut){ if (!show) return; var s = show, W = world(), secs = Math.round(TT.better); show = null; done++; s.U.forEach(function(u){ hide(u, false); }); if (W){ W.breakup(null); W.drive(null); } root.classList.remove('rs-on', 'rs-gone', 'rs-void');
    window.removeEventListener('keydown', keys, true); window.removeEventListener('wheel', hold); window.removeEventListener('touchmove', hold); root.style.scrollBehavior = ''; s.box.classList.add('bye'); setTimeout(function(){ if (s.box.parentNode) s.box.parentNode.removeChild(s.box); }, cut ? 350 : 60);
    btn.classList.remove('down'); sign.textContent = done > 1 ? 'You like this, don’t you?' : 'Fixed. Please don’t press it again.'; more.hidden = false; if (S.remeasure) S.remeasure(0); try { btn.focus({ preventScroll: true }); } catch (e){} S.track(cut ? 'red_skip' : 'red_done', { s: secs }); }
  btn.addEventListener('click', press);
  window.__red = { press: press, at: function(T){ if (!show) press(); show.seek = true; show.T = T; draw(T); }, end: function(){ end(true); }, times: TT, on: function(){ return !!show; }, T: function(){ return show ? show.T : -1; }, units: function(){ return show ? [show.U.length, show.U.reduce(function(a, u){ return a + u.n; }, 0)] : 0; } };
})();
