/* v8 (23 Dec 2026): Hold the release. A thirty-second game in Off the clock.
   Bugs walk the ridge toward a camp of customers. You catch them; every few you catch raises one of the four steps I put in at
   Buncha, and from then on it catches some for you. The score is defect leakage, next to the real one: under 20%.
   Nothing runs unless the card is on screen, and it never starts by itself. */
(function(){
  'use strict';
  var S = window.__site, box = document.getElementById('release-game'); if (!S || !box) return;
  var $ = S.$, $$ = S.$$, reduce = S.reduce, root = document.documentElement;
  var cv = $('canvas', box), g = cv.getContext('2d'), elT = $('.rg-time b', box), elC = $('.rg-got b', box), elL = $('.rg-leak b', box), bar = $('.rg-meter i', box), panel = $('.rg-panel', box), ttl = $('.rg-title', box), msg = $('.rg-msg', box), go = $('.rg-play', box), chips = $$('.rg-gates li', box), live = $('.rg-live', box);
  var W = 0, H = 0, dpr = 1, C = {}, ph = false, vis = false, raf = 0, last = 0, tm = 0, on = false, left = 30, bugs = [], fx = [], pops = [], tents = [], gates = [], got = 0, leak = 0, spawnT = 0, combo = 0, comboT = 0, shake = 0, bg = null, mx = -999, my = -999, best = null, LEN = 30, STEP = 7;
  var NAMES = ['PRD review', 'QA sign-off', 'Internal UAT', 'Leadership review'];
  try { best = JSON.parse(localStorage.getItem('av-release') || 'null'); } catch (e){}
  function clamp(v, a, b){ return v < a ? a : v > b ? b : v; }
  function colors(){ var cs = getComputedStyle(root); ['ink', 'muted', 'accent', 'accent2', 'panel2', 'line'].forEach(function(k){ C[k] = cs.getPropertyValue('--' + k).trim(); }); C.t = root.getAttribute('data-time'); }
  /* the ridge the bugs walk along: lane 0 is the near path, 2 the far one */
  function ground(x, lane){ var u = x / W; return H * (0.86 - lane * 0.155) - Math.sin(u * 5.2 + lane * 1.7) * H * 0.035 - Math.sin(u * 11 + lane) * H * 0.012 - u * H * 0.05; }
  function scene(){ /* painted once per size and theme */
    bg = document.createElement('canvas'); bg.width = cv.width; bg.height = cv.height; var b = bg.getContext('2d'); b.scale(dpr, dpr);
    var P = { night: ['#060B1C', '#16264F', '#33508C', '#1C2E5C', '#111E40', '#0A1330', '#0C1A2C', '#F4F1E2'], morning: ['#7FB2E8', '#CFE4F6', '#F6F1E6', '#AFC1DB', '#8CA2C4', '#647BA0', '#5F8A54', '#FFF6DC'], dusk: ['#2A1328', '#A6432F', '#F2A45F', '#7E332B', '#552119', '#2E130F', '#6E3220', '#FFE2A8'] }[C.t] || [];
    var gr = b.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, P[0]); gr.addColorStop(0.55, P[1]); gr.addColorStop(0.8, P[2]); b.fillStyle = gr; b.fillRect(0, 0, W, H);
    var sx = W * 0.2, sy = H * (C.t === 'dusk' ? 0.42 : 0.2), R = H * 0.075, gl = b.createRadialGradient(sx, sy, 0, sx, sy, R * 6); gl.addColorStop(0, P[7]); gl.addColorStop(0.16, P[7]); gl.addColorStop(0.18, 'rgba(255,240,200,.35)'); gl.addColorStop(1, 'rgba(255,240,200,0)'); b.fillStyle = gl; b.fillRect(0, 0, W, H);
    if (C.t === 'night'){ b.fillStyle = '#fff'; for (var i = 0; i < 90; i++){ b.globalAlpha = 0.25 + (i * 37 % 60) / 90; b.fillRect((i * 197.3) % W, (i * 71.7) % (H * 0.5), 1.3, 1.3); } b.globalAlpha = 1; }
    function ridge(base, amp, col0, seed){ b.beginPath(); b.moveTo(0, H); for (var x = 0; x <= W + 6; x += 6){ var u = x / W * 6 + seed, y = base; for (var o = 0, a = amp, f = 1; o < 5; o++, a *= 0.5, f *= 2.1) y -= Math.abs(Math.sin(u * f + Math.sin(u * f * 0.7 + seed) * 1.3)) * a; b.lineTo(x, y); } b.lineTo(W, H); b.fillStyle = col0; b.fill(); }
    ridge(H * 0.62, H * 0.2, P[3], 1.3); ridge(H * 0.68, H * 0.13, P[4], 4.1); ridge(H * 0.72, H * 0.07, P[5], 7.7);
    for (var l = 2; l >= 0; l--){ b.beginPath(); b.moveTo(0, H); for (var x2 = 0; x2 <= W + 8; x2 += 8) b.lineTo(x2, ground(x2, l) + 5); b.lineTo(W, H); b.closePath(); b.fillStyle = P[6]; b.globalAlpha = 1; b.fill(); b.fillStyle = l === 2 ? 'rgba(255,255,255,.09)' : l === 1 ? 'rgba(0,0,0,.10)' : 'rgba(0,0,0,.24)'; b.fill();
      b.beginPath(); for (x2 = 0; x2 <= W + 8; x2 += 8) x2 ? b.lineTo(x2, ground(x2, l) + 5) : b.moveTo(x2, ground(x2, l) + 5); b.strokeStyle = 'rgba(255,236,200,.28)'; b.lineWidth = 1.5; b.stroke(); }
    tents = [0, 1, 2].map(function(l2){ var x3 = W * (0.945 - (l2 % 2) * 0.03); return { x: x3, y: ground(x3, l2) + 4, l: l2, hit: 0 }; }); }
  function size(){ var r = cv.getBoundingClientRect(); if (!r.width) return; dpr = Math.min(2, window.devicePixelRatio || 1); W = r.width; H = r.height; ph = W < 560; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); colors(); scene(); gates.forEach(place); if (!raf) draw(); }
  function place(a){ a.x = W * [0.3, 0.44, 0.58, 0.72][a.i]; }
  function rate(){ var n = got + leak; return n ? leak / n * 100 : 0; }
  function spawn(){ var l = Math.floor(Math.random() * 3), p = 1 - left / LEN; bugs.push({ x: -14, l: l, v: W * (0.115 + Math.random() * 0.05 + p * 0.075), w: Math.random() * 6, r: (ph ? 7.5 : 9) * (1 - l * 0.13), hue: Math.random(), seen: {} }); }
  function burst(x, y, col, n){ for (var i = 0; i < n; i++){ var a = Math.random() * 6.28, s = 40 + Math.random() * 130; fx.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, t: 0, d: 0.45 + Math.random() * 0.35, c: col, r: 1.2 + Math.random() * 2.2 }); } }
  function pop(x, y, t, c){ pops.push({ x: x, y: y, t: 0, s: t, c: c }); }
  function caughtOne(b, by){ got++; var y = ground(b.x, b.l) - b.r; burst(b.x, y, by ? C.accent2 : C.accent, by ? 7 : 15); if (!by){ combo = comboT > 0 ? combo + 1 : 1; comboT = 0.9; if (combo > 2) pop(b.x, y - 14, combo + ' in a row', C.ink); if (S.sfx) S.sfx('tap'); }
    if (gates.length < 4 && got >= (gates.length + 1) * STEP) raise(); }
  function raise(){ var i = gates.length, a = { i: i, t: 0, f: 0 }; place(a); gates.push(a); chips[i].classList.add('on'); live.textContent = NAMES[i] + ' is up. It catches some for you now.'; if (S.sfx) S.sfx('whoosh'); }
  function tap(x, y, wide){ if (!on) return; var hit = null, bd = wide || (ph ? 34 : 30); bugs.forEach(function(b){ var d = Math.hypot(b.x - x, ground(b.x, b.l) - b.r - y); if (d < bd){ bd = d; hit = b; } }); if (hit){ bugs.splice(bugs.indexOf(hit), 1); caughtOne(hit); } else fx.push({ ring: 1, x: x, y: y, t: 0, d: 0.3, c: C.muted }); }
  function step(dt){ tm += dt; shake *= Math.exp(-dt * 7); comboT -= dt;
    if (on){ left -= dt; spawnT -= dt; if (spawnT <= 0 && left > 2.2){ spawn(); var p = 1 - left / LEN; spawnT = (0.62 - p * 0.36) * (0.7 + Math.random() * 0.6); } if (left <= 0 && !bugs.length) return over(); if (left < -4) return over(); }
    else if (bugs.length < 5 && Math.random() < dt * 0.7) spawn();
    for (var i = bugs.length - 1; i >= 0; i--){ var b = bugs[i]; b.x += b.v * dt * (on ? 1 : 0.5); b.w += dt * b.v * 0.13; var gone = false;
      if (on) for (var k = 0; k < gates.length; k++){ var a = gates[k]; if (!b.seen[k] && b.x >= a.x){ b.seen[k] = 1; if (a.t > 0.5 && Math.random() < 0.42){ a.f = 1; bugs.splice(i, 1); caughtOne(b, 1); gone = true; break; } } }
      if (gone) continue; if (b.x > W * 0.93){ bugs.splice(i, 1); if (on){ leak++; shake = 1; tents[b.l].hit = 1; pop(W * 0.9, ground(b.x, b.l) - 34, 'Reached a customer', C.accent); } } }
    gates.forEach(function(a){ a.t += dt; a.f *= Math.exp(-dt * 6); }); tents.forEach(function(t){ t.hit *= Math.exp(-dt * 2.2); });
    for (i = fx.length - 1; i >= 0; i--){ var f = fx[i]; f.t += dt; if (f.t > f.d) fx.splice(i, 1); else if (!f.ring){ f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 420 * dt; } }
    for (i = pops.length - 1; i >= 0; i--){ pops[i].t += dt; if (pops[i].t > 1.1) pops.splice(i, 1); } }
  function bug(b){ var x = b.x, y0 = ground(x, b.l), sl = (ground(x + 6, b.l) - ground(x - 6, b.l)) / 12, r = b.r, y = y0 - r * 0.95 - Math.abs(Math.sin(b.w * 2)) * r * 0.1; g.save(); g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(x, y0 + 3, r * 1.3, r * 0.3, sl, 0, 6.28); g.fill(); g.translate(x, y); g.rotate(Math.atan(sl));
    g.strokeStyle = '#120A08'; g.lineWidth = Math.max(1.2, r * 0.17); g.lineCap = 'round'; for (var i = -1; i <= 1; i++){ var s = Math.sin(b.w * 2 + i * 2.1) * r * 0.42; g.beginPath(); g.moveTo(i * r * 0.55, r * 0.3); g.lineTo(i * r * 0.85 + s * 0.5, r * 0.62); g.lineTo(i * r * 0.95 + s, r * 1.0); g.stroke(); }
    g.beginPath(); g.moveTo(r * 1.1, -r * 0.25); g.quadraticCurveTo(r * 1.6, -r * 0.9, r * 1.95, -r * 0.7 + Math.sin(b.w * 3) * 1.5); g.stroke();
    var gr = g.createRadialGradient(-r * 0.3, -r * 0.5, r * 0.1, 0, 0, r * 1.3); gr.addColorStop(0, '#FFC79A'); gr.addColorStop(0.35, C.accent); gr.addColorStop(1, '#3A120C'); g.fillStyle = gr; g.beginPath(); g.ellipse(0, -r * 0.05, r * 1.1, r * 0.8, 0, 0, 6.28); g.fill(); g.fillStyle = '#1C0D0A'; g.beginPath(); g.arc(r * 0.98, -r * 0.02, r * 0.42, 0, 6.28); g.fill();
    g.strokeStyle = 'rgba(30,8,4,.65)'; g.lineWidth = r * 0.12; g.beginPath(); g.moveTo(-r, -r * 0.1); g.quadraticCurveTo(0, -r * 0.35, r * 0.7, -r * 0.2); g.stroke(); g.fillStyle = 'rgba(30,8,4,.6)'; [[-0.45, -0.42], [0.1, -0.5], [-0.1, 0.18]].forEach(function(d){ g.beginPath(); g.arc(d[0] * r, d[1] * r, r * 0.13, 0, 6.28); g.fill(); }); g.fillStyle = '#FFF3D8'; g.beginPath(); g.arc(r * 1.12, -r * 0.14, r * 0.1, 0, 6.28); g.fill(); g.restore(); }
  function gate(a){ var k = Math.min(1, a.t / 0.55), e = 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2), y0 = ground(a.x, 0) + 6, y1 = ground(a.x, 2) - H * 0.13; if (reduce) e = 1; var top = y0 + (y1 - y0) * e;
    g.strokeStyle = C.accent2; g.globalAlpha = 0.14 + a.f * 0.3; g.lineWidth = 22; g.lineCap = 'butt'; g.beginPath(); g.moveTo(a.x, y0); g.lineTo(a.x, top); g.stroke(); g.globalAlpha = 1; g.lineCap = 'round'; g.strokeStyle = '#3B2417'; g.lineWidth = 7; g.beginPath(); g.moveTo(a.x, y0); g.lineTo(a.x, top); g.stroke(); g.strokeStyle = C.accent2; g.lineWidth = 2.5 + a.f * 2; g.beginPath(); g.moveTo(a.x, y0); g.lineTo(a.x, top); g.stroke();
    var fl = 0.8 + Math.sin(tm * 9 + a.i * 2) * 0.1, lg = g.createRadialGradient(a.x, top, 0, a.x, top, 26 + a.f * 22); lg.addColorStop(0, 'rgba(255,226,150,' + (0.9 * fl) + ')'); lg.addColorStop(0.25, 'rgba(255,200,110,.45)'); lg.addColorStop(1, 'rgba(255,190,90,0)'); g.fillStyle = lg; g.beginPath(); g.arc(a.x, top, 48, 0, 6.28); g.fill(); g.fillStyle = '#FFF4D2'; g.beginPath(); g.arc(a.x, top, 4, 0, 6.28); g.fill(); }
  function tent(t){ var s = (ph ? 15 : 21) * (1 - t.l * 0.12), y = t.y; g.save(); g.translate(t.x + (t.hit > 0.05 ? Math.sin(tm * 50) * t.hit * 2.5 : 0), y); var lg = g.createRadialGradient(0, -s * 0.5, 0, 0, -s * 0.5, s * 2.6); lg.addColorStop(0, t.hit > 0.2 ? 'rgba(240,80,60,.55)' : 'rgba(255,214,130,.5)'); lg.addColorStop(1, 'rgba(255,200,110,0)'); g.fillStyle = lg; g.fillRect(-s * 3, -s * 3, s * 6, s * 4);
    g.beginPath(); g.moveTo(-s, 0); g.lineTo(0, -s * 1.35); g.lineTo(s, 0); g.closePath(); g.fillStyle = t.hit > 0.2 ? '#B5402E' : ['#D98B45', '#4F8F86', '#C2603F'][t.l]; g.fill(); g.beginPath(); g.moveTo(0, -s * 1.35); g.lineTo(s * 0.34, 0); g.lineTo(-s * 0.34, 0); g.closePath(); g.fillStyle = t.hit > 0.2 ? '#FFD9C8' : '#FFE9B0'; g.fill(); g.restore(); }
  function draw(){ if (!bg) return; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = 1; g.drawImage(bg, 0, 0, W, H); g.save(); if (shake > 0.02 && !reduce) g.translate(Math.sin(tm * 60) * shake * 4, Math.cos(tm * 47) * shake * 3);
    if (mx > -900 && on){ var lt = g.createRadialGradient(mx, my, 0, mx, my, 74); lt.addColorStop(0, 'rgba(255,240,205,.26)'); lt.addColorStop(1, 'rgba(255,240,205,0)'); g.fillStyle = lt; g.fillRect(mx - 80, my - 80, 160, 160); }
    gates.forEach(gate); for (var l = 2; l >= 0; l--){ tent(tents[l]); bugs.forEach(function(b){ if (b.l === l) bug(b); }); }
    fx.forEach(function(f){ var k = f.t / f.d; g.globalAlpha = 1 - k; if (f.ring){ g.strokeStyle = f.c; g.lineWidth = 1.5; g.beginPath(); g.arc(f.x, f.y, 6 + k * 18, 0, 6.28); g.stroke(); } else { g.fillStyle = f.c; g.beginPath(); g.arc(f.x, f.y, f.r * (1 - k * 0.5), 0, 6.28); g.fill(); } }); g.globalAlpha = 1;
    g.textAlign = 'center'; pops.forEach(function(p){ var k = p.t / 1.1; g.globalAlpha = 1 - k * k; g.font = '600 ' + (ph ? 13 : 15) + 'px "Libre Franklin", system-ui, sans-serif'; var w = g.measureText(p.s).width / 2 + 9, x = clamp(p.x, w, W - w), y = p.y - k * 26; g.fillStyle = 'rgba(14,9,8,.72)'; g.beginPath(); if (g.roundRect) g.roundRect(x - w, y - 15, w * 2, 22, 11); else g.rect(x - w, y - 15, w * 2, 22); g.fill(); g.fillStyle = '#FFF3E0'; g.fillText(p.s, x, y); }); g.globalAlpha = 1; g.restore(); }
  function hud(){ var r = rate(); elT.textContent = Math.max(0, Math.ceil(left)); elC.textContent = got; elL.textContent = Math.round(r) + '%'; bar.style.transform = 'scaleX(' + (r / 100).toFixed(3) + ')'; box.classList.toggle('good', got + leak > 0 && r < 20); }
  function frame(n){ if (!vis){ raf = 0; return; } raf = requestAnimationFrame(frame); var dt = Math.min(0.05, Math.max(0, (n - last) / 1000)); last = n; step(dt); draw(); if (on) hud(); }
  function wake(){ if (vis && !raf){ last = performance.now(); raf = requestAnimationFrame(frame); } }
  function play(){ colors(); on = true; left = LEN; got = leak = 0; bugs = []; gates = []; combo = 0; spawnT = 0.3; chips.forEach(function(c){ c.classList.remove('on'); }); panel.hidden = true; box.classList.add('playing'); live.textContent = 'Go. Catch the bugs before they reach the tents.'; S.track('release_start'); hud(); vis = true; wake(); cv.focus({ preventScroll: true }); }
  function over(){ on = false; box.classList.remove('playing'); var r = Math.round(rate()), rec = best === null || r < best; if (rec){ best = r; try { localStorage.setItem('av-release', JSON.stringify(r)); } catch (e){} }
    ttl.textContent = r + '% got through';
    msg.textContent = (r < 20 ? 'You held it under 20%. So did I at Buncha, within a year and with a real team.' : r < 50 ? 'Not bad for thirty seconds. At Buncha it took a year of process to get from 75%+ to under 20%.' : 'That is what release day felt like when I joined Buncha: 75%+ got through. A year later it was under 20%.') + (rec ? ' Your best so far.' : ' Your best is ' + best + '%.');
    go.textContent = 'Play again'; panel.hidden = false; hud(); S.track('release_end', { leak: r, got: got }); setTimeout(function(){ go.focus({ preventScroll: true }); }, 60); }
  go.addEventListener('click', play);
  cv.addEventListener('pointerdown', function(e){ var r = cv.getBoundingClientRect(); tap(e.clientX - r.left, e.clientY - r.top); });
  cv.addEventListener('pointermove', function(e){ var r = cv.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; }); cv.addEventListener('pointerleave', function(){ mx = -999; });
  /* keyboard: space catches whichever bug is closest to the tents */
  cv.addEventListener('keydown', function(e){ if (!on || (e.key !== ' ' && e.key !== 'Enter')) return; e.preventDefault(); e.stopPropagation(); var b = bugs.slice().sort(function(a, c){ return c.x - a.x; })[0]; if (b) tap(b.x, ground(b.x, b.l) - b.r); });
  if ('ResizeObserver' in window) new ResizeObserver(size).observe(cv); else size();
  function recolor(){ stale = false; if (W){ colors(); scene(); if (!raf) draw(); } }
  var stale = false; document.addEventListener('timechange', function(){ stale = true; if (vis) setTimeout(recolor, 80); });   /* off screen it waits, so changing the theme stays light */
  new IntersectionObserver(function(es){ vis = es[es.length - 1].isIntersecting; if (vis && stale) recolor(); if (vis && reduce && !on){ draw(); vis = false; return; } wake(); }, { threshold: 0.15 }).observe(cv);
  window.__release = { play: play, state: function(){ return { on: on, got: got, leak: leak, left: left, gates: gates.length, bugs: bugs.length }; }, step: step, auto: function(){ var b = bugs[0]; if (b) tap(b.x, ground(b.x, b.l) - b.r); } };
})();
