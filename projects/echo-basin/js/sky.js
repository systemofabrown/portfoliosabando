// Time and weather: where the sun, the moon and the stars stand over Sunset Crater, and what the air looks like.
import * as THREE from 'three';
import { G, NOISE } from './glsl.js';
import { SITE, RAD } from './config.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

function dayOfYear(m, d) { return Math.floor(275 * m / 9) - 2 * Math.floor((m + 9) / 12) + d - 30 + (m > 2 ? 1 : 0); }
function horizontal(dec, ha, out) {                      // declination and hour angle (rad) -> page direction (x east, y up, z south)
  const la = SITE.lat * RAD, x = Math.cos(dec) * Math.cos(ha), y = Math.cos(dec) * Math.sin(ha), z = Math.sin(dec);
  return out.set(-y, Math.cos(la) * x + Math.sin(la) * z, -(Math.cos(la) * z - Math.sin(la) * x));
}
export function sunDirection(month, day, hour, out = new THREE.Vector3()) {
  const n = dayOfYear(month, day), g = 2 * Math.PI / 365 * (n - 1 + (hour - 12) / 24);
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const ha = ((hour * 60 + eq + 4 * SITE.lon - 60 * SITE.tz) / 4 - 180) * RAD;
  return horizontal(dec, ha, out);
}
function siderealDeg(month, day, hour) {
  const y = 2024, a = Math.floor((14 - month) / 12), yy = y + 4800 - a, mm = month + 12 * a - 3;
  const jd = day + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045 - 0.5 + (hour - SITE.tz) / 24;
  return (280.46061837 + 360.98564736629 * (jd - 2451545) + SITE.lon) % 360;
}
function starMatrix(lst, out) {                          // equatorial unit vectors -> page directions
  const L = lst * RAD, la = SITE.lat * RAD, c = Math.cos(L), s = Math.sin(L), cl = Math.cos(la), sl = Math.sin(la);
  return out.set(-s, c, 0, 0, cl * c, cl * s, sl, 0, sl * c, sl * s, -cl, 0, 0, 0, 0, 1);
}

// The colour of the sky and the light, by the height of the sun (degrees). Values are linear light.
const KEYS = [
  //  el   zenith               horizon              glow at the sun      sunlight             upper sky light      sunward horizon      ground bounce        haze                 haze to the sun
  [-18, [.0060, .0125, .0340], [.0190, .0290, .0580], [0, 0, 0], [0, 0, 0], [.0420, .0680, .1300], [.0080, .0100, .0160], [.0120, .0130, .0170], [.0160, .0250, .0480], [.0160, .0250, .0480]],
  [-9, [.0110, .0250, .0740], [.0640, .0720, .1250], [.190, .072, .060], [0, 0, 0], [.0480, .0720, .1400], [.0320, .0200, .0210], [.0150, .0135, .0165], [.0360, .0440, .0790], [.0860, .0560, .0640]],
  [-3, [.0260, .0520, .1500], [.2400, .1900, .2300], [.950, .300, .110], [.05, .016, .005], [.0620, .0830, .1600], [.1500, .0720, .0480], [.0260, .0190, .0190], [.1150, .1080, .1500], [.4300, .2100, .1500]],
  [1, [.0480, .0920, .2450], [.4400, .3300, .3050], [1.50, .540, .170], [1.70, .60, .17], [.0950, .1200, .2150], [.2700, .1250, .0650], [.0600, .0340, .0250], [.2300, .1950, .2150], [.8200, .3900, .2100]],
  [6, [.0660, .1420, .3700], [.5400, .4700, .4500], [1.25, .600, .240], [5.00, 2.35, .88], [.1250, .1650, .2900], [.2500, .1400, .0800], [.1150, .0600, .0360], [.3100, .3000, .3450], [.8600, .5200, .3200]],
  [15, [.0740, .1800, .4900], [.5000, .5700, .6900], [.700, .460, .280], [6.10, 4.05, 2.35], [.1500, .2150, .3700], [.1500, .1100, .0800], [.1500, .0900, .0570], [.3400, .3950, .4900], [.7000, .5700, .4500]],
  [35, [.0660, .1850, .5400], [.4400, .5900, .8100], [.300, .260, .220], [6.40, 5.35, 4.10], [.1750, .2700, .4600], [.0600, .0600, .0600], [.1800, .1150, .0750], [.3500, .4500, .6000], [.5000, .5300, .5700]],
  [70, [.0600, .1800, .5500], [.4100, .5800, .8400], [.200, .200, .200], [6.60, 5.75, 4.70], [.1900, .2950, .5000], [.0400, .0450, .0500], [.2000, .1300, .0850], [.3500, .4650, .6300], [.4300, .5000, .5900]],
];

