// The moving pictures behind the menu. Every one is a slow camera move: round something, panning from side to side, or creeping
// along. They follow the cards of the Unreal version (EB Experience Menu); only the gallery wall is a place of its own.
import * as THREE from 'three';
import { G, LIGHT, withGlobals } from './glsl.js';
import { GALLERY, RAD } from './config.js';
import { dirOf } from './rig.js';
import { clamp } from './sky.js';

const S = 3.9, W = 2.9, H = W * 9 / 16, Y = 1.78;           // the gallery wall: spacing, picture width and height, height of their centre (m)

export class Shots {
  constructor(world) { this.w = world; this.on = null; this.t = 0; this.d = new THREE.Vector3(); this.f = new THREE.Vector3(); }
  start(c) { this.stop(); this.on = c.cam; this.t = 0; const R = this.w.R; R.alt = c.cam.move === 'gallery' ? (this.room ||= this._room()).scene : null; if (this.w.props) this.w.props(c.id); const m = this.w.person, q = c.cam.sit; if (q && m) { m.root.position.set(q[0], q[1], q[2]); m.root.rotation.y = -q[3] * RAD; this.w.ways._see(m, true); this.w.figure(m); } if (c.cam.screen) (this.screen ||= this._screen()).show(true); this.update(0); }
  stop() { if (!this.on) return; if (this.on.screen) this.screen.show(false); if (this.on.sit) this.w.figure(null); this.on = null; this.w.R.alt = null; if (this.w.props) this.w.props(null); }
  update(dt) {
    const s = this.on, cam = this.w.R.camera, t = this.t += dt, asp = cam.aspect, d = this.d, wide = asp > 1.25; let yaw = s.yaw, pitch = s.pitch; const P = cam.position; if (s.sit && this.w.fig) this.w.fig.sit(dt);
    if (s.move === 'orbit') { yaw = s.arc ? s.arc[0] + s.arc[1] * Math.sin(s.arc[2] + t * s.speed / s.arc[1]) : yaw + s.speed * t; const D = s.dist * (wide ? 1 : s.far || 1); if (s.dof) s.dof[0] = D; dirOf(yaw, pitch, d); P.set(...s.c).addScaledVector(d, -D); }
    else if (s.move === 'pan') { yaw += s.range * Math.sin(t * s.speed / s.range); P.set(...s.p); dirOf(yaw, pitch, d); }
    else if (s.move === 'drift') { dirOf(yaw, pitch, d); const k = s.range * Math.sin(t * s.speed / s.range), a = yaw * RAD, [r, u, f] = s.dir || [1, 0, 0]; P.set(s.p[0] + (-Math.sin(a) * r + d.x * f) * k, s.p[1] + (u + d.y * f) * k, s.p[2] + (Math.cos(a) * r + d.z * f) * k); }
    else { const L = this.room.n * S, x = (t * .26) % L; P.set(x, 1.62, wide ? 3.7 : 4.3); yaw = -90 + (wide ? 25 : 13); pitch = 1.2; dirOf(yaw, pitch, d); this.room.load(x); }
    cam.up.set(0, 1, 0); cam.lookAt(this.f.copy(P).add(d)); cam.fov = 2 * Math.atan(Math.tan(s.fov * RAD / 2) * clamp(1.3 / asp, 1, 1.55)) / RAD; cam.near = .1; cam.far = 70000;
    const o = (wide ? s.off : s.offN) || [0, 0]; if (o[0] || o[1]) cam.setViewOffset(1000 * asp, 1000, -o[0] * 1000 * asp, o[1] * 1000, 1000 * asp, 1000); else if (cam.view) cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  }
  warm() { this.room ||= this._room(); this.screen ||= this._screen(); }      // pictures ready before anyone gets to those pages
  // what the shadows and the soft focus should look at
  focus(v) { const s = this.on; if (s.c) return v.set(...s.c); return v.copy(this.w.R.camera.position).addScaledVector(this.d, s.focus || 8); }

