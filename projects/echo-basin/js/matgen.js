// Surface textures drawn on the graphics card at start-up: nothing to download, and they tile without seams.
// Red = tone, green and blue = relief (surface slope), alpha = height. One layer per kind of material.
import * as THREE from 'three';

export const LAYERS = { gravel: 0, concrete: 1, adobe: 2, stacked: 3, brick: 4, rust: 5, wood: 6, brushed: 7, rock: 8, pavers: 9, cobble: 10, grass: 11 };

const FRAG = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform int uLayer;
float h1(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float n(vec2 p, vec2 P){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  #define C(o) h1(mod(i + o, P) + P.x * 3.7)
  return mix(mix(C(vec2(0)), C(vec2(1, 0)), f.x), mix(C(vec2(0, 1)), C(vec2(1, 1)), f.x), f.y); }
float fb(vec2 u, vec2 P, int o){ float a = .5, s = 0.; for (int i = 0; i < 7; i++) { if (i >= o) break; s += a * n(u * P, P); P *= 2.; a *= .5; } return s; }
// nearest cell: distance to the edge between cells, distance to the centre, cell id
vec3 vor(vec2 u, vec2 P, float j){ vec2 p = u * P, i = floor(p), f = fract(p); float d1 = 9., d2 = 9.; float id = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(x, y); vec2 c = mod(i + o, P); vec2 r = o + .5 + (h2(c + P.x) - .5) * j - f; float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; id = h1(c + 7.3); } else if (d < d2) d2 = d; }
  return vec3(sqrt(d2) - sqrt(d1), sqrt(d1), id); }
