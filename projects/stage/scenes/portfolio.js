import { BufferGeometry, BufferAttribute, Mesh, DataTexture, RGBAFormat } from '../../ai-collaboration/vendor/three.js';

// left pages of the spreads that turn, and the first and last spread of each chapter
const L = [6, 8, 10, 12, 14, 16, 20, 22, 24, 26, 28, 32, 34, 36, 38, 40], STOP = [[0, 0], [0, 2], [3, 5], [6, 7], [8, 10], [11, 13], [14, 14], [15, 15]], LAST = STOP.length;
const ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a + (b - a) * k;
const near = (p) => ease((p - .42) / .62) * (1 - ease((p - LAST + .02) / .6)); // 1 while the open spread fills the window
let atRest = false; // true while the page pictures lie over the book and nothing moves
const X = 0, Y = 3.66, W = 10, H = 7.5; let face = -1.2; // where the book stands; face is the front of the pages
// the spread as large as the window allows, between the menu above and the words below: pixels per meter and the middle of the free room
const fit = (w, h) => { const tall = w < h, top = tall ? 64 : 78, foot = tall ? Math.max(210, h * .38) : 124, room = h - top - foot; return [Math.min(w * (tall ? 1 : .986) / (2 * W), room / H), top + room / 2]; };
export default {
  cam: [[0, 184, 7, 0, 6.5, 0, 23.5, 43, 19, 0, .02], [1, 180, 3, 0, 7.4, 0, 14, 24, 17, 0, 0], [LAST, 180, 3, 0, 7.4, 0, 14, 24, 17, 0, 0], [LAST + 1.4, 184, 12, 0, 6.6, 0, 24, 43, 19, 0, 0]],
  camTall: [[0, 183, 7, 0, 7.2, 0, 36, 25.5, 17, 0, -.05], [1, 180, 4, 0, 7.4, 0, 24, 21.4, 16, 0, -.1], [LAST, 180, 4, 0, 7.4, 0, 24, 21.4, 16, 0, -.1], [LAST + 1.4, 184, 12, 0, 6.6, 0, 34, 27, 17, 0, 0]],
  clouds: [[-.88, .56, .14, .074, 1], [-.46, .70, .36, .05, 2], [.46, .70, .36, .05, 3], [.90, .54, .2, .068, 4]],
  plain: true, day: (p) => 1 - .66 * near(p), sway: (p) => 1 - near(p),
  frame(v, p, w, h) {
    const k = near(p); if (!k) return; const [px, mid] = fit(w, h), full = h / px, now = Math.max(v[5], v[6] / Math.min(w / h, 16 / 9));
    v[0] = mix(v[0], 180, k); v[1] = mix(v[1], 0, k); v[2] = mix(v[2], X, k); v[3] = mix(v[3], Y + H / 2, k); v[4] = mix(v[4], face, k); v[5] = Math.exp(mix(Math.log(now), Math.log(full), k)); v[6] = v[5] * .1; v[7] = mix(v[7], 12, k); v[8] *= 1 - k; v[9] = mix(v[9], 2 * mid / h - 1, k);
  },
  idle: () => atRest,
  async setup(api) {
    const { gl, meta, scene, material, texture, picture, post, U, MOVE, phone } = api, [bx, by, bz, , , e0, g0, tau] = meta.book, root = document.documentElement, q0 = new URLSearchParams(location.search), still = root.classList.contains('still') || q0.has('still');
    let rise = 0; for (let i = 0; i < 400; i++) rise += Math.sin(e0 + (g0 - e0) * Math.exp(-(i + .5) / 400 / tau)) / 400; rise = rise * W + .06; face = bz + rise;
    const grey = new DataTexture(new Uint8Array([150, 150, 150, 255]), 1, 1, RGBAFormat); grey.needsUpdate = true;
    // pages come in small, then sharp, and leave the memory again when they are far away
    const P = new Map(), file = (n, l) => `full-portfolio/${String(n).padStart(2, '0')}${['-s', '-m', ''][l - 1]}.webp`, best = phone ? 2 : 3;
    const load = async (n, l) => { let q = P.get(n); if (!q) { q = { tex: grey, level: 0, busy: 0 }; P.set(n, q); } if (q.busy >= l) return; q.busy = l; const im = await picture(file(n, l)).catch(() => null); if (!im || P.get(n) !== q || q.level >= l) return; if (q.tex !== grey) q.tex.dispose(); q.tex = texture(gl, im); q.level = l; };
    const tex = (n) => P.get(n)?.tex || grey, both = (n, l) => { load(n, l); load(n + 1, l); };
    const nx = 48, pos = [], ix = []; for (let i = 0; i <= nx; i++) for (let j = 0; j < 2; j++) pos.push((i / nx) ** 1.6, j, 0); for (let i = 0; i < nx; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    const geo = new BufferGeometry(); geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); geo.setIndex(ix); const uFlat = { value: 0 }, uPage = { value: 1 };
    const leaf = (off) => { const u = { uT: { value: 0 }, uA: { value: grey }, uB: { value: grey }, uOff: { value: off }, uFlat, uPage }; const m = new Mesh(geo, material(`in vec3 position; out vec2 vUv; out vec3 vN; uniform float uT,uOff,uFlat;
      float ang(float u){ float r=(${e0.toFixed(4)}+${(g0 - e0).toFixed(4)}*exp(-u/${tau.toFixed(3)}))*(1.-uFlat), s=clamp(uT*1.42-.42*u,0.,1.); s=s*s*(3.-2.*s); return mix(r,3.14159265-r,s); }
      void main(){ float u=position.x; vec2 q=vec2(0.); float d=u/22.; for(int i=0;i<22;i++){ float a=ang((float(i)+.5)*d); q+=vec2(cos(a),sin(a))*d; } float a=ang(u); vN=vec3(-sin(a),0.,cos(a)); vUv=vec2(u,position.y);
        vec3 p=vec3(${bx.toFixed(3)}+q.x*${W.toFixed(3)},${by.toFixed(3)}+${H.toFixed(3)}*(1.-position.y),${bz.toFixed(3)}+${rise.toFixed(3)}*uFlat+q.y*${W.toFixed(3)})+vN*uOff*(uT>.5?-1.:1.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    `in vec2 vUv; in vec3 vN; uniform sampler2D uA,uB; uniform float uFlat,uPage;
      vec3 undo(vec3 y){ y=min(y,vec3(.955)); vec3 x=y; for(int i=0;i<4;i++) x-=(.78*x+.22*x*x*(3.-2.*x)-y)/(.78+1.32*x*(1.-x)); return mix(x,.72-log(max(1.-(x-.72)/.28,.02))/2.6,step(.72,x))/1.45; } // the later steps of the picture taken back, so that a page keeps its colors
      void main(){ bool f=gl_FrontFacing; vec2 q=f?vUv:vec2(1.-vUv.x,vUv.y); vec3 c=f?texture(uA,q).rgb:texture(uB,q).rgb; c=mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c)); vec3 n=normalize(vN)*(f?1.:-1.);
        float l=(.50+.30*max(dot(n,uKey),0.)+.10*n.z)*mix(.62,1.,smoothstep(0.,.16,vUv.x)), k=mix(.80,1.,smoothstep(0.,.035,vUv.x))*(.55+.45*abs(n.z)); o=vec4(mix(c*l*uDay*1.02,undo(c*k)*uPage,uFlat),1.); }`, u, { side: 2 })); m.frustumCulled = false; scene.add(m); return u; };
    const base = leaf(.012), last = leaf(.012), turn = leaf(.03); base.uT.value = 0; last.uT.value = 1;
    // the shadow of the title is a picture of its own on the ground: it leaves together with the letters
    const uGone = { value: 0 }, G = [-13.2, 10.8, 9, 2.4], gg = new BufferGeometry(); gg.setAttribute('position', new BufferAttribute(new Float32Array([G[0], .012, G[2], G[1], .012, G[2], G[1], .012, G[3], G[0], .012, G[3]]), 3)); gg.setIndex([0, 1, 2, 0, 2, 3]);
    const under = new Mesh(gg, material(`in vec3 position; out vec2 vUv; void main(){ vUv=vec2((position.x-(${G[0].toFixed(1)}))/${(G[1] - G[0]).toFixed(1)},(${G[2].toFixed(1)}-position.z)/${(G[2] - G[3]).toFixed(1)}); gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
      'in vec2 vUv; uniform sampler2D tT; uniform float uGone; void main(){ o=vec4(0.,0.,0.,texture(tT,vUv).r*(1.-uGone)); }', { tT: { value: texture(gl, await picture('stage/scenes/portfolio-title.webp'), true, true) }, uGone }, { transparent: true, depthWrite: false, side: 2 })); under.frustumCulled = false; under.renderOrder = -1; scene.add(under);
    const { iP } = api.people, riders = []; for (let i = 0; i < iP.count; i++) if (Math.abs(iP.getY(i) - 3.35) < .02 && Math.abs(iP.getZ(i) - 5.05) < .3) riders.push([i, iP.getY(i)]); // the ones on top of the title go down with it
    const force = q0.get('leaf'); let c = 0, before = 0; const rest = () => L.reduce((a, n) => a.then(() => Promise.all([load(n, 1), load(n + 1, 1)])), Promise.resolve()); setTimeout(rest, still ? 0 : 900); await Promise.all([6, 7, 8, 9].map((n) => load(n, still ? best : 1)));
    const flat = (k) => Math.min(L.length - 1, Math.max(0, k)), left = (k) => L[flat(k)], right = (k) => L[flat(k)] + 1;
    // which spread is open at a place of the story, and the place where a spread is open
    const open = (p) => { const i = Math.min(LAST - 1, Math.floor(p)), [a, b] = STOP[i], n = b - a + 1; return i ? a + Math.min(n - 1, Math.max(0, Math.floor((p - i - .04) / .92 * n))) : 0; };
    const place = (j) => { const i = STOP.findIndex(([a, b], k) => k && j >= a && j <= b), [a, b] = STOP[i]; return i + .04 + .92 * (j - a + .5) / (b - a + 1); };
    // arrows and arrow keys turn one spread further
    const go = (d) => { const j = open(api.now()) + d; if (j < 0) scrollTo({ top: 0, behavior: 'smooth' }); else if (j < L.length) api.go(place(j)); else document.getElementById('book').scrollIntoView({ behavior: 'smooth' }); };
    document.querySelectorAll('.turns button').forEach((b) => b.addEventListener('click', () => go(+b.dataset.by))); addEventListener('keydown', (e) => { if (root.dataset.now !== 'chapter' || e.ctrlKey || e.metaKey || e.altKey) return; const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); go(d); } });
    const vig = post.u.uVig.value, soft = post.u.uSoft.value;
    // At rest the pages are real pictures laid exactly over the book: sharp on every screen, however much or little the graphics card can do.
    const sheet = document.createElement('div'), SI = [new Image(), new Image()], next = [new Image(), new Image()]; sheet.id = 'sheet'; sheet.setAttribute('aria-hidden', 'true'); let have = 0, ready = 0, size = '', ahead = 0;
    SI.forEach((i) => { i.alt = ''; i.decoding = 'async'; i.draggable = false; sheet.append(i); }); document.getElementById('backdrop').append(sheet);
    const fill = (i, n) => { const f = `full-portfolio/${String(n).padStart(2, '0')}`; i.sizes = size; i.srcset = `${f}.webp 1800w, ${f}-l.webp 2880w`; i.src = `${f}.webp`; return i.decode(); };
    const lay = () => { const w = innerWidth, h = innerHeight, [px, mid] = fit(w, h), now = `${Math.max(700, Math.ceil(W * px))}px`; sheet.style.cssText = `left:${w / 2 - W * px}px;top:${mid - H * px / 2}px;width:${2 * W * px}px;height:${H * px}px`; if (now !== size) { size = now; have = ready = ahead = 0; } };
    const bring = (n) => { if (have === n) return; have = n; ready = 0; Promise.all([fill(SI[0], n), fill(SI[1], n + 1)]).then(() => { if (have === n) ready = n; }).catch(() => {}); };
    addEventListener('resize', () => { atRest = false; sheet.classList.remove('on'); }); lay();
    return (t, p) => {
      const k0 = near(p), end = ease((p - LAST + .28) / .85); uFlat.value = k0; uPage.value = mix(1, .17, end); U.uBody.value = Math.max(0, 1 - k0 * 1.6); post.u.uVig.value = vig * (1 - k0); post.u.uSoft.value = soft * (1 - k0); { const up = 24 * ease((p - .04) / .5) * (1 - ease((p - LAST + .02) / .6)); for (const c of api.clouds.items) c.uUp.value = up; }
      { const sunk = ease(k0 * 1.35); MOVE[1].makeTranslation(0, -4.4 * sunk, 0); uGone.value = sunk; under.visible = sunk < 1; for (const [i, y] of riders) iP.setY(i, y - 4.4 * sunk); iP.needsUpdate = true; }
      // no page turns before the camera shows the whole spread
      const paused = root.classList.contains('paused'), want = p >= LAST ? L.length - 1 : open(p), to = k0 < .9995 && p < 2 && want > c && !still ? Math.ceil(c - 1e-3) : want;
      const dt = Math.min(.1, Math.max(0, t - before)); before = t; const far = to - c; if (still || paused) c = to; else c += Math.sign(far) * Math.min(Math.abs(far), dt * Math.max(1.05, Math.abs(far) * 1.6)); if (force) c = +force;
      const k = Math.min(L.length - 2, Math.floor(c + 1e-4)), s = Math.min(1, Math.max(0, c - k)), sharp = still || k0 > .3 ? best : 2;
      both(left(k), 2); both(left(k + 1), 2); if (sharp > 2) { both(left(to), 3); if (s < .02 && k !== to) both(left(k), 3); } for (const j of [k - 1, k + 2, to + 1]) if (j >= 0 && j < L.length) both(left(j), 2);
      last.uB.value = tex(left(k)); turn.uA.value = tex(right(k)); turn.uB.value = tex(left(k + 1)); base.uA.value = tex(right(k + 1)); turn.uT.value = s;
      // the pictures of the spread that comes next are fetched while its page still turns
      if (k0 > .5) { if (!sheet.classList.contains('on')) lay(); bring(left(to)); } const on = k0 > .9995 && c === to && ready === left(to); if (on !== atRest) { atRest = on; sheet.classList.toggle('on', on); }
      if (on && ahead !== left(to)) { ahead = left(to); const n = left(to + 1); if (n !== ahead) { fill(next[0], n).catch(() => {}); fill(next[1], n + 1).catch(() => {}); } }
      for (const [n, q] of P) { const far = Math.abs(L.indexOf(n - n % 2) - to); if ((q.level === 3 && far > 2) || (q.level === 2 && far > 5)) { q.tex.dispose(); P.delete(n); load(n, 1); } }
    };
  },
};
