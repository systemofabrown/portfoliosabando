// The walker: one dressed figure with 22 bones. gait.js says where hips, knees, feet, trunk and arms are; here they become bones.
import * as THREE from 'three';
import { figure } from './actors.js';
import { Mover } from './gait.js';
import { fetchModel } from './town.js';
import { clamp, sstep } from './sky.js';

const D = Math.PI / 180, V = (x, y, z) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), N = 22;
const [PE, S1, S2, S3, NE, HD, CL, UL, FL, HL, CR, UR, FR, HR, TL, KL, AL, BL, TR, KR, AR, BR] = [...Array(N).keys()];
const DROP = 9;                                               // degrees: shoulders that hang instead of being held up
const VERT = `attribute vec4 aC; attribute float aK; attribute vec4 aJ, aW; uniform mat4 uB[${N}]; varying vec3 vW, vN, vR; varying vec4 vC; varying vec3 vU; flat varying float vK;
void main(){ vC = vec4(pow(aC.rgb, vec3(2.2)), aC.a); vK = aK; vR = position * 2.; vU = vec3(0.); mat4 m = uB[int(aJ.x + .5)] * aW.x + uB[int(aJ.y + .5)] * aW.y + uB[int(aJ.z + .5)] * aW.z + uB[int(aJ.w + .5)] * aW.w; vec4 w = modelMatrix * (m * vec4(position * 2., 1.)); vW = w.xyz; vN = mat3(modelMatrix) * (mat3(m) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;

export async function loadPerson(onBytes) {
  const [J, buf] = await Promise.all([fetch('data/person.json').then(r => r.json()), fetchModel('data/person-3d.json', onBytes)]), n = J.nv, B = new Uint8Array(buf), c = (i) => B.subarray(i * n, (i + 1) * n), g = new THREE.BufferGeometry(), pos = new Int16Array(n * 3), b8 = new Uint8Array(pos.buffer), nor = new Int8Array(n * 4), col = new Uint8Array(n * 4), kd = new Float32Array(n), jo = new Uint8Array(n * 4), we = new Uint8Array(n * 4), C = [...Array(24).keys()].map(c);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 6; k++) b8[i * 6 + k] = C[k][i]; for (let k = 0; k < 3; k++) nor[i * 4 + k] = C[8 + k][i]; kd[i] = C[11][i]; for (let k = 0; k < 4; k++) { col[i * 4 + k] = C[12 + k][i]; jo[i * 4 + k] = C[16 + k][i]; we[i * 4 + k] = C[20 + k][i]; } }
  const o = n * 24, m = J.ni, I = new Uint32Array(m); let a = 0; for (let i = 0; i < m; i++) { a += B[o + i] | B[o + m + i] << 8 | B[o + 2 * m + i] << 16 | B[o + 3 * m + i] << 24; I[i] = a; }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3, true)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('aC', new THREE.BufferAttribute(col, 4, true)); g.setAttribute('aK', new THREE.BufferAttribute(kd, 1)); g.setAttribute('aJ', new THREE.BufferAttribute(jo, 4, false)); g.setAttribute('aW', new THREE.BufferAttribute(we, 4, true)); g.setIndex(new THREE.BufferAttribute(I, 1)); return new Person(g, J);
}

export class Person {
  constructor(geo, J) {
    this.geo = geo; this.ranges = J.ranges; this.H = J.head.map(p => V(...p)); this.E = J.tail.map(p => V(...p)); this.par = J.par; this.B = Array.from({ length: N }, () => new THREE.Matrix4()); this.root = figure(geo, VERT, { uB: { value: this.B } }); this.R = Array.from({ length: N }, Q); this.P = Array.from({ length: N }, () => V(0, 0, 0)); this.r = 1.35; this.up = .92;
    const dir = (a, b) => this.H[b].clone().sub(this.H[a]).normalize(); this.d = { [UL]: dir(UL, FL), [FL]: dir(FL, HL), [UR]: dir(UR, FR), [FR]: dir(FR, HR), [TL]: dir(TL, KL), [KL]: dir(KL, AL), [TR]: dir(TR, KR), [KR]: dir(KR, AR) }; this.L1 = this.H[TR].distanceTo(this.H[KR]); this.L2 = this.H[KR].distanceTo(this.H[AR]);
    this.t = Math.random() * 9; this.look = [0, 0]; this.g = [0, 0]; this.go = new Mover();
    // how each limb lies in the model: along it, and which way knee or elbow points, so that a bent limb turns with its joint
    this.frame = (o, u, p) => { const w = (this._w3 ||= V()).crossVectors(u, p).normalize(), q = (this._p3 ||= V()).crossVectors(w, u); return o.setFromRotationMatrix((this._m3 ||= new THREE.Matrix4()).makeBasis(u, q, w)); }; this.bind = {}; const set = (i, u, p) => { this.d[i] = u; this.bind[i] = this.frame(Q(), u, p).invert(); };
    for (const [T, K, U, F, W] of [[TL, KL, UL, FL, HL], [TR, KR, UR, FR, HR]]) { set(T, this.d[T], X); set(K, this.d[K], X); const a = dir(U, F), b = dir(F, W); set(U, a, b); set(F, b, V().copy(a).negate()); }
    this.stand();
  }
  // both feet on the floor, at rest, wherever he is next
  stand() { this.go.ready = false; }
  // seated on something 45 cm high, elbows on the thighs, looking out
  seated() {
    const t = this.t, br = Math.sin(t * 1.5), n = Math.sin(t * .21), k = Math.sin(t * .13 + 1); return { sit: true, leg: [{ hip: 83, knee: 88, foot: 0, abd: 9, yaw: 12 }, { hip: 84, knee: 74, foot: 0, abd: 7, yaw: 6 }], arm: [{ sh: 27 + br * .4, ab: 10, el: 60, inr: 17 }, { sh: 31 + br * .4, ab: 9, el: 54, inr: 14 }], pYaw: 0, pLean: -7, pRoll: 0, sYaw: n * 2.4, sLean: 13 + br * .8, sRoll: k * .8, sway: 0, x: 0, hop: 0, hYaw: n * 15 + k * 7, hPitch: -3 + k * 4 };
  }
  // from angles to bones
  pose(p) {
    const { H, R, P, d } = this, q = this._q ||= Q(), a = this._a ||= V(), b = this._b ||= V(), e = (o, yaw, lean, roll) => o.setFromAxisAngle(Y, yaw * D).multiply(q.setFromAxisAngle(Z, -lean * D)).multiply(q.setFromAxisAngle(X, roll * D)), put = (i) => P[i].copy(H[i]).sub(H[this.par[i]]).applyQuaternion(R[this.par[i]]).add(P[this.par[i]]);
    e(R[PE], p.pYaw, p.pLean, p.pRoll); e(R[S3], p.sYaw, p.sLean, p.sRoll); R[S1].slerpQuaternions(R[PE], R[S3], .34); R[S2].slerpQuaternions(R[PE], R[S3], .68); e(R[HD], p.sYaw * .3 + p.hYaw, -p.hPitch, p.sRoll * .3); R[NE].slerpQuaternions(R[S3], R[HD], .5); P[PE].copy(H[PE]).add(a.set(p.x, 0, p.sway)); if (p.sit) P[PE].y = .45 + .105;
    // where the feet would be on a flat floor, and so how high the hips are
    const leg = (s, base) => { const L = p.leg[s], T = s ? TR : TL, K = s ? KR : KL, F = s ? AR : AL, st = s ? 1 : -1, dir = (o, ang) => o.set(0, -1, 0).applyAxisAngle(X, -st * L.abd * D).applyAxisAngle(Z, ang * D); put(T); const k = (this._k ||= [V(), V()])[s].copy(P[T]).addScaledVector(dir(a, L.hip), this.L1), n = (this._n ||= [V(), V()])[s].copy(k).addScaledVector(dir(a, L.hip - L.knee), this.L2); e(R[F], -st * L.yaw, -L.foot, 0); return n; };
    const sole = (s) => { const F = s ? AR : AL, h = H[F]; let y = 1e9; for (const x of [-.072, .150]) y = Math.min(y, a.set(x - h.x, -h.y, 0).applyQuaternion(R[F]).y); return this._n[s].y + y; }; leg(0); leg(1); let drop = p.sit ? 0 : -Math.min(sole(0), sole(1)) + p.hop, G = this.g; if (!p.sit) { drop += Math.min(G[0], G[1]); P[PE].y += drop; leg(0); leg(1); }
    for (const s of [0, 1]) {
      const T = s ? TR : TL, K = s ? KR : KL, F = s ? AR : AL, BA = s ? BR : BL, L = p.leg[s], n = this._n[s], k = this._k[s]; if (p.sit) n.y -= sole(s); else { const lift = sstep(.02, .10, sole(s) - Math.min(G[0], G[1]) - p.hop); n.y += (G[s] - Math.min(G[0], G[1])) * (1 - lift * .15) - p.hop * 0; }
      // two-bone reach from the hip to where the ankle has to be, knee to the front
      const hip = P[T], v = a.copy(n).sub(hip); let l = v.length(); const max = this.L1 + this.L2 - .003; if (l > max) { n.copy(hip).addScaledVector(v, max / l); l = max; } v.normalize(); const pole = b.copy(k).sub(hip); if (L.knee < 9) pole.addScaledVector(X, .2); pole.addScaledVector(v, -pole.dot(v)).normalize(); const ca = clamp((this.L1 ** 2 + l * l - this.L2 ** 2) / (2 * this.L1 * l), -1, 1), sa = Math.sqrt(1 - ca * ca); k.copy(hip).addScaledVector(v, this.L1 * ca).addScaledVector(pole, this.L1 * sa);
      R[T].setFromUnitVectors(d[T], a.copy(k).sub(hip).normalize()); P[K].copy(k); R[K].setFromUnitVectors(d[K], a.copy(n).sub(k).normalize()); P[F].copy(n); put(BA); R[BA].copy(R[F]).slerp(e(this._w ||= Q(), -(s ? 1 : -1) * L.yaw, 0, 0), L.foot < 0 ? .82 : 0);
    }
    for (const i of [S1, S2, S3, NE, HD]) put(i);
    for (const s of [0, 1]) {
      const C = s ? CR : CL, U = s ? UR : UL, F = s ? FR : FL, W = s ? HR : HL, st = s ? 1 : -1, r = p.arm[s]; R[C].copy(R[S3]).multiply(q.setFromAxisAngle(X, st * clamp((r.sh - 60) * .15, 0, 12) * -D)); put(C); put(U); a.set(0, -1, 0).applyAxisAngle(X, -st * r.ab * D).applyAxisAngle(Z, r.sh * D).applyQuaternion(R[S3]); R[U].setFromUnitVectors(d[U], a); put(F);
      a.set(0, -1, 0).applyAxisAngle(X, -st * (r.ab * .5 - r.inr) * D).applyAxisAngle(Z, (r.sh + r.el) * D).applyQuaternion(R[S3]); R[F].setFromUnitVectors(d[F], a); put(W); R[W].copy(R[F]);
    }
    this._bones();
  }
  // R: where he stands and faces, v: speed over the ground, up: standing on something, turn: how fast he turns (rad/s), floor(x, z, y): height of the floor there
  update(dt, R, v, up, turn = 0, floor = null) { const g = this.go; g.look[0] = this.look[0]; g.look[1] = this.look[1]; g.update(dt, R, v, up, turn, floor); this.stepped = g.stepped; this.apply(g); }
  apply(g) {
    const { H, R, P } = this, q = this._q ||= Q(), a = this._a ||= V(), b = this._b ||= V(), c = this._c ||= V(), e = (o, yaw, lean, roll) => o.setFromAxisAngle(Y, yaw * D).multiply(q.setFromAxisAngle(Z, -lean * D)).multiply(q.setFromAxisAngle(X, roll * D)), put = (i) => P[i].copy(H[i]).sub(H[this.par[i]]).applyQuaternion(R[this.par[i]]).add(P[this.par[i]]), lay = (i, u, p) => this.frame(R[i], u, p).multiply(this.bind[i]);
    const p = g.pel, t = g.chest, h = g.head; e(R[PE], p.yaw, p.lean, p.roll); e(R[S3], t.yaw, t.lean, t.roll); R[S1].slerpQuaternions(R[PE], R[S3], .34); R[S2].slerpQuaternions(R[PE], R[S3], .68); e(R[HD], h.yaw, -h.pitch, h.roll); R[NE].slerpQuaternions(R[S3], R[HD], .5); P[PE].set(p.x, p.y, p.z);
    for (const f of g.f) { const s = f.s, T = s ? TR : TL, K = s ? KR : KL, F = s ? AR : AL, BA = s ? BR : BL, L = a.set(...f.pole); P[T].set(f.H.x, f.H.y, f.H.z); P[K].set(f.K.x, f.K.y, f.K.z); P[F].set(f.A.x, f.A.y, f.A.z); lay(T, b.subVectors(P[K], P[T]).normalize(), L); lay(K, b.subVectors(P[F], P[K]).normalize(), L); const w = f.tl || 0; e(R[F], f.yw, -(f.th + w), 0); put(BA); e(R[BA], f.yw, -(f.th + w + f.to), 0); }
    for (const i of [S1, S2, S3, NE, HD]) put(i);
    for (const s of [0, 1]) {
      const C = s ? CR : CL, U = s ? UR : UL, F = s ? FR : FL, W = s ? HR : HL, st = s ? 1 : -1, r = g.arm[s]; R[C].copy(R[S3]).multiply(q.setFromAxisAngle(Y, st * r.cl * D)).multiply(q.setFromAxisAngle(X, st * DROP * D)); put(C); put(U); a.set(0, -1, 0).applyAxisAngle(X, -st * r.ab * D).applyAxisAngle(Z, r.sh * D).applyQuaternion(R[S3]);
      b.set(0, -1, 0).applyAxisAngle(X, -st * (r.ab * .5 - r.inr) * D).applyAxisAngle(Z, (r.sh + r.el) * D).applyQuaternion(R[S3]); lay(U, a, b); put(F); lay(F, b, c.copy(a).negate()); R[F].premultiply(q.setFromAxisAngle(b, st * r.tw * .4 * D)); put(W); R[W].copy(R[F]).premultiply(q.setFromAxisAngle(b, st * r.tw * .6 * D)).premultiply(q.setFromAxisAngle(c.crossVectors(a, b).normalize(), -r.wr * D));
    }
    this._bones();
  }
  _bones() { const { H, R, P } = this; for (let i = 0; i < N; i++) this.B[i].compose(P[i], R[i], this._o ||= V(1, 1, 1)).multiply((this._m ||= new THREE.Matrix4()).makeTranslation(-H[i].x, -H[i].y, -H[i].z)); }
  sit(dt) { this.t += dt; this.g[0] = this.g[1] = 0; this.pose(this.seated()); }
  foot(s, out) { return out.copy(this.P[s ? AR : AL]).add(V(.04, 0, 0)); }
}
