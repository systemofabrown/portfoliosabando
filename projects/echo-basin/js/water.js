// The waterfall behind the tower: water spills from the upper pool, runs down the copper scales on both sides of the tower,
// lands on the stone ledge and spreads out on the pool below. Shapes and shaders are those of the Unreal version (eb_waterfall),
// with the splash, spatter and spray that were kept for renders there.
import * as THREE from 'three';
import { LIGHT, NOISE, POND, withGlobals } from './glsl.js';
import { mulberry } from './matgen.js';

const WD = 5.10064, LEN = 10.29776, HIT = 1.70484, PW = 4.48395;   // metres: width of the fall, its length along the water, where it lands on the scales; width of the upper pool
const VS = 'attribute vec4 aU; varying vec3 vW, vN; varying vec4 vU; void main(){ vU = aU; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * w; }';
const HEAD = /* glsl */`
precision highp float; varying vec3 vW, vN; varying vec4 vU; uniform float uLan, uSeed, uOpa;
${LIGHT} ${NOISE}
#define T uTime
#define sat(x) clamp(x, 0., 1.)
vec3 lan(vec3 w){ vec3 a = w - vec3(-456.34, 141.5, 77.35), b = w - vec3(-456.34, 147.5, 77.35); return vec3(1., .72, .42) * uLan * (1.5 / (1. + dot(a, a) * .32) + 1.5 / (1. + dot(b, b) * .32)); }     // the lights inside the tower
vec3 V;
// light on water: some of it goes in and comes back white, some is mirrored. Returns colour already multiplied by its cover
vec4 wet(vec3 col, float op, vec3 N, vec3 Ng, float rough, float open){
  if (dot(N, V) < .03) N = normalize(N + V * (.03 - dot(N, V)) * 1.05); float sh = sunShadow(vW, Ng) * cloudShade(vW), nl = sat(dot(N, uSun) * .5 + .5); nl *= nl;
  vec3 amb = mix(uGndCol, uSkyCol, N.y * .5 + .5) * open + uHorCol * .25 * open; amb = mix(amb, vec3(dot(amb, vec3(.30, .52, .18))), .42); vec3 d = col * (.3183 * uSunCol * nl * sh * .84 + amb + lan(vW) * .55 + uNight * vec3(.20, .13, .075));
  float nv = clamp(dot(N, V), .03, 1.), F = .02 + .98 * pow(1. - nv, 5.); vec3 R = reflect(-V, N), wall = mix(uGndCol * .5, uSkyCol * .22, .5) + lan(vW) * .10; vec3 m = mix(wall, skyLite(normalize(vec3(R.x, abs(R.y), R.z))), smoothstep(.05, .75, R.y) * open);
  float g = ggx(sat(dot(N, normalize(uSun + V))), max(rough * rough, .012)); vec3 s = m * F + uSunCol * min(g * .05, 9.) * sh * (.25 + F); float a = max(op, F * .7); return vec4(d * op + s * max(uOpa, .4), a); }
void put(vec4 c){ if (c.a < .004) discard; vec3 k = fogged(c.rgb / c.a, vW, cameraPosition); gl_FragColor = vec4(k * c.a, c.a); }
void start(){ clipCut(vW); if (uFlat > .5) discard; V = normalize(cameraPosition - vW); }
`;
// the falling water. v = metres along the water from the brink; HIT = where the tongue of water lands on the scales
const SHEET = HEAD + /* glsl */`void main(){ start(); float u = vU.x, v = vU.y, W = ${WD}, fall = v - T * 2.6, S = uSeed;
  float a1 = vn(vec2(u * W * 8. + S, fall * .5)), a2 = vn(vec2(u * W * 21. + 3.1 + S, fall + 1.3)), a3 = vn(vec2(u * W * 52. + 7.7 + S, fall * 2.2 - 2.)), strand = sat(a1 * .45 + a2 * .33 + a3 * .22);
  float pulse = vn(vec2(u * W * 1.6 + S, fall * .22)), gap = smoothstep(.18, .42, vn(vec2(u * W * 4. + 5. + S, fall * .3))), aer = smoothstep(.5, .76, strand + (pulse - .5) * .3);
  float glass = sat(vn(vec2(u * W * 9. + S * 1.7, v * .5 - T * .9)) * .65 + vn(vec2(u * W * 23. + 2.2 + S, v * .9 - T * 1.6)) * .35), tongue = 1. - smoothstep(${HIT} * .55, ${HIT} * .95, v), q = (v - ${HIT}) / .28;
  float hit = exp(-q * q) * (.55 + .45 * strand), foot = sat((v - ${(LEN - 1.9).toFixed(3)}) / 1.2), casc = 1. - tongue, foamC = sat(aer * .95 + foot * (.45 + .55 * strand)), tear = smoothstep(.62, .9, glass) * sat(v / ${HIT});
  float foam = sat(foamC * casc + hit * 1.25 + tongue * tear * .5), edge = smoothstep(0., .05, u) * smoothstep(1., .95, u), opC = sat((.09 + .32 * smoothstep(.2, .6, strand)) * (.30 + .70 * gap) + foam * .52), opT = sat(.24 + .32 * glass + foam * .55), op = mix(opC, opT, tongue) * edge * uOpa;
  vec3 clear = vec3(.46, .60, .64), col = mix(mix(vec3(.55, .68, .72), clear, tongue), vec3(.93, .96, .98), foam);
  // the surface: ribs of water that run down with it
  vec3 Ng = normalize(vN); if (dot(Ng, V) < 0.) Ng = -Ng; vec3 X = normalize(vec3(-Ng.z, 0., Ng.x) + vec3(0., 0., 1e-3)), Y = cross(Ng, X); float e = .012, f = v * .9 - T * 1.75; vec2 p = vec2(u * W * 10. + S, f), k = vec2(u * W * 27. + S, f * 2.1);
  float h0 = vn(p) * .62 + vn(k) * .38, hu = vn(p + vec2(e * 10., 0.)) * .62 + vn(k + vec2(e * 27., 0.)) * .38, hv = vn(p + vec2(0., e * 6.)) * .62 + vn(k + vec2(0., e * 12.)) * .38; vec3 N = normalize(Ng - (X * (hu - h0) + Y * (hv - h0)) / e * .034);
  put(wet(col, op, N, Ng, mix(.12, .5, foam), .62) * vec4(vec3(edge), edge)); }`;
