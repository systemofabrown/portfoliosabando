// The clay stage of a project page: one mesh with baked light, small parts with light in their corners, floor, clouds on strings, pictures.
import { RawShaderMaterial, GLSL3, Mesh, BufferGeometry, BufferAttribute, Matrix4, Vector3, Vector4, Color, Texture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, CylinderGeometry, Group } from '../ai-collaboration/vendor/three.js';

const deg = Math.PI / 180;
export const sun = (az, el) => new Vector3(Math.sin(az * deg) * Math.cos(el * deg), Math.sin(el * deg), -Math.cos(az * deg) * Math.cos(el * deg));
export const MOVE = Array.from({ length: 16 }, () => new Matrix4());
export const U = {
  uTime: { value: 0 }, uDay: { value: 1 }, uGlow: { value: 1.3 }, uKey: { value: sun(116, 43) }, uFill: { value: sun(222, 24) }, uFog: { value: new Color(.16, .16, .162) }, uFar: { value: new Vector4(70, 330, 0, 0) }, uMove: { value: MOVE }, uFace: { value: new Vector3(0, 0, 1) }, uAlt: { value: 0 }, uBody: { value: 1 },
};
export const COMMON = `
uniform float uTime,uDay,uGlow,uAlt,uBody; uniform vec3 uKey,uFill,uFog,uFace; uniform vec4 uFar;
float clay(vec3 n){ return .15*(.72+.28*n.y) + .80*max(dot(n,uKey),0.) + .16*max(dot(n,uFill)*.5+.5,0.)*.8; }
`;
export function material(vs, fs, uniforms = {}, o = {}) {
  return new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: 'precision highp float; precision highp int; uniform mat4 viewMatrix,projectionMatrix;' + COMMON + vs, fragmentShader: 'precision highp float; precision highp int; out vec4 o;' + COMMON + fs, uniforms: { ...U, ...uniforms }, ...o });
}
export function texture(gl, src, mips = true, grey = false) { // light maps need one channel only, a quarter of the memory
  const t = new Texture(src); if (grey) t.format = 1028; t.flipY = false; t.colorSpace = NoColorSpace; t.generateMipmaps = mips; t.minFilter = mips ? LinearMipmapLinearFilter : LinearFilter; t.magFilter = LinearFilter; t.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy()); t.needsUpdate = true; return t;
}
const VS = `uniform vec3 uQ0; uniform float uQS; uniform mat4 uMove[16]; in vec4 position, normal; @in out vec3 vN; flat out float vA; @out
  void main(){ vec3 p=position.xyz*uQS+uQ0; mat4 M=uMove[int(position.w*65535.+.5)]; p=(M*vec4(p,1.)).xyz; vN=mat3(M)*normalize(normal.xyz); vA=normal.w; @main gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const FS = `in vec3 vN; flat in float vA; @in void main(){ float L=@light; L*=L*1.6; vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; L=vA>.85?L*1.08+.17*max(dot(n,uFace),0.):L*.95+.035; o=vec4(vec3(vA*L*uDay),1.); }`;
const put = (s, m) => Object.entries(m).reduce((q, [k, v]) => q.replaceAll(k, v), s);

export function buildScene(gl, d, light, floorPic, apart) {
  const all = new Group(), m = d.meta, q = { uQ0: { value: new Vector3(...m.q0) }, uQS: { value: m.qs } };
  const add = (g, mt) => { const x = new Mesh(g, mt); x.frustumCulled = false; x.matrixAutoUpdate = false; all.add(x); return x; };
  const geo = (names) => { const g = new BufferGeometry(); for (const [to, k] of names) { const a = d.arrays[k]; if (to) g.setAttribute(to, new BufferAttribute(a, d.size[k], true)); else g.setIndex(new BufferAttribute(a, 1)); } return g; };
  const big = add(geo([['position', 'pos'], ['normal', 'nrm'], ['uv', 'uv'], ['', 'idx']]), material(put(VS, { '@in': 'in vec2 uv;', '@out': 'centroid out vec2 vUv;', '@main': 'vUv=uv;' }), put(FS, { '@in': 'centroid in vec2 vUv; uniform sampler2D tL,tB;', '@light': apart ? 'mix(texture(tL,vUv).r,texture(tB,vUv).r,uAlt)' : 'texture(tL,vUv).r' }), { ...q, tL: { value: texture(gl, light, true, true) }, tB: { value: apart ? texture(gl, apart, true, true) : null } }, { side: 2 }));
  let small = null; if (d.arrays.spos) small = add(geo([['position', 'spos'], ['normal', 'snrm'], ['lit', 'slit'], ['', 'sidx']]), material(put(VS, { '@in': 'in vec4 lit;', '@out': 'centroid out float vL;', '@main': 'vL=mix(lit.x,lit.y,uAlt);' }), put(FS, { '@in': 'centroid in float vL;', '@light': 'vL' }), q, { side: 2 }));
  const [cx, cz, R, y] = m.floor, F = 1500, fg = new BufferGeometry(); fg.setAttribute('position', new BufferAttribute(new Float32Array([-F, y, F, F, y, F, F, y, -F, -F, y, -F]), 3)); fg.setIndex([0, 1, 2, 0, 2, 3]);
  const floor = add(fg, material('in vec3 position; out vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    `in vec3 vP; uniform sampler2D tF; uniform vec4 uMap; uniform float uEdge,uAlb; void main(){ vec2 a=vec2(vP.x-uMap.x,-(vP.z-uMap.y))/(2.*uMap.z)+.5, c=clamp(a,vec2(.004),vec2(.996)); float L=texture(tF,c).r; L*=L*1.6; L=mix(L,uEdge,smoothstep(0.,1.2,length(a-c))); float r=length(vP.xz-uFar.zw); o=vec4(mix(vec3(uAlb*L),uFog,smoothstep(uFar.x,uFar.y,r))*uDay,1.); }`,
    { tF: { value: texture(gl, floorPic, true, true) }, uMap: { value: new Vector4(cx, cz, R, 0) }, uEdge: { value: m.edge }, uAlb: { value: m.floor_a } }));
  return { all, big, small, floor, add, meta: m };
}

// flat white clouds on strings: [x, height, toward the viewer, size, kind]
export function buildClouds(d, list) {
  const g = new Group(), vs = `in vec3 position, normal; out vec3 vN; out float vY; uniform vec3 uAt; uniform float uPh,uUp,uS;
    void main(){ float a=sin(uTime*.55+uPh)*.05, b=sin(uTime*.37+uPh*2.3)*.16; vec3 p=position*uS; float h=52.; vec3 q=vec3(p.x*cos(a)-(p.y-h)*sin(a), p.x*sin(a)+(p.y-h)*cos(a)+h, p.z); q.xz=mat2(cos(b),sin(b),-sin(b),cos(b))*q.xz; vec3 n=normal; n.xz=mat2(cos(b),sin(b),-sin(b),cos(b))*n.xz;
      vN=n; vY=position.y; gl_Position=projectionMatrix*viewMatrix*vec4(q+uAt+vec3(0.,uUp+sin(uTime*.8+uPh)*.24,0.),1.); }`;
  const fs = `in vec3 vN; in float vY; void main(){ float l=clay(normalize(vN))*.42+.62+.10*vY; o=vec4(vec3(.92*l)*mix(.10,1.,uDay),1.); }`;
  const items = list.map(([x, y, z, s, kind], i) => {
    const geo = new BufferGeometry(); geo.setAttribute('position', new BufferAttribute(d.arrays['p' + kind], 3)); geo.setAttribute('normal', new BufferAttribute(d.arrays['n' + kind], 3, true)); geo.setIndex(new BufferAttribute(d.arrays['i' + kind], 1));
    const u = { uAt: { value: new Vector3(x, y, z) }, uPh: { value: i * 1.7 }, uUp: { value: 0 }, uS: { value: s } }, c = new Mesh(geo, material(vs, fs, u)); c.frustumCulled = false; g.add(c);
    const sg = new CylinderGeometry(.05, .05, 1, 5, 1, true); sg.translate(0, .5, 0); const p = sg.attributes.position; for (let j = 0; j < p.count; j++) p.setXYZ(j, p.getX(j) / s, d.meta.top[kind - 1] * .92 + p.getY(j) * 130 / s, p.getZ(j) / s);
    const st = new Mesh(sg, material(vs, 'in vec3 vN; in float vY; void main(){ o=vec4(vec3(.42)*mix(.10,1.,uDay),1.); }', u)); st.frustumCulled = false; g.add(st); return u;
  });
  return { group: g, items };
}

// a picture in the scene: four corners (top left, top right, bottom right, bottom left), its own brightness, bent like hanging paper if asked
export function panel(gl, src, at, o = {}) {
  const [b, c] = o.bend || [0, 0], nx = o.bend ? 24 : 1, ny = o.bend ? 12 : 1, [A, B, C, D] = at.map((p) => new Vector3(...p)), P = [], T = [], L = [], I = [], n = new Vector3().subVectors(D, A).cross(new Vector3().subVectors(B, A)).normalize();
  const put = (u, v) => new Vector3().lerpVectors(A, B, u).lerp(new Vector3().lerpVectors(D, C, u), v).addScaledVector(n, b * 4 * u * (1 - u) - c * v ** 3);
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i / nx, v = j / ny, p = put(u, v), e = .01, m = put(u, v + e).sub(put(u, v - e)).cross(put(u + e, v).sub(put(u - e, v))).normalize(); P.push(p.x, p.y, p.z); T.push(u, v); L.push(o.bend ? .72 + .42 * Math.max(0, m.dot(U.uKey.value)) : 1); if (i && j) { const q = j * (nx + 1) + i; I.push(q - nx - 2, q - 1, q - nx - 1, q - nx - 1, q - 1, q); } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(T), 2)); g.setAttribute('lit', new BufferAttribute(new Float32Array(L), 1)); g.setIndex(I);
  const u = { tP: { value: texture(gl, src, o.mips !== false) }, uK: { value: o.k ?? .8 }, uE: { value: o.e ?? 0 }, uMix: { value: 1 } }, group = o.g || 0;
  const m = new Mesh(g, material(`uniform mat4 uMove[16]; in vec3 position; in vec2 uv; in float lit; out vec2 vUv; out float vL; void main(){ vUv=uv; vL=lit; gl_Position=projectionMatrix*viewMatrix*uMove[${group}]*vec4(position,1.); }`, 'in vec2 vUv; in float vL; uniform sampler2D tP; uniform float uK,uE,uMix; void main(){ vec3 c=texture(tP,vUv).rgb; c=mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c)); o=vec4(c*(uK*uDay*vL+uE)*uMix,1.); }', u, { side: 2 })); m.frustumCulled = false;
  return { mesh: m, u, set: (im) => { u.tP.value.dispose(); u.tP.value = texture(gl, im, o.mips !== false); } };
}
