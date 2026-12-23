(function(){
  'use strict';
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var NS = 'http://www.w3.org/2000/svg';
  function $(s, r){ return (r || document).querySelector(s); }
  function $$(s, r){ return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function safe(fn){ try { fn(); } catch (e){ if (window.console) console.warn('play:', e); } }
  function track(n, d){ if (window.__track) window.__track(n, d); }
  function clamp(v, a, b){ return Math.max(a, Math.min(b, v)); }
  function whenVisible(el, cb){ if (!('IntersectionObserver' in window)){ cb(true); return; } new IntersectionObserver(function(es){ cb(es[0].isIntersecting); }, { threshold: 0.05 }).observe(el); }
  function onceVisible(el, cb, th){ if (!('IntersectionObserver' in window)){ cb(); return; } var io = new IntersectionObserver(function(es){ if (es[0].isIntersecting){ io.disconnect(); cb(); } }, { threshold: th || 0.4 }); io.observe(el); }

  /* ---------- anime cards flip; badminton serve; the temple draws itself ---------- */
  safe(function(){ $$('.af-card').forEach(function(c){ c.addEventListener('click', function(){ var on = c.classList.toggle('flip'); c.setAttribute('aria-pressed', on ? 'true' : 'false'); }); }); });
  /* W4: the divergence meter. One small change shifts the world line; keep trying and it can land on the one where everything holds */
  safe(function(){
    var box = $('.af-dm'); if (!box) return;
    var ds = $$('.dm-d', box), say = $('.dm-say', box), HOME = '1.048596', busy = false, spins = 0;
    var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function show(v){ for (var i = 0; i < ds.length; i++) ds[i].textContent = v.charAt(i); }
    function pick(){ var v = (Math.random() < 0.5 ? '0' : '1') + '.'; for (var i = 0; i < 6; i++) v += Math.floor(Math.random() * 10); return v === HOME ? '0.337187' : v; }
    box.addEventListener('click', function(){
      if (busy) return; busy = true; spins++;
      var goal = spins >= 3 && Math.random() < 0.34 ? HOME : pick(), home = goal === HOME;
      function done(){ show(goal); busy = false; box.classList.remove('spin'); box.classList.toggle('home', home);
        say.textContent = home ? 'Steins;Gate. The world line where every test passes.' : 'A different world line. Tap again.';
        box.setAttribute('aria-label', 'Divergence meter, reading ' + goal + '. Press to shift the world line.');
        if (window.__site && window.__site.sfx) window.__site.sfx('pop'); track('toy', { name: 'divergence', home: home }); }
      if (still){ done(); return; }
      box.classList.add('spin'); var t0 = performance.now(), D = 950;
      (function tick(now){ var u = (now - t0) / D; if (u >= 1){ done(); return; }
        var v = ''; for (var i = 0; i < ds.length; i++) v += i === 1 ? '.' : (u > 0.3 + i * 0.08 ? goal.charAt(i) : String(Math.floor(Math.random() * 10)));
        show(v); requestAnimationFrame(tick); })(t0);
    });
  });
  safe(function(){ var g = $('.gopuram'); if (g) onceVisible(g, function(){ g.classList.add('drawn'); }, 0.5); });
})();
