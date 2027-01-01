/* v9 (23 Dec 2026): lit like a photograph. Surfaces are shaded in linear light and exposed through a film curve, haze takes blue out of
   distant ground first, rock splits along joints, snow and sand settle where they would. Trees are painted leaf by leaf offline.
   The land comes from tools outside this folder; everything new is marked v9. */
/* v8 (23 Dec 2026): the land is no longer invented in the visitor's browser. Each mountain was carved offline by an erosion
   simulation (rivers, rain, slumping) and its surface, soft shadows and shading were baked into maps in assets/world.
   Theme changes run on the graphics card. Render size eases down while the page moves and back up when it rests.
   Everything new is marked v8. */
/* v7 (23 Dec 2026): bloom, light shafts, grade, low mist, sun-coloured haze, close-up trees, grass and a camera the film can drive.
   Everything new is marked v7. */
/* The climb: three landscapes behind the page.
   Night   = the Nilgiris, the Blue Mountains near home: shola forest in the folds,
             grassland on the tops, valley mist, fireflies, owls, sambar deer, elephants.
   Morning = the Alps: sharp ridges, snow and glacier ice, pines, ibex, eagles over the peak.
   Dusk    = the Sahara: red rock mesas that give way to a sea of dunes, a camel caravan, an oasis.
   Scrolling climbs: up the valley, through the cloud layers, over the summit at the
   Summit section, then down the far side to a camp that sits beside the last section.
   Switching theme is a world event: the old sun or moon sets, the new one rises, and
   the land changes in a wave that sweeps out from where you stand.
   If WebGL is unavailable, the page uses the painted fallback in the CSS instead. */