// Weather, as in the Unreal panel: clouds, overcast, rain, snow falling, snow lying, fog, wind, storm, dust, rainbow
const W = (o) => Object.assign({ clouds: .2, over: 0, rain: 0, snow: 0, cover: 0, fog: .06, wind: .1, storm: 0, dust: 0, bow: 0 }, o);
export const PRESETS = {
  CLEAR: W({ clouds: .04, fog: .03 }), FAIR: W({}), CLOUDY: W({ clouds: .62, over: .28, fog: .1, wind: .2 }), OVERCAST: W({ clouds: .85, over: .85, fog: .2, wind: .2 }),
  RAIN: W({ clouds: .85, over: .72, rain: .6, fog: .26, wind: .3 }), STORM: W({ clouds: 1, over: .95, rain: 1, fog: .32, wind: .75, storm: 1 }), DUST: W({ clouds: .25, over: .3, fog: .4, wind: .8, dust: 1 }),
  FLURRIES: W({ clouds: .6, over: .45, snow: .35, cover: .25, fog: .16, wind: .2 }), SNOW: W({ clouds: .85, over: .7, snow: .75, cover: .9, fog: .3, wind: .15 }), BLIZZARD: W({ clouds: 1, over: .95, snow: 1, cover: 1, fog: .75, wind: 1 }),
  'RAINBOW AM': W({ clouds: .45, over: .12, rain: .3, fog: .12, bow: 1 }), 'RAINBOW PM': W({ clouds: .45, over: .12, rain: .3, fog: .12, bow: 1 }),
};
export const PRESET_HOUR = { 'RAINBOW AM': 6.9, 'RAINBOW PM': 17.7 };

