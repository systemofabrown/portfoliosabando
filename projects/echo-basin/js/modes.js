// The four ways through the walkthrough: first person, third person, a small drone, and a hawk. They share one place and one
// direction of view, so switching keeps you where you are.
import * as THREE from 'three';
import { BUILDINGS, RAD } from './config.js';
import { dirOf } from './rig.js';
import { clamp, lerp, sstep } from './sky.js';
import { makeDrone } from './actors.js';
import { makeBird } from './bird.js';

export const WAYS = [['first', 'First person', '1st'], ['third', 'Third person', '3rd'], ['drone', 'Drone', 'Drone'], ['bird', 'Bird', 'Bird']];
const V3 = () => new THREE.Vector3(), wrap = (a) => ((a + 180) % 360 + 360) % 360 - 180, DOWN = new THREE.Vector3(0, -1, 0), EYE = 1.66, MID = [60, 60];

export class Ways {
  constructor(world) {
    this.w = world; this.way = 'third'; this.zoom = { third: 3.3, drone: 1.6, bird: 2.5 }; this.cur = 3; this.d = V3(); this.f = V3(); this.r = V3(); this.o = V3(); this.q = V3(); this.T = V3(); this.back = V3(); this.p = V3(); this.v = V3(); this.face = 0; this.t = 0; this.hint = 0; this.near = 0; this.alt = 0; this.airT = 0;
    this.acc = [0, 0]; this.yawB = 0; this.turn = 0; this.climb = 0; this.speed = 0; this.perched = false; this.boost = 0; this.power = .5; this.blend = null; this.g = [0, 0]; this.idle = 0; this.side = 1; this.base = null;
  }
  get foot() { return this.way === 'first' || this.way === 'third'; }
  get name() { return WAYS.find(w => w[0] === this.way)[1]; }
  _drone() { if (!this.drone) { this.drone = makeDrone(); this.w.R.scene.add(this.drone.root); this.drone.up = 0; this.drone.root.rotation.order = 'YZX'; } return this.drone; }
  _bird() { if (!this.bird) { this.bird = makeBird(); this.w.R.scene.add(this.bird.root); this.bird.up = 0; this.bird.root.rotation.order = 'YZX'; } return this.bird; }
  // built, and their shaders ready, before anyone asks for them
  async warm() { const R = this.w.R; for (const f of [() => this._drone(), () => this._bird(), () => this.w.person]) { const a = f(); if (a && R.r.compileAsync) await R.r.compileAsync(a.root, R.camera, R.scene).catch(() => { }); await new Promise(r => setTimeout(r, 60)); } }