(function(){
  'use strict';
  var root = document.documentElement, canvas = document.getElementById('world');
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var small = window.__phone != null ? !!window.__phone : Math.min(window.innerWidth, window.innerHeight) < 720;
  var conn = navigator.connection || {};
  var flat = 0; try { flat = +localStorage.getItem('av-flat') || 0; } catch (e){}
  if (!canvas || typeof THREE === 'undefined' || conn.saveData || Date.now() - flat < 1728e5){ root.classList.add('no-3d'); return; }
  var renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: false, alpha: false, powerPreference: 'high-performance' }); }
  catch (e){ root.classList.add('no-3d'); return; }

  /* v8: build every shader in the background, so the page never freezes while the graphics card compiles them.
     three.js asks for a program's uniforms the moment it is linked, which makes the browser stop and wait. Here it is told
     "none yet", all programs link side by side, and the real lists are filled in once the driver says they are done. */
  function precompile(sc, cam0, target, extra){ return new Promise(function(done){
    var gl = renderer.getContext(), PR = renderer.properties, ext = gl.getExtension('KHR_parallel_shader_compile');
    if (!ext || !PR || !renderer.info.programs) return done();
    var had = renderer.info.programs.slice(), gp = gl.getProgramParameter, mats = [], fresh, t0 = performance.now();
    renderer.debug.checkShaderErrors = false;
    gl.getProgramParameter = function(p, e){ return e === 35718 && !had.some(function(h){ return h.program === p; }) ? 0 : gp.call(gl, p, e); };
    var was = renderer.getRenderTarget();
    try { renderer.setRenderTarget(target); renderer.compile(sc, cam0); (extra || []).forEach(function(x){ renderer.setRenderTarget(x[2]); renderer.compile(x[0], x[1]); }); }
    finally { delete gl.getProgramParameter; renderer.setRenderTarget(was); }
    fresh = renderer.info.programs.filter(function(p){ return had.indexOf(p) < 0; });
    function each(s0){ s0.traverse(function(o){ [].concat(o.material || []).forEach(function(m){ if (mats.indexOf(m) < 0) mats.push(m); }); }); }
    each(sc); (extra || []).forEach(function(x){ each(x[0]); });
    (function poll(){
      if (performance.now() - t0 < 8000 && !fresh.every(function(p){ return gl.getProgramParameter(p.program, 0x91B1); })) return setTimeout(poll, 12);
      fresh.forEach(function(p){ var U = p.getUniforms(), N = new U.constructor(gl, p.program); U.seq = N.seq; U.map = N.map; });
      mats.forEach(function(m){ var mp = PR.get(m), p = mp.currentProgram; if (p && fresh.indexOf(p) >= 0){ var U = p.getUniforms(); mp.uniformsList = U.constructor.seqWithValue(U.seq, mp.uniforms); } });
      done(); })();
  }); }

  /* ---------- small helpers ---------- */
  function clamp(v, a, b){ return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t){ return a + (b - a) * t; }
  function sstep(a, b, t){ t = clamp((t - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function ease(t){ return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function rng(seed){ return function(){ seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var perm = new Uint8Array(512);
  (function(){ var p = [], s = 20171, i, j, t; for (i = 0; i < 256; i++) p[i] = i;
    for (i = 255; i > 0; i--){ s = (s * 16807) % 2147483647; j = s % (i + 1); t = p[i]; p[i] = p[j]; p[j] = t; }
    for (i = 0; i < 512; i++) perm[i] = p[i & 255]; })();
  function fade(t){ return t * t * t * (t * (t * 6 - 15) + 10); }
  function grad(h, x, y){ switch (h & 7){ case 0: return x + y; case 1: return -x + y; case 2: return x - y; case 3: return -x - y; case 4: return x; case 5: return -x; case 6: return y; default: return -y; } }
  function noise(x, y){
    var X = Math.floor(x) & 255, Y = Math.floor(y) & 255; x -= Math.floor(x); y -= Math.floor(y);
    var u = fade(x), v = fade(y), a = perm[X] + Y, b = perm[X + 1] + Y;
    return lerp(lerp(grad(perm[a], x, y), grad(perm[b], x - 1, y), u), lerp(grad(perm[a + 1], x, y - 1), grad(perm[b + 1], x - 1, y - 1), u), v);
  }
  function fbm(x, y, oct){ var s = 0, a = 0.5, f = 1, n = 0; for (var o = 0; o < oct; o++){ s += noise(x * f, y * f) * a; n += a; a *= 0.5; f *= 2.02; } return s / n; }
  function ridged(x, y, oct){ var s = 0, a = 1, f = 1, n = 0; for (var o = 0; o < oct; o++){ var v = 1 - Math.abs(noise(x * f, y * f)); s += v * v * a; n += a; a *= 0.5; f *= 2.03; } return s / n; }
  function gauss(x, z, cx, cz, r){ var dx = x - cx, dz = z - cz; return Math.exp(-(dx * dx + dz * dz) / (2 * r * r)); }
  function col(h){ return new THREE.Color(h); }
  function canvasTex(w, h, draw){ var cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); var t = new THREE.CanvasTexture(cv); t.minFilter = THREE.LinearFilter; return t; }

  /* ---------- the route: 13 points, the summit is the middle one (u = 0.5) ---------- */
  var ZP = -1750, CAMP = { x: 0, z: -3760 };
  var PATH = [[0, 600, 24], [-38, 260, 28], [52, -120, 34], [-64, -500, 42], [74, -900, 78], [22, -1330, 170], [0, ZP + 70, 44],
              [-24, -2050, 56], [56, -2420, 52], [-44, -2820, 42], [26, -3200, 32], [-8, -3460, 26], [0, -3610, 22]];
  function pathAt(u){ var n = PATH.length - 1, f = clamp(u, 0, 1) * n, i = Math.min(n - 1, Math.floor(f)), t = f - i;
    var p0 = PATH[Math.max(0, i - 1)], p1 = PATH[i], p2 = PATH[i + 1], p3 = PATH[Math.min(n, i + 2)], out = [0, 0, 0];
    for (var k = 0; k < 3; k++) out[k] = 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t * t * t);
    return out; }
  /* v8: on the way up the camera rises early and clears the last wall, so it is never pressed against bare rock */
  function crest(u, sw){ return u < 0.5 ? sstep(0.355, 0.462, u) : sw * sw * (3 - 2 * sw); }
  var PX = []; for (var q = 0; q <= 480; q++){ var pp0 = pathAt(q / 480); PX.push([pp0[1], pp0[0]]); }
  function pathXAt(z){ if (z >= PX[0][0]) return PX[0][1]; if (z <= PX[PX.length - 1][0]) return PX[PX.length - 1][1];
    var lo = 0, hi = PX.length - 1; while (hi - lo > 1){ var m = (lo + hi) >> 1; if (PX[m][0] >= z) lo = m; else hi = m; }
    var a = PX[lo], b = PX[hi]; return lerp(a[1], b[1], (a[0] - z) / (a[0] - b[0] || 1)); }
  function carve(x, z, depth, wide){ var dx = x - pathXAt(z), w = wide || 190;
    var along = Math.min(1, sstep(ZP + 160, ZP + 720, z) + (1 - sstep(ZP - 1100, ZP - 260, z)));
    return 1 - depth * Math.exp(-dx * dx / (2 * w * w)) * along; }
  function terrace(h, step, sharp){ var t = h / step, f = t - Math.floor(t); return (Math.floor(t) + sstep(0.5 - sharp, 0.5 + sharp, f)) * step; }

  var THEMES = ['night', 'morning', 'dusk'];

  var VER = (/[?&]v=(\w+)/.exec((document.currentScript || {}).src || '') || [])[1] || '1', DIR = 'assets/world/', PRE = window.__wp || {};
  function grab(f){ if (PRE[f]){ var p0 = PRE[f]; delete PRE[f]; return p0; } return fetch(DIR + f + '?v=' + VER).then(function(r){ if (!r.ok) throw new Error(f + ' ' + r.status); return r.blob(); }); }
  function bitmap(f, keep){ return grab(f).then(function(b){ return keep ? createImageBitmap(b, { premultiplyAlpha: 'none' }) : createImageBitmap(b); }); }
  function heights(f){ return grab(f).then(function(b){ return new Response(b.stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(); }).then(function(b){ return new Uint8Array(b); }); }
  var SZ = small ? 'm' : 'd', PACK = {};
  /* first the shape and thumbnail-size maps (about 300 KB), so the mountain is up fast; the sharp maps follow */
  function load(name){ return PACK[name] || (PACK[name] = Promise.all([heights(name + '-' + SZ + '.bin'), bitmap(name + '-as.webp'), bitmap(name + '-bs.webp'), bitmap(name + '-ss.webp')]).then(function(r){ return { raw: r[0], a: r[1], b: r[2], s: r[3] }; })); }

  function init(first, tileC, tileD, treeSheet){
    /* v4 smooth: cap at 1.5x. Behind fog, cloud and a page of text, 2x is not visible but costs 78% more pixels every frame. */
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
    var gl2 = renderer.capabilities.isWebGL2;
    var scene = new THREE.Scene();
    var cam = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 2, 14000);
    var fog = new THREE.Fog(0xffffff, 60, 1800); scene.fog = fog;
    var hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.6); scene.add(hemi);
    var sun = new THREE.DirectionalLight(0xffffff, 1); scene.add(sun); scene.add(sun.target);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);   /* v4 smooth: 4096 was 4x the fill for a soft shadow seen through haze */
    var sc = sun.shadow.camera; sc.left = -720; sc.right = 720; sc.top = 720; sc.bottom = -720; sc.near = 10; sc.far = 7000;
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 1.2;

    /* ---------- ground: a grid that is dense along the route and coarse at the edges ---------- */
    var NX = small ? 208 : 416, NZ = small ? 400 : 896, W1 = NX + 1, NV = W1 * (NZ + 1);
    var XS = new Float32Array(W1), ZS = new Float32Array(NZ + 1), i, j, k;
    for (i = 0; i <= NX; i++){ var s0 = i / NX * 2 - 1, a0 = Math.abs(s0); XS[i] = (s0 < 0 ? -1 : 1) * 3000 * (0.3 * a0 + 0.7 * a0 * a0); }
    for (j = 0; j <= NZ; j++){ var t0 = j / NZ; ZS[j] = t0 < 0.05 ? lerp(1180, 660, t0 / 0.05) : t0 < 0.8 ? lerp(660, -3800, (t0 - 0.05) / 0.75) : lerp(-3800, -6500, (t0 - 0.8) / 0.2); }
    function idxX(x){ if (x <= XS[0]) return 0; if (x >= XS[NX]) return NX; var lo = 0, hi = NX; while (hi - lo > 1){ var m = (lo + hi) >> 1; if (XS[m] <= x) lo = m; else hi = m; } return lo + (x - XS[lo]) / (XS[hi] - XS[lo]); }
    function idxZ(z){ if (z >= ZS[0]) return 0; if (z <= ZS[NZ]) return NZ; var lo = 0, hi = NZ; while (hi - lo > 1){ var m = (lo + hi) >> 1; if (ZS[m] >= z) lo = m; else hi = m; } return lo + (ZS[lo] - z) / (ZS[lo] - ZS[hi]); }
    function gridH(arr, x, z){ var fx = idxX(x), fz = idxZ(z), ii = Math.min(NX - 1, Math.floor(fx)), jj = Math.min(NZ - 1, Math.floor(fz)), tx = fx - ii, tz = fz - jj;
      return lerp(lerp(arr[jj * W1 + ii], arr[jj * W1 + ii + 1], tx), lerp(arr[(jj + 1) * W1 + ii], arr[(jj + 1) * W1 + ii + 1], tx), tz); }

    var T = {}; /* per theme ground: heights, maps, peak */
    function tex(img, repeat){ var t = new THREE.Texture(img); t.flipY = false; t.generateMipmaps = gl2; t.minFilter = gl2 ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; if (repeat && gl2) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(repeat ? 3 : 6, renderer.capabilities.getMaxAnisotropy()); t.format = THREE.RGBAFormat; t.needsUpdate = true; return t; }
    function buildGround(name, pk0){
      /* heights travel as differences from what their neighbours predict, in eighths of a unit */
      var h = new Float32Array(NV), q = new Int32Array(NV), B0 = pk0.raw, o = 0, n = 0, ii, jj;
      for (jj = 0; jj <= NZ; jj++) for (ii = 0; ii <= NX; ii++, n++){ var b = B0[o++], z = b & 127; if (b & 128) z |= B0[o++] << 7; var d = (z >>> 1) ^ -(z & 1);
        q[n] = d + (jj ? (ii ? q[n - 1] + q[n - W1] - q[n - W1 - 1] : q[n - W1]) : (ii ? q[n - 1] : 0)); h[n] = q[n] / 8; }
      var peakH = 0, peakI = 0;
      for (jj = 0; jj <= NZ; jj++) if (ZS[jj] < ZP + 330 && ZS[jj] > ZP - 330) for (ii = 0; ii <= NX; ii++) if (Math.abs(XS[ii]) < 300 && h[jj * W1 + ii] > peakH){ peakH = h[jj * W1 + ii]; peakI = jj * W1 + ii; }
      T[name] = { h: h, peak: { x: XS[peakI % W1], z: ZS[Math.floor(peakI / W1)], h: peakH }, a: { value: tex(pk0.a) }, b: { value: tex(pk0.b) }, s: { value: tex(pk0.s) }, hw: { value: new THREE.Vector3(0, 1, 0) }, sharp: false };
    }
    /* the full-size maps, once there is time for them */
    function sharpen(name){ var t = T[name]; if (!t || t.sharp) return Promise.resolve(); return busy(sharpen0(name)); }
    function sharpen0(name){ var t = T[name]; t.sharp = true; var e = small ? 'm' : '';
      return Promise.all([bitmap(name + '-a' + e + '.webp'), bitmap(name + '-b' + e + '.webp'), bitmap(name + '-sm.webp')]).then(function(r){ ['a', 'b', 's'].reduce(function(p, k0, n0){ return p.then(function(){ return new Promise(function(done){ setTimeout(function(){ var nt = tex(r[n0]), old = t[k0].value; if (renderer.initTexture) renderer.initTexture(nt); t[k0].value = nt; bindLand(); old.dispose(); done(); }, 60); }); }); }, Promise.resolve()); }).catch(function(){ t.sharp = false; }); }

    var cur = root.getAttribute('data-time'); if (THEMES.indexOf(cur) < 0) cur = 'dusk';
    if (cur !== first.name) cur = first.name;
    buildGround(cur, first);
    var tC = tex(tileC, true), tD = tex(tileD, true), tT = tex(treeSheet); tT.premultiplyAlpha = false;
    var pos = new Float32Array(NV * 3), uvs = new Float32Array(NV * 2);
    for (j = 0; j <= NZ; j++) for (i = 0; i <= NX; i++){ k = j * W1 + i; pos[k * 3] = XS[i]; pos[k * 3 + 2] = ZS[j]; uvs[k * 2] = i / NX; uvs[k * 2 + 1] = j / NZ; }
    var idx = new Uint32Array(NX * NZ * 6), q2 = 0;
    for (j = 0; j < NZ; j++) for (i = 0; i < NX; i++){ var A = j * W1 + i, B = A + 1, Cn = A + W1, D = Cn + 1;
      if ((i + j) & 1){ idx[q2++] = A; idx[q2++] = B; idx[q2++] = Cn; idx[q2++] = B; idx[q2++] = D; idx[q2++] = Cn; }
      else { idx[q2++] = A; idx[q2++] = D; idx[q2++] = Cn; idx[q2++] = A; idx[q2++] = B; idx[q2++] = D; } }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    var aH0 = new THREE.BufferAttribute(new Float32Array(T[cur].h), 1), aH1 = new THREE.BufferAttribute(new Float32Array(T[cur].h), 1);
    geo.setAttribute('aH0', aH0); geo.setAttribute('aH1', aH1);
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    var groundMat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
    /* uSunE: how high the sun stands. hw: which of the three baked compass directions it is nearest. uWave: centre and reach of a theme change. */
    var GU = { uThemeW: { value: new THREE.Vector3() }, uDetail: { value: small ? 0 : 1 }, uSunE: { value: 10 }, uMorph: { value: 0 }, uWave: { value: new THREE.Vector3() }, uFillDir: { value: new THREE.Vector3(-0.62, 0.42, 0.66).normalize() }, uFillCol: { value: new THREE.Color() }, uBounce: { value: new THREE.Color() }, tD: { value: tD }, tC: { value: tC },
      tA0: { value: null }, tB0: { value: null }, tS0: { value: null }, tA1: { value: null }, tB1: { value: null }, tS1: { value: null }, uHW0: { value: null }, uHW1: { value: null }, uHorC: { value: new THREE.Color() }, uMidC: { value: new THREE.Color() } };
    function bindLand(){ var fr = T[morph ? morph.from : cur], to = T[cur]; GU.tA0.value = fr.a.value; GU.tB0.value = fr.b.value; GU.tS0.value = fr.s.value; GU.uHW0.value = fr.hw.value; GU.tA1.value = to.a.value; GU.tB1.value = to.b.value; GU.tS1.value = to.s.value; GU.uHW1.value = to.hw.value; }
    var LAND_UV = 'vec2 landUV(vec2 p){ float a = (-0.3 + sqrt(0.09 + 2.8 * min(1.0, abs(p.x) / 3000.0))) / 1.4; float v = p.y > 660.0 ? (1180.0 - p.y) / 520.0 * 0.05 : p.y > -3800.0 ? 0.05 + (660.0 - p.y) / 4460.0 * 0.75 : 0.8 + (-3800.0 - p.y) / 2700.0 * 0.2; return vec2(0.5 + 0.5 * sign(p.x) * a, v); }\n';
    var LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalDirectLightIrradiance( directionalLight, geometry, directLight );', 'getDirectionalDirectLightIrradiance( directionalLight, geometry, directLight ); directLight.color *= landSun;');
    var FILM = 'gl_FragColor.rgb *= uExp; gl_FragColor.rgb = pow(clamp(gl_FragColor.rgb * (2.51 * gl_FragColor.rgb + 0.03) / (gl_FragColor.rgb * (2.43 * gl_FragColor.rgb + 0.59) + 0.14), 0.0, 1.0), vec3(0.4545));', LINEAR = 'diffuseColor.rgb = pow(max(diffuseColor.rgb, vec3(0.0)), vec3(2.2));';
    groundMat.onBeforeCompile = function(sh){
      for (var gk in GU) sh.uniforms[gk] = GU[gk];
      for (var bk0 in BKU) sh.uniforms[bk0] = BKU[bk0];
      sh.vertexShader = BKG + '\nattribute float aH0, aH1; uniform vec3 uWave; uniform float uMorph; varying vec2 vLuv; varying float vWv; varying vec3 vWPos;\n' + sh.vertexShader
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
        .replace('#include <begin_vertex>', 'vWv = uMorph > 0.5 ? smoothstep(0.0, 1.0, (uWave.z - distance(position.xz, uWave.xy)) / 1100.0) : 0.0;\n  vec3 transformed = vec3(position.x, mix(aH0, aH1, vWv) + sin(vWv * 3.14159) * 14.0, position.z); vLuv = uv; vWPos = transformed; if (uBk.x > 2.5){ vec4 bkC = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0); float t = clamp((uSplit.x - (bkC.x / max(bkC.w, 1.0) * 0.5 + 0.5) * uSplit.z) / uSplit.y, -1.0, 1.0) * 1.8, g = bkGrid(t); vec3 bn; if (g > 0.0) transformed.y = bkFacet(position.xz, g, bn); vWPos.y = transformed.y; }');
      sh.fragmentShader = (BKG + '\nfloat bkHat(float v, float hw, float mn){ float fw = max(fwidth(v), 1e-4), o = clamp(log2(max(fw * 6.0 * uLw, mn) / 0.625), 0.0, 10.0), i = floor(o), s = 0.625 * exp2(i), d0 = abs(fract(v / s - 0.5) - 0.5) * s / fw, d1 = abs(fract(v / (s * 2.0) - 0.5) - 0.5) * s * 2.0 / fw; hw *= uLw; return max(1.0 - smoothstep(hw - 0.5, hw + 0.6, d1), (1.0 - smoothstep(hw - 0.5, hw + 0.6, d0)) * (1.0 - o + i)); }\nuniform sampler2D tA0, tB0, tS0, tA1, tB1, tS1, tD, tC; uniform vec3 uHW0, uHW1, uThemeW, uFillDir, uFillCol, uHorC, uMidC, uBounce; uniform float uSunE, uMorph, uDetail; varying vec2 vLuv; varying float vWv; varying vec3 vWPos;\n' + sh.fragmentShader)
        .replace('#include <fog_fragment>', ['#include <fog_fragment>', 'if (uBk.x > 2.5){ ' + BKTONE + ' float gd = max(bkG, 20.0); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(pow(bkL, 0.85)) * mix(vec3(1.0), 0.75 + 0.5 * uInk, 0.35), bkS.x); gl_FragColor.rgb = mix(gl_FragColor.rgb, bkFill, bkS.z); vec2 q = vWPos.xz / gd; float l = max(max(BKLN(q.x, 1.35), BKLN(q.y, 1.35)), BKLN(q.x + q.y, 1.1) * 0.55); gl_FragColor.rgb = mix(gl_FragColor.rgb, uInk, l * bkS.w * (0.12 + 0.88 * exp(-lDist / 2600.0))); gl_FragColor.rgb *= 1.0 - 0.34 * bkS.x; }',
          'else if (uBk.x > 0.5){ vec3 live = gl_FragColor.rgb; float L = dot(live, vec3(0.3, 0.59, 0.11)), far = 0.14 + 0.80 * exp(-lDist / 3000.0), tl = bkDraw(vWPos, lDist);',
          /* leaving: the light on the land is kept as engraved lines that get thicker and thinner, then the lines are thinned out to a net */
          '  if (uBk.x < 1.5){ float lit = max(dot(normalize(lN), uSunW), 0.0), tone = clamp((0.12 + 0.90 * lit + 0.55 * max(dot(normalize(lN), uFillDir), 0.0)) * mix(0.45, 1.0, lAO) + lSnow * 0.22, 0.0, 1.0), ik = mix(1.0 - tone, tone, uNeg), det = uAt.z, mn = 0.625 * exp2(det * 7.0); vec2 wb = (texture2D(tC, vWPos.xz * 0.011).rg - 0.5) * 7.0 * (1.0 - det);',
          '    float a = bkHat(vWPos.z + wb.x, mix(-0.35 + ik * 1.65, 0.55, det), mn), b = bkHat(vWPos.x + wb.y, mix(-1.35 + ik * 2.35, 0.55, det), mn); vec2 rg = smoothstep(vec2(1760.0, 0.0), vec2(1560.0, 200.0), vec2(abs(vWPos.x - uPkp.x), vWPos.z - uPkp.z + 900.0));',
          '    gl_FragColor.rgb = mix(gl_FragColor.rgb, uPap, smoothstep(0.30, 1.0, tl)); gl_FragColor.rgb = mix(gl_FragColor.rgb, uInk, max(a, b) * smoothstep(0.0, 0.5, tl) * far * uAt.w * mix(1.0, rg.x * rg.y, det)); }',
          /* coming back: contour lines, drawn from the valley to the summit by four pens, each on its own side of the mountain; then the shading */
          '  else { float ch = vWPos.y / 16.0, fc = max(fwidth(ch), 1e-5), n = floor(ch + 0.5), dp = abs(ch - n) / fc, big = step(mod(n + 0.1, 5.0), 0.5), hw = mix(0.35, 0.95, big) * uLw; vec2 pq = vWPos.xz - uPkp.xz; float an = atan(pq.x, pq.y) / 0.8727 + 2.0, sec = floor(an), sq = fract(an); if (mod(n + sec, 2.0) > 0.5) sq = 1.0 - sq;',
          '    float pr = (uAt2.x - clamp(n * 16.0 / uPkp.y, 0.0, 1.0) * 0.80 - bkRnd(vec2(n, sec)) * 0.03) / 0.17, gap = 1.0 / fc / uLw, ln = (1.0 - smoothstep(hw - 0.5, hw + 0.6, dp)) * mix(smoothstep(3.5, 9.0, gap), smoothstep(0.8, 2.0, gap), big), tip = exp(-abs(sq - pr) * length(pq) * 0.8727 / 16.0) * step(0.0, pr) * step(pr, 1.0) * exp(-dp * dp / (10.0 * uLw * uLw));',
          '    float ns = texture2D(tC, vWPos.xz * 0.0015).r * 0.6 + texture2D(tC, vWPos.xz * 0.0068).g * 0.4, wf = bkWash(vWPos, ns), wk = smoothstep(0.0, 0.16, wf), sm = mod(sec, 4.0); vec3 pen = sm < 0.5 ? vec3(0.42, 0.78, 1.0) : sm < 1.5 ? vec3(1.0, 0.74, 0.36) : sm < 2.5 ? vec3(0.80, 0.60, 1.0) : vec3(1.0, 0.56, 0.48);',
          '    vec3 c = mix(uPap, vec3(pow(L, mix(0.92, 0.74, uNeg))) * mix(vec3(1.0), 0.8 + 0.4 * uInk, 0.3), wk); c = mix(c, uInk, exp(-wf * wf / 0.0009) * 0.16 * step(0.02, uAt2.y)); c = mix(c, uInk, ln * step(sq, pr) * far * (1.0 - 0.45 * wk)); c = mix(c, pen, clamp(tip * 1.2, 0.0, 1.0));',
          '    float rD = distance(vWPos.xz, uRoot.xy); c = mix(c, vec3(1.0, 0.13, 0.07), clamp(uRoot.z * exp(-rD / 34.0) * 1.3, 0.0, 1.0)); vec2 wv = bkWave(vWPos.xz); c = mix(c, live, wv.y); c = mix(c, vec3(0.16, 0.86, 0.52), clamp(wv.x * (0.20 + 0.9 * ln), 0.0, 1.0)); gl_FragColor.rgb = c; }',
          '  gl_FragColor.a = bkDep(lDist); }' ].join('\n  '))
        .replace('#include <color_fragment>', [
          'vec4 bkS = vec4(0.0); float bkG = 0.0; if (uBk.x > 2.5){ float bkT = clamp((uSplit.x - gl_FragCoord.x) / uSplit.y, -1.0, 1.0) * 1.8; bkS = bkStage(bkT); bkG = bkGrid(bkT); }',
          'vec3 lA = texture2D(tA0, vLuv).rgb, lB = texture2D(tB0, vLuv).rgb; float lH = dot(texture2D(tS0, vLuv).rgb, uHW0) * 60.0 - 5.0;',
          'if (uMorph > 0.5){ lA = mix(lA, texture2D(tA1, vLuv).rgb, vWv); lB = mix(lB, texture2D(tB1, vLuv).rgb, vWv); lH = mix(lH, dot(texture2D(tS1, vLuv).rgb, uHW1) * 60.0 - 5.0, vWv); }',
          'vec3 lN = vec3(lB.r * 2.0 - 1.0, 0.0, lB.g * 2.0 - 1.0); lN.y = sqrt(max(0.03, 1.0 - dot(lN.xz, lN.xz))); float lAO = lB.b, lSteep = 1.0 - smoothstep(0.6, 0.88, lN.y), lDist = length(vViewPosition);',
          'float lLum = dot(lA, vec3(0.3, 0.59, 0.11)), lSnow = uThemeW.y * smoothstep(0.7, 0.86, lLum);',
          'if (uDetail > 0.5){ /* grain: three projections so cliffs do not smear, plus a fine one underfoot */',
          '  vec3 lw = abs(lN); lw = lw * lw * lw; lw /= lw.x + lw.y + lw.z; vec2 gp = vWPos.xz; vec4 g1 = texture2D(tC, gp * 0.0121); vec3 wob = vWPos + (g1.rgb - 0.5) * 7.0;',
          '  vec3 dy = texture2D(tD, wob.xz * 0.0125).rgb, dx = texture2D(tD, wob.zy * vec2(0.0125, 0.0145)).rgb, dz = texture2D(tD, wob.xy * vec2(0.0125, 0.0145)).rgb;',
          '  float lSat = max(lA.r, max(lA.g, lA.b)) - min(lA.r, min(lA.g, lA.b)), lRock = clamp(max(lSteep, smoothstep(0.9, 0.78, lN.y)) , 0.0, 1.0) * (1.0 - lSnow), lSoft = 1.0 - lRock;',
          '  vec3 df = lw.y > 0.5 ? texture2D(tD, vWPos.xz * 0.071).rgb : lw.x > lw.z ? texture2D(tD, vWPos.zy * 0.063).rgb : texture2D(tD, vWPos.xy * 0.063).rgb;',
          '  float far = 1.0 - smoothstep(500.0, 2600.0, lDist), nr = 1.0 - smoothstep(60.0, 420.0, lDist), amt = mix(0.05, 1.0, lRock);',
          '  vec3 gn = vec3(dy.r - 0.5, 0.0, dy.g - 0.5) * lw.y + vec3(0.0, dx.g - 0.5, dx.r - 0.5) * lw.x + vec3(dz.r - 0.5, dz.g - 0.5, 0.0) * lw.z; gn = gn * far * mix(0.42, 0.85, lSteep) + (lw.y > 0.5 ? vec3(df.r - 0.5, 0.0, df.g - 0.5) : lw.x > lw.z ? vec3(0.0, df.g - 0.5, df.r - 0.5) : vec3(df.r - 0.5, df.g - 0.5, 0.0)) * nr * 0.8;',
          '  lN = normalize(lN + gn * amt * 1.9); float hgt = dy.b * lw.y + dx.b * lw.x + dz.b * lw.z; lA *= 1.0 + ((hgt - 0.5) * 0.6 * far + (df.b - 0.5) * 0.9 * nr) * amt; lAO *= 1.0 - smoothstep(0.42, 0.22, hgt) * 0.45 * amt * far;',
          /* soft ground: wind ripples on sand, drift on snow, tufted growth on meadow */
          '  vec4 g2 = texture2D(tC, mat2(0.8, 0.6, -0.6, 0.8) * gp * 0.051), g3 = texture2D(tC, mat2(0.31, 0.95, -0.95, 0.31) * gp * 0.173); float flat1 = lSoft * smoothstep(0.62, 0.86, lN.y);',
          '  if (uThemeW.z > 0.01){ float w1 = 1.0 - smoothstep(60.0, 210.0, lDist), ph = dot(gp, vec2(0.35, 0.937)) * 2.7 + (g1.r - 0.5) * 9.0 + (g2.g - 0.5) * 1.6, rk = flat1 * uThemeW.z * (1.0 - smoothstep(120.0, 220.0, vWPos.y)) * smoothstep(0.34, 0.6, g1.b); lN = normalize(lN + vec3(0.35, 0.0, 0.937) * cos(ph) * 0.17 * w1 * rk); lA *= 1.0 + sin(ph + 0.9) * 0.03 * w1 * rk + (g3.g - 0.5) * 0.35 * nr * flat1 * uThemeW.z + (g1.g - 0.5) * 0.22 * flat1 * uThemeW.z; }',
          /* sandstone is laid down in beds: they follow the height of the cliff, not the map, so walls stay crisp however steep they are */
          '  float bk = uThemeW.z * lRock * smoothstep(20.0, 60.0, vWPos.y); if (bk > 0.01){ float yb = vWPos.y + (texture2D(tC, gp * 0.0011).r - 0.5) * 30.0 + (g1.r - 0.5) * 5.0 + vWPos.x * 0.012 + (hgt - 0.5) * 2.0; float b1 = texture2D(tC, vec2(0.21, yb * 0.0042)).g, b2 = texture2D(tC, vec2(0.63, yb * 0.021)).g, b3 = texture2D(tC, vec2(0.21, yb * 0.0042 + 0.0035)).g;',
          '    lA *= 1.0 + bk * ((b1 - 0.5) * 0.85 + (b2 - 0.5) * 0.5 * far); lA = mix(lA, lA * vec3(1.07, 0.99, 0.92), bk * smoothstep(0.5, 0.72, b1)); lN = normalize(lN + vec3(0.0, 1.0, 0.0) * ((b1 - b3) * 6.0) * bk); }',
          '  float grs = flat1 * (1.0 - uThemeW.z) * (1.0 - lSnow); lA *= 1.0 + ((g2.g - 0.5) * 1.0 * far + (g3.g - 0.5) * 0.8 * nr + (g1.r - 0.5) * 0.5) * grs; lA = mix(lA, vec3(dot(lA, vec3(0.3, 0.59, 0.11))) * vec3(1.0, 1.0, 0.94), 0.26 * grs * uThemeW.y); lN = normalize(lN + vec3(g3.g - 0.5, 0.0, g3.r - 0.5) * 0.9 * nr * grs + vec3(g2.g - 0.5, 0.0, g2.b - 0.5) * 0.45 * far * grs);',
          '  lN = normalize(lN + vec3(g2.g - 0.5, 0.0, g2.r - 0.5) * 0.20 * lSnow * far + vec3(g1.g - 0.5, 0.0, g1.b - 0.5) * 0.16 * lSnow); }',
          'if (bkS.y > 0.001){ vec3 fn; bkFacet(vWPos.xz, max(bkG, 20.0), fn); lN = normalize(mix(lN, fn, bkS.y)); lA = mix(lA, texture2D(tA0, vLuv, 6.0).rgb, bkS.y); lAO = mix(lAO, 0.85, bkS.y); lSnow *= 1.0 - bkS.y; }',
          'float landSun = smoothstep(lH - 1.2, lH + 3.4, uSunE);',
          'diffuseColor.rgb = pow(clamp(lA, 0.0, 1.0), vec3(2.2)); vec2 pq = (vWPos.xz - vec2(92.0, 170.0)) * vec2(1.0, 1.3); float pa = atan(pq.y, pq.x), pd = length(pq) + 10.0 * sin(pa * 2.0 + 0.8) + 6.0 * sin(pa * 3.0 + 2.1); float lWater = uThemeW.z * max(1.0 - smoothstep(60.0, 65.0, distance(vWPos.xz, vec2(0.0, -3760.0))), 1.0 - smoothstep(68.0, 72.0, pd));'].join('\n  '))
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(1.0, 0.5, lSnow);')
        .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize((viewMatrix * vec4(lN, 0.0)).xyz); vec3 geometryNormal = normal;')
        .replace('#include <lights_fragment_begin>', LIGHTS)
        .replace('#include <aomap_fragment>', '{ float ao2 = lAO * lAO; reflectedLight.indirectDiffuse *= mix(0.12, 1.1, ao2) ; reflectedLight.indirectDiffuse += diffuseColor.rgb * uFillCol * max(dot(lN, uFillDir), 0.0) * ao2; reflectedLight.indirectDiffuse += diffuseColor.rgb * uBounce * (1.0 - lN.y * 0.6) * lAO; }')
        .replace('#include <tonemapping_fragment>', [FILM, 'if (lWater > 0.0){ vec3 wV = normalize(vWPos - cameraPosition); vec3 rp = texture2D(tC, vWPos.xz * 0.009 + uSwayT * vec2(0.006, 0.004)).rgb + texture2D(tC, vWPos.zx * 0.021 - uSwayT * vec2(0.009, 0.005)).rgb - 1.0; vec3 wN = normalize(vec3(rp.r * 0.05, 1.0, rp.b * 0.05)); vec3 wR = reflect(wV, wN);',
          '  vec3 wS = mix(uHorC, uMidC, smoothstep(0.02, 0.5, wR.y)); if (vWPos.z > -2000.0){ float rk = texture2D(tC, vec2(atan(wR.x, -wR.z) * 0.21, 0.37)).g * 0.17 + 0.02; wS = mix(vec3(0.62, 0.30, 0.20), wS * 1.06, smoothstep(rk - 0.03, rk + 0.05, wR.y)); } float wF = 0.42 + 0.58 * pow(1.0 - max(dot(-wV, wN), 0.0), 3.0); gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(vec3(0.05, 0.17, 0.2) * (0.4 + uHorC), wS, wF) + uAirCol * pow(max(dot(wR, uAirSun), 0.0), 160.0) * 1.4, lWater); }',
          'if (lSnow > 0.0 && uDetail > 0.5){ float gk = texture2D(tD, vWPos.xz * 0.31 + cameraPosition.xz * 0.002).b; gl_FragColor.rgb += lSnow * landSun * (1.0 - smoothstep(40.0, 300.0, lDist)) * smoothstep(0.86, 0.97, gk) * 0.5; }', '#include <tonemapping_fragment>'].join('\n'));
      if (/dbg/.test(location.search)) window.__fs = sh.fragmentShader;
    };
    /* the red button. The world loses one thing after another: colour and light (in the final picture), movement (the clock), surfaces, detail,
       and then only a net of threads is left, which is pulled out. It comes back another way: contour lines are drawn from the valley to the
       summit, the drawing is shaded, and a green light runs out from where the fault was with the colour right behind it.
       uBk: 1 leaving / 2 coming back / 3 the before-and-after line. uAt: -, surfaces gone, detail gone, how much of the net is shown.
       uAt2: how far the contour lines are, how far the shading is, the green light's clock. uKil: grass, stones, trees, the rest: gone (1) or back (2) */
    var BKC = { value: 1 }, BK = { on: false, flow: 1, lite: 0, glow: 1, low: 1, pap: 0, sk: 0, flakes: 1, stars: 1, cloud: 1, fig: 1, figS: 1 }, BKU = { uBk: { value: new THREE.Vector4() }, uAt: { value: new THREE.Vector4() }, uAt2: { value: new THREE.Vector4() }, uKil: { value: new THREE.Vector4() }, uRoot: { value: new THREE.Vector3(0, -1200, 0) }, uPkp: { value: new THREE.Vector3() }, uSunW: { value: new THREE.Vector3(0, 1, 0) }, uNeg: { value: 0 }, uLw: { value: 1 }, uSplit: { value: new THREE.Vector4(0, 100, 1000, 1000) }, uInk: { value: new THREE.Color(1, 1, 1) }, uPap: { value: new THREE.Color(0, 0, 0) }, tH: { value: null } };
    var BKG = ['uniform vec4 uBk, uSplit, uAt, uAt2, uKil; uniform float uNeg, uLw; uniform vec3 uInk, uPap, uPkp, uSunW, uRoot; uniform sampler2D tH;', LAND_UV.trim(),
      'float bkRnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }',
      'float bkH(vec2 p){ vec2 q = landUV(p); return texture2D(tH, vec2((q.x * ' + NX + '.0 + 0.5) / ' + W1 + '.0, (q.y * ' + NZ + '.0 + 0.5) / ' + (NZ + 1) + '.0)).r; }',
      /* before and after: the land as flat triangles on a grid of size g: height, and which way the triangle faces */
      'float bkFacet(vec2 p, float g, out vec3 n){ vec2 i = floor(p / g) * g, f = (p - i) / g; float b = bkH(i + vec2(g, 0.0)), c = bkH(i + vec2(0.0, g)); if (f.x + f.y < 1.0){ float a = bkH(i); n = normalize(vec3(a - b, g, a - c)); return a + (b - a) * f.x + (c - a) * f.y; } float d = bkH(i + vec2(g)); n = normalize(vec3(c - d, g, b - d)); return d + (c - d) * (1.0 - f.x) + (b - d) * (1.0 - f.y); }',
      'vec4 bkStage(float t){ return vec4(smoothstep(0.0, 0.7, t), smoothstep(0.3, 0.7, t), 0.42 * smoothstep(0.5, 1.6, t), smoothstep(0.55, 1.2, t)); }',
      'float bkGrid(float t){ return t < 0.3 ? 0.0 : t < 0.75 ? 20.0 : 40.0; }',
      /* how far this place is on its way from a surface to a drawing, and how far the shading has come back */
      'float bkDraw(vec3 p, float d){ return clamp(uAt.y * 1.9 - 0.9 * (clamp(d / 2600.0, 0.0, 1.0) * 0.72 + 0.14 + 0.14 * sin(p.x * 0.021 + 2.0 * sin(p.z * 0.017))), 0.0, 1.0); }',
      'float bkWash(vec3 p, float n){ return uAt2.y * 1.12 - (clamp(p.y / uPkp.y, 0.0, 1.0) * 0.62 + n * 0.38); }',
      'float bkDep(float d){ return clamp((log2(max(d, 8.0)) - 3.0) / 10.0, 0.0, 0.98); }',
      /* the green light: how bright it is here, and how much colour has come up behind it */
      'vec2 bkWave(vec2 p){ if (uAt2.z < -8.0) return vec2(0.0); float t = uAt2.z - distance(p, uRoot.xy) / 760.0; return vec2(exp(-abs(t) * (t > 0.0 ? 2.2 : 9.0)), smoothstep(0.08, 0.95, t)); }',
      '#define BKLN(v, w) ((1.0 - smoothstep(0.0, w, abs(fract((v) - 0.5) - 0.5) / max(fwidth(v), 1e-5))) * (1.0 - smoothstep(0.22, 0.6, fwidth(v))))'].join('\n');
    /* everything standing on the land: folds down to a line and then into the ground, and later is drawn from the ground up */
    var BKV = ['#ifdef USE_INSTANCING', '  vec3 bkO = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz;', '#else', '  vec3 bkO = modelMatrix[3].xyz;', '#endif',
      '  vBkS = vec4(0.0); vBkG = vec2(0.0, 1e6); if (uBk.x > 0.5){ float s = 1.0; vec3 bn, w = mvPosition.xyz * mat3(viewMatrix) + cameraPosition;',
      '    if (uBk.x > 2.5){ vec4 bkC = projectionMatrix * viewMatrix * vec4(bkO, 1.0); float t = clamp((uSplit.x - (bkC.x / max(bkC.w, 1.0) * 0.5 + 0.5) * uSplit.z) / uSplit.y, -1.0, 1.0) * 1.8, g = bkGrid(t); vBkS = bkStage(t); if (g > 0.0) w.y += bkFacet(bkO.xz, g, bn) - bkH(bkO.xz); }',
      '    else { float k = dot(uKil, BKKIND), q;', '#ifdef USE_INSTANCING', '      q = clamp(k * 1.7 - bkRnd(floor(bkO.xz * 0.5)) * 0.7, 0.0, 1.0); float gy = bkO.y;', '#else', '      q = k; float gy = bkH(w.xz);', '#endif',
      '      if (uBk.x < 1.5){ s = 1.0 - q; float a = 1.0 - smoothstep(0.0, 0.55, q), b = 1.0 - smoothstep(0.45, 1.0, q);', '#ifdef USE_INSTANCING', '        w.xz = bkO.xz + (w.xz - bkO.xz) * max(a, 0.012);', '#endif', '        w.y = gy + (w.y - gy) * b; }',
      '      else { s = q; vBkG = vec2(w.y - gy, q * q * BKTALL); } }',
      '    mvPosition = viewMatrix * vec4(w, 1.0); gl_Position = s <= 0.0 ? vec4(0.0, 0.0, 2.0, 1.0) : projectionMatrix * mvPosition; }'].join('\n');
    var BKTONE = 'float bkL = dot(gl_FragColor.rgb, vec3(0.3, 0.59, 0.11)); vec3 bkFill = mix(uPap, uInk, 0.05 + 0.16 * smoothstep(0.0, 0.8, bkL));', KINDS = { grass: ['1.0, 0.0, 0.0, 0.0', '7.0'], stone: ['0.0, 1.0, 0.0, 0.0', '34.0'], leaf: ['0.0, 0.0, 1.0, 0.0', '84.0'], needle: ['0.0, 0.0, 1.0, 0.0', '84.0'], bill: ['0.0, 0.0, 1.0, 0.0', '84.0'], deco: ['0.0, 0.0, 0.0, 1.0', '84.0'], deco2: ['0.0, 0.0, 0.0, 1.0', '84.0'] };
    /* v7 air: haze takes the sun's colour where you look toward it, and mist pools on low ground. Every solid surface shares
       these uniforms. It rides on the existing fog, so it costs a few instructions and no extra pass. */
    var AIR = { uAirSun: { value: new THREE.Vector3(0, 0.2, -1) }, uAirCol: { value: new THREE.Color() }, uAirK: { value: 0 }, uMist: { value: 0 }, uMistY: { value: 20 }, uMistH: { value: 34 }, uSway: { value: 0 }, uSwayT: { value: 0 } };
    /* v9: every lit surface: colours are turned into light, lit, then exposed like film. uExp is the shutter. */
    AIR.uExp = { value: 1 }; AIR.uHazeC = { value: new THREE.Vector3(0.78, 1, 1.3) };
    function air(mat, key, sway, LU){ var prev = mat.onBeforeCompile;   /* v8 LU: the land under each plant shades it, and a theme change grows or folds it, all on the graphics card */
      mat.onBeforeCompile = function(sh, r0){ if (prev) prev.call(mat, sh, r0); for (var kA in AIR) sh.uniforms[kA] = AIR[kA]; if (LU) for (var kL in LU) sh.uniforms[kL] = LU[kL];
        sh.vertexShader = 'varying vec3 vAirW; uniform float uSway, uSwayT;\n' + sh.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n  vAirW = mvPosition.xyz * mat3(viewMatrix) + cameraPosition;');
        if (key !== 'ground'){ for (var kK in BKU) sh.uniforms[kK] = BKU[kK]; var pv = sh.vertexShader.indexOf('#include <project_vertex>') >= 0 ? '#include <project_vertex>' : 'gl_Position = projectionMatrix * mvPosition;'; var kd = KINDS[key] || KINDS.deco; sh.vertexShader = '#define BKKIND vec4(' + kd[0] + ')\n#define BKTALL ' + kd[1] + '\n' + BKG + '\nvarying vec4 vBkS; varying vec2 vBkG;\n' + sh.vertexShader.replace(pv, pv + '\n' + BKV);
          sh.fragmentShader = BKG + '\nvarying vec4 vBkS; varying vec2 vBkG;\n' + sh.fragmentShader.replace('#include <fog_fragment>', '#include <fog_fragment>\n  if (uBk.x > 0.5){ vec3 bkLive = gl_FragColor.rgb; ' + BKTONE + ' float ol = ' + (key === 'bill' ? '1.0 - smoothstep(1.3, 2.7, bkA)' : key === 'leaf' ? '(1.0 - smoothstep(0.42, 0.42 + 2.4 * fwidth(texture2D(map, vUv).a), texture2D(map, vUv).a)) * 0.22' : key === 'stone' || key === 'deco' || key === 'deco2' ? 'smoothstep(0.10, 0.5, length(fwidth(normal)))' : '0.22') + ', dd = length(vAirW - cameraPosition);\n' +
            '    if (uBk.x > 2.5){ gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(mix(bkL, floor(bkL * 5.0 + 0.5) / 5.0, vBkS.y)), vBkS.x); gl_FragColor.rgb = mix(gl_FragColor.rgb, bkFill, vBkS.z); gl_FragColor.rgb = mix(gl_FragColor.rgb, uInk, ol * vBkS.w * (0.25 + 0.6 * exp(-dd / 700.0))); gl_FragColor.rgb *= 1.0 - 0.34 * vBkS.x; }\n' +
            '    else { float ta = 0.10 + 0.55 * exp(-dd / 900.0); vec3 pf = mix(uPap, uInk, mix(0.03, 0.10, smoothstep(0.0, 0.7, bkL)));\n' +
            '      if (uBk.x < 1.5){ float tl = bkDraw(vAirW, dd); gl_FragColor.rgb = mix(gl_FragColor.rgb, pf, smoothstep(0.30, 1.0, tl)); gl_FragColor.rgb = mix(gl_FragColor.rgb, uInk, ol * ta * smoothstep(0.0, 0.5, tl)); }\n' +
            '      else { if (vBkG.x > vBkG.y) discard; float wk = smoothstep(0.0, 0.16, bkWash(vAirW, 0.5)); vec3 c = mix(pf, vec3(bkL), wk); c = mix(c, uInk, ol * ta * (1.0 - 0.6 * wk)); c = mix(c, uInk, exp(-abs(vBkG.x - vBkG.y) * 0.9) * 0.8 * step(vBkG.y, BKTALL * 0.98)); vec2 wv = bkWave(vAirW.xz); c = mix(c, bkLive, wv.y); gl_FragColor.rgb = mix(c, vec3(0.16, 0.86, 0.52), clamp(wv.x * (0.24 + ol), 0.0, 0.85)); }\n' +
            '      gl_FragColor.a = bkDep(dd); } }').replace('BKTALL * 0.98', kd[1] + ' * 0.98'); }
        if (LU){ sh.vertexShader = 'uniform sampler2D tLS, tLB; uniform vec3 uHW; uniform float uSunE; uniform vec4 uGw; varying vec2 vLand;\n' + (sh.vertexShader.indexOf('vec2 landUV') >= 0 ? '' : LAND_UV) + sh.vertexShader.replace('#include <begin_vertex>', ['#include <begin_vertex>', 'vLand = vec2(1.0);', '#ifdef USE_INSTANCING', '  { vec2 ip = instanceMatrix[3].xz, lu = landUV(ip); float lh = dot(texture2D(tLS, lu).rgb, uHW) * 60.0 - 5.0; vLand = vec2(smoothstep(lh - 2.0, lh + 4.0, uSunE + 1.5), texture2D(tLB, lu).b);', '  if (uGw.w != 0.0){ float gw = smoothstep(0.0, 1.0, (uGw.z - distance(ip, uGw.xy)) / 1100.0); gw = uGw.w > 0.0 ? gw * (1.0 + sin(gw * 3.14159) * 0.22) : 1.0 - gw; transformed *= gw; } }', '#endif'].join('\n'));
          sh.fragmentShader = 'varying vec2 vLand;\n' + sh.fragmentShader.replace('#include <lights_fragment_begin>', 'float landSun = vLand.x;\n' + LIGHTS).replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= mix(0.42, 1.1, vLand.y); reflectedLight.directSpecular *= ' + (key === 'leaf' || key === 'bill' || key === 'needle' ? 'mix(diffuseColor.rgb * 2.6, vec3(dot(diffuseColor.rgb, vec3(1.0))) * vec3(0.86, 1.02, 1.0), 0.62)' : '0.3') + ';' + (key === 'leaf' || key === 'bill' ? ' { vec3 lv = normalize(vAirW - cameraPosition); reflectedLight.directDiffuse += diffuseColor.rgb * uAirCol * vec3(0.95, 1.15, 0.8) * pow(max(dot(lv, uAirSun), 0.0), 5.0) * 0.55 * vLand.x; }' : '')); }
        if (sway) sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  { float swP = instanceMatrix[3].x * 0.05 + instanceMatrix[3].z * 0.07; float swA = max(0.0, position.y - ' + sway[1] + ') * ' + sway[0] + ' * (0.35 + uSway * 2.2); transformed.x += (sin(uSwayT * 1.5 + swP) + 0.45 * sin(uSwayT * 3.7 + swP * 2.0 + position.y)) * swA; transformed.z += cos(uSwayT * 1.2 + swP) * swA * 0.6; }');
        if (sway) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 geometryNormal = normal;');
        sh.fragmentShader = 'varying vec3 vAirW; uniform vec3 uAirSun, uAirCol, uHazeC; uniform float uAirK, uMist, uMistY, uMistH, uSwayT, uExp;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n  ' + LINEAR).replace('#include <tonemapping_fragment>', key === 'ground' ? '#include <tonemapping_fragment>' : FILM + '\n#include <tonemapping_fragment>').replace('#include <fog_fragment>', [
          '#ifdef USE_FOG', '  vec3 aV = vAirW - cameraPosition; float aD = length(aV); vec3 aF = 1.0 - exp(-pow(max(fogDepth - fogNear * 0.25, 0.0) / (fogFar * 0.56), 1.12) * uHazeC); aF = max(aF, vec3(smoothstep(fogFar * 0.72, fogFar, fogDepth)));',
          '  float aM = exp(-max(vAirW.y - uMistY, 0.0) / uMistH) * uMist * smoothstep(90.0, 760.0, aD); aF = aF + aM * (1.0 - aF);',
          '  float aS = pow(max(dot(aV / max(aD, 0.001), uAirSun), 0.0), 7.0) * uAirK;',
          '  gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(fogColor, uAirCol, aS), clamp(aF, 0.0, 1.0));', '#endif'].join('\n')); };
      mat.customProgramCacheKey = function(){ return 'air18-' + key + (LU ? 'L' : ''); }; return mat; }
    air(groundMat, 'ground');
    var ground = new THREE.Mesh(geo, groundMat); ground.castShadow = false; ground.receiveShadow = true; ground.frustumCulled = false; scene.add(ground);
    var LIVE = null;
    function split(o){ if (!o || o.k < 0.004){ if (BK.split){ BK.split = false; if (!BK.on) BKU.uBk.value.set(0, 0, 0, 1); skyU.uSpK.value = 0; } return; } if (BK.on || morph) return; if (!BK.split){ BKU.tH.value = landTex(); BK.split = true; } BKU.uBk.value.set(3, 0, 0, 1); BKU.uSplit.value.set(o.x * rt.viewport.z, Math.max(20, rt.viewport.z * 0.045), rt.viewport.z, rt.viewport.w); skyU.uSpK.value = o.k; BKU.uInk.value.setRGB(o.ink[0], o.ink[1], o.ink[2]); BKU.uPap.value.setRGB(o.pap[0], o.pap[1], o.pap[2]); }
    var campL = new THREE.PointLight(0xFF8A3A, 0, 260, 2); scene.add(campL);   /* v8: one camp-fire light, moved to whichever camp is showing. Lights that come and go force every shader to rebuild. */
    function groundAt(x, z){ if (!morph) return gridH(T[cur].h, x, z); var dx = x - GU.uWave.value.x, dz = z - GU.uWave.value.y, f = sstep(0, 1, (GU.uWave.value.z - Math.sqrt(dx * dx + dz * dz)) / 1100); return lerp(gridH(T[morph.from].h, x, z), gridH(T[morph.to].h, x, z), f) + Math.sin(f * Math.PI) * 14; }

    /* ---------- shared textures ---------- */
    var glowTex = canvasTex(128, 128, function(g, w){ var r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.2, 'rgba(255,255,255,.8)'); r.addColorStop(0.5, 'rgba(255,255,255,.2)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
    var sunTex = canvasTex(256, 256, function(g, w){ var r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.15, 'rgba(255,252,240,1)'); r.addColorStop(0.19, 'rgba(255,240,210,.7)'); r.addColorStop(0.32, 'rgba(255,220,170,.24)'); r.addColorStop(0.6, 'rgba(255,200,150,.07)'); r.addColorStop(1, 'rgba(255,200,150,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
    var moonTex = canvasTex(256, 256, function(g, w){ var c0 = w / 2, R = w * 0.2, r = g.createRadialGradient(c0, c0, R * 0.9, c0, c0, w / 2);
      r.addColorStop(0, 'rgba(190,210,255,.35)'); r.addColorStop(0.3, 'rgba(160,190,255,.1)'); r.addColorStop(1, 'rgba(160,190,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w);
      var d = g.createRadialGradient(c0 - R * 0.3, c0 - R * 0.3, R * 0.1, c0, c0, R); d.addColorStop(0, '#FFFDF4'); d.addColorStop(0.8, '#E9E6DA'); d.addColorStop(1, '#CFCBBE');
      g.fillStyle = d; g.beginPath(); g.arc(c0, c0, R, 0, Math.PI * 2); g.fill();
      var rr = rng(7); g.fillStyle = 'rgba(120,120,110,.16)'; for (var m = 0; m < 16; m++){ var a = rr() * 6.28, dd = rr() * R * 0.8, cr = R * (0.05 + rr() * 0.16); g.beginPath(); g.arc(c0 + Math.cos(a) * dd, c0 + Math.sin(a) * dd, cr, 0, 6.28); g.fill(); }
      g.fillStyle = 'rgba(110,112,108,.2)'; g.beginPath(); g.ellipse(c0 - R * 0.25, c0 - R * 0.1, R * 0.34, R * 0.24, 0.5, 0, 6.28); g.fill(); g.beginPath(); g.ellipse(c0 + R * 0.25, c0 + R * 0.28, R * 0.22, R * 0.16, -0.3, 0, 6.28); g.fill(); });

    /* ---------- sky dome, with a milky way for the Nilgiri nights ---------- */
    var skyU = { uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 0.2, -1) }, uSunCol: { value: new THREE.Color() }, uGlow: { value: 1 }, uMilky: { value: 0 }, uTime: { value: 0 }, tC: { value: tC }, uCir: { value: new THREE.Color() }, uSk: { value: 0 }, uSp: { value: 0 }, uInk: BKU.uInk, uPap: BKU.uPap, uSplit: BKU.uSplit, uSpK: { value: 0 }, uSkF: { value: 9 }, uSpR: { value: 1 } };
    var sky = new THREE.Mesh(new THREE.SphereGeometry(9000, 48, 24), new THREE.ShaderMaterial({ uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: [
        'uniform vec3 uTop, uMid, uHor, uSunDir, uSunCol; uniform float uGlow, uMilky, uTime; varying vec3 vDir;',
        'uniform sampler2D tC; uniform vec3 uCir, uInk, uPap; uniform float uSk, uSp, uSpK, uSkF, uSpR; uniform vec4 uSplit;',
        'void main(){ vec3 d = normalize(vDir); float h = d.y;',
        '  vec3 c = mix(uMid, uTop, smoothstep(0.02, 0.62, h)); c = mix(uHor, c, smoothstep(-0.03, 0.26, h)); if (h < -0.03) c = mix(uHor, uHor * 0.7, smoothstep(-0.03, -0.4, h));',
        '  float sd = max(dot(d, normalize(uSunDir)), 0.0); c += uSunCol * (pow(sd, 6.0) * 0.28 + pow(sd, 48.0) * 0.5 + pow(sd, 400.0) * 0.6) * uGlow;',
        '  if (h > 0.0){ vec2 cp = d.xz / (h + 0.16); float ci = texture2D(tC, cp * vec2(0.055, 0.12) + uTime * 0.0004).r * 0.62 + texture2D(tC, cp * vec2(0.16, 0.42) - uTime * 0.0003).g * 0.38; c = mix(c, uCir, smoothstep(0.52, 0.9, ci) * smoothstep(0.04, 0.35, h) * 0.26 * (1.0 - 0.75 * uMilky)); }',   /* v8: high cirrus */
        '  if (uMilky > 0.001){ vec3 ax = normalize(vec3(0.42, 0.62, 0.66)), e1 = normalize(cross(ax, vec3(0.0, 1.0, 0.0))), e2 = cross(ax, e1); float b = dot(d, ax); vec2 q = vec2(atan(dot(d, e1), dot(d, e2)) * 0.159155, b * 0.25); float band = exp(-b * b * 22.0), n = texture2D(tC, q * 3.0, -1.0).r * 0.5 + texture2D(tC, q * 9.0, -1.0).g * 0.5, dust = smoothstep(0.5, 0.78, texture2D(tC, q * 5.0 + 0.3, -1.0).b);',
        '    float up = smoothstep(0.0, 0.25, h) * uMilky; c += vec3(0.62, 0.66, 0.9) * band * pow(n, 2.0) * 0.72 * up; c += vec3(0.5, 0.36, 0.4) * exp(-b * b * 90.0) * n * 0.16 * up; c -= vec3(0.10, 0.10, 0.09) * exp(-b * b * 60.0) * dust * up; }',
        '  c = max(c, 0.0); if (uSpK > 0.001){ float k = clamp((uSplit.x - gl_FragCoord.x) / uSplit.y, 0.0, 1.0) * uSpK, l = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(c, vec3(mix(l, floor(l * 9.0 + 0.5) / 9.0, 0.8)) * vec3(0.52, 0.55, 0.60), k); } if (uSk > 0.001 || uSp > 0.001){ float l = dot(c, vec3(0.3, 0.59, 0.11)), fr = d.y - uSkF; c = mix(c, vec3(l), uSk * smoothstep(-0.02, 0.05, fr)); c = mix(c, uPap, uSp); c += vec3(0.16, 0.86, 0.52) * exp(-abs(fr) * (fr > 0.0 ? 26.0 : 9.0)) * 0.34 * uSk * step(-0.06, d.y); float an = acos(clamp(dot(d, normalize(uSunDir)), -1.0, 1.0)), fw = max(fwidth(an), 1e-5), rg = 1.0 - smoothstep(0.0, 1.5, abs(an - 0.052) / fw), ry = (1.0 - smoothstep(0.0, 1.3, abs(an - 0.075) / fw)) * 0.35; c = mix(c, uInk, (rg + ry) * uSp * uSpR); }',
        '  gl_FragColor = vec4(c, 1.0); }'].join('\n') }));
    sky.renderOrder = 3; sky.frustumCulled = false;   /* after everything solid: what the land hides is never worked out */ scene.add(sky);

    /* stars that twinkle */
    var SN = small ? 1400 : 3000, sp = new Float32Array(SN * 3), ssz = new Float32Array(SN), sph = new Float32Array(SN), rs = rng(3);
    for (i = 0; i < SN; i++){ var th = rs() * Math.PI * 2, yy = Math.pow(rs(), 0.8) * 0.98 + 0.02, rr0 = Math.sqrt(1 - yy * yy) * 8400; sp[i * 3] = Math.cos(th) * rr0; sp[i * 3 + 1] = yy * 8400; sp[i * 3 + 2] = Math.sin(th) * rr0; ssz[i] = 1 + Math.pow(rs(), 5) * 4.2; sph[i] = rs() * 30; }
    var sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('aSize', new THREE.BufferAttribute(ssz, 1)); sg.setAttribute('aPhase', new THREE.BufferAttribute(sph, 1));
    var starU = { uLeft: { value: 1 }, uTime: { value: 0 }, uOpacity: { value: 0 }, uPR: { value: renderer.getPixelRatio() } };
    var stars = new THREE.Points(sg, new THREE.ShaderMaterial({ uniforms: starU, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute float aSize; attribute float aPhase; uniform float uTime, uOpacity, uPR, uLeft; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; float lf = smoothstep(0.0, 0.03, uLeft * 1.03 - fract(aPhase * 7.31)); gl_PointSize = aSize * uPR * 1.4 * (1.0 + 1.6 * lf * (1.0 - lf) * 4.0); vA = uOpacity * (0.6 + 0.4 * sin(uTime * (1.2 + fract(aPhase) * 2.0) + aPhase)) * lf; }',
      fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(0.9, 0.93, 1.0, smoothstep(0.5, 0.05, d) * vA); }' }));
    stars.frustumCulled = false; stars.renderOrder = -9; scene.add(stars);

    /* the sun and the moon: one orb per theme so one can set while the next rises */
    function orb(tex, additive){ var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending })); s.renderOrder = -8; s.frustumCulled = false; scene.add(s); return s; }
    var ORB = { morning: orb(sunTex, true), dusk: orb(sunTex, true), night: orb(moonTex, false) };
    /* W3-05: click the sun or the moon and it winks back, with a glint */
    var glintTex = canvasTex(128, 128, function(g, w){ var c = w / 2; g.globalCompositeOperation = 'lighter';
      [[0, 1], [Math.PI / 2, 1], [Math.PI / 4, 0.45], [-Math.PI / 4, 0.45]].forEach(function(a){ g.save(); g.translate(c, c); g.rotate(a[0]); var gr = g.createLinearGradient(-c, 0, c, 0);
        gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,' + a[1] + ')'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(-c, -1.6 * a[1], w, 3.2 * a[1]); g.restore(); });
      var r = g.createRadialGradient(c, c, 0, c, c, c * 0.35); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
    var glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: glintTex, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); glint.renderOrder = -7; glint.frustumCulled = false; glint.visible = false; scene.add(glint);
    var WK = { t: 9, d: 0.66 }, orbS = { x: -1, y: -1, r: 0, vis: false }, camUp = new THREE.Vector3(), orbP = new THREE.Vector3();
    function backOut(s){ var c1 = 2.2, c3 = c1 + 1; return 1 + c3 * Math.pow(s - 1, 3) + c1 * Math.pow(s - 1, 2); }
    function winkF(t){ if (t < 0.15){ var a = t / 0.15; return 1 - 0.9 * a * a; } if (t < 0.24) return 0.1; if (t < WK.d) return 0.1 + 0.9 * backOut((t - 0.24) / (WK.d - 0.24)); return 1; }
    /* the debug view (the Konami code in sparkle.js): every surface as wireframe */
    var DBG = false;
    function debugView(on){ on = !!on; if (on === DBG) return DBG; DBG = on;
      scene.traverse(function(o){ if (!o.material || o.isSprite || o.isPoints) return; (Array.isArray(o.material) ? o.material : [o.material]).forEach(function(m){ if (on){ m.__wf = m.wireframe; m.wireframe = true; } else m.wireframe = !!m.__wf; m.needsUpdate = true; }); });
      return DBG; }

    /* ---------- palettes: the light changes as you climb (base, summit, far camp) ---------- */
    function Pl(o){ var r = {}; for (var key in o){ r[key] = key.charAt(0) === 'c' ? col(o[key]) : o[key]; } return r; }
    var PAL = {
      morning: [
        Pl({ cTop: 0x6A98D6, cMid: 0xB5CFEE, cHor: 0xF2D8CE, cFog: 0xDCE2EC, cHs: 0xD2E0F5, cHg: 0x8A8478, hI: 1.05, cSun: 0xFFDDB4, sI: 1.32, el: 15, az: -104, size: 1500, stars: 0, milky: 0, cCl: 0xFFFFFF, cSh: 0xC6D2E4, near: 300, far: 6200, glow: 0.9, cSign: 0xFFFFFF }),
        Pl({ cTop: 0x3B74C6, cMid: 0x8AB6EA, cHor: 0xEAF1F8, cFog: 0xE2EAF3, cHs: 0xD8E4F6, cHg: 0x9A9488, hI: 1.05, cSun: 0xFFF3E0, sI: 1.15, el: 34, az: -98, size: 1100, stars: 0, milky: 0, cCl: 0xFFFFFF, cSh: 0xCBD7E8, near: 700, far: 7200, glow: 0.7, cSign: 0xFFFFFF }),
        Pl({ cTop: 0x5A86C9, cMid: 0xADC7E6, cHor: 0xF5E1C3, cFog: 0xE7E1D6, cHs: 0xE4E2E4, cHg: 0x7D7362, hI: 0.95, cSun: 0xFFE2B8, sI: 1.05, el: 17, az: 34, size: 1400, stars: 0, milky: 0, cCl: 0xFFFBF2, cSh: 0xD9CDBE, near: 160, far: 3400, glow: 0.9, cSign: 0xFFF6EA })],
      dusk: [   /* v10: the last hour. The sun is behind your shoulder, so the towers burn against a violet sky; it sets ahead of you on the way down */
        Pl({ cTop: 0x3D437E, cMid: 0xA9739A, cHor: 0xFFBA94, cFog: 0xC9948A, cHs: 0xA9A4CC, cHg: 0x8A4E32, hI: 0.92, cSun: 0xFFA860, sI: 1.42, el: 17, az: -112, size: 820, stars: 0, milky: 0, cCl: 0xFFC3A6, cSh: 0x8A6484, near: 260, far: 6400, glow: 0.5, cSign: 0xF2C4A0 }),
        Pl({ cTop: 0x262042, cMid: 0x74485C, cHor: 0xFFA166, cFog: 0xB77A62, cHs: 0xB0A6BE, cHg: 0x6A4030, hI: 0.95, cSun: 0xFFB070, sI: 1.15, el: 5, az: -8, size: 1000, stars: 0.08, milky: 0, cCl: 0xF5AE86, cSh: 0x74485A, near: 600, far: 7600, glow: 0.55, cSign: 0xE8A884 }),
        Pl({ cTop: 0x14122C, cMid: 0x412C4E, cHor: 0xCF7A5C, cFog: 0x5E4050, cHs: 0x9C94B8, cHg: 0x3A2420, hI: 0.85, cSun: 0xFF9A68, sI: 0.75, el: -2, az: -6, size: 1900, stars: 0.6, milky: 0.25, cCl: 0xB0757A, cSh: 0x4A3050, near: 140, far: 3800, glow: 0.8, cSign: 0xB88A8A })],
      night: [
        Pl({ cTop: 0x060C1E, cMid: 0x14284F, cHor: 0x3D639F, cFog: 0x21396B, cHs: 0x87A6DE, cHg: 0x0B1122, hI: 1.0, cSun: 0xC9D9FF, sI: 0.50, el: 15, az: 30, size: 1100, stars: 0.8, milky: 0.45, cCl: 0xA9BCE2, cSh: 0x33446F, near: 160, far: 4200, glow: 0.6, cSign: 0x9EADD2 }),
        Pl({ cTop: 0x030612, cMid: 0x0C1B3E, cHor: 0x274579, cFog: 0x152750, cHs: 0x8AA8DE, cHg: 0x080D1C, hI: 1.0, cSun: 0xD2E0FF, sI: 0.62, el: 32, az: 24, size: 900, stars: 1, milky: 1, cCl: 0xB8C8EA, cSh: 0x33466E, near: 600, far: 7200, glow: 0.55, cSign: 0xA6B4D6 }),
        Pl({ cTop: 0x040816, cMid: 0x0F1D40, cHor: 0x2E4D86, cFog: 0x192D5E, cHs: 0x7A98D0, cHg: 0x090E1E, hI: 0.95, cSun: 0xC9D9FF, sI: 0.46, el: 24, az: -22, size: 1000, stars: 0.9, milky: 0.8, cCl: 0x9FB2D8, cSh: 0x2A3A62, near: 160, far: 3600, glow: 0.55, cSign: 0x9EADD2 })]
    };
    var AZB = { night: [-24, 4, 32], morning: [-106, -35, 36], dusk: [-112, -15, 0] }, FILL = { night: 0.95, morning: 0.3, dusk: 1.15 };
    var LV = { s: 2.9, h: 0.95 }, EXPO = { night: 1.25, morning: 0.95, dusk: 1.0 };
    var CLOUDS = { /* fraction of summit height, cover threshold, opacity, scale */
      morning: [[0.34, 0.54, 0.72, 0.0024], [0.63, 0.47, 0.96, 0.0013], [0.9, 0.64, 0.5, 0.0019]],
      night:   [[0.24, 0.46, 0.62, 0.0021], [0.6, 0.5, 0.85, 0.0014], [0.88, 0.66, 0.45, 0.002]],
      dusk:    [[0.3, 0.42, 0.42, 0.0012], [0.72, 0.6, 0.55, 0.0016], [0.93, 0.7, 0.3, 0.002]]
    };
    function mixPal(a, b, t){ var r = {}; for (var key in a){ r[key] = a[key] instanceof THREE.Color ? a[key].clone().lerp(b[key], t) : lerp(a[key], b[key], t); } return r; }
    function palAt(name, u){ var p = palRaw(name, u); if (name === 'night' && window.innerWidth < window.innerHeight * 0.8){ var k = 1 - sstep(0.1, 0.4, u); p.az = lerp(p.az, 8.5, k); p.el = lerp(p.el, 27, k); p.size *= lerp(1, 0.8, k); } return p; }   /* a tall screen is narrow: the moon moves in to where it can be seen */
    function palRaw(name, u){ var L = PAL[name]; return u <= 0.5 ? mixPal(L[0], L[1], name === 'dusk' ? sstep(0.3, 0.49, u) : sstep(0, 0.5, u)) : mixPal(L[1], L[2], sstep(0.5, 1, u)); }

    /* ---------- cloud layers you climb through, and a sea of cloud from the top ---------- */
    var cloudVS = 'uniform float uOver; varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; if (uOver < 0.5 && cameraPosition.y < w.y) gl_Position.z = gl_Position.w * 0.99999; }';
    var cloudFS = [
      'uniform float uOpacity, uCover, uScale, uFar, uDrift, uOver; uniform vec3 uTop, uShade, uFog, uCam; uniform vec2 uLit; uniform sampler2D tC; uniform float uSk, uSp, uSpK, uGone; uniform vec4 uSplit; uniform vec3 uInk; varying vec3 vW;',
      /* v8: cloud shapes come from a tile instead of twelve rounds of noise per pixel, which leaves room for light: the side toward the sun is bright, the far side falls into shade */
      'float cl(vec2 p){ return texture2D(tC, p).r * 0.78 + texture2D(tC, p * 2.9 + 0.31).g * 0.17 + texture2D(tC, p * 7.3 - uDrift * 0.05).g * 0.05; }',
      'void main(){ vec2 p = vW.xz * uScale * 0.17 + vec2(uDrift, uDrift * 0.37) * 0.17; float n = 0.5 + (cl(p) - 0.5) * 0.92, n2 = 0.5 + (cl(p + uLit * 0.022) - 0.5) * 0.92;',
      '  float a = smoothstep(uCover, uCover + 0.17, n), lt = clamp(0.62 + (n - n2) * 5.5, 0.0, 1.25); vec3 c = mix(uShade, uTop, lt * (0.55 + 0.45 * smoothstep(uCover + 0.32, uCover, n)));',
      '  float d = length(vW.xz - uCam.xz); c = mix(c, uFog, smoothstep(uFar * 0.2, uFar, d) * 0.85);',
      '  float below = step(vW.y, uCam.y);',
      '  a *= uOpacity * (1.0 - smoothstep(uFar * 0.75, uFar * 1.1, d)) * smoothstep(3.0, 36.0, abs(uCam.y - vW.y) + d * 0.015) * mix((smoothstep(80.0, 900.0, d) * 0.7 + 0.3) * smoothstep(0.10, 0.46, (vW.y - uCam.y) / max(1.0, length(vW - uCam))), 1.0, below);',   /* v8: a layer overhead no longer hangs in front of the mountain */
      '  if (uSpK > 0.001){ float k = clamp((uSplit.x - gl_FragCoord.x) / uSplit.y, 0.0, 1.0) * uSpK; c = mix(c, vec3(dot(c, vec3(0.3, 0.59, 0.11))) * 0.55, k); a = mix(a, min(1.0, a * 1.5), k); }  if (uSk > 0.001 || uSp > 0.001){ float o = 1.0 - smoothstep(0.0, 1.5, abs(n - uCover - 0.085) / max(fwidth(n), 1e-5)), a2 = smoothstep(0.0, 0.25, a); c = mix(c, vec3(dot(c, vec3(0.3, 0.59, 0.11))), uSk); a = mix(a, o * a2 * 0.55, uSp); c = mix(c, uInk, uSp); a *= uGone; }\n  if (a < 0.003) discard; gl_FragColor = vec4(c, a); }'].join('\n');
    var layers = [];
    for (i = 0; i < 3; i++){
      var cu = { uOpacity: { value: 0 }, uCover: { value: 0.5 }, uScale: { value: 0.002 }, uFar: { value: 4000 }, uDrift: { value: i * 13.7 }, uOver: { value: 1 }, uTop: { value: new THREE.Color() }, uShade: { value: new THREE.Color() }, uFog: { value: new THREE.Color() }, uCam: { value: new THREE.Vector3() }, tC: { value: tC }, uLit: { value: new THREE.Vector2(0, -1) }, uSk: skyU.uSk, uSp: skyU.uSp, uInk: BKU.uInk, uSplit: BKU.uSplit, uSpK: skyU.uSpK, uGone: BKC };
      var cmesh = new THREE.Mesh(new THREE.PlaneGeometry(16000, 16000, 1, 1), new THREE.ShaderMaterial({ uniforms: cu, vertexShader: cloudVS, fragmentShader: cloudFS, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      cmesh.rotation.x = -Math.PI / 2; cmesh.frustumCulled = false; cmesh.renderOrder = 5 + i; scene.add(cmesh); layers.push({ mesh: cmesh, u: cu });
    }

    /* ---------- weather: snow, sand or leaves, pushed by how fast you scroll ---------- */
    var WN = small ? 2600 : 5200, wp = new Float32Array(WN * 3), ws = new Float32Array(WN), rw = rng(11), BOX = new THREE.Vector3(760, 420, 760);
    for (i = 0; i < WN; i++){ wp[i * 3] = rw() * BOX.x; wp[i * 3 + 1] = rw() * BOX.y; wp[i * 3 + 2] = rw() * BOX.z; ws[i] = rw(); }
    var wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.BufferAttribute(wp, 3)); wg.setAttribute('aSeed', new THREE.BufferAttribute(ws, 1));
    var weaU = { uTime: { value: 0 }, uFall: { value: 0 }, uWind: { value: new THREE.Vector2() }, uCam: { value: new THREE.Vector3() }, uBox: { value: BOX }, uSize: { value: 2 }, uCount: { value: 0.5 }, uOpacity: { value: 0 }, uColor: { value: new THREE.Color() }, uShape: { value: 0 }, uPR: { value: renderer.getPixelRatio() }, uStreak: { value: 0 } };
    var weather = new THREE.Points(wg, new THREE.ShaderMaterial({ uniforms: weaU, transparent: true, depthWrite: false, fog: false,
      vertexShader: ['attribute float aSeed; uniform float uTime, uFall, uSize, uCount, uOpacity, uPR; uniform vec2 uWind; uniform vec3 uCam, uBox; varying float vA; varying float vS;',
        'void main(){ vec3 p = position; float sp = 0.6 + aSeed * 0.8; p.y -= uFall * uTime * sp; p.xz += uWind * (0.7 + aSeed * 0.6);',
        '  p.x += sin(uTime * 0.8 + aSeed * 40.0) * 7.0; p.z += cos(uTime * 0.6 + aSeed * 23.0) * 5.0;',
        '  p = mod(p - uCam + uBox * 0.5, uBox) - uBox * 0.5 + uCam;',
        '  vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = uSize * uPR * (0.6 + aSeed * 0.8) * (260.0 / max(20.0, -mv.z));',
        '  vA = step(aSeed, uCount) * uOpacity * smoothstep(0.0, 60.0, -mv.z) * (1.0 - smoothstep(300.0, 380.0, -mv.z)); vS = aSeed; }'].join('\n'),
      fragmentShader: ['uniform vec3 uColor; uniform float uShape, uTime, uStreak; varying float vA; varying float vS;',
        'void main(){ vec2 q = gl_PointCoord - 0.5; float a;',
        '  if (uShape > 1.5){ a = smoothstep(0.5, 0.05, abs(q.y)) * smoothstep(0.045, 0.0, abs(q.x)); }',
        '  else if (uShape < 0.5){ q.x *= 1.0 - uStreak * 0.7; a = smoothstep(0.5, 0.1, length(q)); }',
        '  else { float an = vS * 6.28 + uTime * (1.0 + vS * 2.0); vec2 r = vec2(cos(an) * q.x - sin(an) * q.y, sin(an) * q.x + cos(an) * q.y); a = smoothstep(0.5, 0.35, length(vec2(r.x * 2.2, r.y))); }',
        '  gl_FragColor = vec4(uColor * (0.85 + vS * 0.3), a * vA); }'].join('\n') }));
    weather.frustumCulled = false; weather.renderOrder = 9; scene.add(weather);
    var WEATHER = { /* fall, size, share, opacity, colour, shape, wind */
      morning: [22, 3.2, 0.55, 0.9, 0xFFFFFF, 0, 1], dusk: [3, 1.25, 0.5, 0.5, 0xE9B07A, 0, 2.2], night: [6, 2.6, 0.22, 0.75, 0x55704A, 1, 1.2] };

    /* ---------- decoration builders ---------- */
    function part(g, color, m4){ var gg = g.index ? g.toNonIndexed() : g.clone(); if (m4) gg.applyMatrix4(m4); var n = gg.attributes.position.count, cArr = new Float32Array(n * 3), cl = col(color);
      for (var a = 0; a < n; a++){ cArr[a * 3] = cl.r; cArr[a * 3 + 1] = cl.g; cArr[a * 3 + 2] = cl.b; } gg.setAttribute('color', new THREE.BufferAttribute(cArr, 3)); return gg; }
    function merge(parts){ var n = 0, o = 0; parts.forEach(function(p){ n += p.attributes.position.count; });
      var P2 = new Float32Array(n * 3), C2 = new Float32Array(n * 3);
      parts.forEach(function(p){ P2.set(p.attributes.position.array, o * 3); C2.set(p.attributes.color.array, o * 3); o += p.attributes.position.count; });
      var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P2, 3)); g.setAttribute('color', new THREE.BufferAttribute(C2, 3)); g.computeVertexNormals(); return g; }
    function M(tx, ty, tz, sx, sy, sz, rx, ry, rz){ var m = new THREE.Matrix4(); m.compose(new THREE.Vector3(tx, ty, tz), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)), new THREE.Vector3(sx, sy, sz)); return m; }
    var decoMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, metalness: 0 });
    var decoMat2 = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, metalness: 0, side: THREE.DoubleSide });
    air(decoMat, 'deco'); air(decoMat2, 'deco2');
    function std(o){ return new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 1, metalness: 0 }, o)); }
    var dummy = new THREE.Object3D(), tint = new THREE.Color();

    /* v7 flora: the trees, pines and stones you pass close to are built properly; the far ones keep the cheap shapes.
       Leaves are cards carrying a painted sprig, lit as one round crown, and they move in the wind. */
    var leafTex = canvasTex(256, 256, function(g){ var rl = rng(41); g.lineCap = 'round'; g.strokeStyle = 'rgb(96,88,72)'; g.lineWidth = 2.4;
      for (var tw3 = 0; tw3 < 9; tw3++){ var ta3 = rl() * 6.28; g.beginPath(); g.moveTo(128, 128); g.quadraticCurveTo(128 + Math.cos(ta3) * 40, 128 + Math.sin(ta3) * 40, 128 + Math.cos(ta3 + 0.3) * 92, 128 + Math.sin(ta3 + 0.3) * 92); g.stroke(); }
      for (var q3 = 0; q3 < 230; q3++){ var a3 = rl() * 6.28, d3 = Math.sqrt(rl()) * 106 * (0.8 + 0.2 * Math.sin(a3 * 5)), x3 = 128 + Math.cos(a3) * d3, y3 = 128 + Math.sin(a3) * d3, L3 = 7 + rl() * 7, r3 = a3 + (rl() - 0.5) * 1.9, v3 = Math.round(118 + rl() * 120);
        g.save(); g.translate(x3, y3); g.rotate(r3); g.fillStyle = 'rgb(' + v3 + ',' + v3 + ',' + Math.round(v3 * 0.92) + ')'; g.beginPath(); g.moveTo(-L3, 0); g.quadraticCurveTo(0, -L3 * 0.62, L3, 0); g.quadraticCurveTo(0, L3 * 0.62, -L3, 0); g.fill(); g.restore(); } });
    /* v8: a set per theme, so each world's plants know their own ground and can fold away while the next world's rise */
    function plantMats(name){ var t = T[name], LU = { tLS: t.s, tLB: t.b, uHW: t.hw, uSunE: GU.uSunE, uGw: { value: new THREE.Vector4(0, 0, 0, 0) } }; t.gw = LU.uGw.value;
      return { deco: air(std({ flatShading: true }), 'deco', null, LU), deco2: air(std({ flatShading: true, side: THREE.DoubleSide }), 'deco2', null, LU), leaf: air(std({ map: leafTex, alphaTest: 0.42, side: THREE.DoubleSide }), 'leaf', ['0.011', '6.0'], LU), needle: air(std({ side: THREE.DoubleSide }), 'needle', ['0.006', '3.0'], LU), grass: air(std({ side: THREE.DoubleSide }), 'grass', ['0.10', '0.0'], LU), bill: air(billMat(), 'bill', ['0.012', '4.0'], LU), stone: air(stoneMat(), 'stone', null, LU) }; }
    /* v9: a painted tree is one card that always turns its face to you, lit as if it were round */
    function billMat(){ var m = new THREE.MeshStandardMaterial({ map: tT, alphaTest: 0.5, roughness: 1, metalness: 0 }); m.onBeforeCompile = function(sh){
        sh.vertexShader = 'attribute float aCol;\n' + sh.vertexShader.replace('#include <uv_vertex>', 'vec4 bO = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); float bS = length(instanceMatrix[0].xyz), bY = length(instanceMatrix[1].xyz), bF = fract(bO.x * 0.137 + bO.z * 0.071) > 0.5 ? 1.0 : -1.0; vec3 bT = cameraPosition - bO.xyz; bT.y = 0.0; bT = normalize(bT + vec3(0.0001)); vec3 bR = vec3(bT.z, 0.0, -bT.x); vUv = vec2(((uv.x - 0.5) * bF * 0.985 + 0.5 + aCol) / 8.0, 1.0 - uv.y);')
          .replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = (viewMatrix * vec4(normalize(bR * position.x * 0.11 + vec3(0.0, 0.55, 0.0) + bT * 0.75), 0.0)).xyz;')
          .replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix * vec4(bO.xyz + bR * transformed.x * bS + vec3(0.0, transformed.y * bY, 0.0) + bT * transformed.z * bS, 1.0); gl_Position = projectionMatrix * mvPosition;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', 'vec4 bC = texture2D(map, vUv, -0.6); float bkA = 9.0; float bA = bC.a * (1.0 + 0.22 * max(0.0, log2(max(length(dFdx(vUv)) * 2048.0, 1.0)))); bA = (bA - 0.5) / max(fwidth(bA), 0.001) + 0.5; bkA = bA; diffuseColor *= vec4(mix(vec3(dot(bC.rgb, vec3(0.3, 0.59, 0.11))), bC.rgb, 0.86) * vec3(0.80, 0.80, 0.86), bA);').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 geometryNormal = normal;'); };
      return m; }
    var billG = {}; function billGeo(c, h, w){ var g = new THREE.BufferGeometry(), a = w / 2; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-a, 0, 0, a, 0, 0, a, h, 0, -a, 0, 0, a, h, 0, -a, h, 0]), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]), 2)); g.setAttribute('aCol', new THREE.BufferAttribute(new Float32Array([c, c, c, c, c, c]), 1)); return g; }
    var shadeMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    function cards(out, col0, h, w, list, maxD){ strips(out, billGeo(col0, h, w), out.bill, list, maxD, true); }
    function shades(out, geo0, list){ strips(out, geo0, shadeMat, list, 880); }
    /* v9: boulders are cut by planes, the way rock breaks, and carry the same fractured grain as the cliffs */
    function boulderGeo(seed, det){ var rb = rng(seed), g = new THREE.IcosahedronGeometry(1, det), a = g.attributes.position, v = new THREE.Vector3(), PLN = []; for (var n = 0; n < 13; n++){ var y = 1 - 2 * (n + 0.5) / 13, r = Math.sqrt(1 - y * y), t = n * 2.4 + rb() * 1.3; PLN.push([Math.cos(t) * r, y, Math.sin(t) * r, 0.62 + rb() * 0.34]); }
      for (n = 0; n < a.count; n++){ v.fromBufferAttribute(a, n).normalize(); var m = 1.15; PLN.forEach(function(p){ var d = p[0] * v.x + p[1] * v.y + p[2] * v.z; if (d > 0.05){ var q = p[3] / d; m = -Math.log(Math.exp(-m * 14) + Math.exp(-q * 14)) / 14; } }); m *= 1 + noise(v.x * 5 + seed, v.y * 5 + v.z * 4) * 0.05; a.setXYZ(n, v.x * m, v.y * m * 0.78 + 0.22, v.z * m); }
      g.computeVertexNormals();
      /* shared corners get one normal, so facets meet in worn edges rather than razor lines */
      var acc = {}, nr = g.attributes.normal; function key(n){ return Math.round(a.getX(n) * 900) + ',' + Math.round(a.getY(n) * 900) + ',' + Math.round(a.getZ(n) * 900); }
      for (n = 0; n < a.count; n++){ var k = key(n), e = acc[k] || (acc[k] = [0, 0, 0]); e[0] += nr.getX(n); e[1] += nr.getY(n); e[2] += nr.getZ(n); } for (n = 0; n < a.count; n++){ var e2 = acc[key(n)], l = Math.sqrt(e2[0] * e2[0] + e2[1] * e2[1] + e2[2] * e2[2]) || 1; nr.setXYZ(n, e2[0] / l, e2[1] / l, e2[2] / l); }
      return g; }
    function stoneMat(){ var m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }); m.onBeforeCompile = function(sh){ sh.uniforms.tD = { value: tD }; sh.fragmentShader = 'uniform sampler2D tD;\n' + sh.fragmentShader
          .replace('#include <color_fragment>', 'vec3 sN = normalize((vec4(normalize(vNormal), 0.0) * viewMatrix).xyz), sW = abs(sN); sW = sW * sW * sW; sW /= sW.x + sW.y + sW.z; vec3 sy = texture2D(tD, vAirW.xz * 0.034).rgb, sx = texture2D(tD, vAirW.zy * 0.034).rgb, sz = texture2D(tD, vAirW.xy * 0.034).rgb; float sH = sy.b * sW.y + sx.b * sW.x + sz.b * sW.z; vec3 sG = vec3(sy.r - 0.5, 0.0, sy.g - 0.5) * sW.y + vec3(0.0, sx.g - 0.5, sx.r - 0.5) * sW.x + vec3(sz.r - 0.5, sz.g - 0.5, 0.0) * sW.z;\n#include <color_fragment>\n  diffuseColor.rgb *= 0.62 + sH * 0.8; diffuseColor.rgb *= 0.93 + 0.1 * sin(vAirW.y * 2.1 + sH * 5.0);')
          .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize((viewMatrix * vec4(sN + sG * 1.5, 0.0)).xyz); vec3 geometryNormal = normal;'); }; return m; }
    function rawGeo(P4, N4, C4, U4){ var g4 = new THREE.BufferGeometry(); g4.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P4), 3)); g4.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N4), 3)); g4.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C4), 3)); if (U4) g4.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(U4), 2)); return g4; }
    /* a crown: cards scattered over a few overlapping lobes, darker underneath and inside, lighter on top */
    function crownGeo(lobes, perLobe, size, lo, hi, seed){ var rc = rng(seed), P4 = [], N4 = [], C4 = [], U4 = [], cL = col(lo), cH = col(hi), cM = new THREE.Color(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), nn = new THREE.Vector3(), q4 = new THREE.Quaternion();
      var y0 = 1e9, y1 = -1e9; lobes.forEach(function(L){ y0 = Math.min(y0, L[1] - L[4]); y1 = Math.max(y1, L[1] + L[4]); });
      lobes.forEach(function(L){ for (var q5 = 0; q5 < perLobe; q5++){ var y5 = 1 - 2 * (q5 + 0.5) / perLobe, r5 = Math.sqrt(1 - y5 * y5), a5 = q5 * 2.39996 + rc() * 0.7;
          nn.set(Math.cos(a5) * r5, y5, Math.sin(a5) * r5); var k5 = 0.78 + rc() * 0.3, cx = L[0] + nn.x * L[3] * k5, cy5 = L[1] + nn.y * L[4] * k5, cz = L[2] + nn.z * L[3] * k5;
          q4.setFromEuler(new THREE.Euler(rc() * 6.28, rc() * 6.28, rc() * 6.28)); var s5 = size * (0.8 + rc() * 0.5); e1.set(s5, 0, 0).applyQuaternion(q4); e2.set(0, s5, 0).applyQuaternion(q4);
          var t5 = clamp((cy5 - y0) / (y1 - y0), 0, 1); cM.copy(cL).lerp(cH, Math.pow(t5, 1.25)).multiplyScalar(0.82 + rc() * 0.36); var ny = nn.y * 0.8 + 0.35, nl = Math.sqrt(nn.x * nn.x + ny * ny + nn.z * nn.z) || 1;
          [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].forEach(function(uv){ P4.push(cx + e1.x * uv[0] + e2.x * uv[1], cy5 + e1.y * uv[0] + e2.y * uv[1], cz + e1.z * uv[0] + e2.z * uv[1]); N4.push(nn.x / nl, ny / nl, nn.z / nl); C4.push(cM.r, cM.g, cM.b); U4.push((uv[0] + 1) / 2, (uv[1] + 1) / 2); }); } });
      return rawGeo(P4, N4, C4, U4); }
    /* a conifer: drooping skirts of needles with ragged hems, frosted toward the tip */
    function firGeo(layersN, pts, lo, hi, tip, seed){ var rc = rng(seed), P4 = [], N4 = [], C4 = [], cL = col(lo), cH = col(hi), cT = col(tip), a6 = new THREE.Color(), b6 = new THREE.Color();
      for (var L6 = 0; L6 < layersN; L6++){ var t6 = L6 / (layersN - 1), yb = lerp(3.2, 19.2, t6), yt = yb + lerp(5.8, 3.4, t6), R6 = lerp(5.2, 1.25, Math.pow(t6, 0.86)), tw = rc() * 6.28;
        for (var q6 = 0; q6 < pts; q6++){ var a0 = tw + q6 / pts * 6.2832, a1 = tw + (q6 + 1) / pts * 6.2832, am = (a0 + a1) / 2, r0 = R6 * (0.9 + rc() * 0.32), rI = R6 * 0.56, d6 = R6 * 0.24;
          a6.copy(cL).lerp(cH, t6 * 0.7).multiplyScalar(0.62); b6.copy(cH).lerp(cT, 0.1 + t6 * 0.55 * (0.6 + rc() * 0.8)).multiplyScalar(0.9 + rc() * 0.25);
          var V6 = [[0, yt, 0], [Math.cos(a0) * rI, yb + d6, Math.sin(a0) * rI], [Math.cos(am) * r0, yb - d6, Math.sin(am) * r0], [0, yt, 0], [Math.cos(am) * r0, yb - d6, Math.sin(am) * r0], [Math.cos(a1) * rI, yb + d6, Math.sin(a1) * rI]];
          V6.forEach(function(v, n6){ P4.push(v[0], v[1], v[2]); var aa = Math.atan2(v[2], v[0]) || am; N4.push(Math.cos(aa) * 0.75, 0.66, Math.sin(aa) * 0.75); var outer = n6 === 2 || n6 === 4, cc6 = outer ? b6 : a6; C4.push(cc6.r, cc6.g, cc6.b); }); } }
      var tk = part(new THREE.CylinderGeometry(0.32, 0.62, 6, 6), 0x4A3322, M(0, 2.4, 0, 1, 1, 1)); if (!tk.attributes.normal) tk.computeVertexNormals();
      for (var n7 = 0; n7 < tk.attributes.position.count; n7++) for (var c7 = 0; c7 < 3; c7++){ P4.push(tk.attributes.position.array[n7 * 3 + c7]); N4.push(tk.attributes.normal.array[n7 * 3 + c7]); C4.push(tk.attributes.color.array[n7 * 3 + c7]); }
      return rawGeo(P4, N4, C4); }
    function tuftGeo(lo, hi, seed){ var rc = rng(seed), P4 = [], N4 = [], C4 = [], cL = col(lo), cH = col(hi); for (var b7 = 0; b7 < 9; b7++){ var a7 = rc() * 6.28, d7 = rc() * 0.9, h7 = 0.9 + rc() * 1.15, w7 = 0.1 + rc() * 0.09, ln = 0.4 + rc() * 0.9, bx = Math.cos(a7) * d7, bz = Math.sin(a7) * d7, px7 = -Math.sin(a7) * w7, pz7 = Math.cos(a7) * w7;
        P4.push(bx - px7, 0, bz - pz7, bx + px7, 0, bz + pz7, bx + Math.cos(a7) * ln, h7, bz + Math.sin(a7) * ln); for (var n8 = 0; n8 < 3; n8++) N4.push(0, 1, 0); C4.push(cL.r, cL.g, cL.b, cL.r, cL.g, cL.b, cH.r, cH.g, cH.b); }
      return rawGeo(P4, N4, C4); }
    function stoneGeo(seed){ var g8 = new THREE.IcosahedronGeometry(1, 2), a8 = g8.attributes.position, v8 = new THREE.Vector3(); for (var n9 = 0; n9 < a8.count; n9++){ v8.fromBufferAttribute(a8, n9); var k8 = 1 + noise(v8.x * 1.7 + seed, v8.y * 1.7 + v8.z * 1.3) * 0.42 + noise(v8.z * 4.1 - seed, v8.x * 4.1 + v8.y * 3) * 0.12; k8 *= 1 - 0.06 * sstep(0.4, 0.6, Math.abs((v8.y * 3.2) % 1)); v8.multiplyScalar(k8); a8.setXYZ(n9, v8.x, v8.y * 0.74 + 0.35, v8.z); } return g8; }
    /* plants are laid out in strips along the route, so strips behind you, or too far to make out, are simply not drawn */
    function strips(out, geomF, mat, list, maxD, noShadow){ if (!list.length) return; var SZ = 420, by = {}; list.forEach(function(it){ var k9 = Math.floor(it.z / SZ); (by[k9] = by[k9] || []).push(it); });
      for (var k9 in by){ var F9 = field(geomF, mat, by[k9]); F9.zr = [k9 * SZ, (+k9 + 1) * SZ, maxD]; if (noShadow) F9.mesh.castShadow = false; if (mat === shadeMat || (mat.map && mat.map === tT)) F9.mesh.receiveShadow = false; out.push(F9); } }
    function cull(zc){ for (var nm in TH){ var D9 = TH[nm]; if (!D9.group.visible) continue; D9.fields.forEach(function(F){ if (F.zr) F.mesh.visible = F.zr[0] < zc + (F.zr[2] < 900 ? 40 : 200) && F.zr[1] > zc - Math.min(F.zr[2] < 600 ? F.zr[2] * GOV.lean : F.zr[2], fog.far); }); } }
    /* split a list into what passes close by and the rest */
    function half(l){ return [l.filter(function(q, n){ return n % 2; }), l.filter(function(q, n){ return !(n % 2); })]; }
    function near(list, clr, d9, cap){ var A9 = [], B9 = []; list.forEach(function(it){ it.cl = clr(it.x, it.z); (it.cl < d9 ? A9 : B9).push(it); }); A9.sort(function(a, b){ return a.cl - b.cl; }); return [A9.slice(0, cap), B9.concat(A9.slice(cap))]; }

    /* an instanced field of things that grow in and out when the world changes */
    function field(geomF, mat, list){
      var mesh = new THREE.InstancedMesh(geomF, mat, Math.max(1, list.length)); mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
      list.forEach(function(it, n){ tint.setRGB(it.t[0], it.t[1], it.t[2]); mesh.setColorAt(n, tint); });
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      list.forEach(function(it, n){ dummy.position.set(it.x, it.y, it.z); dummy.rotation.set(it.rx || 0, it.ry, it.rz || 0); dummy.scale.set(it.s, it.s * (it.sy || 1), it.s); dummy.updateMatrix(); mesh.setMatrixAt(n, dummy.matrix); });
      var F = { mesh: mesh };
      return F;
    }

    /* sprite sheets for animals, drawn as silhouettes */
    function sheet(frames, fw, fh, draw){ var cv = document.createElement('canvas'); cv.width = fw * frames; cv.height = fh; var g = cv.getContext('2d');
      for (var f = 0; f < frames; f++){ g.save(); g.beginPath(); g.rect(f * fw, 0, fw, fh); g.clip(); g.translate(f * fw, 0); draw(g, f / frames * Math.PI * 2, f); g.restore(); }
      var tx = new THREE.CanvasTexture(cv); tx.minFilter = THREE.LinearFilter; tx.repeat.set(1 / frames, 1); tx.userData = { frames: frames }; return tx; }
    function limb(g, x, y, a, len, w, knee){ g.lineWidth = w; g.beginPath(); g.moveTo(x, y); var kx = x + Math.sin(a) * len * 0.5, ky = y + Math.cos(a) * len * 0.5; g.lineTo(kx, ky); var b = a * (knee || 0.3); g.lineTo(kx + Math.sin(b) * len * 0.5, ky + Math.cos(b) * len * 0.5); g.stroke(); }
    function drawCamel(g, ph, rider){ g.fillStyle = g.strokeStyle = '#140C0A'; g.lineCap = 'round'; g.lineJoin = 'round'; var bob = Math.sin(ph * 2) * 1.6;
      limb(g, 48, 66 + bob, Math.sin(ph) * 0.42, 50, 6, -0.4); limb(g, 58, 66 + bob, Math.sin(ph + Math.PI) * 0.42, 50, 6, -0.4);
      limb(g, 100, 66 + bob, Math.sin(ph + Math.PI) * 0.42, 50, 6, 0.4); limb(g, 110, 66 + bob, Math.sin(ph) * 0.42, 50, 6, 0.4);
      g.beginPath(); g.ellipse(78, 58 + bob, 40, 16, 0, 0, 6.29); g.fill();
      g.beginPath(); g.ellipse(72, 44 + bob, 21, 17, 0, Math.PI, 6.29); g.fill();
      g.lineWidth = 11; g.beginPath(); g.moveTo(108, 56 + bob); g.quadraticCurveTo(132, 66 + bob, 136, 32 + bob); g.stroke();
      g.beginPath(); g.ellipse(142, 30 + bob, 12, 6.5, 0.2, 0, 6.29); g.fill();
      g.lineWidth = 3; g.beginPath(); g.moveTo(39, 54 + bob); g.quadraticCurveTo(31, 62 + bob, 34, 76 + bob); g.stroke();
      if (rider){ g.beginPath(); g.moveTo(64, 30 + bob); g.lineTo(82, 30 + bob); g.lineTo(76, 6 + bob); g.lineTo(69, 6 + bob); g.closePath(); g.fill(); g.beginPath(); g.arc(72.5, 3 + bob, 5.5, 0, 6.29); g.fill(); g.lineWidth = 3; g.beginPath(); g.moveTo(80, 14 + bob); g.lineTo(96, 22 + bob); g.stroke(); } }
    function drawFox(g, ph){ g.fillStyle = g.strokeStyle = '#1A100C'; g.lineCap = 'round'; var bob = Math.sin(ph * 2) * 1.2;
      limb(g, 30, 40 + bob, Math.sin(ph) * 0.8, 22, 3.5, -0.6); limb(g, 36, 40 + bob, Math.sin(ph + 0.9) * 0.8, 22, 3.5, -0.6); limb(g, 62, 40 + bob, Math.sin(ph + Math.PI) * 0.8, 22, 3.5, 0.6); limb(g, 67, 40 + bob, Math.sin(ph + Math.PI + 0.9) * 0.8, 22, 3.5, 0.6);
      g.beginPath(); g.ellipse(48, 36 + bob, 22, 9, -0.05, 0, 6.29); g.fill(); g.beginPath(); g.ellipse(74, 29 + bob, 9, 7, -0.2, 0, 6.29); g.fill();
      g.beginPath(); g.moveTo(80, 28 + bob); g.lineTo(92, 32 + bob); g.lineTo(80, 34 + bob); g.fill();
      g.beginPath(); g.moveTo(68, 25 + bob); g.lineTo(66, 4 + bob); g.lineTo(75, 22 + bob); g.fill(); g.beginPath(); g.moveTo(74, 24 + bob); g.lineTo(80, 5 + bob); g.lineTo(81, 24 + bob); g.fill();
      g.beginPath(); g.moveTo(27, 33 + bob); g.quadraticCurveTo(8, 26 + bob + Math.sin(ph) * 3, 3, 38 + bob); g.quadraticCurveTo(14, 40 + bob, 28, 38 + bob); g.fill(); }
    function drawDeer(g, ph, f){ g.fillStyle = g.strokeStyle = '#070B14'; g.lineCap = 'round'; var up = f % 2 === 1;
      limb(g, 40, 62, 0.05, 44, 4.5, 0); limb(g, 48, 62, -0.08, 44, 4.5, 0); limb(g, 82, 62, 0.06, 44, 4.5, 0); limb(g, 90, 62, -0.05, 44, 4.5, 0);
      g.beginPath(); g.ellipse(64, 56, 32, 14, 0, 0, 6.29); g.fill();
      g.lineWidth = 10; g.beginPath(); g.moveTo(90, 50); if (up) g.lineTo(104, 22); else g.lineTo(106, 84); g.stroke();
      var hx = up ? 108 : 110, hy = up ? 16 : 90; g.beginPath(); g.ellipse(hx, hy, 10, 6, up ? -0.3 : 1.2, 0, 6.29); g.fill();
      g.lineWidth = 2.5; if (up){ g.beginPath(); g.moveTo(104, 12); g.lineTo(96, -2); g.moveTo(99, 4); g.lineTo(90, 2); g.moveTo(108, 12); g.lineTo(114, -4); g.moveTo(112, 3); g.lineTo(122, 0); g.stroke(); }
      g.beginPath(); g.moveTo(33, 50); g.lineTo(26, 58); g.stroke(); }
    function drawEagle(g, ph){ g.fillStyle = '#1B1712'; var w = Math.sin(ph); g.beginPath(); g.ellipse(64, 34, 14, 5, 0, 0, 6.29); g.fill(); g.beginPath(); g.ellipse(80, 32, 6, 4, 0, 0, 6.29); g.fill();
      g.beginPath(); g.moveTo(80, 31); g.lineTo(88, 33); g.lineTo(80, 35); g.fill(); g.beginPath(); g.moveTo(50, 34); g.lineTo(40, 30); g.lineTo(40, 40); g.fill();
      g.beginPath(); g.moveTo(58, 32); g.quadraticCurveTo(44, 32 - w * 22, 14, 30 - w * 26); g.lineTo(30, 36 - w * 12); g.quadraticCurveTo(46, 38, 66, 35); g.fill(); }
    function drawIbex(g){ g.fillStyle = g.strokeStyle = '#2A2622'; g.lineCap = 'round'; limb(g, 30, 44, 0.05, 30, 4, 0); limb(g, 36, 44, -0.1, 30, 4, 0); limb(g, 60, 44, 0.1, 30, 4, 0); limb(g, 66, 44, -0.05, 30, 4, 0);
      g.beginPath(); g.ellipse(48, 40, 24, 11, 0, 0, 6.29); g.fill(); g.lineWidth = 8; g.beginPath(); g.moveTo(66, 36); g.lineTo(74, 20); g.stroke(); g.beginPath(); g.ellipse(78, 18, 8, 5, -0.4, 0, 6.29); g.fill();
      g.lineWidth = 3.5; g.beginPath(); g.moveTo(74, 13); g.quadraticCurveTo(62, -4, 50, 6); g.stroke(); g.lineWidth = 2; g.beginPath(); g.moveTo(84, 22); g.lineTo(84, 30); g.stroke(); }
    function drawElephant(g, ph){ g.fillStyle = g.strokeStyle = '#05080F'; g.lineCap = 'round'; var bob = Math.sin(ph * 2) * 1.2;
      limb(g, 48, 70 + bob, Math.sin(ph) * 0.25, 42, 15, 0); limb(g, 64, 70 + bob, Math.sin(ph + Math.PI) * 0.25, 42, 15, 0); limb(g, 108, 70 + bob, Math.sin(ph + Math.PI) * 0.25, 42, 15, 0); limb(g, 122, 70 + bob, Math.sin(ph) * 0.25, 42, 15, 0);
      g.beginPath(); g.ellipse(84, 58 + bob, 50, 28, 0, 0, 6.29); g.fill(); g.beginPath(); g.ellipse(134, 50 + bob, 20, 22, 0, 0, 6.29); g.fill(); g.beginPath(); g.ellipse(126, 50 + bob, 14, 18, 0.2, 0, 6.29); g.fill();
      g.lineWidth = 9; g.beginPath(); g.moveTo(150, 56 + bob); g.quadraticCurveTo(160 + Math.sin(ph) * 4, 80, 154 + Math.sin(ph) * 6, 100); g.stroke(); g.lineWidth = 3; g.beginPath(); g.moveTo(35, 52 + bob); g.lineTo(30, 70 + bob); g.stroke(); }

    function setFrame(s, f){ var n = s.userData.frames, fr = ((Math.floor(f) % n) + n) % n, m = s.material.map; m.offset.x = m.repeat.x < 0 ? (fr + 1) / n : fr / n; }
    function animal(tex, w, h, x, z, extra){ var m = new THREE.SpriteMaterial({ map: tex.clone(), transparent: true, depthWrite: true, alphaTest: 0.3 }); m.map.needsUpdate = true;
      var s = new THREE.Sprite(m); s.center.set(0.5, 0.02); s.scale.set(w, h, 1); s.userData = Object.assign({ x: x, z: z, frames: tex.userData.frames, ph: Math.random() * 6.28 }, extra || {});
      m.map.repeat.set((s.userData.flip ? -1 : 1) / s.userData.frames, 1); setFrame(s, s.userData.frame || 0); return s; }

    /* ---------- the camps at the end of the descent ---------- */
    function fireAt(group, x, y, z){
      var fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xFFA050, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); fl.position.set(x, y + 4, z); fl.scale.set(26, 30, 1); group.add(fl);
      var kit = [part(new THREE.CylinderGeometry(0.6, 0.6, 7, 5), 0x3A2414, M(0, 0.9, 0, 1, 1, 1, 0, 0.4, Math.PI / 2)), part(new THREE.CylinderGeometry(0.6, 0.6, 7, 5), 0x3A2414, M(0, 0.9, 0, 1, 1, 1, Math.PI / 2, 0, 0.5)), part(new THREE.CylinderGeometry(0.55, 0.55, 6, 5), 0x2A1A0E, M(0, 1.7, 0, 1, 1, 1, Math.PI / 2, 0, -0.6))];
      for (var st0 = 0; st0 < 9; st0++){ var sa0 = st0 / 9 * 6.283; kit.push(part(new THREE.DodecahedronGeometry(1, 0), st0 % 2 ? 0x6A625C : 0x524B46, M(Math.cos(sa0) * 4.6, 0.35, Math.sin(sa0) * 4.6, 1.15, 0.8, 1.15, 0, sa0 * 1.7, 0))); }
      /* v6 camp: two logs to sit on, set back from the fire */
      kit.push(part(new THREE.CylinderGeometry(0.9, 0.9, 9, 6), 0x4A301C, M(-9.5, 0.8, 5.5, 1, 1, 1, Math.PI / 2, 0, 0.5)), part(new THREE.CylinderGeometry(0.9, 0.9, 9, 6), 0x4A301C, M(9.5, 0.8, 5.5, 1, 1, 1, Math.PI / 2, 0, -0.5)));
      var logs = new THREE.Mesh(merge(kit), decoMat); logs.castShadow = true; logs.position.set(x, y, z); group.add(logs);
      return { at: [x, y + 6, z], flame: fl, base: 2.2 }; }

    /* ---------- build each theme's living things ---------- */
    var SIGNDEF = [[0.03, 2016, 1], [0.12, 2018, -1], [0.21, 2020, 1], [0.3, 2022, -1], [0.39, 2024, 1], [0.47, 2026, -1]];
    var SIGNPOS = SIGNDEF.map(function(sg0){ var P2 = pathAt(sg0[0] + 0.02); return [P2[0] + sg0[2] * 46, P2[1]]; });
    var TH = {};
    /* v6 camp: where the fire sits in each world. All three are on dry, open ground about 85 units ahead of where the
       camera stops, so the last view is the camp itself. (The desert fire used to sit in the middle of the oasis pool.) */
    var SEAT = { night: [14, CAMP.z + 60], morning: [-14, CAMP.z + 50], dusk: [-26, CAMP.z + 80] };
    function buildDeco(name){
      if (TH[name]) return TH[name];
      var HA = T[name].h, fn = function(x, z){ return gridH(HA, x, z); }, MM = plantMats(name), decoMat = MM.deco, decoMat2 = MM.deco2, leafMat = MM.leaf, needleMat = MM.needle, grassMat = MM.grass, stoneM = MM.stone;
      function slope(x, z){ var e = 7, gx = (fn(x + e, z) - fn(x - e, z)) / (2 * e), gz = (fn(x, z + e) - fn(x, z - e)) / (2 * e); return Math.sqrt(gx * gx + gz * gz); }
      function clearance(x, z){ var dp = Math.abs(x - pathXAt(z)); return z < ZP - 2300 ? 999 : dp; }
      var R = rng(name.length * 977 + 5), group = new THREE.Group(), fields = [], anim = [], fires = [], D = { group: group, fields: fields, anim: anim, fires: fires, snap: [] }; fields.bill = MM.bill;
      group.visible = false; scene.add(group);
      function pick(nearFrac){ var z = lerp(820, -4300, R()), x = R() < nearFrac ? pathXAt(z) + (R() + R() + R() - 1.5) * 520 : lerp(-1700, 1700, R()); return [x, z]; }
      function nearScale(x, z){ var dp = clearance(x, z); return lerp(0.5, 1, sstep(46, 170, dp)); }
      function nearCamp(x, z, r){ if (Math.abs(z - CAMP.z) < r && Math.abs(x - CAMP.x) < r) return true; for (var q = 0; q < SIGNPOS.length; q++){ var a = x - SIGNPOS[q][0], b = z - SIGNPOS[q][1]; if (a * a + b * b < 900) return true; } return false; }
      function meadow(n, w){ var L = [], q = 0; while (L.length < n && q++ < n * 4){ var z = lerp(700, -4000, R()), x = pathXAt(z) + (R() + R() - 1) * w, y = fn(x, z); if (y > 118 && name === 'morning' || slope(x, z) > 0.9 || seatNear(x, z)) continue; var v = 0.75 + R() * 0.5; L.push({ x: x, y: y - 0.3, z: z, ry: R() * 6.28, s: 0.8 + R() * 1.1, t: [v, v, v * 0.9] }); } return L; }
      function seatNear(x, z){ var a = x - SEAT[name][0], b = z - SEAT[name][1]; return a * a + b * b < 500; }
      if (name === 'night'){
        var tree = merge([part(new THREE.IcosahedronGeometry(1, 0), 0x2F5A3C, M(0, 11, 0, 6.5, 6, 6.5)), part(new THREE.IcosahedronGeometry(1, 0), 0x3A6A46, M(2.5, 14.5, 1, 4.2, 4, 4.2)), part(new THREE.CylinderGeometry(0.7, 1, 7, 5), 0x3A2A1E, M(0, 3.5, 0, 1, 1, 1))]);
        var tall = merge([part(new THREE.ConeGeometry(4.2, 16, 6), 0x24462F, M(0, 13, 0, 1, 1, 1)), part(new THREE.ConeGeometry(3.2, 11, 6), 0x2B5236, M(0, 20, 0, 1, 1, 1)), part(new THREE.CylinderGeometry(0.6, 0.9, 7, 5), 0x3A2A1E, M(0, 3.5, 0, 1, 1, 1))]);
        var L1 = [], L2 = [], tries = 0, want = small ? 5500 : 11000;
        while (L1.length + L2.length < want && tries++ < want * 7){ var pk = pick(0.62), x = pk[0], z = pk[1];
          if (clearance(x, z) < 46 || nearCamp(x, z, 90)) continue;
          var y = fn(x, z), m = fbm(x * 0.004 + 7, z * 0.004 - 3, 3), tops = sstep(64, 262, y + m * 70);
          if (R() < Math.pow(tops, 0.8) * 0.965) continue; if (slope(x, z) > 1.05) continue;
          var sh = 0.8 + R() * 0.35, it = { x: x, y: y - 1.5, z: z, ry: R() * 6.28, s: (1.1 + R() * 1.5) * nearScale(x, z) * lerp(1, 0.5, tops), t: [sh * (0.85 + R() * 0.2), sh, sh * (0.85 + R() * 0.25)] };
          (R() < 0.18 ? L2 : L1).push(it); }
        if (small){ cards(fields, 2, 21, 10.5 * 1.25, L1, 9000); half(L2).forEach(function(l, n){ cards(fields, n, 27, 13.5, l, 9000); }); shades(fields, tree, L1); shades(fields, tall, L2); strips(fields, tuftGeo(0x3A4D33, 0x7E9A66, 3), grassMat, meadow(7000, 150), 520, true); }
        else { /* v7 flora */
          var nT = near(L1, clearance, 175, 1300), nF = near(L2, clearance, 260, 900), crown = crownGeo([[0, 12, 0, 6.2, 5], [3.6, 15, 1.4, 4, 3.6], [-3.4, 14.2, -1.6, 3.8, 3.4]], 30, 2.35, 0x1B3222, 0x44623E, 5);
          var trunk = merge([part(new THREE.CylinderGeometry(0.45, 0.95, 11, 6), 0x3A2A1E, M(0, 5.5, 0, 1, 1, 1)), part(new THREE.IcosahedronGeometry(1, 1), 0x16301F, M(0, 12, 0, 4.4, 3.7, 4.4))]);
          strips(fields, crown, leafMat, nT[0], 9000, true); strips(fields, trunk, decoMat, nT[0], 9000); cards(fields, 2, 21, 10.5 * 1.25, nT[1], 9000); half(nF[0].concat(nF[1])).forEach(function(l, n){ cards(fields, n, 27, 13.5, l, 9000); }); shades(fields, tall, nF[0]);
          var LG = [], tg0 = 0; while (LG.length < 24000 && tg0++ < 90000){ var zg = lerp(700, -4000, R()), xg = pathXAt(zg) + (R() + R() - 1) * 210, yg = fn(xg, zg); if (slope(xg, zg) > 1 || seatNear(xg, zg)) continue; var sg0 = 0.75 + R() * 0.5; LG.push({ x: xg, y: yg - 0.3, z: zg, ry: R() * 6.28, s: 0.7 + R() * 1.1, t: [sg0, sg0, sg0 * 0.9] }); }
          strips(fields, tuftGeo(0x3A4D33, 0x7E9A66, 3), grassMat, LG, 620, true); }
        /* fireflies drifting low over the valley */
        var FN = small ? 700 : 1400, fp = new Float32Array(FN * 3), fs = new Float32Array(FN);
        for (var n = 0; n < FN; n++){ var zz = lerp(700, -3900, R()), xx = pathXAt(zz) + (R() - 0.5) * 520; fp[n * 3] = xx; fp[n * 3 + 1] = fn(xx, zz) + 6 + R() * 40; fp[n * 3 + 2] = zz; fs[n] = R(); }
        var fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3)); fg.setAttribute('aSeed', new THREE.BufferAttribute(fs, 1));
        D.flyU = { uTime: { value: 0 }, uOpacity: { value: 1 }, uPR: { value: renderer.getPixelRatio() }, uScatter: { value: 0 } };
        var flies = new THREE.Points(fg, new THREE.ShaderMaterial({ uniforms: D.flyU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
          vertexShader: 'attribute float aSeed; uniform float uTime, uOpacity, uPR, uScatter; varying float vA; void main(){ vec3 p = position; float t = uTime * (0.3 + aSeed * 0.4) + aSeed * 50.0; p += vec3(sin(t) * 9.0, sin(t * 1.3) * 5.0 + uScatter * aSeed * 30.0, cos(t * 0.8) * 9.0) * (1.0 + uScatter * 2.0); vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = uPR * 7.0 * (180.0 / max(30.0, -mv.z)); vA = uOpacity * pow(max(0.0, sin(uTime * (1.1 + aSeed) + aSeed * 90.0)), 3.0) * (1.0 - smoothstep(600.0, 900.0, -mv.z)); }',
          fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(1.0, 0.92, 0.55, smoothstep(0.5, 0.0, d) * vA); }' }));
        flies.frustumCulled = false; group.add(flies);
        /* owls: pairs of eyes in the trees near the path, blinking */
        var eyes = canvasTex(64, 32, function(g){ [[18, 16], [46, 16]].forEach(function(e){ var r = g.createRadialGradient(e[0], e[1], 0, e[0], e[1], 12); r.addColorStop(0, 'rgba(255,236,160,1)'); r.addColorStop(0.35, 'rgba(255,196,80,.95)'); r.addColorStop(1, 'rgba(255,160,40,0)'); g.fillStyle = r; g.beginPath(); g.arc(e[0], e[1], 12, 0, 6.29); g.fill(); g.fillStyle = '#1A0E04'; g.beginPath(); g.arc(e[0], e[1], 2.6, 0, 6.29); g.fill(); }); });
        var owls = 0, at2 = 0;
        while (owls < 10 && at2++ < 600 && L1.length){ var tr = L1[Math.floor(R() * L1.length)], dp = clearance(tr.x, tr.z); if (dp > 170 || dp < 50) continue;
          var ow = new THREE.Sprite(new THREE.SpriteMaterial({ map: eyes, transparent: true, depthWrite: false, fog: false })); ow.scale.set(5, 2.5, 1); ow.position.set(tr.x, tr.y + 10 * tr.s, tr.z + 6); ow.userData = { kind: 'owl', next: 2 + R() * 6, t: 0 }; group.add(ow); anim.push(ow); owls++; }
        /* sambar deer grazing in clearings, and elephants crossing a far meadow */
        var deerTex = sheet(2, 128, 110, drawDeer);
        [[96, 0.19], [-110, 0.27], [130, 0.72]].forEach(function(d0){ var P0 = pathAt(d0[1]); var dr = animal(deerTex, 16, 14, P0[0] + d0[0], P0[1] - 60, { kind: 'deer', next: 3 + R() * 4, flip: d0[0] < 0 }); group.add(dr); anim.push(dr); });
        var eleTex = sheet(8, 180, 128, drawElephant);
        for (n = 0; n < 3; n++){ var el = animal(eleTex, 30 - n * 5, 22 - n * 3.5, lerp(420, -320, 0.3 + n * 0.08), -3020 - n * 18, { kind: 'walk', vx: -3.2, x0: 420, x1: -320, rate: 1.1, flip: true }); group.add(el); anim.push(el); }
        var tent = merge([part(new THREE.ConeGeometry(11, 12, 4), 0xB0663A, M(0, 6, 0, 1, 1, 1.4, 0, Math.PI / 4, 0)), part(new THREE.BoxGeometry(3, 5, 0.4), 0x2A1810, M(0, 2.5, 7.6, 1, 1, 1))]);
        var tm = new THREE.Mesh(tent, decoMat); tm.castShadow = true; tm.rotation.y = 0.5; group.add(tm); D.snap.push([tm, SEAT.night[0] - 34, SEAT.night[1] - 18, 0]);
        var tm2 = new THREE.Mesh(tent, decoMat); tm2.castShadow = true; tm2.rotation.y = -0.6; tm2.scale.setScalar(0.85); group.add(tm2); D.snap.push([tm2, SEAT.night[0] + 30, SEAT.night[1] - 24, 0]);
        fires.push(fireAt(group, SEAT.night[0], fn(SEAT.night[0], SEAT.night[1]), SEAT.night[1]));
      }
      if (name === 'morning'){
        var pine = merge([part(new THREE.ConeGeometry(4, 12, 7), 0x2A4A33, M(0, 8, 0, 1, 1, 1)), part(new THREE.ConeGeometry(3.1, 9, 7), 0x325A3C, M(0, 14, 0, 1, 1, 1)), part(new THREE.ConeGeometry(2, 6, 7), 0x3A6645, M(0, 19, 0, 1, 1, 1)), part(new THREE.CylinderGeometry(0.5, 0.7, 5, 5), 0x4A3322, M(0, 2.5, 0, 1, 1, 1))]);
        var LP = [], t2 = 0, wantP = small ? 2800 : 5200;
        while (LP.length < wantP && t2++ < wantP * 8){ var pk2 = pick(0.6), px = pk2[0], pz = pk2[1];
          if (clearance(px, pz) < 40 || nearCamp(px, pz, 80)) continue; var py = fn(px, pz);
          var tl2 = sstep(48, 226, py + fbm(px * 0.01, pz * 0.01, 2) * 40); if (R() < Math.pow(tl2, 0.75) || slope(px, pz) > 0.95) continue;
          var sh2 = 0.85 + R() * 0.3; LP.push({ x: px, y: py - 1, z: pz, ry: R() * 6.28, s: (1 + R() * 1.4) * nearScale(px, pz) * lerp(1, 0.42, tl2), t: [sh2 * 0.95, sh2, sh2] }); }
        if (small){ half(LP).forEach(function(l, n){ cards(fields, n, 26, 13, l, 9000); }); shades(fields, pine, LP); strips(fields, tuftGeo(0x4A5A36, 0x8E9C68, 3), grassMat, meadow(6000, 150), 520, true); }
        else { /* v7 flora */
          var nP = near(LP, clearance, 300, 2600); half(LP).forEach(function(l, n){ cards(fields, n, 26, 13, l, 9000); }); shades(fields, pine, nP[0]);
          var LG2 = [], tg2 = 0; while (LG2.length < 24000 && tg2++ < 110000){ var zg2 = lerp(700, -4000, R()), xg2 = pathXAt(zg2) + (R() + R() - 1) * 210, yg2 = fn(xg2, zg2); if (yg2 > 118 || slope(xg2, zg2) > 0.9 || seatNear(xg2, zg2)) continue; var sg2 = 0.8 + R() * 0.45, fl2 = R(); LG2.push({ x: xg2, y: yg2 - 0.3, z: zg2, ry: R() * 6.28, s: 0.6 + R() * 1, t: fl2 < 0.05 ? [2.4, 2.1, 0.9] : fl2 < 0.09 ? [2.3, 1.6, 2.7] : [sg2, sg2, sg2 * 0.9] }); }
          strips(fields, tuftGeo(0x4A5A36, 0x8E9C68, 3), grassMat, LG2, 620, true); }
        var eagleTex = sheet(8, 128, 64, drawEagle);
        for (var e2 = 0; e2 < 2; e2++){ var eg = animal(eagleTex, 26, 13, 0, ZP, { kind: 'eagle', r: 170 + e2 * 90, sp: 0.16 - e2 * 0.05, a0: e2 * 2.4, hy: 70 + e2 * 60 }); eg.material.depthWrite = false; eg.center.set(0.5, 0.5); group.add(eg); anim.push(eg); }
        var ibexTex = sheet(1, 96, 80, drawIbex);
        [[0.4, 62], [0.42, -70], [0.43, 44], [0.6, -58]].forEach(function(b){ var P1 = pathAt(b[0]); var ib = animal(ibexTex, 9, 7.5, P1[0] + b[1], P1[1] - 40, { kind: 'still', flip: b[1] < 0 }); group.add(ib); anim.push(ib); });
        var hut = merge([part(new THREE.BoxGeometry(18, 10, 14), 0x75614E, M(0, 5, 0, 1, 1, 1)), part(new THREE.CylinderGeometry(12.5, 12.5, 20, 3, 1), 0x3B2F2B, M(0, 12.5, 0, 1, 0.55, 1, 0, 0, Math.PI / 2)), part(new THREE.BoxGeometry(2.4, 7, 2.4), 0x5A4A42, M(5, 15, 3, 1, 1, 1)), part(new THREE.BoxGeometry(3, 3, 0.4), 0xFFC66A, M(-4, 5, 7.2, 1, 1, 1)), part(new THREE.BoxGeometry(3, 3, 0.4), 0xFFC66A, M(4, 5, 7.2, 1, 1, 1))]);
        var hm = new THREE.Mesh(hut, decoMat); hm.castShadow = true; hm.rotation.y = -0.35; group.add(hm); D.hut = [SEAT.morning[0] + 44, SEAT.morning[1] - 30]; D.snap.push([hm, D.hut[0], D.hut[1], -2]);
        fires.push(fireAt(group, SEAT.morning[0], fn(SEAT.morning[0], SEAT.morning[1]), SEAT.morning[1]));
        D.smoke = []; for (var s2 = 0; s2 < 7; s2++){ var sm = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xDDE3EC, transparent: true, depthWrite: false, opacity: 0.4 })); sm.userData = { o: s2 / 7 }; group.add(sm); D.smoke.push(sm); }
      }
      if (name === 'dusk'){
        var rock = merge([part(new THREE.DodecahedronGeometry(1, 0), 0x8A4028, M(0, 0.4, 0, 1, 0.7, 1))]);
        var LR = [], t3 = 0, wantR = small ? 900 : 2600;
        while (LR.length < wantR && t3++ < wantR * 8){ var pk3 = pick(0.5), rx = pk3[0], rz = pk3[1];
          if (clearance(rx, rz) < 30 || nearCamp(rx, rz, 110)) continue; var ry = fn(rx, rz), zone = sstep(ZP - 950, ZP - 150, rz);
          if (R() > 0.2 + zone * 0.8 && ry < 70) continue; if (slope(rx, rz) > 1.3) continue; var sh3 = 0.8 + R() * 0.35;
          LR.push({ x: rx, y: ry - 0.5, z: rz, ry: R() * 6.28, rx: R(), rz: R(), s: 0.8 + Math.pow(R(), 3.2) * 11, sy: 0.7 + R() * 0.5, t: [sh3 * 0.60, sh3 * 0.40, sh3 * 0.29] }); }
        if (small) strips(fields, boulderGeo(7, 1), stoneM, LR, 3000);
        else { /* v7 flora: weathered stones near the trail, and dry desert grass */
          var nR = near(LR, clearance, 260, 900), hA = nR[0].filter(function(it, n){ return n % 2; }), hB = nR[0].filter(function(it, n){ return !(n % 2); });
          strips(fields, boulderGeo(3, 5), stoneM, hA, 9000); strips(fields, boulderGeo(11, 5), stoneM, hB, 9000); strips(fields, boulderGeo(7, 2), stoneM, nR[1], 9000);
          var LG3 = [], tg3 = 0; while (LG3.length < 5200 && tg3++ < 40000){ var zg3 = lerp(700, -4000, R()), xg3 = pathXAt(zg3) + (R() + R() - 1) * 240; if (fbm(xg3 * 0.012, zg3 * 0.012, 2) < 0.02 || slope(xg3, zg3) > 0.7 || seatNear(xg3, zg3) || Math.hypot(xg3 - CAMP.x, zg3 - CAMP.z) < 78) continue; var yg3 = fn(xg3, zg3); if (yg3 > 90) continue; var sg3 = 0.8 + R() * 0.4; LG3.push({ x: xg3, y: yg3 - 0.3, z: zg3, ry: R() * 6.28, s: 0.6 + R() * 1.1, t: [sg3, sg3 * 0.95, sg3 * 0.8] }); }
          strips(fields, tuftGeo(0xA8743F, 0xE0B878, 3), grassMat, LG3, 620, true); }
        /* v10: a watered valley. Date palms crowd the spring and follow the dry river, umbrella thorns stand on the flats, tamarisk and grass fill in */
        var palmS = merge([part(new THREE.CylinderGeometry(0.4, 0.7, 19, 5), 0x6B4A2C, M(0, 9.5, 0, 1, 1, 1)), part(new THREE.SphereGeometry(6.4, 7, 4), 0x3A6A30, M(0, 20, 0, 1, 0.5, 1))]);
        var acacS = merge([part(new THREE.CylinderGeometry(0.4, 0.8, 11, 5), 0x6B4A2C, M(0, 5.5, 0, 1, 1, 1)), part(new THREE.SphereGeometry(8.6, 8, 3), 0x3A6A30, M(0, 12.4, 0, 1, 0.14, 1))]);
        var LPm = [], LAc = [], LBu = [], LGr = [], LTs = [], LDm = [], few = small ? 0.5 : 1, SPR = [92, 170];
        function wetD(x, z){ var a = x - SPR[0], b = (z - SPR[1]) * 1.3, an = Math.atan2(b, a); return Math.hypot(a, b) + 10 * Math.sin(an * 2 + 0.8) + 6 * Math.sin(an * 3 + 2.1); }
        var CP = []; for (var cq = 0; cq <= 60; cq++) CP.push(pathAt(cq / 60 * 0.42)); function onCam(x, z, r){ for (var q = 0; q < CP.length; q++){ var a = CP[q][0] - x, b = CP[q][1] - z; if (a * a + b * b < r * r) return true; } return false; }
        function dryAt(z, y){ return Math.max(z > -1765 ? sstep(-60, -1480, z) : sstep(-3560, -2150, z), sstep(28, 250, y)); }
        /* keep: how far up a plant can still hold on. 0 stays by the water, 1 goes to the foot of the wall and onto its ledges */
        function sow(list, x, z, s0, mxS, clr, hue, keep){ if (clr >= 24 && onCam(x, z, 56)) return false; if (wetD(x, z) < 80 || clearance(x, z) < clr || nearCamp(x, z, 66) || slope(x, z) > mxS) return false; var y = fn(x, z), d = dryAt(z, y); keep = keep || 0; if (R() > Math.pow(1 - d, lerp(2.6, 1.05, keep)) + keep * keep * 0.15 * (1 - sstep(300, 420, y))) return false;
          var v = 0.82 + R() * 0.34, h = hue || [1, 1, 0.95], g = 1 - d * 0.5; list.push({ x: x, y: y - 0.4, z: z, ry: R() * 6.28, s: s0 * lerp(1, 0.52, d), sy: 0.86 + R() * 0.3, t: [v * h[0] * lerp(1.22, 1.55, d), v * h[1] * lerp(1.14, 1.18, d), v * h[2] * lerp(0.92, 0.70, d)] }); return true; }
        var n10, a10, r10, gz, side;
        for (n10 = 0; n10 < 74 * few; n10++){ a10 = R() * 6.28; r10 = 84 + Math.pow(R(), 1.6) * 105; sow(LPm, SPR[0] + Math.cos(a10) * r10, SPR[1] + Math.sin(a10) * r10 * 0.8, 0.75 + R() * 0.75, 0.6, 26); }
        for (gz = 470, side = 1; gz > -1240; gz -= 105 + R() * 60, side = -side){ var gx = pathXAt(gz) + side * (58 + R() * 150), gn = (5 + R() * 11) * few; for (n10 = 0; n10 < gn; n10++) sow(LPm, gx + (R() + R() - 1) * 52, gz + (R() + R() - 1) * 52, 0.7 + R() * 0.8, 0.55, 50); }
        for (n10 = 0; n10 < 62 * few; n10++){ a10 = R() * 6.28; r10 = 72 + R() * 85; var pmx = CAMP.x + Math.cos(a10) * r10, pmz = CAMP.z + Math.sin(a10) * r10; if (pmz > CAMP.z + 24 && Math.abs(pmx - CAMP.x) < 130) continue; sow(LPm, pmx, pmz, 0.75 + R() * 0.7, 0.6, 0); }
        for (n10 = 0; n10 < 620 * few; n10++){ gz = lerp(640, -1640, R()); sow(LAc, pathXAt(gz) + (R() < 0.5 ? -1 : 1) * (52 + Math.pow(R(), 1.35) * 760), gz, 0.75 + R() * 0.95, 0.42, 40, null, 0.35); }
        for (n10 = 0; n10 < 260 * few; n10++){ gz = lerp(-2050, -4300, R()); sow(LAc, pathXAt(gz) + (R() < 0.5 ? -1 : 1) * (70 + R() * 900), gz, 0.7 + R() * 0.9, 0.42, 48, null, 0.35); }
        for (n10 = 0; n10 < 2300 * few; n10++){ gz = lerp(700, -1700, R()); sow(LBu, pathXAt(gz) + (R() < 0.5 ? -1 : 1) * (16 + Math.pow(R(), 1.7) * 640), gz, 0.45 + Math.pow(R(), 2) * 1.6, 0.8, 13, [1.0, 0.98, 0.8], 0.8); }
        for (n10 = 0; n10 < 900 * few; n10++){ gz = lerp(-1950, -4300, R()); sow(LBu, pathXAt(gz) + (R() < 0.5 ? -1 : 1) * (22 + R() * 700), gz, 0.45 + Math.pow(R(), 2) * 1.3, 0.8, 16, [1.05, 0.95, 0.72], 0.8); }
        for (n10 = 0; n10 < 150 * few; n10++){ a10 = R() * 6.28; r10 = 80 + R() * 40; sow(LBu, SPR[0] + Math.cos(a10) * r10, SPR[1] + Math.sin(a10) * r10 * 0.8, 0.5 + R() * 0.7, 0.8, 12); }
        for (n10 = 0; n10 < 5200 * few; n10++){ if (n10 % 3){ a10 = R() * 6.28; r10 = 78 + Math.pow(R(), 1.5) * 150; sow(LGr, SPR[0] + Math.cos(a10) * r10, SPR[1] + Math.sin(a10) * r10 * 0.8, 0.9 + R() * 1.5, 0.8, 4); } else { gz = lerp(620, -1680, R()); sow(LGr, pathXAt(gz) + (R() + R() - 1) * 260, gz, 0.8 + R() * 1.2, 0.9, 4, null, 1); } }
        /* doum palms, the ones that fork: a few at the spring, more along the dry river than the date palms dare */
        for (n10 = 0; n10 < 170 * few; n10++){ gz = lerp(560, -1420, R()); sow(LDm, pathXAt(gz) + (R() < 0.5 ? -1 : 1) * (54 + Math.pow(R(), 1.4) * 420), gz, 0.8 + R() * 0.7, 0.45, 50, null, 0.3); }
        for (n10 = 0; n10 < 60 * few; n10++){ gz = lerp(-2700, -4200, R()); sow(LDm, pathXAt(gz) + (R() < 0.5 ? -1 : 1) * (70 + R() * 420), gz, 0.8 + R() * 0.7, 0.45, 48, null, 0.3); }
        /* desert grass goes highest: over the flats, up the fallen rock and onto the first ledges */
        for (n10 = 0; n10 < 3700 * few; n10++){ gz = R() < 0.72 ? lerp(700, -1740, R()) : lerp(-1900, -4300, R()); sow(LTs, pathXAt(gz) + (R() < 0.5 ? -1 : 1) * (9 + Math.pow(R(), 1.9) * 620), gz, 0.5 + Math.pow(R(), 1.6) * 1.1, 1.15, 7, null, 1); }
        cards(fields, 3, 27, 15.5, LPm, 9000); cards(fields, 4, 15, 21, LAc, 9000); cards(fields, 5, 5, 6.6, LBu, 1400); cards(fields, 6, 4.2, 4.6, LTs, 800); cards(fields, 7, 21, 19, LDm, 9000);
        strips(fields, tuftGeo(0x54622A, 0xA9A650, 5), grassMat, LGr, 700, true);
        if (!small){ shades(fields, palmS, LPm); shades(fields, acacS, LAc); shades(fields, acacS, LDm); }
        /* v11: a roped party goes up the great wall as you scroll, and two pairs climb the spires on their own time.
           A route is a line drawn on the rock: for every height, step back from the front until there is stone. */
        function wall(pts, z0, z1){ var L = [], n = 130, k, q = 0, zp = z0; for (k = 0; k <= n; k++){ var y = lerp(pts[0][1], pts[pts.length - 1][1], k / n); while (q < pts.length - 2 && y > pts[q + 1][1]) q++; var x = lerp(pts[q][0], pts[q + 1][0], clamp((y - pts[q][1]) / (pts[q + 1][1] - pts[q][1]), 0, 1)) + Math.sin(k * 0.21) * 3, z = z0; while (z > z1 && fn(x, z) < y) z -= 2; zp = lerp(zp, z, k ? 0.6 : 1); L.push(new THREE.Vector3(x, y, Math.max(z, zp) + 3.4)); } return L; }
        function party(route, cols, o){ var geo = new THREE.BufferGeometry().setFromPoints(route), line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xF6DFAE, transparent: true, opacity: 0.75, fog: false })); line.frustumCulled = false; group.add(line);
          return { r: route, line: line, o: o, m: cols.map(function(c, q){ var a = animal(sheet(8, 56, 84, drawRoped(c)), 6, 9, 0, 0, { kind: 'roped', ph: q * 2.3 }); a.center.set(0.5, 0.3); group.add(a); return a; }) }; }
        D.wall = [party(wall([[-64, 54], [-72, 330], [-84, 470], [-50, 640], [-26, 800], [-10, T[name].peak.h + 1]], -1380, -1764), ['#FF5A36', '#FFC83D', '#3FA0F0'], { u: 1 })];
        var camelTex = sheet(8, 160, 120, function(g, ph){ drawCamel(g, ph, false); }), riderTex = sheet(8, 160, 120, function(g, ph){ drawCamel(g, ph, true); });
        for (var cm2 = 0; cm2 < 6; cm2++){ var cl2 = animal(cm2 === 0 ? riderTex : camelTex, 22, 16.5, -660 + cm2 * 46, -2960 - cm2 * 6, { kind: 'caravan', vx: 5.5, x0: -700, x1: 700, rate: 0.95, ph: cm2 * 0.7 }); group.add(cl2); anim.push(cl2); }
        var foxTex = sheet(8, 96, 64, drawFox); var fox = animal(foxTex, 7, 4.7, CAMP.x - 200, CAMP.z + 60, { kind: 'fox', next: 4, run: 0 }); fox.visible = false; group.add(fox); anim.push(fox);
        for (var rc2 = 0; rc2 < 3; rc2++){ var rest = animal(camelTex, 18, 13.5, CAMP.x + 52 + rc2 * 20, CAMP.z + 74 - rc2 * 9, { kind: 'still', frame: 2 + rc2 * 2 }); group.add(rest); anim.push(rest); }
        var btent = (function(){ /* v9: woven cloth sagging between three poles, open to the fire */
          var P9 = [], C9 = [], nx9 = 24, nz9 = 10, cA = col(0xA8764E), cB = col(0x5A3626), c9 = new THREE.Color(); function yT(a, b){ var pk9 = Math.max(0, 1 - Math.abs(((a * 3) % 1) - 0.5) * 2), rg = 1 - Math.abs(b * 2 - 1); return 1.6 + rg * (6.2 + pk9 * 3.2) - Math.pow(Math.abs(a * 2 - 1), 6) * 2.5; }
          function pt(i9, j9){ var a = i9 / nx9, b = j9 / nz9; return [(a - 0.5) * 38, yT(a, b), (b - 0.5) * 20]; }
          for (var i9 = 0; i9 < nx9; i9++) for (var j9 = 0; j9 < nz9; j9++){ var q9 = [pt(i9, j9), pt(i9, j9 + 1), pt(i9 + 1, j9 + 1), pt(i9, j9), pt(i9 + 1, j9 + 1), pt(i9 + 1, j9)]; c9.copy(j9 % 4 === 1 ? cA : cB); q9.forEach(function(v){ P9.push(v[0], v[1], v[2]); C9.push(c9.r, c9.g, c9.b); }); }
          for (var w9 = 0; w9 < nx9; w9++){ var wa = pt(w9, 0), wb = pt(w9 + 1, 0); [[wa[0], 0, wa[2]], wb, wa, [wa[0], 0, wa[2]], [wb[0], 0, wb[2]], wb].forEach(function(v){ P9.push(v[0], v[1], v[2]); C9.push(0.42, 0.27, 0.18); }); }
          var g9 = new THREE.BufferGeometry(); g9.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P9), 3)); g9.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C9), 3)); g9.computeVertexNormals(); return g9; })();
        var bt = new THREE.Mesh(btent, decoMat2); bt.castShadow = true; group.add(bt); bt.rotation.y = 0.45; D.snap.push([bt, SEAT.dusk[0] - 40, SEAT.dusk[1] - 6, 0]);
        fires.push(fireAt(group, SEAT.dusk[0], fn(SEAT.dusk[0], SEAT.dusk[1]), SEAT.dusk[1]));
      }
      fields.forEach(function(F){ group.add(F.mesh); });
      D.snap.forEach(function(s3){ s3[0].position.set(s3[1], fn(s3[1], s3[2]) + s3[3], s3[2]); });
      TH[name] = D; return D;
    }

    /* ---------- year signposts along the way up ---------- */
    function signTex(year){ return canvasTex(160, 200, function(g){ g.fillStyle = '#4A301C'; g.fillRect(72, 58, 16, 142); g.fillStyle = '#3A2414'; g.fillRect(84, 58, 4, 142);
      g.fillStyle = '#C99A5E'; g.beginPath(); g.moveTo(12, 22); g.lineTo(128, 22); g.lineTo(150, 50); g.lineTo(128, 78); g.lineTo(12, 78); g.closePath(); g.fill();
      g.strokeStyle = '#6A4526'; g.lineWidth = 5; g.stroke(); g.strokeStyle = 'rgba(106,69,38,.35)'; g.lineWidth = 1.5; for (var l = 0; l < 4; l++){ g.beginPath(); g.moveTo(18, 34 + l * 12); g.bezierCurveTo(60, 30 + l * 12, 90, 40 + l * 12, 124, 34 + l * 12); g.stroke(); }
      g.fillStyle = '#2E1A0C'; g.font = '700 42px "Zilla Slab", Rockwell, Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(year, 72, 52); }); }
    /* v6 life: three climbers ahead of you on the trail, seen from behind. Each keeps its own pace, so they walk
       instead of sliding with the scroll: they stride when you move, stand when you stop, wait at the top, and end the
       day standing round the camp fire. */
    /* on the wall, seen from behind: one hand and the other foot reach up while the opposite pair holds */
    function drawRoped(c){ return function(g, ph){ var a = Math.sin(ph), l = Math.max(0, a), r = Math.max(0, -a), bob = Math.abs(a) * 2.2; g.save(); g.translate(28, 46 - bob); g.lineCap = 'round'; g.lineJoin = 'round';
      function limb(p, w, k){ g.strokeStyle = k; g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[2], p[3]); g.lineTo(p[4], p[5]); g.stroke(); }
      limb([-4, 8, -12 - l * 2, 13 - l * 7, -9, 25 - l * 9], 5.6, '#2A211C'); limb([4, 8, 12 + r * 2, 13 - r * 7, 9, 25 - r * 9], 5.6, '#2A211C');
      g.fillStyle = '#F2EBDD'; g.beginPath(); g.ellipse(-9, 27 - l * 9, 4, 2.6, 0, 0, 6.29); g.ellipse(9, 27 - r * 9, 4, 2.6, 0, 0, 6.29); g.fill();
      limb([-7, -12, -14, -19 - r * 4, -11, -29 - r * 9], 4.8, c); limb([7, -12, 14, -19 - l * 4, 11, -29 - l * 9], 4.8, c);
      g.fillStyle = '#D9A27C'; g.beginPath(); g.arc(-11, -31 - r * 9, 2.6, 0, 6.29); g.arc(11, -31 - l * 9, 2.6, 0, 6.29); g.fill();
      g.fillStyle = c; g.beginPath(); g.moveTo(-9.5, -14); g.quadraticCurveTo(0, -18, 9.5, -14); g.lineTo(7, 9); g.lineTo(-7, 9); g.closePath(); g.fill();
      g.strokeStyle = '#20160F'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(-7.4, 6); g.lineTo(7.4, 6); g.stroke(); g.fillStyle = '#3A2A20'; g.fillRect(-4.6, -11, 9.2, 12);
      g.strokeStyle = '#F6DFAE'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(1, 6); g.lineTo(2, 38); g.stroke();
      g.fillStyle = '#F7F2E6'; g.beginPath(); g.arc(0, -21, 6, 0, 6.29); g.fill(); g.fillStyle = c; g.fillRect(-6, -21.6, 12, 2.4); g.restore(); }; }
    function stepWall(dt2){ var D5 = TH.dusk; if (!D5 || !D5.wall || !D5.group.visible) return;
      D5.wall.forEach(function(w, wi){ var o = w.o, N = w.r.length - 1, on = 1, lead; if (o.u){ var goal = clamp((u - 0.1) / 0.375, 0, 1); o.p = o.p === undefined || Math.abs(goal - o.p) > 0.3 ? goal : lerp(o.p, goal, Math.min(1, dt2 * 2.2)); lead = o.p * 0.93 + 0.07 + Math.sin(time * 0.35) * 0.0025; on = sstep(0.04, 0.09, u) * (1 - sstep(0.487, 0.5, u)); } else { o.t = (o.t + dt2 * o.sp) % 1.25; lead = Math.min(1, o.t + 0.06); on = sstep(0, 0.03, o.t) * (1 - sstep(1.16, 1.24, o.t)); }
        w.m.forEach(function(a, q){ var f = clamp(lead - q * (o.u ? 0.042 : 0.075), 0, 1) * N, i0 = Math.min(N - 1, Math.floor(f)), A = w.r[i0], B = w.r[i0 + 1], k = f - i0, ud = a.userData; a.position.set(lerp(A.x, B.x, k), lerp(A.y, B.y, k), lerp(A.z, B.z, k)); var mv = Math.abs(f - (ud.f === undefined ? f : ud.f)); ud.f = f; ud.ph += Math.min(mv * (o.u ? 2.4 : 5), dt2 * 9); setFrame(a, ud.ph * 8 / 6.283);
          var d = a.position.distanceTo(cam.position), h = clamp(d * 0.036, 10, 34); a.scale.set(h * 56 / 84, h, 1); a.material.opacity = on; a.visible = on > 0.3; });
        w.line.geometry.setDrawRange(0, Math.max(2, Math.floor(clamp(lead, 0, 1) * N) + 1)); w.line.material.opacity = 0.7 * on; w.line.visible = on > 0.05; }); }
    function drawWalker(jacket){ return function(g, ph, f){ var sw2 = Math.sin(ph), bob = Math.abs(Math.cos(ph)) * 1.2, sx = sw2 * 0.8;
      g.save(); g.translate(sx, 0); g.lineCap = 'round'; g.lineJoin = 'round';
      g.strokeStyle = '#17120F'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(10, 38 - bob + sw2 * 3); g.lineTo(8, 69); g.moveTo(38, 38 - bob - sw2 * 3); g.lineTo(40, 69); g.stroke();
      g.strokeStyle = '#1B1512'; g.lineWidth = 5.6; g.beginPath(); g.moveTo(20.5, 44 - bob); g.lineTo(20, 68 - Math.max(0, sw2) * 5); g.moveTo(27.5, 44 - bob); g.lineTo(28, 68 - Math.max(0, -sw2) * 5); g.stroke();
      g.strokeStyle = jacket; g.lineWidth = 4.6; g.beginPath(); g.moveTo(16, 22 - bob); g.lineTo(10.5, 37 - bob + sw2 * 3); g.moveTo(32, 22 - bob); g.lineTo(37.5, 37 - bob - sw2 * 3); g.stroke();
      g.fillStyle = jacket; g.beginPath(); g.moveTo(15, 19 - bob); g.quadraticCurveTo(24, 15 - bob, 33, 19 - bob); g.lineTo(32, 46 - bob); g.lineTo(16, 46 - bob); g.closePath(); g.fill();
      g.fillStyle = '#2A211B'; g.beginPath(); g.moveTo(17.5, 20 - bob); g.lineTo(30.5, 20 - bob); g.lineTo(31, 40 - bob); g.lineTo(17, 40 - bob); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(19, 24 - bob, 10, 2);
      g.fillStyle = '#17120F'; g.beginPath(); g.arc(24, 10.5 - bob, 5.8, 0, 6.29); g.fill();
      g.fillStyle = jacket; g.beginPath(); g.arc(24, 9 - bob, 5.8, Math.PI, 0); g.fill(); g.restore(); }; }
    var CLIMB = ['#E4572E', '#F2C14E', '#3A86C8'].map(function(c0, q){ var cs = animal(sheet(8, 48, 72, drawWalker(c0)), 6, 9, 0, 0, { kind: 'climber', lead: 0.034 + q * 0.006, ph: q * 2.1, side: (q - 1) * 7, uc: -1, sx: (q - 1) * 10, sz: q === 1 ? 11 : 4, y: null }); scene.add(cs); return cs; });
    function trailAt(uu, pk0, out){ var P3 = pathAt(uu), s3 = 1 - sstep(0, 0.1, Math.abs(uu - 0.5)); out[0] = lerp(P3[0], pk0.x, s3); out[1] = lerp(P3[1], pk0.z + 40, s3); return out; }
    var CL_T = [0, 0];
    function stepClimbers(pk0, dt2){
      var seat = SEAT[cur] || SEAT.dusk;
      CLIMB.forEach(function(cs){ var ud = cs.userData, up = u <= 0.54, want = up ? Math.min(0.5, u + ud.lead) : u + ud.lead, d = want - ud.uc, moved = 0;
        if (ud.uc < 0 || Math.abs(d) > 0.045){ ud.uc = want; ud.y = null; ud.f = 0; } else { var stp = clamp(d, -dt2 * 0.014, dt2 * 0.014); ud.uc += stp; moved = Math.abs(stp); }
        ud.f = Math.min(1, (ud.f || 0) + dt2 * 1.6);
        var atTop = up && ud.uc >= 0.4995;
        trailAt(Math.min(1, ud.uc), pk0, CL_T); var x = CL_T[0], z = CL_T[1];
        if (up){ var st = sstep(0.47, 0.5, ud.uc); x = lerp(x, pk0.x + ud.side, st); z = lerp(z, pk0.z - 4, st); }
        else { var en = sstep(0.95, 1 + ud.lead - 0.004, ud.uc); x = lerp(x, seat[0] + ud.sx, en); z = lerp(z, seat[1] + ud.sz, en); }
        if (moved > 0.000002) ud.ph += Math.min(moved * 2600, dt2 * 13); setFrame(cs, moved > 0.000002 && !atTop ? ud.ph * 8 / 6.283 : 0);
        var gy = groundAt(x, z) - 0.3; ud.y = ud.y === null ? gy : lerp(ud.y, gy, Math.min(1, dt2 * 10));
        cs.position.set(x, ud.y, z); cs.material.opacity = (up ? 1 - sstep(0.515, 0.54, u) : sstep(0.56, 0.6, u)) * ud.f; cs.visible = cs.material.opacity > 0.3; }); }
    /* v5 life: a flock crossing the sky ahead of you, by day and at dusk */
    var birdTex = sheet(8, 128, 64, drawEagle), BIRDS = [], birdW = 0;
    for (var bq = 0; bq < (small ? 7 : 11); bq++){ var bs = animal(birdTex, 9, 4.5, 0, 0, { kind: 'bird', row: Math.ceil(bq / 2), sd: bq % 2 ? 1 : -1, o: bq * 1.37 }); bs.material.depthWrite = false; bs.material.alphaTest = 0.05; bs.center.set(0.5, 0.5); scene.add(bs); BIRDS.push(bs); }
    function stepBirds(dt2){ birdW += ((cur === 'night' ? 0 : 1) - birdW) * Math.min(1, dt2 * 1.2); if (birdW < 0.02){ if (BIRDS[0].visible) BIRDS.forEach(function(b0){ b0.visible = false; }); return; }
      var a = time * 0.11, ca = Math.cos(a), sa = Math.sin(a), cx = cgx + ca * 380, cz = cgz - 430 + sa * 250, cy = cam.position.y + 36 + Math.sin(time * 0.23) * 18;
      var tx = -sa * 380, tz = ca * 250, tl = Math.sqrt(tx * tx + tz * tz) || 1; tx /= tl; tz /= tl; var face = (tx * camRight.x + tz * camRight.z) < 0 ? -1 : 1;
      BIRDS.forEach(function(b0){ var ud = b0.userData; b0.visible = true;
        b0.position.set(cx - tx * ud.row * 10 - tz * ud.sd * ud.row * 7.5, cy + Math.sin(time * 1.7 + ud.o) * 1.6 - ud.row * 0.8, cz - tz * ud.row * 10 + tx * ud.sd * ud.row * 7.5);
        b0.material.map.repeat.x = face / 8; setFrame(b0, Math.sin(time * 0.5 + ud.o) > 0.55 ? 2 : time * 11 + ud.o * 3); b0.material.opacity = birdW; }); }

    var SIGNS = SIGNDEF.map(function(sg0, q){
      var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTex(sg0[1]), transparent: true, alphaTest: 0.4 })); s.center.set(0.5, 0.02); s.scale.set(20, 25, 1);
      s.userData = { x: SIGNPOS[q][0], z: SIGNPOS[q][1] }; scene.add(s); return s; });

    /* ---------- the summit flag: planted the first time you reach the top ----------
       It drops onto the peak, bites into the ground, wobbles upright and unfurls. The cloth
       carries the theme's emblem (moon, snowflake or sun), the same one pressed into the seal. */
    var FL = { h: 14, cw: 10.5, ch: 6.2, dx: 0, dz: 0, ry: -0.42, s: 0.62 };
    function flagTex(name){ return canvasTex(256, 152, function(g, w, h){
      var C = { night: ['#2B4A8F', '#E4EBFA'], morning: ['#23634A', '#FFFFFF'], dusk: ['#B3302A', '#F7D48C'] }[name];
      g.fillStyle = C[0]; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(0, 0, w, 9); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(0, h - 9, w, 9);
      g.save(); g.translate(w * 0.5, h * 0.5); g.fillStyle = C[1]; g.strokeStyle = C[1]; g.lineCap = 'round'; g.lineWidth = 8;
      if (name === 'night'){ g.beginPath(); g.arc(0, 0, 40, 0, Math.PI * 2); g.fill(); g.fillStyle = C[0]; g.beginPath(); g.arc(17, -14, 34, 0, Math.PI * 2); g.fill(); }
      else if (name === 'morning'){ for (var i = 0; i < 6; i++){ g.save(); g.rotate(i * Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -44); g.moveTo(0, -27); g.lineTo(-12, -38); g.moveTo(0, -27); g.lineTo(12, -38); g.stroke(); g.restore(); } }
      else { g.beginPath(); g.arc(0, 0, 18, 0, Math.PI * 2); g.fill(); for (var j = 0; j < 12; j++){ g.save(); g.rotate(j * Math.PI / 6); g.beginPath(); g.moveTo(0, -28); g.lineTo(0, -44); g.stroke(); g.restore(); } }
      g.restore(); }); }
    var FLT = {}; THEMES.forEach(function(n){ FLT[n] = flagTex(n); });
    var flag = new THREE.Group(); flag.visible = false; scene.add(flag);
    var poleMat = new THREE.MeshStandardMaterial({ color: 0xD8DCE3, metalness: 0.5, roughness: 0.35, emissive: 0x202328 });
    var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, FL.h, 6), poleMat); pole.position.y = FL.h / 2; pole.castShadow = true; flag.add(pole);
    var knob = new THREE.Mesh(new THREE.SphereGeometry(0.46, 8, 6), poleMat); knob.position.y = FL.h + 0.25; flag.add(knob);
    var clothGeo = new THREE.PlaneGeometry(FL.cw, FL.ch, 16, 6); clothGeo.translate(FL.cw / 2 + 0.25, FL.h - FL.ch / 2 - 0.35, 0);
    var clothBase = Float32Array.from(clothGeo.attributes.position.array);
    var clothMat = new THREE.MeshStandardMaterial({ map: FLT[cur], emissiveMap: FLT[cur], emissive: 0x3A3A3A, side: THREE.DoubleSide, roughness: 0.85, metalness: 0 });
    var cloth = new THREE.Mesh(clothGeo, clothMat); cloth.castShadow = true; flag.add(cloth);
    var FLAG = { on: false, t: 0 };
    function plant(now){ if (FLAG.on) return; FLAG.on = true; FLAG.t = now ? 9 : 0; flag.visible = true; }
    document.addEventListener('summit:reached', function(){ plant(false); });
    function stepFlag(dt, pk, from, tm){
      if (!FLAG.on) return;
      FLAG.t += dt; var ft = FLAG.t, D = 0.55, fx = pk.x + FL.dx, fz = pk.z + FL.dz, gy = groundAt(fx, fz) - 0.6, want = FLT[tm > 0.5 ? cur : from];
      if (clothMat.map !== want){ clothMat.map = want; clothMat.emissiveMap = want; clothMat.needsUpdate = true; }
      var y = gy, spin = 0, rz = 0, rx = 0;
      if (ft < D){ var q = ft / D; y = gy + 44 * (1 - q * q); spin = (1 - q) * Math.PI * 2.2; rz = 0.35 * (1 - q); }
      else { var k = ft - D, dm = Math.exp(-k * 4.2); rz = 0.28 * dm * Math.sin(k * 17); rx = 0.12 * dm * Math.sin(k * 13 + 1); y = gy - 0.8 * dm * Math.max(0, Math.sin(k * 20)); }
      flag.position.set(fx, y, fz); flag.rotation.set(rx, FL.ry + spin, rz); flag.scale.setScalar(FL.s);
      var un = ft < D ? 0.06 : Math.min(1, 0.06 + (ft - D) / 0.75), ue = 1 - Math.pow(1 - un, 3), arr = clothGeo.attributes.position.array, wv = 0.75 + wind * 1.7;
      for (var c = 0; c < arr.length; c += 3){ var bx = clothBase[c] - 0.25, by = clothBase[c + 1], fr = bx / FL.cw;
        arr[c] = 0.25 + bx * ue; arr[c + 1] = by - fr * fr * 0.9 * (1 - wind * 0.6) * ue; arr[c + 2] = Math.sin(bx * 0.95 - time * (5.2 + wind * 3) + by * 0.4) * fr * wv * ue; }
      clothGeo.attributes.position.needsUpdate = true; clothGeo.computeVertexNormals();
    }

    /* ---------- post: heat shimmer, passing through cloud, a soft vignette ---------- */
    function rtW(){ return Math.floor(window.innerWidth * renderer.getPixelRatio()); } function rtH(){ return Math.floor(window.innerHeight * renderer.getPixelRatio()); }
    var rt = gl2 && THREE.WebGLMultisampleRenderTarget ? new THREE.WebGLMultisampleRenderTarget(rtW(), rtH(), { format: THREE.RGBAFormat }) : new THREE.WebGLRenderTarget(rtW(), rtH(), { format: THREE.RGBAFormat });
    if (rt.samples !== undefined) rt.samples = renderer.getPixelRatio() > 1.2 ? 2 : 4;   /* v4 smooth: dense screens need less smoothing */
    /* v7 cinema: light that blooms, shafts that fall from the sun through the ridges, and a colour grade per world.
       Bloom and shafts are worked out at a quarter of the screen size and only then added, so they are cheap.
       FX.tier: 2 all of it, 1 no shafts, 0 grade only (phones, and any machine that needs it). */
    var FX = { tier: small || !gl2 ? 0 : 2, max: small || !gl2 ? 0 : 2 };
    var QUAD = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    var postU0 = new THREE.Vector4(1, 1, 1, 1);
    var postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); fsq.frustumCulled = false; postScene.add(fsq);
    function passMat(U5, fs){ return new THREE.ShaderMaterial({ uniforms: U5, depthTest: false, depthWrite: false, vertexShader: QUAD, fragmentShader: fs }); }
    function lowRT(div){ return new THREE.WebGLRenderTarget(Math.max(8, Math.floor(rtW() / div)), Math.max(8, Math.floor(rtH() / div)), { format: THREE.RGBAFormat, depthBuffer: false, stencilBuffer: false }); }
    var BL = FX.max ? { raw: lowRT(4), a: lowRT(4), b: lowRT(4), c: lowRT(12), d: lowRT(12), sh: lowRT(4) } : null, BLACK = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, THREE.RGBAFormat); BLACK.needsUpdate = true;
    var brightU = { uS: { value: postU0 }, t: { value: rt.texture }, uPx: { value: new THREE.Vector2() }, uTh: { value: 0.7 } }, blurU = { t: { value: null }, uD: { value: new THREE.Vector2() } }, shaftU = { t: { value: null }, uSun: { value: new THREE.Vector2(0.5, 0.5) }, uAsp: { value: 1.6 } };
    var brightM = passMat(brightU, 'uniform sampler2D t; uniform vec2 uPx; uniform float uTh; uniform vec4 uS; varying vec2 vUv; void main(){ vec2 u = min(vUv * uS.xy, uS.zw - uPx); vec3 c = (texture2D(t, u + uPx).rgb + texture2D(t, u - uPx).rgb + texture2D(t, u + vec2(uPx.x, -uPx.y)).rgb + texture2D(t, u + vec2(-uPx.x, uPx.y)).rgb) * 0.25; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(uTh, uTh + 0.3, l), 1.0); }');
    var blurM = passMat(blurU, 'uniform sampler2D t; uniform vec2 uD; varying vec2 vUv; void main(){ vec3 c = texture2D(t, vUv).rgb * 0.227; c += (texture2D(t, vUv + uD * 1.385).rgb + texture2D(t, vUv - uD * 1.385).rgb) * 0.316; c += (texture2D(t, vUv + uD * 3.231).rgb + texture2D(t, vUv - uD * 3.231).rgb) * 0.0705; gl_FragColor = vec4(c, 1.0); }');
    var shaftM = passMat(shaftU, 'uniform sampler2D t; uniform vec2 uSun; uniform float uAsp; varying vec2 vUv; void main(){ vec2 st = (uSun - vUv) * 0.92 / 28.0; float j = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); vec2 p = vUv + st * j; vec3 s = vec3(0.0); float w = 1.0; for (int i = 0; i < 28; i++){ vec2 q = (p - uSun) * vec2(uAsp, 1.0); s += texture2D(t, p).rgb * w * (1.0 - smoothstep(0.02, 0.42, length(q))); p += st; w *= 0.955; } gl_FragColor = vec4(s / 15.0, 1.0); }');
    var postU = { tDiffuse: { value: rt.texture }, tB: { value: BLACK }, tC: { value: BLACK }, tS: { value: BLACK }, uBloom: { value: 0 }, uShaft: { value: 0 }, uShaftCol: { value: new THREE.Color(1, 1, 1) }, uTime: { value: 0 }, uShimmer: { value: 0 }, uWhite: { value: 0 }, uWhiteCol: { value: new THREE.Color(1, 1, 1) }, uVig: { value: 0.35 },
      uLow: { value: new THREE.Color(1, 1, 1) }, uHigh: { value: new THREE.Color(1, 1, 1) }, uCon: { value: 0 }, uSat: { value: 1 }, uS: { value: postU0 }, uX: { value: 0 }, uXC: { value: new THREE.Color() }, uXS: { value: new THREE.Color() }, uGl: { value: 0 }, uDes: { value: 0 }, uQ: { value: new THREE.Vector4() }, uFlat: { value: 0.3 }, uGk: { value: 1 }, uPx: { value: new THREE.Vector2(0.001, 0.001) }, uTx: { value: new THREE.Vector3(0.001, 0.001, 0) }, uInk: BKU.uInk, tN: { value: tC }, uAsp: { value: 1.6 } };
    var finalM = passMat(postU, ['uniform sampler2D tDiffuse, tB, tC, tS; uniform vec3 uTx; uniform float uTime, uShimmer, uWhite, uVig, uBloom, uShaft, uCon, uSat; uniform vec3 uWhiteCol, uShaftCol, uLow, uHigh, uXC, uXS; uniform vec4 uS; uniform float uX, uAsp, uGl, uDes, uFlat, uGk; uniform vec4 uQ; uniform vec2 uPx; uniform vec3 uInk; uniform sampler2D tN; varying vec2 vUv;',
        'float puff(vec2 q, float z, float o){ vec2 p = q * mix(0.40, 0.10, z) + o; p += (texture2D(tN, p * 0.6 + 0.3, 1.5).rg - 0.5) * 0.12; return smoothstep(0.18, 0.82, texture2D(tN, p, 1.5).r) * 0.76 + texture2D(tN, p * 2.9 + 0.2).g * 0.24; }',
        'void main(){ vec2 uv = vUv; float band = uShimmer * smoothstep(0.75, 0.25, uv.y);',
        '  band *= 0.16; uv.x += (sin(uv.y * 160.0 + uTime * 3.2) * 0.0014 + sin(uv.y * 61.0 - uTime * 2.3) * 0.0011) * band; uv.y += cos(uv.x * 130.0 + uTime * 2.6) * 0.0009 * band;',
        '  float sl = 0.0; if (uGl > 0.001){ float tk = floor(uTime * 8.0), rb = floor(uv.y * 26.0), h1 = fract(sin(rb * 12.9898 + tk * 78.233) * 43758.5453), h2 = fract(sin(floor(uv.y * 7.0) * 39.34 + tk * 11.13) * 24634.634); sl = (step(0.72, h1) * (h1 - 0.86) * 0.5 + step(0.6, h2) * (h2 - 0.8) * 0.22) * uGl; uv.x = clamp(uv.x + sl, 0.0, 1.0); }',
        '  vec2 u5 = min(uv * uS.xy, uS.zw); vec3 c = texture2D(tDiffuse, u5).rgb; if (uTx.z > 0.01){ vec3 a5 = texture2D(tDiffuse, vec2(u5.x, min(u5.y + uTx.y, uS.w))).rgb, b5 = texture2D(tDiffuse, vec2(u5.x, max(u5.y - uTx.y, 0.0))).rgb, c5 = texture2D(tDiffuse, vec2(max(u5.x - uTx.x, 0.0), u5.y)).rgb, d5 = texture2D(tDiffuse, vec2(min(u5.x + uTx.x, uS.z), u5.y)).rgb; c = clamp(c + (c - (a5 + b5 + c5 + d5) * 0.25) * uTx.z, min(c, min(min(a5, b5), min(c5, d5))), max(c, max(max(a5, b5), max(c5, d5)))); }',
        '  if (uGl > 0.001){ float ca = 0.006 * uGl + abs(sl) * 0.12; c.r = texture2D(tDiffuse, min(clamp(uv + vec2(ca, 0.0), 0.0, 1.0) * uS.xy, uS.zw)).r; c.b = texture2D(tDiffuse, min(clamp(uv - vec2(ca, 0.0), 0.0, 1.0) * uS.xy, uS.zw)).b; }',
        '  vec3 g = texture2D(tB, uv).rgb * 0.55 + texture2D(tC, uv).rgb * 0.75; g = g * uBloom + texture2D(tS, uv).rgb * uShaftCol * uShaft; c = c + g * (1.0 - c * 0.72);',
        '  float w = uWhite * (0.82 + 0.18 * sin(uv.x * 9.0 + uv.y * 5.0 + uTime * 0.7)); c = mix(c, uWhiteCol, clamp(w, 0.0, 1.0));',
        '  if (uX > 0.001){ vec2 q = (vUv - 0.5) * vec2(uAsp, 1.0); float r = length(q), z1 = fract(uTime * 0.34), z2 = fract(uTime * 0.34 + 0.5), m = abs(z1 * 2.0 - 1.0);',   /* v8: flying through cloud: two sheets of billows rush outward in turn, lit from above */
        '    float n = mix(puff(q, z1, 0.13), puff(q, z2, 0.61), m), nl = mix(puff(q + vec2(0.05, 0.11), z1, 0.13), puff(q + vec2(0.05, 0.11), z2, 0.61), m);',
        '    float k = smoothstep(0.0, 0.8, uX * 2.0 - (1.0 - n) * 0.85 - (0.95 - r) * 0.35 * (1.0 - uX)); k = mix(k, 1.0, smoothstep(0.78, 1.0, uX));',
        '    float li = clamp(0.5 + (n - nl) * 1.9 + (vUv.y - 0.5) * 0.35 + (n - 0.5) * 0.35, 0.0, 1.0); c = mix(c, mix(uXS, uXC, li), k); }',
        '  c = clamp(c, 0.0, 1.0); float l = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(vec3(l), c, uSat * (1.0 - uDes)); c *= mix(mix(uLow, uHigh, smoothstep(0.05, 0.75, l)), vec3(1.0), uDes); c = mix(c, c * c * (3.0 - 2.0 * c), uCon);',
        '  vec2 d = vUv - 0.5; c *= 1.0 - uVig * dot(d, d) * 1.5; if (uQ.x > 0.001){ float st = texture2D(tN, vec2(vUv.x * 1.7, vUv.y * 0.06 + 0.31)).r * 0.62 + texture2D(tN, vec2(vUv.x * 6.1, vUv.y * 0.11)).g * 0.38, fr = vUv.y - (1.32 - uQ.x * 1.75) + (st - 0.5) * 0.62, l2 = dot(c, vec3(0.3, 0.59, 0.11)); vec3 g0 = mix(c, clamp(vec3(l2) + (c - vec3(l2)) * 1.5, 0.0, 1.0) * 0.94, exp(-fr * fr / 0.0012)); g0 = mix(g0, vec3(l2), smoothstep(0.0, 0.045, fr)); g0 = mix(g0, vec3(uFlat) + (g0 - vec3(uFlat)) * 0.52, uQ.y); c = mix(c, g0, uGk); }',
        '  if (uQ.z > 0.001){ vec2 wb = (texture2D(tN, vUv * vec2(4.1, 2.6)).rg - 0.5) * uPx * 3.0; vec2 u0 = vUv + wb; float a0 = texture2D(tDiffuse, min(u0 * uS.xy, uS.zw)).a, a1 = texture2D(tDiffuse, min((u0 + vec2(uPx.x, 0.0)) * uS.xy, uS.zw)).a, a2 = texture2D(tDiffuse, min((u0 - vec2(uPx.x, 0.0)) * uS.xy, uS.zw)).a, a3 = texture2D(tDiffuse, min((u0 + vec2(0.0, uPx.y)) * uS.xy, uS.zw)).a, a4 = texture2D(tDiffuse, min((u0 - vec2(0.0, uPx.y)) * uS.xy, uS.zw)).a;',
        '    float e = abs(a1 + a2 - 2.0 * a0) + abs(a3 + a4 - 2.0 * a0), m = min(a0, min(min(a1, a2), min(a3, a4))), pr = 0.55 + 0.45 * smoothstep(0.35, 0.65, texture2D(tN, vUv * vec2(2.3, 1.5) + 0.4).r), rv = smoothstep(0.0, 0.12, uQ.w * 1.12 - (m * 0.7 + 0.3 * texture2D(tN, vUv * vec2(0.9, 0.5)).g)); c = mix(c, uInk, smoothstep(0.016, 0.045, e) * uQ.z * pr * rv * mix(1.0, 0.45, smoothstep(0.45, 0.85, m))); }',
        '  c += (fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 61.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.016; gl_FragColor = vec4(c, 1.0); }'].join('\n'));
    /* bloom threshold, bloom, shafts, shaft colour, shadows, highlights, contrast, saturation */
    var GRADE = { night: [0.7, 0.62, 0.26, 0xB8CCFF, 0xD2DFFF, 0xFFFBF2, 0.12, 1.0], morning: [0.9, 0.2, 0.32, 0xFFE9C8, 0xE8F0FF, 0xFFFBF2, 0.2, 1.04], dusk: [0.74, 0.34, 0.5, 0xFFB27A, 0xF0E2F4, 0xFFF6E8, 0.16, 1.0] };
    THEMES.forEach(function(n){ var G5 = GRADE[n]; G5[3] = col(G5[3]); G5[4] = col(G5[4]); G5[5] = col(G5[5]); });
    var ndc = new THREE.Vector3();
    function run(mat, to){ fsq.material = mat; renderer.setRenderTarget(to); renderer.render(postScene, postCam); }
    function cinema(from, tm){ var A6 = GRADE[from], B6 = GRADE[cur], m6 = function(k6){ return lerp(A6[k6], B6[k6], tm); };
      postU.uLow.value.copy(A6[4]).lerp(B6[4], tm); postU.uHigh.value.copy(A6[5]).lerp(B6[5], tm); postU.uCon.value = m6(6); postU.uSat.value = m6(7);
      var on = BL && FX.tier > 0; postU.tB.value = on ? BL.a.texture : BLACK; postU.tC.value = on ? BL.c.texture : BLACK; postU.tS.value = BLACK; postU.uBloom.value = on ? m6(1) * BK.glow : 0; postU.uShaft.value = 0;
      if (on){ brightU.uTh.value = m6(0); brightU.uPx.value.set(1 / rt.width, 1 / rt.height); run(brightM, BL.raw);
        blurU.t.value = BL.raw.texture; blurU.uD.value.set(1 / BL.a.width, 0); run(blurM, BL.b); blurU.t.value = BL.b.texture; blurU.uD.value.set(0, 1 / BL.a.height); run(blurM, BL.a);
        blurU.t.value = BL.a.texture; blurU.uD.value.set(1.6 / BL.c.width, 0); run(blurM, BL.d); blurU.t.value = BL.d.texture; blurU.uD.value.set(0, 1.6 / BL.c.height); run(blurM, BL.c);
        var ob6 = ORB[cur]; if (FX.tier > 1 && ob6.visible){ ndc.copy(ob6.position).project(cam); var off = Math.max(Math.abs(ndc.x), Math.abs(ndc.y)), k7 = ndc.z < 1 ? 1 - sstep(1, 1.7, off) : 0; k7 *= ob6.material.opacity * (morph ? Math.abs(tm - 0.5) * 2 : 1);
          if (k7 > 0.01){ shaftU.t.value = BL.raw.texture; shaftU.uSun.value.set(ndc.x * 0.5 + 0.5, ndc.y * 0.5 + 0.5); shaftU.uAsp.value = cam.aspect; run(shaftM, BL.sh); postU.tS.value = BL.sh.texture; postU.uShaft.value = m6(2) * k7 * BK.glow; postU.uShaftCol.value.copy(A6[3]).lerp(B6[3], tm); } } }
      run(finalM, null); }

    /* ---------- scroll, pointer, tilt ---------- */
    var u = 0, uT = 0, pS = 0.62, maxS = 1, lastP = 0, vel = 0, wind = 0, windOff = new THREE.Vector2(), mx = 0, my = 0, cmx = 0, cmy = 0, tiltX = 0, tiltY = 0, dirBias = 0, camYs = null;
    /* v5 scenes: every part of the story gets its own weather, and crossing into it changes the scene over about two seconds.
       fog: how far you can see (x). wx: how much is falling (x). gust: wind that blows even when you stand still.
       light: sun and sky (x). cover: cloud (+/-). flash: lightning (night only). */
    var MOODS = { clear: { fog: 1, wx: 1, gust: 0, light: 1, cover: 0, flash: 0 },
      'command-center': { fog: 1.35, wx: 0.3, gust: 0, light: 1.1, cover: -0.35, flash: 0 },    /* instruments: still, clear air */
      cases: { fog: 0.4, wx: 2.6, gust: 0.42, light: 0.66, cover: 0.5, flash: 1 },               /* the hard problems: a storm */
      work: { fog: 0.6, wx: 0.6, gust: 0.06, light: 0.9, cover: 0.35, flash: 0 },                /* the long climb: through cloud */
      leadership: { fog: 1.5, wx: 0.2, gust: 0, light: 1.18, cover: -0.25, flash: 0 },           /* breaking out above it */
      built: { fog: 1.25, wx: 0.5, gust: 0, light: 1.1, cover: -0.1, flash: 0 },
      story: { fog: 0.85, wx: 0.8, gust: 0.03, light: 0.94, cover: 0.12, flash: 0 },
      skills: { fog: 1.4, wx: 1.5, gust: 0.22, light: 1.05, cover: -0.3, flash: 0 } };            /* thin, windy air under the top */
    var MZ = [], MD = { fog: 1, wx: 1, gust: 0, light: 1, cover: 0, flash: 0 }, LT = { t: 9, next: 2.5 }, moodName = 'clear';
    function moodZones(){ MZ = []; var yy = window.pageYOffset; for (var id in MOODS){ if (id === 'clear') continue; var el = document.getElementById(id); if (!el) continue; var r = el.getBoundingClientRect(); if (r.height < 40) continue; MZ.push([r.top + yy, r.bottom + yy, MOODS[id], id]); } }
    function stepMood(dt2){ var st0 = window.__site, y = SY() + (st0 && st0.geo ? st0.geo().vh : window.innerHeight) * 0.5, tg = MOODS.clear; moodName = 'clear'; if (DR){ tg = MOODS[DR.mood] || MOODS.clear; moodName = DR.mood || 'clear'; } else for (var q = 0; q < MZ.length; q++){ if (y >= MZ[q][0] && y < MZ[q][1]){ tg = MZ[q][2]; moodName = MZ[q][3]; break; } }
      var kk = reduce ? 1 : 1 - Math.exp(-dt2 * 1.5); for (var key in MD) MD[key] += (tg[key] - MD[key]) * kk;
      var fl = 0; if (cur === 'night' && MD.flash > 0.5 && !reduce){ LT.next -= dt2; if (LT.next < 0){ LT.t = 0; LT.next = 2.5 + Math.random() * 5; } }
      if (LT.t < 0.6){ LT.t += dt2; var lt = LT.t; fl = (lt < 0.07 ? 1 : lt < 0.13 ? 0.15 : lt < 0.2 ? 0.75 : Math.max(0, 0.75 * (1 - (lt - 0.2) / 0.4))) * MD.flash; }
      return fl; }
    function measure(){ moodZones(); var sm = document.getElementById('summit'); maxS = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      if (sm){ var r = sm.getBoundingClientRect(); pS = clamp((r.top + window.pageYOffset + r.height / 2 - window.innerHeight / 2) / maxS, 0.15, 0.95); } }
    function SY(){ var s = window.__site; return s && s.geo ? s.geo().y : window.pageYOffset; }   /* v4 smooth: the shared scroll position, so the render loop never forces a page layout */
    function targetU(){ var p = clamp(SY() / maxS, 0, 1); return p <= pS ? 0.5 * p / pS : 0.5 + 0.5 * (p - pS) / (1 - pS); }
    window.addEventListener('scroll', function(){ uT = targetU(); }, { passive: true });
    window.addEventListener('mousemove', function(e){ mx = e.clientX / window.innerWidth * 2 - 1; my = e.clientY / window.innerHeight * 2 - 1; }, { passive: true });
    window.addEventListener('deviceorientation', function(e){ if (e.gamma == null) return; tiltX = clamp(e.gamma / 30, -1, 1); tiltY = clamp((e.beta - 45) / 30, -1, 1); }, { passive: true });
    function resize(){ renderer.setSize(window.innerWidth, window.innerHeight); cam.aspect = window.innerWidth / window.innerHeight; cam.updateProjectionMatrix(); rt.setSize(rtW(), rtH()); if (BL) for (var kB in BL){ var dB = kB === 'c' || kB === 'd' ? 12 : 4; BL[kB].setSize(Math.max(8, Math.floor(rtW() / dB)), Math.max(8, Math.floor(rtH() / dB))); } measure(); uT = targetU(); }
    window.addEventListener('resize', resize); window.addEventListener('load', function(){ measure(); uT = targetU(); });
    /* v4 smooth: was a forced page layout every 2.5 s (a visible hitch mid-scroll). Now only when the page's size really changes. */
    if ('ResizeObserver' in window){ var mT = 0; new ResizeObserver(function(){ clearTimeout(mT); mT = setTimeout(function(){ measure(); uT = targetU(); }, 200); }).observe(document.body); }
    else setInterval(function(){ measure(); uT = targetU(); }, 2500);

    /* ---------- theme changes: a wave that sweeps out from where you stand ---------- */
    var morph = null, cgx = 0, cgz = 0, INST = false, XR = null, waiting = null;
    bindLand();
    var built = {}; built[start] = Promise.resolve();
    function busy(p){ if (GOV){ GOV.busy++; var f = function(){ setTimeout(function(){ GOV.busy--; }, 900); }; p.then(f, f); } return p; }   /* while a world is being made ready, late pictures say nothing about the graphics card */
    function ensure(name){ if (built[name]) return built[name]; return busy(ensure0(name)); }
    function ensure0(name){
      return built[name] = load(name).then(function(pk0){ if (!T[name]) buildGround(name, pk0); if (!TH[name]) buildDeco(name); return precompile(scene, cam, rt); }).then(function(){ warm(name); isUp[name] = 1; }).catch(function(e){ built[name] = null; throw e; }); }
    var isUp = {}; isUp[start] = 1;
    /* v8: show the new world to the graphics card once, off screen, so nothing has to be uploaded in the middle of a change */
    var warmRT = null, warmed = {};
    function warm(name){ if (warmed[name] || name === cur) return; warmed[name] = 1; warmRT = warmRT || new THREE.WebGLRenderTarget(32, 32); var g = TH[name].group, was = g.visible, others = scene.children.filter(function(c){ return c !== g && c.visible && !c.isLight; });
      others.forEach(function(c){ c.visible = false; }); g.visible = true; TH[name].fields.forEach(function(F){ F.mesh.visible = true; }); var sh0 = renderer.shadowMap.needsUpdate; renderer.shadowMap.needsUpdate = false;
      renderer.setRenderTarget(warmRT); renderer.render(scene, cam); renderer.setRenderTarget(null); g.visible = was; others.forEach(function(c){ c.visible = true; }); renderer.shadowMap.needsUpdate = sh0;
      if (renderer.initTexture) ['a', 'b', 's'].forEach(function(k0){ renderer.initTexture(T[name][k0].value); }); }
    function castAll(name, v){ TH[name].fields.forEach(function(F){ if (F.cast === undefined) F.cast = F.mesh.castShadow; F.mesh.castShadow = v && F.cast; }); }
    function finishMorph(){ if (!morph) return; var fr = morph.from, to = morph.to; aH0.array.set(T[to].h); aH0.needsUpdate = true; GU.uMorph.value = 0; morph = null; bindLand();
      if (fr !== to) TH[fr].group.visible = false; TH[to].group.visible = true; [fr, to].forEach(function(nm){ T[nm].gw.w = 0; castAll(nm, true); });
      TH[to].snap.forEach(function(s3){ s3[0].position.y = groundAt(s3[1], s3[2]) + s3[3]; }); renderer.shadowMap.needsUpdate = true; sharpen(to); }
    function startMorph(to){
      if (THEMES.indexOf(to) < 0) return; if (!isUp[to]){ waiting = to; ensure(to).then(function(){ if (waiting === to && root.getAttribute('data-time') === to){ waiting = null; startMorph(to); } }); return; }
      waiting = null; if (morph) finishMorph(); if (to === cur) return;
      var from = cur; cur = to; morph = { from: from, to: to, t: 0, dur: 2.6, max: 7600, band: 1100 }; aH1.array.set(T[to].h); aH1.needsUpdate = true; bindLand();
      if (reduce || INST){ finishMorph(); camYs = null; return; }
      GU.uWave.value.set(cgx, cgz, 0); GU.uMorph.value = 1; T[from].gw.set(cgx, cgz, 0, -1); T[to].gw.set(cgx, cgz, 0, 1); castAll(to, false); TH[to].group.visible = true; wind = 1; }
    function stepMorph(dt){ morph.t = Math.min(1, morph.t + dt / morph.dur); var span = ease(morph.t) * (morph.max + morph.band); GU.uWave.value.z = span; T[morph.from].gw.z = span + 200; T[morph.to].gw.z = span - 240;
      if (morph.t > 0.45 && !morph.sw){ morph.sw = 1; castAll(morph.from, false); castAll(morph.to, true); } if (morph.t >= 1) finishMorph(); }
    document.addEventListener('timechange', function(e){ startMorph(e.detail); });
    /* v8 film: into the cloud in one world, out of it in the next. swap() runs while nothing but cloud is on screen. */
    function cross(to, swap, secs){ ensure(to).then(function(){ XR = { t: 0, h: secs || 0.95, swap: swap, hold: 0 }; }); }
    function stepCross(dt){ if (!XR) return 0; if (XR.hold > 0){ XR.hold--; return 1; } XR.t += dt; if (XR.t < XR.h) return sstep(0, 1, XR.t / XR.h);
      if (XR.swap){ var fnS = XR.swap; XR.swap = null; INST = true; try { fnS(); } finally { INST = false; } XR.hold = 3; return 1; }
      var k0 = (XR.t - XR.h) / (XR.h * 1.7); if (k0 >= 1){ XR = null; return 0; } return 1 - sstep(0, 1, k0); }

    /* ---------- the render loop ---------- */
    var look = new THREE.Vector3(), tmpV = new THREE.Vector3(), fwd = new THREE.Vector3(), camRight = new THREE.Vector3(), sunDir = new THREE.Vector3(), whiteCol = new THREE.Color(), cTmp = new THREE.Color();
    var last = performance.now(), time = 0, intro = reduce ? 1 : 0;
    buildDeco(cur).group.visible = true;
    function orbDir(el, az, out){ var e = el * Math.PI / 180, a = az * Math.PI / 180; return out.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); }
    /* How sharp the picture is drawn. It goes into the corner of a full-size buffer and is stretched, so its size can change every frame
       without a hitch, and the final pass sharpens it by as much as it was stretched.
       It used to be drawn smaller whenever the page moved. Measured on Aravind's Windows laptop (1 January 2027) that made the mountains
       soft and bought nothing, so now it stays full unless pictures really come late: three in ten or more, not one here and there, which is
       the page loading something. Then it gives up what shows least first: light shafts and the farthest grass, a little sharpness, bloom,
       and only then more sharpness. If three steps buy nothing the mountains are not the reason, and everything is put back.
       (The graphics card's own clock was tried here too. It read 30 ms on a card that was keeping up easily, so it is not used.)
       At rest, moving and the red button's show are judged apart. A few seconds after things are smooth again it tries the sharp picture once
       more, so a computer that was only busy (a browser just starting) is sharp again at once; each time that fails it waits twice as long.
       What a computer settles on is remembered for its next visit only after the sharp picture has failed there three times. */
    var LOCK = /fxlock(?:=([\d.]+))?/.exec(location.search), PR0 = renderer.getPixelRatio(), LOW = [0.95 / PR0, 0.72 / PR0, 0.55 / PR0];   /* dots drawn for every screen dot: nobody notices, soft, last resort */
    var GOV = { max: PR0, pr: PR0, fps: 0, late: 0, s: 1, still: 0, k: 'still', c: { still: 1, move: small ? 0.84 : 1, show: 1 }, w: {}, t: {}, cap: {}, good: {}, hold: {}, hit: {}, dead: 0, prev: 0, busy: 0, lean: 1, floor: 0, bad: 0, t0: performance.now() };
    ['still', 'move', 'show'].forEach(function(k){ GOV.w[k] = [0, 0, 0]; GOV.cap[k] = [1, 0, 3000, 0]; GOV.good[k] = GOV.hold[k] = GOV.hit[k] = 0; });
    try { var Q0 = JSON.parse(localStorage.getItem('av-q')); if (Q0 && Date.now() - Q0.at < 6048e5 && Q0.pr === PR0 && !LOCK){ ['still', 'move', 'show'].forEach(function(k){ GOV.c[k] = clamp(+Q0.c[k] || 1, LOW[2], 1); }); FX.tier = Math.min(FX.max, Q0.tier); GOV.lean = Q0.lean; GOV.floor = Q0.floor; ['still', 'move', 'show'].forEach(function(k){ if (GOV.c[k] < 0.99) GOV.cap[k] = [GOV.c[k], performance.now() + 48000, 48000, 3]; }); } } catch (e){}
    function keep(){ if (Math.max(GOV.cap.still[3], GOV.cap.move[3], GOV.cap.show[3]) < 3) return; try { if (GOV.c.still > 0.99 && GOV.c.move > 0.99 && FX.tier === FX.max) localStorage.removeItem('av-q'); else localStorage.setItem('av-q', JSON.stringify({ at: Date.now(), pr: PR0, c: GOV.c, tier: FX.tier, lean: GOV.lean, floor: GOV.floor })); } catch (e){} }
    /* when the computer draws the full picture easily at rest, late pictures in a scroll are mostly the page's own doing: then sharpness goes no
       lower than one dot for every screen dot */
    function deepest(k){ return k === 'move' && GOV.c.still > 0.99 && GOV.cap.still[3] === 0 ? 0 : 2; }
    function lower(k){ var c = GOV.c; if (FX.tier > 1 || (GOV.lean === 1 && !small)){ FX.tier = Math.min(FX.tier, 1); GOV.lean = 0.62; c[k] = Math.max(LOW[GOV.floor], c[k] - 0.08); return; }
      if (c[k] <= LOW[GOV.floor] + 0.005 && GOV.floor < deepest(k)){ FX.tier = 0; GOV.floor++; } c[k] = Math.min(c[k], Math.max(LOW[Math.min(GOV.floor, deepest(k))], c[k] * 0.72)); }
    /* a computer that can't draw the mountains at all gets the painted ones instead of a page that stands still */
    function giveUp(){ if (navigator.webdriver || BK.on || DR || paused) return; paused = true; try { localStorage.setItem('av-flat', String(Date.now())); } catch (e){} [].forEach.call(document.querySelectorAll('.film-btn, [data-film]'), function(b){ b.hidden = true; }); fail('this computer is too slow for the 3D world'); }
    function govern(ms){ var k = GOV.k, w = GOV.w[k], now = performance.now(), alone = ms > 42 && GOV.prev < 30 || ms > 300 && GOV.prev < 120; GOV.prev = ms; if (ms > 900){ GOV.w[k] = [0, 0, 0]; GOV.t0 = Math.max(GOV.t0, now - 2500); if (document.hasFocus() && ms > 1100) { if (++GOV.dead > 5) giveUp(); } else GOV.dead = 0; return; }   /* a tab in the background draws once a second. Slower than that in front of a person: there is no graphics card here at all */
      GOV.dead = 0;
      if (alone || TICK) return;
      w[0] += ms; w[1]++; if (ms > 22.5) w[2]++; if (w[0] < (k === 'move' ? 600 : 1000)) return; var avg = w[0] / w[1], late = w[2] / w[1]; w[0] = w[1] = w[2] = 0; GOV.fps = 1000 / avg; GOV.late = late;
      if (now - GOV.t0 < 4000 || morph || XR || document.hidden || LOCK || GOV.busy) return; var c = GOV.c, T = GOV.t[k], cap = GOV.cap[k];
      if (late > 0.3){ GOV.good[k] = 0; if (now < GOV.hold[k] && !(k === 'move' && c.still < 0.99) || ++GOV.hit[k] < 2) return;   /* twice running, or it was only a busy moment */
        if (!T){ T = GOV.t[k] = { c: c[k], tier: FX.tier, lean: GOV.lean, floor: GOV.floor, ms: avg, n: 0 }; cap[2] = Math.min(240000, cap[2] * 2); cap[3]++; }
        else if (avg < T.ms * 0.88){ T.ms = avg; T.n = 0; }
        else if (T.n >= 4){ c[k] = T.c; if (k === 'still' || c.still > 0.99){ FX.tier = T.tier; GOV.lean = T.lean; GOV.floor = T.floor; } GOV.rest = Math.min(600000, (GOV.rest || 30000) * 2); GOV.hold[k] = now + GOV.rest; GOV.t[k] = null; if (k === 'still'){ c.move = 1; GOV.t.move = null; GOV.hold.move = now + GOV.rest; } return; }
        if (c[k] <= LOW[2] + 0.005){ if (++GOV.bad > 6 && avg > 36 && !navigator.webdriver) try { localStorage.setItem('av-low', String(Date.now())); } catch (e){} if (GOV.bad > 8 && avg > 150) giveUp(); return; }   /* next time this computer gets the light version */
        T.n++; cap[0] = c[k] - 0.02; cap[1] = now + cap[2]; lower(k); }
      else { GOV.bad = GOV.hit[k] = 0; if (T){ GOV.t[k] = null; keep(); }
        if (late < 0.1 && ++GOV.good[k] >= (now > cap[1] ? 2 : 6)){ GOV.good[k] = 0; if (now > cap[1]) cap[0] = 1; var up = Math.min(cap[0], c[k] + (now > cap[1] ? 0.3 : 0.08)); if (up > c[k] + 0.01){ c[k] = up; keep(); } else if (Math.min(c.still, c.move, c.show) > 0.99 && now > cap[1] && !small && (GOV.lean < 1 || FX.tier < FX.max)){ if (FX.tier < FX.max) FX.tier++; else GOV.lean = 1; GOV.floor = 0; keep(); } } } }
    function stepScale(dt){ var mv = Math.abs(vel) > 40 || (DR && DR.go && !BK.on); GOV.still = mv ? 0 : GOV.still + dt; GOV.k = BK.on ? 'show' : GOV.still > 0.35 ? 'still' : 'move'; var to = LOCK ? +(LOCK[1] || 1) : GOV.k === 'move' ? Math.min(GOV.c.move, GOV.c.still) : GOV.c[GOV.k]; GOV.s += (to - GOV.s) * (1 - Math.exp(-dt * (to < GOV.s ? 9 : 4))); if (Math.abs(GOV.s - to) < 0.004) GOV.s = to; postU.uTx.value.set(1 / rt.width, 1 / rt.height, GOV.s < 0.995 ? Math.min(1.25, 0.35 + (1 - GOV.s) * 2.6) : 0);
      var w = Math.max(16, Math.round(rt.width * GOV.s)), h = Math.max(16, Math.round(rt.height * GOV.s)); rt.viewport.set(0, 0, w, h); rt.scissor.set(0, 0, w, h); rt.scissorTest = true; postU0.set(w / rt.width, h / rt.height, (w - 0.5) / rt.width, (h - 0.5) / rt.height); var pr = renderer.getPixelRatio() * GOV.s; starU.uPR.value = weaU.uPR.value = pr; THEMES.forEach(function(nm){ if (TH[nm] && TH[nm].flyU) TH[nm].flyU.uPR.value = pr; }); }
    var YUP = new THREE.Vector3(0, 1, 0), paused = false, SH = { k: '', n: 0 }, DR = null;   /* v7 film: while set, the film and not the page decides where the camera is */
    var TICK = false;   /* filming: time moves only when told to */
    function frame(now){
      if (!TICK) requestAnimationFrame(frame);
      if (document.hidden || paused){ last = now; return; }
      var raw = now - last, dt = Math.min(0.05, Math.max(0.001, raw / 1000)); last = now; var wd = dt * BK.flow; time += wd; govern(raw);
      if (intro < 1) intro = Math.min(1, intro + dt / 2.6);
      if (DR){ u = DR.u; if (DR.wind) wind = Math.max(wind, DR.wind); } else u += (uT - u) * (reduce && Math.abs(uT - u) > 0.04 ? 1 : 1 - Math.exp(-dt * 5.5));
      var p = SY() / maxS, v = (p - lastP) * maxS / dt; lastP = p; vel = lerp(vel, v, 0.2);
      wind = Math.max(wind * Math.exp(-dt * 1.4), clamp(Math.abs(vel) / 2600, 0, 1)); dirBias = lerp(dirBias, clamp(vel / 1800, -1, 1), 0.05);
      cmx += ((mx + tiltX) - cmx) * 0.05; cmy += ((my + tiltY) - cmy) * 0.05;
      if (morph) stepMorph(dt);
      var flash = stepMood(dt); wind = Math.max(wind, MD.gust * (0.8 + 0.2 * Math.sin(time * 0.9)), LIVE && cur === 'night' ? LIVE.gust * (0.8 + 0.2 * Math.sin(time * 0.7)) : 0);

      /* where we are and what we look at */
      var tm = morph ? ease(morph.t) : 1, from = morph ? morph.from : cur;
      GU.uMidC.value.copy(skyU.uMid.value); GU.uHorC.value.copy(skyU.uHor.value); var pkA = T[from].peak, pkB = T[cur].peak, pk = { x: lerp(pkA.x, pkB.x, tm), z: lerp(pkA.z, pkB.z, tm), h: lerp(pkA.h, pkB.h, tm) };
      var Pp = pathAt(u), sw = 1 - sstep(0, 0.1, Math.abs(u - 0.5)); if (sw > 0){ Pp[0] = lerp(Pp[0], pk.x, sw); Pp[1] = lerp(Pp[1], pk.z + 40, sw); }
      /* v3 camera: the trail switches back across the slope on the way up and down, and drifts in a slow arc around the top */
      if (!reduce){ var sbk = Math.sin(u * Math.PI * 12) * 40 * (1 - sw) * sstep(0.015, 0.07, u) * (1 - sstep(0.93, 0.99, u)), arc = sw * sw;
        Pp[0] += sbk + Math.sin(time * 0.16) * 72 * arc; Pp[1] += (1 - Math.cos(time * 0.16)) * 44 * arc; }
      var g0 = groundAt(Pp[0], Pp[1]), gm = Math.max(g0, groundAt(Pp[0] + 22, Pp[1]), groundAt(Pp[0] - 22, Pp[1]), groundAt(Pp[0], Pp[1] - 30), groundAt(Pp[0], Pp[1] + 22), groundAt(Pp[0], Pp[1] - 60) - 8);
      var cy = Math.max(g0 + Pp[2], gm + 14); cy = Math.max(cy, lerp(cy, pk.h + 30, crest(u, sw))); camYs = camYs === null ? cy : lerp(camYs, cy, 1 - Math.exp(-dt * 7)); camYs = Math.max(camYs, gm + 9);
      cam.position.set(Pp[0] + cmx * 14, camYs - cmy * 5 + Math.sin(time * 1.3) * 0.5, Pp[1]);
      if (DR){ cam.position.y += DR.lift || 0; cam.position.x += DR.side || 0; if (DR.push) cam.position.z += DR.push; if (DR.cam) cam.position.lerp(tmpV.set(DR.cam[0], DR.cam[1], DR.cam[2]), DR.camK == null ? 1 : DR.camK); }
      cgx = Pp[0]; cgz = Pp[1];
      var campH = groundAt(CAMP.x, CAMP.z), w1 = sstep(0.4, 0.515, u), w2 = sstep(0.58, 0.86, u);
      look.set(lerp(lerp(pk.x, 0, w1), CAMP.x, w2) + cmx * 40,
               lerp(lerp(pk.h * lerp(1, 0.52, ((cur === 'dusk' ? tm : 0) + (from === 'dusk' ? 1 - tm : 0)) * (1 - sstep(0.2, 0.44, u))) + 26, pk.h * 0.25, w1), campH + 14, w2) - cmy * 26 + dirBias * 38,   /* v5: the old section tilt lives here now: the view leans into a fast scroll */
               lerp(lerp(pk.z, ZP - 2100, w1), CAMP.z - 150, w2));
      cam.lookAt(look);
      if (DR && DR.look){ look.lerp(new THREE.Vector3(DR.look[0], DR.look[1], DR.look[2]), DR.lookK == null ? 1 : DR.lookK); cam.lookAt(look); } if (DR && DR.roll) cam.rotateZ(DR.roll);
      if (DR && (DR.yaw || DR.pitch)){ cam.rotateOnWorldAxis(YUP, DR.yaw || 0); cam.rotateX(DR.pitch || 0); }   /* v8 film: drag to look around */
      /* v3 camera: the lens widens with speed and at the top, and the view banks into each turn */
      if (!reduce){ var fovT = 52 + (DR && DR.fov || 0) + (DR && DR.calm ? 0 : wind * 9) + sw * 7 - sstep(0.62, 1, u) * 3;
        if (Math.abs(cam.fov - fovT) > 0.02){ cam.fov += (fovT - cam.fov) * (DR && DR.cut ? 1 : 1 - Math.exp(-dt * 3)); cam.updateProjectionMatrix(); }
        cam.rotateZ(clamp(-dirBias * 0.035 - cmx * 0.018 + Math.cos(u * Math.PI * 12) * 0.024 * (1 - sw), -0.085, 0.085)); }

      /* light and air for this height, blended across a theme change */
      var pal = palAt(cur, u); if (morph) pal = mixPal(palAt(morph.from, u), pal, tm); AIR.uExp.value = lerp(EXPO[from], EXPO[cur], tm);
      skyU.uTop.value.copy(pal.cTop); skyU.uMid.value.copy(pal.cMid); skyU.uHor.value.copy(pal.cHor); skyU.uMilky.value = pal.milky; skyU.uTime.value = time; skyU.uCir.value.copy(pal.cCl).lerp(pal.cHor, 0.25); skyU.uGlow.value = pal.glow;
      var clear = sstep(0, 1, intro); fog.color.copy(pal.cFog); var fk = MD.fog * (LIVE && cur === 'night' && !DR ? LIVE.fog : 1); fog.near = lerp(10, pal.near * Math.min(1, fk), clear); fog.far = lerp(420, pal.far * fk, clear);
      if (BK.on) flash = 0;
      if (flash > 0){ var fb = 1 + flash * 2.2; skyU.uTop.value.multiplyScalar(fb); skyU.uMid.value.multiplyScalar(fb); skyU.uHor.value.multiplyScalar(fb); fog.color.multiplyScalar(1 + flash * 1.4); }
      hemi.color.copySRGBToLinear(pal.cHs); hemi.groundColor.copySRGBToLinear(pal.cHg); hemi.intensity = pal.hI * LV.h * MD.light + flash * 1.5;
      sky.position.copy(cam.position); stars.position.copy(cam.position); starU.uTime.value = time; starU.uOpacity.value = pal.stars;
      /* the orbs: the old one sets while the new one rises */
      var sunI = 0; tmpV.set(0, 0, 0);
      THEMES.forEach(function(nm){ var o = ORB[nm], w = nm === cur ? tm : (morph && nm === morph.from ? 1 - tm : 0);
        if (w <= 0.001){ o.visible = false; return; } o.visible = true; var pp = palAt(nm, u), el = pp.el - (1 - w) * 28;
        orbDir(el, pp.az, sunDir); o.position.copy(cam.position).addScaledVector(sunDir, 7000); var sz = pp.size * (nm === 'night' ? 1 : 1 + (1 - sstep(-2, 14, el)) * 0.25); o.scale.set(sz, sz, 1); if (nm === cur && WK.t < WK.d) o.scale.y = sz * winkF(WK.t);
        o.material.color.copy(pp.cSun); o.material.opacity = clamp(w * 1.6, 0, 1) * sstep(-6, 2, el);
        tmpV.addScaledVector(sunDir, w); sunI += pp.sI * w * sstep(-5, 6, el); if (w >= 0.5) skyU.uSunDir.value.copy(sunDir); });
      skyU.uSunCol.value.copy(pal.cSun);
      /* where the current orb sits on screen (for the wink), and the glint while it winks */
      var ob = ORB[cur]; if (ob && ob.visible && ob.material.opacity > 0.25){ orbP.copy(ob.position).project(cam); var hh = window.innerHeight / 2;
        orbS.vis = orbP.z < 1 && Math.abs(orbP.x) < 1.1 && Math.abs(orbP.y) < 1.1; orbS.x = (orbP.x + 1) * window.innerWidth / 2; orbS.y = (1 - orbP.y) * hh; orbS.r = ob.scale.x * (cur === 'night' ? 0.2 : 0.17) / (7000 * Math.tan(cam.fov * Math.PI / 360)) * hh; } else orbS.vis = false;
      if (WK.t < WK.d + 0.2){ WK.t += dt; var gt = (WK.t - 0.28) / 0.4; if (ob && gt > 0 && gt < 1){ var gs = Math.sin(gt * Math.PI); glint.visible = true; camUp.set(0, 1, 0).applyQuaternion(cam.quaternion); camRight.set(1, 0, 0).applyQuaternion(cam.quaternion);
        glint.position.copy(ob.position).addScaledVector(camRight, ob.scale.x * 0.17).addScaledVector(camUp, ob.scale.x * 0.17); glint.scale.set(ob.scale.x * 0.95 * gs, ob.scale.x * 0.95 * gs, 1); glint.material.opacity = gs; glint.material.rotation = gt * 0.9; } else glint.visible = false; }
      tmpV.normalize(); if (tmpV.y < 0.06){ tmpV.y = 0.06; tmpV.normalize(); }
      sun.color.copySRGBToLinear(pal.cSun); sun.intensity = Math.max(0.15, sunI * MD.light) * LV.s;
      /* v8: which baked compass directions the sun lies between, per world; and a cool light from behind the reader that gives the slopes facing us their shape */
      var sE = Math.asin(clamp(tmpV.y, -1, 1)) * 57.2958, sA = Math.atan2(tmpV.x, -tmpV.z) * 57.2958; GU.uSunE.value = sE; [from, cur].forEach(function(nm){ var az = AZB[nm], w = T[nm].hw.value; if (sA <= az[1]){ var a0 = clamp((sA - az[0]) / (az[1] - az[0]), 0, 1); w.set(1 - a0, a0, 0); } else { var a1 = clamp((sA - az[1]) / (az[2] - az[1]), 0, 1); w.set(0, 1 - a1, a1); } });
      GU.uFillCol.value.copySRGBToLinear(pal.cHs).multiplyScalar(lerp(FILL[from], FILL[cur], tm) * MD.light * 0.55); GU.uBounce.value.copySRGBToLinear(pal.cBo || pal.cHg).multiplyScalar(0.35 * sunI * MD.light);
      GU.uThemeW.value.set((cur === 'night' ? tm : 0) + (from === 'night' ? 1 - tm : 0), (cur === 'morning' ? tm : 0) + (from === 'morning' ? 1 - tm : 0), (cur === 'dusk' ? tm : 0) + (from === 'dusk' ? 1 - tm : 0));
      fwd.set(look.x - cam.position.x, 0, look.z - cam.position.z).normalize();
      var fx = Math.round((cam.position.x + fwd.x * 460) / 8) * 8, fz = Math.round((cam.position.z + fwd.z * 460) / 8) * 8;
      sun.target.position.set(fx, 0, fz); sun.position.set(fx, 0, fz).addScaledVector(tmpV, 3000); sun.target.updateMatrixWorld();
      /* v4 smooth: the shadow map was redrawn every frame (the whole terrain, a second time). Now only when the sun or the
         patch of ground it covers has moved, during a theme change, while the flag is landing, and a few times a second otherwise. */
      var MB = { night: 0.62, morning: 0.16, dusk: 0.26 }; AIR.uAirSun.value.copy(skyU.uSunDir.value).normalize(); AIR.uAirCol.value.copy(pal.cSun).lerp(pal.cHor, 0.35); AIR.uAirK.value = lerp(cur === 'night' ? 0.4 : cur === 'morning' ? 0.3 : 0.55, 0.25, MD.cover > 0 ? MD.cover : 0) * clear;
      AIR.uMist.value = clamp(lerp(MB[from], MB[cur], tm) * (1 + MD.cover * 0.8), 0, 0.85); AIR.uMistY.value = Math.max(0, g0 - 30); AIR.uSway.value += (wind - AIR.uSway.value) * 0.04; AIR.uSwayT.value += wd * (1 + wind * 0.8);
      SH.n++; var shK = fx + ':' + fz + ':' + Math.round(tmpV.x * 400) + ':' + Math.round(tmpV.y * 400) + ':' + Math.round(tmpV.z * 400);
      if (shK !== SH.k || morph || (FLAG.on && FLAG.t < 3) || SH.n >= 20){ SH.k = shK; SH.n = 0; renderer.shadowMap.needsUpdate = true; }

      /* clouds: climb through them, then look down on them */
      var CLa = CLOUDS[from], CLb = CLOUDS[cur], white = 0, wsum = 0; whiteCol.setRGB(0, 0, 0);
      layers.forEach(function(L, n){ var a = CLa[n], b = CLb[n], ly = lerp(a[0], b[0], tm) * pk.h;
        L.mesh.position.set(cam.position.x, ly, cam.position.z); L.u.uCover.value = lerp(a[1], b[1], tm); L.u.uOpacity.value = clamp(lerp(a[2], b[2], tm) * (1 + MD.cover), 0, 1) * (0.4 + 0.6 * clear) * (BK.on ? lerp(1, BK.low, sstep(-60, 40, cam.position.y - ly)) : 1); L.u.uScale.value = lerp(a[3], b[3], tm);
        L.u.uTop.value.copy(pal.cCl); L.u.uShade.value.copy(pal.cSh); L.u.uFog.value.copy(pal.cFog); L.u.uCam.value.copy(cam.position); L.u.uFar.value = pal.far * 1.1; L.u.uOver.value = 1 - ((cur === 'dusk' ? tm : 0) + (from === 'dusk' ? 1 - tm : 0));
        L.u.uDrift.value += wd * (0.004 + wind * 0.05); L.u.uLit.value.set(tmpV.x, tmpV.z).normalize();
        var band = L.u.uOpacity.value * (1 - sstep(0, 30, Math.abs(cam.position.y - ly))) * 0.9; white = 1 - (1 - white) * (1 - band);
        cTmp.copy(pal.cCl).lerp(pal.cFog, 0.3).multiplyScalar(band); whiteCol.add(cTmp); wsum += band; });
      postU.uWhite.value = Math.min(0.86, white); if (wsum > 0.001) postU.uWhiteCol.value.copy(whiteCol).multiplyScalar(1 / wsum);

      /* weather */
      var WA = WEATHER[from], WB = WEATHER[cur], wx = lerp(WA[6], WB[6], tm), wWin = tm > 0.5 ? WB : WA, wet = cur === 'night' ? (LIVE ? LIVE.rain : 0) : 0; if (wet > 0.03) wWin = [330, 15, 0.25 + wet * 0.75, 0.34 + wet * 0.3, 0xBFD2F2, 2, wWin[6]];
      windOff.x += wd * (6 + wind * 160) * wx; windOff.y += wd * (2 + wind * 60) * wx;
      weaU.uTime.value = time; weaU.uWind.value.copy(windOff); weaU.uCam.value.copy(cam.position); weaU.uStreak.value = wind;
      weaU.uFall.value = wWin[0]; weaU.uSize.value = wWin[1] * (1 + wind * 0.4); weaU.uColor.value.setHex(wWin[4]); weaU.uShape.value = wWin[5];
      weaU.uCount.value = clamp(wWin[2] * (0.45 + wind * 1.1) * MD.wx, 0, 1); weaU.uOpacity.value = Math.min(1, wWin[3] * (0.7 + 0.3 * Math.min(2, MD.wx))) * Math.abs(tm - 0.5) * 2 * clear;
      postU.uShimmer.value = ((from === 'dusk' ? 1 - tm : 0) + (cur === 'dusk' ? tm : 0)) * (1 - 0.6 * sstep(0.3, 0.5, u) * (1 - sstep(0.5, 0.75, u))); postU.uTime.value = time;

      /* the living things */
      camRight.set(1, 0, 0).applyQuaternion(cam.quaternion);
      THEMES.forEach(function(nm){ var D2 = TH[nm]; if (!D2 || !D2.group.visible) return;
        if (D2.flyU){ D2.flyU.uTime.value = time; D2.flyU.uOpacity.value = nm === cur ? tm : 1 - tm; D2.flyU.uScatter.value = lerp(D2.flyU.uScatter.value, wind, 0.08); }
        D2.fires.forEach(function(F){ var fl = 0.8 + Math.sin(time * 11) * 0.08 + Math.sin(time * 23.7) * 0.06 + Math.random() * 0.08; if (nm === (tm > 0.5 ? cur : from)){ campL.position.set(F.at[0], F.at[1], F.at[2]); campL.intensity = F.base * fl * Math.abs(tm - 0.5) * 2; } F.flame.scale.set(24 * fl, 30 * fl, 1); });
        if (D2.smoke) D2.smoke.forEach(function(s){ var ph = (time * 0.12 + s.userData.o) % 1; s.position.set(D2.hut[0] + 4 + ph * 16, groundAt(D2.hut[0], D2.hut[1]) + 20 + ph * 60, D2.hut[1] + 2); var z2 = 6 + ph * 26; s.scale.set(z2, z2, 1); s.material.opacity = 0.5 * Math.sin(ph * Math.PI); });
        D2.anim.forEach(function(a){ var ud = a.userData;
          if (ud.kind === 'owl'){ ud.t += wd; if (ud.t > ud.next){ ud.t = 0; ud.next = 2 + Math.random() * 7; ud.blink = 0.16; } if (ud.blink > 0){ ud.blink -= wd; a.scale.y = 0.4; } else a.scale.y = 2.5; }
          else if (ud.kind === 'deer'){ ud.ph += wd; if (ud.ph > ud.next){ ud.ph = 0; ud.next = 3 + Math.random() * 5; ud.up = !ud.up; } setFrame(a, ud.up ? 1 : 0); a.position.set(ud.x, groundAt(ud.x, ud.z), ud.z); }
          else if (ud.kind === 'walk' || ud.kind === 'caravan'){ ud.x += ud.vx * wd; if (ud.vx > 0 && ud.x > ud.x1) ud.x = ud.x0; if (ud.vx < 0 && ud.x < ud.x1) ud.x = ud.x0; ud.ph += wd * ud.rate; setFrame(a, ud.ph * 8 / 6.28 * 2.2);
            a.position.set(ud.x, groundAt(ud.x, ud.z), ud.z); var ed = Math.min(Math.abs(ud.x - ud.x0), Math.abs(ud.x - ud.x1)); a.material.opacity = sstep(0, 80, ed); }
          else if (ud.kind === 'eagle'){ var an = ud.a0 + time * ud.sp; a.position.set(pk.x + Math.cos(an) * ud.r, pk.h + ud.hy + Math.sin(time * 0.7 + ud.a0) * 10, pk.z + Math.sin(an) * ud.r);
            tmpV.set(-Math.sin(an), 0, Math.cos(an)); a.material.map.repeat.x = (tmpV.dot(camRight) < 0 ? -1 : 1) / 8; setFrame(a, Math.sin(time * 0.35 + ud.a0) > 0.2 ? 2 : time * 9); a.material.rotation = Math.sin(an * 2) * 0.12; }
          else if (ud.kind === 'fox'){ ud.next -= wd; if (!ud.run && ud.next < 0){ ud.run = 1; ud.x = CAMP.x - 240; a.visible = true; } if (ud.run){ ud.x += wd * 70; ud.ph += wd * 3; setFrame(a, ud.ph * 8 / 6.28 * 3); a.position.set(ud.x, groundAt(ud.x, ud.z), ud.z); if (ud.x > CAMP.x + 260){ ud.run = 0; a.visible = false; ud.next = 9 + Math.random() * 10; } } }
          else if (ud.kind === 'still'){ a.position.set(ud.x, groundAt(ud.x, ud.z), ud.z); } });
        if (morph) D2.snap.forEach(function(s3){ s3[0].position.y = groundAt(s3[1], s3[2]) + s3[3]; });
      });
      stepClimbers(pk, wd); stepWall(wd); stepBirds(wd);
      SIGNS.forEach(function(s){ s.position.set(s.userData.x, groundAt(s.userData.x, s.userData.z) - 0.5, s.userData.z); s.material.color.copy(pal.cSign); });
      stepFlag(wd, pk, from, tm);

      postU.uX.value = stepCross(dt); if (XR || postU.uX.value > 0){ postU.uXC.value.copy(pal.cCl).lerp(pal.cHor, 0.2); postU.uXS.value.copy(pal.cSh).lerp(pal.cHor, 0.35); } postU.uAsp.value = cam.aspect;
      if (BK.on){ var lk = BK.glow; sun.intensity *= 1 - 0.94 * BK.lite; hemi.intensity *= 1 + 0.18 * BK.lite; GU.uBounce.value.multiplyScalar(1 - BK.lite); ORB[cur].material.opacity *= lk; campL.intensity *= lk; AIR.uMist.value *= BK.low; AIR.uAirK.value *= lk; postU.uWhite.value *= 1 - BK.pap; weaU.uCount.value *= BK.flakes; weaU.uColor.value.lerp(BKU.uInk.value, BK.pap); weaU.uSize.value *= 1 - 0.45 * BK.pap; weaU.uOpacity.value *= 1 - 0.35 * BK.pap; BKU.uSunW.value.copy(tmpV); BKU.uLw.value = Math.max(0.7, renderer.getPixelRatio() * GOV.s); postU.uPx.value.set(1 / rt.width / Math.max(0.5, GOV.s), 1 / rt.height / Math.max(0.5, GOV.s)).multiplyScalar(Math.max(1, renderer.getPixelRatio() * 0.8)); figures(BK.fig); netStep(); }
      stepScale(dt); cull(cam.position.z); renderer.setRenderTarget(rt); renderer.render(scene, cam); cinema(from, tm);
    }
    /* the red button's hand on the world: called every frame while the show is on, and once with null at the end */
    var landT = {}; function landTex(){ if (landT[cur]) return landT[cur]; var a = new Float32Array(NV * 4), h = T[cur].h; for (var n = 0; n < NV; n++) a[n * 4] = h[n]; var t = new THREE.DataTexture(a, W1, NZ + 1, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; if (renderer.initTexture) renderer.initTexture(t); return landT[cur] = t; }
    function zAt(q){ return pathAt(q)[1]; }
    function uAtZ(z){ var lo = 0, hi = 0.5; for (var n = 0; n < 26; n++){ var m = (lo + hi) / 2; if (zAt(m) > z) lo = m; else hi = m; } return (lo + hi) / 2; }
    /* o: everything the show has taken away or given back at this moment. null puts the world back exactly as it was */
    function breakup(o){ if (!o){ if (!BK.on) return; BK.on = false; BK.flow = 1; BK.lite = BK.pap = BK.sk = 0; BK.glow = 1; BK.flakes = BK.fig = 1; BKC.value = 1; BKU.uBk.value.set(0, 0, 0, 1); BKU.uAt.value.set(0, 0, 0, 1); BKU.uAt2.value.set(0, 0, -9, 0); BKU.uRoot.value.z = 0; skyU.uSk.value = skyU.uSp.value = 0; skyU.uSkF.value = 9; skyU.uSpR.value = 1; starU.uLeft.value = 1; postU.uQ.value.set(0, 0, 0, 0); postU.uVig.value = 0.35; figures(1, true); if (NET[cur]) NET[cur].m.visible = false; renderer.shadowMap.needsUpdate = true; return; }
      if (!BK.on){ if (morph) finishMorph(); BKU.tH.value = landTex(); BK.on = true; }
      var pk = T[cur].peak, k = o.kill, q = o.q; BKU.uBk.value.set(o.mode, 0, 0, 1); BKU.uAt.value.set(0, o.draw, o.det || 0, o.net == null ? 1 : o.net); BKU.uAt2.value.set(o.con || 0, o.wash || 0, o.wave == null ? -9 : o.wave, 0); BKU.uKil.value.set(k[0], k[1], k[2], k[3]); BKU.uPkp.value.set(pk.x, pk.h, pk.z); if (o.root) BKU.uRoot.value.set(o.root[0], o.root[1], o.red || 0);
      BKU.uInk.value.setRGB(o.ink[0], o.ink[1], o.ink[2]); BKU.uPap.value.setRGB(o.pap[0], o.pap[1], o.pap[2]); BKU.uNeg.value = o.pap[0] < 0.5 ? 1 : 0; BK.flow = o.flow == null ? 1 : o.flow; BK.lite = o.lite || 0; BK.glow = o.glow == null ? 1 - BK.lite : o.glow; BK.pap = o.sp || 0; BK.low = o.low == null ? 1 : o.low; BK.flakes = o.flakes == null ? 1 : o.flakes; BK.fig = o.fig == null ? 1 : o.fig; BKC.value = o.cloud == null ? 1 : o.cloud; starU.uLeft.value = o.stars == null ? 1 : o.stars;
      skyU.uSk.value = o.sk || 0; skyU.uSkF.value = o.skf == null ? -9 : o.skf; skyU.uSp.value = o.sp || 0; skyU.uSpR.value = o.ring == null ? 1 : o.ring; postU.uQ.value.set(q[0], q[1], q[2], q[3]); postU.uGk.value = q[4] == null ? 1 : q[4]; postU.uFlat.value = cur === 'night' ? 0.17 : cur === 'morning' ? 0.66 : 0.36; postU.uVig.value = 0.35 * (1 - BK.pap); BK.pull = o.pull == null ? null : o.pull; BK.netA = o.netA || 0; BK.nl = o.nl == null ? 1 : o.nl; BK.dot = o.dot || [0, 0.5]; }
    /* the painted figures: birds, walkers, climbers, signs, the flag. They fade with the rest and come back when the world moves again */
    function figures(v, back){ if (!BK.hid){ if (back || v >= 1) return; BK.hid = []; var put = function(o){ if (o.material && o.material.opacity != null) BK.hid.push([o, o.layers.mask, o.material, o.material.opacity, o.material.transparent]); }; scene.traverse(function(o){ if (o === sky || o === ground || o === stars) return; if ((o.isSprite && o !== ORB.night && o !== ORB.morning && o !== ORB.dusk && o !== glint) || o.isLine) put(o); }); flag.traverse(put); if (TH[cur].flyU) BK.fly = 1; }
      BK.hid.forEach(function(h){ if (back){ h[0].layers.mask = h[1]; h[2].opacity = h[3]; return; } h[0].layers.mask = v > 0.004 ? h[1] : 0; h[2].opacity = h[3] * v; }); if (TH[cur].flyU) TH[cur].flyU.uOpacity.value *= v; if (back) BK.hid = null; }

    /* the net: one thread every 80 paces, both ways, laid on the real ground. When it goes, every thread is drawn into the red button in one
       soft movement: the part nearest the button leaves first and the rest follows along a curve, thread after thread, from the outside of the
       net to the summit. The one that runs over the top stays; red.js reels that one in. Made once per world, in a quiet moment. */
    var NET = {}, netU = { uInk: BKU.uInk, uLw: BKU.uLw, uT: { value: -1 }, uA: { value: 0 }, uB: { value: 0 }, uNl: { value: 1 }, uDot: { value: new THREE.Vector2(-1, 0) }, uRes: { value: new THREE.Vector2(1, 1) } }, netMat = null;
    function netMake(){ if (NET[cur]) return NET[cur]; var pk = T[cur].peak, S = 80, ST = small ? 26 : 14, D = 2.1, x0 = pk.x - 1760, x1 = pk.x + 1760, z0 = pk.z - 860, z1 = Math.min(1120, pk.z + 2480), L = [], q;
      function oct(n){ if (!n) return 9; var o = 0; while (n % 2 === 0){ n /= 2; o++; } return o; }
      for (q = Math.ceil(z0 / S); q * S <= z1; q++) L.push({ z: q * S, a: x0, b: x1, o: oct(q), k: Math.abs(q * S - pk.z) / 2480 }); for (q = Math.ceil(x0 / S); q * S <= x1; q++) L.push({ x: q * S, a: z0, b: z1, o: oct(q), k: Math.abs(q * S - pk.x) / 1760 });
      var zl = Math.round(pk.z / S) * S; L.forEach(function(l){ if (l.z === zl) l.k = -9; }); L.sort(function(m, n){ return n.k - m.k; }); L.forEach(function(l, i){ l.t = l.k === -9 ? 1e6 : i / (L.length - 1) * D; });
      var ridge = null, V = 0; L.forEach(function(l){ l.n = Math.round((l.b - l.a) / ST); V += (l.n + 1) * 2; }); var P = new Float32Array(V * 3), A = new Float32Array(V * 3), B = new Float32Array(V * 4), C = new Float32Array(V * 2), I = new Uint32Array(L.reduce(function(m, l){ return m + l.n * 6; }, 0)), v = 0, w = 0;
      L.forEach(function(l){ var H = [], G = [], i, zz = l.z == null, n = l.n, len = l.b - l.a; for (i = 0; i <= n; i++){ var c = lerp(l.a, l.b, i / n); H.push(zz ? groundAt(l.x, c) : groundAt(c, l.z)); G.push(zz ? groundAt(l.x + S, c) : groundAt(c, l.z + S)); }
        /* lying on the ground it follows the rock; pulled tight it doesn't. H is the first, K the second */
        function calm(A0, w0){ var m0 = Math.max(1, Math.round(w0 / ST)), O = [], a0, b0; for (a0 = 0; a0 <= n; a0++){ var su = 0, sn = 0; for (b0 = -m0; b0 <= m0; b0++){ var wq = m0 + 1 - Math.abs(b0); su += A0[clamp(a0 + b0, 0, n)] * wq; sn += wq; } O.push(su / sn); } return O; } H = calm(H, 16); if (l.k === -9) ridge = H.map(function(y, q9){ return [lerp(l.a, l.b, q9 / n), y + 1.5]; }); var K = calm(calm(H, 330), 200);
        for (i = 0; i <= n; i++){ var c1 = lerp(l.a, l.b, i / n), i0 = Math.max(0, i - 1), i1 = Math.min(n, i + 1), dl = (i1 - i0) * len / n, hh = H[i] + 1.5;
          for (var sd = -1; sd <= 1; sd += 2){ P[v * 3] = zz ? l.x : c1; P[v * 3 + 1] = hh; P[v * 3 + 2] = zz ? c1 : l.z; A[v * 3] = zz ? 0 : dl; A[v * 3 + 1] = H[i1] - H[i0]; A[v * 3 + 2] = zz ? dl : 0; B[v * 4] = zz ? 1 : 0; B[v * 4 + 1] = sd; B[v * 4 + 2] = l.t; B[v * 4 + 3] = l.o; C[v * 2] = G[i]; C[v * 2 + 1] = K[i]; v++; }
          if (i < n){ var e = v - 2; I[w++] = e; I[w++] = e + 1; I[w++] = e + 2; I[w++] = e + 1; I[w++] = e + 3; I[w++] = e + 2; } } });
      var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aT', new THREE.BufferAttribute(A, 3)); g.setAttribute('aL', new THREE.BufferAttribute(B, 4)); g.setAttribute('aC', new THREE.BufferAttribute(C, 2)); g.setIndex(new THREE.BufferAttribute(I, 1));
      netMat = netMat || new THREE.ShaderMaterial({ uniforms: netU, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: ['attribute vec3 aT; attribute vec4 aL; attribute vec2 aC; uniform float uT, uLw, uNl; uniform vec2 uRes, uDot; varying float vD, vA, vH;',
        /* where a point of the picture is on its way into the button, q seconds after its thread let go. The same curve as into() in red.js */
        'vec2 into(vec2 n, float q, out float k){ float asp = uRes.x / uRes.y; vec2 d = (n - uDot) * vec2(asp, 1.0) * 0.5; float r = length(d), t = clamp((q - min(r, 2.2) * 0.34) / 1.05, 0.0, 1.0); k = t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(2.0 - 2.0 * t, 3.0) * 0.5; float a = k * 0.85, c = cos(a), s = sin(a); d = vec2(d.x * c + d.y * s, d.y * c - d.x * s) * (1.0 - k); return uDot + d * 2.0 / vec2(asp, 1.0); }',
        'void main(){ float last = step(1e5, aL.z), q = uT - aL.z, k = 0.0, k1 = 0.0, tight = smoothstep(-0.25, 0.75, q); vec3 p = position; p.y = mix(p.y, aC.y, tight); vec4 mv = viewMatrix * vec4(p, 1.0); float ds = length(mv.xyz); mv.xyz *= 1.0 - min(0.075, 15.0 / ds); vec4 c0 = projectionMatrix * mv, c1 = projectionMatrix * viewMatrix * vec4(p + aT * vec3(0.4, 0.4 * (1.0 - tight), 0.4), 1.0), c2 = projectionMatrix * viewMatrix * vec4(position.x + 80.0 * aL.x, aC.x, position.z + 80.0 * (1.0 - aL.x), 1.0);',
        '  vec2 s0 = c0.xy / c0.w, s1 = c1.xy / c1.w; float gp = length((c2.xy / max(c2.w, 1.0) - s0) * uRes * 0.5), o = max(0.0, log2(6.0 * uLw / max(gp, 0.01))), i = floor(o), w = aL.w > i + 0.5 ? 1.0 : aL.w > i - 0.5 ? 1.0 - (o - i) : 0.0;',
        '  if (q > 0.0){ s0 = into(s0, q, k); s1 = into(s1, q, k1); } vec2 d = (s1 - s0) * uRes; float dl = length(d); d = dl > 1e-3 ? d / dl : vec2(1.0, 0.0);',
        '  vH = mix(0.55, 0.72, smoothstep(0.0, 0.6, k)) * uLw; float hw = vH + 1.2; s0 += vec2(-d.y, d.x) * aL.y * hw * 2.0 / uRes; vD = aL.y * hw; vA = w * mix(0.14 + 0.80 * exp(-ds / 3000.0), 0.82, smoothstep(0.0, 0.7, k)) * (1.0 - smoothstep(0.985, 0.998, k)) * smoothstep(20.0, 90.0, -mv.z) * mix(1.0, uNl, last);',
        '  float z = mix(c0.z / c0.w, -0.98, smoothstep(0.0, 0.5, tight)); gl_Position = c0.w < 12.0 ? vec4(0.0, 0.0, 2.0, 1.0) : vec4(s0 * c0.w, z * c0.w, c0.w); }'].join('\n'),
        fragmentShader: 'uniform vec3 uInk; uniform float uA; varying float vD, vA, vH; void main(){ float a = (1.0 - smoothstep(vH - 0.5, vH + 0.6, abs(vD))) * clamp(vA, 0.0, 1.0) * uA; if (a < 0.004) discard; gl_FragColor = vec4(uInk, a); }' });
      var m = new THREE.Mesh(g, netMat); m.frustumCulled = false; m.renderOrder = 4; m.visible = false; scene.add(m); var ghM = netMat.ghost || (netMat.ghost = (function(){ var U2 = {}; for (var u2 in netU) U2[u2] = netU[u2]; U2.uA = netU.uB; return new THREE.ShaderMaterial({ uniforms: U2, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, vertexShader: netMat.vertexShader, fragmentShader: netMat.fragmentShader }); })()), gh = new THREE.Mesh(g, ghM); gh.frustumCulled = false; gh.renderOrder = 3; m.add(gh); return NET[cur] = { m: m, zl: zl, x0: x0, x1: x1, n: L.length, d: D, ridge: ridge }; }
    function netStep(){ var on = BK.netA > 0.003; if (!on){ if (NET[cur]) NET[cur].m.visible = false; return; } var N = netMake(); N.m.visible = true; netU.uT.value = BK.pull == null ? -1 : BK.pull; netU.uA.value = BK.netA; netU.uB.value = BK.netA * 0.30; netU.uNl.value = BK.nl; netU.uDot.value.set(BK.dot[0] * 2 - 1, 1 - BK.dot[1] * 2); netU.uRes.value.set(rt.viewport.z, rt.viewport.w); }
    /* done once per world, in a quiet moment before anybody presses: the height map, the net, and one look at the far plants, so nothing has to load mid-flight */
    function cutLand(){ if (BK.cut === cur || morph || XR || BK.on) return; BK.cut = cur; landTex(); var N = netMake(); N.m.visible = true; warmRT = warmRT || new THREE.WebGLRenderTarget(32, 32); var sn = renderer.shadowMap.needsUpdate; renderer.shadowMap.needsUpdate = false; [0.12, 0.25, 0.38].forEach(function(q){ cull(zAt(q)); renderer.setRenderTarget(warmRT); renderer.render(scene, cam); }); renderer.setRenderTarget(rt); renderer.render(scene, cam); N.m.visible = false; renderer.setRenderTarget(null); renderer.shadowMap.needsUpdate = sn; cull(cam.position.z); }


    /* ---------- snapshots: the view from any point of the climb, for the altimeter previews ----------
       Rendered into a small target between frames; the next frame puts every light and uniform back. */
    var snapRT = null, snapBuf = null, snapCam = new THREE.PerspectiveCamera(52, 16 / 10, 2, 14000), snapCache = {};
    function snapshot(y, w, h){ if (XR) return null;
      if (morph || !T[cur]) return null;
      w = Math.round(w || 360); h = Math.round(h || 216);
      var key = cur + ':' + Math.round(y / 12) + ':' + w + 'x' + h; if (snapCache[key]) return snapCache[key];
      if (!snapRT || snapRT.width !== w || snapRT.height !== h){ if (snapRT) snapRT.dispose(); snapRT = new THREE.WebGLRenderTarget(w, h); snapBuf = new Uint8Array(w * h * 4); }
      var p = clamp(y / maxS, 0, 1), uu = p <= pS ? 0.5 * p / pS : 0.5 + 0.5 * (p - pS) / (1 - pS), pk = T[cur].peak;
      var Pp = pathAt(uu), sw = 1 - sstep(0, 0.1, Math.abs(uu - 0.5)); if (sw > 0){ Pp[0] = lerp(Pp[0], pk.x, sw); Pp[1] = lerp(Pp[1], pk.z + 40, sw); }
      var g0 = groundAt(Pp[0], Pp[1]), gm = Math.max(g0, groundAt(Pp[0] + 22, Pp[1]), groundAt(Pp[0] - 22, Pp[1]), groundAt(Pp[0], Pp[1] - 30), groundAt(Pp[0], Pp[1] + 22), groundAt(Pp[0], Pp[1] - 60) - 8);
      var cy = Math.max(g0 + Pp[2], gm + 14); cy = Math.max(cy, lerp(cy, pk.h + 30, crest(uu, sw)), gm + 9);
      snapCam.aspect = w / h; snapCam.updateProjectionMatrix(); snapCam.position.set(Pp[0], cy, Pp[1]);
      var campH = groundAt(CAMP.x, CAMP.z), w1 = sstep(0.4, 0.515, uu), w2 = sstep(0.58, 0.86, uu);
      snapCam.lookAt(lerp(lerp(pk.x, 0, w1), CAMP.x, w2), lerp(lerp(pk.h + 26, pk.h * 0.25, w1), campH + 14, w2), lerp(lerp(pk.z, ZP - 2100, w1), CAMP.z - 150, w2));
      var pal = palAt(cur, uu);
      skyU.uTop.value.copy(pal.cTop); skyU.uMid.value.copy(pal.cMid); skyU.uHor.value.copy(pal.cHor); skyU.uMilky.value = pal.milky; skyU.uGlow.value = pal.glow; skyU.uSunCol.value.copy(pal.cSun);
      fog.color.copy(pal.cFog); fog.near = pal.near; fog.far = pal.far; hemi.color.copySRGBToLinear(pal.cHs); hemi.groundColor.copySRGBToLinear(pal.cHg); hemi.intensity = pal.hI * LV.h;
      sky.position.copy(snapCam.position); stars.position.copy(snapCam.position); starU.uOpacity.value = pal.stars;
      THEMES.forEach(function(nm){ var o = ORB[nm]; if (nm !== cur){ o.visible = false; return; } o.visible = true; orbDir(pal.el, pal.az, sunDir);
        o.position.copy(snapCam.position).addScaledVector(sunDir, 7000); o.scale.set(pal.size, pal.size, 1); o.material.color.copy(pal.cSun); o.material.opacity = sstep(-6, 2, pal.el); skyU.uSunDir.value.copy(sunDir); });
      sun.color.copySRGBToLinear(pal.cSun); sun.intensity = Math.max(0.15, pal.sI * sstep(-5, 6, pal.el)) * LV.s;
      var CL = CLOUDS[cur]; layers.forEach(function(L, n){ var a = CL[n]; L.mesh.position.set(snapCam.position.x, a[0] * pk.h, snapCam.position.z); L.u.uCover.value = a[1]; L.u.uOpacity.value = a[2]; L.u.uScale.value = a[3];
        L.u.uTop.value.copy(pal.cCl); L.u.uShade.value.copy(pal.cSh); L.u.uFog.value.copy(pal.cFog); L.u.uCam.value.copy(snapCam.position); L.u.uFar.value = pal.far * 1.1; L.u.uOver.value = 1 - ((cur === 'dusk' ? tm : 0) + (from === 'dusk' ? 1 - tm : 0)); });
      var wo = weaU.uOpacity.value; weaU.uOpacity.value = 0;
      cull(snapCam.position.z); renderer.setRenderTarget(snapRT); renderer.render(scene, snapCam); renderer.readRenderTargetPixels(snapRT, 0, 0, w, h, snapBuf); renderer.setRenderTarget(null); weaU.uOpacity.value = wo;
      var cv = document.createElement('canvas'); cv.width = w; cv.height = h; var g2 = cv.getContext('2d'), img = g2.createImageData(w, h);
      for (var r = 0; r < h; r++) img.data.set(snapBuf.subarray((h - 1 - r) * w * 4, (h - r) * w * 4), r * w * 4);
      g2.putImageData(img, 0, 0); snapCache[key] = cv; return cv;
    }
    document.addEventListener('timechange', function(){ snapCache = {}; });
    window.addEventListener('resize', function(){ snapCache = {}; });

    measure(); uT = u = targetU(); lastP = window.pageYOffset / maxS;
    var smEl = document.getElementById('summit'); if (smEl && smEl.classList.contains('made')) plant(true);
    /* the post passes are compiled together with the land; the first frame is drawn once everything is ready */
    var pq = [brightM, blurM, shaftM].map(function(m){ var sc = new THREE.Scene(); sc.add(new THREE.Mesh(fsq.geometry, m)); return [sc, postCam, BL ? BL.a : rt]; }), pf = new THREE.Scene(); pf.add(new THREE.Mesh(fsq.geometry, finalM)); pq.push([pf, postCam, null]);
    precompile(scene, cam, rt, pq).then(function(){
    frame(performance.now());
    root.classList.add('has-3d');
    /* build the other two worlds while the page is idle, so switching is instant */
    var rest = THEMES.filter(function(n){ return n !== cur; });
    function idle(fn){ if (window.requestIdleCallback) window.requestIdleCallback(fn, { timeout: 2500 }); else setTimeout(fn, 60); }
    /* v8: sharp maps for this world first; the other two arrive while the reader is still, never in the middle of a scroll */
    function calm(fn){ (function w0(){ if (document.hidden || Math.abs(vel) > 30 || morph) return setTimeout(w0, 400); idle(fn); })(); }
    if (!small) setTimeout(function(){ bitmap('d.webp').then(function(b){ tD.image = b; tD.needsUpdate = true; }).catch(function(){}); }, 1200);
    setTimeout(function(){ sharpen(cur).then(function(){ setTimeout(function(){ calm(function(){ ensure(rest[0]).then(function(){ setTimeout(function(){ calm(function(){ ensure(rest[1]); }); }, 1200); }).catch(function(){}); }); }, 2500); }); }, 500);
    }).catch(fail);
    window.__climb = { summit: function(){ return pS; }, u: function(){ return u; } };
    window.__world = { breakup: breakup, cutLand: cutLand, split: split, live: function(o){ LIVE = o; }, uAtZ: uAtZ, zAt: zAt, threads: function(){ var N = netMake(); return { z: N.zl, x0: N.x0, x1: N.x1, n: N.n, d: N.d, ridge: N.ridge }; }, eye: function(){ var q = cam.getWorldDirection(new THREE.Vector3()); return { p: cam.position.toArray(), d: q.toArray(), f: cam.fov }; }, screenOf: function(x, y, z){ ndc.set(x, y, z).project(cam); return [ndc.x * 0.5 + 0.5, 0.5 - ndc.y * 0.5, ndc.z]; }, crossFrom: function(secs){ XR = { t: secs, h: secs, swap: null, hold: 0 }; }, tick: function(dt){ TICK = true; frame(last + dt * 1000); }, mood: function(){ return { name: moodName, fog: MD.fog, light: MD.light, wx: MD.wx, zones: MZ.length }; }, jump: function(){ intro = 1; uT = targetU(); u = uT; camYs = null; }, morphAt: function(t){ if (morph){ morph.t = Math.min(0.999, t); stepMorph(0); } }, groundAt: groundAt, theme: function(){ return cur; }, peak: function(){ return T[cur].peak; }, snapshot: snapshot, orb: function(){ return orbS; }, wink: function(){ if (WK.t < WK.d) return false; WK.t = 0; return true; }, debug: debugView, gust: function(k){ wind = Math.max(wind, k == null ? 1 : k); }, quality: function(){ return { pr: GOV.pr * GOV.s, max: GOV.max, fps: GOV.fps, top: GOV.c.still, move: GOV.c.move, show: GOV.c.show, tier: FX.tier, late: GOV.late, small: small }; }, parts: function(){ return { scene: scene, sky: sky, ground: ground, gl: renderer }; }, pause: function(v){ paused = !!v; }, paused: function(){ return paused; }, drive: function(o){ var was = !!DR; DR = o || null; if (o && o.cut) camYs = null; if (was && !DR){ uT = targetU(); u = uT; camYs = null; lastP = SY() / maxS; } }, ready: function(n){ return !!isUp[n]; }, ensure: ensure, parts: function(n){ var o = {}, me = window.__world; function t(k){ me.bench(3); o[k] = +me.bench(n || 12).toFixed(2); } t('all'); ground.visible = false; t('noGround'); ground.visible = true; sky.visible = false; t('noSky'); sky.visible = true; layers.forEach(function(L){ L.mesh.visible = false; }); t('noClouds'); layers.forEach(function(L){ L.mesh.visible = true; }); var g = TH[cur].group; g.visible = false; t('noPlants'); g.visible = true; return o; }, morphing: function(){ return !!morph; }, cross: cross, crossing: function(){ return !!XR; }, sharpen: sharpen, scale: function(){ return [GOV.s, GOV.top]; }, bench: function(n){ var gl = renderer.getContext(), px = new Uint8Array(4), t0 = performance.now(); for (var q9 = 0; q9 < n; q9++){ renderer.setRenderTarget(rt); renderer.render(scene, cam); cinema(cur, 1); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return (performance.now() - t0) / n; }, held: function(){ return FX.hold; }, fx: function(t){ if (t != null) FX.tier = Math.min(FX.max, t); return FX.tier; }, flag: function(){ return { on: FLAG.on, t: FLAG.t, pos: flag.position.toArray() }; }, flagAt: function(t){ if (FLAG.on) FLAG.t = t; }, flagCfg: FL };
  }
  function fail(err){ root.classList.remove('has-3d'); root.classList.add('no-3d'); if (window.console) console.warn('3D environment disabled:', err); }
  if (!window.createImageBitmap || !window.DecompressionStream || !window.fetch){ fail('this browser is too old for the 3D world'); return; }
  var start = root.getAttribute('data-time'); if (THEMES.indexOf(start) < 0) start = 'dusk';
  Promise.all([load(start), bitmap('c.webp'), bitmap(small ? 'ds.webp' : 'ds.webp'), bitmap('t.webp', 1)]).then(function(r){ r[0].name = start; init(r[0], r[1], r[2], r[3]); var now = root.getAttribute('data-time'); if (now !== start) document.dispatchEvent(new CustomEvent('timechange', { detail: now })); }).catch(fail);
})();