// height and tone of each material at u (0..1, repeating)
vec2 surf(vec2 u){
  if (uLayer == 0) { vec3 a = vor(u, vec2(14.), .9), b = vor(u, vec2(37.), .9), c = vor(u, vec2(90.), .9);
    float h = max(max((1. - a.y * 1.25) * step(.62, a.z), (1. - b.y * 1.3) * .5), (1. - c.y * 1.3) * .28);
    return vec2(h, .5 + (b.z - .5) * .35 + (c.z - .5) * .3 + (fb(u, vec2(3.), 4) - .5) * .5 + (a.z > .62 ? (a.z - .8) * .7 : 0.)); }
  if (uLayer == 1) { float s = fb(u, vec2(3.), 6), g = fb(u, vec2(60.), 2); vec3 p = vor(u, vec2(46.), 1.); float pore = smoothstep(.16, .05, p.y) * step(.8, p.z);
    float st = fb(u * vec2(1., 1.), vec2(9., 2.), 4);
    return vec2(.6 + g * .16 - pore * .5, .5 + (s - .5) * .42 + (st - .5) * .22 + (g - .5) * .14 - pore * .12); }
  if (uLayer == 2) { float s = fb(u, vec2(4.), 6), g = fb(u, vec2(70.), 2), t = fb(u, vec2(5., 22.), 4);
    return vec2(s * .5 + g * .22 + t * .3, .5 + (s - .5) * .4 + (t - .5) * .22 + (g - .5) * .2); }
  if (uLayer == 3) { float R = 16.; float y = u.y * R; float r = floor(y); float fy = fract(y); float L = 3. + floor(h1(vec2(r, 4.)) * 4.);
    float x = u.x * L + h1(vec2(r, 9.)); float k = floor(x); float fx = fract(x); float id = h1(vec2(mod(k, L), r + 31.));
    float e = min(min(fx, 1. - fx) * (R / L) * 1.0, min(fy, 1. - fy)); float m = smoothstep(.02, .16, e);
    float s = fb(u, vec2(24.), 4); return vec2(m * (.5 + id * .5) + s * .25, .5 + (id - .5) * .62 + (s - .5) * .5 - (1. - m) * .38); }
  if (uLayer == 4) { vec2 N = vec2(9., 28.); float y = u.y * N.y; float r = floor(y); float x = u.x * N.x + mod(r, 2.) * .5; float k = mod(floor(x), N.x);
    float fx = fract(x), fy = fract(y); float e = min(min(fx, 1. - fx) * 3.1, min(fy, 1. - fy)); float m = smoothstep(.06, .17, e); float id = h1(vec2(k, r + 3.));
    float s = fb(u, vec2(40.), 3); return vec2(m * .8 + s * .2, mix(.62, .47 + (id - .5) * .42, m) + (s - .5) * .3); }
  if (uLayer == 5) { float s = fb(u, vec2(5.), 6), t = fb(u, vec2(26., 3.), 4), g = fb(u, vec2(80.), 2);
    return vec2(s * .4 + g * .3, .5 + (s - .5) * .75 + (t - .5) * .35 + (g - .5) * .2); }
  if (uLayer == 6) { float y = u.y * 8.; float r = floor(y); float fy = fract(y); float e = smoothstep(.0, .05, min(fy, 1. - fy)); vec2 v = vec2(u.x + h1(vec2(r, 1.)), u.y);
    float g = fb(v, vec2(4., 90.), 4); float id = h1(vec2(r, 5.)); return vec2(e * .7 + g * .3, .5 + (id - .5) * .3 + (g - .5) * .75 - (1. - e) * .3); }
  if (uLayer == 7) { float g = fb(u, vec2(4., 220.), 2), s = fb(u, vec2(3.), 4); return vec2(g * .3, .5 + (g - .5) * .3 + (s - .5) * .2); }
  if (uLayer == 8) {                                       // weathered lava: lumps and faint beds, ridges, cracks that come and go, small gas holes
    vec2 q = u + (vec2(fb(u, vec2(3.), 5), fb(u + .37, vec2(4.), 5)) - .5) * .36; float s = fb(q, vec2(6.), 7), t = fb(u, vec2(3., 11.), 6), r = 1. - abs(fb(q, vec2(7.), 5) * 2. - 1.); r *= r * r;
    vec3 c = vor(q, vec2(4., 6.), .95), p = vor(u, vec2(70.), 1.); float cr = (1. - smoothstep(.0, .05, c.x)) * smoothstep(.45, .62, fb(u, vec2(5.), 4)), pit = smoothstep(.30, .08, p.y) * step(.72, p.z);
    return vec2(s * .80 + t * .28 + r * .14 - cr * .34 - pit * .20, .5 + (s - .5) * .95 + (t - .5) * .5 + (c.z - .5) * .08 - cr * .16 - pit * .13); }
  if (uLayer == 9) { vec2 N = vec2(10., 20.); float y = u.y * N.y; float r = floor(y); float x = u.x * N.x + mod(r, 2.) * .5; float k = mod(floor(x), N.x); float fx = fract(x), fy = fract(y);
    float e = min(min(fx, 1. - fx) * 2., min(fy, 1. - fy)); float m = smoothstep(.03, .12, e); float id = h1(vec2(k, r + 17.)); float s = fb(u, vec2(36.), 3);
    return vec2(m * .8 + s * .15, .5 + (id - .5) * .5 + (s - .5) * .3 - (1. - m) * .3); }
  if (uLayer == 10) { vec3 a = vor(u, vec2(13.), .8); float m = smoothstep(.02, .2, a.x); float s = fb(u, vec2(30.), 3);
    return vec2(m * (.6 + .4 * (1. - a.y)) + s * .12, .5 + (a.z - .5) * .4 + (s - .5) * .3 - (1. - m) * .34); }
  float g = fb(u, vec2(50., 90.), 3), s = fb(u, vec2(6.), 5); vec3 a = vor(u, vec2(60.), 1.); return vec2(g * .6 + (1. - a.y) * .3, .5 + (g - .5) * .9 + (s - .5) * .5);
}
void main(){
  float e = 1. / 512.;
  vec2 s = surf(vUv);
  float hx = surf(fract(vUv + vec2(e, 0.))).x, hy = surf(fract(vUv + vec2(0., e))).x;
  vec2 g = clamp(vec2(s.x - hx, s.x - hy) * 3., -1., 1.);
  gl_FragColor = vec4(clamp(s.y, 0., 1.), g * .5 + .5, clamp(s.x, 0., 1.));
}`;

export function makeTextures(renderer, size = 512) {
  const n = Object.keys(LAYERS).length;
  const rt = new THREE.WebGLArrayRenderTarget(size, size, n, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: false, format: THREE.RGBAFormat, type: THREE.UnsignedByteType, anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()) });
  const mat = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: FRAG, uniforms: { uLayer: { value: 0 } }, depthTest: false, depthWrite: false });
  const sc = new THREE.Scene(), cam = new THREE.Camera(), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  q.frustumCulled = false; sc.add(q);
  for (let i = 0; i < n; i++) { mat.uniforms.uLayer.value = i; renderer.setRenderTarget(rt, i); renderer.render(sc, cam); }
  renderer.setRenderTarget(null); mat.dispose(); q.geometry.dispose();
  // the library builds smaller copies for flat textures only, so the array's are made here
  const gl = renderer.getContext(), A = gl.TEXTURE_2D_ARRAY; renderer.state.bindTexture(A, renderer.properties.get(rt.texture).__webglTexture);
  gl.generateMipmap(A); gl.texParameteri(A, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(A, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(A, gl.TEXTURE_WRAP_T, gl.REPEAT);
  const an = renderer.extensions.get('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(A, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, renderer.capabilities.getMaxAnisotropy()));
  return rt.texture;
}

// A small repeating cloud-like noise, used for cloud shadows and large ground patches
export function makeNoise(size = 256) {
  const d = new Uint8Array(size * size * 4), rnd = mulberry(7);
  const oct = [4, 8, 16, 32, 64], lat = oct.map(n => Float32Array.from({ length: n * n }, rnd));
  const at = (o, x, y) => { const n = oct[o], fx = x / size * n, fy = y / size * n, i = Math.floor(fx), j = Math.floor(fy); let u = fx - i, v = fy - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const L = lat[o], g = (a, b) => L[(b % n) * n + (a % n)]; return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v; };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { let a = 0, s = 0, w = 0; for (let o = 0; o < oct.length; o++) { a = Math.pow(0.55, o); s += at(o, x, y) * a; w += a; }
    const v = Math.max(0, Math.min(255, ((s / w - 0.5) * 1.7 + 0.5) * 255)), k = (y * size + x) * 4; d[k] = d[k + 1] = d[k + 2] = v; d[k + 3] = 255; }
  const t = new THREE.DataTexture(d, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
export function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
