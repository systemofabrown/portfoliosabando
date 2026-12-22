// The buildings: compact meshes with one shader for every material, glass, the names' highlight, lamps, the light beam, birds and fires.
import * as THREE from 'three';
import { MeshoptDecoder } from 'meshopt';
import { G, LIGHT, NOISE, POND, SKYLITE, withGlobals } from './glsl.js';
import { LAYER } from './render.js';
import { LAYERS, mulberry } from './matgen.js';

const MAXM = 96;
const MERGE = { ground: 1280, rocks: 420, paths: 640, docks: 640, gondola: 0, gondolaFar: 0, props: 0 };      // metres: how large the joined pieces of a model get
const B_V = /* glsl */`
attribute vec4 aN;                  // surface normal, sky seen
attribute vec4 aM;                  // material, piece, lamp light, flag
uniform vec4 uPa[${MAXM}]; uniform vec4 uPb[${MAXM}];
uniform vec3 uLift;
varying vec3 vW, vT, vN; varying vec3 vXi; flat varying vec4 vC, vP; flat varying vec2 vF;
void main(){
  int m = int(aM.x + .5); vC = uPa[m]; vP = uPb[m]; vF = vec2(aM.y / 255., aM.w);
  #ifdef USE_INSTANCING
  mat4 M = modelMatrix * instanceMatrix; vN = normalize(mat3(M) * (aN.xyz / max(vec3(dot(M[0].xyz, M[0].xyz), dot(M[1].xyz, M[1].xyz), dot(M[2].xyz, M[2].xyz)), 1e-8)));
  #else
  mat4 M = modelMatrix; vN = aN.xyz;
  #endif
  vec3 w = (M * vec4(position, 1.)).xyz; vW = w; vT = w - uLift;
  #ifdef LOCAL_TEX
  vT = position * vec3(length(M[0].xyz), length(M[1].xyz), length(M[2].xyz));      // moving things keep their texture
  #endif
  vXi = vec3(aN.w, aM.z / 255., aM.y / 255.);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}`;
