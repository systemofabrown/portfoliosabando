// Everything that runs through the building. Each tube, machine, diffuser, sprinkler and light knows how far it is
// from the source of its system, so one number per system (the front) lets the flow run on, and time lets it pump.
import { InstancedBufferGeometry, InstancedBufferAttribute, BufferAttribute, BufferGeometry, BoxGeometry, IcosahedronGeometry, Mesh, Group, Vector4, Vector3, Color, NormalBlending, AdditiveBlending, GreaterDepth, LessEqualDepth, InstancedInterleavedBuffer, InterleavedBufferAttribute } from '../vendor/three.js';
import { material } from './stage.js';

const hex = (r, g, b) => { const f = (c) => { c /= 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }; return new Vector3(f(r), f(g), f(b)); };
// Supply, return, outdoor, exhaust air; heating water out and back; ground loop out and back; cold, hot, waste, vent, storm, waterfall; sprinklers wet and dry; feeders; circuits
export const COLORS = [hex(88, 158, 244), hex(232, 122, 196), hex(78, 208, 170), hex(214, 160, 62), hex(252, 92, 58), hex(255, 164, 66), hex(186, 126, 62), hex(222, 172, 100), hex(66, 172, 244), hex(250, 96, 124), hex(146, 200, 72), hex(172, 210, 112), hex(42, 182, 196), hex(30, 196, 248), hex(255, 62, 54), hex(246, 92, 212), hex(255, 206, 40), hex(255, 214, 64)];
export const SYS = { uGhost: { value: 1 }, uSys: { value: Array.from({ length: 18 }, () => new Vector4(-1, 0, 0, 0)) }, uCol: { value: COLORS } };

// front, beat, size; x = how far the front has passed a point
export const FLOW = `
uniform vec4 uSys[18]; uniform vec3 uCol[18]; uniform float uGhost;
float bump(float x,float w){ x=fract(x)-.5; return exp(-x*x/(w*w)); }
vec4 pace(int k){ return k<4 ? vec4(40.,17.,.30,.17) : k<8 ? vec4(30.,24.,.85,.12) : k<14 ? vec4(26.,21.,1.18,.115) : k<16 ? vec4(24.,32.,.95,.12) : vec4(70.,120.,1.,.05); }  // spacing, speed, swell, width
float beat(int k,float s){ vec4 q=pace(k); return bump((s-uTime*q.y)/q.x,q.w)*uSys[k].y; }
float past(int k,float s){ return uSys[k].x-s; }
float pop(float x){ return x<=0.?0.: 1.-exp(-x*.42)*cos(x*.62); }
`;

function tube(rings, sides, caps) {
  const P = [], I = [], prof = [];
  for (let i = caps; i > 0; i--) { const a = Math.PI / 2 * i / caps; prof.push([0, -Math.sin(a), Math.cos(a)]); }
  for (let i = 0; i < rings; i++) prof.push([i / (rings - 1), 0, 1]);
  for (let i = 1; i <= caps; i++) { const a = Math.PI / 2 * i / caps; prof.push([1, Math.sin(a), Math.cos(a)]); }
  prof.forEach(([t, off, rad]) => { for (let j = 0; j < sides; j++) P.push(t, off, rad, j / sides * Math.PI * 2); });
  for (let r = 0; r < prof.length - 1; r++) for (let j = 0; j < sides; j++) { const a = r * sides + j, b = r * sides + (j + 1) % sides, c = a + sides, e = b + sides; I.push(a, b, e, a, e, c); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 4)); g.setIndex(I); return g;
}
function instanced(base, data, stride, parts) {
  const g = new InstancedBufferGeometry(); g.index = base.index; for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
  const buf = new InstancedInterleavedBuffer(data, stride); let o = 0; for (const [name, n] of parts) { g.setAttribute(name, new InterleavedBufferAttribute(buf, n, o)); o += n; }
  g.instanceCount = data.length / stride; return g;
}

