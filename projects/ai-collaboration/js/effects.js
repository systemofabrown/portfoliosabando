// What the systems do at their ends: air puffs out of the diffusers, sprinklers spray, lamps switch on, water falls, rain fills the drains.
import { InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, InstancedBufferAttribute, BufferAttribute, BufferGeometry, IcosahedronGeometry, OctahedronGeometry, BoxGeometry, LatheGeometry, Mesh, Group, Vector2, Vector3, AdditiveBlending } from '../vendor/three.js';
import { material } from './stage.js';
import { FLOW, SYS } from './flow.js';

export const FX = { uAir: { value: 0 }, uSpray: { value: 0 }, uLamp: { value: 0 }, uWater: { value: 0 }, uRain: { value: 0 }, uBulb: { value: 0 }, uFlame: { value: 0 } };
const HASH = `float hash(float n){ return fract(sin(n)*43758.5453); }`;

function merge(list) { const v = [], n = [], f = []; for (const { g, at, s } of list) { const p = g.attributes.position, q = g.attributes.normal, o = v.length / 3; for (let i = 0; i < p.count; i++) { v.push(p.getX(i) * s + at[0], p.getY(i) * s + at[1], p.getZ(i) * s + at[2]); n.push(q.getX(i), q.getY(i), q.getZ(i)); } if (g.index) for (let i = 0; i < g.index.count; i++) f.push(g.index.getX(i) + o); else for (let i = 0; i < p.count; i++) f.push(i + o); } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(v), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3)); g.setIndex(f); return g; }
function many(base, rows, parts) { const g = new InstancedBufferGeometry(); g.setIndex(base.index); for (const k in base.attributes) g.setAttribute(k, base.attributes[k]); const w = parts.reduce((a, b) => a + b[1], 0), buf = new InstancedInterleavedBuffer(rows, w); let o = 0; for (const [k, n] of parts) { g.setAttribute(k, new InterleavedBufferAttribute(buf, n, o)); o += n; } g.instanceCount = rows.length / w; return g; }
const mesh = (g, m, order = 2) => { const x = new Mesh(g, m); x.frustumCulled = false; x.renderOrder = order; return x; };

