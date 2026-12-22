// On foot: walking on the ground and in the buildings, looking around, stepping into a gondola and out again.
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { RAD } from './config.js';
import { clamp } from './sky.js';

export class Solid {                                        // the walls and floors you can bump into, made from loaded building packs, a piece at a time
  constructor() { this.list = []; this.queue = []; this.seg = new THREE.Line3(); this.box = new THREE.Box3(); this.a = new THREE.Vector3(); this.b = new THREE.Vector3(); }
  add(set) { if (!set || set.solid) return; set.solid = true; this.queue.push(this._cut(set), this._cut(set, true)); }
  work(ms) { const t = performance.now(); while (this.queue.length && performance.now() - t < ms) if (this.queue[0].next().done) this.queue.shift(); }
  finish() { while (this.queue.length) if (this.queue[0].next().done) this.queue.shift(); }
  // see: the glass you can walk through but the camera behind you should not look through
  *_cut(set, see = false) {
    const M = new THREE.Matrix4(), v = new THREE.Vector3(), MAX = 4500 * 9; let P = new Float32Array(MAX + 9), n = 0;
    const tree = () => { if (!n) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P.slice(0, n), 3)); g.computeBoundingBox(); n = 0; const b = g.boundingBox.clone(); this.list.push({ see, bvh: new MeshBVH(g, { maxLeafTris: 8 }), tight: b, box: b.clone().expandByScalar(2) }); };
    for (const m of set.parts) { const k = m.userData.p; if ((k.k === 'g' && !k.wall) !== see || k.nc) continue; const g = m.geometry, p = g.attributes.position.array, st = g.attributes.position.itemSize, un = st === 4 ? 1 / 32767 : 1, I = g.index.array, c = m.isInstancedMesh ? m.count : 1; m.updateMatrixWorld(true);
      for (let q = 0; q < c; q++) { if (m.isInstancedMesh) { m.getMatrixAt(q, M); M.premultiply(m.matrixWorld); } else M.copy(m.matrixWorld); for (let i = 0; i < I.length; i++) { const k = I[i] * st; v.set(p[k] * un, p[k + 1] * un, p[k + 2] * un).applyMatrix4(M); P[n++] = v.x; P[n++] = v.y; P[n++] = v.z; if (n >= MAX && i % 3 === 2) { tree(); yield; } } } }
    tree();
  }
  // push a standing capsule out of everything; returns true when it stands on something
  push(p, r, h, vel) {
    let stood = false; const s = this.seg, t = this._t || (this._t = new THREE.Vector3()), c = this._c || (this._c = new THREE.Vector3()), n = this._n || (this._n = new THREE.Vector3());
    for (const o of this.list) { if (o.see || !o.box.containsPoint(p)) continue; s.start.set(p.x, p.y + r, p.z); s.end.set(p.x, p.y + h - r, p.z); this.box.makeEmpty().expandByPoint(s.start).expandByPoint(s.end).expandByScalar(r); const y0 = s.start.y;
      o.bvh.shapecast({ intersectsBounds: b => b.intersectsBox(this.box), intersectsTriangle: tri => { const d = tri.closestPointToSegment(s, t, c); if (d < r) { n.subVectors(c, t); if (d > 1e-6) n.multiplyScalar(1 / d); else tri.getNormal(n); const m = r - d; s.start.addScaledVector(n, m); s.end.addScaledVector(n, m); this.box.expandByPoint(s.start).expandByPoint(s.end); } } });
      const dy = s.start.y - y0; p.x = s.start.x; p.y = s.start.y - r; p.z = s.start.z; if (dy > 1e-4 && dy > Math.abs(vel.y * .004)) stood = true; }
    return stood;
  }
  ray(o, d, far = 100, see = false) { let m = far; const R = this._r || (this._r = new THREE.Ray()), q = this._q || (this._q = new THREE.Vector3()); R.origin.copy(o); R.direction.copy(d); for (const s of this.list) { if (s.see && !see || !s.tight.containsPoint(o) && (!R.intersectBox(s.tight, q) || q.distanceTo(o) > m)) continue; const h = s.bvh.raycastFirst(R, THREE.DoubleSide, 0, m); if (h && h.distance < m) m = h.distance; } return m; }
}

