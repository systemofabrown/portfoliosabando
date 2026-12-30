// The clay stage behind every project page. The page says which scene it wants (data-scene), the camera follows the scroll.
import { WebGLRenderer, Scene, PerspectiveCamera, Vector3, Matrix4, NoToneMapping, LinearSRGBColorSpace } from '../ai-collaboration/vendor/three.js';
import { pack, picture } from './data.js';
import { Post } from './post.js';
import { U, MOVE, material, texture, buildScene, buildClouds, panel } from './scene.js';
import { buildPeople } from './people.js';

const deg = Math.PI / 180, $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], root = document.documentElement, clamp = (x) => Math.min(1, Math.max(0, x)), mix = (a, b, t) => a + (b - a) * t;
const canvas = $('#stage'), here = new URL('./', import.meta.url).href, name = document.body.dataset.scene, q = new URLSearchParams(location.search);
const phone = matchMedia('(max-width: 820px), (pointer: coarse)').matches;

// a smooth curve through points that never overshoots
export function curve(k) {
  const n = k.length, d = [], m = []; if (n === 1) return () => k[0][1];
  for (let i = 0; i < n - 1; i++) d.push((k[i + 1][1] - k[i][1]) / (k[i + 1][0] - k[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 || i === n - 1 ? 0 : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return (x) => { if (x <= k[0][0]) return k[0][1]; if (x >= k[n - 1][0]) return k[n - 1][1]; let i = 0; while (x > k[i + 1][0]) i++; const h = k[i + 1][0] - k[i][0], t = (x - k[i][0]) / h, t2 = t * t, t3 = t2 * t; return k[i][1] * (2 * t3 - 3 * t2 + 1) + m[i] * h * (t3 - 2 * t2 + t) + k[i + 1][1] * (3 * t2 - 2 * t3) + m[i + 1] * h * (t3 - t2); };
}

// Computers with animations switched off get the moving stage too, with a button that stops the people and the clouds.
const less = matchMedia('(prefers-reduced-motion: reduce)'), button = $('#motion'); let paused = false; try { paused = less.matches && localStorage.getItem('motion') === 'off'; } catch { /* no storage here */ }
function motion() { root.classList.toggle('paused', paused); button.hidden = !less.matches && !paused; button.title = paused ? 'Play motion' : 'Pause motion'; button.setAttribute('aria-label', button.title); }
button.addEventListener('click', () => { paused = !paused; motion(); try { localStorage.setItem('motion', paused ? 'off' : 'on'); } catch { /* no storage here */ } }); less.addEventListener('change', motion); motion();

// camera keys: place in the story, bearing (180 = straight from the front), height angle, point looked at (x, y up, z toward the viewer), meters that must fit upright and across, lens angle, shift right, shift up
const track = (K) => { const c = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((j) => curve(K.map((r) => [r[0], j > 5 && j < 9 ? Math.log(r[j]) : r[j] || 0]))); return (p) => c.map((f, i) => (i > 4 && i < 8 ? Math.exp(f(p)) : f(p))); };

async function start() {
  const gl = new WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' }); gl.toneMapping = NoToneMapping; gl.outputColorSpace = LinearSRGBColorSpace; gl.autoClear = false; gl.setPixelRatio(1);
  const bar = $('#load i'); let done = 0; const tick1 = (x) => { done++; if (bar) bar.style.transform = `scaleX(${done / 6})`; return x; }, S = here + 'scenes/' + name;
  const [cfg, d, light, floorPic, cl, fig] = await Promise.all([import(S + '.js').then((m) => tick1(m.default)), pack(S + '.bin').then(tick1), picture(S + '.webp').then(tick1), picture(S + '-floor.webp').then(tick1), pack(here + 'clouds.bin').then(tick1), pack(here + 'figure.bin').then(tick1)]);
  const scene = new Scene(), cam = new PerspectiveCamera(20, 1, 1, 3000), post = new Post(gl), apart = d.meta.alt ? await picture(S + '-b.webp') : null, st = buildScene(gl, d, light, floorPic, apart); scene.add(st.all);
  // clouds are placed in the opening picture: across and up from -1 to 1, how far behind the middle, size against the picture height, kind
  const hang = (cfg.clouds || []).map(([sx, sy, dz, size, kind, from]) => { const k = cfg.cam[from || 0], H = Math.max(k[6], k[7] * 9 / 16), D = H / 2 / Math.tan(k[8] * deg / 2), a = k[1] * deg, e = k[2] * deg, f = new Vector3(-Math.sin(a) * Math.cos(e), -Math.sin(e), Math.cos(a) * Math.cos(e)), r = new Vector3(-Math.cos(a), 0, -Math.sin(a)), u = new Vector3().crossVectors(r, f), d = 1 + dz; const c = new Vector3(k[3], k[4], k[5]).addScaledVector(f, D * dz).addScaledVector(r, (sx + (k[9] || 0)) * H / 2 * 16 / 9 * d).addScaledVector(u, (sy + (k[10] || 0)) * H / 2 * d); return [c.x, c.y, c.z, size * H * d, kind]; });
  const clouds = buildClouds(cl, hang), people = buildPeople(fig, d, cfg.tall || 1); scene.add(clouds.group, people.all);
  Object.assign(post.u.uVig, { value: cfg.vig ?? .34 }); post.u.uExp.value = cfg.exp ?? 1.45; post.u.uSoft.value = cfg.soft ?? .6; { const g = d.meta.edge * d.meta.floor_a; U.uFog.value.setRGB(...(cfg.fog || [g, g, g * 1.012])); } if (cfg.far) U.uFar.value.set(...cfg.far);
  const wide = track(cfg.cam), tallCam = track(cfg.camTall || cfg.cam), look = { x: 0, y: 0, tx: 0, ty: 0, a: 0, ta: 0 }, target = new Vector3(), v = new Float64Array(10);
  // turn a moving part round a point: axis 0 x, 1 y, 2 z
  const A = new Matrix4(), B = new Matrix4(); const spin = (i, at, axis, a, dx = 0, dy = 0, dz = 0) => { A[['makeRotationX', 'makeRotationY', 'makeRotationZ'][axis]](a); MOVE[i].makeTranslation(at[0] + dx, at[1] + dy, at[2] + dz).multiply(A).multiply(B.makeTranslation(-at[0], -at[1], -at[2])); };
  const chap = $$('[data-chapter]'), END = chap.length - 1, TEXT = chap.map((c) => c.classList.contains('rest')); // the parts that are read stand over the blurred stage
  root.style.setProperty('--n', END);
  const api = { gl, scene, st, meta: d.meta, d, U, MOVE, spin, curve, clamp, mix, material, texture, panel: (src, at, o) => { const x = panel(gl, src, at, o); scene.add(x.mesh); return x; }, picture: (u) => picture(new URL(u, location.href).href), people, clouds, post, phone, END, chap, look, V: Vector3 };
  const act = (cfg.setup && await cfg.setup(api)) || (() => {});
  // on a phone whose browser bars take a part of the screen the words need the room: the model moves up and gets a little smaller
  let room = null; const short = (w, h) => clamp((1.2 - w / h) / .55) * clamp((800 - h) / 140);
  function place(p, w, h) {
    const asp = w / h, tall = clamp((1.2 - asp) / .55), a1 = wide(p), a2 = tallCam(p); for (let i = 0; i < 10; i++) v[i] = i > 4 && i < 8 ? Math.exp(mix(Math.log(a1[i]), Math.log(a2[i]), tall)) : mix(a1[i], a2[i], tall);
    { const r = (room ?? short(w, h)) * clamp((p - .55) / .4) * clamp((END + .1 - p) / .5) * (END > 1 && !cfg.plain ? 1 : 0), [k, y] = cfg.short || [1.1, .1]; v[5] *= 1 + (k - 1) * r; v[6] *= 1 + (k - 1) * r; v[9] -= y * r; }
    if (cfg.frame) cfg.frame(v, p, w, h);
    if (window.stageCam) window.stageCam.forEach((x, i) => { if (x != null) v[i] = x; });
    const H = Math.max(v[5], v[6] / Math.min(asp, cfg.cap || 16 / 9)), D = H / 2 / Math.tan(v[7] * deg / 2), sw = typeof cfg.sway === 'function' ? cfg.sway(p) : cfg.sway ?? 1, a = (v[0] + look.a + look.x * 3.2 * sw) * deg, e = (v[1] - look.y * 1.6 * sw) * deg; target.set(v[2], v[3], v[4]);
    cam.fov = v[7]; cam.aspect = asp; cam.near = Math.max(.5, D * .12); cam.far = D + 1500; cam.position.set(v[2] + Math.sin(a) * Math.cos(e) * D, Math.max(.6, v[3] + Math.sin(e) * D), v[4] - Math.cos(a) * Math.cos(e) * D); cam.lookAt(target); cam.updateProjectionMatrix();
    cam.projectionMatrix.elements[8] += v[8]; cam.projectionMatrix.elements[9] += v[9]; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld();
    if (cfg.follow) { U.uFar.value.z = v[2]; U.uFar.value.w = v[4]; }
    const on = window.stagePlain || cfg.plain ? 0 : clamp((p - .55) / .4) * clamp((END + .1 - p) / .5) * (END > 1 ? 1 : 0); post.u.uScrim.value.set(.74 * on * (1 - tall), .78 * on * tall, .62 * on * (1 - tall));
  }
  // how far the stage has stepped back behind the words
  const dim = (p) => TEXT.reduce((m, yes, i) => { if (!yes) return m; const k = i === END ? clamp((p - END + .28) / .85) : Math.min(clamp((p - i + .2) / .34), clamp((i + 1.24 - p) / .3)); return Math.max(m, k * k * (3 - 2 * k)); }, 0);
  function frame(t, p, w, h, dpr) {
    const W = Math.max(2, Math.round(w * dpr)), H = Math.max(2, Math.round(h * dpr)); if (canvas.width !== W || canvas.height !== H) gl.setSize(W, H, false);
    post.size(W, H, phone ? 2 : 4); U.uTime.value = t; const s = dim(p); U.uDay.value = (cfg.day ? cfg.day(p) : 1) * mix(1, .17, s); U.uGlow.value = mix(1.3, .22, s); post.u.uHaze.value = s;
    people.step(t); act(t, p, api); place(p, w, h); const f = U.uFog.value, dd = U.uDay.value; gl.setRenderTarget(post.main); gl.setClearColor(f.clone().multiplyScalar(dd), 1); gl.clear(); gl.render(scene, cam); post.draw(t);
  }
  // where on the page we are, as a number of the story: 0 is the opening, every chapter adds one
  let tops = []; const measure = () => { // a text part begins when it comes in from below, the next view when the text has nearly left at the top
    const y = scrollY, H = innerHeight; tops = chap.map((c, i) => [c.getBoundingClientRect().top + y - (TEXT[i] ? H : 0) - (i && TEXT[i - 1] && !TEXT[i] ? H * .25 : 0), 0]);
    tops.forEach((t, i) => { t[1] = i === END ? H * 1.4 : Math.max(1, tops[i + 1][0] - t[0]); }); };
  const read = () => { const y = scrollY; let k = 0; while (k < END && y >= tops[k + 1][0]) k++; return k + clamp((y - tops[k][0]) / tops[k][1]) * (k === END ? 1.4 : 1); };
  api.now = read; api.go = (pp) => { const i = Math.min(END, Math.floor(pp)); window.travel(tops[i][0] + (pp - i) * tops[i][1]); };
  addEventListener('resize', measure); measure(); if (document.fonts) document.fonts.ready.then(measure); new ResizeObserver(measure).observe(document.body);
  if (!phone) addEventListener('pointermove', (e) => { look.tx = e.clientX / innerWidth * 2 - 1; look.ty = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  // models that can be turned: drag sideways, they swing back when the story moves on
  if (cfg.turn) {
    let grab = null, at = 0; const inside = () => { const c = read(); return c > .9 && c < END - .02; };
    addEventListener('pointerdown', (e) => { if (e.button || !inside() || e.target.closest('a,button,input')) return; grab = e.pointerId; at = e.clientX; root.classList.add('turning'); });
    addEventListener('pointermove', (e) => { if (e.pointerId !== grab) return; look.ta -= (e.clientX - at) * (phone ? .45 : .3); at = e.clientX; }); const drop = (e) => { if (e.pointerId === grab) { grab = null; root.classList.remove('turning'); } };
    addEventListener('pointerup', drop); addEventListener('pointercancel', drop); document.body.style.touchAction = 'pan-y'; root.classList.add('turns');
    api.home = (c) => { if (c !== api.was) { api.was = c; look.ta = Math.round(look.ta / 360) * 360; look.a -= look.ta; look.ta = 0; } };
  }
  const caps = $$('.cap[data-cap]').map((el) => ({ el, i: +el.dataset.cap, on: +el.dataset.on || 0, off: +el.dataset.off || 0 })), dots = $$('#index a'); let shown = -1;
  function mark(p) {
    for (const { el, i, on, off } of caps) { const from = on || i - .02, to = off || i + .86, mid = (from + to) / 2, x = p < mid ? (i ? (p - from) / (on ? .08 : .2) : 1) : (to - p) / (on || off ? .08 : .2), o = clamp(x); el.style.opacity = o; el.style.visibility = o ? 'visible' : 'hidden'; el.style.setProperty('--y', ((1 - o) * (p < mid ? 26 : -26)).toFixed(1) + 'px'); }
    root.classList.toggle('moved', p > .16);
    const c = Math.min(END, Math.floor(p + .04)); if (api.home) api.home(Math.floor(p)); if (c !== shown) { shown = c; root.dataset.now = c === 0 ? 'open' : TEXT[c] ? 'end' : 'chapter'; dots.forEach((a) => { const on = +a.dataset.to === c; a.toggleAttribute('aria-current', on); if (on) { const row = a.parentNode; row.scrollTo({ left: a.offsetLeft - (row.clientWidth - a.offsetWidth) / 2, behavior: 'smooth' }); } }); }
  }
  let p = read(), last = 0, clock = 0, awake = 0, n = 0, drawn = '', over = false;
  const most = () => Math.min(devicePixelRatio || 1, phone ? 1.5 : 2, Math.sqrt((phone ? 2.2e6 : 5.2e6) / (innerWidth * innerHeight))); let keep = 1, before = 1, sum = 0, past = 0, top = 1, calm = 0, raised = -9, good = 0; const took = [];
  function pace(dt) { // as many pixels as the screen has, fewer while the graphics card cannot keep up, and more again once it can
    if (awake < 1.5) return; sum += dt = Math.min(dt, 3); if (took.push(dt) < 60 && (sum < 3 || took.length < 3)) return; const avg = took.sort((a, b) => a - b)[took.length >> 1]; sum = took.length = 0;
    if (past && avg > past * .93) { keep = before; past = 0; calm = awake + 20; return; } // fewer pixels did not help, so something else is slow
    if (avg > .024 && keep > .45 && awake > calm) { if (awake - raised < 6) top = keep * .8; before = keep; past = avg; keep *= .8; good = 0; return; }
    past = 0; if (avg < .0185 && keep < top) { if (++good > 3) { good = 0; raised = awake; keep = Math.min(top, keep / .8); } } else good = 0;
  }
  function pictures() { if (over) return; over = true; root.classList.remove('live'); root.classList.add('pictures'); }
  document.addEventListener('visibilitychange', () => { last = 0; });
  function tick(now) {
    if (over) return; requestAnimationFrame(tick); if (document.hidden) { last = now; return; }
    const raw = last ? (now - last) / 1000 : 0, dt = Math.min(.1, raw); last = now; awake += raw; if (!paused) clock += dt; const to = read(); p += (to - p) * (1 - Math.exp(-dt * 5.5)); if (Math.abs(to - p) < 1e-4) p = to;
    { const r = short(innerWidth, innerHeight); room = room === null ? r : room + (r - room) * (1 - Math.exp(-dt * 4)); }
    look.x += ((paused ? 0 : look.tx) - look.x) * (1 - Math.exp(-dt * 3)); look.y += ((paused ? 0 : look.ty) - look.y) * (1 - Math.exp(-dt * 3)); look.a += (look.ta - look.a) * (1 - Math.exp(-dt * (root.classList.contains('turning') ? 14 : 5)));
    const state = [p, look.x.toFixed(4), look.y.toFixed(4), look.a.toFixed(3), innerWidth, innerHeight, keep].join(); if ((paused || (cfg.idle && cfg.idle())) && state === drawn) return; drawn = state;
    const c = Math.min(END, Math.floor(p)), a = p - c, b = to - c, deep = TEXT[c] && (c === END ? a > .95 && b > .95 : a > .32 && a < .86 && b > .32 && b < .86); if (deep && n++ % 3) return; // behind the text the stage only idles
    frame(clock, p, innerWidth, innerHeight, most() * keep); mark(p); if (!deep && p < END + .9 && !paused) pace(raw);
  }
  // everything is made ready once, out of sight, so that nothing stutters when it first comes up
  await gl.compileAsync(scene, cam).catch(() => {}); post.size(64, 36, phone ? 2 : 4); place(0, 64, 36); gl.setRenderTarget(post.main); gl.clear(); gl.render(scene, cam);
  if (q.has('still')) { root.classList.add('still'); window.stagePlace = (pp) => { measure(); const i = Math.min(END, Math.floor(pp)); return tops[i][0] + (pp - i) * tops[i][1] / (i === END ? 1.4 : 1); }; window.stageAt = (pp, t, ratio = 1) => { frame(t, pp, innerWidth, innerHeight, ratio); mark(pp); }; window.stageAt(0, 1.5); } else {
    // a computer without a graphics card needs a tenth of a second and more even for a tiny picture: it gets the still pictures
    if (!q.has('live')) { const c = gl.getContext(), one = new Uint8Array(4), ms = []; for (let i = 0; i < 3; i++) { const t = performance.now(); frame(0, 0, 320, 180, 1); gl.setRenderTarget(null); c.readPixels(0, 0, 1, 1, c.RGBA, c.UNSIGNED_BYTE, one); ms.push(performance.now() - t); } if (Math.min(...ms) > 120) throw new Error('too slow here, ' + Math.round(Math.min(...ms)) + ' ms'); }
    frame(0, p, innerWidth, innerHeight, most()); requestAnimationFrame(tick);
  }
  root.classList.add('live'); window.stageReady = true; canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); pictures(); });
}
if (q.has('pictures')) { root.classList.add('pictures'); window.stageReady = true; } else start().catch((e) => { console.warn('The live stage is off:', e.message); root.classList.add('pictures'); window.stageReady = true; });
