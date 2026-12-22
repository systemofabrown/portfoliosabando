// Low clouds: a broken layer of cumulus a few hundred metres above the summit of the cone (408 m), with level undersides and domed tops. Drawn by walking
// along each line of sight at half size, up to whatever is standing there, then laid over the picture. Only when the weather has clouds in it.
import * as THREE from 'three';
import { G, NOISE, SKYLITE, withGlobals } from './glsl.js';
import { clamp, sstep } from './sky.js';

const QV = 'varying vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
const LO = 600, HI = 1190, BASE = 640;                      // the layer of air the clouds live in, and the height of their undersides (m)

// a repeating block of cloud shapes: billows in red, small lumps in green
const SHAPE = /* glsl */`
precision highp float; precision highp int; varying vec2 vUv; uniform float z;
uvec3 pcg(uvec3 v){ v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v; }
vec3 hash(ivec3 p, int per){ return vec3(pcg(uvec3((p % per + per) % per) + uvec3(uint(per) * 131u, 7u, 91u))) / 4294967295.; }
float perlin(vec3 x, int per){ ivec3 i = ivec3(floor(x)); vec3 f = fract(x), u = f * f * f * (f * (f * 6. - 15.) + 10.); float s = 0.;
  for (int k = 0; k < 8; k++) { ivec3 c = ivec3(k & 1, k >> 1 & 1, k >> 2 & 1); vec3 g = hash(i + c, per) * 2. - 1., w = mix(1. - u, u, vec3(c)); s += dot(g, f - vec3(c)) * w.x * w.y * w.z; } return s; }
float worley(vec3 x, int per){ ivec3 i = ivec3(floor(x)); vec3 f = fract(x); float d = 9.; for (int a = -1; a < 2; a++) for (int b = -1; b < 2; b++) for (int c = -1; c < 2; c++) { ivec3 o = ivec3(a, b, c); vec3 q = vec3(o) + hash(i + o, per) - f; d = min(d, dot(q, q)); } return 1. - clamp(sqrt(d), 0., 1.); }
void main(){ vec3 p = vec3(vUv, z);
  float w1 = worley(p * 4., 4) * .625 + worley(p * 8., 8) * .25 + worley(p * 16., 16) * .125, w2 = worley(p * 7., 7) * .625 + worley(p * 14., 14) * .25 + worley(p * 28., 28) * .125, f = 0., a = .55;
  for (int o = 0; o < 4; o++) { int n = 3 << o; f += perlin(p * float(n), n) * a; a *= .5; } f = clamp(f * 1.05 + .5, 0., 1.);
  gl_FragColor = vec4(clamp((f - (w1 - 1.)) / (2. - w1), 0., 1.), w2, w1, 1.); }`;

