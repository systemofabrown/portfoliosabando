// The ground: the real terrain and plot meshes of Echo Basin, coloured with the ground as Unreal paints it, plus the height grids feet and cameras use.
import * as THREE from 'three';
import { LIGHT, withGlobals } from './glsl.js';
import { LAYERS } from './matgen.js';

const GROUND_V = /* glsl */`
attribute vec4 aN;
varying vec3 vW, vN;
void main(){ vW = (modelMatrix * vec4(position, 1.)).xyz; vN = aN.xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`;
const GROUND_F = /* glsl */`
precision highp float; precision highp sampler2DArray;
varying vec3 vW, vN;
uniform sampler2DArray uTex; uniform sampler2D uG0, uG1, uG2, uGL, uGD; uniform vec3 uGlowG;
${LIGHT}
vec4 tl(float layer, vec2 p){ return texture(uTex, vec3(p, layer)); }
// Outside the fine map a point of the picture covers 10 m. Close enough to tell, a seamless piece of natural ground (tools/gdetail.py) is laid there in the brightness of the coarse picture. Copies of it, each shifted its own way, meet along ragged lines, so it never repeats. u: place in the picture, px: metres a pixel covers
vec3 finer(vec2 u, vec2 p, float px){
  float k = 1. - smoothstep(2.6, 4.6, px); if (k < .002) return texture(uG1, u).rgb;
  float i = textureLod(uNoise, p / 5200., 4.).r * 6., f = abs(mod(i, 2.) - 1.); vec2 q = p / vec2(700.6, 903.4);
  vec3 a = texture(uGD, q + sin(vec2(3., 7.) * floor(i * .5 + .5) * 2.)).rgb, b = texture(uGD, q + sin(vec2(3., 7.) * (floor(i * .5) * 2. + 1.))).rgb;
  vec3 d = mix(b, a, smoothstep(.28, .72, f + dot(a - b, vec3(.5)))) * textureLod(uG1, u, 4.).rgb / vec3(.1376, .0836, .0496);
  return k > .998 ? d : mix(texture(uG1, u).rgb, d, k); }
// Further out it covers 117 m. There the pattern of the 10 km picture is laid on it, mirrored back and forth
vec3 wider(vec3 m, vec2 p){ return m * mix(vec3(1.), texture(uG1, .0195 + vec2(.34, .961) * abs(mod(p / vec2(3398., 9609.), 2.) - 1.)).rgb / vec3(.1286, .0786, .0470), .9); }
void main(){
  clipCut(vW);
  vec3 Ng = normalize(vN), V = normalize(cameraPosition - vW); float D = distance(cameraPosition, vW), slope = 1. - Ng.y;
  vec2 u0 = (vW.xz - vec2(-1400., -1100.)) / 2360., u1 = (vW.xz - vec2(-5345., -5670.)) / 10000., u2 = clamp((vW.xz - vec2(-30345., -30670.)) / 60000., .004, .996);
  vec2 e0 = abs(u0 - .5), e1 = abs(u1 - .5); float in0 = 1. - smoothstep(.455, .492, max(e0.x, e0.y)), in1 = 1. - smoothstep(.40, .49, max(e1.x, e1.y));
  vec3 real = vec3(0.), lt = vec3(.93, 0., 0.) * (1. - in0); float w1 = in1 * (1. - in0), w2 = (1. - in1) * (1. - in0), px = length(fwidth(vW.xz));      // each map is only read where it counts
  if (in0 > .002) { real += texture(uG0, u0).rgb * in0; lt += texture(uGL, u0).rgb * in0; } if (w1 > .002) real += finer(u1, vW.xz, px) * w1; if (w2 > .002) real += wider(texture(uG2, u2).rgb, vW.xz) * w2; real *= .25;
  // cinder grain at two sizes, only near enough to be seen
  float nearK = 1. - smoothstep(14., 150., D), midK = 1. - smoothstep(120., 900., D); vec4 a = vec4(.5), b = vec4(.5); vec2 gp = Ng.y > .55 ? vW.xz : vec2(dot(vW.xz, normalize(vec2(-Ng.z, Ng.x) + 1e-5)), vW.y), pa = gp / 2.1, pb = gp / 9.7 + .37; if (nearK > .002) a = tl(${LAYERS.gravel}., pa); if (midK > .002) b = tl(${LAYERS.gravel}., pb);
  float tone = 1. + (a.r - .5) * 1.5 * nearK + (b.r - .5) * .8 * midK, m3 = uSnow + uWet > .001 ? texture(uNoise, vW.xz / 37. + .6).r : .5;
  vec3 col = real * 2.5 * clamp(tone, .3, 1.9); col = mix(col, vec3(dot(col, vec3(.33))) * vec3(1.12, .98, .88), .12); col += vec3(.012, .009, .008);
  col = mix(col, vec3(.050, .036, .022), .35 * lt.b);
  vec2 s = (a.gb - .5) * nearK * 1.2 + (b.gb - .5) * .7 * midK; vec3 N = normalize(Ng + vec3(s.x, 0., s.y));
  float rough = .95, metal = 0., open = smoothstep(.15, .6, lt.r);
  weather(col, rough, metal, N, Ng.y, m3 * .6 + a.r * .4, open);
  float ao = lt.r * (1. - .30 * lt.b) * mix(1., .75 + .45 * a.a, nearK * .6);
  vec3 o = uWet > .01 ? shade(col, rough, metal, N, Ng, ao, lt.g * lt.g * 1.6, vW, V) : shadeDry(col, N, Ng, ao, lt.g * lt.g * 1.6, vW);
  o += col * vec3(.72, .62, .50) * uRoof * (1. - smoothstep(.10, .40, lt.r)) * (1. - .55 * uNight);      // where the hall cuts into the hill, the rooms' own light on the bare slope
  o = muted(o);
  if (uFlat > 0.) { float e = abs(fract(vW.y / 2. + .5) - .5) / max(fwidth(vW.y / 2.), 1e-4); o = mix(o, vec3(.300, .258, .170) * (.96 - .16 * (1. - smoothstep(.6, 1.6, e))), uFlat); gl_FragColor = vec4(mix(fogged(o, vW, cameraPosition), o, uFlat), 1.); return; }
  gl_FragColor = vec4(fogged(o, vW, cameraPosition), 1.);
}`;

export class Land {
  constructor(grids, buf, tex) {
    this.patches = grids; for (const p of grids) p.h = new Uint16Array(buf, p.o, p.nx * p.nz);
    this.mat = new THREE.ShaderMaterial({ vertexShader: GROUND_V, fragmentShader: GROUND_F, uniforms: withGlobals({ uG0: { value: tex.g0 }, uG1: { value: tex.g1 }, uG2: { value: tex.g2 }, uGL: { value: tex.gl }, uGD: { value: tex.gd } }) });
  }
  // height of the ground at a point, from the finest grid that covers it
  height(x, z) {
    for (const p of this.patches) {
      const u = (x - p.x) / p.step, v = (z - p.z) / p.step; if (u < 0 || v < 0 || u >= p.nx - 1 || v >= p.nz - 1) continue;
      const i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * p.nx + i, a = p.h[k], b = p.h[k + 1], c = p.h[k + p.nx], d = p.h[k + p.nx + 1];
      return p.lo + p.q * ((a * (1 - f) + b * f) * (1 - g) + (c * (1 - f) + d * f) * g);
    }
    return 60;
  }
}