const B_F = /* glsl */`
precision highp float; precision highp sampler2DArray;
varying vec3 vW, vT, vN; varying vec3 vXi; flat varying vec4 vC, vP; flat varying vec2 vF;
uniform sampler2DArray uTex; uniform vec4 uGlowB; uniform float uDim, uCtx, uLantern;
${LIGHT} ${NOISE} ${POND}
#ifdef HALL
float wetScales(vec3 w){ float d = w.z - 77.35; if (abs(d) > 2.6 || w.y < 138.6 || w.y > 148.85 || w.x > -452.4 || w.x < -455.4) return 0.; float q = w.x + 453.30096 - d * (-.01195 + d * (-.15275 + d * (.00056 + d * (-.03375 + d * (-.0003 + d * .00137)))));
  return smoothstep(2.55, 2.30, abs(d)) * smoothstep(-.24, -.12, q) * (1. - smoothstep(.45, .6, q)) * smoothstep(138.66, 138.70, w.y) * (1. - smoothstep(148.74, 148.80, w.y)) * (.8 + .2 * vn(vec2(w.z * 5., w.y * .9))); }
#endif
void main(){
  clipCut(vW); vec3 vX = clamp(vXi, 0., 1.);                 // at the rim of a tiny triangle the values run past their ends
  vec3 V = normalize(cameraPosition - vW), Ng = normalize(vN); if (!gl_FrontFacing && dot(Ng, V) < 0.) Ng = -Ng; else if (dot(Ng, V) < -.15) Ng = -Ng;
  if (vP.z < -.5) { float lp = vX.y * vX.y * 1.6; vec3 c = pond(vW, Ng.y < .6 ? Ng : waveN(vW), Ng, V, vX.x, lp * uNight * vec3(1.9, 1.18, .62) * .5 + vec3(1., .72, .42) * uLantern * .16); c = mix(c, uGlowB.rgb, uGlowB.a * .22); c *= uDim; if (uCtx > .5) { c = muted(c); if (uFlat > 0.) c = paled(c, vX.x); } gl_FragColor = vec4(fogged(c, vW, cameraPosition), 1.); return; }
  vec3 b = pow(abs(Ng), vec3(6.)); b /= b.x + b.y + b.z;
  vec3 p = vT / vP.y; float L = floor(vP.x + .5);
  vec4 tx = vec4(.5), ty = vec4(.5), tz = vec4(.5); vec3 px = vec3(p.zy, L), py = vec3(p.xz, L), pz = vec3(p.xy, L); if (b.x > .012) tx = texture(uTex, px); if (b.y > .012) ty = texture(uTex, py); if (b.z > .012) tz = texture(uTex, pz);      // most walls face one way only
  vec4 t = tx * b.x + ty * b.y + tz * b.z;
  float D = distance(cameraPosition, vW), k = 1. - smoothstep(vP.y * 40., vP.y * 170., D);
  float tone = 1. + (t.r - .5) * 1.7 * mix(.45, 1., k);
  float big = texture(uNoise, vec2(vT.x + vT.z * .7, vT.y * 1.3 + vT.z * .5) / 23.).r;
  vec3 col = vC.rgb * tone * (.90 + .20 * big) * (.93 + .14 * vX.z);
  vec3 q = b.x * vec3(0., tx.b - .5, tx.g - .5) + b.y * vec3(ty.g - .5, 0., ty.b - .5) + b.z * vec3(tz.g - .5, tz.b - .5, 0.);
  vec3 N = normalize(Ng + q * vP.w * k * 1.5);
  float rough = clamp(vC.a + (t.a - .5) * -.18, .05, 1.), metal = vP.z, ao = .045 + .955 * vX.x, up = max(Ng.y, 0.);      // the darkest corner still gets a little light from the walls round it
  weather(col, rough, metal, N, up, t.a, smoothstep(.45, .85, ao) * step(.0, Ng.y));
  #ifdef HALL
  { float ww = wetScales(vW) * .55 * (1. - uFlat); col = mix(col, vec3(.035, .03, .026), ww); rough = mix(rough, .08, ww); }
  #endif
  float aq = ao * mix(1., .72 + .5 * t.a, k * .5), lq = vX.y * vX.y * 1.6; vec3 c = uLean > .5 && uWet < .01 && vC.a > .74 && metal < .01 ? shadeDry(col, N, Ng, aq, lq, vW) : shade(col, rough, metal, N, Ng, aq, lq, vW, V);
  c += vC.rgb * vF.y * uNight * 2.2;
  float rim = pow(max(1. - abs(dot(Ng, V)), 0.), 2.); c = mix(c, uGlowB.rgb, uGlowB.a * (.22 + .6 * rim)); c *= uDim; if (uCtx > .5) { c = muted(c); if (uFlat > 0.) c = paled(c, ao); }
  gl_FragColor = vec4(max(fogged(c, vW, cameraPosition), 0.), 1.);
}`;
const G_F = /* glsl */`
precision highp float; precision highp sampler2DArray;
varying vec3 vW, vT, vN; varying vec3 vXi; flat varying vec4 vC, vP; flat varying vec2 vF;
uniform vec4 uGlowB; uniform float uDim, uInside, uCtx, uLantern;
${LIGHT}
float ln(float x, float w){ float f = fwidth(x) + 1e-5; float d = abs(fract(x - .5) - .5); return (1. - smoothstep(w, w + f * 1.5, d)) * smoothstep(.55, .12, f); }
void main(){
  clipCut(vW); vec3 vX = clamp(vXi, 0., 1.);                 // at the rim of a tiny triangle the values run past their ends
  vec3 V = normalize(cameraPosition - vW), N = normalize(vN); if (dot(N, V) < 0.) N = -N;
  if (vC.a < .005) discard;                                // the waterfall's sheets, drawn by water.js
  if (vP.z < -.5) {                                        // ribs 4 cm apart that catch the light, a milky surface, and only a soft hint of what is inside
    vec3 t = cross(vec3(0., 1., 0.), N); t = dot(t, t) > 1e-3 ? normalize(t) : vec3(1., 0., 0.); float q = dot(vT, t) / .04, k = smoothstep(.42, .10, fwidth(q)), x = fract(q) * 2. - 1.; vec3 n = normalize(N + t * x * .55 / sqrt(max(1. - .85 * x * x, .05)) * k);
    float sh = sunShadow(vW, N) * cloudShade(vW), nl = max(dot(n, uSun), 0.), nv = clamp(dot(n, V), .03, 1.), F = .04 + .80 * pow(1. - nv, 5.), lens = mix(1., .80 + .34 * (1. - x * x), k), sw = .8 + .2 * sin(vT.y * .6 + 1.3); vec3 frost = vec3(.84, .87, .89), R = reflect(-V, n), amb = mix(uGndCol, uSkyCol, N.y * .5 + .5) + uHorCol * .3;
    vec3 c = frost * (uSunCol * nl * sh * .20 + amb * .72) * mix(.56, .22, uLantern) * lens + vec3(.10, .12, .13) * amb * lens; c += frost * uSunCol * max(dot(-N, uSun), 0.) * .05 * (1. - uLantern) + F * mix(uGndCol * .6, skyLite(normalize(vec3(R.x, abs(R.y), R.z))), smoothstep(-.2, .5, R.y)) * .55;
    c += uSunCol * pow(max(dot(n, normalize(uSun + V)), 0.), 70.) * .28 * sh + vec3(1., .62, .30) * uLantern * .52 * sw * lens; if (uFlat > 0.) c = mix(c, vec3(.55, .58, .58), uFlat); c = mix(c, uGlowB.rgb, uGlowB.a * .5) * uDim; if (uCtx > .5) c = muted(c); float al = .90; gl_FragColor = vec4(fogged(c, vW, cameraPosition) * al, al); return; }
  if (vP.z > .5) {                                         // woven wire: threads close by, a coloured veil from afar, denser at a glancing angle
    vec2 g = abs(N.x) > abs(N.z) ? vT.zy : vT.xy; if (abs(N.y) > .7) g = vT.xz; g /= .22; vec2 f = fwidth(g) + 1e-5, d = abs(fract(g - .5) - .5); vec2 l = (1. - smoothstep(vec2(.09), .09 + f * 1.4, d)); float nearW = smoothstep(.55, .16, max(f.x, f.y)), th = max(l.x, l.y);
    float al = mix(clamp(vC.a / max(abs(dot(N, V)), .25), 0., .6), th * .92, nearW); if (al < .02) discard; float sh = sunShadow(vW, N) * cloudShade(vW); vec3 c = vC.rgb * (uSkyCol * .8 + uGndCol * .5 + uSunCol * .34 * sh * (.35 + .65 * abs(dot(N, uSun))) + vec3(1.5, .8, .3) * uNight * .55);
    if (uCtx > .5) c = muted(c); vec3 w = fogged(c, vW, cameraPosition); gl_FragColor = vec4(w * al, al); return; }
  float nv = clamp(dot(N, V), 0., 1.), F = .04 + .96 * pow(1. - nv, 5.);
  vec3 R = reflect(-V, N); vec3 r = skyLite(normalize(R)); if (R.y < 0.) r = mix(r, uGndCol * 1.6, smoothstep(0., -.25, R.y));
  float sh = sunShadow(vW, N) * cloudShade(vW); vec3 H = normalize(uSun + V); float sp = pow(max(dot(N, H), 0.), 2800.) * 90. * sh;
  // faint solar cells and busbars, 16 cm apart
  vec2 q = abs(N.x) > abs(N.z) ? vT.zy : vT.xy; if (abs(N.y) > .7) q = vT.xz; q /= .16;
  float g = max(ln(q.x, .035), ln(q.y, .035)), fine = ln(q.y * 3. + .5, .05) * .35; float pat = (g + fine) * .55 * (1. - uInside) * smoothstep(60., 14., distance(cameraPosition, vW)) * (vC.a < .15 ? .22 : 1.);
  vec3 lit = uSkyCol * .5 + uSunCol * .06 * sh;
  vec3 body = vC.rgb * lit + vec3(.35, .37, .40) * pat * lit;
  float a = mix(vC.a, 1., F) ; a = clamp(a * mix(1., .35, uInside) + pat * .3, 0., .96);
  float room = uNight * vF.y * mix(.26, 1., smoothstep(5., 60., distance(cameraPosition, vW)));      // from close by you look into the room instead of at its glow
  vec3 glow = vec3(1.75, 1.02, .50) * room * (.55 + .45 * fract(vX.z * 7.7)) * (.62 + .76 * texture(uNoise, vec2(vT.x + vT.z, vT.y * 1.6) / 27.).r) * mix(1., .25, uInside);
  vec3 c = (body * a + r * F * 1.1 * mix(1., .5, uInside) + uSunCol * sp * F * 2.) + glow * .8; a = max(a, room * mix(.66, .42, uInside));
  c = mix(c, uGlowB.rgb, uGlowB.a * .5); c *= uDim;
  if (uCtx > .5) c = muted(c);
  vec3 fo = fogged(c / max(a, .05), vW, cameraPosition); gl_FragColor = vec4(fo * a, a);
}`;