  // a film on a screen inside the sound dome, and its light on the stage
  _screen() {
    const g = new THREE.Group(), v = document.createElement('video'); v.muted = v.loop = v.playsInline = true; v.preload = 'auto'; const pic = new THREE.TextureLoader().load('film/24-shot-20.jpg'), mov = new THREE.VideoTexture(v); mov.colorSpace = THREE.NoColorSpace; const t = { value: pic }, k = { value: 1 }; v.addEventListener('playing', () => { t.value = mov; });
    const vs = 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }', scr = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 4.95), new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t }, vertexShader: vs, fragmentShader: 'varying vec2 vU; uniform sampler2D t; void main(){ vec2 e = min(vU, 1. - vU) * vec2(8.8, 4.95); vec3 c = pow(texture2D(t, vU).rgb, vec3(2.2)); gl_FragColor = vec4(c * .62 * smoothstep(0., .05, min(e.x, e.y)) + .0015, 1.); }' })); scr.rotation.y = Math.PI / 2; scr.position.set(-524.2, 114.78, 77.8);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(13, 11), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t, k, uTime: G.uTime }, vertexShader: vs, fragmentShader: 'varying vec2 vU; uniform sampler2D t; uniform float uTime; void main(){ vec3 c = vec3(0.); for (int i = 0; i < 6; i++) c += pow(texture2D(t, vec2((float(i) + .5) / 6., .3)).rgb, vec3(2.2)); c /= 6.; float a = exp(-vU.y * 3.2) * smoothstep(.5, .12, abs(vU.x - .5)) * smoothstep(0., .03, vU.y); gl_FragColor = vec4((c * .8 + .012) * a * .42, 1.); }' })); fl.rotation.set(-Math.PI / 2, 0, -Math.PI / 2); fl.position.set(-524.1 + 5.5, 111.80, 77.8); fl.renderOrder = 8;
    g.add(scr, fl); g.visible = false; this.w.R.scene.add(g); return { show: (on) => { g.visible = on; if (on) { if (!v.src) v.src = 'film/24-shot-20.mp4'; v.play().catch(() => { }); } else v.pause(); } };
  }

  // ---------------------------------------------------------------- the gallery: framed renderings on a dark wall, lit one by one, over a polished floor
  _room() {
    const scene = new THREE.Scene(), pics = ['village', 'lucky6-night', 'hall-air', 'dome', 'exploded', 'labyrinth-night', 'town', 'snow', 'landing', 'rainbow'], n = pics.length, u = { uTex: G.uTex }, com = `precision highp float; precision highp sampler2DArray; varying vec3 vP; varying vec3 vN; varying vec2 vU; uniform sampler2DArray uTex;
      float pool(float x){ float c = (fract(x / ${S.toFixed(2)} + .5) - .5) * ${S.toFixed(2)}; return exp(-c * c / 1.5) + .06; }
      vec3 far(vec3 c, float y){ float d = distance(cameraPosition, vP); return mix(vec3(.010, .0085, .0080), c, exp(-d * d * .0042)) * y; }`, vs = 'varying vec3 vP, vN; varying vec2 vU; void main(){ vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vP = w.xyz; vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal); vU = uv; gl_Position = projectionMatrix * viewMatrix * w; }', vs1 = vs.replace('instanceMatrix * ', '').replace('mat3(instanceMatrix) * ', '');
    const L = n * S, tile = 3, X0 = -2 * S, all = n + 9, M = new THREE.Matrix4(), mirror = new THREE.Group(), main = new THREE.Group(); mirror.scale.y = -1; scene.add(mirror, main);
    const lit = (g, m) => { const a = new THREE.Mesh(g, m), b = new THREE.Mesh(g, m); a.frustumCulled = b.frustumCulled = false; main.add(a); mirror.add(b); return a; };
    const wall = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: u, vertexShader: vs1, fragmentShader: `${com} void main(){ vec2 p = vP.xy; p.y = abs(p.y); vec4 t = texture(uTex, vec3(p / 2.7, 1.)); float brd = smoothstep(.0, .012, abs(fract(p.y / .32) - .5) * .32 - .148); float c = (fract(p.x / ${S.toFixed(2)} + .5) - .5) * ${S.toFixed(2)}; vec2 q = abs(vec2(c, p.y - ${(Y - .09).toFixed(3)})) - vec2(${(W / 2 + .05).toFixed(3)}, ${(H / 2 + .05).toFixed(3)}); float sh = length(max(q, 0.)) + min(max(q.x, q.y), 0.);
      vec3 b = vec3(.215, .150, .112) * (.80 + (t.r - .5) * 1.1) * (1. - brd * .30); float l = pool(p.x) * smoothstep(4.9, 2.5, p.y) * (.34 + .66 * smoothstep(-.3, 2.1, p.y)); vec3 k = b * (vec3(.05, .045, .05) + vec3(2.5, 1.78, 1.12) * l * mix(.32, 1., smoothstep(-.02, .30, sh))); gl_FragColor = vec4(far(k, 1.), 1.); }` });
    lit(new THREE.PlaneGeometry(L + 40, 7).translate(L / 2 + 10, 3.5, 0), wall);
    const fm = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: u, vertexShader: vs, fragmentShader: `${com} void main(){ vec3 N = normalize(vN); float l = pool(vP.x); vec3 c = vec3(.022, .019, .017) * (.2 + l * (1.2 + 2.6 * max(abs(N.y), 0.) + max(N.z, 0.))); gl_FragColor = vec4(far(c, 1.), 1.); }` }), T = .055, D = .07;
    const bar = (w, h, x, y) => { const g = new THREE.BoxGeometry(w, h, D).translate(x, y, D / 2 + .01); for (const G_ of [main, mirror]) { const m = new THREE.InstancedMesh(g, fm, all); for (let i = 0; i < all; i++) m.setMatrixAt(i, M.makeTranslation(X0 + i * S, Y, 0)); m.frustumCulled = false; G_.add(m); } }; bar(W + 2 * T, T, 0, H / 2 + T / 2); bar(W + 2 * T, T, 0, -H / 2 - T / 2); bar(T, H, W / 2 + T / 2, 0); bar(T, H, -W / 2 - T / 2, 0);
    const TL = new THREE.TextureLoader(), prep = (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }, mats = pics.map(k => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...u, t: { value: prep(TL.load(`gallery/${k}-s.jpg`)) } }, vertexShader: vs, fragmentShader: `${com} uniform sampler2D t; void main(){ vec3 c = texture2D(t, vU).rgb; float y = clamp((abs(vP.y) - ${(Y - H / 2).toFixed(3)}) / ${H.toFixed(3)}, 0., 1.); c = c * (.62 + .80 * pool(vP.x) * (.72 + .28 * y)) * 1.12 + vec3(.010, .008, .006) * y; gl_FragColor = vec4(far(c, 1.), 1.); }` })), g = new THREE.PlaneGeometry(W, H).translate(0, 0, .03);
    for (let k = 0; k < n; k++) { const at = []; for (let i = 0; i < all; i++) if (((i - 2) % n + n) % n === k) at.push(X0 + i * S); for (const G_ of [main, mirror]) { const m = new THREE.InstancedMesh(g, mats[k], at.length); at.forEach((x, i) => m.setMatrixAt(i, M.makeTranslation(x, Y, 0))); m.frustumCulled = false; G_.add(m); } }
    // the floor lets the mirrored room show through, more at a shallow angle
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(L + 40, 9).rotateX(-Math.PI / 2).translate(L / 2 + 10, 0, 4.4), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: vs1, fragmentShader: `${com} void main(){ vec4 t = texture(uTex, vec3(vP.xz / 3.1, 1.)); vec3 V = normalize(cameraPosition - vP); float F = pow(1. - clamp(V.y, 0., 1.), 3.2); float l = pool(vP.x) * exp(-vP.z * .55); vec3 c = vec3(.060, .046, .037) * (.7 + (t.r - .5) * 1.1) * (.10 + 1.9 * l); float a = 1. - clamp(.10 + .52 * F - (t.r - .5) * .22, .04, .62); gl_FragColor = vec4(far(c, 1.), a); }` })); fl.renderOrder = 5; fl.frustumCulled = false; scene.add(fl);
    const full = new Set(); let busy = false;
    return { scene, n, load: (x) => { if (busy) return; for (let i = 0; i < 4; i++) { const k = (Math.floor(x / S + .5) + i) % n; if (!full.has(k)) { full.add(k); busy = true; TL.load(`gallery/${pics[k]}.jpg`, (t) => { const o = mats[k].uniforms.t.value; mats[k].uniforms.t.value = prep(t); o.dispose(); busy = false; }, undefined, () => { busy = false; }); return; } } } };
  }
}

