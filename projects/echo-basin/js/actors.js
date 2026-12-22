// The moving figures: the walker, the small drone and the hawk. All of them are lit like the town around them.
import * as THREE from 'three';
import { G, LIGHT, NOISE, withGlobals } from './glsl.js';
import { LAYER } from './render.js';

export const A = { uLamp: { value: 0 }, uIn: { value: 0 } };           // lamp light near the figure, and how far it is under a roof
// kinds: 0 skin, 1 cloth, 2 leather and rubber, 3 shell and paint, 4 flight feather, 5 light, 6 eye and lens, 7 small feathers and down, 8 metal, 9 hair
const FRAG = /* glsl */`
precision highp float;
varying vec3 vW, vN, vR; varying vec4 vC; varying vec3 vU; flat varying float vK; uniform float uLamp, uIn;
${LIGHT} ${NOISE}
void main(){
  vec3 V = normalize(cameraPosition - vW), Ng = normalize(vN); if (!gl_FrontFacing && vK > 3.5 && vK < 4.5) Ng = -Ng; if (dot(Ng, V) < -.2) Ng = -Ng;
  vec3 c = vC.rgb, N = Ng; float ao = vC.a * mix(1., .42, uIn), rough = .8, metal = 0., through = 0., fuzz = 0.; int k = int(vK + .5);
  if (k == 5) { gl_FragColor = vec4(fogged(c * 3.2, vW, cameraPosition), 1.); return; }
  if (k == 0) { rough = .52; c *= .94 + .12 * vn(vR.xy * 160.); fuzz = .06; }
  else if (k == 1) { vec3 p = vR * 420.; float w = vn(p.xy) * .5 + vn(p.zy * .9 + 7.) * .5; c *= .80 + .40 * w; c *= .93 + .14 * vn(vR.xy * 14. + vR.z * 9.); N = normalize(N + (vec3(vn(p.yz + 3.), vn(p.xz + 5.), vn(p.xy + 9.)) - .5) * .22); rough = .93; fuzz = .16; }
  else if (k == 2) { float w = vn(vR.xz * 130. + vR.y * 90.); c *= .84 + .32 * w; rough = .58 + .2 * w; }
  else if (k == 3) { rough = .34; }
  else if (k == 6) { rough = .06; }
  else if (k == 8) { rough = .36; metal = .75; }
  else if (k == 9) { float w = vn(vec2(atan(vR.z, vR.x) * 60., vR.y * 26.)); c *= .62 + .76 * w; rough = .55; fuzz = .05; }
  else if (k == 7) { vec2 p = vec2(vR.x * 70., atan(vR.z, vR.y) * 6.); float r = floor(p.x); p.y += mod(r, 2.) * .5; vec2 f = fract(p) - .5; float e = smoothstep(.62, .2, length(f * vec2(1., .9))); c *= .62 + .46 * e + .16 * (h21(floor(p)) - .5); rough = .9; fuzz = .10; }
  else if (k == 4) {                                       // vU: across the vane, along the feather, and what kind of feather (+ a random part)
    float u = vU.x, v = vU.y, ty = floor(vU.z), id = fract(vU.z) * 17.; float px = fwidth(v) * 40.; if (dot(normalize(vN), V) < 0. && ty < 2.5) { c = ty > 1.5 ? vec3(.56, .37, .27) : vec3(.60, .53, .45); ty = ty > 1.5 ? 6. : 4.; }
    float bar = smoothstep(.32, .60, .5 + .5 * sin(v * 26. + id)) * smoothstep(.02, .2, v);
    c *= 1. - .05 * sin((v * 60. + abs(u) * 9.) * 3.1) * smoothstep(1.2, .3, px);
    if (ty < 1.5) { c *= 1. - .34 * bar * (1. - .5 * v); c = mix(c, vec3(.016, .012, .010), (ty < .5 ? smoothstep(.46, .82, v) * .85 : smoothstep(.84, .97, v) * .55)); }
    else if (ty < 2.5) { c = mix(c, vec3(.022, .014, .011), smoothstep(.875, .89, v) * smoothstep(.945, .93, v) * .9); c = mix(c, vec3(.60, .46, .33), smoothstep(.955, .985, v) * .8); }
    else if (ty < 4.5 && ty > 3.5) { c *= 1. - .36 * bar * smoothstep(.05, .3, abs(u)); c = mix(c, vec3(.030, .026, .024), smoothstep(.78, .94, v) * .8); }
    c = mix(c, c * 1.6 + vec3(.035, .024, .014), smoothstep(.76, 1., abs(u)) * .34 * (ty > 2.5 && ty < 3.5 ? 1.5 : .7)); c = mix(c, c * .42, smoothstep(.075, .02, abs(u)) * smoothstep(1.4, .4, px * .6));
    rough = .82; through = ty > 2.5 && ty < 3.5 ? .10 : .42; fuzz = .05;
  }
  float up = max(N.y, 0.); weather(c, rough, metal, N, up, .5, .0 * ao);
  vec3 o = shade(c, rough, metal, N, Ng, ao, uLamp * (.55 + .45 * N.y), vW, V); float nv = clamp(dot(N, V), 0., 1.);
  if (fuzz > 0.) o += c * fuzz * pow(1. - nv, 3.) * (uSkyCol + uSunCol * .35 * townShadow(vW, Ng)) * ao;
  if (k == 0) o += c * vec3(.30, .075, .03) * uSunCol * smoothstep(-.35, .25, dot(N, uSun)) * smoothstep(.65, .0, dot(N, uSun)) * .22 * townShadow(vW, Ng);
  if (through > 0.) o += c * vec3(1.25, .92, .62) * uSunCol * max(dot(-N, uSun), 0.) * through * townShadow(vW, -Ng) * .5;
  gl_FragColor = vec4(fogged(o, vW, cameraPosition), 1.);
}`;
const HEAD = 'attribute vec4 aC; attribute float aK; varying vec3 vW, vN, vR; varying vec4 vC; varying vec3 vU; flat varying float vK;\n';
export const PLAIN = HEAD + 'void main(){ vC = aC; vK = aK; vR = position; vU = vec3(0.); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }';
// a figure's mesh, and its twin that is only drawn into the figure's own shadow map
export function figure(geo, vert, uniforms = {}, Mesh = THREE.Mesh) {
  const u = withGlobals({ ...A, ...uniforms }), m = new Mesh(geo, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: u, vertexShader: vert, fragmentShader: FRAG })), s = new Mesh(geo, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: u, vertexShader: vert, fragmentShader: 'void main(){ gl_FragColor = vec4(1.); }', polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 4 }));
  m.frustumCulled = s.frustumCulled = false; s.layers.set(LAYER.ACTOR); const g = new THREE.Group(); g.add(m, s); g.mesh = m; g.twin = s; return g;
}
// collects simple solids into one geometry
export class Kit {
  constructor() { this.P = []; this.N = []; this.C = []; this.K = []; this.I = []; this.n = 0; }
  add(geo, at, col, kind = 3, ao = 1) { const M = at && at.isMatrix4 ? at : new THREE.Matrix4().makeTranslation(...(at || [0, 0, 0])), g = geo.clone().applyMatrix4(M), p = g.attributes.position, n = g.attributes.normal, I = g.index ? g.index.array : [...Array(p.count).keys()]; for (let i = 0; i < p.count; i++) { this.P.push(p.getX(i), p.getY(i), p.getZ(i)); this.N.push(n.getX(i), n.getY(i), n.getZ(i)); this.C.push(...col, typeof ao === 'function' ? ao(p.getX(i), p.getY(i), p.getZ(i)) : ao); this.K.push(kind); } for (const i of I) this.I.push(i + this.n); this.n += p.count; return this; }
  done() { const g = new THREE.BufferGeometry(), f = (k, a, n) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), n)); f('position', this.P, 3); f('normal', this.N, 3); f('aC', this.C, 4); f('aK', this.K, 1); g.setIndex(this.I); return g; }
}
const at = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz));

