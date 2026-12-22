// The gondolas: two public lines that circle the town by themselves, and the one you board.
import * as THREE from 'three';
import { DOCKS, U, RAD } from './config.js';
import { clamp, lerp, sstep } from './sky.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), out2 = (yaw) => V(Math.cos(yaw * RAD), 0, Math.sin(yaw * RAD)), side2 = (yaw) => V(-Math.sin(yaw * RAD), 0, Math.cos(yaw * RAD));
export const DOCK = DOCKS.map(d => ({ ...d, pos: V(...U(...d.p)), out: out2(d.yaw), side: side2(d.yaw) }));
const SUMMIT = V(...U(312000, -180000, 38000));

// a smooth line through points, sampled every few metres and kept clear of the ground
function track(pts, land, clear, step = 6) {
  const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), n = Math.max(24, Math.ceil(c.getLength() / step)), P = c.getSpacedPoints(n), L = c.getLength(), keep = 90;
  let up = P.map((p, i) => { const s = i / n * L, k = clamp(Math.min(s, L - s) / keep); let g = 0; for (const [a, b] of [[0, 0], [9, 0], [-9, 0], [0, 9], [0, -9]]) g = Math.max(g, land.height(p.x + a, p.z + b)); return Math.max(0, g + clear * k * k - p.y); });
  for (let r = 0; r < 26; r++) up = up.map((u, i) => Math.max(u, i && i < n ? (up[i - 1] + up[i + 1]) / 2 * .998 : u)); up.forEach((u, i) => P[i].y += u * clamp(Math.min(i, n - i) / 4));
  const d = [0]; for (let i = 1; i <= n; i++) d.push(d[i - 1] + P[i].distanceTo(P[i - 1])); return { P, d, len: d[n] };
}
function at(t, s, p, dir) { s = clamp(s, 0, t.len); let a = 0, b = t.d.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (t.d[m] <= s) a = m; else b = m; } const k = (s - t.d[a]) / Math.max(t.d[b] - t.d[a], 1e-6); p.lerpVectors(t.P[a], t.P[b], k); if (dir) { const i = Math.max(0, a - 1), j = Math.min(t.P.length - 1, b + 1); dir.subVectors(t.P[j], t.P[i]).normalize(); } return p; }
// time to distance with even speeding up and slowing down
function profile(len, v, a) { const ta = v / a, da = v * v / a; if (da > len) { const vm = Math.sqrt(len * a), t1 = vm / a; return { T: 2 * t1, s: (t) => t < t1 ? .5 * a * t * t : len - .5 * a * (2 * t1 - t) ** 2, v: (t) => t < t1 ? a * t : a * (2 * t1 - t) }; } const tc = (len - da) / v, T = 2 * ta + tc; return { T, s: (t) => t < ta ? .5 * a * t * t : t < ta + tc ? .5 * v * ta + v * (t - ta) : len - .5 * a * Math.max(0, T - t) ** 2, v: (t) => t < ta ? a * t : t < ta + tc ? v : a * Math.max(0, T - t) }; }

