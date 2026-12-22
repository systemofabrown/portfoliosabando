// Shared shader code: one set of global uniforms (G) drives light, weather, fog and shadows on every surface.
import * as THREE from 'three';

const V3 = (r, g, b) => new THREE.Vector3(r, g, b);
export const G = {
  uTime: { value: 0 },
  uSun: { value: V3(0.3, 0.6, 0.3) },          // direction to the light that casts shadows (sun, or the moon at night)
  uSunCol: { value: V3(3, 2.7, 2.2) },
  uSunTrue: { value: V3(0.3, 0.6, 0.3) },      // direction to the sun itself, also below the horizon
  uSkyCol: { value: V3(0.35, 0.5, 0.8) },      // light from the upper sky
  uHorCol: { value: V3(0.8, 0.6, 0.5) },       // light from the horizon on the sun's side
  uGndCol: { value: V3(0.2, 0.12, 0.08) },     // light bounced from the ground
  uZen: { value: V3(0.1, 0.25, 0.6) },
  uHor: { value: V3(0.6, 0.7, 0.85) },
  uGlow: { value: V3(1.0, 0.5, 0.2) },
  uFogCol: { value: V3(0.5, 0.6, 0.75) },
  uFogSun: { value: V3(1.0, 0.7, 0.45) },
  uFog: { value: new THREE.Vector4(0.00012, 0.0, 60, 0.012) },   // per metre, ground fog per metre, its height, falloff
  uLean: { value: 0 },                         // 1 on a phone: walls get the simpler light too
  uRoof: { value: 0 },                           // 1 while you are under a roof: light thrown back by floors and walls reaches the dark corners
  uNight: { value: 0 },                        // 0 by day, 1 when the town's lamps matter
  uSnow: { value: 0 }, uWet: { value: 0 }, uDust: { value: 0 },
  uCloudSh: { value: new THREE.Vector4(0, 0, 0, 0.55) },         // strength, drift x, drift z, cover
  uNoise: { value: null },
  uLowSh: { value: new THREE.Vector4(0, 0, 0, .5) },             // the low clouds' shadows: strength, drift x, drift z, cover
  uTex: { value: null },
  uSh0: { value: null }, uSh1: { value: null }, uSh2: { value: null }, uSm2: { value: new THREE.Matrix4() }, uActor: { value: 0 },   // the third map holds only the figure you are
  uSm0: { value: new THREE.Matrix4() }, uSm1: { value: new THREE.Matrix4() },
  uShP: { value: new THREE.Vector4(1 / 2048, 1 / 2048, 0.05, 0.6) },   // texel sizes, normal offsets (m)
  uClip0: { value: new THREE.Vector4(0, 0, 0, 1e9) },            // a drawing's cut: keep where dot(xyz, p) < w
  uClip1: { value: new THREE.Vector4(0, 0, 0, 1e9) },
  uFogBack: { value: 0 },                      // metres left out of the haze, for the long lens of the drawing views
  uFloor: { value: -1e4 },                     // in a plan, everything under this level is washed out
  uFlat: { value: 0 },                         // 1 = even drawing light (plans and sections)
  uMute: { value: 0 },                         // 1 = the setting steps back, dark and grey, behind the exploded hall
  uRes: { value: new THREE.Vector2(1, 1) },
  uStudio: { value: 0 },                       // 1 = a dark studio background instead of the sky
};

// ---------------------------------------------------------------- noise used in several places
export const NOISE = /* glsl */`
float h11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h22(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }
`;

// ---------------------------------------------------------------- sky seen by reflections and the fog
export const SKYLITE = /* glsl */`
uniform vec3 uZen, uHor, uGlow, uSunTrue;
vec3 skyLite(vec3 d){
  float y = clamp(d.y, 0., 1.);
  vec3 c = mix(uHor, uZen, 1. - pow(1. - y, 3.));
  float s = max(dot(d, uSunTrue), 0.);
  c += uGlow * (pow(s, 5.) * .35 + pow(s, 60.) * .9) * exp(-y * 3.);
  return c;
}
`;