export class Buildings {
  constructor(R, base = 'data/') { this.R = R; this.base = base; this.group = new THREE.Group(); R.scene.add(this.group); this.sets = {}; this.idx = null; this.dim = { value: 1 }; this.inside = { value: 0 }; this.lantern = { value: 0 }; }
  async index() { this.idx = await (await fetch(this.base + 'packs.json')).json(); await MeshoptDecoder.ready; return this.idx; }
  _mats(list) {
    const a = [], b = []; for (let i = 0; i < MAXM; i++) { const m = list[i] || {}; const c = m.c || [.3, .28, .25]; if (/Waterfall/.test(m.n)) m.a = 0; else if (m.n === 'River_02' || m.n === 'MI_EB_FrostedLantern') m.m = -1;      // water.js draws the fall; open water and the tower's glass have shaders of their own
      a.push(new THREE.Vector4(c[0], c[1], c[2], m.g ? (m.a ?? .22) : (m.r ?? .8))); b.push(new THREE.Vector4(LAYERS[m.l] ?? 1, m.s || 3, m.m || 0, m.k ?? .6)); }
    const own = { uPa: { value: a }, uPb: { value: b }, uGlowB: { value: new THREE.Vector4(1, .93, .8, 0) }, uDim: this.dim, uInside: this.inside, uLantern: this.lantern, uCtx: { value: 1 } };
    return own;
  }
  pick(id) { return this.R.T.phone && this.idx[id + '_l'] ? id + '_l' : id; }      // a phone gets the lighter version of a model
  async load(id, onBytes, own) {                            // one pack: decoded, uploaded and shown; own = a material to draw it with
    if (this.sets[id]) return this.sets[id].ready; const P = this.idx[this.pick(id)]; if (!P) return null;
    const S = this.sets[id] = { id, group: new THREE.Group(), parts: [], comps: {}, P, by: {} }; let done; S.ready = new Promise(r => done = r); S.own = this._mats(P.mats); if (id === 'hall' || id.startsWith('gondola')) S.own.uCtx.value = 0; this.group.add(S.group);
    const buf = await fetchModel(this.base + P.file, onBytes, P.bytes); let t = performance.now(); const pots = new Map(), size = MERGE[id] ?? (this.R.T.phone ? 340 : 170), rest = async () => { if (performance.now() - t > 14) { await new Promise(r => setTimeout(r)); t = performance.now(); } };
    const add = (p, g) => {
      const glow = id === 'far' ? { uGlowB: (S.by[p.n] ||= { g: { value: new THREE.Vector4(1.25, 1.08, .86, 0) }, m: [] }).g } : null, u = withGlobals({ ...S.own, ...glow, uLift: { value: new THREE.Vector3() } }), glass = p.k === 'g';
      const mat = own || new THREE.ShaderMaterial({ defines: id === 'hall' && !glass ? { HALL: 1 } : {}, vertexShader: B_V, fragmentShader: glass ? G_F : B_F, uniforms: u, side: THREE.DoubleSide, transparent: glass, depthWrite: !glass, blending: glass ? THREE.CustomBlending : THREE.NormalBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
      let m;
      if (p.mo !== undefined) { const M = new Float32Array(buf.slice(p.mo, p.mo + p.n * 48)); m = new THREE.InstancedMesh(g, mat, p.n); const X = m.instanceMatrix.array; for (let i = 0; i < p.n; i++) { const a = i * 12, b = i * 16; for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) X[b + c * 4 + r] = M[a + c * 3 + r]; X[b + 15] = 1; } m.frustumCulled = false; }
      else { m = new THREE.Mesh(g, mat); if (p.h) { m.scale.set(...p.h); m.position.set(...p.c); } m.updateMatrix(); }
      m.userData = { base: m.position.clone(), lift: u.uLift.value, p }; m.name = p.n || id; m.renderOrder = glass ? 10 : 0; if (!glass) m.layers.enable(LAYER.CAST); (S.comps[p.comp ?? -1] ||= []).push(m); S.parts.push(m); if (S.by[p.n]) S.by[p.n].m.push(m); S.group.add(m);
      if (own) m.layers.enable(LAYER.CAST);
    };
    for (const p of P.parts) {
      const V = new Uint8Array(p.nv * 16), I = new Uint8Array(p.ni * (p.w ? 4 : 2)); MeshoptDecoder.decodeVertexBuffer(V, p.nv, 16, new Uint8Array(buf, p.vo, p.vl)); MeshoptDecoder.decodeIndexBuffer(I, p.ni, p.w ? 4 : 2, new Uint8Array(buf, p.io, p.il));
      const ib = p.w ? new Uint32Array(I.buffer) : new Uint16Array(I.buffer), n = p.nv, s = new Int16Array(V.buffer), nor = new Int8Array(n * 4), mt = new Uint8Array(n * 4), i8 = new Int8Array(V.buffer);
      for (let i = 0; i < n; i++) { const b = i * 16, k = i * 4; mt[k] = V[b + 6]; mt[k + 1] = V[b + 7]; nor[k] = i8[b + 8]; nor[k + 1] = i8[b + 9]; nor[k + 2] = i8[b + 10]; nor[k + 3] = i8[b + 11]; mt[k + 2] = V[b + 12]; mt[k + 3] = V[b + 13]; }
      if (size && p.comp === undefined && p.mo === undefined && id !== 'far') {      // what never moves is joined into large pieces: a phone minds five hundred small orders more than half a million triangles
        const w = p.h[0] > 600 ? 60000 : size, key = p.k + (p.h[0] > 600 ? 'x' : '') + Math.floor(p.c[0] / w) + ',' + Math.floor(p.c[2] / w), q = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const o = i * 8, k = i * 3; q[k] = Math.max(s[o] / 32767, -1) * p.h[0] + p.c[0]; q[k + 1] = Math.max(s[o + 1] / 32767, -1) * p.h[1] + p.c[1]; q[k + 2] = Math.max(s[o + 2] / 32767, -1) * p.h[2] + p.c[2]; }
        let o = pots.get(key); if (!o) pots.set(key, o = { p, l: [], n: 0, m: 0 }); o.l.push([q, nor, mt, ib]); o.n += n; o.m += ib.length; await rest(); continue;
      }
      const g = new THREE.BufferGeometry(), pos = new Int16Array(n * 4); for (let i = 0; i < n; i++) { const o = i * 8, k = i * 4; pos[k] = s[o]; pos[k + 1] = s[o + 1]; pos[k + 2] = s[o + 2]; }
      g.setAttribute('position', new THREE.BufferAttribute(pos, 4, true)); g.setAttribute('aN', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('aM', new THREE.BufferAttribute(mt, 4, false)); g.setIndex(new THREE.BufferAttribute(ib, 1));
      g.boundingBox = new THREE.Box3(new THREE.Vector3(-1, -1, -1), new THREE.Vector3(1, 1, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Math.sqrt(3)); add(p, g); await rest();
    }
    for (const o of pots.values()) {
      const pos = new Float32Array(o.n * 3), nor = new Int8Array(o.n * 4), mt = new Uint8Array(o.n * 4), ib = o.n > 65535 ? new Uint32Array(o.m) : new Uint16Array(o.m); let a = 0, b = 0; for (const [q, n, m, i] of o.l) { pos.set(q, a * 3); nor.set(n, a * 4); mt.set(m, a * 4); for (let k = 0; k < i.length; k++) ib[b + k] = i[k] + a; a += n.length / 4; b += i.length; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aN', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('aM', new THREE.BufferAttribute(mt, 4, false)); g.setIndex(new THREE.BufferAttribute(ib, 1)); g.computeBoundingBox(); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere()); add({ k: o.p.k, n: o.p.n }, g); await rest();
    }
    this.R.shadowsDirty(); done(S); return S;
  }
  // copies of a loaded pack that move (the gondolas): one instanced mesh per part, set(i, matrix, spin) places copy i
  fleet(id, n) {
    const S = this.sets[id], out = [], M = new THREE.Matrix4(), L = new THREE.Matrix4(), q = new THREE.Matrix4(); S.group.visible = false;
    for (const p of S.parts) { const q0 = p.material, mat = new THREE.ShaderMaterial({ vertexShader: q0.vertexShader, fragmentShader: q0.fragmentShader, uniforms: withGlobals({ ...S.own, uLift: { value: new THREE.Vector3() } }), defines: { LOCAL_TEX: 1 }, side: q0.side, transparent: q0.transparent, depthWrite: q0.depthWrite, blending: q0.blending, blendSrc: q0.blendSrc, blendDst: q0.blendDst }), m = new THREE.InstancedMesh(p.geometry, mat, n); m.count = 0; m.frustumCulled = false; m.renderOrder = p.renderOrder; if (p.userData.p.k !== 'g') m.layers.enable(LAYER.CAST); const d = p.userData.p; out.push({ m, d, piv: d.comp !== undefined ? S.P.pivots[d.comp] : null }); this.group.add(m); }
    return { count: (k) => out.forEach(o => { o.m.count = k; o.m.instanceMatrix.needsUpdate = true; }), set: (i, X, spin) => { for (const o of out) { const d = o.d; L.makeScale(...d.h).setPosition(...d.c); if (o.piv) { q.makeRotationY(spin * (d.comp & 1 ? 1 : -1)); L.premultiply(q); q.makeTranslation(...o.piv); L.premultiply(q); } o.m.setMatrixAt(i, M.multiplyMatrices(X, L)); } }, own: S.own };
  }
  show(id, on) { const s = this.sets[id]; if (s && s.group.visible !== on) { s.group.visible = on; this.R.shadowsDirty(); } }
  glow(id, amount, red) { const s = this.sets[id]; if (!s) return; const g = s.own.uGlowB.value; if (red) g.set(1.6, .20, .10, amount); else g.set(1.25, 1.08, .86, amount); }
  // the light model of one building inside the pack of the whole town
  farPart(id, on) { const q = this.sets.far && this.sets.far.by[id]; if (q && q.on !== on) { q.on = on; q.m.forEach(m => m.visible = on); this.R.shadowsDirty(); } }
  glowPart(id, amount, red) { const q = this.sets.far && this.sets.far.by[id]; if (q) red ? q.g.value.set(1.6, .20, .10, amount) : q.g.value.set(1.25, 1.08, .86, amount); this.glow(id, amount, red); }
  // move one part of the exploded hall
  lift(set, comp, x, y, z) { for (const m of set.comps[comp] || []) { m.position.set(m.userData.base.x + x, m.userData.base.y + y, m.userData.base.z + z); m.userData.lift.set(x, y, z); } }
}

export async function fetchBytes(url, onBytes, total) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); if (!r.body || !onBytes) return r.arrayBuffer();
  const rd = r.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onBytes(value.length, n, total); } const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out.buffer;
}