const DOME_V = 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }';
const DOME_F = /* glsl */`
precision highp float;
varying vec3 vD;
uniform vec3 uZen, uHor, uGlow, uSunTrue, uSunDisc, uMoon, uMoonLit, uCloudLit, uCloudDark, uFogCol, uFogSun;
uniform float uTime, uCov, uOver, uStar, uBow, uFlash, uHaze, uFlat, uStudio; uniform vec2 uRes;
uniform vec2 uDrift;
uniform mat3 uEq;
${NOISE}
vec3 hue(float t){ return clamp(vec3(abs(t * 6. - 3.) - 1., 2. - abs(t * 6. - 2.), 2. - abs(t * 6. - 4.)), 0., 1.); }
float den(vec2 p){ return fbm(p) * .72 + vn(p * .31 + 7.) * .28; }
void main(){
  vec3 d = normalize(vD);
  float y = max(d.y, 0.);
  float s = dot(d, uSunTrue);
  vec3 c = mix(uHor, uZen, 1. - pow(1. - y, 3.2));
  float sg = max(s * .5 + .5, 0.);
  c = mix(c, uGlow, clamp(pow(sg, 9.) * exp(-y * 4.5) * .75, 0., 1.));
  c += uGlow * (pow(max(s, 0.), 24.) * .28 + pow(max(s, 0.), 220.) * .8);
  // stars live in a separate object; the Milky Way is drawn here, turned with them
  if (uStar > .01) {
    vec3 e = d * uEq;
    float b = dot(e, vec3(-.8677, -.1981, .4560)), l = dot(e, vec3(-.0548, -.8734, -.4839));
    float band = exp(-b * b * 26.) * (.32 + .68 * smoothstep(-.6, 1., l));
    float t = fbm(e.xy * 6. + e.z * 5.), k = fbm(e.zx * 13. + e.y * 7.);
    float rift = smoothstep(.42, .66, t) * exp(-b * b * 300.);
    c += uStar * band * (.35 + 1.1 * k * t * 2.) * (1. - rift * .75) * vec3(.040, .044, .060) * smoothstep(-.02, .3, d.y);
  }
  // the sun, drawn 2.7 degrees across as in the Unreal level, and the moon
  float dist = acos(clamp(s, -1., 1.));
  c += uSunDisc * smoothstep(.0262, .0215, dist);
  float m = acos(clamp(dot(d, uMoon), -1., 1.));
  if (m < .03) { vec3 up = normalize(cross(uMoon, vec3(.2, 1., .1))), sd = cross(uMoon, up); vec2 q = vec2(dot(d, up), dot(d, sd)) / .0227; float r = length(q);
    if (r < 1.) { vec3 n = up * q.x + sd * q.y - uMoon * sqrt(1. - r * r); float lit = smoothstep(-.05, .35, dot(n, uSunTrue)); float mare = .72 + .4 * fbm(q * 2.4 + 3.);
      c = mix(c, uMoonLit * mare * (lit + .015), smoothstep(1., .94, r) * smoothstep(-.02, .06, d.y)); } }
  // clouds on a flat layer, lit from the sun's side
  if (uCov > .01 && d.y > .004) {
    vec2 p = d.xz / (d.y + .10) * 1.15 + uDrift;
    float n = den(p), th = mix(.80, .30, uCov);
    float a = smoothstep(th, th + .20, n);
    if (a > .003) {
      vec2 sd = normalize(uSunTrue.xz + 1e-4) * .16;
      float n2 = den(p + sd), lit = clamp(.55 + (n - n2) * 3.4, 0., 1.) * mix(1., .55, smoothstep(th + .1, th + .45, n));
      vec3 cc = mix(uCloudDark, uCloudLit, lit) + uCloudLit * pow(max(s, 0.), 12.) * .9 * (1. - a * .6);
      cc += uFlash * vec3(.8, .9, 1.2) * n;
      c = mix(c, cc, a * smoothstep(.004, .14, d.y) * .96);
    }
  }
  c = mix(c, mix(uCloudDark, uCloudLit, .3 + .35 * y), uOver * .82 * smoothstep(-.1, .2, d.y + .1));
  c += uFlash * vec3(.10, .12, .18);
  // rainbow: opposite the sun, 42 degrees, with the faint second bow outside it
  if (uBow > .01) { float r = degrees(acos(clamp(-s, -1., 1.))); float t = (r - 40.2) / 2.6, u = (54. - r) / 3.6;
    vec3 bw = vec3(0.); if (t > -.2 && t < 1.2) bw += hue(clamp(.78 - t * .78, 0., .8)) * smoothstep(-.2, .15, t) * smoothstep(1.2, .85, t);
    if (u > -.2 && u < 1.2) bw += hue(clamp(.78 - u * .78, 0., .8)) * smoothstep(-.2, .2, u) * smoothstep(1.2, .8, u) * .32;
    c += bw * uBow * .36 * smoothstep(-.05, .02, d.y); c *= 1. + .10 * uBow * smoothstep(41., 36., r); }
  // the horizon sinks into the same haze as the land
  vec3 fc = mix(uFogCol, uFogSun, pow(max(s, 0.), 6.) * .8);
  c = mix(c, fc, exp(-max(d.y, 0.) * mix(16., 3.2, uHaze)) * mix(.55, .97, uHaze));
  if (d.y < 0.) c = fc;
  if (uStudio > 0.) { vec2 q = gl_FragCoord.xy / uRes - vec2(.46, .52); q.x *= uRes.x / uRes.y; float r = length(q); vec3 st = mix(vec3(.070, .036, .024), vec3(.020, .0125, .0095), smoothstep(.05, .75, r)); st = mix(st, vec3(.0075, .0052, .0042), smoothstep(.6, 1.35, r)); c = mix(c, st, uStudio); }
  gl_FragColor = vec4(mix(c, vec3(.300, .258, .170) * .96, uFlat), 1.);
}`;