// ---------------------------------------------------------------- shadows (two maps: near the focus, and the whole town)
export const SHADOW = /* glsl */`
uniform highp sampler2DShadow uSh0, uSh1, uSh2;
uniform mat4 uSm0, uSm1, uSm2; uniform float uActor;
uniform vec4 uShP;
float shTap(highp sampler2DShadow m, vec3 c, float t){
  float s = 0.;
  s += texture(m, vec3(c.xy + t * vec2(-.75, -.25), c.z));
  s += texture(m, vec3(c.xy + t * vec2(.25, -.75), c.z));
  s += texture(m, vec3(c.xy + t * vec2(.75, .25), c.z));
  s += texture(m, vec3(c.xy + t * vec2(-.25, .75), c.z));
  return s * .25;
}
float townShadow(vec3 w, vec3 n){
  vec3 a = (uSm0 * vec4(w + n * uShP.z, 1.)).xyz;
  vec3 e = abs(a - .5);
  float k = max(e.x, max(e.y, e.z));
  if (k < .49) return shTap(uSh0, a, uShP.x * 1.3);
  vec3 b = (uSm1 * vec4(w + n * uShP.w, 1.)).xyz;
  e = abs(b - .5);
  if (max(e.x, max(e.y, e.z)) < .495) return shTap(uSh1, b, uShP.y * 1.2);
  return 1.;
}
float sunShadow(vec3 w, vec3 n){
  float s = townShadow(w, n); if (uActor < .5 || s < .01) return s;
  vec3 q = (uSm2 * vec4(w + n * .010, 1.)).xyz; if (abs(q.x - .5) > .49 || abs(q.y - .5) > .49 || q.z < 0.) return s; return min(s, shTap(uSh2, vec3(q.xy, min(q.z, 1.)), 1. / 600.));
}
`;

