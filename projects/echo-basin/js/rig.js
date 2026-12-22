// The orbit camera and every flight between views. A view is: what it looks at, how tall the frame is there (metres),
// the way it looks (yaw, pitch as in Unreal) and the lens. A narrow lens from far away gives the flat, axonometric views.
import * as THREE from 'three';
import { RAD } from './config.js';
import { clamp, lerp } from './sky.js';

export const dirOf = (yaw, pitch, out = new THREE.Vector3()) => out.set(Math.cos(pitch * RAD) * Math.cos(yaw * RAD), Math.sin(pitch * RAD), Math.cos(pitch * RAD) * Math.sin(yaw * RAD));
export const frameOf = (dist, fov) => 2 * dist * Math.tan(fov * RAD / 2);
export const distOf = (w, fov) => w / (2 * Math.tan(fov * RAD / 2));
const wrap = (a) => { a = (a + 180) % 360; return (a < 0 ? a + 360 : a) - 180; };

export function pose(o) { const fov = o.fov || 50; return { c: new THREE.Vector3(...(o.c.isVector3 ? o.c.toArray() : o.c)), w: o.w || frameOf(o.dist, fov), yaw: o.yaw, pitch: o.pitch, fov }; }
export const copyPose = (p) => ({ c: p.c.clone(), w: p.w, yaw: p.yaw, pitch: p.pitch, fov: p.fov });

export class Rig {
  constructor(camera, ground) {
    this.camera = camera; this.ground = ground; this.cur = pose({ c: [0, 200, 0], dist: 2000, yaw: -90, pitch: -35 }); this.goal = copyPose(this.cur);
    this.lim = { min: 60, max: 3600, pmin: -86, pmax: -4, radius: 2600, follow: true }; this.fl = null; this.idle = 0; this.spin = 1.5; this.spinAfter = 8; this.aspectFit = 1; this.off = new THREE.Vector2(0, 0); this.offTo = new THREE.Vector2(0, 0); this.clear = 1; this.shake = 0;
  }
  set(p) { this.cur = copyPose(p); this.goal = copyPose(p); this.fl = null; }
  fly(p, secs, done, clear = 1) {                         // the pivot leads, the frame changes in even steps, the turn takes the short way
    const a = copyPose(this.cur), b = copyPose(p); b.yaw = a.yaw + wrap(b.yaw - a.yaw); const travel = a.c.distanceTo(b.c), big = Math.max(a.w, b.w);
    this.fl = { a, b, t: 0, T: Math.max(secs, .01), done, lift: Math.max(0, Math.log(travel / big + 1e-6) * .5), c0: this.clear, c1: clear }; this.idle = 0;
  }
  get flying() { return !!this.fl; }
  dist() { return distOf(this.cur.w, this.cur.fov); }
  drag(dx, dy) { if (this.fl) return; this.goal.yaw += dx * .25; this.goal.pitch = clamp(this.goal.pitch - dy * .18, this.lim.pmin, this.lim.pmax); this.idle = 0; }
  pan(dx, dy) { if (this.fl) return; const k = this.goal.w * .0011, y = this.goal.yaw * RAD; const fx = Math.cos(y), fz = Math.sin(y); this.goal.c.x += (fz * dx + fx * dy) * k; this.goal.c.z += (-fx * dx + fz * dy) * k; const r = this.home || this.goal.c, d = Math.hypot(this.goal.c.x - r.x, this.goal.c.z - r.z); if (d > this.lim.radius) { const s = this.lim.radius / d; this.goal.c.x = r.x + (this.goal.c.x - r.x) * s; this.goal.c.z = r.z + (this.goal.c.z - r.z) * s; } this.idle = 0; }
  zoom(f) { if (this.fl) return; this.goal.w = clamp(this.goal.w * f, frameOf(this.lim.min, this.goal.fov), frameOf(this.lim.max, this.goal.fov)); this.idle = 0; }
  update(dt, held) {
    const c = this.cur, g = this.goal; this.off.lerp(this.offTo, 1 - Math.exp(-dt * 3.2));
    if (this.fl) {
      const f = this.fl; f.t = Math.min(f.T, f.t + dt); const x = f.t / f.T, e = x * x * x * (x * (x * 6 - 15) + 10), lead = clamp(e * 1.25), a = f.a, b = f.b;
      c.c.lerpVectors(a.c, b.c, lead * lead * (3 - 2 * lead)); const bump = Math.sin(Math.PI * e) * Math.max(0, f.lift);
      c.w = Math.exp(lerp(Math.log(a.w), Math.log(b.w), e) + bump); c.yaw = lerp(a.yaw, b.yaw, e); c.pitch = lerp(a.pitch, b.pitch, e); c.fov = 2 * Math.atan(Math.exp(lerp(Math.log(Math.tan(a.fov * RAD / 2)), Math.log(Math.tan(b.fov * RAD / 2)), e))) / RAD; this.clear = lerp(f.c0, f.c1, e);
      if (x >= 1) { this.fl = null; this.goal = copyPose(b); this.cur = copyPose(b); if (f.done) f.done(); }
    } else {
      this.idle += held ? -this.idle : dt; if (this.spin && this.idle > this.spinAfter) g.yaw += this.spin * dt * clamp((this.idle - this.spinAfter) / 2);
      if (this.lim.follow) { const y = this.ground(g.c.x, g.c.z); g.c.y += (Math.max(y, 0) - g.c.y) * Math.min(1, dt * 1.5); }
      const k = 1 - Math.exp(-dt * 7), q = 1 - Math.exp(-dt * 6); c.c.lerp(g.c, q); c.w = Math.exp(lerp(Math.log(c.w), Math.log(g.w), k)); c.yaw += (g.yaw - c.yaw) * k; c.pitch += (g.pitch - c.pitch) * k; c.fov += (g.fov - c.fov) * q;
    }
    this.apply();
  }
  apply() {
    const c = this.cur, cam = this.camera, d0 = distOf(c.w, c.fov), d = d0 * (d0 < 14 ? 1 : this.aspectFit || 1), f = this._f || (this._f = new THREE.Vector3()); dirOf(c.yaw, c.pitch, f);
    cam.position.copy(c.c).addScaledVector(f, -d);
    if (this.clear > 0 && d < 9000) { const y = this.ground(cam.position.x, cam.position.z) + (6 + d * .02) * this.clear + 1; if (cam.position.y < y) cam.position.y += (y - cam.position.y) * this.clear; }
    cam.up.set(0, 1, 0); if (c.pitch < -88.5) cam.up.set(Math.cos(c.yaw * RAD), 0, Math.sin(c.yaw * RAD)); cam.lookAt(c.c);
    // the near plane stays close to the model even when zoomed in: thin layers (pavers on a deck) would flicker otherwise
    cam.fov = c.fov; const long = c.fov < 12; cam.near = long ? Math.max(d * .3, d - Math.max(700, c.w * 1.6)) : clamp(d * .012, .12, 24); cam.far = long ? d + 12000 : 70000;
    if (this.off.x || this.off.y) cam.setViewOffset(1000 * cam.aspect, 1000, -this.off.x * 1000 * cam.aspect, this.off.y * 1000, 1000 * cam.aspect, 1000); else if (cam.view) cam.clearViewOffset();
    cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  }
}