// the upper pool running to the edge. vU.y = seconds of travel to the edge, vU.z = metres from it
const POOL = HEAD + POND + /* glsl */`float H(float u, float s){ return vn(vec2(u * ${PW} * 6., s * 2.2)) * .6 + vn(vec2(u * ${PW} * 15. + 2., s * 4.5)) * .4; }
void main(){ start(); float D = vU.z, u = vU.x, s = vU.y + T, W = ${PW}, fleck = smoothstep(.8, .93, vn(vec2(u * W * 14., s * 3.)) * .6 + vn(vec2(u * W * 31. + 4., s * 5. + 1.)) * .4) * (1. - smoothstep(.3, 1.4, D)), edge = smoothstep(0., .02, u) * smoothstep(1., .98, u), near = 1. - smoothstep(1.2, 2.6, D);
  float op = (.16 + .2 * (1. - smoothstep(0., .5, D))) * near * edge + fleck * .7 * edge, sp = (12. + 75. * exp(-D * 2.5)) / 100., e = .01, a0 = H(u, s), amp = .02 * (.25 + .75 * smoothstep(.03, .35, D)) * (1. - .7 * smoothstep(.5, 2., D)); vec3 U = vec3(0., 1., 0.), N = normalize(vec3(-(H(u, s + e / sp) - a0) / e * amp, 1., -(H(u + e / W, s) - a0) / e * amp)); N = normalize(mix(waveN(vW), N, near * .85));
  vec3 c = pond(vW, N, U, V, .85, lan(vW) * .5); vec4 k = wet(vec3(.9, .93, .95), fleck * .7 * edge, U, U, .5, .9); put(vec4(c * (1. - k.a) + k.rgb, 1.)); }`;
// lacy foam drifting out on the pool, dense at the foot
const FOAM = HEAD + /* glsl */`void main(){ start(); float u = vU.x, v = vU.y, W = ${WD}, d = v * 2.4; vec2 p = vec2(u * W * 2.2, d * 2.4 - T * .32); float a = vn(p) * .65 + vn(p * 2.1 + 4.3) * .35, b = vn(p * 3.7 + vec2(1.7, -T * .4));
  float lace = (1. - smoothstep(0., .05, abs(a - .5))) * .75 + (1. - smoothstep(0., .04, abs(b - .5))) * .45, churn = vn(vec2(u * W * 5. + T * .25, d * 5. - T * 1.1)), dense = (1. - smoothstep(.05, .55, d)) * (.55 + .45 * churn), fade = pow(sat(1. - v), 1.2), edge = smoothstep(0., .08, u) * smoothstep(1., .92, u);
  float op = sat(dense + lace * .75 * fade * (.4 + .6 * churn)) * fade * edge * .92; put(wet(vec3(.9, .93, .95), op, vec3(0., 1., 0.), vec3(0., 1., 0.), .6, .55) * vec4(1., 1., 1., 1.) * smoothstep(0., .02, op)); }`;
