// The hawk: a red-tailed hawk, feather by feather. The wings are modelled flat and bent in the shader, so they can beat,
// stretch, sweep back and fold against the body.
import * as THREE from 'three';
import { figure } from './actors.js';
import { mulberry } from './matgen.js';
import { clamp, lerp, sstep } from './sky.js';

const VERT = /* glsl */`
attribute vec4 aC; attribute float aK; attribute vec4 aB; attribute vec3 aU; uniform vec4 uWg, uTl, uHd;       // wing: shoulder, wrist, twist, sweep; tail: spread, pitch, roll, folded; head turn and pitch, legs out, legs' angle
varying vec3 vW, vN, vR; varying vec4 vC; varying vec3 vU; flat varying float vK;
const float SH = .042, L = .255;
vec2 r2(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(p.x * c - p.y * s, p.x * s + p.y * c); }
void main(){
  vec3 p = position, n = normal; vC = aC; vK = aK; vR = position; vU = aU; int k = int(aB.x + .5);
  if (k == 1) {
    float side = aB.y, s = p.z, h = p.y; vec2 q = r2(vec2(p.x - .08, h), uWg.z * s * 1.7); p.x = .08 + q.x; h = q.y;
    float o = smoothstep(L - .035, L + .035, s), sw = uWg.w; vec2 a = r2(vec2(p.x - .075, s), -sw * .5), b = r2(vec2(p.x - .11, s - L), sw); b = r2(b + vec2(.035, L), -sw * .5); vec2 c = mix(a, b, o); p.x = .075 + c.x;
    float sp = c.y, t1 = uWg.x, t2 = uWg.y, i = min(sp, L), j = max(sp - L, 0.), t = t1 + t2 * smoothstep(L - .06, L + .06, sp); vec3 w = vec3(p.x, .022 + i * sin(t1) + j * sin(t1 + t2) + cos(t) * h, SH + i * cos(t1) + j * cos(t1 + t2) - sin(t) * h), m = vec3(n.x, n.y * cos(t) + n.z * sin(t), n.z * cos(t) - n.y * sin(t));
    float f = uTl.w, back = .12 - position.x; vec3 g = vec3(.072 - s * .40 - back * .74, .036 - s * .055 - back * .20, SH + .015 - s * .035 - back * .03 + position.y * 1.4); w = mix(w, g, f); m = normalize(mix(m, vec3(0., .30, 1.) * (n.y < 0. ? -1. : 1.), f)); p = vec3(w.xy, w.z * side); n = vec3(m.xy, m.z * side);
  } else if (k == 2) {
    vec3 q = p - vec3(-.122, 0., 0.); q.xz = r2(q.xz, -aB.y * uTl.x); q.y -= abs(q.z) * .10; q.yz = r2(q.yz, uTl.z); n.yz = r2(n.yz, uTl.z); q.xy = r2(q.xy, uTl.y); n.xy = r2(n.xy, uTl.y); p = q + vec3(-.122, 0., 0.);
  } else if (k == 3) { vec3 q = p - vec3(.148, .006, 0.); q.xy = r2(q.xy, uHd.y); n.xy = r2(n.xy, uHd.y); q.xz = r2(q.xz, uHd.x); n.xz = r2(n.xz, uHd.x); p = q + vec3(.148, .006, 0.); }
  else if (k == 4) { vec3 o = vec3(-.030, -.034, aB.y * .026), q = (p - o) * mix(.55, 1., uHd.z); q.xy = r2(q.xy, uHd.w); n.xy = r2(n.xy, uHd.w); p = o + q; }
  vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; vN = mat3(modelMatrix) * n; gl_Position = projectionMatrix * viewMatrix * w;
}`;