const TUBE_V = `
in vec4 position, iA, iB, iC; out vec3 vN,vP; flat out vec3 vC; out vec4 vF;
float hash(float n){ return fract(sin(n)*43758.5453); }
void main(){ int k=int(iC.z+.5); vec3 a=iA.xyz,b=iA.xyz; b=vec3(iA.w,iB.xy); float s0=iB.z,s1=iB.w; a.y+=lift(a.y); b.y+=lift(b.y);
  float t=position.x, s=mix(s0,s1,t), x=past(k,s), size=uSys[k].w, hw=iC.x, hh=iC.y, n=iC.w;
  vec3 d=b-a; float l=length(d); d=l>1e-4?d/l:vec3(0.,1.,0.); vec3 sd=abs(d.y)>.9?normalize(vec3(a.x,0.,a.z)+vec3(1e-3)):normalize(cross(d,vec3(0.,1.,0.))), up=cross(sd,d);
  float full=smoothstep(-.5,5.,x), be=beat(k,s)*full, tip=exp(-pow((x-3.)/3.4,2.))*step(0.,uSys[k].x)*step(.001,uSys[k].z);
  vec4 q=pace(k); float dq=(beat(k,s+.4)-beat(k,s-.4))*full/.8;
  float swell=q.z, r=mix(.52,1.,full); float add=0., slope=0.;
  bool wire=k>15; if(!wire){ add=be*swell*(k<4?.55:.52)+tip*(k<4?.5:.55); slope=dq*swell*.52; }
  vec2 h=(vec2(hw,hh)*r+add)*size; 
  vec2 c=vec2(cos(position.w),sin(position.w)); float e=pow(pow(abs(c.x),n)+pow(abs(c.y),n),-1./n); vec2 sq=c*e;
  vec2 g=vec2(sign(c.x)*pow(abs(sq.x),n-1.)/h.x,sign(c.y)*pow(abs(sq.y),n-1.)/h.y); 
  vec3 p=mix(a,b,t)+d*position.y*min(h.x,h.y)+(sd*sq.x*h.x+up*sq.y*h.y)*position.z;
  vec3 nn=normalize(normalize(sd*g.x+up*g.y)*position.z+d*position.y-d*slope*(1.-abs(position.y)));
  if(wire){ float z=floor(uTime*24.), j=(be*1.3+tip*.6)*(k==17?.55:.8); float w=smoothstep(0.,.25,t)*smoothstep(1.,.75,t); p+=(sd*(hash(s*3.1+z)-.5)+up*(hash(s*5.7+z*1.3)-.5))*j*2.6*w; }
  vN=nn; vC=uCol[k]; vF=vec4(full,be,tip,wire?1.:0.); vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); if(size<.01) gl_Position=vec4(2.,2.,2.,1.); }`;
const TUBE_F = `
in vec3 vN,vP; flat in vec3 vC; in vec4 vF; uniform vec3 cameraPosition; uniform vec4 uSys[18]; uniform float uGhost; 
void main(){ vec3 n=normalize(vN), v=normalize(cameraPosition-vP), h=normalize(uKey+v); float l=clay(n)*1.05+.17; l*=mix(.42,1.,uDay);
  vec3 grey=vec3(.62)*l, col=vC*l*1.25+vC*vC*.10; float sp=pow(max(dot(n,h),0.),46.)*.5*mix(.3,1.,uDay);
  vec3 c=mix(grey,col+sp,vF.x); c+=vC*(vF.y*.22+vF.z*1.1);
  if(vF.w>.5) c=mix(grey*.8,vC*(.30+l*.5),vF.x)+(vC*2.6+vec3(1.2,1.1,.8))*(vF.y*1.6+vF.z*2.4);

#ifdef GHOST
  o=vec4(mix(grey,vC*.9,vF.x)+vC*vF.w*vF.y*2.,(.10+.22*vF.x+.3*vF.y+.4*vF.z)*uGhost*(vC.r>.3&&vC.r<.75&&vC.b<.2?1.9:1.));
#else
  o=vec4(c,1.);
#endif
}`;

