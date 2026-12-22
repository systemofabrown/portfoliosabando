// How he walks and runs. The leg joints follow angles measured on healthy adults at different walking speeds (key points and their timing by speed:
// Moissenet, Leboeuf and Armand, Scientific Reports 2019); running follows typical published curves. From those angles and the lengths of his own legs come
// the length of his stride, the height of his hips and the moment his heel lifts, so that a foot on the floor stays exactly where it was put.
const D = Math.PI / 180, TAU = Math.PI * 2, { sin, cos, sqrt, abs, min, max } = Math;
export const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, fr = (x) => x - Math.floor(x);

// a smooth closed curve through [part of the stride, value] points
export function ring(K) {
  const n = K.length, h = K.map((k, i) => i < n - 1 ? K[i + 1][0] - k[0] : 1 + K[0][0] - k[0]), A = K.map(() => new Float64Array(n + 1));
  for (let i = 0; i < n; i++) { const a = (i + n - 1) % n, b = (i + 1) % n; A[i][a] += h[a]; A[i][i] += 2 * (h[a] + h[i]); A[i][b] += h[i]; A[i][n] = 6 * ((K[b][1] - K[i][1]) / h[i] - (K[i][1] - K[a][1]) / h[a]); }
  for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (abs(A[r][i]) > abs(A[p][i])) p = r; [A[i], A[p]] = [A[p], A[i]]; for (let r = 0; r < n; r++) if (r !== i) { const f = A[r][i] / A[i][i]; if (f) for (let c = i; c <= n; c++) A[r][c] -= f * A[i][c]; } }
  const M = A.map((r, i) => r[n] / r[i]);
  return (p) => { p = fr(p - K[0][0]) + K[0][0]; let i = n - 1; while (i && K[i][0] > p) i--; const j = (i + 1) % n, H = h[i], u = p - K[i][0], w = H - u; return M[i] * w * w * w / (6 * H) + M[j] * u * u * u / (6 * H) + (K[i][1] / H - M[i] * H / 6) * w + (K[j][1] / H - M[j] * H / 6) * u; };
}

// his body: thigh, shin, hip joints from the pelvis (forward, up, out), ankle over the sole, heel, ball and tip of the shoe (metres, x from the foot's mark)
export const BODY = { L1: .4482, L2: .4556, hip: [-.0109, -.0056, .1116], pel: 1.0036, ank: [.0137, .1006], heel: -.072, ball: .1447, tip: .232 };

// the ankle over a foot that stands on its heel (toes up, th > 0) or rolls over ball and toes (th < 0); gives back x, height and how far the toes bend up against the foot
export function roll(th, o = [0, 0, 0], B = BODY) {
  const c = cos(th * D), s = sin(th * D); if (th >= 0) { const x = B.ank[0] - B.heel, y = B.ank[1]; o[0] = B.heel + x * c - y * s; o[1] = x * s + y * c; o[2] = 0; return o; }
  const a = -th, t = a < 34 ? 0 : (a - 34) * (a - 34) / (a - 34 + 14) * .92, l = B.tip - B.ball, x = B.ank[0] - B.ball, y = B.ank[1]; o[0] = B.tip - l * cos(t * D) + x * c - y * s; o[1] = l * sin(t * D) + x * s + y * c; o[2] = a - t; return o;
}

// joint angles through one stride of a leg, from heel strike to heel strike
function walkAngles(v) {
  const F = cl(v / 3.004, .12, .70), t = (a, b) => (a + b * F) / 100, h1 = 14.31 + 20.45 * F, h3 = -9.30 - 17.10 * F, off = t(73.08, -21.82), sh = (k) => h3 + k * (h1 - h3), k0 = 5.6, k1 = k0 - 4.21 + 1.41 * F;
  return { off, thigh: ring([[0, h1], [.10, sh(.885)], [.20, sh(.655)], [t(36.81, -10.92), -4.29 + 7.02 * F], [t(61.13, -14.78), h3], [off, 3.92 - 29.62 * F], [t(91.13, -3.17), 17.15 + 13.84 * F]]),
    knee: ring([[0, k1], [t(11.43, 6.61), k0 - 2.80 + 31.36 * F], [t(37.28, 4.54), k0 + .48 - 2.59 * F], [t(55.68, -16.35), k0 + 5.28 - 5.49 * F], [off, k0 + 38.47 - 12.28 * F], [t(76.53, -7.49), k0 + 43.77 + 21.66 * F], [t(94.20, -5.55), k0 - .39 + 16.91 * F], [.98, k1 - .4]]),
    ankle: ring([[0, -.2], [.072, -6.09 + 4.02 * F], [t(36.81, -10.92), 8.62 + 1.05 * F], [t(53.47, -14.37), 15.60 - 2.40 * F], [t(72.42, -15.66), -7.88 - 15.56 * F], [.848, 6.51 - 2.86 * F]]) };
}
export { walkAngles };
function runAngles(v) {
  const k = cl((v - 2.2) / 3.4), off = mix(.425, .285, k ** .8), P = (a, b) => mix(a, b, k);                        // 2.2 m/s: a jog, 5.6 m/s: a fast run
  return { off, thigh: ring([[0, P(24, 32)], [.08, P(18, 24)], [.18, P(6, 7)], [off - .02, P(-16, -23)], [off + .05, P(-15.5, -24)], [.60, P(8, 8)], [.72, P(27, 36)], [.84, P(34, 50)], [.94, P(29, 41)]]),
    knee: ring([[0, P(14, 19)], [.07, P(29, 36)], [.15, P(38, 44)], [.26, P(30, 32)], [off, P(20, 19)], [.50, P(52, 66)], [.62, P(78, 104)], [.72, P(74, 104)], [.84, P(42, 62)], [.94, P(14, 21)]]),
    ankle: ring([[0, P(3, 5)], [.05, P(1, 4)], [.18, P(20, 22)], [.27, P(12, 8)], [off, P(-16, -22)], [off + .07, P(-17, -21)], [.62, P(-4, -6)], [.80, P(4, 5)], [.93, P(5, 6)]]) };
}
export { runAngles };
// three turns: to the left (about up), forward (lean), to the right side (roll), in that order, on a point
export function turn3(yaw, lean, rl, x, y, z, o = [0, 0, 0]) { let c = cos(rl * D), s = sin(rl * D), a = y * c - z * s, b = y * s + z * c; y = a; z = b; c = cos(-lean * D); s = sin(-lean * D); a = x * c - y * s; b = x * s + y * c; x = a; y = b; c = cos(yaw * D); s = sin(yaw * D); o[0] = x * c + z * s; o[1] = y; o[2] = -x * s + z * c; return o; }