export class Sky {
  constructor(scene) {
    this.hour = 17; this.month = 9; this.day = 1;
    this.w = Object.assign({}, PRESETS.FAIR); this.to = null; this.kind = 'FAIR'; this.auto = true;
    this.sun = new THREE.Vector3(); this.moon = new THREE.Vector3(); this.el = 0; this.flash = 0; this.nextBolt = 5; this.drift = new THREE.Vector2(3, 1); this.shDrift = new THREE.Vector2();
    this.onThunder = null;
    const u = this.u = { uZen: G.uZen, uHor: G.uHor, uGlow: G.uGlow, uSunTrue: G.uSunTrue, uFogCol: G.uFogCol, uFogSun: G.uFogSun, uTime: G.uTime, uFlat: G.uFlat, uStudio: G.uStudio, uRes: G.uRes,
      uSunDisc: { value: new THREE.Vector3() }, uMoon: { value: this.moon }, uMoonLit: { value: new THREE.Vector3() }, uCloudLit: { value: new THREE.Vector3() }, uCloudDark: { value: new THREE.Vector3() },
      uCov: { value: .2 }, uOver: { value: 0 }, uStar: { value: 0 }, uBow: { value: 0 }, uFlash: { value: 0 }, uHaze: { value: 0 }, uDrift: { value: this.drift }, uEq: { value: new THREE.Matrix3() } };
    this.dome = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), new THREE.ShaderMaterial({ vertexShader: DOME_V, fragmentShader: DOME_F, uniforms: u, side: THREE.BackSide, depthWrite: false }));
    this.dome.frustumCulled = false; this.dome.renderOrder = 900; scene.add(this.dome);
    this.eq = new THREE.Matrix4();
    this._k = KEYS[0].slice(1).map(a => a.slice());
  }
  setStars(d) {                                          // d: the catalogue in data/stars.json
    const n = d.ra.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { const ra = d.ra[i] / 100 * RAD, de = d.dec[i] / 100 * RAD, m = d.mag[i] / 100, bv = d.bv[i] / 100;
      pos.set([Math.cos(de) * Math.cos(ra), Math.cos(de) * Math.sin(ra), Math.sin(de)], i * 3);
      const t = clamp((bv + 0.3) / 1.9); col.set([lerp(.72, 1.0, clamp(t * 1.6)), lerp(.82, .78, t), lerp(1.0, .52, t), Math.pow(2.512, -m * 0.72)], i * 4); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aC', new THREE.BufferAttribute(col, 4));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uStar: this.u.uStar, uEqM: { value: this.eq }, uTime: G.uTime, uPx: { value: 1 }, uCov: this.u.uCov, uOver: this.u.uOver },
      vertexShader: `attribute vec4 aC; uniform mat4 uEqM; uniform float uStar, uTime, uPx, uCov, uOver; varying vec3 vC;
        void main(){ vec3 d = (uEqM * vec4(position, 0.)).xyz; float tw = .82 + .18 * sin(uTime * (2. + fract(position.x * 91.) * 5.) + position.y * 400.);
          vC = aC.rgb * min(.10 + aC.a * 3.4, 3.2) * tw * uStar * smoothstep(.0, .22, d.y) * (1. - uOver) * (1. - .55 * uCov);
          vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * d, 1.); gl_Position = p.xyww; gl_PointSize = uPx * clamp(1.7 + aC.a * 3.2, 1.8, 5.2); if (d.y < 0. || uStar < .01) gl_Position = vec4(2., 2., 2., 1.); }`,
      fragmentShader: 'varying vec3 vC; void main(){ vec2 q = gl_PointCoord * 2. - 1.; gl_FragColor = vec4(vC * exp(-dot(q, q) * 2.6), 1.); }' });
    this.stars = new THREE.Points(g, m); this.stars.frustumCulled = false; this.stars.renderOrder = 901; this.dome.parent.add(this.stars);
  }
  setWeather(kind, seconds = 6) {
    const p = PRESETS[kind]; if (!p) return; this.kind = kind; this.from = Object.assign({}, this.w); this.to = p; this.t = 0; this.T = Math.max(seconds, .01);
    if (PRESET_HOUR[kind] !== undefined) this.hour = PRESET_HOUR[kind];
  }
  tweak(key, v) { this.w[key] = v; this.to = null; }
  update(dt) {
    if (this.to) { this.t += dt; const k = sstep(0, 1, this.t / this.T); for (const n in this.to) this.w[n] = lerp(this.from[n], this.to[n], k); if (this.t >= this.T) this.to = null; }
    const w = this.w;
    sunDirection(this.month, this.day, this.hour, this.sun);
    const el = this.el = Math.asin(clamp(this.sun.y, -1, 1)) / RAD;
    // the moon trails the sun by most of half a day, so it is up through the evening
    const lst = siderealDeg(this.month, this.day, this.hour);
    { const n = dayOfYear(this.month, this.day), g = 2 * Math.PI / 365 * (n - 1), ha = ((this.hour * 60 + 4 * SITE.lon - 60 * SITE.tz) / 4 - 180 - 148) * RAD; horizontal(-0.38 * Math.cos(g + 0.17) * -0.75, ha, this.moon); }
    starMatrix(lst, this.eq); this.u.uEq.value.setFromMatrix4(this.eq);
    // interpolate the colour keys
    let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] < el) i++;
    const A = KEYS[i], B = KEYS[i + 1], t = clamp((el - A[0]) / (B[0] - A[0])), K = this._k;
    for (let c = 0; c < 9; c++) for (let j = 0; j < 3; j++) K[c][j] = lerp(A[c + 1][j], B[c + 1][j], t);
    const day = sstep(-8, 8, el), over = w.over, dust = w.dust, grey = (a, k, m = 1) => { const l = a[0] * .3 + a[1] * .5 + a[2] * .2; return a.map(v => lerp(v, l, k) * m); };
    const set = (u, a) => u.value.set(a[0], a[1], a[2]);
    const dustC = [.62, .40, .23], lum = .18 + .82 * day, mixA = (a, b, k) => a.map((v, n) => lerp(v, b[n], k));
    set(G.uZen, mixA(grey(K[0], over * .85, 1 - over * .25), dustC.map(v => v * lum * .5), dust * .55));
    set(G.uHor, mixA(grey(K[1], over * .8, 1 - over * .32), dustC.map(v => v * lum * .8), dust * .75));
    set(G.uGlow, K[2].map(v => v * (1 - over * .88)));
    const fl = this.flash;
    const nt = sstep(0, -8, el); set(G.uSkyCol, grey(K[4], over * .75, 1 + over * (.35 + .75 * day)).map((v, n) => v + fl * .5 + [.011, .016, .028][n] * nt));
    set(G.uHorCol, K[5].map(v => v * (1 - over * .8)));
    set(G.uGndCol, grey(K[6], over * .5, 1 - over * .25).map(v => v * (1 + w.cover * .9) + fl * .05));
    set(G.uFogCol, mixA(grey(K[7], over * .7, 1 - over * .2), dustC.map(v => v * lum * .75), dust * .85));
    set(G.uFogSun, mixA(K[8].map((v, n) => lerp(v, K[7][n], over * .85)), dustC.map(v => v * lum), dust * .8));
    // which light casts the shadows
    const moonUp = sstep(.02, .25, this.moon.y) * sstep(-2, -9, el);
    G.uSunTrue.value.copy(this.sun);
    if (el > -1.2) { G.uSun.value.copy(this.sun); if (this.sun.y < .02) G.uSun.value.setY(.02).normalize(); set(G.uSunCol, K[3].map(v => v * (1 - over * .93) * (1 - dust * .5))); }
    else { G.uSun.value.copy(this.moon); if (this.moon.y < .05) G.uSun.value.setY(.05).normalize(); set(G.uSunCol, [.34, .47, .76].map(v => v * moonUp * (1 - over * .85))); }
    G.uNight.value = Math.max(sstep(5, -4, el), over * .3 * (1 - day * .4));
    // the dome
    const cl = this.u;
    const sl = K[3], amb = K[4];
    cl.uSunDisc.value.set(sl[0], sl[1], sl[2]).multiplyScalar(4.5 * (1 - over * .98)).add(new THREE.Vector3(1.2, .35, .08).multiplyScalar(sstep(-3, 0, el) * (1 - over)));
    cl.uMoonLit.value.set(1.0, .97, .88).multiplyScalar(lerp(1.15, .5, day) * (1 - over));
    cl.uCloudLit.value.set(sl[0] * .13 + amb[0] * 1.1 + .01, sl[1] * .13 + amb[1] * 1.1 + .012, sl[2] * .13 + amb[2] * 1.05 + .018).multiplyScalar(1 - over * .35);
    cl.uCloudDark.value.set(amb[0] * .75 + K[7][0] * .22, amb[1] * .75 + K[7][1] * .22, amb[2] * .70 + K[7][2] * .22).multiplyScalar(lerp(1, .55, w.storm));
    if (dust > 0) { cl.uCloudLit.value.lerp(new THREE.Vector3(.5, .33, .2).multiplyScalar(lum), dust * .7); cl.uCloudDark.value.lerp(new THREE.Vector3(.3, .19, .11).multiplyScalar(lum), dust * .7); }
    cl.uCov.value = w.clouds; cl.uOver.value = over; cl.uStar.value = sstep(-7, -15, el); cl.uBow.value = w.bow * sstep(1, 6, el); cl.uHaze.value = clamp(w.fog * .9 + dust * .5);
    // the ground
    const wind = 4 + w.wind * 22;
    this.drift.x += dt * wind * .0009; this.drift.y += dt * wind * .0004; this.shDrift.x -= dt * wind / 2600; this.shDrift.y -= dt * wind * .45 / 2600;
    G.uCloudSh.value.set(.72 * sstep(.02, .3, w.clouds) * (1 - over * .7), this.shDrift.x, this.shDrift.y, lerp(.78, .34, w.clouds));
    G.uFog.value.set(.000046 + w.fog * .00038 + w.rain * .00011 + w.snow * .00022 + dust * .0006, w.fog * w.fog * .0035 + dust * .0006, 95, .017);
    G.uSnow.value = w.cover; G.uWet.value += (Math.max(w.rain > .02 ? .35 + w.rain * .65 : 0) - G.uWet.value) * Math.min(1, dt * .5); G.uDust.value = dust;
    // lightning
    this.flash = Math.max(0, this.flash - dt * 4.5);
    if (w.storm > .3) { this.nextBolt -= dt; if (this.nextBolt < 0) { this.nextBolt = 4 + Math.random() * 9; this.flash = .8 + Math.random() * .6; if (this.onThunder) this.onThunder(.6 + Math.random() * 2.2); } }
    cl.uFlash.value = this.flash;
  }
}

