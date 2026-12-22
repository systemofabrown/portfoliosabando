// Draws the picture: shadows, the scene in high dynamic range, soft focus, glow, colour. Lowers its own quality when the device is slow.
import * as THREE from 'three';
import { G } from './glsl.js';

export const LAYER = { NORMAL: 0, CAST: 1, CAST_OWN: 2, ACTOR: 3 };    // CAST: drawn into shadows with the plain depth material; CAST_OWN: brings its own
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const QV = 'varying vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';

export const TIERS = {
  // px: pixels drawn per screen point at most, lo: how far that may fall when the device is slow; turn: how far (radians) the sun moves before the near and the far shadows are drawn again, and at least how many frames apart
  high: { px: 1.5, lo: .6, msaa: 4, shadow: 4096, near: 2048, turn: [.0006, 2, .0012, 6], dof: true, bloom: true, trees: 1, detail: 2, reach: 1 },
  mid: { px: 1.6, lo: .55, msaa: 4, shadow: 2048, near: 2048, turn: [.0012, 4, .0030, 14], dof: true, bloom: true, trees: .7, detail: 1, reach: 0.75 },
  low: { px: 2, lo: .55, msaa: 4, shadow: 2048, near: 1536, turn: [.0036, 24, .0080, 60], phone: true, dof: false, bloom: true, trees: .4, detail: 0, reach: 0.5 },
  least: { px: 1.5, lo: .6, msaa: 0, shadow: 1024, near: 1024, turn: [.0100, 60, .0200, 150], phone: true, dof: false, bloom: false, trees: .2, detail: 0, reach: 0.3 },
};