// ---------------------------------------------------------------- light, weather and fog for any surface
export const LIGHT = /* glsl */`
uniform float uTime, uNight, uSnow, uWet, uDust, uFlat, uFogBack, uFloor, uMute, uLean, uRoof;
uniform vec3 uSun, uSunCol, uSkyCol, uHorCol, uGndCol, uFogCol, uFogSun;
uniform vec4 uFog, uCloudSh, uClip0, uClip1;
uniform sampler2D uNoise;
` + SKYLITE + SHADOW + /* glsl */`
void clipCut(vec3 w){ if (dot(uClip0.xyz, w) > uClip0.w || dot(uClip1.xyz, w) > uClip1.w) discard; }
uniform vec4 uLowSh;
float lowShade(vec3 w){                                   // the clouds above the summit (clouds.js), seen from the ground along the sun
  if (uLowSh.x < .01) return 1.; vec2 q = w.xz + uSun.xz / max(uSun.y, .14) * max(730. - w.y, 0.) + uLowSh.yz; float c = texture(uNoise, q / 3900.).r * .62 + texture(uNoise, q / 1500. + .37).r * .38; return 1. - uLowSh.x * smoothstep(uLowSh.w + .02, uLowSh.w + .16, c);
}
float highShade(vec3 w){
  if (uCloudSh.x < .01) return 1.;
  vec2 p = (w.xz + uSun.xz / max(uSun.y, .25) * (600. - w.y)) / 2600. + uCloudSh.yz;
  float n = texture(uNoise, p).r * .65 + texture(uNoise, p * 2.7 + .31).r * .35;
  return 1. - uCloudSh.x * smoothstep(uCloudSh.w - .06, uCloudSh.w + .12, n);
}
float cloudShade(vec3 w){ return highShade(w) * lowShade(w); }
float ggx(float nh, float a){ float a2 = a * a; float d = nh * nh * (a2 - 1.) + 1.; return a2 / (3.14159 * d * d + 1e-5); }
// base colour, roughness, metal, surface normal, geometric normal, ao, lamp light
vec3 shade(vec3 base, float rough, float metal, vec3 N, vec3 Ng, float ao, float lamp, vec3 w, vec3 V){
  float sh = sunShadow(w, Ng) * cloudShade(w); ao = max(ao, uRoof * .20);
  float nl = max(dot(N, uSun), 0.) * smoothstep(-.02, .08, dot(Ng, uSun));
  vec3 H = normalize(uSun + V);
  float nv = clamp(dot(N, V), .04, 1.), nh = clamp(dot(N, H), 0., 1.), vh = clamp(dot(V, H), 0., 1.);   // never past 1: pow() of a negative number leaves a dead pixel
  vec3 F0 = mix(vec3(.04), base, metal);
  vec3 dif = base * (1. - metal);
  float a = max(rough * rough, .02);
  vec3 F = F0 + (1. - F0) * pow(1. - vh, 5.);
  float k = a * .5;
  float vis = .25 / ((nl * (1. - k) + k) * (nv * (1. - k) + k) + 1e-4);
  vec3 c = (dif * .3183 + F * min(ggx(nh, a) * vis, 12.)) * uSunCol * nl * sh;
  // the sky, the bright horizon on the sun's side, and the ground
  vec3 sd = normalize(vec3(uSunTrue.x, .12, uSunTrue.z));
  vec3 amb = mix(uGndCol, uSkyCol, N.y * .5 + .5) + uHorCol * pow(max(dot(N, sd) * .5 + .5, 0.), 3.);
  c += dif * amb * ao;
  vec3 R = reflect(-V, N);
  vec3 Fe = F0 + (max(vec3(1. - rough), F0) - F0) * pow(1. - nv, 5.);
  float so = clamp(ao * 1.4 - .2, 0., 1.);
  c += Fe * mix(skyLite(normalize(R + N * rough * .5)), amb * 1.2, rough) * (1. - rough * .6) * so;
  // the town's lamps, baked where they reach
  c += (dif + base * metal * .6) * lamp * uNight * vec3(1.9, 1.18, .62) + base * metal * amb * .10 * (1. - ao);      // metal shows the lamps too, and is never quite black indoors
  if (uFlat > 0.) c = mix(c, base * (.62 + .5 * max(N.y, 0.) + .16 * max(dot(N, normalize(vec3(-.5, .3, -.8))), 0.)) * (.45 + .55 * ao), uFlat);
  return c;
}
// the same light for dry, rough, unpolished surfaces, where highlight and mirror image are a faint even sheen: a third of the work
vec3 shadeDry(vec3 base, vec3 N, vec3 Ng, float ao, float lamp, vec3 w){ ao = max(ao, uRoof * .20);
  float nl = max(dot(N, uSun), 0.) * smoothstep(-.02, .08, dot(Ng, uSun)), sh = nl > .0005 ? sunShadow(w, Ng) * cloudShade(w) : 0.;
  float q = max(dot(N, normalize(vec3(uSunTrue.x, .12, uSunTrue.z))) * .5 + .5, 0.); vec3 amb = mix(uGndCol, uSkyCol, N.y * .5 + .5) + uHorCol * (q * q * q);
  vec3 c = (base * .3183 + .0042) * uSunCol * (nl * sh) + (base * ao + .021 * clamp(ao * 1.4 - .2, 0., 1.)) * amb + base * (lamp * uNight) * vec3(1.9, 1.18, .62);
  if (uFlat > 0.) c = mix(c, base * (.62 + .5 * max(N.y, 0.) + .16 * max(dot(N, normalize(vec3(-.5, .3, -.8))), 0.)) * (.45 + .55 * ao), uFlat);
  return c;
}
vec3 muted(vec3 c){ return mix(c, (dot(c, vec3(.30, .52, .18)) * vec3(1.06, .92, .84) * .30 + vec3(.0035, .0026, .0022)), uMute); }
vec3 paled(vec3 c, float ao){ return mix(c, vec3(.300, .258, .170) * (.62 + .30 * ao) + (c - .05) * .12, uFlat * .9); }
vec3 fogged(vec3 c, vec3 w, vec3 cam){
  vec3 d = w - cam; float L = length(d); d /= max(L, 1e-3);
  // ground fog thins with height: the integral along the view line
  float b = uFog.w, h0 = cam.y - uFog.z, dy = d.y;
  float gi = abs(dy * b) < 1e-5 ? L * exp(-max(h0, 0.) * b) : (exp(-clamp(h0 * b, -4., 40.)) - exp(-clamp((h0 + dy * L) * b, -4., 40.))) / (dy * b);
  float t = uFog.x * max(L - uFogBack, 0.) + uFog.y * max(gi, 0.) * clamp(1. - uFogBack / L, 0., 1.);
  float f = (1. - exp(-t)) * (1. - uFlat);
  float s = max(dot(d, uSunTrue), 0.);
  vec3 fc = mix(uFogCol, uFogSun, pow(s, 6.) * .8);
  c = mix(c, fc, f);
  if (uFlat > 0.) c = mix(c, vec3(.300, .258, .170) * (.72 + .55 * dot(c, vec3(.4, .45, .15))), uFlat * .80 * smoothstep(-.05, -.75, w.y - uFloor));
  return c;
}
void weather(inout vec3 base, inout float rough, inout float metal, vec3 N, float up, float grain, float open){
  if (uWet + uSnow + uDust < .001) return; float wet = uWet * open;
  base *= mix(1., mix(.62, .5, up), wet * (1. - metal));
  rough = mix(rough, mix(.35, .12, smoothstep(.75, 1., up) * smoothstep(.35, .6, grain)), wet * .85);
  float s = uSnow * open * smoothstep(.25, .7, up + (grain - .5) * .5 + (uSnow - .5) * .35);
  base = mix(base, vec3(.80, .84, .90), s); rough = mix(rough, .85, s); metal *= 1. - s;
  base = mix(base, vec3(.42, .27, .17), uDust * .35 * open * (.4 + .6 * up));
}
`;

