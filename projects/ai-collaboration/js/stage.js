// The clay stage: hall, hill, letters, trees, floor, clouds. The light is baked; two states (closed, opened up) are mixed.
import { RawShaderMaterial, GLSL3, Mesh, InstancedMesh, BufferGeometry, BufferAttribute, InstancedBufferAttribute, Matrix4, Vector3, Vector4, Color, WebGLRenderTarget, RGFormat, RGBAFormat, UnsignedByteType, LinearFilter, LinearMipmapLinearFilter, ClampToEdgeWrapping, NoColorSpace, Texture, Scene, OrthographicCamera, DoubleSide, CylinderGeometry, Group } from '../vendor/three.js';
import { geometry } from './data.js';

const deg = Math.PI / 180;
export const sun = (az, el) => new Vector3(Math.sin(az * deg) * Math.cos(el * deg), Math.sin(el * deg), -Math.cos(az * deg) * Math.cos(el * deg));

// What every shader shares.
export const U = {
  uTime: { value: 0 }, uGap: { value: new Vector4() }, uStub: { value: 0 }, uLid: { value: 0 }, uSway: { value: 0 }, uOpen: { value: 0 }, uDay: { value: 1 }, uNight: { value: new Vector4() },
  uKey: { value: sun(182, 43) }, uFill: { value: sun(288, 24) }, uFog: { value: new Color(.045, .045, .047) }, uFloor: { value: .30 },
};

export const COMMON = `
const vec3 Q0 = vec3(-260.,-50.,-260.); const float QS = 520.;
const vec4 KA = vec4(84.58,95.08,105.58,116.08), KH = vec4(.3);
uniform vec4 uGap; uniform float uTime,uStub,uLid,uSway,uOpen,uDay; uniform vec4 uNight; uniform vec3 uKey,uFill,uFog; uniform float uFloor;
float lift(float y){ return dot(uGap, clamp((y-KA)/KH,0.,1.)); }
float lamps(vec4 N){ float g=dot(N,uNight); return g/(1.+.42*g); }
const vec3 WARM = vec3(1.,.70,.38)*.62;
float clay(vec3 n){ return .15*(.72+.28*n.y) + .80*max(dot(n,uKey),0.) + .16*max(dot(n,uFill)*.5+.5,0.)*.8; }
`;

export function material(vs, fs, uniforms = {}, o = {}) {
  return new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: 'precision highp float; precision highp int; uniform mat4 modelMatrix,viewMatrix,projectionMatrix;' + COMMON + vs, fragmentShader: 'precision highp float; precision highp int; out vec4 o;' + COMMON + fs, uniforms: { ...U, ...uniforms }, ...o });
}

// Grey pictures become the channels of one map with mip levels: closed and opened by day, or the lamps of four floors.
export function lightMap(gl, list) {
  const four = list.length > 2, t = [0, 1, 2, 3].map((i) => { const x = new Texture(list[Math.min(i, list.length - 1)]); x.flipY = false; x.generateMipmaps = false; x.minFilter = x.magFilter = LinearFilter; x.colorSpace = NoColorSpace; x.needsUpdate = true; return x; });
  const rt = new WebGLRenderTarget(list[0].width, list[0].height, { format: four ? RGBAFormat : RGFormat, type: UnsignedByteType, depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, wrapS: ClampToEdgeWrapping, wrapT: ClampToEdgeWrapping, colorSpace: NoColorSpace, anisotropy: Math.min(four ? 2 : 8, gl.capabilities.getMaxAnisotropy()) });
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const m = new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: 'in vec3 position; out vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'precision highp float; in vec2 v; out vec4 o; uniform sampler2D a,b,c,d; void main(){ o=vec4(texture(a,v).r,texture(b,v).r,texture(c,v).r,texture(d,v).r); }', uniforms: { a: { value: t[0] }, b: { value: t[1] }, c: { value: t[2] }, d: { value: t[3] } }, depthTest: false, depthWrite: false });
  const s = new Scene(), q = new Mesh(g, m); q.frustumCulled = false; s.add(q); gl.setRenderTarget(rt); gl.render(s, new OrthographicCamera(-1, 1, 1, -1, 0, 1)); gl.setRenderTarget(null);
  t.forEach((x) => x.dispose()); g.dispose(); m.dispose(); list.forEach((x) => x.close && x.close());
  return rt.texture;
}

const HALL_V = `
in vec4 position, normal; MORE_IN
out vec3 vP,vN; flat out float vG; MORE_OUT
void main(){ vec3 p=position.xyz*QS+Q0; float y0=position.w*QS+Q0.y, g=floor(normal.w*127.+.5); vN=normalize(normal.xyz); vG=g;
  if(g>3.5&&g<4.5) p.y=y0+(p.y-y0)*mix(1.,.13,uStub)+lift(y0);
  else if(g>.5&&g<1.5){ float a=uSway; p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz; p.y+=uLid; }
  else if(g>1.5&&g<2.5) p.y+=lift(p.y);
  else if(g>2.5) p.y+=lift(y0);
  MORE_MAIN vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const HALL_F = `