export class Walker {
  constructor(camera, land, solid) { this.cam = camera; this.land = land; this.solid = solid; this.p = new THREE.Vector3(); this.v = new THREE.Vector3(); this.yaw = 0; this.pitch = 0; this.eye = 1.68; this.stand = false; this.bob = 0; this.fov = 66; this.sy = 0; this.sp = [3.3, 7.5]; this.eyes = true; }
  put(x, y, z, yaw, pitch = 0) { this.p.set(x, y, z); this.v.set(0, 0, 0); this.yaw = yaw; this.pitch = pitch; this.sy = y; this.apply(0); }
  look(dx, dy, k = .16) { this.yaw += dx * k; this.pitch = clamp(this.pitch - dy * k, -85, 85); }
  update(dt, f, s, fast, jump) {
    const sp = this.sp[fast ? 1 : 0] * (this.k ?? 1), y = this.yaw * RAD, l = Math.hypot(f, s); if (l > 1) { f /= l; s /= l; } const wx = (Math.cos(y) * f - Math.sin(y) * s) * sp, wz = (Math.sin(y) * f + Math.cos(y) * s) * sp, k = 1 - Math.exp(-dt * (this.ak || 10)); this.v.x += (wx - this.v.x) * k; this.v.z += (wz - this.v.z) * k;
    // stairs and seating: look at the floor just ahead and climb onto it when it is no higher than a tall step
    if (l > .1 && this.v.y < 1) { const q = this._q || (this._q = new THREE.Vector3()), dn = this._dn || (this._dn = new THREE.Vector3(0, -1, 0)), m = Math.hypot(wx, wz) || 1; q.set(this.p.x + wx / m * .46, this.p.y + 1.15, this.p.z + wz / m * .46); const h = this.p.y + 1.15 - this.solid.ray(q, dn, 1.15); if (h > this.p.y + .07 && h < this.p.y + .64) { this.p.y += Math.min(h - this.p.y + .01, dt * 3.6); this.v.y = 0; this.stand = true; } }
    if (this.stand && jump) this.v.y = 4.4; const n = Math.max(1, Math.ceil(dt / .012)), h = dt / n; let st = false;
    for (let i = 0; i < n; i++) { this.v.y = st || this.stand ? Math.max(this.v.y - 9.8 * h, -2.5) : this.v.y - 9.8 * h; this.p.addScaledVector(this.v, h); st = this.solid.push(this.p, .3, 1.75, this.v); const g = this.land.height(this.p.x, this.p.z); if (this.p.y < g + .02) { this.p.y = g + .02; st = true; } if (st && this.v.y < 0) this.v.y = 0; } this.stand = st;
    this.bob += Math.hypot(this.v.x, this.v.z) * dt * (this.stand ? 1 : 0); this.apply(dt);
  }
  apply(dt) { const c = this.cam; this.sy += (this.p.y - this.sy) * (dt ? 1 - Math.exp(-dt * 14) : 1); if (Math.abs(this.p.y - this.sy) > 1.2) this.sy = this.p.y; if (!this.eyes) return; const a = this.pitch * RAD, y = this.yaw * RAD; c.position.set(this.p.x, this.sy + this.eye + Math.sin(this.bob * 4.4) * .022, this.p.z); c.up.set(0, 1, 0); c.lookAt(c.position.x + Math.cos(a) * Math.cos(y), c.position.y + Math.sin(a), c.position.z + Math.cos(a) * Math.sin(y)); c.fov = this.fov; c.near = .15; c.far = 70000; if (c.view) c.clearViewOffset(); c.updateProjectionMatrix(); c.updateMatrixWorld(true); }
}