export class Gondolas {
  constructor(town, land) { this.town = town; this.land = land; this.list = []; this.spin = 0; this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(0, 0, 0, 'YZX'); this.own = null; }
  async init() {
    await Promise.all([this.town.load('gondola'), this.town.load('gondolaFar')]); this.near = this.town.fleet('gondola', 8); this.far = this.town.fleet('gondolaFar', 16);
    const by = (id) => DOCK.find(d => d.id === id), mid = V(80, 0, 80);
    const line = (ids, rev, aside, up, count, v) => {
      let S = ids.map(by); S.sort((a, b) => Math.atan2(a.pos.z - mid.z, a.pos.x - mid.x) - Math.atan2(b.pos.z - mid.z, b.pos.x - mid.x)); if (rev) S.reverse();
      const stop = S.map(d => d.pos.clone().addScaledVector(d.out, 42).addScaledVector(d.side, aside).add(V(0, 20 + up, 0))), legs = [];
      for (let i = 0; i < S.length; i++) { const a = stop[i], b = stop[(i + 1) % S.length], ab = b.clone().sub(a).setY(0), L = ab.length(), n = Math.max(1, Math.round(L / 170)), pts = [a.clone(), a.clone().addScaledVector(ab, Math.min(.2, 60 / L)).add(V(0, 26, 0))]; for (let k = 1; k <= n; k++) { const t = k / (n + 1), q = a.clone().lerp(b, t); const away = q.clone().sub(SUMMIT).setY(0).normalize(); q.addScaledVector(away, Math.sin(Math.PI * t) * L * .16); q.y = this.land.height(q.x, q.z) + 55 + up; pts.push(q); } pts.push(b.clone().addScaledVector(ab, -Math.min(.2, 60 / L)).add(V(0, 26, 0)), b.clone()); const t = track(pts, this.land, 42 + up); legs.push({ t, pf: profile(t.len, v, 2.4) }); }
      const T = legs.reduce((s, l) => s + l.pf.T + 10, 0); for (let g = 0; g < count; g++) this.list.push({ legs, T, t: T * g / count, yaw: 0, pos: V(), bank: 0, pitch: 0, seed: this.list.length * 1.7, first: true });
    };
    line(['lower', 'hall', 'l4', 'czr', '828', 'div'], false, 28, 0, 3, 32); line(['lower', 'hall', 'l2', 'czr', '828', 'div'], true, -28, 25, 2, 32);
  }
  _pose(g, dt, time) {
    let t = g.t % g.T, l = 0; while (t > g.legs[l].pf.T + 10 && l < g.legs.length - 1) { t -= g.legs[l].pf.T + 10; l++; } const L = g.legs[l], nx = g.legs[(l + 1) % g.legs.length], dir = this._d || (this._d = V()), stop = t > L.pf.T; at(L.t, stop ? L.t.len : L.pf.s(t), g.pos, dir); let yaw = Math.atan2(dir.z, dir.x), v = stop ? 0 : L.pf.v(t);
    if (stop) { const a = nx.t.P[0], b = nx.t.P[3], y2 = Math.atan2(b.z - a.z, b.x - a.x), k = sstep(2.5, 8.5, t - L.pf.T); let d = y2 - yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); yaw += d * k; }
    let d = yaw - g.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); const step = g.first ? d : d * Math.min(1, dt * 2.2); g.yaw += step; const rate = dt > 0 ? step / dt : 0; g.bank += (clamp(rate * v * .035, -.24, .24) - g.bank) * Math.min(1, dt * 2); const acc = stop ? 0 : t < 14 ? 1 : L.pf.T - t < 14 ? -1 : 0; g.pitch += (acc * -.09 - g.pitch) * Math.min(1, dt * 1.5); g.first = false; g.pos.y += Math.sin(time * 1.6 + g.seed) * .22;
  }
  // the public gondolas climb away from the station you are coming in to, and stay away while you are docked there
  _giveWay(g, dt) {
    const r = this.own, d = r && (r.state === 'flying' ? r.left < 50 ? r.to : null : r.state === 'docked' ? r.dock : null), q = d ? g.pos.distanceTo(d.pos) : 1e9; if (q < 170) g.way = d; g.w = (g.w || 0) + ((q < 170 ? 1 : 0) - (g.w || 0)) * Math.min(1, dt * .45); if (g.w < .002 || !g.way) return;
    const a = this._a || (this._a = V()); a.subVectors(g.pos, g.way.pos).setY(0); if (a.lengthSq() < 1) a.copy(g.way.out); g.pos.addScaledVector(a.normalize(), 85 * g.w).y += 45 * g.w;
  }
  matrix(pos, yaw, pitch, bank, m = this._m) { this._e.set(bank, -yaw, pitch); this._q.setFromEuler(this._e); return m.compose(pos, this._q, this._1 || (this._1 = V(1, 1, 1))); }
  update(dt, time, cam) {
    if (!this.near) return; this.spin += dt * 9.4; let n = 0, f = 0; const put = (pos, yaw, pitch, bank, close) => { const m = this.matrix(pos, yaw, pitch, bank); if (close && n < 8) this.near.set(n++, m, this.spin); else if (f < 16) this.far.set(f++, m, this.spin); };
    const k = cam.fov / 50, NR = this.town.R.T.phone ? 75 : 170; for (const g of this.list) { g.t += dt; this._pose(g, dt, time); this._giveWay(g, dt); put(g.pos, g.yaw, g.pitch, g.bank, g.pos.distanceTo(cam.position) * k < NR); }
    for (const p of this.parked || []) put(p.pos, p.yaw, 0, 0, p.pos.distanceTo(cam.position) * k < NR);
    const r = this.own; if (r) { r.update(dt, time); put(r.pos, r.yaw, r.pitch, r.bank, true); }
    this.near.count(n); this.far.count(f);
  }
  nearestDock(p, max = 1e9) { let b = null, m = max; for (const d of DOCK) { const q = d.pos.distanceTo(p); if (q < m) { m = q; b = d; } } return b; }
}