export class Renderer {
  constructor(canvas, tier) {
    this.tierName = tier; this.T = TIERS[tier]; G.uLean.value = this.T.phone ? 1 : 0;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false });
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false; r.autoClear = false; r.setPixelRatio(1);
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(50, 1, 1, 60000);
    this.camera.layers.enable(LAYER.CAST);
    this.scale = 1; this.ms = 16; this.fresh();
    this.dof = { on: false, focus: 100, amount: 0 }; this.vig = 1; this.exposure = 1; this.fade = 0; this.sat = 1;
    this.focusPoint = new THREE.Vector3(); this.focusRadius = 1400;
    this._probe(); this._shadows(); this._post();
  }
  // smooth edges need a buffer with several samples a pixel; a device that cannot make one goes without
  _probe() { if (!this.T.msaa) return; const gl = this.r.getContext(), t = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, samples: this.T.msaa, depthTexture: new THREE.DepthTexture(8, 8, THREE.UnsignedIntType) }); this.r.setRenderTarget(t); this.r.clear(true, true, false); const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; this.r.setRenderTarget(null); t.depthTexture.dispose(); t.dispose(); if (!ok) for (const k in TIERS) TIERS[k].msaa = 0; }
  // ---------------------------------------------------------------- shadows
  _shadows() {
    const mk = (n) => { const d = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.magFilter = d.minFilter = THREE.LinearFilter;
      return new THREE.WebGLRenderTarget(n, n, { depthTexture: d, depthBuffer: true, stencilBuffer: false, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); };
    this.sh = [mk(this.T.near), mk(this.T.shadow)];
    G.uSh0.value = this.sh[0].depthTexture; G.uSh1.value = this.sh[1].depthTexture;
    this.shA = mk(this.T.phone ? 512 : 768); G.uSh2.value = this.shA.depthTexture; this.aCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.r.initRenderTarget(this.shA); this.actor ||= { on: false, c: new THREE.Vector3(), r: 1.4 };
    this.shCam = [0, 1].map(() => { const c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); return c; });
    this.shState = [{ sun: new THREE.Vector3(), c: new THREE.Vector3(), r: 0, age: 1e9 }, { sun: new THREE.Vector3(), c: new THREE.Vector3(), r: 0, age: 1e9 }];
    this.depthMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.6, polygonOffsetUnits: 3, uniforms: { uClip0: G.uClip0, uClip1: G.uClip1 },
      vertexShader: `varying vec3 vW; void main(){ vec4 p = vec4(position, 1.);
        #ifdef USE_INSTANCING
        p = instanceMatrix * p;
        #endif
        p = modelMatrix * p; vW = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
      fragmentShader: 'varying vec3 vW; uniform vec4 uClip0, uClip1; void main(){ if (dot(uClip0.xyz, vW) > uClip0.w || dot(uClip1.xyz, vW) > uClip1.w) discard; gl_FragColor = vec4(1.); }' });
    this.town = { c: new THREE.Vector3(60, 200, 60), r: 1150 };
  }
  shadowsDirty() { for (const s of this.shState) s.age = 1e9; }
  _drawShadow(i, c, r) {
    const st = this.shState[i], cam = this.shCam[i], sun = G.uSun.value, n = this.sh[i].width, q = this._m || (this._m = new THREE.Matrix4());
    // snap the centre to whole texels so edges do not crawl
    cam.up.set(0, 1, 0); if (Math.abs(sun.y) > .99) cam.up.set(0, 0, 1);
    cam.position.copy(c).addScaledVector(sun, r * 2.2 + 400); cam.lookAt(c); cam.updateMatrixWorld(true);
    const t = 2 * r / n, v = this._v || (this._v = new THREE.Vector3()); v.copy(c).applyMatrix4(cam.matrixWorldInverse);
    const ox = Math.round(v.x / t) * t - v.x, oy = Math.round(v.y / t) * t - v.y;
    cam.left = -r + ox; cam.right = r + ox; cam.top = r + oy; cam.bottom = -r + oy; cam.near = 1; cam.far = r * 4.4 + 1000; cam.updateProjectionMatrix();
    const R = this.r, sc = this.scene, bg = sc.background; sc.background = null;
    R.setRenderTarget(this.sh[i]); R.clear(true, true, false);
    sc.overrideMaterial = this.depthMat; cam.layers.set(LAYER.CAST); R.render(sc, cam);
    sc.overrideMaterial = null; cam.layers.set(LAYER.CAST_OWN); R.render(sc, cam);
    sc.background = bg;
    q.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    (i ? G.uSm1 : G.uSm0).value.copy(q);
    const p = G.uShP.value; if (i) { p.y = 1 / n; p.w = t * 1.7; } else { p.x = 1 / n; p.z = t * 1.8; }
    st.sun.copy(sun); st.c.copy(c); st.r = r; st.age = 0;
  }
  updateShadows(force) {
    const sun = G.uSun.value, near = this.shState[0], far = this.shState[1]; near.age++; far.age++;
    const [tn, en, tf, ef] = this.T.turn;                     // on a phone far apart, and never both in one frame: each costs as much as a whole picture
    const rN = Math.min(this.focusRadius, 700), moved = near.c.distanceTo(this.focusPoint) > rN * .18 || Math.abs(near.r - rN) > rN * .15;
    const dn = near.sun.distanceTo(sun), df = far.sun.distanceTo(sun);
    if (force || near.age > 1e6 || moved || (dn > tn && near.age >= en)) this._drawShadow(0, this.focusPoint, rN);
    if (force || far.age > 1e6 || (df > tf && far.age >= ef && (near.age > 1 || !this.T.phone))) this._drawShadow(1, this.town.c, this.town.r);
  }
  // whoever you are out there (walker, drone, hawk) has a small sharp shadow map of its own, drawn every frame
  _drawActor() {
    const a = this.actor; G.uActor.value = a.on ? 1 : 0; if (!a.on) return; const cam = this.aCam, sun = G.uSun.value, r = a.r, R = this.r, q = this._ma || (this._ma = new THREE.Matrix4()); cam.up.set(0, Math.abs(sun.y) > .99 ? 0 : 1, Math.abs(sun.y) > .99 ? 1 : 0);
    cam.position.copy(a.c).addScaledVector(sun, r * 2 + 1); cam.lookAt(a.c); cam.left = cam.bottom = -r; cam.right = cam.top = r; cam.near = .1; cam.far = r * 4 + 2; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    R.setRenderTarget(this.shA); R.clear(true, true, false); cam.layers.set(LAYER.ACTOR); R.render(this.scene, cam); q.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse); G.uSm2.value.copy(q);
  }
  // ---------------------------------------------------------------- post
  _post() {
    const quad = (frag, uniforms) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: QV, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false })); m.frustumCulled = false; const s = new THREE.Scene(); s.add(m); s.u = uniforms; return s; };
    this.qcam = new THREE.Camera();
    this.pDown = quad(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float th; void main(){ vec3 c = vec3(0.); for (int y = -1; y <= 1; y += 2) for (int x = -1; x <= 1; x += 2) { vec3 s = min(texture2D(t, vUv + px * vec2(x, y)).rgb, vec3(24.)); float l = max(s.r, max(s.g, s.b)); c += th > 0. ? s * smoothstep(th, th * 2.2, l) : s; } gl_FragColor = vec4(c * .25, 1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } });
    this.pUp = quad(`varying vec2 vUv; uniform sampler2D t, u; uniform vec2 px; uniform float k; void main(){ vec3 c = texture2D(t, vUv).rgb * 4.; for (int i = 0; i < 4; i++) { vec2 o = i == 0 ? vec2(1, 0) : i == 1 ? vec2(-1, 0) : i == 2 ? vec2(0, 1) : vec2(0, -1); c += texture2D(t, vUv + o * px * 2.).rgb * 2.; vec2 d = i == 0 ? vec2(1, 1) : i == 1 ? vec2(-1, 1) : i == 2 ? vec2(1, -1) : vec2(-1, -1); c += texture2D(t, vUv + d * px * 1.5).rgb; } gl_FragColor = vec4(c / 16. * k + texture2D(u, vUv).rgb, 1.); }`, { t: { value: null }, u: { value: null }, px: { value: new THREE.Vector2() }, k: { value: .8 } });
    this.pDof = quad(`varying vec2 vUv; uniform sampler2D t; uniform highp sampler2D d; uniform vec2 px; uniform vec4 cam; uniform vec3 f; 
      float lin(float z){ return cam.z > .5 ? mix(cam.x, cam.y, z) : cam.x * cam.y / (cam.y - z * (cam.y - cam.x)); }
      float coc(vec2 u){ float z = lin(texture2D(d, u).r); float q = z - f.x; q = sign(q) * max(abs(q) - cam.w, 0.); return clamp(q / z * f.y, -f.z * .75, f.z); }
      void main(){ float c0 = coc(vUv); vec3 s = min(texture2D(t, vUv).rgb, vec3(16.)); float w = 1.; float R = f.z; float mx = abs(c0);
        for (int i = 0; i < 26; i++) { float a = float(i) * 2.39996, r = sqrt((float(i) + .5) / 26.) * R; vec2 o = vec2(cos(a), sin(a)) * r; vec2 u = vUv + o * px; float c = coc(u); float k = smoothstep(r - 1.2, r + .6, c < c0 ? abs(c) : min(abs(c), abs(c0) * 1.6)); s += min(texture2D(t, u).rgb, vec3(16.)) * k; w += k; mx = max(mx, k * abs(c) * step(c, c0)); }
        gl_FragColor = vec4(s / w, clamp(mx / 1.6, 0., 1.)); }`, { t: { value: null }, d: { value: null }, px: { value: new THREE.Vector2() }, cam: { value: new THREE.Vector4() }, f: { value: new THREE.Vector3() } });
    this.pOut = quad(`varying vec2 vUv; uniform sampler2D t, b, o; uniform float dofK, bl, ex, vig, fade, tm, sat, asp; uniform vec3 fcol; uniform vec4 px;
      float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      vec3 aces(vec3 x){ return clamp(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), 0., 1.); }
      void main(){ vec3 c = texture2D(t, vUv).rgb; if (px.z > 0.) { vec3 n = texture2D(t, vUv + vec2(0., px.y)).rgb, s = texture2D(t, vUv - vec2(0., px.y)).rgb, e = texture2D(t, vUv + vec2(px.x, 0.)).rgb, w = texture2D(t, vUv - vec2(px.x, 0.)).rgb, lo = min(min(n, s), min(e, w)), hi = max(max(n, s), max(e, w)); c = clamp(c + (c * 4. - n - s - e - w) * .22 * px.z, min(c, lo), max(c, hi)); } if (dofK > 0.) { vec4 q = texture2D(o, vUv); c = mix(c, q.rgb, q.a * dofK); } c += texture2D(b, vUv).rgb * bl; c *= ex;
        vec2 q = (vUv - .5) * vec2(min(asp, 1.6), 1.); c *= 1. - vig * .42 * smoothstep(.25, 1.05, length(q));
        float l = dot(c, vec3(.2126, .7152, .0722)); c = max(mix(vec3(l), c, 1.10 * sat), 0.); c = aces(c * .86); c = mix(c, c * c * (3. - 2. * c), .16);
        c = pow(c, vec3(1. / 2.2)); c += (h(vUv * 917. + tm) - .5) * .014; c = mix(c, fcol, fade); gl_FragColor = vec4(c, 1.); }`,
      { t: { value: null }, b: { value: null }, o: { value: null }, dofK: { value: 0 }, bl: { value: .5 }, ex: { value: 1 }, vig: { value: 1 }, fade: { value: 0 }, tm: { value: 0 }, sat: { value: 1 }, asp: { value: 1 }, px: { value: new THREE.Vector4() }, fcol: { value: new THREE.Vector3(.02, .024, .026) } });
  }
  setTier(name) { if (name === this.tierName) return; this.tierName = name; this.T = TIERS[name]; G.uLean.value = this.T.phone ? 1 : 0; for (const s of [...this.sh, this.shA]) { s.depthTexture.dispose(); s.dispose(); } const keep = this.town; this._shadows(); this.town = keep; this.size(this.w, this.h, true); }
  // the canvas keeps the full number of pixels; only the picture drawn into it gets smaller when the device is slow
  size(w, h, force) {
    this.w = w; this.h = h; const top = Math.min(window.devicePixelRatio || 1, this.T.px), dpr = top * this.scale, W = Math.max(2, Math.round(w * dpr)), H = Math.max(2, Math.round(h * dpr)), cw = Math.max(2, Math.round(w * top)), ch = Math.max(2, Math.round(h * top));
    if (cw !== this.cw || ch !== this.ch) { this.cw = cw; this.ch = ch; this.r.setSize(cw, ch, false); }
    if (!force && W === this.W && H === this.H) return; this.W = W; this.H = H; G.uRes.value.set(W, H);
    for (const t of this.targets || []) { if (t.depthTexture) t.depthTexture.dispose(); t.dispose(); }
    const o = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false };
    const d = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter;
    this.main = new THREE.WebGLRenderTarget(W, H, { ...o, depthBuffer: true, samples: this.T.msaa, depthTexture: d });
    this.half = new THREE.WebGLRenderTarget(W >> 1, H >> 1, o);
    this.chain = []; let a = W >> 1, b = H >> 1; for (let i = 0; i < 5; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.chain.push([new THREE.WebGLRenderTarget(a, b, o), new THREE.WebGLRenderTarget(a, b, o)]); }
    this.targets = [this.main, this.half, ...this.chain.flat()];
    this.aspect = w / h; this.pOut.u.px.value.set(1 / W, 1 / H, clamp01((cw / W - 1.02) * 1.6), 0);
  }
  _pass(scene, target) { this.r.setRenderTarget(target); this.r.render(scene, this.qcam); }
  render(cam = this.camera) {
    const R = this.r, T = this.T; R.info.reset(); if (!this.alt) { this.updateShadows(); this._drawActor(); }   // alt: another scene in place of the town (the menu's gallery wall)
    this.main.resolveDepthBuffer = (T.dof && this.dof.on && this.dof.amount > .02) || !!(this.clouds && !this.alt && this.clouds.amount >= .01);      // the depth picture is only copied out when something reads it
    R.setRenderTarget(this.main); R.clear(true, true, false); R.render(this.alt || this.scene, cam);
    const src = this.clouds && !this.alt ? this.clouds.render(this.main, cam) : this.main;      // the picture, with the low clouds laid over it when there are any
    if (T.bloom) { const D = this.pDown.u, U = this.pUp.u; let t = src;
      for (let i = 0; i < 5; i++) { D.t.value = t.texture; D.px.value.set(1 / t.width, 1 / t.height); D.th.value = i ? 0 : 1.1; t = this.chain[i][0]; this._pass(this.pDown, t); }
      for (let i = 3; i >= 0; i--) { U.t.value = t.texture; U.u.value = this.chain[i][0].texture; U.px.value.set(1 / t.width, 1 / t.height); U.k.value = .85; t = this.chain[i][1]; this._pass(this.pUp, t); }
      this.pOut.u.b.value = t.texture; }
    const O = this.pOut.u, dof = T.dof && this.dof.on && this.dof.amount > .02;
    if (dof) { const D = this.pDof.u; D.t.value = src.texture; D.d.value = this.main.depthTexture; D.px.value.set(1 / this.W, 1 / this.H); D.cam.value.set(cam.near, cam.far, 0, this.dof.dead || 0);
      const maxR = this.H * .011; D.f.value.set(this.dof.focus, this.dof.amount * this.H * .034, maxR); this._pass(this.pDof, this.half); O.o.value = this.half.texture; }
    O.t.value = src.texture; O.dofK.value = dof ? 1 : 0; O.bl.value = T.bloom ? .34 : 0; O.ex.value = this.exposure; O.vig.value = this.vig; O.fade.value = this.fade; O.sat.value = this.sat; O.tm.value = (O.tm.value + .37) % 10; O.asp.value = this.aspect;
    this._pass(this.pOut, null);
  }
  // Keep the frame rate. The time between two frames is all a page can see, so every change is a trial: a lower resolution stays only if the frames
  // really came faster, a higher one only if they did not slow down. (A browser holds a page at 30 frames a second in battery saver, or while nobody has
  // touched it yet: no resolution helps then, and the sharp picture comes back.)
  fresh() { this._n = []; this.clock = this.clock || 0; this.t0 = this.clock; this.skip = 8; this.trial = null; this.noUp = 0; this.fu = 0; this.slow = 0; if (!(this.fd > 0 && this.mean > 31 && this.mean < 36)) { this.noDown = 0; this.fd = 0; } }
  tune(ms) {
    if (ms > 250) {                                           // once: a pause or something loading. Again and again: a device that needs all the help there is
      this._n.length = 0; this.t0 = this.clock; this.skip = 4; if ((this.long = (this.long || 0) + 1) > 6) { this.long = 0; this.trial = null; if (this.scale > this.T.lo + .02) { this.scale = this.T.lo; this.noUp = this.clock + 20000; this.size(this.w, this.h); } else this.slow++; } return;
    } this.long = 0;
    this.ms += (ms - this.ms) * .06; this.clock += ms; if (this.skip > 0) { this.skip--; this.t0 = this.clock; return; }
    const n = this._n; n.push(ms); if (n.length < 14 || this.clock - this.t0 < 1100) return;
    const o = n.slice().sort((a, b) => a - b), mid = o[o.length >> 1]; let k = 0, m = 0; for (const x of o) if (x < mid * 3.2) { m += x; k++; } m /= k; n.length = 0; this.t0 = this.clock; this.mean = m;
    const lo = this.T.lo, set = (s, trial) => { this.trial = trial; this.scale = s; this.skip = 5; this.size(this.w, this.h); }, t = this.trial; this.trial = null;
    if (t && t.dir < 0) {                                     // was it worth it?
      if (m > t.m * .93) { if (this.scale > lo + .02 && !t.deep) return set(lo, { ...t, deep: true }); set(t.s, null); this.noDown = this.clock + 12000 * 5 ** Math.min(this.fd++, 3); this.slow += m > 37 ? 1.5 : 0; return; }
      this.fd = 0; this.noUp = this.clock + (t.deep ? 0 : 15000 * 2 ** Math.min(this.fu, 3));
    } else if (t && m > Math.max(t.m * 1.1, 18.4)) { set(t.s, null); this.noUp = this.clock + 15000 * 2 ** Math.min(this.fu++, 4); return; }
    if (m > 20.5 && this.clock > this.noDown) { if (this.scale > lo + .02) return set(Math.max(lo, this.scale * .84), { dir: -1, s: this.scale, m }); if (m > 30) this.slow++; }
    else if (m < 20 && this.scale < .995 && this.clock > this.noUp) set(Math.min(1, this.scale / .88), { dir: 1, s: this.scale, m });
  }
}