export function makeBird() {
  const P = [], N = [], C = [], K = [], B = [], U = [], I = []; let n = 0; const r = mulberry(11), V = (x, y, z) => new THREE.Vector3(x, y, z), D = Math.PI / 180;
  const vert = (p, q, c, k, b, u) => { P.push(...p); N.push(...q); C.push(...c, c.length > 3 ? undefined : 1); K.push(k); B.push(...b); U.push(...u); return n++; };
  const brown = [.118, .066, .036], pale = [.58, .47, .35], rufous = [.40, .115, .040], tint = (c, a) => { const k = 1 + (r() - .5) * a; return c.map(x => x * k); };
  // one feather: from where it is rooted, the way it points (in the plane), length, width; e = share of the width before the shaft
  const feather = (x, z, y, ang, len, wid, ty, col, part, side, e = .36, notch = 0, droop = .012, place = 0) => {
    const dx = -Math.sin(ang * D), dz = Math.cos(ang * D), px = dz, pz = -dx, id = r() * .98, c = tint(col, .22), S = 7, base = n; for (let i = 0; i <= S; i++) { const v = i / S, w = wid * Math.min(1, Math.sqrt(v / .14 + .06)) * Math.sqrt(Math.max(.0, 1 - Math.pow(Math.max(0, (v - .70) / .30), 2.3))) * (1 - notch * sstep(.46, .62, v)); for (const u of [-1, 0, 1]) { const o = u < 0 ? -w * e : u > 0 ? w * (1 - e) : 0; vert([x + dx * len * v - px * o * -1 * -1, y - droop * v * v + (u ? -.0011 : .0006), z + dz * len * v - pz * o * -1 * -1], [u * -px * .25, 1, u * -pz * .25], [...c, .92], 4, [part, side, 0, 0].map((q, j) => j === 1 && part === 2 ? place : q), [u, v, ty + id]); } }
    for (let i = 0; i < S; i++) for (let j = 0; j < 2; j++) { const a = base + i * 3 + j; I.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); } };
  const mixp = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
  for (const s of [-1, 1]) {
    const pa = [8, 13, 19, 27, 36, 45, 54, 62, 70, 77], pl = [.232, .282, .304, .310, .304, .280, .252, .232, .216, .206];
    for (let i = 9; i >= 0; i--) { const [x, z] = mixp([.080, .362], [.098, .264], i / 9); feather(x, z, .0010 * (9 - i) - .002, pa[i], pl[i], .043, 0, brown, 1, s, .30, i < 5 ? .44 : .1, .016); }
    for (let i = 0; i < 12; i++) { const t = i / 11, [x, z] = mixp([.086, .252], [.030, .096], t); feather(x, z, .008 + .0004 * i, lerp(80, 95, t), lerp(.198, .178, t), .047, 1, tint(brown, .1), 1, s, .34, 0, .010); }
    for (let i = 0; i < 5; i++) { const t = i / 4, [x, z] = mixp([.030, .085], [.046, .000], t); feather(x, z, .013 + .0005 * i, lerp(96, 102, t), lerp(.170, .140, t), .050, 1, tint([.150, .092, .056], .15), 1, s, .4, 0, .008); }
    const row = (cnt, z0, z1, dx, y, len, wid, col, under) => { for (let i = 0; i < cnt; i++) { const t = i / (cnt - 1), z = lerp(z1, z0, t), x = (z > .255 ? lerp(.110, .083, (z - .255) / .11) : z > .11 ? lerp(.045, .110, (z - .11) / .145) : lerp(.072, .045, z / .11)) + dx, a = z > .255 ? lerp(80, 20, (z - .255) / .11) : lerp(94, 82, z / .255); feather(x, z, y + .00025 * i, a, len * (z > .30 ? 1.1 : 1) * (.92 + r() * .16), wid, 3, col, 1, s, .5, 0, .004); } };
    row(20, .0, .355, -.004, .0150, .092, .036, [.150, .088, .050]); row(20, .0, .345, .004, .0182, .064, .031, [.180, .112, .068]); row(19, .0, .335, .012, .0208, .044, .027, [.135, .076, .042]); row(18, .0, .325, .019, .0228, .032, .024, [.115, .064, .035]);
    row(18, .01, .345, .000, -.0085, .070, .034, [.52, .38, .27]); row(17, .01, .325, .012, -.0110, .045, .029, [.42, .24, .15]);
    // the arm under the feathers
    const J = [[.066, .000, .019], [.050, .055, .016], [.045, .110, .0145], [.080, .185, .013], [.108, .255, .0125], [.098, .310, .009], [.084, .372, .004]]; let b0 = n; J.forEach(([x, z, q]) => { for (let a = 0; a < 10; a++) { const t = a / 10 * 6.2832; vert([x + Math.cos(t) * q * 1.15, .006 + Math.sin(t) * q * .8, z], [Math.cos(t), Math.sin(t), 0], [...brown, .9], 7, [1, s, 0, 0], [0, 0, 0]); } }); for (let i = 0; i < J.length - 1; i++) for (let a = 0; a < 10; a++) { const o = b0 + i * 10, q = (a + 1) % 10; I.push(o + a, o + q, o + 10 + a, o + q, o + 10 + q, o + 10 + a); }
  }
  for (let i = 0; i < 12; i++) { const k = (i < 6 ? -1 + i / 5.5 * .999 : 1 - (11 - i) / 5.5 * .999), z = k * .014; feather(-.128, z, .0006 * (6 - Math.abs(i - 5.5)) + .002, 90, .190 - Math.abs(k) * .010, .044, 2, rufous, 2, 1, i < 6 ? .66 : .34, 0, .004, k); }
  for (let i = 0; i < 9; i++) { const k = -1 + i / 4; feather(-.098, k * .017, .0100 - Math.abs(k) * .002, 90 + k * 7, .062, .026, 3, i % 2 ? [.32, .20, .13] : brown, 2, 1, .5, 0, .006, k * .5); }
  // the body, throat to tail, streaked across the belly
  const prof = [[.158, .024, .004], [.142, .030, .002], [.120, .038, -.002], [.092, .048, -.007], [.060, .0565, -.010], [.025, .060, -.011], [-.012, .0575, -.010], [-.048, .050, -.007], [-.080, .039, -.003], [-.108, .028, .000], [-.132, .018, .002], [-.146, .009, .003]], M = 26; let b0 = n;
  for (let i = 0; i < 34; i++) { const f = i / 33 * (prof.length - 1), a = Math.min(prof.length - 2, f | 0), t = f - a, x = lerp(prof[a][0], prof[a + 1][0], t), q = lerp(prof[a][1], prof[a + 1][1], t), y = lerp(prof[a][2], prof[a + 1][2], t); for (let j = 0; j < M; j++) { const w = j / M * 6.2832, c = Math.cos(w), s = Math.sin(w), up = sstep(-.25, .35, s), belly = sstep(.30, .05, Math.abs(x + .008) * 9) * sstep(-.15, -.55, s), st = r() < belly * .75 ? 1 : 0, br = sstep(.05, .12, x) * (1 - up) * .35 * r(); let col = brown.map((b, k) => lerp(pale[k] * (1 - .72 * st) * (1 - br), b * (.8 + r() * .35), up)); vert([x, y + s * q * 1.02, c * q * .96], [0, s, c], [...col, lerp(.70, 1, up * .6 + .4)], 7, [0, 0, 0, 0], [0, 0, 0]); } }
  for (let i = 0; i < 33; i++) for (let j = 0; j < M; j++) { const o = b0 + i * M, q = (j + 1) % M; I.push(o + j, o + M + j, o + q, o + q, o + M + j, o + M + q); }
  const ball = (cx, cy, cz, rx, ry, rz, col, kind, part, side = 0, nu = 20, nv = 14) => { const b = n; for (let i = 0; i <= nv; i++) for (let j = 0; j < nu; j++) { const a = i / nv * Math.PI, w = j / nu * 6.2832, d = [Math.cos(a), Math.sin(a) * Math.sin(w), Math.sin(a) * Math.cos(w)]; vert([cx + d[0] * rx, cy + d[1] * ry, cz + d[2] * rz], [d[0] / rx, d[1] / ry, d[2] / rz], [...(typeof col === 'function' ? col(d) : col), 1], kind, [part, side, 0, 0], [0, 0, 0]); } for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) { const o = b + i * nu, q = (j + 1) % nu; I.push(o + j, o + nu + j, o + q, o + q, o + nu + j, o + nu + q); } };
  ball(.170, .010, 0, .036, .0305, .0290, (d) => { const t = sstep(-.35, .15, d[1] + d[0] * .15); return [lerp(.50, .150, t), lerp(.39, .082, t), lerp(.29, .042, t)].map(x => x * (.85 + r() * .3)); }, 7, 3);
  { const R = [[.196, .0085, .0125], [.205, .0100, .0112], [.2135, .0088, .0092], [.2205, .0040, .0062], [.2235, -.0030, .0032], [.2225, -.0085, .0005]], b = n; R.forEach(([x, y, q], i) => { for (let j = 0; j < 12; j++) { const w = j / 12 * 6.2832; vert([x, y + Math.sin(w) * q, Math.cos(w) * q * .78], [.2, Math.sin(w), Math.cos(w)], i < 2 ? [.62, .44, .07, 1] : [.035, .034, .038, 1], 2, [3, 0, 0, 0], [0, 0, 0]); } }); for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < 12; j++) { const o = b + i * 12, q = (j + 1) % 12; I.push(o + j, o + q, o + 12 + j, o + q, o + 12 + q, o + 12 + j); } }
  for (const s of [-1, 1]) { ball(.1865, .0165, s * .0232, .0052, .0052, .0040, (d) => d[2] * s > .55 ? [.006, .005, .004] : [.30, .125, .018], 6, 3, 0, 12, 8); ball(.184, .0225, s * .0215, .0120, .0032, .0060, [.075, .042, .024], 7, 3, 0, 10, 6);
    const tube = (pts, col, kind) => { const b = n; pts.forEach(([x, y, z, q], i) => { for (let j = 0; j < 8; j++) { const w = j / 8 * 6.2832; vert([x + Math.cos(w) * q, y, z + Math.sin(w) * q], [Math.cos(w), 0, Math.sin(w)], [...col, .9], kind, [4, s, 0, 0], [0, 0, 0]); } }); for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < 8; j++) { const o = b + i * 8, q = (j + 1) % 8; I.push(o + j, o + 8 + j, o + q, o + q, o + 8 + j, o + 8 + q); } };
    tube([[-.030, -.020, s * .026, .022], [-.026, -.050, s * .027, .020], [-.022, -.078, s * .027, .012], [-.020, -.092, s * .027, .006]], [.50, .37, .26], 7); tube([[-.020, -.086, s * .027, .0052], [-.018, -.142, s * .027, .0046]], [.62, .42, .05], 2);
    for (const [a, l] of [[-24, .036], [2, .042], [28, .036], [180, .026]]) { const b = n, dx = Math.cos(a * D), dz = Math.sin(a * D) * s; for (const [t, y, q] of [[0, -.142, .0050], [.55, -.139, .0046], [.86, -.146, .0036], [1.06, -.156, .0006]]) for (let j = 0; j < 6; j++) { const w = j / 6 * 6.2832; vert([-.018 + dx * l * t - dz * Math.cos(w) * q, y + Math.sin(w) * q, s * .027 + dz * l * t + dx * Math.cos(w) * q], [-dz * Math.cos(w), Math.sin(w), dx * Math.cos(w)], t > .8 ? [.03, .03, .032, 1] : [.62, .42, .05, 1], 2, [4, s, 0, 0], [0, 0, 0]); } for (let i = 0; i < 3; i++) for (let j = 0; j < 6; j++) { const o = b + i * 6, q = (j + 1) % 6; I.push(o + j, o + 6 + j, o + q, o + q, o + 6 + j, o + 6 + q); } } }
  const g = new THREE.BufferGeometry(), f = (k, a, m) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a.filter(x => x !== undefined)), m)); f('position', P, 3); f('normal', N, 3); f('aC', C, 4); f('aK', K, 1); f('aB', B, 4); f('aU', U, 3); g.setIndex(I);
  const uWg = { value: new THREE.Vector4(.1, -.05, 0, .1) }, uTl = { value: new THREE.Vector4(.2, 0, 0, 0) }, uHd = { value: new THREE.Vector4(0, 0, 0, 0) }, root = figure(g, VERT, { uWg, uTl, uHd }); root.visible = false; root.scale.setScalar(1.22); let ph = 0, amp = 0, fold = 0, spread = .2, brake = 0, burst = 0, rest = 2, roll = 0, sweep = .1;
  return { root, r: 1.1, get phase() { return ph; }, get amp() { return amp; },
    // want: how hard the wings should beat (0 gliding .. 1), slow: braking, perched, bank and climb (rad), speed
    update(dt, o) {
      const k = (q) => 1 - Math.exp(-dt * q); if (o.beat < .3 && !o.perched) { rest -= dt; if (rest < 0) { burst = 1.5; rest = 4 + Math.random() * 4; } } burst = Math.max(0, burst - dt); const want = o.perched ? 0 : Math.max(o.beat, burst > 0 && !o.dive ? .62 : 0); amp += (want - amp) * k(want > amp ? 6 : 3); ph += dt * 6.2832 * lerp(2.5, 3.7, clamp(o.beat)) * (amp > .03 ? 1 : 0); fold += ((o.perched ? 1 : 0) - fold) * k(o.perched ? 7 : 10); roll += (o.bank - roll) * k(5); brake += ((o.slow ? 1 : 0) - brake) * k(4); spread += (clamp(.17 + Math.abs(o.bank) * .30 + (o.slow ? .62 : 0) + (o.perched ? -.12 : 0), .06, .9) - spread) * k(4); sweep += ((o.dive ? .85 : o.slow ? -.10 : .08 + clamp((o.speed - 12) / 14) * .34) - sweep) * k(3.4);
      const s = Math.sin(ph), c = Math.cos(ph); uWg.value.set(.13 + amp * (.10 + .74 * s) + (o.dive ? -.05 : 0), -.10 * (1 - amp) + amp * (-.16 + .52 * Math.sin(ph - 1.05)), amp * .30 * c + (o.slow ? .22 : 0), sweep + amp * .42 * Math.max(c, 0)); uTl.value.set(spread, brake * .42 + amp * .05 * s - clamp(o.climb, -.5, .5) * .25, -roll * .45, fold); uHd.value.set(clamp(o.head || 0, -1.1, 1.1), o.perched ? -.72 : -o.climb * .6, o.slow || o.perched ? 1 : 0, o.perched ? -.85 : o.slow ? .15 : -1.35); return -.055 * amp * Math.sin(ph - .35);
    } };
}