export function buildEffects(d, water, lite) {
  const all = new Group(), out = { all };
  const smooth = (r, k) => { const g = new IcosahedronGeometry(r, k); const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const l = Math.hypot(p.getX(i), p.getY(i), p.getZ(i)); n.setXYZ(i, p.getX(i) / l, p.getY(i) / l, p.getZ(i) / l); } return g; };

  // air: one puff with every beat of the duct
  const e = d.arrays.air, puff = merge([{ g: smooth(1, lite ? 1 : 2), at: [0, 0, 0], s: .62 }, { g: smooth(1, lite ? 1 : 2), at: [.62, -.06, .1], s: .46 }, { g: smooth(1, lite ? 1 : 2), at: [-.6, -.08, -.1], s: .44 }, { g: smooth(1, lite ? 1 : 2), at: [.12, .30, .28], s: .42 }, { g: smooth(1, lite ? 1 : 2), at: [-.1, -.05, -.5], s: .4 }]), K = 3, R = [];
  for (let i = 0; i < e.length; i += 7) for (let k = 0; k < K; k++) R.push(...e.slice(i, i + 7), k);
  out.puffs = mesh(many(puff, new Float32Array(R), [['iA', 4], ['iB', 4]]), material(FLOW + HASH + `in vec3 position,normal; in vec4 iA,iB; out vec3 vN; flat out vec3 vC; uniform float uAir;
    void main(){ float dir=iA.w, s=iB.x, size=iB.y; int k=int(iB.z+.5); vec4 q=pace(k); float n=(uTime*q.y-s)/q.x+iB.w, ph=fract(n/3.), id=floor(n/3.)*7.+iB.w*3.+iA.x; float on=step(0.,past(k,s))*uAir;
      vec3 c=iA.xyz; c.y+=lift(c.y); vec3 r=vec3(hash(id)-.5,0.,hash(id*1.7)-.5); float sc;
      if(dir<.5){ c+=vec3(r.x*9.*ph,-7.6*(1.-pow(1.-ph,2.)),r.z*9.*ph); sc=size*(.55+2.1*ph)*smoothstep(0.,.10,ph)*(1.-smoothstep(.55,1.,ph)); }
      else if(dir<1.5){ float b=1.-ph; c+=vec3(r.x*8.*b,-6.*b,r.z*8.*b); sc=size*(.5+1.5*b)*smoothstep(0.,.25,ph)*(1.-smoothstep(.86,1.,ph)); }
      else { c+=vec3(r.x*8.*ph+6.*ph*ph,30.*ph,r.z*8.*ph); sc=size*(.8+3.4*ph)*smoothstep(0.,.08,ph)*(1.-smoothstep(.55,1.,ph)); }
      float a=hash(id*2.3)*6.28+ph; mat2 m=mat2(cos(a),sin(a),-sin(a),cos(a)); vec3 p=position,nn=normal; p.xz=m*p.xz; nn.xz=m*nn.xz; vN=nn; vC=mix(vec3(.92),uCol[k],dir<1.5?.34:.26); gl_Position=projectionMatrix*viewMatrix*vec4(p*sc*1.5*on+c,1.); if(on<.01) gl_Position=vec4(2.,2.,2.,1.); }`,
    `in vec3 vN; flat in vec3 vC; void main(){ float l=.42+clay(normalize(vN))*.72; o=vec4(vC*l*mix(.45,1.,uDay),1.); }`, { ...SYS, uAir: FX.uAir })); all.add(out.puffs);

  // sprinklers: drops on their way out and down
  const h = d.arrays.heads, D = 16, S = []; for (let i = 0; i < h.length; i += 7) for (let k = 0; k < D; k++) S.push(h[i], h[i + 1], h[i + 2], h[i + 3], h[i + 4], h[i + 5], h[i + 6], k);
  const drop = new OctahedronGeometry(1, 0); const dg = merge([{ g: drop, at: [0, 0, 0], s: 1 }]);
  out.spray = mesh(many(dg, new Float32Array(S), [['iA', 4], ['iB', 4]]), material(FLOW + HASH + `in vec3 position,normal; in vec4 iA,iB; out vec3 vN; uniform float uSpray;
    void main(){ int k=int(iB.y+.5); float s=iB.x, x=past(k,s), id=iB.w+iA.x*3.1+iA.z*1.7; float w=fract(uTime*.23-s*.006), on=smoothstep(3.,9.,x)*uSpray*max(smoothstep(0.,.05,w)*(1.-smoothstep(.42,.6,w)),(1.-smoothstep(26.,60.,x)));
      float ph=fract(uTime*1.25+hash(id)), a=(iB.w+hash(id*1.3)*.8)/16.*6.2832*3., rr=(2.2+5.2*hash(id*2.1)); vec3 c=iA.xyz; c.y+=lift(c.y); float H=min(iB.z,10.); vec3 v=vec3(cos(a)*rr,iA.w>0.?(1.6-2.*(H+1.6)*ph):(-1.-2.*(H-1.)*ph),sin(a)*rr);
      vec3 q=c+vec3(cos(a)*rr*ph,iA.w>0.?(1.6*ph-(H+1.6)*ph*ph):(-1.*ph-(H-1.)*ph*ph),sin(a)*rr*ph); vec3 u=normalize(v), t=normalize(cross(u,vec3(.3,.1,.9))), b=cross(u,t); vec3 p=(u*position.y*1.15+t*position.x*.26+b*position.z*.26)*on*(1.-smoothstep(.9,1.,ph)); vN=normalize(t*normal.x+u*normal.y+b*normal.z); gl_Position=projectionMatrix*viewMatrix*vec4(q+p,1.); if(on<.01) gl_Position=vec4(2.,2.,2.,1.); }`,
    `in vec3 vN; void main(){ o=vec4(vec3(.50,.80,1.)*(.75+clay(normalize(vN))*.6),1.); }`, { ...SYS, uSpray: FX.uSpray })); all.add(out.spray);
  // the sprinklers themselves
  const hd = []; for (let i = 0; i < h.length; i += 7) hd.push(h[i], h[i + 1], h[i + 2], h[i + 3], h[i + 4], h[i + 5]);
  out.heads = mesh(many(merge([{ g: smooth(1, 1), at: [0, 0, 0], s: 1 }]), new Float32Array(hd), [['iA', 4], ['iB', 2]]), material(FLOW + `in vec3 position,normal; in vec4 iA; in vec2 iB; out vec3 vN; flat out vec3 vC; void main(){ int k=int(iB.y+.5); float x=past(k,iB.x), g=x>0.?pop(x):0.; vec3 c=iA.xyz; c.y+=lift(c.y); vN=normal; vC=uCol[k]; gl_Position=projectionMatrix*viewMatrix*vec4(position*.62*g*uSys[k].w+c,1.); }`, `in vec3 vN; flat in vec3 vC; void main(){ o=vec4(vC*(.35+clay(normalize(vN))),1.); }`, SYS)); all.add(out.heads);

  // small flames for the sprinklers to put out
  const pick = [], used = []; for (let i = 0; i < h.length; i += 7) { if (h[i + 5] > 14.5 || h[i + 1] < 66) continue; const x = h[i], z = h[i + 2]; if (used.every((q) => Math.hypot(q[0] - x, q[1] - z) + Math.abs(q[2] - h[i + 1]) * 1.5 > 40)) { used.push([x, z, h[i + 1]]); pick.push(x, h[i + 1] - h[i + 6], z, h[i + 4]); } }
  const fl = new LatheGeometry([[0, 0], [.55, .1], [.92, .55], [.9, 1.05], [.62, 1.7], [.3, 2.3], [.08, 2.8], [0, 2.95]].map((q) => new Vector2(...q)), 14);
  out.flames = mesh(many(fl, new Float32Array(pick), [['iA', 4]]), material(FLOW + HASH + `in vec3 position,normal; in vec4 iA; out float vY; out vec3 vN; uniform float uFlame;
    void main(){ vec3 c=iA.xyz; c.y+=lift(c.y+1.5); float x=past(14,iA.w), sd=hash(iA.x), k=uFlame*(1.-smoothstep(10.,34.,x)); vec3 p=position*vec3(1.25,1.45,1.25); float y=position.y/2.95; p.x+=y*y*.55*sin(uTime*7.+sd*20.+y*4.); p.z+=y*y*.45*cos(uTime*6.1+sd*31.+y*3.); p.y*=1.+.16*sin(uTime*9.+sd*9.); vY=y; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(p*k*2.1+c,1.); if(k<.01) gl_Position=vec4(2.,2.,2.,1.); }`,
    `in float vY; in vec3 vN; void main(){ vec3 c=mix(vec3(1.,.78,.22),vec3(1.,.22,.05),smoothstep(.05,.95,vY)); o=vec4(c*(1.5+.7*(1.-vY)),1.); }`, { ...SYS, uFlame: FX.uFlame })); all.add(out.flames); out.flameCount = pick.length / 4;

  // lamps
  const L = d.arrays.lights; out.lampS = [[], [], [], []]; for (let i = 0; i < L.length; i += 6) out.lampS[L[i + 4]].push(L[i + 3]); out.lampS.forEach((a) => a.sort((p, q) => p - q));
  out.lamps = mesh(many(new BoxGeometry(2, 2, 2, ...(lite ? [2, 2, 2] : [4, 4, 4])), L, [['iA', 4], ['iB', 2]]), material(FLOW + HASH + `in vec3 position; in vec4 iA; in vec2 iB; out vec3 vN; flat out float vL; uniform float uLamp,uBulb; 
    void main(){ float x=past(17,iA.w), g=x>0.?pop(x*.6):0.; float f=x<26.?step(.45,hash(floor(x*1.6)+iA.x)):1.; vL=step(0.,x)*f*uLamp; vec3 u=normalize(position), au=abs(u); float e=4.; vec3 q=u*pow(pow(au.x,e)+pow(au.y,e)+pow(au.z,e),-1./e); vec3 h=iB.y>2.5?vec3(.55,.32,.55):iB.y>1.5?vec3(.62,.34,.62):vec3(.95,.24,.95); vec3 c=iA.xyz; c.y+=lift(c.y-.15); vN=normalize(sign(u)*pow(abs(q),vec3(3.))/h); gl_Position=projectionMatrix*viewMatrix*vec4(q*h*g*uBulb+c,1.); if(uBulb<.01) gl_Position=vec4(2.,2.,2.,1.); }`,
    `in vec3 vN; flat in float vL; void main(){ o=vec4(mix(vec3(.55)*(.2+clay(normalize(vN)))*mix(.4,1.,uDay),vec3(1.,.80,.50)*3.4,vL),1.); }`, { ...SYS, uLamp: FX.uLamp, uBulb: FX.uBulb })); all.add(out.lamps);

  // pools and the fall
  const wg = new BufferGeometry(); wg.setAttribute('position', new BufferAttribute(water.arrays.pos, 3)); wg.setAttribute('kind', new BufferAttribute(water.arrays.kind, 3)); wg.setIndex(new BufferAttribute(water.arrays.idx, 1));
  out.water = mesh(wg, material(`in vec3 position,kind; out vec3 vP,vK; out float vY; void main(){ vec3 p=position; vY=p.y; p.y+=lift(kind.z>1.5?p.y:p.y); vP=p; vK=kind; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    HASH + `in vec3 vP,vK; in float vY; uniform float uWater; float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f*=f*(3.-2.*f); float a=dot(i,vec2(1.,57.)); return mix(mix(hash(a),hash(a+1.),f.x),mix(hash(a+57.),hash(a+58.),f.x),f.y); }
    void main(){ vec3 blue=vec3(.05,.42,.72), c; if(vK.z>1.5){ float u=vK.x*26., y=vP.y*.16+uTime*1.9; float s=n2(vec2(u,y*.55))*.6+n2(vec2(u*2.3,y))*.4; float e=smoothstep(.34,.72,s); if(s<mix(.16,.30,uWater)) discard; c=mix(vec3(.40+.14*e),mix(blue*1.2,vec3(.78,.95,1.15),e),uWater); }
      else { vec2 q=vP.xz; float r=n2(q*.55+vec2(uTime*.5,0.))+n2(q*.8-vec2(0.,uTime*.6)); float g=smoothstep(.94,1.02,r)*(1.-smoothstep(1.06,1.16,r)); vec2 f=q-vec2(118.,-14.); float ring=vK.z<.5?.5+.5*sin(length(f)*1.6-uTime*5.):0.; ring*=1.-smoothstep(6.,24.,length(f)); c=mix(vec3(.34+.16*g+.10*ring),blue*(.8+.5*g)+vec3(.35,.5,.6)*(g*.6+ring*.35),uWater); }
      o=vec4(c*mix(.45,1.,uDay),1.); }`, { uWater: FX.uWater }, { side: 2 }), 2); all.add(out.water);

  // rain from two clouds onto the roof drains
  const RN = 150, rr = []; for (let c = 0; c < 2; c++) for (let i = 0; i < RN; i++) rr.push(109.4, 0, c ? -46.5 : 18.5, i + c * 200);
  out.rain = mesh(many(dg, new Float32Array(rr), [['iA', 4]]), material(HASH + `in vec3 position,normal; in vec4 iA; out vec3 vN; uniform float uRain; void main(){ float id=iA.w, ph=fract(uTime*.95+hash(id)); vec2 q=vec2(hash(id*1.7)-.5,hash(id*2.9)-.5); vec3 c=iA.xyz+vec3(q.x*21.,0.,q.y*13.); float y1=120.6+lift(121.), y0=y1+40.; c.y=mix(y0,y1,ph*ph*.55+ph*.45); vec3 p=position*vec3(.2,1.25,.2)*uRain*step(hash(id*3.3),uRain); vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(p+c,1.); if(uRain<.01) gl_Position=vec4(2.,2.,2.,1.); }`, `in vec3 vN; void main(){ o=vec4(vec3(.42,.78,1.)*(.7+clay(normalize(vN))*.6),1.); }`, { uRain: FX.uRain })); all.add(out.rain);
  return out;
}
