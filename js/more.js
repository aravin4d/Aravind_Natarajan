/* 27 Dec 2026: live weather on the night mountain, the nightly checks, and Break my site.
   Each part stands alone: if one of them fails, the others and the page carry on. */
(function(){
  'use strict';
  var S = window.__site; if (!S) return;
  var $ = S.$, $$ = S.$$, reduce = S.reduce, root = document.documentElement;
  function clamp(v, a, b){ return v < a ? a : v > b ? b : v; }
  function ss(a, b, x){ x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
  function theme(){ var t = root.getAttribute('data-time'); return t === 'night' || t === 'morning' ? t : 'dusk'; }
  /* animations on or off for a visitor whose device has them switched off. The page starts again, so everything is set up the right way */
  $$('[data-motion]').forEach(function(b){ b.addEventListener('click', function(){ var on = b.getAttribute('data-motion') === 'on', kept = false; try { localStorage.setItem('av-motion', on ? 'on' : 'off'); kept = true; sessionStorage.removeItem('opened'); } catch (e){} S.track('motion_' + (on ? 'on' : 'off'));
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; if (kept && !/[?&]motion=on/.test(location.search)) location.reload(); else location.href = location.pathname + (on ? '?motion=on' : ''); }); });
  function world(k){ var W = window.__world; return W && W[k] && root.classList.contains('has-3d') ? W : null; }
  function part(f){ try { f(); } catch (e){ if (window.console) console.warn('extra part off:', e); } }

  /* ---------- the night mountain follows the weather on Doddabetta right now. Nothing is written about it on the page ---------- */
  part(function(){
    if (!window.fetch) return; var data = null, KEY = 'av-wx', asked = false;
    function show(){ var n = theme() === 'night' && !!data, w = world('live'); if (w) w.live(n ? { rain: data.rain, fog: data.fog, gust: data.gust } : null); }
    function read(j){ var c = j && j.current; if (!c || typeof c.temperature_2m !== 'number') return; var code = c.weather_code, wet = code >= 51 && code <= 67 || code >= 80, rain = wet ? clamp(0.22 + (c.precipitation || 0) * 0.45, 0.22, 1) : 0, misty = code === 45 || code === 48 || c.relative_humidity_2m >= 97;
      data = { rain: rain, fog: misty ? 0.42 : wet ? 0.6 : c.cloud_cover > 85 ? 0.8 : 1.1, gust: clamp((c.wind_speed_10m || 0) / 55, 0, 0.75) };
      show(); }
    function ask(){ if (asked || theme() !== 'night') { show(); return; } asked = true; try { var o = JSON.parse(sessionStorage.getItem(KEY) || 'null'); if (o && Date.now() - o.at < 1200000){ read(o.j); return; } } catch (e){}
      fetch('https://api.open-meteo.com/v1/forecast?latitude=11.4013&longitude=76.7353&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,cloud_cover,wind_speed_10m', { credentials: 'omit' }).then(function(r){ return r.ok ? r.json() : null; }).then(function(j){ if (!j) return; try { sessionStorage.setItem(KEY, JSON.stringify({ at: Date.now(), j: j })); } catch (e){} read(j); }, function(){}); }
    setTimeout(ask, 2600); document.addEventListener('timechange', function(){ setTimeout(ask, 60); }); var tries = 0, iv = setInterval(function(){ if (world('live')){ show(); clearInterval(iv); } else if (++tries > 40) clearInterval(iv); }, 1000);
    window.__wx = { read: read, data: function(){ return data; } };
  });

  /* ---------- the nightly checks: read from the file the checks themselves write. A failure shows as a failure ---------- */
  part(function(){
    var box = document.getElementById('under-test'); if (!box) return; var sum = $('.ut-sum', box), bars = $('.ut-bars', box), dl = document.getElementById('checks');
    function when(t){ var d = new Date(t), days = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5), h = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); return (days <= 0 ? 'today' : days === 1 ? 'yesterday' : days + ' days ago') + ' at ' + h; }
    function el(t, c, x){ var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
    function fill(j){ if (!j || !j.at || !j.total) return; var ok = j.passed === j.total, stale = Date.now() - j.at > 3 * 864e5; box.classList.toggle('bad', !ok); box.classList.toggle('good', ok);
      sum.textContent = ''; sum.appendChild(el('b', '', j.passed + ' of ' + j.total)); sum.appendChild(document.createTextNode(ok ? ' checks passed, ' : ' checks passed. I’m on it. Last run ')); sum.appendChild(document.createTextNode(when(j.at) + (stale ? '. The checks haven’t run since, so I’m looking into that too.' : '.')));
      bars.textContent = ''; (j.history || []).slice(-30).forEach(function(h){ var b = el('i', h.passed === h.total ? '' : 'x'); b.title = new Date(h.at).toLocaleDateString() + ': ' + h.passed + ' of ' + h.total; bars.appendChild(b); }); bars.hidden = !(j.history && j.history.length > 1);
      var list = $('.ck-l', dl), groups = {}; list.textContent = ''; $('.ck-s', dl).textContent = j.passed + ' of ' + j.total + ' passed, ' + when(j.at) + ', in ' + Math.max(1, Math.round(j.ms / 1000)) + ' seconds.'; (j.checks || []).forEach(function(c){ (groups[c.group] = groups[c.group] || []).push(c); });
      Object.keys(groups).forEach(function(g){ list.appendChild(el('h3', '', g)); var ul = el('ul'); groups[g].forEach(function(c){ var li = el('li', c.ok ? 'ok' : 'no'); li.appendChild(el('span', '', c.name)); li.appendChild(el('em', '', c.devices.map(function(d){ return d.name + (d.ok ? d.tries > 1 ? ' (second try)' : '' : ' (failed)'); }).join(', '))); ul.appendChild(li); }); list.appendChild(ul); });
      var run = $('.ck-run', dl); if (run && j.run){ run.href = j.run; run.hidden = false; } $('.ut-all', box).hidden = false; }
    var asked = false; function ask(){ if (asked) return; asked = true; fetch('status/latest.json?d=' + new Date().toISOString().slice(0, 13), { cache: 'no-cache' }).then(function(r){ return r.ok ? r.json() : null; }).then(fill, function(){}); fetch('status/bugs.json?d=' + new Date().toISOString().slice(0, 13), { cache: 'no-cache' }).then(function(r){ return r.ok ? r.json() : null; }).then(wall, function(){}); }
    new IntersectionObserver(function(es, o){ if (es[0].isIntersecting){ o.disconnect(); ask(); } }, { rootMargin: '900px' }).observe(box);
    window.__checks = { fill: fill, wall: function(j){ wall(j); } };

    /* ---------- Break my site: the wall comes from a file I edit by hand, so nothing appears before I've read it ---------- */
    var bm = document.getElementById('break'), f = $('form', bm), st = $('.bm-st', bm), opened = 0, busy = false, reg = document.getElementById('reg'), EP = reg ? (reg.getAttribute('data-endpoint') || '').trim() : '';
    function wall(j){ if (!j || !j.bugs) return; var n = j.bugs.length, fx = j.bugs.filter(function(b){ return b.fixed; }).length; $('.ut-wall', box).textContent = n ? n + ' found so far, ' + fx + ' fixed.' : 'Nobody has yet. You could be the first name on the wall.'; $('.bm-e', bm).hidden = n > 0; var ul = $('.bm-w', bm); ul.textContent = '';
      j.bugs.slice().reverse().forEach(function(b){ var li = el('li', b.fixed ? 'ok' : ''); li.appendChild(el('p', 'bm-t', b.what)); li.appendChild(el('p', 'bm-by', 'Found by ' + b.by + ', ' + new Date(b.found + 'T00:00').toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' }))); li.appendChild(el('p', 'bm-f', b.fixed ? 'Fixed' + (b.took ? ' ' + b.took : '') + (b.how ? '. ' + b.how : '') : 'Being looked at')); ul.appendChild(li); }); }
    function clean(s, n){ return String(s || '').replace(/[\u0000-\u001F\u007F\u200B-\u200F\u2028-\u202E\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n); }
    function device(){ var u = navigator.userAgent, o = /iPhone|iPad/.test(u) ? 'iOS' : /Android/.test(u) ? 'Android' : /Mac/.test(u) ? 'Mac' : /Win/.test(u) ? 'Windows' : 'other', b = /Edg\//.test(u) ? 'Edge' : /Firefox/.test(u) ? 'Firefox' : /Chrome|CriOS/.test(u) ? 'Chrome' : /Safari/.test(u) ? 'Safari' : 'browser'; return o + ' ' + b + ' ' + window.innerWidth; }
    document.addEventListener('click', function(e){ if (e.target.closest && e.target.closest('[data-open="break"]')) opened = Date.now(); });
    var left = $('.bm-c', bm), ta = f.elements.what; ta.addEventListener('input', function(){ left.textContent = 125 - ta.value.length; });
    f.addEventListener('submit', function(e){ e.preventDefault(); if (busy) return; var what = clean(ta.value, 125), who = clean(f.elements.who.value, 40);
      if (what.length < 8){ st.textContent = 'Tell me what went wrong first.'; ta.focus(); return; } if (f.elements.website.value){ f.reset(); st.textContent = 'Thank you.'; return; }
      var last = 0; try { last = +localStorage.getItem('av-bug') || 0; } catch (z){} if (Date.now() - last < 60000){ st.textContent = 'Got the last one. Give it a minute before the next.'; return; }
      busy = true; st.textContent = 'Sending it to me…'; fetch(EP, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ name: who || 'Someone', from: clean('BUG ' + device(), 40), note: 'BUG: ' + what, website: '', t: Date.now() - opened, theme: theme(), secrets: 0, page: location.pathname }) }).then(function(r){ return r.text(); }).then(function(t){ var j; try { j = JSON.parse(t); } catch (z){} busy = false;
        if (j && j.ok){ try { localStorage.setItem('av-bug', Date.now()); } catch (z){} f.reset(); left.textContent = 125; st.textContent = 'Thank you. I read every one, and if it’s real, it goes on the wall.'; S.sfx('egg'); S.track('bug_report'); } else st.textContent = j && j.error === 'links' ? 'No links, please. Just tell me what went wrong.' : 'That didn’t go through. Try again in a minute, or email me.'; }, function(){ busy = false; st.textContent = 'Couldn’t reach me just now. Try again in a minute, or email me.'; }); });
  });
})();