  // ---------------------------------------------------------------- switching
  begin(way = this.way) { this.way = way === 'third' && !this.w.person ? 'first' : way; this.blend = null; this._arrive(true); }
  set(way) {
    const w = this.w; if (way === this.way) return; if (way === 'third' && !w.person) { w.loadPerson().then(p => { if (p && w.S.mode === 'walk') this.set('third'); }); return; }
    const was = this.foot, W = w.walker, c = w.R.camera, go = (smooth) => { this.blend = smooth ? { p: c.position.clone(), q: c.quaternion.clone(), f: c.fov, t: 0 } : null; this.way = way; this._arrive(false); };
    if (was && !this.foot_(way)) {                          // up into the air, a little ahead of where he stands
      dirOf(W.yaw, 0, this.f); const up = way === 'bird' ? 2.3 : 1.75; this.q.set(W.p.x, W.p.y + 1.5, W.p.z); const ah = clamp(w.solid.ray(this.q, this.f, 1.7) - .5, 0, 1.1), hi = clamp(w.solid.ray(this.q, this.o.set(0, 1, 0), 2) - .5, .1, up - 1.5 + .2); this.p.set(W.p.x + this.f.x * ah, W.p.y + 1.5 + hi, W.p.z + this.f.z * ah); this.v.set(0, 0, 0); this.perched = false; this.speed = 6; this.climb = 16; this.boost = 1.3; go(true); return;
    }
    if (!was && this.foot_(way)) { if (this.way === 'bird' && this.perched && this.base) this.p.set(this.base[0], this.base[1] + .1, this.base[2]); const y = this._floor(this.p), far = this.p.y - y > 5, land = () => { W.put(this.p.x, y + .03, this.p.z, W.yaw, clamp(W.pitch, -40, 30)); go(!far); }; if (far) { this._mark(way); w.through(land); } else land(); return; }
    if (!was) { if (way === 'bird') { this.speed = Math.max(6, this.v.length()); this.climb = 6; this.perched = false; this.boost = 1; } else this.v.set(0, 0, 0); }
    go(true);
  }
  foot_(w) { return w === 'first' || w === 'third'; }
  _mark(way) { this.w.hud.way(way); }
  // what lies under a point: floors and roofs first, then the ground
  _floor(p) { const g = this.w.land.height(p.x, p.z), h = this.w.solid.ray(this.q.copy(p), DOWN, 400); return Math.max(g, h < 400 ? p.y - h : -1e9); }
  _arrive(first) {
    const w = this.w, W = w.walker, way = this.way; this.hint = first ? 12 : 10; this._mark(way); W.sp = way === 'third' ? [1.65, 4.6] : [3.3, 7.5]; W.ak = way === 'third' ? 6 : 10; W.k = 1; W.eyes = way === 'first'; this.yawB = this.face = W.yaw; this.turn = 0; this.acc = [0, 0]; this.idle = 0; this.cur = way === 'third' ? .6 : way === 'first' ? 0 : .5; $h(w, way);
    if (this.foot) { this.p.copy(W.p); const m = w.person; w.figure(m || null); if (m) { m.stand(); this._see(m, way === 'third'); } if (!first) w.hud.title(w.spot && W.p.distanceTo(w.spotP || W.p) < 25 ? w.spot : 'Echo Basin', ''); }
    else { const a = way === 'drone' ? this._drone() : this._bird(); w.figure(a); this._see(a, true); w.hud.title(way === 'drone' ? 'Drone' : 'Red-tailed hawk', ''); this.readT = 0; }
  }
  // everything of a figure except the copy that casts its shadow
  _see(a, on) { if (a.seen === on) return; a.seen = on; a.root.traverse(o => { if (o.isMesh && o.layers.mask !== 8) o.visible = on; }); }
  hide() { this.w.figure(null); }
  show() { this.begin(this.way); }
  // to a named place, whichever way he is going
  place(x, y, z) { this.blend = null; this.p.set(x, y, z); if (this.foot) { this.face = this.w.walker.yaw; if (this.w.person) this.w.person.stand(); return; } if (this.way === 'drone') { this.p.y += 1.9; this.v.set(0, 0, 0); } else { this.perched = true; this.speed = 0; this.climb = 0; this._perch(x, y, z); } this.yawB = this.w.walker.yaw; this.cur = .5; }

  // somewhere to sit near a place: a table, a wall or a rail within reach, or else the floor
  _perch(x, y, z) {
    this.base = [x, y, z]; const S = this.w.solid, q = this.q, o = this.o, at = (a, b) => { const h = S.ray(q.set(a, y + 1.9, b), DOWN, 2.1); return h < 2.1 ? 1.9 - h : -9; };
    for (const r of [.7, 1.3, 1.9, 2.5]) for (let i = 0; i < 14; i++) { const t = i / 14 * 6.2832 + this.w.walker.yaw * RAD, c = Math.cos(t), s = Math.sin(t), a = x + c * r, b = z + s * r, h = at(a, b); if (h < .4 || h > 1.45 || S.ray(q.set(x, y + 1.75, z), o.set(c, 0, s), r + .4) < r + .4) continue; if (Math.abs(at(a + .05, b) - h) > .03 || Math.abs(at(a, b + .05) - h) > .03) continue; this.p.set(a, y + h + .195, b); return; }
    this.p.set(x, y + .195, z);
  }

