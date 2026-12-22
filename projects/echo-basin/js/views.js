// The live drawings of Serpentine Hall: plans and sections cut through the model, with black cut faces and room names,
// long-lens axonometrics, and the hall coming apart floor by floor.
import * as THREE from 'three';
import { G, withGlobals } from './glsl.js';
import { pose, copyPose } from './rig.js';
import { $, el } from './hud.js';
import { VIEWS, SHEETS, U, RAD } from './config.js';
import { clamp, lerp, sstep } from './sky.js';

const FAR = 1e9, ease = (t) => { t = clamp(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };

export class Views {
  constructor(world) { this.w = world; this.i = -1; this.flat = false; this.apart = false; this.ex = 0; this.exTo = 0; this.cutTo = null; this.k = 1; this.home = null; this.group = new THREE.Group(); world.R.scene.add(this.group); this.meshes = {}; this.rows = []; }
  async _poche() { if (this.data) return; this.data = 'loading'; const d = await (await fetch('data/poche.json')).json(); this.data = d;
    const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, uniforms: { uA: this.uA = { value: 0 } }, vertexShader: 'void main(){ gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float uA; void main(){ gl_FragColor = vec4(vec3(.0045, .0040, .0036), uA); }' });
    for (const k in d) { const q = d[k], n = q.v.length / 2, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = q.v[i * 2] / 100, b = q.v[i * 2 + 1] / 100; p.set(q.axis === 'y' ? [a, q.at, b] : q.axis === 'z' ? [a, b, q.at] : [q.at, b, a], i * 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(q.i); const m = new THREE.Mesh(g, mat); m.visible = false; m.renderOrder = 5; m.frustumCulled = false; this.meshes[k] = m; this.group.add(m); } this._show(); }
  _show() { const v = VIEWS[this.i]; for (const k in this.meshes) this.meshes[k].visible = !!v && v.cut === k; }
  panel(on) {
    const P = $('views'); if (!on) { P.hidden = true; $('card').hidden = true; return; } this._poche(); P.hidden = false;
    P.replaceChildren(el('h2', { textContent: 'Model views' }), ...VIEWS.map((v, i) => el('button', { textContent: v.n, on: { click: () => this.set(i) } }))); this._mark(); this.home = copyPose(this.w.rig.goal);
  }
  _mark() { [...$('views').querySelectorAll('button')].forEach((b, i) => { b.setAttribute('aria-pressed', i === this.i); if (i === this.i && innerWidth < 701) b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }); }
  set(i) {
    const v = VIEWS[i], w = this.w, r = w.rig; if (v.kind === 'free') { this.leave(); return; } if (this.i < 0) { this.home = copyPose(r.goal); this.lim = { ...r.lim }; } w.hud.panel(false); const was = this.i; this.i = i; this._mark(); this._show(); this.rows.forEach(q => q.n.remove()); this.rows = []; this.t = 0; this.k = 0; w.S.mode = 'building';
    const c = new THREE.Vector3(...U(...v.c)), plan = v.kind === 'plan', phone = innerWidth < 701, fov = v.fov || (plan || v.kind === 'elev' || v.kind === 'sect' ? 2.4 : 4), p = pose({ c, w: v.w / 100 * (phone ? plan && v.rooms ? 1.36 : 1.05 : 1), yaw: plan ? -90 : v.yaw, pitch: plan ? -89.9 : v.pitch || 0, fov });
    r.offTo.set(phone || innerWidth < 1000 ? 0 : -.07, phone ? .06 : 0); $('sub').hidden = true; r.spin = v.free || v.kind === 'axon' ? .8 : 0; r.spinAfter = 9; r.lim = { min: 1, max: 1e6, pmin: plan ? -90 : -89, pmax: v.free || v.kind === 'axon' ? 20 : 0, radius: 120, follow: false }; r.home = c.clone(); r.fly(p, was < 0 ? 2.6 : 1.9, () => { r.lim.min = distMin(p); r.lim.max = distMax(p); }, 0);
    // the cut slides in from above, or from the camera's side
    const a = plan ? (v.at / 100) : null; this.cut = plan && v.cut ? { n: [0, 1, 0], w0: 185, w1: a } : v.z !== undefined ? { n: [0, 0, 1], w0: 79 + 95, w1: v.z / 100 + 1520 } : v.x !== undefined ? { n: [-1, 0, 0], w0: 472 + 95, w1: -(v.x / 100 - 2760) } : v.near ? { n: [-1, 0, 0], w0: 640, w1: -(v.near / 100 - 2760) } : null;
    this.flatTo = plan && v.cut || v.kind === 'elev' || v.kind === 'sect' || v.kind === 'persp' ? 1 : 0; this.floor = v.floor ? v.floor / 100 : -1e4; this.flat = !!this.flatTo; this.v = v; this.plan = plan && !!v.cut; this.muteTo = v.explode ? .86 : 0; this.studioTo = v.cut === 'saxon' ? 1 : 0; this.exTo = v.explode ? 1 : 0; if (v.explode) this.apart = true; this._card(v); if (v.rooms) this._rooms(v);
    w.R.shadowsDirty();
  }
  _card(v) { const c = $('card'), s = v.sheet && SHEETS.find(q => q[0] === v.sheet); c.hidden = false; c.className = 'glass'; c.replaceChildren(el('h2', { textContent: v.n }), el('p', { textContent: v.t }), el('div', { className: 'row' }, s ? el('button', { textContent: 'View drawing', on: { click: () => this.w.sheet(s) } }) : null, el('button', { className: 'q', textContent: 'Free orbit', on: { click: () => this.leave() } }))); }
  _rooms(v) { const plan = v.floor / 100; this.rows = v.rooms.map(([t, x, y]) => ({ t, p: new THREE.Vector3(...U(x, y, 0)).setY(plan), n: el('div', { className: 'room' }, el('i', {}), el('b', {}), el('span', { textContent: t })) })); this.rows.forEach(r => { $('tags').append(r.n); r.w = r.n.lastChild.offsetWidth; r.h = r.n.lastChild.offsetHeight; }); }
  leave(quiet) { const w = this.w, r = w.rig; $('sub').hidden = false; if (this.i < 0) return; this.i = -1; this._mark(); this._show(); this.rows.forEach(q => q.n.remove()); this.rows = []; this.cut = null; this.flatTo = this.muteTo = this.studioTo = 0; this.flat = this.plan = false; this.exTo = 0; $('card').hidden = true; if (this.lim) r.lim = this.lim; r.spin = 1; r.spinAfter = 14; r.offTo.set(0, 0); if (!quiet && this.home) r.fly(this.home, 2.2, null, 1); w.R.shadowsDirty(); }
  reset() { this.leave(true); this.exTo = this.ex = 0; this._explode(0); this.apart = false; G.uClip0.value.set(0, 0, 0, FAR); G.uFlat.value = G.uMute.value = G.uStudio.value = 0; this.k = 1; this._plants(true); this.w.rig.clear = 1; this.w.rig.off.set(0, 0); this.w.rig.offTo.set(0, 0); }
  _plants(on) { const f = this.w.forest; if (f && f.group.visible !== on) { f.group.visible = on; this.w.R.shadowsDirty(); } }
  update(dt) {
    for (const [u, to] of [[G.uMute, this.muteTo || 0], [G.uStudio, this.studioTo || 0]]) if (u.value !== to) { u.value += (to - u.value) * Math.min(1, dt * 1.8); if (Math.abs(u.value - to) < .004) u.value = to; } this._plants(!(this.plan && this.k > .4));
    this.t = (this.t || 0) + dt; const F = G.uFlat; F.value += ((this.flatTo || 0) - F.value) * Math.min(1, dt * 3.2); if (F.value < .004) F.value = 0; if (F.value > .996) F.value = 1; G.uFloor.value = this.floor ?? -1e4;
    if (this.cut) { this.k = Math.min(1, this.k + dt / 1.9); const q = this.cut, e = ease(this.k); G.uClip0.value.set(...q.n, lerp(q.w0, q.w1, e) + (e < 1 ? 0 : 0)); if (this.k < 1) this.w.R.shadowsDirty(); } else if (G.uClip0.value.w < FAR) { G.uClip0.value.set(0, 0, 0, FAR); this.w.R.shadowsDirty(); }
    if (this.uA) this.uA.value = this.cut ? sstep(.9, 1, this.k) : 0;
    if (this.ex !== this.exTo || (this.exTo && this.exT < this.exLen)) { const L = this.exLen || 7; this.exT = clamp((this.exT || 0) + dt * (this.exTo ? 1 : -1.35), 0, L); this._explode(this.exT); this.ex = this.exT <= 0 ? 0 : this.exT >= L ? 1 : .5; this.apart = this.ex > 0; this.w.R.shadowsDirty(); }
  }
  _explode(t) {
    const X = this.w.site && this.w.site.explode, S = this.w.town.sets.hall; if (!X || !S) return; if (!this.exLen) this.exLen = Math.max(...X.comps.map(c => Math.max(c.s + c.l, c.sl ? c.ss + 1.6 : 0))) + .1; if (t <= 0) this.exT = 0;
    this.off = X.comps.map((c, i) => { const y = c.m[1] * ease((t - c.s) / c.l), k = c.sl ? ease((t - c.ss) / 1.5) : ease((t - c.s) / c.l), o = [c.m[0] * k, y, c.m[2] * k]; this.w.town.lift(S, i, ...o); return o; });
    if (!this.lines && X.lines) { const g = new THREE.BufferGeometry(), n = X.lines.length; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); g.setAttribute('aD', new THREE.BufferAttribute(new Float32Array(n * 2), 1)); this.lines = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, uniforms: { uA: { value: 0 } }, vertexShader: 'attribute float aD; varying float vD; void main(){ vD = aD; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float vD; uniform float uA; void main(){ if (fract(vD / 4.2) > .62) discard; gl_FragColor = vec4(1.5, .42, .24, uA); }' })); this.lines.frustumCulled = false; this.lines.renderOrder = 12; this.group.add(this.lines); }
    if (this.lines) { const P = this.lines.geometry.attributes.position, D = this.lines.geometry.attributes.aD, at = (p, c, m) => { const o = c >= 0 && m ? this.off[c] : [0, 0, 0]; return m === 2 ? [p[0], p[1] + o[1], p[2]] : [p[0] + o[0], p[1] + o[1], p[2] + o[2]]; }; X.lines.forEach((l, i) => { const a = at(l.a, l.ca, l.ma), b = at(l.b, l.cb, l.mb); P.setXYZ(i * 2, ...a); P.setXYZ(i * 2 + 1, ...b); D.setX(i * 2, 0); D.setX(i * 2 + 1, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])); }); P.needsUpdate = D.needsUpdate = true; this.lines.visible = t > .05; this.lines.material.uniforms.uA.value = clamp(t * 1.2); }
  }
  // room names: a dot in the room, a line, and the name in a column on that side
  labels(H, cam, dt = .016) {
    if (!this.rows.length || this.w.rig.flying) { for (const r of this.rows) r.n.style.opacity = 0; this.lt = 0; return; } this.lt = (this.lt || 0) + dt; const v = new THREE.Vector3(), W = innerWidth, Q = innerHeight, small = W < 701; const mid = v.set(...U(228800, -144100, 13000)).project(cam).x * .5 * W + W / 2; const L = [], R = [];
    for (const r of this.rows) { v.copy(r.p).project(cam); r.x = (v.x * .5 + .5) * W; r.y = (.5 - v.y * .5) * Q; (r.x < mid - 4 && !small || (small && r.x < W * .45) ? L : R).push(r); }
    const lay = (a, left) => { a.sort((p, q) => p.y - q.y); let y = small ? 150 : left ? Math.max(196, Q * .2) : Q * .13; for (const r of a) { r.ly = Math.max(y, r.y - r.h / 2); y = r.ly + r.h + 12; } const over = y - (Q - (small ? 330 : left ? 250 : 80)); if (over > 0) for (const r of a) r.ly -= over; }; lay(L, true); lay(R, false);
    const px = this.w.rig.cur.w ? Q / this.w.rig.cur.w : 1, reach = Math.min(29 * px, W * .36); this.rows.forEach((r, i) => { const left = L.includes(r), e = clamp((this.lt - i * .09) / .55), tx = small ? (left ? 14 : W - 14 - r.w) : left ? Math.max(20, mid - reach - r.w - 40) : Math.min(W - (W > 1000 ? 292 : 20) - r.w, mid + reach + 40), ty = r.ly, ex = left ? tx + r.w + 8 : tx - 8, ey = ty + Math.min(13, r.h / 2), n = r.n, d = n.children[0], l = n.children[1], s = n.children[2]; n.style.opacity = 1; d.style.transform = `translate(${r.x}px, ${r.y}px)`; d.style.opacity = e; const a = Math.atan2(ey - r.y, ex - r.x), q = Math.hypot(ex - r.x, ey - r.y) * ease(e); l.style.width = q + 'px'; l.style.transform = `translate(${r.x}px, ${r.y}px) rotate(${a}rad)`; s.style.transform = `translate(${tx}px, ${ty}px)`; s.style.opacity = clamp((this.lt - .4 - i * .09) / .35); s.style.textAlign = left ? 'right' : 'left'; });
  }
}
const distMin = (p) => p.w * .22 / (2 * Math.tan(p.fov * RAD / 2)), distMax = (p) => p.w * 2.4 / (2 * Math.tan(p.fov * RAD / 2));
