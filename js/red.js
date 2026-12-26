/* The red button (27 Dec 2026). Told not to press it, the visitor presses it: the page cracks from the button outwards and
   falls out of its frame, the mountain comes apart block by block, and a release process puts both back.
   Everything on screen is worked out from one clock, T, so any moment can be drawn on its own.
   The pieces are the real page: each one holds copies of whatever was showing behind its outline.
   The mountain's half lives in world.js (breakup). Reduced motion: no pieces, no shaking, the story in still cards. */
(function(){
  'use strict';
  var S = window.__site; if (!S) return;
  var sec = document.getElementById('red'); if (!sec) return;
  var $ = S.$, reduce = S.reduce, root = document.documentElement, btn = $('.rb-btn', sec), sign = $('.rb-sign', sec), after = $('.rb-after', sec), rig = $('.rb-rig', sec);
  function clamp(v, a, b){ return v < a ? a : v > b ? b : v; }
  function ss(a, b, x){ x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
  function lerp(a, b, t){ return a + (b - a) * t; }
  function rng(s){ return function(){ s |= 0; s = s + 0x6D2B79F5 | 0; var t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function world(){ var W = window.__world; return W && W.breakup && root.classList.contains('has-3d') && !reduce ? W : null; }

  /* ---------- the invitation ---------- */
  var SAY = ['Please don’t press this.', 'No, really.', 'It’s wired to the whole page.', 'And the mountain.', 'I just finished all this.', 'Fine. You were warned.'], sayI = 0, sayT = 0, done = 0, show = null;
  function say(t){ if (sign.textContent === t) return; sign.classList.add('sw'); setTimeout(function(){ sign.textContent = t; sign.classList.remove('sw'); }, reduce ? 0 : 150); }
  function next(){ clearTimeout(sayT); if (show || done || sayI >= SAY.length - 1) return; sayI++; say(SAY[sayI]); sayT = setTimeout(next, 2300); }
  function tempt(on){ if (show || done) return; sec.classList.toggle('near', on); clearTimeout(sayT); if (on) sayT = setTimeout(next, sayI ? 900 : 260); else if (sayI < SAY.length - 1){ sayT = setTimeout(function(){ sayI = 0; say(SAY[0]); }, 1600); } }
  if (S.fine){ rig.addEventListener('pointerenter', function(){ tempt(true); }); rig.addEventListener('pointerleave', function(){ tempt(false); }); }
  btn.addEventListener('focus', function(){ tempt(true); }); btn.addEventListener('blur', function(){ tempt(false); });
  if ('IntersectionObserver' in window) new IntersectionObserver(function(es){ es.forEach(function(e){ sec.classList.toggle('seen', e.isIntersecting); if (e.isIntersecting){ var W = world(); if (W && W.cutLand && window.requestIdleCallback) window.requestIdleCallback(W.cutLand); } if (!S.fine) tempt(e.isIntersecting); }); }, { threshold: 0.6 }).observe(rig);
  else sec.classList.add('seen');

  /* ---------- breaking the pane: rings and spokes from the point that was hit ---------- */
  function clip(P, W, H){ [[0, 0, 1], [0, W, -1], [1, 0, 1], [1, H, -1]].forEach(function(e){ var o = []; for (var i = 0; i < P.length; i++){ var a = P[i], b = P[(i + 1) % P.length], da = (a[e[0]] - e[1]) * e[2], db = (b[e[0]] - e[1]) * e[2]; if (da >= 0) o.push(a); if ((da >= 0) !== (db >= 0)){ var t = da / (da - db); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } P = o; }); return P; }
  function fracture(x, y, W, H, rr){
    var small = W < 700, N = small ? 8 : 11, far = Math.hypot(Math.max(x, W - x), Math.max(y, H - y)) + 40, R0 = small ? [58, 150, 290, 520] : [74, 175, 330, 560, 880], R = [0], A = [], out = [], i, j;
    R0.forEach(function(r){ if (r < far * 0.86) R.push(r); }); R.push(far * 1.12);
    for (i = 0; i < N; i++) A.push((i + (rr() - 0.5) * 0.66) / N * 6.2832);
    var V = R.map(function(r, k){ return A.map(function(a, n){ var q = k && k < R.length - 1 ? 0.8 + rr() * 0.42 : 1, da = k ? (rr() - 0.5) * 0.16 : 0; return [x + Math.cos(a + da) * r * q, y + Math.sin(a + da) * r * q]; }); });
    for (j = 0; j < R.length - 1; j++) for (i = 0; i < N; i++){ var n2 = (i + 1) % N, P = j ? [V[j][i], V[j + 1][i], V[j + 1][n2], V[j][n2]] : [V[0][0], V[1][i], V[1][n2]];
      /* the outer pieces are big, so they split once more */
      var L = j >= 2 && !small && (i + j) % 2 ? [[P[0], P[1], P[2]], [P[0], P[2], P[3]]] : [P];
      L.forEach(function(Q){ Q = clip(Q, W, H); if (Q.length > 2){ var ar = 0; for (var k = 0; k < Q.length; k++){ var a = Q[k], b = Q[(k + 1) % Q.length]; ar += a[0] * b[1] - b[0] * a[1]; } if (Math.abs(ar) > 500) out.push(Q); } }); }
    return out;
  }
  /* what is showing right now, as separate pieces: the smallest boxes that paint something of their own */
  function paints(el, cs){ if (/^(IMG|SVG|svg|CANVAS|VIDEO|BUTTON|A|P|H1|H2|H3|H4|LI|FIGURE|BLOCKQUOTE|TABLE)$/.test(el.tagName)) return true; if (el.classList.contains('rb-rig')) return true;
    if (parseFloat(cs.borderTopWidth) > 0 || !/rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor) || cs.backgroundImage !== 'none') return true;
    for (var c = el.firstChild; c; c = c.nextSibling) if (c.nodeType === 3 && c.nodeValue.trim()) return true; return !el.children.length; }
  function collect(W, H){ var out = [];
    (function walk(el, op, chain){ var r = el.getBoundingClientRect(); if (r.bottom < 0 || r.top > H || r.right < 0 || r.left > W){ if (r.height > 0 || r.width > 0) return; }
      if (el.classList.contains('steps')) return; var cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') return; op *= parseFloat(cs.opacity); if (op < 0.03) return;
      if (chain.length > 1 && paints(el, cs)){ if (r.width > 1 && r.height > 1) out.push({ el: el, r: r, op: op, chain: chain }); return; }
      var ch = chain.concat(el); for (var i = 0; i < el.children.length; i++) walk(el.children[i], op, ch); })(document.querySelector('main') || document.body, 1, []);
    return out; }
  function copy(u){ var c = u.el.cloneNode(true), holder = document.createElement('div'), at = holder; holder.className = 'rs-u';
    var A = u.el.querySelectorAll('canvas'), B = c.querySelectorAll('canvas'); for (var i = 0; i < A.length; i++) try { B[i].getContext('2d').drawImage(A[i], 0, 0); } catch (e){}
    holder.style.cssText = 'left:' + u.r.left + 'px;top:' + u.r.top + 'px;width:' + u.r.width + 'px;height:' + u.r.height + 'px;opacity:' + u.op;
    u.chain.forEach(function(p){ var q = p.cloneNode(false); q.removeAttribute('id'); if (p.id) q.setAttribute('data-was', p.id); q.style.cssText += ';display:contents !important'; q.classList.add('rs-x'); at.appendChild(q); at = q; });
    c.style.cssText += ';position:relative !important;inset:auto !important;margin:0 !important;box-sizing:border-box !important;width:' + u.r.width + 'px !important;height:' + u.r.height + 'px !important;max-width:none !important;transform:none !important;translate:none !important;rotate:none !important;opacity:1 !important';
    at.appendChild(c); return holder; }

  /* ---------- the story ---------- */
  var TT = { crack: 0.3, drop: 1.15, line1: 2.3, line2: 4.0, log: 5.7, rank: 7.7, trace: 9.4, fix: 11.2, test: 14.0, sign: 17.0, go: 19.0 };
  var WORDS = [[TT.line1, 'Well. You pressed it.', ''], [TT.line2, 'Good thing there’s a process.', ''], [TT.log, 'Logged', 'Write it down before touching anything.'], [TT.rank, 'Ranked', 'It’s down for everyone. That’s a P0.'], [TT.trace, 'Traced', 'Find where it started, not just where it shows.'],
    [TT.fix, 'Fixed', 'Piece by piece, in the right order.'], [TT.test, 'Tested', 'Every piece, not only the one that broke.'], [TT.sign, 'Signed off', 'Three names, the same as every release.'], [TT.go, 'Go, or no-go?', 'Everything passed. The last call is yours.']];
  var SIG = ['M4 25c8-18 13-20 11-7s-3 13 3 5 7-10 8-3 4 6 8 0 6-6 8 0 6 4 11-2 9-5 14-3', 'M5 12c10-6 17-3 11 7S7 28 13 24s14-16 18-13-6 12-1 12 8-9 12-9 0 8 5 7 8-8 20-9', 'M6 27C10 10 14 5 17 8s-5 17-8 18 14-13 19-11-5 10 1 9 8-10 12-9-1 9 5 8 9-5 19-8'];
  function el(tag, cls, html){ var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function build(){
    var W = root.clientWidth, H = window.innerHeight, b = btn.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, rr = rng(9 + done), st = { W: W, H: H, x: x, y: y, small: W < 1000, P: [], n: 0, T: 0, go: 0, y0: window.pageYOffset, ev: {}, word: -1 };
    var box = st.box = el('div', 'rs' + (st.small ? ' sm' : '') + (reduce ? ' calm' : '')); box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'The site breaks, and gets fixed');
    st.pane = el('div', 'rs-pane'); st.pane.setAttribute('aria-hidden', 'true'); box.appendChild(st.pane);
    if (!reduce){ var U = collect(W, H), polys = fracture(x, y, W, H, rr);
      polys.forEach(function(Q, i){ var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; Q.forEach(function(p){ x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); });
        x0 = Math.floor(x0); y0 = Math.floor(y0); var w = Math.ceil(x1) - x0, h = Math.ceil(y1) - y0, cx = 0, cy = 0; Q.forEach(function(p){ cx += p[0] / Q.length; cy += p[1] / Q.length; });
        var d = el('div', 'rs-s'), pts = Q.map(function(p){ return (p[0] - x0).toFixed(1) + 'px ' + (p[1] - y0).toFixed(1) + 'px'; }).join(','), g = el('div', 'rs-g'), inn = el('div', 'rs-in'); d.style.cssText = 'left:' + x0 + 'px;top:' + y0 + 'px;width:' + w + 'px;height:' + h + 'px;transform-origin:' + (cx - x0).toFixed(1) + 'px ' + (cy - y0).toFixed(1) + 'px';
        g.style.clipPath = 'polygon(' + pts + ')'; inn.style.cssText = 'left:' + -x0 + 'px;top:' + -y0 + 'px;width:' + W + 'px;height:' + H + 'px';
        U.forEach(function(u){ if (u.r.left < x1 && u.r.right > x0 && u.r.top < y1 && u.r.bottom > y0) inn.appendChild(copy(u)); }); g.appendChild(inn); d.appendChild(g);
        d.insertAdjacentHTML('beforeend', '<svg class="rs-e" width="' + w + '" height="' + h + '"><polygon points="' + Q.map(function(p){ return (p[0] - x0).toFixed(1) + ',' + (p[1] - y0).toFixed(1); }).join(' ') + '"/></svg>'); st.pane.appendChild(d);
        var dx = cx - x, dy = cy - y, D = Math.hypot(dx, dy) || 1; st.P.push({ d: d, e: d.lastChild, cx: cx, cy: cy, w: w, h: h, D: D, ux: dx / D, uy: dy / D, a: rr(), b: rr(), c: rr(), f: rr(), ax: rr() - 0.5, ay: rr() - 0.5, az: rr() - 0.5 }); });
      var far = 1; st.P.forEach(function(p){ far = Math.max(far, p.D); }); st.far = far; st.P.sort(function(a, b){ return b.D - a.D; });
      /* the cracks: every edge, drawn outwards from the hit */
      var L = '', seen = {}; polys.forEach(function(Q){ for (var i = 0; i < Q.length; i++){ var a = Q[i], b2 = Q[(i + 1) % Q.length], k = [a, b2].map(function(p){ return Math.round(p[0]) + '_' + Math.round(p[1]); }).sort().join('|'); if (seen[k]) continue; seen[k] = 1; var da = Math.hypot(a[0] - x, a[1] - y), db = Math.hypot(b2[0] - x, b2[1] - y); if (da > db){ var s = a; a = b2; b2 = s; }
        L += '<line pathLength="1" style="--d:' + (Math.min(da, db) / far * 0.62).toFixed(3) + 's" x1="' + a[0].toFixed(1) + '" y1="' + a[1].toFixed(1) + '" x2="' + b2[0].toFixed(1) + '" y2="' + b2[1].toFixed(1) + '"/>'; } });
      st.cr = el('div', 'rs-cr', '<svg width="' + W + '" height="' + H + '">' + L + '</svg>'); st.cr.setAttribute('aria-hidden', 'true'); box.appendChild(st.cr); }
    st.wd = el('div', 'rs-w', '<strong></strong><span></span>'); st.wd.setAttribute('aria-live', 'polite'); box.appendChild(st.wd);
    st.tk = el('div', 'rs-t', '<div class="rs-hd"><b>Bug report</b><span class="rs-clk">0:00</span></div><p class="rs-ti">The whole site fell over</p><dl>' +
      '<div data-k="log"><dt>To repeat it</dt><dd>1. Read “please don’t press this”.<br>2. Press it.</dd></div><div data-k="rank"><dt>How bad</dt><dd>Nobody can use it.</dd><i class="rs-p0">P0</i></div><div data-k="trace"><dt>Cause</dt><dd>Curiosity. Happens to the best of us.</dd></div>' +
      '<div data-k="fix"><dt>Fix</dt><dd><span class="rs-bar"><i></i></span></dd></div><div data-k="test"><dt>Tests</dt><dd><b class="rs-n">0</b> of <span class="rs-of"></span> pieces passed</dd></div>' +
      '<div data-k="sign"><dt>Signed</dt><dd class="rs-sg">' + ['QA', 'Product owner', 'Leadership'].map(function(n, i){ return '<span style="--d:' + (i * 0.42) + 's"><svg viewBox="0 0 76 32"><path pathLength="1" d="' + SIG[i] + '"/></svg>' + n + '</span>'; }).join('') + '</dd></div></dl>'); box.appendChild(st.tk); $('.rs-of', st.tk).textContent = st.P.length || 40;
    st.goB = el('button', 'rs-go', '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46"/><circle class="rs-ar" pathLength="1" cx="50" cy="50" r="46"/></svg><span>Go</span>'); st.goB.type = 'button'; st.goB.setAttribute('aria-label', 'Go: release it'); st.goB.hidden = true; box.appendChild(st.goB); st.goB.addEventListener('click', function(){ launch(); });
    st.sk = el('button', 'rs-sk', 'Skip'); st.sk.type = 'button'; box.appendChild(st.sk); st.sk.addEventListener('click', function(){ end(true); });
    return st; }

  function ev(k, at, T, fn){ if (T >= at && !show.ev[k]){ show.ev[k] = 1; if (!show.seek) fn(); } }
  function launch(){ if (!show || show.go || show.T < TT.go) return; show.go = show.T; show.goB.classList.add('hit'); S.sfx('rbgo'); }
  var FIXED = ['.hdr', '.alt', '.trail-btn', '.cov', '.brief-fab'];

  /* ---------- one moment of the show ---------- */
  function draw(T){ var s = show, g = s.go ? T - s.go : -1, W = world(), H = s.H, i, land = 1.35, home = g - 0.1;
    s.box.classList.toggle('dead', T > 2.2 && g < land); s.box.classList.toggle('home', g > 0.1);
    /* the frame: header and side rail let go too */
    if (!reduce) s.fx.forEach(function(e, n){ var t = T - TT.drop - 0.35 - n * 0.22, q = g > 1.2 ? 1 - ss(1.2, 2.1, g) : 1; if (t <= 0){ return; } if (g > 1.2){ e.style.transition = 'none'; e.style.transform = e.__t + ' translateY(' + (-70 * q).toFixed(1) + 'px)'; e.style.opacity = 1 - q; } else { var hang = Math.min(t, 0.75), sw = 7 * (1 - Math.cos(hang * 7) * Math.exp(-hang * 2.4)), f = Math.max(0, t - 0.75); e.style.transformOrigin = n % 2 ? '100% 0' : '0 0'; e.style.transform = e.__t + ' translateY(' + (f * f * 1500).toFixed(1) + 'px) rotate(' + ((n % 2 ? -1 : 1) * (sw + f * 22)).toFixed(2) + 'deg)'; e.style.opacity = f * f * 1500 > H * 1.2 ? 0 : 1; } });
    else s.fx.forEach(function(e){ e.style.opacity = g > 0.4 ? 1 : 1 - ss(0.2, 0.7, T); });
    /* the pieces */
    var pass = 0, N = s.P.length;
    for (i = 0; i < N; i++){ var p = s.P[i], tx = 0, ty = 0, tz = 0, rx = 0, ry = 0, rz = 0, sc = 1, op = 1, t = T - TT.drop - p.D / 1300 - p.a * 0.3;
      if (T < TT.fix){ if (t <= 0){ var ps = ss(TT.crack + p.D / s.far * 0.62, TT.crack + p.D / s.far * 0.62 + 0.14, T); tx = p.ux * 1.6 * ps; ty = p.uy * 1.6 * ps + ps * p.b * 1.6; rz = p.az * 0.5 * ps; }
        else { tx = p.ux * (90 + p.b * 130) * t; ty = -70 * t * p.c + 1150 * t * t; tz = (p.f - 0.25) * 420 * t; rx = p.ax * 330 * t; ry = p.ay * 300 * t; rz = p.az * 170 * t; if (p.cy + ty - p.h > H * 1.25) op = 0; } }
      else { /* found again: small and far off, circling above the mountain, until they are called home */
        var n01 = (i + 0.5) / N, up = ss(0, 1, (T - TT.fix - n01 * 1.3) / 1.5), an = n01 * 6.283 * (s.small ? 1 : 1) + T * 0.10, ex = s.small ? s.W * 0.5 + Math.cos(an) * s.W * 0.40 : s.W * 0.62 + Math.cos(an) * s.W * 0.31, ey = (s.small ? H * 0.29 : H * 0.27) + Math.sin(an) * H * (s.small ? 0.07 : 0.105) + (p.a - 0.5) * H * 0.075, z0 = (Math.sin(an) + 1) / 2;
        var sz = (s.small ? 40 : 72) * (0.6 + z0 * 0.7) / Math.max(p.w, p.h, 60); tx = ex - p.cx; ty = lerp(H * 1.1, ey, up) - p.cy; sc = sz; rx = p.ax * 90 + Math.sin(T * 0.8 + p.a * 9) * 24; ry = p.ay * 90 + T * 34 * (p.b > 0.5 ? 1 : -1); rz = p.az * 120; op = up > 0.01 ? 1 : 0;
        var at = TT.test + 0.35 + i / N * 2.35, ok = T > at; if (ok) pass++; if (p.ok !== ok){ p.ok = ok; p.d.classList.toggle('ok', ok); } sc *= 1 + 0.5 * Math.exp(-Math.max(0, T - at) * 5) * (ok ? 1 : 0);
        if (g >= 0){ var k = clamp((home - (1 - p.D / s.far) * 0.62 - p.a * 0.08) / 0.78, 0, 1), e1 = k * k * k * (k * (k * 6 - 15) + 10), a1 = 1 - e1; tx = tx * a1 + p.uy * 160 * Math.sin(e1 * 3.1416); ty = ty * a1 - p.ux * 120 * Math.sin(e1 * 3.1416); sc = lerp(sc, 1, e1); rx *= a1; ry = (((ry + 180) % 360 + 360) % 360 - 180) * a1; rz *= a1; if (k >= 1){ rx = ry = rz = tx = ty = 0; sc = 1; } } }
      if (op !== p.op){ p.op = op; p.d.style.visibility = op ? 'visible' : 'hidden'; }
      if (op) p.d.style.transform = 'translate3d(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px,' + tz.toFixed(1) + 'px) rotateX(' + rx.toFixed(1) + 'deg) rotateY(' + ry.toFixed(1) + 'deg) rotateZ(' + rz.toFixed(1) + 'deg) scale(' + sc.toFixed(3) + ')'; }
    if (!N) pass = T > TT.test ? Math.round(40 * ss(TT.test + 0.2, TT.test + 2.6, T)) : 0;
    /* words, ticket, buttons */
    var w = -1; WORDS.forEach(function(q, n){ if (T >= q[0]) w = n; }); if (g >= 0.05) w = -1; if (w !== s.word){ s.word = w; s.wd.classList.remove('in'); if (w >= 0){ var Q = WORDS[w]; $('strong', s.wd).textContent = Q[1]; $('span', s.wd).textContent = Q[2]; void s.wd.offsetWidth; s.wd.classList.toggle('mid', w < 2); s.wd.classList.add('in'); } }
    s.tk.classList.toggle('in', T > TT.log - 0.35 && g < 0.1); s.tk.classList.toggle('out', g >= 0.1);
    ['log', 'rank', 'trace', 'fix', 'test', 'sign'].forEach(function(k, n, A){ var d = s.rows[k], on = T > TT[k] + (k === 'log' ? 0.1 : 0.15); d.classList.toggle('on', on); d.classList.toggle('now', on && (n === A.length - 1 || T < TT[A[n + 1]] + 0.15)); });
    s.clk.textContent = '0:' + ('0' + Math.floor(T)).slice(-2); s.bar.style.transform = 'scaleX(' + ss(TT.fix, TT.test + 1.6, T).toFixed(3) + ')'; s.num.textContent = pass;
    var ask = T >= TT.go && g < 0.3; if (s.goB.hidden === ask){ s.goB.hidden = !ask; if (ask && !s.seek) try { s.goB.focus({ preventScroll: true }); } catch (e){} } s.goB.style.setProperty('--p', clamp((T - TT.go) / 6, 0, 1).toFixed(3));
    s.sk.hidden = g > 0.2; if (s.cr) s.cr.classList.toggle('gone', T > TT.drop + 0.25);
    /* the page itself */
    root.classList.toggle('rs-gone', reduce ? T > 0.5 && g < 0.4 : T > 0.02 && g < 2.05); s.pane.classList.toggle('shine', g > 1.5); s.box.classList.toggle('bye', g > 2.0 || (reduce && g > 0.4));
    /* the mountain */
    if (W){ var fx = T >= TT.fix, ring = null, hit = g - land, dark = ss(2.0, 5.0, T) * (1 - ss(land, land + 1.0, g)), pk = W.peak();
      if (hit > 0){ if (!s.rc) s.rc = W.screenOf(pk.x, pk.h, pk.z); ring = [clamp(s.rc[0], 0.1, 0.9), clamp(s.rc[1], 0.1, 0.9), 0.02 + hit * 1.55, Math.exp(-hit * 1.3) * ss(2.0, 1.5, hit * 1.0)]; }
      var sh = 0.020 * Math.exp(-Math.max(0, T - TT.drop) * 2.6) * (T > TT.drop ? 1 : 0) + 0.0035 * ss(1.2, 1.8, T) * (1 - ss(3.6, 5.0, T)) + (hit > 0 ? 0.016 * Math.exp(-hit * 4) : 0), cam = ss(0, 1, (T - 4.4) / 3.6) * (1 - ss(0, 1, (g - 1.75) / 1.7));
      W.drive({ u: lerp(s.u0, 0.25, cam), lift: 235 * cam, side: Math.sin((T - 9) * 0.22) * 46 * cam, mood: s.mood, yaw: Math.sin(T * 47) * sh + (s.small ? 0 : 0.19) * cam, pitch: Math.sin(T * 39 + 1) * sh });
      W.breakup({ mode: fx ? 2 : 1, t: fx ? T - TT.fix : T - 0.95, span: fx ? 5.0 : 1500, cap: 150, last: g > 0 ? g : 0, c: fx ? [0.45, 0.95, 0.82] : [1, 0.36, 0.14], seam: 1, dark: dark, holo: ss(TT.log, TT.log + 0.5, T) * (1 - ss(land, land + 0.3, g)), reach: T > TT.log ? 60 + Math.pow(T - TT.log, 1.7) * 1500 : 0,
        scan: T > TT.trace && T < TT.fix ? ss(TT.trace + 0.1, TT.fix - 0.2, T) * 1.04 : -1, gl: T < 3 ? 0.9 * Math.exp(-Math.max(0, T - TT.drop) * 4.2) * (T > TT.drop ? 1 : 0) + 0.3 * Math.exp(-Math.abs(T - 2.05) * 9) : 0, des: fx ? 0.34 * ss(TT.fix, TT.fix + 0.8, T) * (hit > 1.5 ? 0 : 1) : 0, fl: hit > 0 ? 0.16 * Math.exp(-hit * 5) : 0, ring: ring, live: T < 1.7 || hit > 0.5 }); }
    else if (!reduce || true) s.box.style.setProperty('--dark', (ss(1.6, 3.6, T) * (1 - ss(0.4, 1.3, g)) * (reduce ? 0.93 : 0.96)).toFixed(3));
    /* sound, in time with it */
    ev('crack', TT.crack, T, function(){ S.sfx('rbcrack'); }); ev('drop', TT.drop, T, function(){ S.sfx('rbglass'); S.sfx('rbfall'); if (navigator.vibrate) try { navigator.vibrate([40, 40, 160]); } catch (e){} }); ev('log', TT.log, T, function(){ S.sfx('rbslide'); }); ev('rank', TT.rank + 0.2, T, function(){ S.sfx('rbstamp'); }); ev('scan', TT.trace, T, function(){ S.sfx('rbscan'); }); ev('fix', TT.fix, T, function(){ S.sfx('rbbuild'); });
    ev('test', TT.test + 0.35, T, function(){ S.sfx('rbtest', { n: Math.min(28, N || 20), d: 2.35 }); }); ev('sign', TT.sign + 0.2, T, function(){ S.sfx('pen', { plan: [[0, 380], [420, 380], [840, 420]] }); }); ev('ask', TT.go, T, function(){ S.sfx('rbask'); }); if (g > land) ev('boom', 0, T, function(){ S.sfx('rbboom'); });
  }

  /* ---------- running it ---------- */
  function keys(e){ if (!show) return; if (e.key === 'Escape'){ e.preventDefault(); end(true); } else if (e.key === 'Tab'){ var F = [show.goB, show.sk].filter(function(b){ return !b.hidden; }); e.preventDefault(); if (F.length) F[(F.indexOf(document.activeElement) + 1) % F.length].focus(); } else if (!((e.key === 'Enter' || e.key === ' ') && show.box.contains(document.activeElement))) e.preventDefault(); e.stopImmediatePropagation(); }
  function hold(e){ e.preventDefault(); }
  function press(){ if (show) return; if (window.__world && window.__world.morphing && window.__world.morphing()) return; clearTimeout(sayT); S.track('red_press', { again: done });
    btn.classList.add('down'); S.sfx('rbpress'); 
    /* the button and what is around it should be in the middle of the picture when it goes */
    var r = rig.getBoundingClientRect(), dy = r.top + r.height / 2 - window.innerHeight * 0.6, y1 = window.pageYOffset + dy; root.style.scrollBehavior = 'auto'; if (Math.abs(dy) > 40) window.scrollTo(0, Math.round(y1));
    show = build(); show.seek = false; var W = world(); show.u0 = W && window.__climb ? window.__climb.u() : 0; show.mood = 'clear'; if (W && W.mood){ var m = W.mood(); show.mood = m && m.name || 'clear'; }
    show.rows = {}; ['log', 'rank', 'trace', 'fix', 'test', 'sign'].forEach(function(k){ show.rows[k] = $('[data-k="' + k + '"]', show.tk); }); show.clk = $('.rs-clk', show.tk); show.bar = $('.rs-bar i', show.tk); show.num = $('.rs-n', show.tk);
    show.fx = FIXED.map(function(q){ return document.querySelector(q); }).filter(function(e){ return e && e.offsetWidth; }); show.fx.forEach(function(e){ var c = getComputedStyle(e).transform; e.__s = e.getAttribute('style'); e.__t = c === 'none' ? '' : c; });
    document.body.appendChild(show.box); root.classList.add('rs-on'); window.addEventListener('keydown', keys, true); window.addEventListener('wheel', hold, { passive: false }); window.addEventListener('touchmove', hold, { passive: false }); show.sk.focus({ preventScroll: true });
    if (navigator.vibrate) try { navigator.vibrate(30); } catch (e){}
    show.last = performance.now(); draw(0); if (!window.__redHold) requestAnimationFrame(loop); }
  function loop(now){ if (!show || show.seek) return; var dt = Math.min(0.12, Math.max(0, (now - show.last) / 1000)); show.last = now; if (!document.hidden) show.T += dt; if (window.pageYOffset !== show.y0) window.scrollTo(0, show.y0);
    if (!show.go && show.T > TT.go + 6) launch(); draw(show.T); if (show.go && show.T - show.go > (reduce ? 1.0 : 3.5)) end(false); else requestAnimationFrame(loop); }
  function end(cut){ if (!show) return; var s = show, secs = Math.round(s.go || s.T), W = world(); show = null; done++;
    if (W){ W.breakup(null); W.drive(null); } root.classList.remove('rs-on', 'rs-gone'); s.fx.forEach(function(e){ if (e.__s == null) e.removeAttribute('style'); else e.setAttribute('style', e.__s); });
    window.removeEventListener('keydown', keys, true); window.removeEventListener('wheel', hold); window.removeEventListener('touchmove', hold); root.style.scrollBehavior = '';
    s.box.classList.add('bye'); setTimeout(function(){ if (s.box.parentNode) s.box.parentNode.removeChild(s.box); }, cut ? 350 : 60);
    btn.classList.remove('down'); sec.classList.remove('near'); sec.classList.add('fixed'); sign.textContent = done > 1 ? 'I’m starting to think you like this.' : 'Fixed. Please don’t press it again.'; $('.rb-secs', after).textContent = cut ? '' : 'Broken, logged, fixed, tested and released in ' + secs + ' seconds.'; after.hidden = false; if (S.remeasure) S.remeasure(0);
    try { btn.focus({ preventScroll: true }); } catch (e){} S.track(cut ? 'red_skip' : 'red_done', { s: secs }); }
  btn.addEventListener('click', press);
  window.__red = { press: press, at: function(T, go){ if (!show) press(); show.seek = true; show.T = T; show.go = go || 0; show.rc = null; draw(T); }, end: function(){ end(true); }, times: TT, on: function(){ return !!show; }, T: function(){ return show ? show.T : -1; }, pieces: function(){ return show ? show.P.length : 0; } };
})();