// rings and wave fronts where the water lands
const RIPPLE = HEAD + /* glsl */`float R(vec2 p){ float br = vn(vec2(p.x * 1.3, p.y * .8 - T * .4)), r = sin((p.y - T * .55) * 18. + br * 4.) * exp(-p.y * .9) * .5; r += sin((p.y - T * .75) * 31. + vn(vec2(p.x * 2.6, p.y * 1.7 - T)) * 6.) * exp(-p.y * 1.4) * .3;
  for (int k = 0; k < 3; k++) { float K = float(k), cs = .42 * (1. + K * .37); vec2 q = p / cs + vec2(K * 3.7, 0.), id = floor(q), f = fract(q) - .5; float r1 = h21(id + K * 17.), r2 = h21(id + 3.1 + K * 5.), r3 = h21(id + 7.7 + K); vec2 c = vec2(r1 - .5, r2 - .5) * .6; float per = .55 + r3 * .6, age = fract(T / per + r1), rr = length(f - c) * cs, z = (rr - age * .32) / .045; r += sin((rr - age * .32) * 70.) * exp(-z * z) * (1. - age) * exp(-p.y * 1.5) * .9; } return r; }
void main(){ start(); float d = vU.y, u = vU.x, aer = exp(-d * 2.2), edge = smoothstep(0., .06, u) * smoothstep(1., .94, u), op = (.06 + .3 * aer) * (1. - smoothstep(2.2, 4., d)) * edge, e = .006; vec2 p = vec2(u * ${WD}, d); float a0 = R(p), A = .0045 * (1. - smoothstep(9., 26., distance(cameraPosition, vW)));
  vec3 N = normalize(vec3((R(p + vec2(0., e)) - a0) / e * A, 1., -(R(p + vec2(e, 0.)) - a0) / e * A)); put(wet(mix(vec3(.10, .17, .19), vec3(.80, .84, .86), aer), op, N, vec3(0., 1., 0.), .1, .7) * edge * (1. - smoothstep(3., 4., d))); }`;
const SOFT = 'vec3 soft(){ return uSkyCol * .62 + uGndCol * .25 + uSunCol * .11 * sunShadow(vW, vec3(0., 1., 0.)) * cloudShade(vW) + lan(vW) * .5 + uNight * vec3(.12, .08, .05); }';
const MIST = HEAD + SOFT + /* glsl */`void main(){ start(); float u = vU.x, v = vU.y; vec2 p = vec2(u * ${WD} * 1.3, v * 2.2 - T * .28); float m = vn(p) * .6 + vn(p * 2.1 + 3.3) * .4, op = m * m * pow(sat(1. - v), 1.4) * smoothstep(0., .18, u) * smoothstep(1., .82, u) * .45; put(vec4(vec3(.88, .90, .92) * soft() * op, op)); }`;
// droplets: each is a small card on its own arc, started again somewhere slightly different every time it lands
const DROPS_V = /* glsl */`attribute vec3 iP; attribute vec4 iQ; uniform float uTime; uniform vec4 uL, uA, uB, uC; varying vec3 vW, vN; varying vec4 vU;
void main(){ vec2 C = position.xy; float life = mix(uL.x, uL.y, iQ.z), ph = uTime / life + iQ.w * 7.31, cyc = floor(ph), a = ph - cyc, t = a * life, c = mod(cyc, 997.); float h1 = fract(sin(c * 12.9898 + iQ.z * 78.233) * 43758.5453), h2 = fract(sin(c * 39.3468 + iQ.w * 11.1351) * 24634.6345), h3 = fract(sin(c * 73.1563 + iQ.z * 52.235 + iQ.w * 9.17) * 15372.1351);
  vec3 n = vec3(iQ.x, 0., iQ.y), g = vec3(-iQ.y, 0., iQ.x), up = vec3(0., 1., 0.), P = iP + g * (h2 - .5) * uB.x, v0 = n * mix(uL.z, uL.w, h1) + g * (h3 - .5) * uA.x + up * mix(mix(uA.y, uA.z, h3), .5 * uB.w * life, uA.w), p = P + v0 * t - up * (.5 * uB.w * t * t), vel = v0 - up * (uB.w * t), D = normalize(p - cameraPosition), vs = vel - D * dot(vel, D);
  float sl = length(vs); vec3 ay = sl > .01 ? vs / sl : normalize(up - D * dot(up, D)), ax = normalize(cross(D, ay)); float size = mix(uB.y, uB.z, h2) * (1. + uC.y * a); p += (C.x - .5) * size * ax + (C.y - .5) * size * (1. + sl * uC.x) * ay; vW = p; vN = n; vU = vec4(C, a, iQ.z + floor(ph) * 3.1); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`;