// the model files are JSON: a note on what is inside, and the binary itself, deflated and written as base64
const B64 = new Uint8Array(128); [...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'].forEach((c, i) => { B64[c.charCodeAt(0)] = i; });
export async function fetchModel(url, onBytes, total) {
  const a = new Uint8Array(await fetchBytes(url, onBytes, total)), head = new TextDecoder().decode(a.subarray(0, 600)), i0 = head.indexOf('"data":"') + 8; if (i0 < 8) throw new Error(url + ' is not a model file'); let e = a.length - 1; while (a[e] !== 34) e--; let pad = 0; while (a[e - 1 - pad] === 61) pad++;
  const out = new Uint8Array((e - i0) / 4 * 3 - pad); for (let i = i0, o = 0; i < e; i += 4) { const v = B64[a[i]] << 18 | B64[a[i + 1]] << 12 | B64[a[i + 2]] << 6 | B64[a[i + 3]]; out[o++] = v >> 16; out[o++] = v >> 8 & 255; out[o++] = v & 255; }
  return new Response(new Blob([out]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
}

// ---------------------------------------------------------------- lamps: a glow for each outdoor light, only drawn when it is dark
export function makeLamps(list) {                           // [x, y, z, strength]...
  const n = list.length, a = new Float32Array(n * 4); list.forEach((l, i) => a.set(l, i * 4)); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => a[Math.floor(i / 3) * 4 + i % 3]), 3)); g.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(n).map((_, i) => a[i * 4 + 3]), 1));
  const u = { uNight: G.uNight, uPx: { value: 500 }, uClip0: G.uClip0, uFlat: G.uFlat }, m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: 'attribute float aS; uniform float uNight, uPx, uFlat; uniform vec4 uClip0; varying float vA; void main(){ vec4 p = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; float d = max(-p.z, .1); float s = uPx * aS * 2.2 / d; gl_PointSize = clamp(s, 2.2, 60.); vA = uNight * min(1., s / 2.2) * smoothstep(1., 6., d); if (uNight < .02 || uFlat > .5 || dot(uClip0.xyz, position) > uClip0.w) gl_Position = vec4(2., 2., 2., 1.); }',
    fragmentShader: 'varying float vA; void main(){ vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q); float a = exp(-r * 5.) * 1.1 + exp(-r * 60.) * 3.; gl_FragColor = vec4(vec3(1.9, 1.15, .55) * a * vA * smoothstep(1., .7, r), 1.); }' });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 30; p.userData.u = u; return p;
}