export const N = 96, CH = ['mx', 'my', 'pitch', 'toe', 'py', 'px', 'pz', 'yaw', 'lean', 'roll'], C = Object.fromEntries(CH.map((k, i) => [k, i]));
const wrapS = (a, s) => { const n = a.length, o = new Float64Array(n), r = Math.ceil(s * 3), w = []; let t = 0; for (let k = -r; k <= r; k++) { const g = Math.exp(-k * k / (2 * s * s)); w.push(g); t += g; } for (let i = 0; i < n; i++) { let q = 0; for (let k = -r; k <= r; k++) q += w[k + r] * a[((i + k) % n + n) % n]; o[i] = q / t; } return o; };

// one speed: the whole stride as a table. m*: the foot's mark on the floor and how the foot stands over it (by its own leg's part of the stride);
// p*: the pelvis (by the right leg's)
export function stride(v, run = false, B = BODY) {
  const A = run ? runAngles(v) : walkAngles(v), off = A.off, L = (k) => sqrt(B.L1 * B.L1 + B.L2 * B.L2 + 2 * B.L1 * B.L2 * cos(k * D)), q = [0, 0, 0], rr = [0, 0, 0], a = run ? cl((v - 1.6) / 3) : cl(v / 1.4, .3, 1.45), W = run ? mix(.050, .030, cl((v - 2.2) / 3)) : .058;
  const out0 = {}; // the pelvis turns with the leading leg, drops on the side of the swinging leg, and moves over the standing one
  const yaw = run ? (p) => mix(3.5, 6.5, a) * cos(TAU * (p - .06)) : (p) => 4.9 * a * cos(TAU * (p - .015)), rl = run ? (p) => -mix(3, 5, a) * cos(TAU * (p - .16)) : (p) => -(3.9 * a * cos(TAU * (p - .135)) + .5 * a * cos(3 * TAU * (p - .06))), lean0 = run ? mix(7, 11, a) : 4.5, lean = (p) => lean0 + (run ? 1.6 : 1.1) * a * cos(2 * TAU * (p - .06));
  const px = (p) => (run ? .006 : .0075 * a) * sin(2 * TAU * (p - .03)), pz = (p) => (run ? .010 : mix(.030, .019, cl(v / 1.5))) * sin(TAU * (p - .045)), hip = (p) => { turn3(yaw(p), lean(p), rl(p), ...B.hip, q); q[0] += px(p); q[2] += pz(p); return q; };
  const fk = (p) => { const t = A.thigh(p), k = A.knee(p); return [B.L1 * sin(t * D) + B.L2 * sin((t - k) * D), -(B.L1 * cos(t * D) + B.L2 * cos((t - k) * D))]; }, pitch = (p) => A.thigh(p) - A.knee(p) + A.ankle(p), p0 = run ? max(pitch(0), 2) : pitch(0), p1 = pitch(off);
  const O0 = hip(0)[0] + fk(0)[0] - roll(p0, rr, B)[0], O1 = hip(off)[0] + fk(off)[0] - roll(p1, rr, B)[0], S = (O0 - O1) / off, T = S / v, flat = run ? .05 : .105, early = (p) => p < flat ? p0 * .5 * (1 + cos(Math.PI * p / flat)) : 0;
  // how high the hips are: in the first part of standing the measured bend of the knee says so, at push-off the stretched leg does, between them they glide (or fly)
  const K = [], need = (p, th) => { const m = roll(th, rr, B), h = hip(p), dx = h[0] - (O0 - S * p) - m[0], dz = h[2] - W; return m[1] + sqrt(max(L(A.knee(p)) ** 2 - dx * dx - dz * dz, .1)) - h[1]; };
  if (run) { for (const p of [0, .04, .08, .12, .16, .20]) K.push([p * 2, need(p, early(p))]); const h1 = roll(p1, rr, B)[1] - fk(off)[1] - hip(off)[1], h0 = K[0][1], t = (.5 - off) * T, v0 = (h0 - h1) / t + 4.905 * t; for (const u of [0, .5]) K.push([(off + (.5 - off) * u) * 2, h1 + v0 * t * u - 4.905 * (t * u) ** 2]); }
  else {                                                      // walking: up and down twice a stride, as evenly as a pendulum, as close to those heights as that allows
    const P = [0, .035, .07, .105, .14, .18, .22, .26, .30, .34, .38, .41], f = (p) => [1, cos(2 * TAU * p), sin(2 * TAU * p), .6 * cos(4 * TAU * p), .6 * sin(4 * TAU * p)], M = Array.from({ length: 5 }, () => new Float64Array(6)); for (const p of P) { const b = f(p), y = need(p, early(p)), w = p < .02 ? .5 : 1; for (let i = 0; i < 5; i++) { for (let j = 0; j < 5; j++) M[i][j] += w * b[i] * b[j]; M[i][5] += w * b[i] * y; } }
    for (let i = 3; i < 5; i++) M[i][i] += 2.5; for (let i = 0; i < 5; i++) for (let r = 0; r < 5; r++) if (r !== i) { const g = M[r][i] / M[i][i]; for (let c = i; c < 6; c++) M[r][c] -= g * M[i][c]; } const w = M.map((r, i) => r[5] / r[i]); for (let i = 0; i < N; i++) K.push([i / N, f(i / N * .5).reduce((a, b, j) => a + b * w[j], 0)]);
  }
  const H = run ? ring(K) : (p) => { p *= N; const i = p | 0, u = p - i; return K[i % N][1] * (1 - u) + K[(i + 1) % N][1] * u; }; let py = new Float64Array(N); for (let i = 0; i < N; i++) py[i] = H(fr(i / N * 2)); if (run) py = wrapS(py, N * .010);
  // never so high that a standing leg would have to be straighter than a leg gets
  { let m = 0; const l = L(run ? 9 : 3.6); for (let i = 0; i < N * .30; i++) { const p = i / N; if (p > (run ? .08 : off)) break; const t = roll(early(p), rr, B), h = hip(p), dx = h[0] - (O0 - S * p) - t[0], dz = h[2] - W; m = max(m, (h[1] + py[i] - t[1] - sqrt(max(l * l - dx * dx - dz * dz, 0))) / (.5 + .5 * cos(2 * TAU * p) + .02)); if (!run && p > .13) break; } if (m > 0) for (let i = 0; i < N; i++) py[i] -= m * (.5 + .5 * cos(2 * TAU * i / N)); out0.low = m; }
  const at = (t, p) => { p = fr(p) * N; const i = p | 0, f = p - i; return t[i] * (1 - f) + t[(i + 1) % N] * f; };
  // the heel comes up as soon as the leg, bent as measured, no longer reaches the floor flat
  const late_ = (p) => { const h = hip(p), y = h[1] + at(py, p), l = L(A.knee(p)), dz = h[2] - W, d = (th) => { const m = roll(th, rr, B); return Math.hypot(h[0] - (O0 - S * p) - m[0], y - m[1], dz); }; if (d(0) <= l) return 0; let lo = -88, hi = 0; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (d(m) > l) hi = m; else lo = m; } return (lo + hi) / 2; };
  // near the end the foot tips over as far as measured, and the knee gives what is left
  const late = (p) => { const a = late_(p), b = min(pitch(p), 0), k = ss(.38, .53, p) * .66; return min(mix(a, b, k), 0); };
  const out = { v, run, off, S, T, W, low: out0.low, t: CH.map(() => new Float64Array(N)) }, [mx, my, th, to] = out.t, l1 = late(off), m1 = roll(l1, rr, B).slice(), a0 = roll(p0, [0, 0, 0], B);
  const h1 = hip(off), e0 = [O0 - S * off + m1[0] - h1[0] - fk(off)[0], m1[1] - h1[1] - at(py, off) - fk(off)[1]], hz = hip(1), e1 = [O0 + a0[0] - hz[0] - fk(1)[0], a0[1] - hz[1] - at(py, 1) - fk(1)[1]];
  for (let i = 0; i < N; i++) {
    const p = i / N; out.t[4][i] = py[i]; out.t[5][i] = px(p); out.t[6][i] = pz(p); out.t[7][i] = yaw(p); out.t[8][i] = lean(p); out.t[9][i] = rl(p);
    if (p <= off) { mx[i] = O0 - S * p; my[i] = 0; th[i] = p < (run ? .10 : .24) ? early(p) : late(p); to[i] = roll(th[i], rr, B)[2]; continue; }
    const u = (p - off) / (1 - off), w0 = 1 - ss(0, .75, u), w1 = ss(.25, 1, u), h = hip(p), f = fk(p); th[i] = pitch(p) + (l1 - p1) * w0 + (p0 - pitch(1)) * w1; const m = roll(th[i], rr, B); mx[i] = h[0] + f[0] + e0[0] * w0 + e1[0] * w1 - m[0]; my[i] = h[1] + py[i] + f[1] + e0[1] * w0 + e1[1] * w1 - m[1]; to[i] = m1[2] * (1 - ss(0, .42, u)) + 7 * ss(.1, .5, u) * (1 - ss(.9, 1, u) * .4);
  }
  { const least = run ? .016 : .014, low = (i, x) => { const m = roll(th[i], rr, B), c = cos(th[i] * D), s = sin(th[i] * D); return my[i] + m[1] + (x - B.ank[0]) * s - B.ank[1] * c; }; out.lift = 0;
    for (let n = 0; n < 6; n++) { let k = 0, at = 0; for (let i = 0; i < N; i++) { const u = (i / N - off) / (1 - off); if (u < .10 || u > .93) continue; const g = least * ss(.06, .22, u) * (1 - ss(.62, .92, u)) - min(low(i, B.heel), low(i, B.ball + .03)); if (g > k) { k = g; at = u; } } if (k < .0008) break; out.lift = max(out.lift, k); out.where = at; for (let i = 0; i < N; i++) { const u = (i / N - off) / (1 - off); if (u > 0) my[i] += k * Math.exp(-(((u - at) / .17) ** 2)) * ss(0, .10, u) * (1 - ss(.86, 1, u)); } } }
  for (const t of [my, th, to]) { const q = wrapS(t, N * .007); for (let i = 0; i < N; i++) if (i / N > off + .01 && i / N < .985) t[i] = q[i]; }
  out.err = [l1 - p1, ...e0, ...e1]; out.A = A; out.pitch = pitch; return out;
}