  // ---------------------------------------------------------------- every frame
  update(dt, I) {
    const w = this.w, W = w.walker; this.t += dt; if (this.t - this.near > .5) { this.near = this.t; const p = this.foot ? W.p : this.p; for (const b of BUILDINGS) { const s = w.town.sets[b.id]; if (s && s.done) { if (!s.solid && w.gap(b, p) < 90) w.solid.add(s); } else if (!s && w.town.idx[b.id] && w.gap(b, p) < 170) w.town.load(b.id).then(q => { if (q) w.loaded(b.id, q); }); } }
    if (this.foot) this._foot(dt, I); else if (this.way === 'drone') this._fly(dt, I); else this._wing(dt, I); this._blend(dt);
    if (this.hint > 0) this.hint -= dt; if (!this.foot) { this.readT = (this.readT || 0) - dt; if (this.readT < 0) { this.readT = .25; const y = this._floor(this.p); this.alt = Math.max(0, this.p.y - y); const mph = (this.way === 'drone' ? this.v.length() : this.speed) * 2.237; w.hud.sub(this.perched ? T() ? 'Perched. Push the stick to take off' : 'Perched. W or Space to take off' : `${Math.round(this.alt * 3.281)} ft up, ${Math.round(mph)} mph`); } } else this.alt = 0;
  }
  // on foot
  _foot(dt, I) {
    const w = this.w, W = w.walker, m = w.person, third = this.way === 'third'; W.update(dt, I.f, I.s, I.fast, I.u > 0); this.p.copy(W.p); if (!m) { if (third) this.set('first'); return; } const v = Math.hypot(W.v.x, W.v.z), y = W.sy; let turn = 0;
    // he turns towards where he is sent, no faster than a man turns, and only picks up speed once he faces that way
    if (!third) { turn = wrap(W.yaw - this.face) * RAD / Math.max(dt, .004); this.face = W.yaw; W.k = 1; } else { const push = Math.hypot(I.f, I.s) > .12, to = push ? W.yaw + Math.atan2(I.s, I.f) / RAD : v > .6 ? Math.atan2(W.v.z, W.v.x) / RAD : this.face, d = wrap(to - this.face), k = clamp(d * (1 - Math.exp(-dt * 7.5)), -330 * dt, 330 * dt); this.face += k; turn = k * RAD / Math.max(dt, .004); W.k = push ? .22 + .78 * Math.max(0, Math.cos(clamp(d - k, -90, 90) * RAD)) ** 1.5 : 1;
      const g = Math.abs(y - (this.py ?? y)) / Math.max(v * dt, .012); this.py = y; this.steep = (this.steep || 0) + (Math.min(g, .8) - (this.steep || 0)) * (1 - Math.exp(-dt * 4)); W.k *= 1 - .44 * sstep(.20, .46, this.steep); }      // stairs are climbed more slowly than level ground is walked
    if (W.stand) this.airT = 0; else this.airT += dt; const up = this.airT < .14 && W.v.y < 1.6; m.root.position.set(W.p.x, y, W.p.z); m.root.rotation.y = -this.face * RAD;
    const look = wrap(W.yaw - this.face); m.look[0] += ((third ? clamp(-look, -62, 62) * (Math.abs(look) > 140 ? .2 : 1) : 0) - m.look[0]) * Math.min(1, dt * 5); m.look[1] += (clamp(W.pitch + 6, -28, 30) * .7 - m.look[1]) * Math.min(1, dt * 5); const at = this._at ||= {}; at.x = W.p.x; at.y = y; at.z = W.p.z; at.face = this.face; m.update(dt, at, v, up, turn, this.under ||= (x, z, h) => this._under(x, z, h)); this.stepped = m.stepped;
    if (third) { this.T.set(W.p.x, y + EYE - .06, W.p.z); this._chase(dt, this.zoom.third, .42, 60 + 5 * sstep(3.5, 6, v)); this._see(m, this.cur > .72); }
  }
  // the floor under a foot; past an edge he keeps to his own level
  _under(x, z, y) { if (this.w.R.tierName === 'least') return y; const h = this.w.solid.ray(this.q.set(x, y + .62, z), DOWN, 1.25), f = Math.max(this.w.land.height(x, z), h < 1.25 ? y + .62 - h : -1e9); return f < y - .55 || f > y + .6 ? y : f; }
  // the camera behind: as far back as walls allow. Thin things, a post or a rail, do not push it
  _chase(dt, D, side, fov, near = .1) {
    const w = this.w, S = w.solid, W = w.walker, d = dirOf(W.yaw, W.pitch, this.d), a = W.yaw * RAD, asp = w.R.camera.aspect; D *= clamp(1 / asp, 1, 1.6); side *= clamp(asp, .3, 1); const r = this.r.set(-Math.sin(a), 0, Math.cos(a)), b = this.back.copy(d).negate(), o = this.o.copy(this.T); if (side) o.addScaledVector(r, clamp(Math.min(side, S.ray(o, r, side + .3) - .3), 0, side) * Math.min(1, this.cur / 1.4));
    const h = this._h ||= [0, 0, 0, 0, 0]; for (let i = 0; i < 5; i++) { const q = this.q.copy(o); if (i) { q.addScaledVector(r, i < 3 ? .15 : -.15); q.y += i & 1 ? .11 : -.11; } h[i] = S.ray(q, b, D + .3, true); } h.sort((x, y) => x - y); const m = Math.max(.12, Math.min(D, h[2] - .2)); if (m < this.cur) this.cur = m; else this.cur += (m - this.cur) * (1 - Math.exp(-dt * 4));
    const c = w.R.camera; c.position.copy(o).addScaledVector(b, this.cur); const g = w.land.height(c.position.x, c.position.z) + .28; if (c.position.y < g) c.position.y = g; this._aim(c, c.position.x + d.x * 20, Math.min(c.position.y, o.y + b.y * this.cur) + d.y * 20, c.position.z + d.z * 20, fov, near);
  }
  _aim(c, x, y, z, fov, near) { c.up.set(0, 1, 0); c.lookAt(x, y, z); this.fov = fov; c.fov = fov; c.near = near; c.far = 70000; if (c.view) c.clearViewOffset(); c.updateProjectionMatrix(); c.updateMatrixWorld(true); }
  // from one way to the next the camera glides instead of cutting
  _blend(dt) { const b = this.blend; if (!b) return; b.t += dt / .8; if (b.t >= 1) { this.blend = null; return; } const c = this.w.R.camera, e = b.t * b.t * (3 - 2 * b.t); c.position.lerpVectors(b.p, this.q.copy(c.position), e); c.quaternion.copy(b.q.clone().slerp(c.quaternion, e)); c.fov = lerp(b.f, c.fov, e); c.updateProjectionMatrix(); c.updateMatrixWorld(true); }
  // keep a small ball out of walls, floors and the ground; hands back the way it was pushed
  _bump(r, n) { const p = this.p, o = this.T.copy(p); p.y -= r; this.w.solid.push(p, r, r * 2 + .02, this._z ||= V3()); p.y += r; const g = this.w.land.height(p.x, p.z) + r; if (p.y < g) p.y = g; const R = Math.hypot(p.x - MID[0], p.z - MID[1]); if (R > 2350) { p.x = MID[0] + (p.x - MID[0]) * 2350 / R; p.z = MID[1] + (p.z - MID[1]) * 2350 / R; } if (p.y > 1250) p.y = 1250; n.subVectors(p, o); const l = n.length(); if (l < 1e-5) return 0; n.multiplyScalar(1 / l); return l; }