// ---------------------------------------------------------------- the small drone: 25 cm between its motors, nose towards +x
export function makeDrone() {
  const root = new THREE.Group(), K = new Kit(), pale = [.56, .54, .50], dark = [.030, .031, .034], mid = [.15, .15, .155], rust = [.47, .040, .020];
  const slab = (pts, h, b, y) => { const s = new THREE.Shape(); pts.forEach(([x, z], i) => { const [px, pz] = pts[(i + pts.length - 1) % pts.length], [nx, nz] = pts[(i + 1) % pts.length], k = .30, a = [x + (px - x) * k, z + (pz - z) * k], c = [x + (nx - x) * k, z + (nz - z) * k]; i ? s.lineTo(...a) : s.moveTo(...a); s.quadraticCurveTo(x, z, ...c); }); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 4, curveSegments: 6 }); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); g.scale(1, 1, -1); const I = g.index; if (!I) { const p = g.attributes.position.array, n = g.attributes.normal.array; for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) { let t = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = t; t = n[i + 3 + k]; n[i + 3 + k] = n[i + 6 + k]; n[i + 6 + k] = t; } } return g; };
  const hull = [[.108, .018], [.108, -.018], [.062, -.040], [-.066, -.040], [-.098, -.024], [-.098, .024], [-.066, .040], [.062, .040]];
  K.add(slab(hull, .026, .009, -.014), 0, pale, 3, (x, y) => y < -.012 ? .55 : 1); K.add(slab(hull.map(([x, z]) => [x * .74 - .012, z * .78]), .010, .005, .020), 0, dark, 3); K.add(new THREE.BoxGeometry(.012, .003, .046), [.058, .0225, 0], rust, 3); K.add(new THREE.BoxGeometry(.034, .002, .010), [-.040, .0355, 0], mid, 3);
  for (let i = 0; i < 4; i++) K.add(new THREE.SphereGeometry(.0016, 8, 6), [-.052 + i * .008, .0366, .010], [.25, .9, .45], 5);
  const mot = []; for (const [fx, fz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const a = new THREE.Vector3(fx * .058, .002, fz * .036), b = new THREE.Vector3(fx * .118 + (fx > 0 ? .006 : -.004), .010, fz * .128), d = b.clone().sub(a), L = d.length(), g = new THREE.CapsuleGeometry(.0085, L, 4, 12); g.scale(1.25, 1, .72); const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); K.add(g, new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(.5), q, new THREE.Vector3(1, 1, 1)), fx > 0 ? pale : pale, 3, .9);
    K.add(new THREE.CylinderGeometry(.0135, .0145, .024, 20), [b.x, b.y + .006, b.z], dark, 8); K.add(new THREE.CylinderGeometry(.0112, .0128, .010, 20), [b.x, b.y + .023, b.z], [.42, .42, .43], 8); K.add(new THREE.CylinderGeometry(.0030, .0030, .010, 10), [b.x, b.y + .032, b.z], dark, 8);
    K.add(new THREE.CapsuleGeometry(.0052, fx > 0 ? .040 : .026, 3, 8), [b.x, b.y - (fx > 0 ? .028 : .020), b.z], pale, 3, .8); K.add(new THREE.SphereGeometry(.0046, 10, 8), [b.x - fx * .004, b.y - .006, b.z + fz * .0132], fx > 0 ? (fz > 0 ? [.10, 1., .30] : [1., .06, .03]) : [1., .92, .78], 5); mot.push([b.x, b.y + .034, b.z, fx * fz]);
  }
  K.add(new THREE.BoxGeometry(.012, .016, .040), [.103, -.012, 0], mid, 3, .7); K.add(new THREE.BoxGeometry(.026, .010, .004), [.116, -.018, .020], mid, 3, .7);
  root.add(figure(K.done(), PLAIN));
  const C = new Kit(); C.add(new THREE.SphereGeometry(.0165, 20, 14), [0, 0, 0], dark, 3); C.add(new THREE.CylinderGeometry(.0105, .0115, .012, 20), at(.014, 0, 0, 0, 0, -Math.PI / 2), mid, 3); C.add(new THREE.SphereGeometry(.0092, 16, 10), at(.0175, 0, 0, 0, 0, 0, .45, 1, 1), [.010, .014, .024], 6); const eye = figure(C.done(), PLAIN); eye.position.set(.118, -.020, 0); root.add(eye);
  // two blades a rotor, and the blur they become at speed
  const blade = (dir) => { const P = [], N = [], I = [], n = 9; for (const e of [1, -1]) { const o = P.length / 3; for (let i = 0; i <= n; i++) { const t = i / n, r = .006 + t * .082, c = .0135 * Math.pow(Math.sin(Math.PI * Math.min(1, t * .82 + .10)), .55) * (1 - .35 * t), tw = (.42 - .30 * t) * dir; for (const s of [-1, 1]) { P.push(r * e, s * c * Math.sin(tw) * .5, s * c * e * (s * dir > 0 ? .62 : 1)); N.push(0, 1, 0); } } for (let i = 0; i < n; i++) { const a = o + i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; };
  const disc = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: withGlobals({ uV: { value: 0 } }), vertexShader: 'varying vec2 vP; varying vec3 vW; void main(){ vP = position.xz; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: `precision highp float; varying vec2 vP; varying vec3 vW; uniform float uV; ${LIGHT} void main(){ float r = length(vP) / .088; if (r > 1. || uV < .02) discard; float a = atan(vP.y, vP.x), s = .72 + .28 * sin(a * 2. + uTime * 19.); float k = smoothstep(.06, .2, r) * smoothstep(1., .93, r) * (.13 + .10 * r) * s * uV, tip = smoothstep(.86, .90, r) * smoothstep(1., .96, r); vec3 c = mix(vec3(.05), vec3(.62, .58, .50), tip) * (uSkyCol + uSunCol * .3); gl_FragColor = vec4(fogged(c, vW, cameraPosition), k * (1. + tip * .5)); }` });
  const props = mot.map(([x, y, z, d]) => { const k = new Kit(); k.add(blade(d), [0, 0, 0], dark, 3); k.add(new THREE.CylinderGeometry(.0055, .0060, .006, 14), [0, 0, 0], mid, 3); const b = figure(k.done(), PLAIN), s = new THREE.Mesh(new THREE.CircleGeometry(.09, 40).rotateX(-Math.PI / 2), disc); s.renderOrder = 12; b.position.set(x, y, z); s.position.set(x, y + .002, z); root.add(b, s); return { b, d }; });
  root.visible = false; let spin = 0; return { root, eye, r: .34, update(dt, power) { spin += dt * (30 + power * 34); disc.uniforms.uV.value = Math.min(1, power * 1.4); for (const p of props) p.b.rotation.y = spin * p.d; } };
}