// ---------------------------------------------------------------- MNM's light beam, the town's landmark
export function makeBeam(x, y, z, r = 1.7, h = 1100) {
  const g = new THREE.CylinderGeometry(1, 1, 1, 24, 1, true); g.translate(0, .5, 0); const u = withGlobals({ uR: { value: r } }), base = new THREE.Vector3(x, y, z);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.FrontSide, blending: THREE.AdditiveBlending, uniforms: { ...u, uBase: { value: base }, uH: { value: h } }, vertexShader: 'uniform vec3 uBase, uClipDummy; uniform float uR, uH; uniform vec2 uRes; varying vec3 vW, vN; varying float vH; void main(){ float d = distance(cameraPosition.xz, uBase.xz), px = 2. * d / (projectionMatrix[1][1] * uRes.y); float r = max(uR * 1.5, px * 2.6); vec3 w = uBase + vec3(position.x * r, position.y * uH, position.z * r); vW = w; vH = position.y; vN = normalize(vec3(position.x, 0., position.z)); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }'.replace(', uClipDummy', ''),
    fragmentShader: `precision highp float; varying vec3 vW, vN; varying float vH; ${LIGHT} void main(){ clipCut(vW); vec3 V = normalize(cameraPosition - vW); V.y = 0.; float n = max(dot(normalize(V), normalize(vN)), 0.), f = pow(n, 3.) * .55 + smoothstep(.72, .95, n) * 1.6; float k = 1. - smoothstep(.35, 1., vH); float d = distance(cameraPosition, vW); vec3 c = vec3(.94, .98, 1.) * f * k * mix(1.7, 2.6, uNight) * exp(-d * uFog.x * .35) * (1. - uFlat) * (1. - uMute * .8); gl_FragColor = vec4(c, 1.); }` }));
  m.renderOrder = 20; m.frustumCulled = false; return m;
}