// Rain and snow fall in a box that follows the camera; the box and the drops grow with the distance being looked at.
export class Fall {
  constructor(scene, n = 5000) {
    const pos = new Float32Array(n * 2 * 3), end = new Float32Array(n * 2); let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) { const a = [r(), r(), r()]; pos.set(a, i * 6); pos.set(a, i * 6 + 3); end[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aE', new THREE.BufferAttribute(end, 1));
    this.u = { uTime: G.uTime, uBox: { value: 60 }, uCam: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector2() }, uAmt: { value: 0 }, uCol: { value: new THREE.Vector3() } };
    const wrap = 'vec3 b = vec3(uBox, uBox * .7, uBox); vec3 c0 = uCam - b * .5; vec3 p = position * b; ';
    this.rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u,
      vertexShader: `attribute float aE; uniform float uTime, uBox, uAmt; uniform vec3 uCam; uniform vec2 uWind; varying float vA;
        void main(){ ${wrap} float v = 9. + 5. * fract(position.x * 57.); float k = uBox / 60.; vec3 vel = vec3(uWind.x, -v, uWind.y) * k; p += vel * uTime * 1.6; p = c0 + mod(p - c0, b); p -= vel * aE * .045 * (1. + .4 * k);
          float d = distance(p, uCam); vA = step(fract(position.z * 91.7), uAmt) * smoothstep(.5, 4., d) * (.22 + .2 * uAmt) * (1. - aE * .6); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fragmentShader: 'uniform vec3 uCol; varying float vA; void main(){ if (vA < .01) discard; gl_FragColor = vec4(uCol, vA); }' }));
    const gs = new THREE.BufferGeometry(); const sp = new Float32Array(n * 3); for (let i = 0; i < n; i++) sp.set([r(), r(), r()], i * 3); gs.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.us = { uTime: G.uTime, uBox: { value: 40 }, uCam: this.u.uCam, uWind: this.u.uWind, uAmt: { value: 0 }, uCol: { value: new THREE.Vector3() }, uPx: { value: 1 } };
    this.snow = new THREE.Points(gs, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.us,
      vertexShader: `uniform float uTime, uBox, uAmt, uPx; uniform vec3 uCam; uniform vec2 uWind; varying float vA;
        void main(){ ${wrap} float k = uBox / 40.; float a = uTime * (.6 + fract(position.y * 31.)) + position.x * 40.; p += vec3(uWind.x * .5, -1.4 - fract(position.x * 77.), uWind.y * .5) * uTime * k + vec3(sin(a), 0., cos(a * .8)) * .35 * k; p = c0 + mod(p - c0, b);
          vec4 q = viewMatrix * vec4(p, 1.); vA = step(fract(position.z * 91.7), uAmt) * .85 * smoothstep(.4, 2., -q.z); gl_Position = projectionMatrix * q; gl_PointSize = clamp(uPx * k * (26. + 22. * fract(position.y * 13.)) / max(-q.z, .1), 1., 14. * uPx); }`,
      fragmentShader: 'uniform vec3 uCol; varying float vA; void main(){ vec2 q = gl_PointCoord * 2. - 1.; float a = smoothstep(1., .2, dot(q, q)) * vA; if (a < .01) discard; gl_FragColor = vec4(uCol, a); }' }));
    for (const o of [this.rain, this.snow]) { o.frustumCulled = false; o.renderOrder = 950; scene.add(o); }
  }
  update(cam, sky, focus, px) {
    const w = sky.w, box = clamp(focus * .55, 34, 900);
    this.u.uCam.value.copy(cam.position); this.u.uBox.value = box * 1.3; this.us.uBox.value = box; this.us.uPx.value = px;
    this.u.uWind.value.set(1 + w.wind * 9, .5 + w.wind * 4); this.u.uAmt.value = w.rain; this.us.uAmt.value = w.snow;
    const s = G.uSkyCol.value, h = G.uHor.value; this.u.uCol.value.set(s.x * .8 + h.x * .5 + .02, s.y * .8 + h.y * .5 + .02, s.z * .8 + h.z * .5 + .03); this.us.uCol.value.set(s.x + .5 * h.x + G.uSunCol.value.x * .08 + .05, s.y + .5 * h.y + G.uSunCol.value.y * .08 + .05, s.z + .5 * h.z + G.uSunCol.value.z * .08 + .06);
    this.rain.visible = w.rain > .02; this.snow.visible = w.snow > .02;
  }
}
export { clamp, sstep, lerp };