// Mouse, touch and pen on the picture: a drag starts after a few pixels, so a tap stays a tap
export class Input {
  constructor(el, on) {
    this.on = on; this.p = new Map(); this.held = false; this.keys = new Set(); this.last = 0; let moved = 0, start = null, pinch = 0, mid = null, lastTap = { t: 0, x: 0, y: 0 };
    const two = () => { const a = [...this.p.values()]; return [Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), (a[0].x + a[1].x) / 2, (a[0].y + a[1].y) / 2]; };
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('pointerdown', e => { try { el.setPointerCapture(e.pointerId); } catch { } this.p.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.touch = e.pointerType !== 'mouse'; if (this.p.size === 1) { moved = 0; start = { x: e.clientX, y: e.clientY, b: e.button }; } if (this.p.size === 2) { [pinch, ...mid] = two(); moved = 99; } this.held = true; if (on.down) on.down(e); });
    el.addEventListener('pointermove', e => { const q = this.p.get(e.pointerId); this.touch = e.pointerType !== 'mouse'; if (!q) { if (on.hover && !this.touch) on.hover(e.clientX, e.clientY); return; }
      const dx = e.clientX - q.x, dy = e.clientY - q.y; q.x = e.clientX; q.y = e.clientY;
      if (this.p.size === 2) { const [d, x, y] = two(); if (pinch > 0 && on.zoom) on.zoom(pinch / Math.max(d, 1)); if (on.drag) on.drag(x - mid[0], y - mid[1], 2); pinch = d; mid = [x, y]; return; }
      moved += Math.abs(dx) + Math.abs(dy); if (moved > (this.touch ? 9 : 4) && on.drag) on.drag(dx, dy, start && start.b ? 2 : 0); });
    const up = (e, ok) => { if (!this.p.delete(e.pointerId)) return; if (this.p.size === 0) { this.held = false; if (ok && moved <= (this.touch ? 9 : 4) && start && start.b === 0) { const t = performance.now(), dbl = t - lastTap.t < 450 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 26; lastTap = { t: dbl ? 0 : t, x: e.clientX, y: e.clientY }; if (dbl && on.double) on.double(e.clientX, e.clientY); else if (on.tap) on.tap(e.clientX, e.clientY, this.touch); } if (on.up) on.up(e); } };
    el.addEventListener('pointerup', e => up(e, true)); el.addEventListener('pointercancel', e => up(e, false)); el.addEventListener('pointerleave', () => { if (on.leave) on.leave(); });
    el.addEventListener('wheel', e => { e.preventDefault(); if (on.zoom) on.zoom(Math.exp(clamp(e.deltaY * (e.deltaMode ? 18 : 1), -240, 240) * .00115)); if (on.wheel) on.wheel(e.deltaY); }, { passive: false });
    addEventListener('keydown', e => { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.target.type !== 'range') return; if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (!e.repeat && on.key && on.key(k, e) === true) { e.preventDefault(); return; } this.keys.add(k); });
    addEventListener('keyup', e => this.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key)); addEventListener('blur', () => this.keys.clear());
  }
  down(...k) { return k.some(x => this.keys.has(x)); }
}