// ---------------------------------------------------------------- open water: dark and clear, small waves, the sky and the sun in it
export const POND = /* glsl */`
float wave(vec2 p){ return vn(p * 1.15 + vec2(uTime * .22, uTime * .13)) * .50 + vn(mat2(.8, .6, -.6, .8) * p * 3.1 - vec2(uTime * .41, -uTime * .27)) * .32 + vn(p * 8.3 + vec2(-uTime * .6, uTime * .9)) * .18; }
vec3 waveN(vec3 w){ float e = .02, A = .034 * (1. - .7 * smoothstep(12., 90., distance(cameraPosition, w))), h = wave(w.xz); return normalize(vec3(-(wave(w.xz + vec2(e, 0.)) - h) / e * A, 1., -(wave(w.xz + vec2(0., e)) - h) / e * A)); }
// N: the waves, Ng: the surface itself, ao: how much sky it sees, warm: lamplight that reaches it
vec3 pond(vec3 w, vec3 N, vec3 Ng, vec3 V, float ao, vec3 warm){
  float nv = clamp(dot(N, V), .02, 1.), F = .02 + .98 * pow(1. - nv, 5.), sh = sunShadow(w, Ng) * cloudShade(w), up = max(uSun.y, 0.); vec3 R = reflect(-V, N), low = mix(uGndCol * .45, uSkyCol * .12, .5) + warm * .5;
  vec3 m = mix(low, skyLite(normalize(vec3(R.x, abs(R.y), R.z))), smoothstep(.02, .62, R.y) * clamp(ao * 1.5, 0., 1.)), body = vec3(.011, .024, .031) * (uSkyCol * ao + uSunCol * .3183 * up * sh + warm) + vec3(.0045, .0085, .0095) * uSunCol * sh * up;
  float s = pow(clamp(dot(N, normalize(uSun + V)), 0., 1.), 900.) * 26. * sh; vec3 c = body * (1. - F) + m * (F * 1.2 + .012) + uSunCol * s * (.05 + F); return uFlat > 0. ? mix(c, vec3(.20, .24, .25), uFlat) : c;
}
`;

export function withGlobals(own = {}) { return Object.assign({}, G, own); }