const UNIT_V = `
in vec3 position; in vec4 iA,iB; in vec3 iC; out vec3 vN,vP; flat out vec3 vC; out vec4 vF;
void main(){ vec3 ce=iA.xyz, h=vec3(iA.w,iB.xy); float yaw=iB.z, e=iB.w; int k=int(iC.x+.5); float s=iC.y; int an=int(iC.z+.5);
  float x=past(k,s), size=uSys[k].w, be=beat(k,s)*step(0.,x), g=x>0.?pop(x):0., seed=ce.x*1.7+ce.z;
  vec3 st=vec3(1.); float act=uSys[k].y*step(0.,x);
  if(an==1){ float a=sin(uTime*3.1+seed)*.06*act; st=vec3(1.-a,1.+a*1.3,1.-a); }
  if(an==2){ float a=pow(abs(sin(uTime*5.2+seed)),3.)*.30*act; st=vec3(1.+a*.55,1.-a,1.+a*.55); }
  if(an==5){ float a=be*.42; st=vec3(1.-a*.4,1.+a,1.-a*.4); }
  float big=k<16?1.12:1.2; h*=st*mix(.55,1.,min(g,1.35))*size*big;
  vec3 u=normalize(position), au=abs(u); float r=pow(pow(au.x,e)+pow(au.y,e)+pow(au.z,e),-1./e); vec3 q=u*r; vec3 n=normalize(sign(u)*pow(abs(q),vec3(e-1.))/max(h,vec3(1e-4))); vec3 p=q*h; p.y+=(st.y-1.)*iB.x;
  if(an==4&&act>0.) p+=.05*sin(uTime*vec3(61.,53.,47.)+seed)*act;
  float a=yaw; mat2 m=mat2(cos(a),-sin(a),sin(a),cos(a)); p.xz=m*p.xz; n.xz=m*n.xz; ce.y+=lift(ce.y-iB.x*.0); p+=ce;
  vN=n; vC=uCol[k]; vF=vec4(step(0.,x)*min(g,1.),be,exp(-pow((x-4.)/5.,2.)),0.); vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); if(size<.01) gl_Position=vec4(2.,2.,2.,1.); }`;

export function buildFlow(d, lite) { // lite: coarser tubes for phones
  const all = new Group(), groups = [0, 1, 2, 3, 4].map(() => { const g = new Group(); all.add(g); return g; });
  const parts = [['iA', 4], ['iB', 4], ['iC', 4]], size = lite ? [[2, 6, 1], [5, 6, 1], [12, 6, 1], [24, 6, 1]] : [[2, 8, 2], [7, 8, 2], [18, 8, 2], [36, 8, 2]], wire = lite ? [[3, 3, 0], [7, 3, 0], [13, 3, 0], [26, 3, 0]] : [[3, 5, 0], [9, 5, 0], [18, 5, 0], [36, 5, 0]];
  const make = (vs, fs, ghost) => material(FLOW + vs, fs, SYS, ghost ? { defines: { GHOST: 1 }, transparent: true, depthWrite: false, depthFunc: GreaterDepth, blending: NormalBlending } : {});
  const solid = make(TUBE_V, TUBE_F, false), ghost = make(TUBE_V, TUBE_F, true);
  for (let g = 0; g < 5; g++) for (let k = 0; k < 4; k++) { const a = d.arrays['t' + g + k]; if (!a) continue; const geo = instanced(tube(...(g === 4 ? wire : size)[k]), a, 12, parts); for (const [m, r] of [[solid, 1], [ghost, 5]]) { const x = new Mesh(geo, m); x.frustumCulled = false; x.renderOrder = r; groups[g].add(x); } }
  const ug = instanced(new BoxGeometry(2, 2, 2, ...(lite ? [4, 4, 4] : [7, 7, 7])), d.arrays.units, 11, [['iA', 4], ['iB', 4], ['iC', 3]]);
  const units = [make(UNIT_V, TUBE_F, false), make(UNIT_V, TUBE_F, true)].map((m, i) => { const x = new Mesh(ug, m); x.frustumCulled = false; x.renderOrder = i ? 5 : 1; all.add(x); return x; });
  return { all, groups, units, meta: d.meta };
}