  // the drone: goes where it is told, leans into it, and holds its height when let go
  _fly(dt, I) {
    const w = this.w, W = w.walker, a = this._drone(), v = this.v, fast = I.fast, sp = fast ? 19 : 7.5, us = fast ? 9 : 4, y = W.yaw * RAD, c = Math.cos(y), s = Math.sin(y); let f = I.f, r = I.s; const l = Math.hypot(f, r); if (l > 1) { f /= l; r /= l; }
    const wx = (c * f - s * r) * sp, wz = (s * f + c * r) * sp, wy = I.u * us, k = (on) => 1 - Math.exp(-dt * (on ? 2.1 : 3)), ox = v.x, oz = v.z; v.x += (wx - v.x) * k(l > .05); v.z += (wz - v.z) * k(l > .05); v.y += (wy - v.y) * (1 - Math.exp(-dt * 3.6));
    const ax = (v.x - ox) / Math.max(dt, .004), az = (v.z - oz) / Math.max(dt, .004), af = ax * c + az * s, ar = az * c - ax * s, vf = v.x * c + v.z * s, vr = v.z * c - v.x * s, q = Math.min(1, dt * 7); this.acc[0] += (clamp(af * 2.1 + vf * .95, -32, 32) - this.acc[0]) * q; this.acc[1] += (clamp(ar * 2.1 + vr * .95, -32, 32) - this.acc[1]) * q;
    const n = Math.max(1, Math.ceil(v.length() * dt / .16)), N = this.q; for (let i = 0; i < n; i++) { this.p.addScaledVector(v, dt / n); if (this._bump(.27, N)) { const d = v.dot(N); if (d < 0) v.addScaledVector(N, -d * 1.15); } }
    this.yawB += wrap(W.yaw - this.yawB) * (1 - Math.exp(-dt * 8)); const t = this.t, g = .35 + w.sky.w.wind * 2.2, hov = Math.sin(t * 1.3) * .011 + Math.sin(t * 2.7 + 1) * .005; a.root.position.set(this.p.x + Math.sin(t * .9) * .008 * g, this.p.y + hov * (1 + g), this.p.z + Math.cos(t * 1.1) * .008 * g);
    a.root.rotation.set((this.acc[1] + Math.sin(t * 1.7) * g) * RAD, -this.yawB * RAD, (-this.acc[0] + Math.sin(t * 1.9 + 2) * g) * RAD); a.eye.rotation.z = (clamp(W.pitch, -88, 30) + this.acc[0]) * RAD; this.power += (clamp(.52 + Math.abs(this.acc[0]) * .008 + Math.abs(this.acc[1]) * .008 + v.y * .05 + v.length() * .012, .3, 1.1) - this.power) * Math.min(1, dt * 6); a.update(dt, this.power);
    const D = this.zoom.drone; if (D < .4) { this._see(a, false); dirOf(W.yaw, W.pitch, this.d); this.cur = .4; const C = w.R.camera; C.position.copy(this.p).addScaledVector(this.f.set(c, 0, s), .15); C.position.y += hov; this._aim(C, C.position.x + this.d.x, C.position.y + this.d.y, C.position.z + this.d.z, 76, .05); }
    else { this._see(a, true); this.T.copy(this.p); this.T.y += .06 + D * .11; this._chase(dt, D, 0, 62 + 6 * sstep(8, 19, v.length()), .06); }
  }