// the sheets on the drawing table and the light panel under them
export function makeSheets(scene) {
  const L = new THREE.TextureLoader(), g = new THREE.Group(), y = 134.122; scene.add(g);
  const vs = 'varying vec2 vU; varying vec3 vW; void main(){ vU = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
  const add = (w, h, x, z, turn, up, src) => { let t = null; if (src) { t = L.load(src); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: withGlobals({ t: { value: t } }), vertexShader: vs, fragmentShader: `precision highp float; varying vec2 vU; varying vec3 vW; uniform sampler2D t; ${LIGHT} void main(){ clipCut(vW); ${src ? 'vec3 c = texture2D(t, vU).rgb * vec3(1., .97, .91);' : 'vec3 c = vec3(.92, .90, .84);'} float sh = sunShadow(vW, vec3(0., 1., 0.)); vec3 l = uSkyCol * .5 + uSunCol * .22 * max(uSun.y, 0.) * sh + vec3(${src ? '1., .87, .68' : '1.5, 1.27, .94'}) * mix(.10, .30, uNight); vec3 k = c * l; if (uFlat > 0.) k = mix(k, c * .8, uFlat); gl_FragColor = vec4(fogged(k, vW, cameraPosition), 1.); }` }));
    m.rotation.set(-Math.PI / 2, 0, Math.PI + turn * RAD); m.position.set(x, y + up, z); g.add(m); return m; };
  add(2.04, .90, 2287.89 - 2760, 76.98, 0, -.0025); add(.84, .594, 2288.31 - 2760, 76.94, 5.7, .002, 'data/sheet-a.webp'); add(.78, .594, 2287.52 - 2760, 77.14, -4, .0012, 'data/sheet-b.webp'); return g;
}