// ---------------------------------------------------------------- birds: slow circles round each building
export function makeBirds(flocks) {                         // {x, y, z, r, n, size, speed}
  const tri = [0, 0, -.5, 0, 0, .42, 1, 0, .10, 0, 0, .42, 0, 0, -.5, -1, 0, .10], g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3)); const A = [], B = [], r = mulberry(3);
  for (const f of flocks) for (let i = 0; i < f.n; i++) { A.push(f.x, f.y + (r() - .5) * f.r * .35, f.z, f.r * (.6 + r() * .7)); B.push(r() * 6.28, f.speed * (r() < .5 ? -1 : 1) * (.8 + r() * .4), f.size, r()); }
  g.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(B), 4)); g.instanceCount = A.length / 4;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: withGlobals(), vertexShader: 'attribute vec4 aA, aB; uniform float uTime; varying vec3 vW; void main(){ float a = aB.x + uTime * aB.y / aA.w; float s = sign(aB.y); vec3 c = vec3(aA.x + cos(a) * aA.w, aA.y + sin(a * 2. + aB.w * 6.) * 5., aA.z + sin(a) * aA.w); vec3 f = vec3(-sin(a) * s, 0., cos(a) * s), o = vec3(cos(a), 0., sin(a)); float g = smoothstep(.2, .9, sin(uTime * .23 + aB.w * 30.)); float fl = sin(uTime * 8. + aB.w * 40.) * .55 * g + .16; vec3 up = normalize(vec3(0., 1., 0.) - o * .45); vec3 sd = cross(f, up); vec3 w = c + (f * -position.z + sd * position.x * cos(fl) + up * abs(position.x) * sin(fl)) * aB.z; vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }',
    fragmentShader: `precision highp float; varying vec3 vW; ${LIGHT} void main(){ clipCut(vW); if (uFlat > .5) discard; vec3 c = vec3(.018, .016, .016) * (uSkyCol * 1.5 + uSunCol * .25); gl_FragColor = vec4(fogged(c, vW, cameraPosition), 1.); }` }));
  m.frustumCulled = false; return m;
}

