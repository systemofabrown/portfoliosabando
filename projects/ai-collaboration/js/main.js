// AI Collaboration: a clay model that opens up as you scroll and shows its pipes, ducts and cables at work.
import { WebGLRenderer, Scene, PerspectiveCamera, Vector3, NoToneMapping, LinearSRGBColorSpace } from '../vendor/three.js';
import { pack, picture } from './data.js';
import { Post } from './post.js';
import { U, buildStage, buildClouds } from './stage.js';
import { buildFlow } from './flow.js';
import { buildEffects } from './effects.js';
import { buildPeople } from './people.js';
import { CHAPTERS, FOGGY, camera, tell } from './story.js';
import { SIZES } from './sizes.js';

const deg = Math.PI / 180, $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], root = document.documentElement;
const canvas = $('#stage'), at = new URL('../data/', import.meta.url).href, q = new URLSearchParams(location.search);
const phone = matchMedia('(max-width: 820px), (pointer: coarse)').matches;

// Many computers have animations switched off for speed, so the model runs there too: the camera only moves when you scroll,
// and those visitors get a button that stops the rest (people, water, current). The choice is kept in that browser.
const less = matchMedia('(prefers-reduced-motion: reduce)'), button = $('#motion'); let paused = false; try { paused = less.matches && localStorage.getItem('motion') === 'off'; } catch { /* no storage here */ }
function motion() { root.classList.toggle('paused', paused); button.hidden = !less.matches && !paused; button.title = paused ? 'Play motion' : 'Pause motion'; button.setAttribute('aria-label', button.title); }
button.addEventListener('click', () => { paused = !paused; motion(); try { localStorage.setItem('motion', paused ? 'off' : 'on'); } catch { /* no storage here */ } }); less.addEventListener('change', motion); motion();