// The gondola you are in: docked, on a scenic flight to a dock, or flown by hand
export class Ride {
  constructor(gondolas, dock) { this.g = gondolas; this.land = gondolas.land; this.dock = dock; this.pos = dock.pos.clone(); this.yaw = dock.yaw * RAD; this.pitch = this.bank = 0; this.state = 'docked'; this.vel = V(); this.t = 0; this.k = 0; this.speed = 0; }
  go(to, done) {                                           // out along the slot, up, round the cone, down and back into the slot
    const a = this.state === 'docked' ? this.dock : null, start = this.pos.clone(), P = []; this.to = to; this.done = done; const lineUp = to.pos.clone().addScaledVector(to.out, 34).add(V(0, 8.5, 0)), mouth = to.pos.clone().addScaledVector(to.out, 11).add(V(0, .9, 0));
    P.push(start); if (a) P.push(start.clone().addScaledVector(a.out, 6).add(V(0, .25, 0)), start.clone().addScaledVector(a.out, 14).add(V(0, 1.6, 0)), start.clone().addScaledVector(a.out, 46).add(V(0, 16, 0)));
    const A = P[P.length - 1], ab = lineUp.clone().sub(A).setY(0), L = ab.length(), n = Math.max(1, Math.round(L / 190)); for (let k = 1; k <= n; k++) { const t = k / (n + 1), q = A.clone().lerp(lineUp, t), w = SUMMIT.clone().sub(q).setY(0), D = w.length(), e = Math.sin(Math.PI * t) * L * .18; if (D > 620) q.addScaledVector(w.normalize(), Math.min(e, D - 560)); else q.addScaledVector(w.normalize(), -(620 - D) * Math.sin(Math.PI * t) * .8); q.y = this.land.height(q.x, q.z) + 52; P.push(q); }
    P.push(to.pos.clone().addScaledVector(to.out, 70).add(V(0, 17, 0)), lineUp); this.fly = track(P, this.land, 40, 4); this.pf = profile(this.fly.len, clamp(L / 26, 14, 38), 3.2); this.dockT = track([lineUp, lineUp.clone().lerp(mouth, .5).add(V(0, -.6, 0)), mouth, to.pos.clone()], { height: () => -1e4 }, 0, 1); this.dp = profile(this.dockT.len, 4.2, 1.1); this.t = 0; this.state = 'flying'; this.y0 = this.yaw; this.T = this.pf.T + 1.5 + this.dp.T; }
  skip() { if (this.state === 'flying') this.t = Math.max(this.t, this.pf.T - 4); }
  hand() { this.state = 'hand'; this.vel.set(0, 0, 0); this.hy = this.yaw; }
  get left() { return this.state === 'flying' ? Math.max(0, this.T - this.t) : 0; }
  update(dt, time) {
    const dir = this._d || (this._d = V()), old = this._o || (this._o = V()), turn = (to, k) => { let d = to - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); const s = d * Math.min(1, dt * k); this.yaw += s; return dt > 0 ? s / dt : 0; }; old.copy(this.pos);
    if (this.state === 'flying') { this.t += dt; const back = this.to.yaw * RAD;
      if (this.t < this.pf.T) { const s = this.pf.s(this.t); at(this.fly, s, this.pos, dir); const v = this.pf.v(this.t), left = this.fly.len - s; let y = Math.atan2(dir.z, dir.x); if (s < 24) y = this.y0; if (left < 34) y = back; const r = turn(y, left < 34 ? 1.6 : 1.5); this.bank += (clamp(r * v * .03, -.22, .22) - this.bank) * Math.min(1, dt * 2); this.pitch += ((this.t < 9 ? -.08 : left < 200 ? .07 : -.03) - this.pitch) * Math.min(1, dt * 1.4); this.pos.y += Math.sin(time * 1.6) * .2 * clamp(s / 60) * clamp(left / 60); }
      else { const q = this.t - this.pf.T; turn(back, 2.4); this.bank *= 1 - Math.min(1, dt * 3); this.pitch *= 1 - Math.min(1, dt * 3); at(this.dockT, q < 1.5 ? 0 : this.dp.s(q - 1.5), this.pos); if (q > 1.5 + this.dp.T) { this.pos.copy(this.to.pos); this.yaw = back; this.pitch = this.bank = 0; this.dock = this.to; this.state = 'docked'; if (this.done) this.done(this.to); } } }
    else if (this.state === 'hand') { const c = this.ctl || {}, f = V(Math.cos(this.hy), 0, Math.sin(this.hy)), s = V(-Math.sin(this.hy), 0, Math.cos(this.hy)), sp = c.fast ? 46 : 24, w = V().addScaledVector(f, (c.f || 0) * sp).addScaledVector(s, (c.s || 0) * sp * .7); w.y = (c.u || 0) * 12; this.hy += (c.yaw || 0) * dt * .9; this.vel.lerp(w, 1 - Math.exp(-dt * .9)); this.pos.addScaledVector(this.vel, dt); const g = this.land.height(this.pos.x, this.pos.z) + 3.2; if (this.pos.y < g) { this.pos.y = g; this.vel.y = Math.max(0, this.vel.y); } this.pos.y = Math.min(this.pos.y, 1100); const r = turn(this.hy, 1.6), a = this.vel.clone(); this.bank += (clamp(r * .32 + a.dot(s) * -.006 * -1, -.3, .3) - this.bank) * Math.min(1, dt * 2); this.pitch += (clamp(-a.dot(f) * .0042, -.2, .2) - this.pitch) * Math.min(1, dt * 1.6); this.pos.y += Math.sin(time * 1.6) * .006; }
    this.speed = dt > 0 ? old.distanceTo(this.pos) / dt : 0;
  }
}