const DROP = HEAD + SOFT + /* glsl */`uniform vec4 uC; void main(){ start(); float r = length(vU.xy - .5) * 2., op = pow(sat(1. - r), 1.5) * smoothstep(0., .08, vU.z) * (1. - smoothstep(.8, 1., vU.z)) * uC.z; put(vec4(vec3(.86, .90, .93) * (soft() * 1.25 + uSkyCol * uC.w) * op, op)); }`;
const SPRAY = HEAD + SOFT + /* glsl */`uniform vec4 uC; void main(){ start(); vec2 c = vU.xy - .5; float r = length(c) * 2., n = vn(c * 3.5 + vec2(vU.w, vU.w * 1.7)) * .6 + vn(c * 7. + vU.w * 2.3 + vU.z * .6) * .4, op = sat(pow(sat(1. - r), 1.8) * (.45 + .75 * n) * smoothstep(0., .2, vU.z) * (1. - smoothstep(.45, 1., vU.z)) * uC.z); put(vec4(vec3(.88, .90, .92) * (soft() + uSkyCol * uC.w) * op, op)); }`;

export async function makeWater(world) {
  const J = await (await fetch('data/water.json')).json(), n = J.n, O = J.o, g = new THREE.Group(), uLan = { value: 0 }, mesh = (geo, vs, fs, order, own = {}) => { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: withGlobals({ uLan, uSeed: { value: 0 }, uOpa: { value: 1 }, ...own }), vertexShader: vs, fragmentShader: fs })); m.renderOrder = m.userData.order = order; m.frustumCulled = false; g.add(m); return m; };
  const at = (k, i, j) => [J[k].x[j][i] / 1000 + O[0], (Array.isArray(J[k].y[j]) ? J[k].y[j][i] : J[k].y[j]) / 1000 + O[1], J[k].z[i] / 1000 + O[2]];
  const grid = (k, uv) => { const rows = J[k].x.length, P = [], U = [], I = []; for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { P.push(...at(k, i, j)); U.push(i / (n - 1), ...uv(i, j)); } for (let j = 0; j < rows - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; I.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('aU', new THREE.Float32BufferAttribute(U, 4)); q.setIndex(I); q.computeVertexNormals(); return q; };
  const len = (k, i) => { const d = [0]; for (let j = 1; j < J[k].x.length; j++) { const a = at(k, i, j - 1), b = at(k, i, j); d.push(d[j - 1] + Math.hypot(a[0] - b[0], a[1] - b[1])); } return d.map(x => x - d[1]); }, along = {}; for (const k of ['sheet', 'inner']) along[k] = [...Array(n).keys()].map(i => len(k, i));
  const edge = (i) => J.foam.x[0][i] / 1000 + O[0] + .04, tau = (d) => { let s = 0; for (let k = 0; k < 40; k++) s += d / 40 / (.12 + .75 * Math.exp(-(k + .5) * d / 40 / .4)); return s; };
  // the whole upper pool, from the edge the water really leaves by to its back wall. It also covers the rim of the wall, which lies level with the water
  { const P = [], U = [], I = [], M = 20, zs = J.sheet.z, xs = J.sheet.x[1], from = (z) => { let k = 0; while (k < n - 2 && zs[k + 1] < z) k++; const t = (z - zs[k]) / (zs[k + 1] - zs[k]); return xs[k] + (xs[k + 1] - xs[k]) * t; };
    for (let j = 0; j < M; j++) for (let i = 0; i < n; i++) { const z = J.pool.z[i], b = from(z) / 1000, back = J.pool.x[J.pool.x.length - 1][i] / 1000, d = .02 + (back - b - .02) * Math.pow(j / (M - 1), 1.8); P.push(b + d + O[0], 148.7468, z / 1000 + O[2]); U.push(i / (n - 1), tau(d), d, 0); if (j && i) { const a = (j - 1) * n + i - 1; I.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); } }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('aU', new THREE.Float32BufferAttribute(U, 4)); q.setIndex(I); q.computeVertexNormals(); const m = mesh(q, VS, POOL, 6); Object.assign(m.material, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }); }
  mesh(grid('ripples', (i, j) => [edge(i) - at('ripples', i, j)[0], 0, 0]), VS, RIPPLE, 6.2); mesh(grid('foam', (i, j) => [(edge(i) - at('foam', i, j)[0]) / 2.4, 0, 0]), VS, FOAM, 6.4);
  mesh(grid('inner', (i, j) => [along.inner[i][j], 0, 0]), VS, SHEET, 6.6, { uSeed: { value: 13.7 }, uOpa: { value: .5 } }); mesh(grid('sheet', (i, j) => [along.sheet[i][j], 0, 0]), VS, SHEET, 7);
  // where droplets start: at the ledge, where it spills into the pool, where the tongue lands, and off the scales lower down
  const r = mulberry(7), low = world.R.T.phone ? .5 : 1, front = (i) => at('sheet', i, 62)[0] + .03, foot = at('sheet', 20, 62)[1] - .008, land = 148.738 - 1.5, pick = (m, f) => { const q = (m + r() * (1 - 2 * m)) * (n - 1), i = Math.min(q | 0, n - 2), t = q - i, z = (J.sheet.z[i] * (1 - t) + J.sheet.z[i + 1] * t) / 1000 + O[2], dx = (front(Math.min(i + 2, n - 1)) - front(Math.max(i - 2, 0))) / ((J.sheet.z[Math.min(i + 2, n - 1)] - J.sheet.z[Math.max(i - 2, 0)]) / 1000), l = Math.hypot(1, dx); return [f(i) * (1 - t) + f(i + 1) * t, z, -1 / l, dx / l]; };
  const drops = (N, start, L, A, B, C, fs, order) => { const P = [], Q = []; for (let i = 0; i < N * low; i++) { const s = start(i); P.push(s[0], s[1], s[2]); Q.push(s[3], s[4], r(), r()); } const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0], 3)); q.setIndex([0, 1, 2, 2, 1, 3]); q.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(P), 3)); q.setAttribute('iQ', new THREE.InstancedBufferAttribute(new Float32Array(Q), 4)); q.instanceCount = P.length / 3; const v = (a) => ({ value: new THREE.Vector4(...a) }); return mesh(q, DROPS_V, fs, order, { uL: v(L), uA: v(A), uB: v(B), uC: v(C) }); };
  drops(1100, (i) => { if (i % 3 === 2) { const [x, z] = pick(.04, edge); return [x - .03 - r() * .19, 138.61, z, -1, 0]; } const [x, z, a, b] = pick(.04, front), o = .02 + r() * .1; return [x + a * o, foot + .01, z + b * o, a, b]; }, [.22, .55, .30, 1.6], [.9, 0, 0, 1], [.30, .025, .055, 9.8], [.6, 0, .9, .10], DROP, 8);
  drops(680, (i) => { const [x, z, a, b] = pick(.07, front); return [x + a * .03, i < 260 * low ? land - .2 + r() * .45 : 139 + r() * (land - 139.4), z + b * .03, a, b]; }, [.3, .65, .40, 1.5], [.6, 0, .7, 0], [.25, .020, .045, 9.8], [.6, 0, .9, .10], DROP, 8.1);
  drops(150, (i) => { const [x, z, a, b] = pick(.12, front); return [x + a * .12, i < 110 * low ? foot + .06 : land - .15 + r() * .25, z + b * .12, a, b]; }, [1.6, 3.2, .15, .6], [.3, .15, .5, 0], [.3, .40, .90, .08], [0, 1.2, .35, .05], SPRAY, 8.5);
  mesh(grid('mist', (i, j) => [j / (J.mist.x.length - 1), 0, 0]), VS, MIST, 9); g.visible = false; world.R.scene.add(g); let side = 0;
  return { group: g, lan: uLan, pos: new THREE.Vector3(-455.9, 141.1, 77.35),
    // the tower's glass is drawn before or after the water, whichever is further away
    update(cam) { const s = cam.position.x > -454.6 ? 1 : -1; if (s !== side) { side = s; for (const m of g.children) m.renderOrder = m.userData.order + (s > 0 ? 6 : 0); } } };
}
