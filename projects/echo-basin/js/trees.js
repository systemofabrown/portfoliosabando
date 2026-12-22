// The town's trees and shrubs, each where it stands in the Unreal level. Every one is a card that turns to you and shows
// that plant photographed from the matching height; the pictures were taken from the project's own ponderosas, junipers and shrubs.
import * as THREE from 'three';
import { G, LIGHT, withGlobals } from './glsl.js';
import { LAYER } from './render.js';

const EL = [3, 30, 58, 88];
export class Forest {
  constructor(tier, meta, buf, tex) {
    this.tier = tier; this.group = new THREE.Group(); this.meta = meta; const n = buf.byteLength / 8, d = new DataView(buf), K = meta.kinds;
    const P = new Float32Array(n * 4), Q = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const o = i * 8, k = d.getUint8(o + 7); P[i * 4] = d.getUint16(o, true) / 14 - 2700; P[i * 4 + 1] = d.getUint16(o + 4, true) / 150; P[i * 4 + 2] = d.getUint16(o + 2, true) / 14 - 2200; P[i * 4 + 3] = d.getUint8(o + 6) / 100; Q[i * 2] = k >> 4; Q[i * 2 + 1] = (k & 15) / 16 + .02; }
    this.P = P; this.Q = Q; const u = this.u = { uA: { value: tex.treec }, uB: { value: tex.treen }, uK: { value: K.map(k => new THREE.Vector3(k.w, k.c, k.h)) }, uFar: { value: 1e9 }, uPale: { value: .9 }, uSoft: { value: tier.msaa ? 1 : 0 } };
    this._mesh(0, Math.floor(meta.big * tier.trees), 1e9, true); this._mesh(meta.big, meta.big + Math.floor((n - meta.big) * (tier.trees > .6 ? 1 : .6)), 520, false);
  }
  _mesh(from, to, far, cast) {
    const n = to - from, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aT', new THREE.InstancedBufferAttribute(this.P.subarray(from * 4, to * 4), 4)); g.setAttribute('aV', new THREE.InstancedBufferAttribute(this.Q.subarray(from * 2, to * 2), 2)); g.instanceCount = n; const NK = this.meta.kinds.length, u = { ...this.u, uFar: { value: far } };
    const V = (sun) => `attribute vec4 aT; attribute vec2 aV; uniform vec3 uK[${NK}]; uniform float uFar; varying vec2 vU; varying vec4 vE; varying vec3 vW, vR, vP, vF; varying float vO; varying vec2 vL; uniform float uTime; uniform vec3 uSun;
      void main(){ vec3 k = uK[int(aV.x + .5)]; float H = k.x * aT.w; vec3 c = aT.xyz + vec3(0., k.y * aT.w, 0.); vec3 d = ${sun ? 'normalize(uSun)' : 'normalize(cameraPosition - c)'};
        vec3 r = normalize(vec3(d.z, 0., -d.x) + vec3(1e-5, 0., 0.)); vec3 p = cross(d, r); vec3 w = c + (r * position.x + p * position.y) * H; float sway = max(position.y, 0.) * H * .008; w += r * sin(uTime * 1.1 + aT.x * .3 + aT.z * .21) * sway; vW = w; vR = r; vP = p; vF = d; vO = dot(c - w, uSun) + .3 + H * .04; vL = position.xy * H + aT.xz * .37;
        float e = degrees(asin(clamp(d.y, 0., 1.))); float f = e < 30. ? clamp((e - 3.) / 27., 0., 1.) : e < 58. ? 1. + (e - 30.) / 28. : 2. + min((e - 58.) / 30., 1.); float i = min(floor(f), 2.);
        float flip = fract(aV.y * 8.) > .5 ? -1. : 1.; vU = vec2(position.x * flip, -position.y) * .5 + .5; vR *= flip; vE = vec4(i + step(.5, aV.y) * 4., smoothstep(0., 1., f - i), aV.x, fract(aV.y * 5.3 + aT.x * .013));
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); ${sun ? '' : 'float q = distance(cameraPosition, c); if (q > uFar || q < H * .55) gl_Position = vec4(2., 2., 2., 1.);'} }`;
    const SM = `uniform sampler2D uA, uB; varying vec2 vU; varying vec4 vE; vec2 at(float e){ return (vec2(e, vE.z) + clamp(vU, .006, .994)) / vec2(8., ${NK}.); }`;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: withGlobals(u), vertexShader: V(false),
      fragmentShader: `precision highp float; uniform float uPale, uSoft; ${LIGHT} varying vec3 vW, vR, vP, vF; varying float vO; varying vec2 vL; ${SM}
        void main(){ clipCut(vW); vec2 px = vU * 256.; float lr = .5 * log2(max(dot(dFdx(px), dFdx(px)), dot(dFdy(px), dFdy(px))) + 1e-6), lod = clamp(lr, 0., 5.), nr = clamp(.30 - lr * .75, 0., 1.) * step(uFlat, .01), hp = 0.;
          vec2 l1 = vL / 1.15, l2 = mat2(.8, .6, -.6, .8) * vL / .43; vec2 p0 = at(vE.x), p1 = at(vE.x + 1.); vec3 alb = vec3(0.); float leaf = 1.;
          if (nr > .01) { alb = mix(textureLod(uA, p0, lod).rgb, textureLod(uA, p1, lod).rgb, vE.y); leaf = 1. - .88 * smoothstep(.98, 1.16, alb.r / max(alb.g, .002)); hp = (texture(uNoise, l1).r - textureLod(uNoise, l1, 4.5).r) * 1.5 + (texture(uNoise, l2).r - textureLod(uNoise, l2, 5.).r) * 1.1; }      // close by, twigs and needles finer than the picture has; bark keeps its edge
          vec3 b = mix(textureLod(uB, p0, lod).rgb, textureLod(uB, p1, lod).rgb, vE.y); float al = b.b * (1. + lod * .30) + hp * nr * 1.5 * leaf, cov = clamp((al - .42) / max(fwidth(al), .04) + .5, 0., 1.); if (cov < (uSoft > .5 ? .07 : .5)) discard;
          if (nr <= .01) alb = mix(textureLod(uA, p0, lod).rgb, textureLod(uA, p1, lod).rgb, vE.y); alb *= .78 / 2.2; alb *= mix(vec3(.82, .92, .78), vec3(1.16, 1.06, .86), vE.w) * clamp(1. + hp * nr * 2.4, .35, 1.9);
          vec2 q = b.rg * 2. - 1.; vec3 N = normalize(vR * q.x + vP * q.y + vF * sqrt(max(.05, 1. - dot(q, q)))); N = normalize(N + vec3(0., .22, 0.)); float ao = .55 + .45 * smoothstep(-.8, .7, q.y);
          float rough = .85, metal = 0.; weather(alb, rough, metal, N, max(N.y, 0.) * ao, .5, 1.); vec3 V = normalize(cameraPosition - vW), ws = vW + uSun * max(vO, 0.); vec3 c = uWet > .01 ? shade(alb, rough, metal, N, N, ao, 0., ws, V) : shadeDry(alb, N, N, ao, 0., ws); float th = pow(max(dot(-V, uSun), 0.), 3.); c += alb * uSunCol * th * .22 * ao; c = muted(c); if (uFlat > 0.) c = mix(c, vec3(.300, .258, .170) * (.60 + .42 * ao) + (c - .05) * .10, uFlat * uPale); gl_FragColor = vec4(fogged(c, vW, cameraPosition), cov); }` }));
    m.material.alphaToCoverage = true; m.frustumCulled = false; m.name = 'plants'; this.group.add(m); (this.sets ||= []).push({ g, n, all: from ? this.P.length / 4 - from : this.meta.big });
    if (cast) { const s = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, colorWrite: false, uniforms: { ...u, uSun: G.uSun, uTime: G.uTime }, vertexShader: V(true), fragmentShader: `varying vec3 vW; ${SM} void main(){ if (texture2D(uB, at(vE.x + step(.5, vE.y))).b < .40) discard; gl_FragColor = vec4(1.); }` })); s.frustumCulled = false; s.layers.set(LAYER.CAST_OWN); this.group.add(s); }
  }
  thin(k) { for (const s of this.sets) s.g.instanceCount = Math.min(s.n, Math.floor(s.all * k)); }     // fewer plants, evenly over the site
}
