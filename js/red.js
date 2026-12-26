/* The red button (27 Dec 2026). Told not to press it, the visitor presses it. Every element on the page throws an error, loses its
   colour, its letters and its shape until only an outline is left, and drops. The camera flies up through the landscape while that
   does the same: colour, then polygons, then a line drawing, then nothing. Aravind gets the call. Then the camera flies back while
   the world is drawn again in clean rows, the page is laid out, the text slides out, and it ships to production.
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
  var TT = { fly: 2.4, top: 11.0, call: 12.5, pick: 14.4, build: 15.5, back: 15.9, home: 24.4, page: 23.3, ship: 25.2, live: 27.9, end: 29.4 };
  if (reduce) TT = { fly: 1, top: 1.5, call: 1.2, pick: 2.8, build: 4, back: 4, home: 10, page: 10.4, ship: 9, live: 10.6, end: 11.8 };
  var SAID = [[TT.build, 'Found it.', 'One press took everything down.'], [lerp(TT.build, TT.ship, 0.2), 'Fixing it.', 'Lines first. Then shape. Then colour.'], [lerp(TT.build, TT.ship, 0.5), 'Testing it.', 'Every piece, before anyone sees it.'], [lerp(TT.build, TT.ship, 0.78), 'Signed off.', 'QA, product owner, leadership.'], [TT.ship, 'Shipping to production.', ''], [TT.live, 'Live.', '']];
  function el(tag, cls, html){ var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  function build(){
    var W = root.clientWidth, H = window.innerHeight, b = btn.getBoundingClientRect(), x = b.left + 24, y = b.top + b.height / 2, rr = rng(31 + done), far = Math.hypot(Math.max(x, W - x), Math.max(y, H - y)), s = { W: W, H: H, x: x, y: y, T: 0, y0: window.pageYOffset, ev: {}, word: -1, U: [], look: LOOK[theme()], small: W < 700 };
    s.box = el('div', 'rs' + (reduce ? ' calm' : '') + (s.small ? ' sm' : '')); s.box.setAttribute('role', 'dialog'); s.box.setAttribute('aria-modal', 'true'); s.box.setAttribute('aria-label', 'The site breaks, and Aravind fixes it');
    s.cv = el('canvas', 'rs-cv'); s.cv.setAttribute('aria-hidden', 'true'); var pr = Math.min(window.devicePixelRatio || 1, s.small ? 2 : 1.75); s.cv.width = Math.round(W * pr); s.cv.height = Math.round(H * pr); s.g = s.cv.getContext('2d'); s.pr = pr; s.box.appendChild(s.cv);
    if (!reduce){ root.classList.add('rs-now'); s.U = stock(W, H); root.classList.remove('rs-now'); var tags = 0;
      s.U.forEach(function(u){ var d = Math.hypot(clamp(x, u.x, u.x + u.w) - x, clamp(y, u.y, u.y + u.h) - y); u.d = d; u.me = u.el.contains(btn) || pill.contains(u.el); u.ts = u.me ? 0.15 : 0.45 + d / far * 1.7 + rr() * 0.3; u.k = rr(); u.k2 = rr(); u.L.forEach(function(l){ l.G.forEach(function(g){ g.push(rr(), rr() - 0.5, rr()); }); }); });
      s.U.slice().sort(function(a, c){ return a.d - c.d; }).forEach(function(u){ if (tags < (s.small ? 5 : 9) && u.w > 60 && u.h > 14 && u.y > 6 && u.y < H - 20){ u.tag = ERR[tags % ERR.length]; tags++; } });
      /* going back: read like a page, top to bottom, left to right */
      s.U.slice().sort(function(a, c){ return Math.round((a.y - c.y) / 60) || a.x - c.x; }).forEach(function(u, i, A){ u.tb = TT.page + i / A.length * 2.5; }); }
    s.cn = el('p', 'rs-n', '<b>0</b> errors'); s.cn.setAttribute('aria-hidden', 'true'); s.box.appendChild(s.cn); s.cnB = s.cn.firstChild;
    s.ca = el('div', 'rs-ca', '<svg viewBox="0 0 120 120" aria-hidden="true"><circle class="r1" cx="60" cy="60" r="34"/><circle class="r2" cx="60" cy="60" r="34"/><circle cx="60" cy="60" r="34"/><path d="M50 45l5 9-4 4c2 5 6 9 11 11l4-4 9 5c-1 6-5 9-10 8-13-2-22-11-24-24-1-5 3-8 9-9z"/></svg><strong>Calling Aravind</strong>'); s.ca.setAttribute('aria-live', 'polite'); s.box.appendChild(s.ca);
    s.wd = el('div', 'rs-w', '<strong><span></span></strong><em><span></span></em><i><b></b></i>'); s.wd.setAttribute('aria-live', 'polite'); s.box.appendChild(s.wd); s.bar = $('i b', s.wd);
    s.sk = el('button', 'rs-sk', 'Skip'); s.sk.type = 'button'; s.sk.addEventListener('click', function(){ end(true); }); s.box.appendChild(s.sk);
    s.box.style.setProperty('--ik', css(s.look.ink)); s.box.style.setProperty('--pp', css(s.look.pap)); s.box.style.setProperty('--pp0', css(s.look.pap, 0));
    return s; }

  /* ---------- drawing the page ---------- */
  function rr2(g, x, y, w, h, r){ g.beginPath(); if (r > 0.5 && g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }
  function mixc(c, k, t){ return 'rgba(' + Math.round(lerp(c[0], k[0] * 255, t)) + ',' + Math.round(lerp(c[1], k[1] * 255, t)) + ',' + Math.round(lerp(c[2], k[2] * 255, t)) + ','; }
  function grey(c, t){ var l = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11; return [lerp(c[0], l, t), lerp(c[1], l, t), lerp(c[2], l, t), c[3]]; }
  function hide(u, v){ if (u.off === v) return; u.off = v; if (v){ u.was = [u.el.style.getPropertyValue('visibility'), u.el.style.getPropertyPriority('visibility')]; u.el.style.setProperty('visibility', 'hidden', 'important'); u.el.classList.add('rs-off'); } else { u.el.classList.remove('rs-off'); if (u.was && u.was[0]) u.el.style.setProperty('visibility', u.was[0], u.was[1]); else u.el.style.removeProperty('visibility'); if (!u.el.getAttribute('style')) u.el.removeAttribute('style'); } }
  function tag(g, t, x, y, a, rot, s){ g.save(); g.globalAlpha = a; g.font = '600 ' + (s.small ? 13 : 14.5) + 'px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'; var w = g.measureText(t).width + 38; x = clamp(x, 8, Math.max(8, s.W - w - 8)); g.translate(x, y); g.rotate(rot || 0); g.fillStyle = '#C5221B'; rr2(g, 0, -15, w, 30, 5); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(16, 0, 7, 0, 6.29); g.fill(); g.strokeStyle = '#C5221B'; g.lineWidth = 2; g.beginPath(); g.moveTo(13.4, -2.6); g.lineTo(18.6, 2.6); g.moveTo(18.6, -2.6); g.lineTo(13.4, 2.6); g.stroke(); g.textBaseline = 'middle'; g.fillText(t, 29, 0.5); g.restore(); }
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

  /* ---------- one moment of the show ---------- */
  function ev(k, at, T, fn){ if (T >= at && !show.ev[k]){ show.ev[k] = 1; if (!show.seek) fn(); } }
  function draw(T){ var s = show, g = s.g, W = world(), i, back = T >= TT.page;
    if (W) land(s, W, T); else s.box.style.setProperty('--v', (reduce ? ss(0.2, 0.9, T) * (1 - ss(TT.page, TT.page + 0.6, T)) : ss(2.2, 6, T) * (1 - ss(TT.build + 2, TT.page, T))).toFixed(3));
    g.setTransform(s.pr, 0, 0, s.pr, 0, 0); g.clearRect(0, 0, s.W, s.H);
    for (i = 0; i < s.U.length; i++) (back ? rebuilding : breaking)(g, s, s.U[i], T);
    if (!back) for (i = 0; i < s.U.length; i++){ var u = s.U[i], a = T - u.ts; if (!u.tag || a < 0.05 || a > 3.4) continue; var f = Math.max(0, a - 1.7 - u.k * 0.5); tag(g, u.tag, u.x + Math.min(24, u.w * 0.1), clamp(u.y + Math.min(u.h * 0.5, 40) + 26 * (u.k - 0.3) + 800 * f * f, 20, s.H + 60), ss(0.05, 0.12, a), (u.k2 - 0.5) * 2 * f, s); }
    if (W && !back) ERRW.forEach(function(e, n){ var q = T - e[0]; if (q < 0 || q > 2.6) return; var z = s.zc0 = zAt(W, e[0]) - e[4], x = e[2] * (s.small ? 0.35 : 1), p = W.screenOf(x, W.groundAt(x, z) + e[3], z); if (p[2] > 1) return; var f = Math.max(0, q - 1.7); tag(g, e[1], p[0] * s.W - 60, clamp(p[1] * s.H, 40, s.H - 60) + 700 * f * f, ss(0, 0.1, q), (n % 2 ? 0.7 : -0.7) * f, s); });
    /* how many errors so far, the call, and the log */
    var er = reduce ? 412 * ss(0, 1.1, T) : T < 0.15 ? 0 : 1 + Math.pow(clamp((T - 0.4) / 11, 0, 1), 1.7) * 2316; s.cnB.textContent = Math.round(er).toLocaleString('en-IN'); s.cn.classList.toggle('in', T > 0.15 && T < TT.call + 0.2);
    s.ca.classList.toggle('in', T > TT.call && T < TT.build - 0.05); s.ca.classList.toggle('ok', T > TT.pick); var ct = T > TT.pick ? '“On it.”' : 'Calling Aravind'; if (s.ct !== ct){ s.ct = ct; $('strong', s.ca).textContent = ct; }
    var w = -1; SAID.forEach(function(q, n){ if (T >= q[0]) w = n; }); if (w !== s.word){ s.word = w; if (w >= 0){ s.wd.classList.remove('in'); $('strong span', s.wd).textContent = SAID[w][1]; $('em span', s.wd).textContent = SAID[w][2]; void s.wd.offsetWidth; } s.wd.classList.toggle('in', w >= 0); s.wd.classList.toggle('live', w === SAID.length - 1); }
    s.bar.style.transform = 'scaleX(' + (T < TT.ship ? lerp(0, 0.86, ss(TT.build, TT.ship, T)) : lerp(0.86, 1, ss(TT.ship, TT.live - 0.1, T))).toFixed(4) + ')';
    s.box.classList.toggle('bye', T > TT.end - 0.45); root.classList.toggle('rs-void', !reduce && T > 3.4 && T < TT.page); root.classList.toggle('rs-gone', T > 0.1 && T < TT.page + 2.2); s.sk.hidden = T > TT.live;
    /* sound, in time with it */
    ev('err', 0.15, T, function(){ S.sfx('rberr', { n: reduce ? 3 : 12, d: 2.6 }); if (navigator.vibrate) try { navigator.vibrate([25, 60, 25, 60, 60]); } catch (e){} }); ev('patter', 1.0, T, function(){ if (!reduce) S.sfx('rbletters'); }); ev('fall', 2.2, T, function(){ if (!reduce) S.sfx('rbfall', { d: 10.2 }); }); ev('ring', TT.call + 0.15, T, function(){ S.sfx('rbring'); }); ev('pick', TT.pick, T, function(){ S.sfx('rbpick'); });
    ev('build', TT.build + 0.3, T, function(){ S.sfx('rbbuild', { d: reduce ? 4 : 9.2 }); }); ev('text', TT.page + 0.3, T, function(){ S.sfx('rbtest', { n: 18, d: 2.4 }); }); ev('live', TT.live, T, function(){ S.sfx('rblive'); });
  }
  /* where the camera is on the climb: up to the summit while things break, back down to the reader while they are drawn again */
  function zAt(W, T){ var s = show; return lerp(s.z0, s.zp, clamp(ease((T - TT.fly) / (TT.top - TT.fly)), 0, 1)); }
  function ease(x){ x = clamp(x, 0, 1); var e = 0.14; return x < e ? x * x / (2 * e) / (1 - e) : x > 1 - e ? 1 - (1 - x) * (1 - x) / (2 * e) / (1 - e) : (x - e / 2) / (1 - e); }
  function land(s, W, T){ if (s.z0 == null){ s.u0 = window.__climb ? Math.min(window.__climb.u(), 0.46) : 0.09; s.z0 = W.zAt(s.u0); s.zp = W.peak().z - 6; s.v = (s.z0 - s.zp) / ((TT.top - TT.fly) * 0.86); s.vb = (s.z0 - s.zp) / ((TT.home - TT.back) * 0.86); }
    var up = T < TT.call + 1, z = up ? zAt(W, T) : lerp(s.zp, s.z0, ease((T - TT.back) / (TT.home - TT.back))), sh = 0.006 * ss(0.3, 1.2, T) * (1 - ss(10.5, 12.4, T)) + 0.016 * Math.exp(-Math.abs(T - 0.25) * 9);
    var lift = up ? 34 * ss(TT.fly, TT.fly + 2, T) * (1 - ss(TT.top - 2, TT.top, T)) : 30 * ss(TT.back + 1.5, TT.back + 4, T) * (1 - ss(TT.home - 2.5, TT.home, T));
    var u = T < TT.fly ? s.u0 : T >= TT.home ? s.u0 : W.uAtZ(z); s.uu = s.uu == null || s.seek ? u : u;
    W.drive({ u: u, lift: lift, mood: s.mood, yaw: Math.sin(T * 41) * sh, pitch: Math.sin(T * 33 + 1) * sh });
    if (T < 0.12 || T > TT.live + 0.6){ W.breakup(null); return; }
    var c = T < 2.4 ? T * 1.75 : T + 1.8;
    if (T < TT.call + 1.2) W.breakup({ mode: 1, t: c, z0: s.z0, v: s.v, far: 2300, ink: s.look.ink, pap: s.look.pap, sk: ss(3.4, 7.6, T), sp: ss(7.8, 11.4, T), gl: 0.85 * Math.exp(-Math.abs(T - 0.3) * 6) + 0.35 * Math.exp(-Math.abs(T - 3.1) * 9) + 0.4 * Math.exp(-Math.abs(T - 6.7) * 8) + 0.5 * Math.exp(-Math.abs(T - 10.4) * 7), live: T < 1.6 });
    else W.breakup({ mode: 2, t: T - TT.build + 0.2, z0: s.z0, v: s.vb, far: 3400, ink: s.look.ink, pap: s.look.pap, sk: 1 - ss(TT.back + 4.6, TT.back + 8.4, T), sp: 1 - ss(TT.back + 2.4, TT.back + 6.2, T), live: T > TT.page + 1.6 }); }

  /* ---------- running it ---------- */
  function keys(e){ if (!show) return; if (e.key === 'Escape'){ e.preventDefault(); end(true); } else if (e.key === 'Tab'){ e.preventDefault(); show.sk.focus(); } else if (!((e.key === 'Enter' || e.key === ' ') && document.activeElement === show.sk)) e.preventDefault(); e.stopImmediatePropagation(); }
  function hold(e){ e.preventDefault(); }
  function press(){ if (show) return; if (window.__world && window.__world.morphing && window.__world.morphing()) return; clearTimeout(sayT); S.track('red_press', { again: done }); S.sfx('rbpress'); btn.classList.add('down'); root.style.scrollBehavior = 'auto';
    show = build(); show.seek = false; var W = world(); show.mood = 'clear'; if (W && W.mood){ var m = W.mood(); show.mood = m && m.name || 'clear'; }
    document.body.appendChild(show.box); root.classList.add('rs-on'); window.addEventListener('keydown', keys, true); window.addEventListener('wheel', hold, { passive: false }); window.addEventListener('touchmove', hold, { passive: false }); show.sk.focus({ preventScroll: true });
    show.last = performance.now(); draw(0); if (!window.__redHold) requestAnimationFrame(loop); }
  function loop(now){ if (!show || show.seek) return; var dt = Math.min(0.12, Math.max(0, (now - show.last) / 1000)); show.last = now; if (!document.hidden) show.T += dt; if (window.pageYOffset !== show.y0) window.scrollTo(0, show.y0); draw(show.T); if (show.T > TT.end) end(false); else requestAnimationFrame(loop); }
  function end(cut){ if (!show) return; var s = show, W = world(), secs = Math.round(TT.live); show = null; done++; s.U.forEach(function(u){ hide(u, false); }); if (W){ W.breakup(null); W.drive(null); } root.classList.remove('rs-on', 'rs-gone', 'rs-void');
    window.removeEventListener('keydown', keys, true); window.removeEventListener('wheel', hold); window.removeEventListener('touchmove', hold); root.style.scrollBehavior = ''; s.box.classList.add('bye'); setTimeout(function(){ if (s.box.parentNode) s.box.parentNode.removeChild(s.box); }, cut ? 350 : 60);
    btn.classList.remove('down'); sign.textContent = done > 1 ? 'You like this, don’t you?' : 'Fixed. Please don’t press it again.'; more.hidden = false; if (S.remeasure) S.remeasure(0); try { btn.focus({ preventScroll: true }); } catch (e){} S.track(cut ? 'red_skip' : 'red_done', { s: secs }); }
  btn.addEventListener('click', press);
  window.__red = { press: press, at: function(T){ if (!show) press(); show.seek = true; show.T = T; draw(T); }, end: function(){ end(true); }, times: TT, on: function(){ return !!show; }, T: function(){ return show ? show.T : -1; }, units: function(){ return show ? [show.U.length, show.U.reduce(function(a, u){ return a + u.n; }, 0)] : 0; } };
})();