  // the hawk: always moving forward, towards where he looks. It banks into turns, gains speed going down, and settles where it lands
  _wing(dt, I) {
    const w = this.w, W = w.walker, a = this._bird(), S = w.solid, N = this.q, k = (r) => 1 - Math.exp(-dt * r); if (I.s) W.yaw += I.s * 78 * dt; let beat = 0, slow = false, dive = false, head = 0, body = 0, lift = 0; if (this.perched || I.f || I.s || I.u || I.fast || w.input.held) this.idle = 0; else this.idle += dt; if (this.idle > 3.5) W.yaw += this.side * 17 * sstep(3.5, 7, this.idle) * dt; else if (Math.abs(this.turn) > 12) this.side = Math.sign(this.turn); const off = wrap(W.yaw - this.yawB);
    if (this.perched) {
      head = clamp(off, -68, 68) * RAD; if (Math.abs(off) > 74) this.yawB += off * k(3.4); if (I.f > 0 || I.u > 0 || I.fast) { this.perched = false; this.base = null; this.speed = 5.5; this.climb = 26; this.boost = 1.5; this.yawB = W.yaw; this.p.y += .12; } this.turn += -this.turn * k(6); body = 47; this.pitchB = lerp(this.pitchB || 0, body, k(8));
    } else {
      this.boost = Math.max(0, this.boost - dt); const back = I.f < 0, push = I.f > 0 || I.fast, lp = W.pitch + 9, rate = clamp(off * 2.7, -112, 112) * lerp(1, .62, sstep(12, 26, this.speed)); this.turn += (rate - this.turn) * k(4.2); this.yawB += this.turn * dt;
      let want = Math.abs(lp) < 3 ? 0 : clamp((lp - Math.sign(lp) * 3) * 1.08, -72, 40); if (I.u > 0) want = Math.max(want, 34 * I.u); if (I.u < 0) want = Math.min(want, -44); if (this.boost > 0) want = Math.max(want, 22); const under = back ? S.ray(this.p, DOWN, 3) : 3, close = back && Math.min(under, this.p.y - w.land.height(this.p.x, this.p.z)) < 2.6; if (back) want = Math.min(want, close ? -15 : -33);
      this.climb += (want - this.climb) * k(2.7); const c = this.climb * RAD, go = I.u > 0 ? 10 : back ? 5.6 : I.fast ? 18 : push ? 14.5 : 11; this.speed = clamp(this.speed + ((go - this.speed) * (go > this.speed ? 1.1 : back ? 1.5 : .45) - 9.8 * Math.sin(c) * .62 * (this.speed > 7 ? 1 : .2)) * dt, 4, 33); slow = back && this.speed < 8.5; dive = this.climb < -26 && this.speed > 12; beat = this.boost > 0 ? 1 : I.u > 0 ? 1 : push ? (I.fast ? .95 : .7) : this.climb > 9 ? .7 : slow ? .45 : this.speed < 8 ? .6 : 0; if (dive) beat = 0;
      const y = this.yawB * RAD, v = this.v.set(Math.cos(c) * Math.cos(y), Math.sin(c), Math.cos(c) * Math.sin(y)).multiplyScalar(this.speed), n = Math.max(1, Math.ceil(this.speed * dt / .18));
      for (let i = 0; i < n; i++) { this.p.addScaledVector(v, dt / n); if (!this._bump(.3, N)) continue; if (N.y > .55) { if ((back || this.speed < 6.5) && this.boost <= 0) { this.perched = true; this.base = null; this.speed = 0; this.p.y = this._floor(this.p) + .195; this.climb = 0; break; } this.climb = Math.max(this.climb, 5); } else { const h = v.x * N.x + v.z * N.z; if (h < 0) { v.x -= N.x * h * 1.7; v.z -= N.z * h * 1.7; const to = Math.atan2(v.z, v.x) / RAD, m = wrap(to - this.yawB); this.yawB += m; W.yaw += wrap(this.yawB - W.yaw) * .7; this.speed = Math.max(4.5, this.speed * .72); } if (N.y < -.5) this.climb = Math.min(this.climb, -8); } }
      this.pitchB = lerp(this.pitchB || 0, slow ? this.climb * .3 + (close ? 34 : 20) : this.climb + 2, k(6));
    }
    const bank = Math.atan(this.turn * RAD * Math.max(this.speed, 6) / 9.8), b = clamp(bank, -1.15, 1.15); lift = a.update(dt, { beat, slow, perched: this.perched, dive, bank: b, climb: this.climb * RAD, speed: this.speed, head }); this.bank = lerp(this.bank || 0, b, k(7)); a.root.position.copy(this.p); a.root.position.y += lift; a.root.rotation.set(this.bank, -this.yawB * RAD, this.pitchB * RAD);
    const D = this.perched ? Math.min(this.zoom.bird, 2.2) : this.zoom.bird; if (this.zoom.bird < .7) { this._see(a, false); dirOf(W.yaw, W.pitch, this.d); const C = w.R.camera; C.position.copy(a.root.position); C.position.y += .12; this.cur = .7; this._aim(C, C.position.x + this.d.x, C.position.y + this.d.y, C.position.z + this.d.z, 74 + clamp(this.speed - 11, 0, 14) * .6, .05); }
    else { this._see(a, true); this.T.copy(this.p); this.T.y += (this.perched ? .22 : .10) + D * .09; this._chase(dt, D, 0, 60 + clamp(this.speed - 11, -3, 16) * .8, .08); }
  }
  // the wheel: nearer and further; all the way in is the view from on board
  wheel(f) { const w = this.w; if (this.way === 'first') { w.walker.fov = clamp(w.walker.fov * f, 28, 82); return; } const k = this.way, r = { third: [1.1, 9], drone: [.38, 9], bird: [.68, 14] }[k]; let z = this.zoom[k] * f; if (k === 'drone' && z < .62) z = f < 1 ? .38 : .66; if (k === 'bird' && z < 1.2) z = f < 1 ? .68 : 1.25; this.zoom[k] = clamp(z, ...r); }
  // what the shadows and the falling weather should follow
  focus(v) { if (this.foot) return v.copy(this.w.R.camera.position); dirOf(this.w.walker.yaw, 0, this.f); return v.copy(this.p).addScaledVector(this.f, Math.min(90, this.alt * .7)); }
  get reach() { return this.foot ? 46 : 46 + Math.min(420, this.alt * 1.5); }
}