// ---------------------------------------------------------------- fires in the four bowls on the hall's towers
export function makeFires(at) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 2, 0, -1, 2, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(at.flat()), 4)); g.instanceCount = at.length;
  const u = { uTime: G.uTime, uOn: { value: 0 }, uClip0: G.uClip0 }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: 'attribute vec4 aP; varying vec2 vU; varying float vS; uniform float uOn; uniform vec4 uClip0; void main(){ vU = position.xy; vS = aP.x * .7 + aP.z; vec3 r = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0])); vec3 w = aP.xyz + (r * position.x + vec3(0., position.y, 0.)) * aP.w * uOn; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); if (dot(uClip0.xyz, aP.xyz) > uClip0.w) gl_Position = vec4(2., 2., 2., 1.); }',
    fragmentShader: `precision highp float; varying vec2 vU; varying float vS; uniform float uTime, uOn; ${NOISE} void main(){ vec2 p = vU; float y = p.y * .5; float n = fbm(vec2(p.x * 2.2 + vS, p.y * 1.6 - uTime * 2.6)); float w = (1. - y) * .62 * smoothstep(-.02, .12, y) + .02; float d = abs(p.x + (n - .5) * .7 * y * 1.6) / w; float a = smoothstep(1., .2, d) * smoothstep(1., .35, y + (n - .5) * .7); vec3 c = mix(vec3(2.6, .55, .08), vec3(3.2, 1.9, .55), a); gl_FragColor = vec4(c * a * uOn, 1.); }` }));
  m.frustumCulled = false; m.renderOrder = 25; m.userData.u = u; return m;
}