const MARCH = /* glsl */`
precision highp float; precision highp sampler3D;
varying vec2 vUv;
uniform highp sampler2D tD; uniform sampler3D tN;
uniform vec4 uCam, uAmt, uOpen; uniform vec3 uEye, uRx, uRy, uRz, uWindO, uBeam; uniform vec2 uLow, uClr, uOpenA; uniform float uFlashK; uniform int uSteps;
uniform float uTime, uNight; uniform vec3 uSun, uSunCol, uSkyCol, uHorCol, uGndCol, uFogCol, uFogSun; uniform vec4 uFog; uniform sampler2D uNoise;
${SKYLITE}
float lin(float z){ return uCam.x * uCam.y / (uCam.y - z * (uCam.y - uCam.x)); }
float gOpen = 0.;                                          // more than 0 where the clouds part to let you see the town
// how thick the air is at a place (0 clear .. 1 inside a cloud); fine: with the small lumps
float dens(vec3 p, bool fine, out float a){
  vec3 s = vec3(p.x + uWindO.x, p.y * 1.3 - uWindO.y, p.z + uWindO.z); vec4 n = texture(tN, s / 520.); a = 0.;
  // level undersides and domes over the thick parts. The shapes push the outline about, and it leans downwind
  float up = max(p.y - ${BASE}., 0.); vec2 q = s.xz - vec2(.93, .38) * up * .30 + (n.xz - vec2(.62, .55)) * 430.; float c2 = texture(uNoise, q / 1500. + .37).r, cov = texture(uNoise, q / 3900.).r * .62 + c2 * .38;
  float b = (p.y - ${BASE}. - 44. * c2) / (170. + 190. * uAmt.z), th = uAmt.y + .015 + gOpen + .20 * b * b * step(0., b), m = smoothstep(-.06, .08, b) * smoothstep(th, th + .10, cov) * (1. - smoothstep(.85, 1.15, b)); if (m < .01) return 0.; a = clamp(b * 1.15, 0., 1.);
  float d = clamp((n.r - (1. - m)) / max(m, .05), 0., 1.) * min(m * 1.25, 1.); if (d <= 0. || !fine) return d * 1.35;
  float e = 1. - texture(tN, vec3(s.x, s.y * .8 - uWindO.y * .7, s.z) / 150. + n.r * .15).g; return clamp((d - e * .46 * (1. - d * .75)) * 1.9, 0., 1.);
}
float hg(float c, float g){ float k = 1. + g * g - 2. * g * c; return (1. - g * g) / (k * sqrt(k)); }
void main(){
  float zb = texture2D(tD, vUv).r; vec2 n = vUv * 2. - 1.; vec3 rd = uRz + uRx * n.x + uRy * n.y; float dz = 1. / length(rd); rd *= dz; float tz = zb >= 1. ? 9e4 : lin(zb) / dz;
  gl_FragColor = vec4(0., 0., 0., 1.);
  float ta = (${LO}. - uEye.y) / rd.y, tb = (${HI}. - uEye.y) / rd.y, t0 = max(min(ta, tb), 0.), t1 = max(ta, tb); if (abs(rd.y) < 1e-4) { t0 = 0.; t1 = uEye.y > ${LO}. && uEye.y < ${HI}. ? 9e4 : -1.; }
  t0 = max(t0, uClr.x * .7); t1 = min(min(t1, tz), t0 + 5200.);
  { vec2 bv = uBeam.xy - uEye.xz; float hh = dot(rd.xz, rd.xz), tb = dot(bv, rd.xz) / max(hh, 1e-5), by = uEye.y + rd.y * tb; if (tb > 0. && by > 268. && length(bv - rd.xz * tb) < max(5., tb * uLow.y)) t1 = min(t1, tb); }
  if (t1 <= t0) return;
  float go = uOpen.w > 0. ? .34 * uOpenA.y * (1. - smoothstep(.30, 1.05, acos(clamp(dot(rd, uOpen.xyz), -1., 1.)) / uOpenA.x)) : 0.;
  float L = t1 - t0, pw = mix(1., 1.9, smoothstep(700., 3600., L)); int N = uSteps; float fN = float(N);
  // sixteen different first steps in every four by four pixels; the next pass averages exactly those sixteen
  ivec2 ip = ivec2(gl_FragCoord.xy) & 3; int bx = ip.x ^ ip.y; float j = (float((bx & 1) << 3 | (ip.y & 1) << 2 | (bx & 2) | (ip.y & 2) >> 1) + .5) / 16.;
  float cs = dot(rd, uSun), ph = mix(hg(cs, .62), hg(cs, -.18), .55) * .75 + .22, T = 1., tm = 0., tw = 0.; vec3 c = vec3(0.), sl = uSunCol * .245, top = uSkyCol * 1.5 + uHorCol * .12, bot = (uSkyCol * .30 + uGndCol * .55);
  float prev = t0;
  for (int i = 0; i < N; i++) {
    float u = (float(i) + 1.) / fN, t2 = t0 + L * pow(u, pw), ds = t2 - prev, t = prev + ds * j; prev = t2; vec3 p = uEye + rd * t; gOpen = go * (1. - smoothstep(.75, 1.1, t / max(uOpen.w, 1.))); float a, d = dens(p, true, a);
    if (d < .004) continue; d *= smoothstep(uClr.x, uClr.y, t); float sg = d * uLow.x;
    float o = 0., a2; o += dens(p + uSun * 20., false, a2) * 28.; o += dens(p + uSun * 62., false, a2) * 52.; o += dens(p + uSun * 155., false, a2) * 170.; o *= uLow.x; float up = dens(p + vec3(0., 48., 0.), false, a2) * 76. * uLow.x;
    float lt = max(exp(-o), .55 * exp(-o * .28)) * (1. - .55 * exp(-d * 5.)) * 1.35;
    vec2 bq = p.xz - uBeam.xy; vec3 li = sl * lt * ph + mix(bot, top, a * a * .55 + .45 * a) * (.42 + .58 * exp(-up * 1.6)) + vec3(.94, .98, 1.) * uNight * uBeam.z * step(255., p.y) / (1. + dot(bq, bq) / 90.) + uFlashK * vec3(.7, .8, 1.1);
    float k = exp(-sg * ds); c += T * (1. - k) * li; tm += T * (1. - k) * t; tw += T * (1. - k); T *= k; if (T < .02) { T = 0.; break; }
  }
  if (tw < .002) return; tm /= tw;
  float f = 1. - exp(-tm * uFog.x * 1.1); vec3 fc = mix(uFogCol, uFogSun, pow(max(dot(rd, uSunTrue), 0.), 6.) * .8); c = mix(c, fc * tw, f);
  // the far edge of the layer melts into the haze
  float fe = 1. - smoothstep(8500., 14000., tm); gl_FragColor = vec4(c * fe, mix(1., T, fe));
}`;
// the sixteen first steps averaged, without mixing what is near with what is far
const SOFT = /* glsl */`
precision highp float; varying vec2 vUv; uniform sampler2D t; uniform highp sampler2D tD; uniform vec2 px; uniform vec4 uCam;
float lin(float z){ return uCam.x * uCam.y / (uCam.y - z * (uCam.y - uCam.x)); }
void main(){ float z0 = lin(texture2D(tD, vUv).r); vec4 s = vec4(0.); float w = 0.; for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) { vec2 u = vUv + (vec2(float(x), float(y)) - 1.5 + .5) * px; float k = exp(-abs(min(lin(texture2D(tD, u).r), 14000.) - min(z0, 14000.)) / (min(z0, 14000.) * .05 + 2.)) + 1e-4; s += texture2D(t, u) * k; w += k; } gl_FragColor = s / w; }`;
const LAY = /* glsl */`
precision highp float; varying vec2 vUv; uniform sampler2D t, c; uniform highp sampler2D tD; uniform vec2 px; uniform vec4 uCam; uniform float k;
float lin(float z){ return min(uCam.x * uCam.y / (uCam.y - z * (uCam.y - uCam.x)), 14000.); }
void main(){ vec3 s = texture2D(t, vUv).rgb; float z0 = lin(texture2D(tD, vUv).r); vec2 q = vUv / px - .5, f = fract(q), b = (floor(q) + .5) * px; vec4 a = vec4(0.); float w = 0.;
  for (int i = 0; i < 4; i++) { vec2 o = vec2(i & 1, i >> 1), u = b + o * px; float z = lin(texture2D(tD, u).r), g = (o.x > .5 ? f.x : 1. - f.x) * (o.y > .5 ? f.y : 1. - f.y) + .02, e = g * exp(-abs(z - z0) / (z0 * .04 + 1.)) + 1e-5; a += texture2D(c, u) * e; w += e; }
  a /= w; gl_FragColor = vec4(mix(s, s * a.a + a.rgb, k), 1.); }`;