const T = () => matchMedia('(pointer: coarse)').matches;
export const HINTS = {
  first: () => T() ? 'Stick to walk, drag to look around' : 'W A S D to walk, Shift to run, Space to jump, drag to look around',
  third: () => T() ? 'Stick to walk, all the way to run, drag to look around' : 'W A S D to walk, Shift to run, Space to jump, drag to look around, wheel for distance',
  drone: () => T() ? 'Stick to fly, arrows for height, drag to look around' : 'W A S D to fly, Space up, C down, Shift faster, drag to look around. Wheel all the way in for its own camera',
  bird: () => T() ? 'It flies where you look: drag, or steer with the stick. Pull back to slow down and land' : 'It flies where you look: drag, or steer with A and D. W flaps faster, Space climbs, C dives, S slows down and lands',
};
function $h(w, way) {
  const t = T(), rows = { first: t ? [['Left stick', 'Walk'], ['Drag', 'Look around']] : [['W A S D or arrows', 'Walk'], ['Drag', 'Look around'], ['Shift', 'Run'], ['Space', 'Jump'], ['F', 'Board a gondola']], third: t ? [['Left stick', 'Walk, all the way to run'], ['Drag', 'Look around'], ['Two fingers', 'Nearer, further']] : [['W A S D or arrows', 'Walk'], ['Drag', 'Look around'], ['Shift', 'Run'], ['Space', 'Jump'], ['Wheel', 'Nearer, further'], ['F', 'Board a gondola']],
    drone: t ? [['Left stick', 'Fly'], ['Arrows', 'Up and down'], ['Drag', 'Look around'], ['Two fingers', 'Nearer, further, or its own camera']] : [['W A S D or arrows', 'Fly'], ['Space, C', 'Up, down'], ['Shift', 'Faster'], ['Drag', 'Look around'], ['Wheel', 'Nearer, further; all the way in is its own camera']], bird: t ? [['Drag or stick', 'Steer'], ['Stick back', 'Slow down, then land'], ['Arrows', 'Climb and dive']] : [['Drag, or A and D', 'Steer'], ['W, Shift', 'Flap faster'], ['Space, C', 'Climb, dive'], ['S', 'Slow down, then land'], ['Wheel', 'Nearer, further; all the way in is the hawk\'s own eyes']] }[way];
  w.hud.setHelp({ first: 'On foot', third: 'On foot, seen from behind', drone: 'The drone', bird: 'The hawk' }[way], [...rows, ...(t ? [['Menu, Go to', 'Jump to a place']] : [['V', 'Next way: first person, third person, drone, bird'], ['1 to 8', 'Jump to a place']])]);
}