// ---------------------------------------------------------------- the strides for every speed, and what lies between them
const WS = [.7, 1, 1.3, 1.6, 1.9], RS = [2.3, 3.1, 3.9, 4.7, 5.6]; let SETS = null;
const lerpT = (t, p) => { p = fr(p) * N; const i = p | 0, f = p - i; return t[i] * (1 - f) + t[(i + 1) % N] * f; };
export function strides() { return SETS ||= { w: WS.map(v => stride(v)), r: RS.map(v => stride(v, true)) }; }
class Mix {                                                    // the stride at one speed: two walks, two runs, or some of each
  constructor() { this.o = new Float64Array(CH.length); this.set(1.4); }
  set(v) {
    const Z = strides(), r = this.r = ss(1.95, 2.55, v), pick = (V, A, x) => { x = cl(x, V[0], V[V.length - 1]); let i = 0; while (i < V.length - 2 && V[i + 1] < x) i++; return [A[i], A[i + 1], (x - V[i]) / (V[i + 1] - V[i])]; };
    const w = pick(WS, Z.w, v), q = pick(RS, Z.r, v), l = this.l = []; if (r < 1) l.push([w[0], (1 - r) * (1 - w[2])], [w[1], (1 - r) * w[2]]); if (r > 0) l.push([q[0], r * (1 - q[2])], [q[1], r * q[2]]); this.off = 0; this.S = 0; this.W = 0; for (const [c, k] of l) { this.off += c.off * k; this.S += c.S * k; this.W += c.W * k; } if (v < WS[0]) this.S *= mix(.62, 1, v / WS[0]);
  }
  leg(p) { const o = this.o, f = this.off; p = fr(p); o[0] = o[1] = o[2] = o[3] = 0; for (const [c, k] of this.l) { const q = p < f ? p / f * c.off : c.off + (p - f) / (1 - f) * (1 - c.off); for (let i = 0; i < 4; i++) o[i] += lerpT(c.t[i], q) * k; } return o; }
  hips(p) { const o = this.o; for (let i = 4; i < 10; i++) o[i] = 0; for (const [c, k] of this.l) for (let i = 4; i < 10; i++) o[i] += lerpT(c.t[i], p) * k; return o; }
}