async function start() {
  const gl = new WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  gl.toneMapping = NoToneMapping; gl.outputColorSpace = LinearSRGBColorSpace; gl.autoClear = false; gl.setPixelRatio(1);
  const small = phone || gl.capabilities.maxTextureSize < 8192 ? '-m' : '';
  const packs = ['hall', 'parts', 'hill', 'props', 'clouds', 'flow', 'water', 'people'], pics = ['closed_S', 'open_S', 'closed_H', 'open_H', 'closed_P', 'closed_N', 'closed_D', ...[0, 1, 2, 3].flatMap((i) => ['night' + i + '_S', 'night' + i + '_H'])], big = { closed_S: 1, open_S: 1, closed_H: 1, open_H: 1 };
  const d = {}, sizes = SIZES, total = [...packs.map((k) => sizes[k + '.bin'] || 3e5), ...pics.map((k) => sizes[k + (big[k] ? small : '') + '.webp'] || 3e5)].reduce((a, b) => a + b, 0); let got = 0;
  const bar = $('#load i'), on = (n) => { got += n; if (bar) bar.style.transform = `scaleX(${Math.min(1, got / total)})`; };
  await Promise.all([...packs.map(async (k) => { d[k] = await pack(at + k + '.bin', on); }), ...pics.map(async (k) => { d[k] = await picture(at + k + (big[k] ? small : '') + '.webp', on); })]);

  const scene = new Scene(), cam = new PerspectiveCamera(20, 1, 10, 6000), post = new Post(gl), stage = buildStage(gl, d); scene.add(stage.all);
  const clouds = buildClouds(d.clouds, stage.meta, [[-69, -20, 41, 6.6, 1], [-54, -46, 66, 7.6, 5], [40, -84, 64, 6.4, 3], [71, -6, 43, 6.2, 4], [92, -70, 58, 5.4, 2], [109, 251, 18.5, 3.6, 2, 1], [109, 251, -46.5, 3.6, 4, 1]]); scene.add(clouds.group);
  const flow = buildFlow(d.flow, phone), fx = buildEffects(d.flow, d.water, phone), people = buildPeople(d.people); scene.add(flow.all, fx.all, people.all);

  const v = { az: 0, el: 0, x: 0, y: 0, z: 0, h: 1, w: 1, fov: 1, sx: 0, sy: 0 }, look = { x: 0, y: 0, tx: 0, ty: 0 }, target = new Vector3();
  function place(p, w, h) {
    camera(p, v); if (window.stageCam) Object.assign(v, window.stageCam); const asp = w / h, tall = Math.min(1, Math.max(0, (1.25 - asp) / .6)); let H = Math.max(v.h, v.w / asp);
    const D = H / 2 / Math.tan(v.fov * deg / 2), a = (v.az + look.x * 3.2) * deg, e = (v.el - look.y * 2) * deg; target.set(v.x, v.y, v.z);
    cam.fov = v.fov; cam.aspect = asp; cam.near = Math.max(4, D - 1000); cam.far = D + 2800; cam.position.set(v.x + Math.sin(a) * Math.cos(e) * D, v.y + Math.sin(e) * D, v.z - Math.cos(a) * Math.cos(e) * D); cam.lookAt(target); cam.updateProjectionMatrix();
    const on = Math.min(1, Math.max(0, (p - .95) / .4)) * Math.min(1, Math.max(0, (13.5 - p) / .5)); post.u.uScrim.value.set(.78 * on * (1 - tall), .78 * on * tall, 0);
    const ends = 1 - Math.min(1, Math.max(0, p)) + Math.min(1, Math.max(0, (p - 12.6) / 1)), side = v.sx * (1 - tall) - .19 * tall * Math.min(1, ends), up = v.sy - .30 * tall * Math.min(1, Math.max(0, p)); cam.projectionMatrix.elements[8] += side; cam.projectionMatrix.elements[9] += up; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld();
  }
  function frame(t, p, w, h, dpr) {
    const W = Math.max(2, Math.round(w * dpr)), H = Math.max(2, Math.round(h * dpr)); if (canvas.width !== W || canvas.height !== H) gl.setSize(W, H, false);
    post.size(W, H, phone ? 2 : 4); U.uTime.value = t; tell(p, { clouds, fx, flow, post, stage, lampS: fx.lampS }); people.step(t); place(p, w, h);
    gl.setRenderTarget(post.main); gl.setClearColor(FOGGY, 1); gl.clear(); gl.render(scene, cam); post.draw(t);
  }

  // where on the page we are, as a number of the story
  const chap = $$('[data-chapter]').map((el) => ({ el, i: CHAPTERS.findIndex((c) => c[0] === el.dataset.chapter) })); let tops = [];
  const measure = () => { const y = scrollY; tops = chap.map((c) => { const r = c.el.getBoundingClientRect(), last = c.i === CHAPTERS.length - 1; return [r.top + y - (last ? innerHeight : 0), last ? innerHeight * 1.4 : r.height]; }); tops[tops.length - 2][1] = tops[tops.length - 1][0] - tops[tops.length - 2][0]; };
  const read = () => { const y = scrollY; let k = 0; while (k < chap.length - 1 && y >= tops[k + 1][0]) k++; const [o, h] = tops[k], i = chap[k].i, a = CHAPTERS[i][1], b = i + 1 < CHAPTERS.length ? CHAPTERS[i + 1][1] : a + 1.4; return a + Math.min(1, Math.max(0, (y - o) / h)) * (b - a); };
  addEventListener('resize', measure); measure(); if (document.fonts) document.fonts.ready.then(measure); new ResizeObserver(measure).observe(document.body);
  if (!phone) addEventListener('pointermove', (e) => { look.tx = e.clientX / innerWidth * 2 - 1; look.ty = e.clientY / innerHeight * 2 - 1; }, { passive: true });

  const labels = $$('#labels span').map((el) => { const [x, y, z, a, b, z0] = el.dataset.at.split(' ').map(Number); return { el, p: new Vector3(x, y, z), a, b, l: z0 || y }; }), s = new Vector3();
  const KA = [84.58, 95.08, 105.58], up = (y) => KA.reduce((r, k, i) => r + (y > k ? U.uGap.value.getComponent(i) : 0), 0);
  function pin(p, w, h) {
    for (const L of labels) {
      let o = p > L.a && p < L.b; if (!o && !L.on) continue;
      s.copy(L.p); s.y += up(L.l); s.project(cam); const x = (s.x * .5 + .5) * w, y = (-s.y * .5 + .5) * h; if (x < 60 || x > w - 60 || y < 80) o = false; // no half words at the edge
      L.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; if (o !== L.on) { L.on = o; L.el.classList.toggle('on', o); }
    }
  }
  const caps = $$('.cap'), links = $$('#index a'), LIQ = { air: '#6fb0ff', water: '#38c4ff', fire: '#ff4c42', power: '#ffd23c' }; let shown = '';
  function mark(p) {
    let k = 0; while (k < CHAPTERS.length - 1 && p >= CHAPTERS[k + 1][1] - .12) k++; const name = CHAPTERS[k][0];
    for (const c of caps) { const i = CHAPTERS.findIndex((q) => q[0] === c.dataset.cap), a = CHAPTERS[i][1], b = CHAPTERS[i + 1][1], x = p < a + .28 ? (p - a - (i ? .06 : -1)) / .22 : (b - .06 - p) / .2; const o = Math.min(1, Math.max(0, x)); c.style.opacity = o; c.style.visibility = o ? 'visible' : 'hidden'; c.style.setProperty('--y', ((1 - o) * (p < a + .3 ? 26 : -26)).toFixed(1) + 'px'); }
    if (name !== shown) { shown = name; root.dataset.now = name; links.forEach((a) => a.toggleAttribute('aria-current', a.dataset.to === name)); root.style.setProperty('--liq', LIQ[name] || '#fff'); }
  }

  let p = read(), last = 0, clock = 0, awake = 0, n = 0, drawn = '', over = false;
  // sharpness: as many pixels as the screen has, up to about five million, fewer if the graphics card cannot keep up
  const most = () => Math.min(devicePixelRatio || 1, phone ? 1.5 : 2, Math.sqrt((phone ? 2.2e6 : 5.2e6) / (innerWidth * innerHeight))); let keep = 1, before = 1, sum = 0, past = 0, settled = false; const took = [];
  function pace(dt) {
    if (settled || awake < 1.5) return; sum += dt = Math.min(dt, 3); if (took.push(dt) < 60 && (sum < 3 || took.length < 3)) return; const avg = took.sort((a, b) => a - b)[took.length >> 1]; sum = took.length = 0; // the middle one, so that a hiccup does not count
    if (past && avg > past * .93) { keep = before; settled = true; } // fewer pixels did not help, so take them back
    else if (avg > .024 && keep > .45) { before = keep; past = avg; keep *= .8; } else past = 0;
  }
  function pictures() { if (over) return; over = true; const c = root.dataset.now, el = c && $(`[data-chapter=${c}]`); root.classList.remove('live'); root.classList.add('pictures'); if (el && c !== 'open' && c !== 'end') el.scrollIntoView(); }
  document.addEventListener('visibilitychange', () => { last = 0; });
  function tick(now) {
    if (over) return; requestAnimationFrame(tick); if (document.hidden) { last = now; return; }
    const raw = last ? (now - last) / 1000 : 0, dt = Math.min(.1, raw); last = now; awake += raw; if (!paused) clock += dt; const to = read(); p += (to - p) * (1 - Math.exp(-dt * 5.5)); if (Math.abs(to - p) < 1e-4) p = to;
    look.x += ((paused ? 0 : look.tx) - look.x) * (1 - Math.exp(-dt * 3)); look.y += ((paused ? 0 : look.ty) - look.y) * (1 - Math.exp(-dt * 3));
    const state = [p, look.x.toFixed(4), look.y.toFixed(4), innerWidth, innerHeight, keep].join(); if (paused && state === drawn) return; drawn = state; // paused and nothing has changed
    if (p > 14.95 && to > 14.95 && n++ % 3) return; // behind the text the model only idles
    frame(clock, p, innerWidth, innerHeight, most() * keep); pin(p, innerWidth, innerHeight); mark(p); if (p < 14.9 && !paused) pace(raw);
  }
  // everything is made ready once, out of sight, so that no chapter stutters when it first comes up
  await gl.compileAsync(scene, cam).catch(() => {}); const hidden = []; scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } }); post.size(64, 36, phone ? 2 : 4); place(0, 64, 36); gl.setRenderTarget(post.main); gl.clear(); gl.render(scene, cam); hidden.forEach((o) => { o.visible = false; });
  if (q.has('still')) { // for making pictures: stageAt(place in the story, seconds, sharpness)
    window.stageParts = { scene, stage, flow, fx, people, clouds }; root.classList.add('still');
    window.stageAt = (pp, t, ratio = 1) => { frame(t, pp, innerWidth, innerHeight, ratio); pin(pp, innerWidth, innerHeight); mark(pp); }; window.stageAt(0, 1.5);
  } else {
    // a computer without a graphics card needs a tenth of a second and more even for a tiny picture: it gets the still pictures
    if (!q.has('live')) { const c = gl.getContext(), one = new Uint8Array(4), ms = []; for (let i = 0; i < 3; i++) { const t = performance.now(); frame(0, 3, 320, 180, 1); gl.setRenderTarget(null); c.readPixels(0, 0, 1, 1, c.RGBA, c.UNSIGNED_BYTE, one); ms.push(performance.now() - t); } if (Math.min(...ms) > 120) throw new Error('too slow here, ' + Math.round(Math.min(...ms)) + ' ms'); }
    frame(0, p, innerWidth, innerHeight, most()); requestAnimationFrame(tick);
  }
  root.classList.add('live'); window.stageReady = true; canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); pictures(); });
}
start().catch((e) => { console.warn('The live model is off:', e.message); root.classList.add('pictures'); window.stageReady = true; });