in vec3 vP,vN; flat in float vG; MORE_IN
uniform float uAlb;
void main(){ vec4 N=LAMPS; N*=N*2.5; vec2 L=clamp(LIGHT,0.,1.); L*=L*1.6; float l=mix(L.r,L.g,max(uOpen,smoothstep(.10,.0,L.r)*smoothstep(0.,4.,uLid))); vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n;
  if(vG>.5&&vG<1.5) l=mix(L.r,clay(n),max(smoothstep(0.,60.,uLid),smoothstep(.10,.0,L.r)*smoothstep(0.,4.,uLid)));
  l=l*.95+.035; vec3 c=uAlb*(vec3(l*uDay)+WARM*lamps(N)*(1.-.55*uDay)); o=vec4(c,1.); }`;

export function buildStage(gl, d) {
  const all = new Group();
  const fill = (s, m) => Object.entries(m).reduce((q, [k, v]) => q.replaceAll(k, v), s);
  const add = (g, m) => { const x = new Mesh(g, m); x.frustumCulled = false; x.matrixAutoUpdate = false; all.add(x); return x; };
  // hall: large faces with a light map, small pieces with light in their corners
  const hallMap = lightMap(gl, [d.closed_S, d.open_S]), hallLamps = lightMap(gl, [0, 1, 2, 3].map((i) => d['night' + i + '_S']));
  const big = add(geometry(d.hall), material(fill(HALL_V, { MORE_IN: 'in vec2 uv;', MORE_OUT: "centroid out vec2 vUv;", MORE_MAIN: 'vUv=uv;' }), fill(HALL_F, { MORE_IN: "centroid in vec2 vUv; uniform sampler2D tL,tN;", LIGHT: 'texture(tL,vUv).rg', LAMPS: 'texture(tN,vUv)' }), { tL: { value: hallMap }, tN: { value: hallLamps }, uAlb: { value: .60 } }, { side: DoubleSide }));
  const small = add(geometry(d.parts), material(fill(HALL_V, { MORE_IN: 'in vec4 lit,lamp;', MORE_OUT: "centroid out vec2 vL; centroid out vec4 vM;", MORE_MAIN: 'vL=lit.rg; vM=lamp;' }), fill(HALL_F, { MORE_IN: "centroid in vec2 vL; centroid in vec4 vM;", LIGHT: 'vL', LAMPS: 'clamp(vM,0.,1.)' }), { uAlb: { value: .60 } }, { side: DoubleSide }));
  // hill
  const hillMap = lightMap(gl, [d.closed_H, d.open_H]), hillLamps = lightMap(gl, [0, 1, 2, 3].map((i) => d['night' + i + '_H']));
  const flat = `in vec4 position, normal; in vec2 uv; out vec2 vUv; out vec3 vP,vN; flat out float vK; void main(){ vN=normal.xyz; vec3 p=position.xyz*QS+Q0; vUv=uv; vP=p; vK=floor(normal.w*127.+.5); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
  const hill = add(geometry(d.hill), material(flat, `in vec2 vUv; in vec3 vP; flat in float vK; uniform sampler2D tL,tN; uniform float uAlb; void main(){ vec2 L=texture(tL,vUv).rg; L*=L*1.6; vec4 N=texture(tN,vUv); N*=N*2.5; o=vec4(uAlb*(vec3((mix(L.r,L.g,uOpen)*.93+.05)*uDay)+WARM*lamps(N)*(1.-.55*uDay)),1.); }`, { tL: { value: hillMap }, tN: { value: hillLamps }, uAlb: { value: .42 } }));
  // letters and trees
  const propMap = lightMap(gl, [d.closed_P]);
  const props = add(geometry(d.props), material(flat, `in vec2 vUv; in vec3 vP,vN; flat in float vK; uniform sampler2D tL; uniform vec3 uFace; void main(){ float L=texture(tL,vUv).r; L*=L*1.6; float a=vK<99.?.90:.74; if(vK<99.) L=L*1.08+.17*max(dot(normalize(vN),uFace),0.); o=vec4(vec3(a*L*uDay),1.); }`, { tL: { value: propMap }, uFace: { value: new Vector3(...d.props.meta.t) } }));
  // floor: a fine map round the letters, a wide one that runs out into the dark
  const m = d.props.meta, nearMap = lightMap(gl, [d.closed_N]), farMap = lightMap(gl, [d.closed_D]);
  const fg = new BufferGeometry(), R = 1690; fg.setAttribute('position', new BufferAttribute(new Float32Array([-R, m.gz, R, R, m.gz, R, R, m.gz, -R, -R, m.gz, -R]), 3)); fg.setIndex([0, 1, 2, 0, 2, 3]);
  const floor = add(fg, material(`in vec3 position; out vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`, `in vec3 vP; uniform sampler2D tN,tD; uniform vec3 uF,uT,uR; uniform vec4 uNear; uniform float uFar,uOff;
    void main(){ vec3 q=vP-uF; vec2 f=vec2(dot(q,uR),dot(q,uT)); vec2 a=(f-vec2(uNear.x,uNear.z))/vec2(uNear.y-uNear.x,uNear.w-uNear.z), b=(f+vec2(uFar,uFar-uOff))/(2.*uFar);
      float D=texture(tD,b).r, N=texture(tN,a).r; vec2 e=smoothstep(vec2(0.),vec2(.12),a)*smoothstep(vec2(0.),vec2(.12),1.-a); float l=mix(D,N,e.x*e.y); l*=l*1.6; float r=length(vP.xz)/900.; o=vec4(mix(vec3(uFloor*l*uDay),uFog*mix(.55,1.,uDay),smoothstep(.25,1.35,r)),1.); }`,
    { tN: { value: nearMap }, tD: { value: farMap }, uF: { value: new Vector3(...m.front) }, uT: { value: new Vector3(...m.t) }, uR: { value: new Vector3(...m.r) }, uNear: { value: new Vector4(...m.near) }, uFar: { value: m.far }, uOff: { value: m.far_off } }));
  // four strings that hold the lid
  const lines = []; for (const [x, y, z] of [[111.6, 138, -76], [111.6, 138, 48], [24, 122, -72], [24, 122, 46]]) { const g = new CylinderGeometry(.22, .22, 1, 5, 1, true), a = g.attributes.position; for (let i = 0; i < a.count; i++) a.setXYZ(i, a.getX(i) + x, a.getY(i) > 0 ? y + 900 : y, a.getZ(i) + z); lines.push(add(g, material(`in vec3 position; void main(){ vec3 p=position; float a=uSway; p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz; p.y+=uLid; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, `void main(){ o=vec4(vec3(.42),1.); }`))); }
  return { all, big, small, hill, props, floor, lines, meta: m };
}

// Flat white clouds on strings. at = [right, toward the camera, height, size, kind] measured from the front edge of the hill, in meters.
export function buildClouds(d, m, list) {
  const g = new Group(), F = new Vector3(...m.front), T = new Vector3(...m.t), Rr = new Vector3(...m.r), k = 1 / .3048;
  const vs = `in vec3 position, normal; out vec3 vN; out float vY; uniform mat4 uM; uniform vec3 uAt; uniform float uPh,uUp,uS; 
    void main(){ float a=sin(uTime*.55+uPh)*.055, b=sin(uTime*.37+uPh*2.3)*.16; vec3 p=position*uS; float h=170.; p.y-=0.; vec3 q=vec3(p.x*cos(a)-(p.y-h)*sin(a), p.x*sin(a)+(p.y-h)*cos(a)+h, p.z); q.xz=mat2(cos(b),sin(b),-sin(b),cos(b))*q.xz; vec3 n=normal; n.xz=mat2(cos(b),sin(b),-sin(b),cos(b))*n.xz;
      vN=mat3(uM)*n; vY=position.y; vec4 w=uM*vec4(q,1.); w.xyz+=uAt+vec3(0.,uUp+sin(uTime*.8+uPh)*.8,0.); gl_Position=projectionMatrix*viewMatrix*w; }`;
  const fs = `in vec3 vN; in float vY; uniform float uA; void main(){ vec3 n=normalize(vN); float l=clay(n)*.42+.62+.10*vY; o=vec4(vec3(uA*l)*mix(.42,1.,uDay),1.); }`;
  const items = list.map(([x, y, z, s, kind, fixed], i) => {
    const geo = new BufferGeometry(); geo.setAttribute('position', new BufferAttribute(d.arrays['p' + kind], 3)); geo.setAttribute('normal', new BufferAttribute(d.arrays['n' + kind], 3, true)); geo.setIndex(new BufferAttribute(d.arrays['i' + kind], 1));
    const M = new Matrix4().makeBasis(Rr, new Vector3(0, 1, 0), T), at = F.clone().addScaledVector(Rr, x * k).addScaledVector(T, y * k); at.y = m.gz + z * k; if (fixed) at.set(x, y, z);
    const u = { uM: { value: M }, uAt: { value: at }, uPh: { value: i * 1.7 }, uUp: { value: 0 }, uS: { value: s * k }, uA: { value: .92 } };
    const c = new Mesh(geo, material(vs, fs, u)); c.frustumCulled = false; g.add(c);
    const sg = new CylinderGeometry(.16, .16, 1, 5, 1, true); sg.translate(0, .5, 0); const p = sg.attributes.position; for (let j = 0; j < p.count; j++) p.setXYZ(j, p.getX(j) / (s * k), d.meta.top[kind - 1] * .92 + p.getY(j) * 420 / (s * k), p.getZ(j) / (s * k));
    const st = new Mesh(sg, material(vs, `in vec3 vN; in float vY; uniform float uA; void main(){ o=vec4(vec3(.42)*mix(.4,1.,uDay),1.); }`, u)); st.frustumCulled = false; g.add(st);
    return u;
  });
  return { group: g, items };
}