// ---------------------------------------------------------------- the walker's body from moment to moment
const wd = (a) => ((a + 180) % 360 + 360) % 360 - 180, V = (x = 0, y = 0, z = 0) => ({ x, y, z });
export class Mover {
  constructor(B = BODY) {
    this.B = B; this.mix = new Mix(); this.ph = .2; this.v = 0; this.m = 0; this.t = 0; this.air = 0; this.aw = 0; this.dip = 0; this.dv = 0; this.turn = 0; this.look = [0, 0]; this.w = .8; this.wt = .8; this.wn = 5; this.hy = 0; this.hyt = 0; this.hn = 4; this.stepped = 0; this.going = false; this.sp = {};
    this.f = [0, 1].map(s => ({ s, st: s ? 1 : -1, on: false, x: 0, y: 0, z: 0, yaw: 0, tilt: 0, d: { x: 0, y: 0, z: 0, yaw: 0, th: 0, to: 0, tilt: 0 }, u: 1, step: null, land: 0, far: 0, M: V(), th: 0, to: 0, yw: 0, A: V(), K: V(), H: V(), grip: 1 }));
    this.pel = { x: 0, y: B.pel, z: 0, yaw: 0, lean: 3, roll: 0 }; this.chest = { yaw: 0, lean: 3, roll: 0 }; this.head = { yaw: 0, pitch: 0, roll: 0 }; this.arm = [0, 1].map(() => ({ sh: -2, ab: 10, el: 17, inr: 4, cl: 0, wr: 0, tw: 38 })); this.R = null; this.last = -9;
  }
  // a spring that follows a value and swings a little past it
  _sp(k, to, dt, w = 13, z = .75) { const s = this.sp[k] ||= [to, 0]; const n = Math.max(1, Math.ceil(dt / .012)), h = dt / n; for (let i = 0; i < n; i++) { s[1] += (w * w * (to - s[0]) - 2 * z * w * s[1]) * h; s[0] += s[1] * h; } return s[0]; }
  // where each foot stands when he only stands: a little apart, the right one half a shoe behind, toes out
  _rest(s, o = V()) { o.x = s ? -.055 : .035; o.z = (s ? 1 : -1) * .098; o.yaw = (s ? 1 : -1) * (s ? -13 : -7); return o; }
  local(f, o = V()) { const R = this.R, c = cos(R.a), s = sin(R.a), x = f.x - R.x, z = f.z - R.z; o.x = x * c + z * s; o.z = -x * s + z * c; o.y = f.y - R.y; return o; }
  place(f, x, z, yaw) { const R = this.R, c = cos(R.a), s = sin(R.a); f.x = R.x + x * c - z * s; f.z = R.z + x * s + z * c; f.yaw = wd(yaw - R.face); f.y = this.floor(f.x, f.z, R.y); f.tilt = this._tilt(f); }
  _tilt(f) { const a = (this.R.face - 0) * D, c = cos(a), s = sin(a), h = this.floor(f.x - c * .07, f.z - s * .07, f.y), b = this.floor(f.x + c * .145, f.z + s * .145, f.y), d = b - h; return abs(d) < .11 ? cl(Math.atan2(d, .215) / D, -24, 24) : 0; }
  // set down somewhere new: both feet on the floor under him
  reset(R, floor) { this.R = { ...R, a: R.face * D }; this.floor = floor || ((x, z, y) => y); this.v = 0; this.m = 0; this.going = false; this.air = 0; this.aw = 0; for (const f of this.f) { const q = this._rest(f.s); this.place(f, q.x, q.z, q.yaw); f.on = true; f.step = null; f.u = 1; for (const k in f.d) f.d[k] = 0; } this.ready = true; }