export class LowClouds {
  constructor(R, beam) {
    this.R = R; this.amount = 0; this.off = new THREE.Vector3(0, 0, 0); this.clr = [0, 1]; const V = () => new THREE.Vector3();
    const quad = (f, u) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: QV, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false })); m.frustumCulled = false; const s = new THREE.Scene(); s.add(m); s.u = u; return s; }; this.quad = quad; const cam = { value: new THREE.Vector4() };
    this.pM = quad(MARCH, withGlobals({ tD: { value: null }, tN: { value: null }, uOpen: { value: new THREE.Vector4() }, uOpenA: { value: new THREE.Vector2(1, 0) }, uCam: cam, uAmt: { value: new THREE.Vector4() }, uEye: { value: V() }, uRx: { value: V() }, uRy: { value: V() }, uRz: { value: V() }, uWindO: { value: V() }, uBeam: { value: new THREE.Vector3(beam[0], beam[2], .8) }, uLow: { value: new THREE.Vector2(.02, 0) }, uClr: { value: new THREE.Vector2(0, 1) }, uFlashK: { value: 0 }, uSteps: { value: 40 } }));
    this.pS = quad(SOFT, { t: { value: null }, tD: { value: null }, px: { value: new THREE.Vector2() }, uCam: cam }); this.pL = quad(LAY, { t: { value: null }, c: { value: null }, tD: { value: null }, px: { value: new THREE.Vector2() }, uCam: cam, k: { value: 1 } }); this.cam = cam;
  }
  // the block of shapes is drawn once, on the graphics card, the first time a cloud is due
  _shapes() { const n = this.R.T.phone ? 48 : 64, r = this.R.r, t = new THREE.WebGL3DRenderTarget(n, n, n, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }), s = this.quad(SHAPE, { z: { value: 0 } }); t.texture.wrapS = t.texture.wrapT = t.texture.wrapR = THREE.RepeatWrapping; for (let i = 0; i < n; i++) { s.u.z.value = (i + .5) / n; r.setRenderTarget(t, i); r.render(s, this.R.qcam); } r.setRenderTarget(null); this.pM.u.tN.value = t.texture; }
  // w: the weather as it is now; on: false in drawings and wherever a model stands on its own; near: metres round the camera kept open;
  // look: { eye, at, fov } when the camera hangs above the clouds and looks down at something, so that they part in the middle of the view
  update(dt, w, flash, on, near, look) {
    const wind = 3.5 + w.wind * 17; this.off.x -= dt * wind; this.off.z -= dt * wind * .42; this.off.y += dt * (1.1 + w.wind * 2); const c = clamp(w.clouds * .62 + w.over * .5 + w.snow * .06), to = on ? sstep(.30, .52, c) * (1 - w.dust) : 0; this.amount = on ? this.amount + (to - this.amount) * Math.min(1, dt * 2) : 0; if (Math.abs(to - this.amount) < .003) this.amount = to;
    const k = Math.min(1, dt * 1.6); this.clr[0] += (near[0] - this.clr[0]) * k; this.clr[1] += (near[1] - this.clr[1]) * k; const u = this.pM.u; u.uWindO.value.copy(this.off); u.uAmt.value.set(this.amount, .545 - .20 * sstep(.35, 1.02, c), .72 + .42 * sstep(.4, 1, c), .60 - .18 * sstep(.35, 1.02, c)); { const o = u.uOpen.value, a = u.uOpenA.value; if (look) { const v = this._v || (this._v = new THREE.Vector3()), L = v.subVectors(look.at, look.eye).length() || 1; o.set(v.x / L, v.y / L, v.z / L, L); a.set(look.fov * Math.PI / 360, sstep(BASE - 60, BASE + 160, look.eye.y)); } else o.w = 0; } u.uLow.value.x = (.014 + .009 * w.over) * (.35 + .65 * this.amount); G.uLowSh.value.set(this.R.T.phone ? 0 : .56 * this.amount, this.off.x, this.off.z, u.uAmt.value.y); u.uFlashK.value = flash * .35; G.uCloudSh.value.x *= 1 - .5 * this.amount; u.uClr.value.set(this.clr[0], Math.max(this.clr[1], this.clr[0] + 1));
  }
  size(W, H) { if (W === this.W && H === this.H && this.tier === this.R.tierName) return; this.W = W; this.H = H; this.tier = this.R.tierName; for (const t of this.T || []) t.dispose(); const o = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false }, q = { high: 2, mid: 3, low: 4, least: 6 }[this.tier], a = Math.max(8, Math.ceil(W / q)), b = Math.max(8, Math.ceil(H / q)); this.T = [new THREE.WebGLRenderTarget(a, b, o), new THREE.WebGLRenderTarget(a, b, o), new THREE.WebGLRenderTarget(W, H, { ...o, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter })]; this.pM.u.uSteps.value = { high: 44, mid: 30, low: 20, least: 14 }[this.tier]; this.pS.u.px.value.set(1 / a, 1 / b); this.pL.u.px.value.set(1 / a, 1 / b); }
  // main: the finished picture with its depth -> the same picture with the clouds in it
  render(main, cam) {
    if (this.amount < .01 || cam.isOrthographicCamera) return main; if (!this.pM.u.tN.value) this._shapes(); this.size(main.width, main.height); const m = this.pM.u, e = cam.matrixWorld.elements, P = cam.projectionMatrix.elements, [a, b, o] = this.T; this.cam.value.set(cam.near, cam.far, 0, 0);
    // the four corners of the view as they are, also when it is shifted sideways for a panel
    m.uEye.value.setFromMatrixPosition(cam.matrixWorld); m.uLow.value.y = 5.2 / (P[5] * main.height); m.uRx.value.set(e[0], e[1], e[2]).multiplyScalar(1 / P[0]); m.uRy.value.set(e[4], e[5], e[6]).multiplyScalar(1 / P[5]); m.uRz.value.set(-e[8], -e[9], -e[10]).addScaledVector(m.uRx.value, P[8]).addScaledVector(m.uRy.value, P[9]);
    m.tD.value = this.pS.u.tD.value = this.pL.u.tD.value = main.depthTexture; this.R._pass(this.pM, a); this.pS.u.t.value = a.texture; this.R._pass(this.pS, b); this.pL.u.t.value = main.texture; this.pL.u.c.value = b.texture; this.pL.u.k.value = Math.min(1, this.amount * 1.6); this.R._pass(this.pL, o); return o;
  }
}