  // R: where he is { x, y, z, face (degrees) }, v: his speed over the ground, up: standing on something, turn: turning, radians a second
  update(dt, R, v, up, turn, floor) {
    if (!this.ready || !this.R || Math.hypot(R.x - this.R.x, R.z - this.R.z) > 1.6 || abs(R.y - this.R.y) > 2.5) this.reset(R, floor); this.R = { ...R, a: R.face * D }; this.floor = floor || this.floor; this.t += dt; const k = (r) => 1 - Math.exp(-dt * r), B = this.B, X = this.mix, t = this.t; this.stepped = 0;
    this.v += (v - this.v) * k(16); this.turn += (turn - this.turn) * k(7); const vv = this.v, go = up && (this.going ? v > .16 || vv > .3 : v > .24);
    // in the air
    if (up) { if (this.air > .16) { this.dv -= min(this.air * 2.6, 2.1); this.stepped = 2; for (const f of this.f) { f.on = false; f.step = null; } } this.air = 0; } else { this.air += dt; if (this.air > .07) for (const f of this.f) { f.on = false; f.step = null; } } this.aw += ((this.air > .07 ? 1 : 0) - this.aw) * k(this.air > .07 ? 9 : 22); { const n = max(1, Math.ceil(dt / .01)), h = dt / n; for (let i = 0; i < n; i++) { this.dv += (-190 * this.dip - 17 * this.dv) * h; this.dip += this.dv * h; } this.dip = cl(this.dip, -.30, .05); }
    X.set(max(vv, .35)); const off = X.off;
    if (go && !this.going) { const a = this.local(this.f[0]), b = this.local(this.f[1]), s = a.x < b.x ? 0 : 1, p = off + .06; if (this.m < .3) this.ph = s ? p : fr(p + .5); this.going = true; }           // the foot that is further back goes first
    else if (!go && this.going) { this.going = false; for (const f of this.f) if (!f.on) f.step = { u: cl(f.u * .8, 0, .72), T: .34, x: f.M.x, y: f.M.y, z: f.M.z, yaw: f.yw, th: f.th, to: f.to }; }
    this.m += ((go ? ss(.1, .75, vv) : 0) - this.m) * k(go ? 9 : 7.5); const m = this.m; if (go) { const q = dt * max(vv / X.S, .55); let late = 0; this.ph += q; for (const f of this.f) { const p = fr(this.ph + (f.s ? 0 : .5)); if (f.on && p < off && p > off * .3) late = max(late, X.leg(p)[0] * max(this.m, .55) - this.local(f).x - .06, (f.over || 0) * 2.2); } this.ph = fr(this.ph + q * 1.5 * cl(late / .22)); } const ph = this.ph, run = X.r;
    // ---- feet
    let busy = this.f.some(f => f.step);
    for (const f of this.f) {
      const s = f.s, p = fr(ph + (s ? 0 : .5)), q = this._rest(s), M = f.M;
      if (this.aw > .02 && !up) { f.sw = false; continue; }
      if (go) {
        const o = X.leg(p), g = max(m, .55), cx = mix(q.x, o[0], g), cz = f.st * mix(.098, X.W, g), cy = -f.st * 6.5, ct = o[2] * mix(.75, 1, m), st = p < off; f.step = null;
        if (st) {
          if (!f.on) { f.on = true; this.place(f, cx, cz, cy); f.dn = 0; this.stepped = max(this.stepped, run > .5 ? 2 : vv > .4 ? 1 : 0); }
          const l = this.local(f); M.x = l.x; M.y = l.y; M.z = l.z; f.th = ct; f.to = o[3]; f.tl = f.tilt; f.yw = wd(f.yaw + R.face); f.u = 0; f.sw = false;
          const tw = f.yw - cy; if (abs(tw) > 34) { f.yaw = wd(f.yaw - (tw - Math.sign(tw) * 34)); f.yw = wd(f.yaw + R.face); }        // turning on the spot he pivots on the ball of the foot
          const lx = cx + (p > off * .55 ? .10 : .22), nx = cx - .24; if (l.x > lx || l.x < nx || abs(l.z - cz) > .22) { const r = k(10), gx = l.x + (cl(l.x, nx, lx) - l.x) * r, gz = l.z + (cz + cl(l.z - cz, -.22, .22) - l.z) * r, a = R.face * D; f.x = R.x + gx * cos(a) - gz * sin(a); f.z = R.z + gx * sin(a) + gz * cos(a); M.x = gx; M.z = gz; }
        } else {
          const u = (p - off) / (1 - off), d = f.d; if (!f.sw) { f.sw = true; f.hn = undefined; d.x = M.x - cx; d.z = M.z - cz; d.yaw = f.yw - cy; d.th = f.th - ct; d.to = f.to - o[3]; d.h0 = M.y + R.y; d.tilt = f.tl || 0; f.on = false; f.u0 = u; f.over = 0; }
          f.u = max(u, .001); const e = cl((u - f.u0) / max(.98 - f.u0, .05)), w = 1 - ss(0, .92, e), w2 = 1 - ss(0, .62, e); M.x = cx + d.x * w; M.z = cz + d.z * w; f.yw = cy + d.yaw * w; f.th = ct + d.th * w2; f.to = o[3] + d.to * w2; f.tl = d.tilt * w2; const o1 = o[1];
          // what he is about to step on
          const T = (1 - p) * X.S / max(vv, .5), a = R.face * D, lx = X.leg(0)[0] * g + q.x * (1 - g), px = R.x + (lx + vv * T) * cos(a) - cz * sin(a), pz = R.z + (lx + vv * T) * sin(a) + cz * cos(a); if (f.hn === undefined || e < .02 || (t - (f.ht || 0) > .05 && e < .86)) { f.ht = t; const h = this.floor(px, pz, R.y); f.hn = e < .02 || f.hn === undefined ? h : f.hn + (h - f.hn) * .7; } const h0 = d.h0 - R.y, h1 = f.hn - R.y, dh = h1 - h0; f.e = e; f.dn = min(h1, 0) * ss(.25, 1, e); M.y = o1 * (1 - .62 * cl(dh / .30) * (1 - ss(.7, 1, e))) + mix(h0, h1, dh > 0 ? ss(0, .52, e) : ss(.25, .95, e)) + min(abs(dh) * .35, .07) * sin(Math.PI * e) * (abs(dh) > .03 ? 1 : 0) + .012 * sin(Math.PI * e);
        }
      } else if (f.step) {                                      // standing: one step to where the foot belongs
        const e = f.step; e.u = min(1, e.u + dt / e.T); const u = e.u, w = ss(0, .94, u), y1 = this.floor(...this._w(q.x, q.z), R.y) - R.y; M.x = mix(e.x, q.x, w); M.z = mix(e.z, q.z, w); M.y = mix(e.y, y1, ss(0, .8, u)) + (e.big || .035) * sin(Math.PI * cl(u)) * (1 - u * .35); f.yw = mix(e.yaw, q.yaw, w); f.th = mix(e.th, 0, ss(0, .7, u)) - 24 * (e.big ? 1 : .3) * sin(Math.PI * cl(u / .62)) * (1 - ss(.45, .75, u)) + 5 * ss(.5, .8, u) * (1 - ss(.86, 1, u)); f.to = mix(e.to, 0, ss(0, .5, u)); f.tl = (f.tl || 0) * (1 - k(9)); if (u >= 1) { f.step = null; f.on = true; this.place(f, q.x, q.z, q.yaw); this.last = t; f.th = 0; f.to = 0; this.stepped = max(this.stepped, vv > .1 ? 1 : 0); }
      } else {
        if (!f.on) { f.on = true; this.place(f, M.x, M.z, f.yw); } const l = this.local(f); M.x = l.x; M.y = l.y; M.z = l.z; f.yw = wd(f.yaw + R.face); f.th -= f.th * k(12); f.to -= f.to * k(12); f.tl = (f.tl || 0) + (f.tilt - (f.tl || 0)) * k(12); f.u = 0; f.sw = false;
        const e = Math.hypot(l.x - q.x, l.z - q.z), a = abs(wd(f.yw - q.yaw)); f.err = e + a / 260;
      }
    }
    if (!go && up && !busy && t - this.last > .06 && vv < .35) { const a = this.f[0], b = this.f[1], f = (a.err || 0) > (b.err || 0) ? a : b; if (f.on && f.err > .115) { f.on = false; f.step = { u: 0, T: mix(.38, .52, cl(f.err / .7)), big: mix(.045, .075, cl(f.err / .6)), x: f.M.x, y: f.M.y, z: f.M.z, yaw: f.yw, th: f.th, to: f.to }; } }
    // ---- hips and trunk
    const h = X.hips(ph), P = this.pel, G = this.chest, am = this.m, a = cl(vv / 1.4, .3, 1.5), still = 1 - am, br = sin(t * 1.55), sway = sin(t * .47) * .5 + sin(t * .83 + 1) * .3;
    if (!go) { this.wn -= dt; if (this.wn < 0) { this.wn = 5 + Math.random() * 6; this.wt = -Math.sign(this.wt) * (.55 + Math.random() * .45); } } this.w += (this.wt - this.w) * k(1.7); const w = this.w;
    const A = this.f[0].M, C0 = this.f[1].M, midx = (A.x + C0.x) / 2 + .01, midz = (A.z + C0.z) / 2; P.x = h[5] * am + (cl(midx, -.16, .16) * .9 + .004 * sway) * still; P.z = h[6] * am + (cl(midz, -.1, .1) + w * .036 + .003 * sway) * still; const tn = cl(this.turn, -3.2, 3.2);
    P.yaw = h[7] * am + (w * -3 + (this.f[0].yw + this.f[1].yw) * .18) * still; P.lean = h[8] * am + 2.4 * still; P.roll = h[9] * am - w * 3.4 * still + tn * mix(1.1, 2.6, run) * am;
    // ---- how high: from the stride when he walks, from the leg he rests on when he stands, never higher than a standing leg can reach
    const reach = (f, bend) => { const q = turn3(P.yaw, P.lean, P.roll, B.hip[0], B.hip[1], f.st * B.hip[2], this._q ||= [0, 0, 0]), n = this._ankle(f), l = sqrt(B.L1 ** 2 + B.L2 ** 2 + 2 * B.L1 * B.L2 * cos(bend * D)), dx = P.x + q[0] - n.x, dz = P.z + q[2] - n.z; return n.y + sqrt(max(l * l - dx * dx - dz * dz, .2)) - q[1]; };
    let ys = 0; { const a = reach(this.f[0], 4), b = reach(this.f[1], 4), d = a - b; ys = (a + b - sqrt(d * d + .0004)) / 2; } let y = mix(ys, h[4], am); if (up) { for (const f of this.f) if (f.on) { const l = reach(f, 2.6); if (l < y) y = mix(y, l, go ? ss(-.24, .02, f.M.x) : 1); } if (go) y += min(this.f[0].on ? 0 : this.f[0].dn || 0, this.f[1].on ? 0 : this.f[1].dn || 0); const g = this.f[0], b = this.f[1], gr = abs(g.M.x - b.M.x) > .2 ? cl((g.M.y - b.M.y) / (g.M.x - b.M.x), -.6, .6) : this.gr || 0; if (g.on && b.on) this.gr = (this.gr || 0) + (gr - (this.gr || 0)) * k(6); y -= .045 * ss(.08, .42, this.gr || 0) * am; this.hold = y; } else y = this.hold ?? y; P.y = mix(y, .985, this.aw) + this.dip * (1 - this.aw * .7); P.y += this._ease(dt, P.y + R.y) * (1 - this.aw);
    // ---- trunk, head and arms
    const c1 = cos(TAU * (ph - .03)), c2 = cos(2 * TAU * (ph - .07)); G.yaw = this._sp('cy', -mix(5.2 * a, 11, run) * c1 * am + (w * 2.2) * still - tn * 2.2 * am, dt, 17, .8); G.lean = this._sp('cl', mix(5.2 + 1.2 * a, 13 + vv * .4, run) * am + 1.3 * c2 * am + 11 * cl(this.gr || 0, -.25, .5) * am + (2.4 + br * .45) * still - this.dip * 70 + 4 * this.aw, dt, 15, .8); G.roll = this._sp('cr', (1.9 * a * cos(TAU * (ph - .17)) + tn * mix(1.6, 4.6, run)) * am + (w * 1.9 + sway * .4) * still, dt, 15, .8);
    this.hn -= dt; if (this.hn < 0) { const on = this.hyt === 0 && am < .2; this.hyt = on ? (Math.random() * 2 - 1) * 30 : 0; this.hn = on ? 1.4 + Math.random() * 2 : 5 + Math.random() * 8; } if (am > .3) this.hyt = 0; this.hy += (this.hyt - this.hy) * k(3); const H = this.head; H.yaw = this.look[0] + this.hy - tn * 4 * am; H.pitch = this.look[1] - .9 * am * a * cos(2 * TAU * (ph - .29)) * (1 - run); H.roll = G.roll * .25;
    for (const s of [0, 1]) {
      const p = fr(ph + (s ? 0 : .5)), r = this.arm[s], C = (o) => cos(TAU * (p - o)), n = 's' + s, wa = 17.5 * a, tg = {
        sh: mix(-2.5 - wa * C(.02) - 1.5 * cos(2 * TAU * (p - .1)), -22 - 33 * C(.05), run), el: mix(24 + 3 * a - 11 * a * C(.11) + 2.5 * cos(2 * TAU * (p - .06)), 91 - 9 * C(.20) + 6 * cos(2 * TAU * p), run), ab: mix(10.5 + 1.2 * C(.02), 15 + 3 * C(.05), run), inr: mix(2.5 - 2.6 * a * C(.05), 16 - 9 * C(.05), run), cl: mix(-3.6 * a * C(.03), -7 * C(.05), run), wr: mix(-5 * a * C(.22), 0, run) };
      const id = s ? { sh: -3 + br * .4, el: 14, ab: 10, inr: 3 } : { sh: 0 + br * .4, el: 20, ab: 10.5, inr: 4 }, air = s ? { sh: 8, el: 58, ab: 30, inr: 4 } : { sh: -20, el: 46, ab: 33, inr: 2 };
      for (const q of ['sh', 'el', 'ab', 'inr']) { let x = mix(id[q], tg[q], am); x = mix(x, air[q], this.aw * ss(.12, .4, this.air + (up ? 1 : 0))); if (q === 'sh') x -= this.dip * 60; if (q === 'el') x -= this.dip * 90; r[q] = this._sp(q + n, x, dt, q === 'el' ? 15 : 17, .82); } r.el = max(r.el, 7); r.cl = tg.cl * am; r.wr = tg.wr * am; r.tw = 38 + 30 * run * am;
    }
    // ---- legs in the air: one knee up, the other trailing
    if (this.aw > .01) for (const f of this.f) { const q = turn3(P.yaw, P.lean, P.roll, B.hip[0], B.hip[1], f.st * B.hip[2]), [th, kn, pt] = f.s ? [34, 66, -18] : [-4, 46, -38], w = this.aw, x = P.x + q[0] + B.L1 * sin(th * D) + B.L2 * sin((th - kn) * D), y = P.y + q[1] - B.L1 * cos(th * D) - B.L2 * cos((th - kn) * D), o = roll(pt); f.M.x = mix(f.M.x, x - o[0], w); f.M.y = mix(f.M.y, y - o[1], w); f.M.z = mix(f.M.z, f.st * .10, w); f.th = mix(f.th, pt, w); f.to = mix(f.to, 6, w); f.tl = (f.tl || 0) * (1 - w); }
    // ---- and where that leaves hips, knees and ankles
    for (const f of this.f) this._leg(f, go);
  }
  _w(x, z) { const R = this.R, c = cos(R.a), s = sin(R.a); return [R.x + x * c - z * s, R.z + x * s + z * c]; }
  // hips glide over stairs and kerbs instead of jumping with them
  _ease(dt, y) { if (this.yw === undefined || abs(y - this.yw) > .6 || this.air > 0) { this.yw = y; this.ye = 0; return 0; } const j = y - this.yw, big = abs(j) > .022 ? j - Math.sign(j) * .022 : 0; this.ye = (this.ye || 0) - big; this.ye *= Math.exp(-dt * 11); this.yw = y; return this.ye; }
  _ankle(f, th = f.th) { const o = roll(th, this._r ||= [0, 0, 0], this.B), a = -f.yw * D, t = (f.tl || 0) * D, c = cos(t), s = sin(t), x = o[0] * c - o[1] * s, n = this._n ||= V(); n.x = f.M.x + x * cos(a); n.z = f.M.z + x * sin(a); n.y = f.M.y + o[0] * s + o[1] * c; return n; }
  _leg(f, go) {
    const B = this.B, P = this.pel, q = turn3(P.yaw, P.lean, P.roll, B.hip[0], B.hip[1], f.st * B.hip[2]), H = f.H; H.x = P.x + q[0]; H.y = P.y + q[1]; H.z = P.z + q[2]; const L = sqrt(B.L1 ** 2 + B.L2 ** 2 + 2 * B.L1 * B.L2 * cos(2.2 * D)), dist = (th) => { const n = this._ankle(f, th); return Math.hypot(n.x - H.x, n.y - H.y, n.z - H.z); };
    if (dist(f.th) > L && f.M.x < H.x + .05 && this.aw < .5) { let lo = -84, hi = f.th; if (dist(lo) < L) { for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (dist(m) > L) hi = m; else lo = m; } f.th = (lo + hi) / 2; f.to = max(f.to, roll(f.th, [0, 0, 0], B)[2]); } }      // too far behind: up on the ball of the foot
    const n = this._ankle(f), A = f.A; A.x = n.x; A.y = n.y; A.z = n.z; let dx = A.x - H.x, dy = A.y - H.y, dz = A.z - H.z, l = Math.hypot(dx, dy, dz); f.over = f.on ? max(0, l - L) : 0; if (l > L) { const k = L / l; A.x = H.x + dx * k; A.y = H.y + dy * k; A.z = H.z + dz * k; dx *= k; dy *= k; dz *= k; l = L; } dx /= l; dy /= l; dz /= l;
    const y = -(P.yaw * .5 + f.yw * .5) * D; let px = cos(y), py = 0, pz = sin(y) + f.st * .05; const d = px * dx + py * dy + pz * dz; px -= dx * d; py -= dy * d; pz -= dz * d; const e = Math.hypot(px, py, pz) || 1; px /= e; py /= e; pz /= e; const ca = cl((B.L1 ** 2 + l * l - B.L2 ** 2) / (2 * B.L1 * l), -1, 1), sa = sqrt(1 - ca * ca), K = f.K; K.x = H.x + dx * B.L1 * ca + px * B.L1 * sa; K.y = H.y + dy * B.L1 * ca + py * B.L1 * sa; K.z = H.z + dz * B.L1 * ca + pz * B.L1 * sa; f.pole = [px, py, pz];
  }
}
