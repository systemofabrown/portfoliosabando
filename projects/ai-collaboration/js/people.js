// Little glowing figures. Walkers follow closed loops on the free floor, others stand and talk, sit in the amphitheater or speak on the stage.
import { InstancedBufferGeometry, InstancedBufferAttribute, BufferAttribute, Mesh, Group, DynamicDrawUsage, AdditiveBlending, PlaneGeometry, Vector3 } from '../vendor/three.js';
import { material } from './stage.js';

export const P = { uGlow: { value: 1.3 }, uUmb: { value: 0 }, uCheer: { value: 0 }, uTall: { value: 1.06 } };

const BODY = `
in vec4 position, iP, iQ; in vec3 normal; out vec3 vN,vP; flat out float vS; flat out float vK; uniform float uUmb,uCheer,uTall;
void rx(inout vec3 p, inout vec3 n, vec2 o, float a){ float c=cos(a), s=sin(a); p.yz-=o; p.yz=vec2(p.y*c+p.z*s,-p.y*s+p.z*c)+o; n.yz=vec2(n.y*c+n.z*s,-n.y*s+n.z*c); }
void main(){ vec3 p=position.xyz, n=normal; int k=int(position.w+.5); float ph=iQ.x, pose=iQ.y, seed=iQ.w; bool walk=pose>.5&&pose<1.5, sit=pose>1.5&&pose<2.5, talk=pose>2.5;
  float side=(k==3||k==4||k==7||k==8)?3.14159:0., a=0., b=0.;
  if(k>0&&k<5){ float q=ph+side; if(walk){ a=.52*sin(q); b=-.12-.85*pow(max(0.,cos(q)),1.4); } else if(sit){ a=1.42; b=-1.42; } else { a=.03*sin(uTime*.7+seed+side); }
    if(k==2||k==4) rx(p,n,vec2(1.65,.03),b); rx(p,n,vec2(3.02,0.),a); }
  if(k>4&&k<9){ float q=ph+side; float e=.25; if(walk){ a=-.46*sin(q); e=.35+.25*max(0.,sin(q)); } else if(sit){ a=.45; e=.75; }
    else { float g=pow(max(0.,sin(uTime*(talk?1.3:.8)+seed*3.+side*.7)),2.); a=.12+g*(talk?1.0:.55); e=.3+g*1.1; }
    float hi=uCheer*(.5+.5*sin(uTime*5.+seed*2.)); if(!walk||uCheer>.5){ a=mix(a,2.7+.3*hi,uCheer); e=mix(e,.25,uCheer); }
    if(k==5&&uUmb>.01&&iQ.z>.5){ a=mix(a,1.25,uUmb); e=mix(e,1.5,uUmb); }
    if(k==6||k==8) rx(p,n,vec2(3.46,-.06),e); rx(p,n,vec2(4.45,-.03),a); }
  if(walk) p.y+=.09*abs(cos(ph))-.05; if(sit) p.y-=2.62; if(sit) p.y+=uCheer*.5*max(0.,sin(uTime*5.+seed*2.));
  if(k==9){ float u=uUmb*step(.5,iQ.z); p=mix(vec3(0.,4.,0.),p,u); if(u<.01) p=vec3(0.,3.6,0.); }
  p*=uTall; float h=iP.w, c=cos(h), s=sin(h); p.xz=vec2(p.x*c+p.z*s,-p.x*s+p.z*c); n.xz=vec2(n.x*c+n.z*s,-n.x*s+n.z*c);
  p+=iP.xyz; p.y+=lift(iP.y+1.5); vN=n; vP=p; vS=seed; vK=float(k); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const BODY_F = `in vec3 vN,vP; flat in float vS; flat in float vK; uniform float uGlow; void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; float l=.74+.26*clay(n)*1.2; vec3 c=vec3(1.,.975,.93)*uGlow*l; if(vK>8.5) c=(fract(vS*7.3)>.28?vec3(1.,.13,.10):vec3(1.,.93,.86))*(.35+clay(n)*.75); o=vec4(c,1.); }`;

function umbrella() { // a dome with ribs and a stick, part 9
  const v = [], n = [], f = [], S = 10, R = 5;
  for (let r = 0; r <= R; r++) for (let j = 0; j < S; j++) { const a = r / R * 1.25, b = j / S * 6.2832, q = 2.35 * Math.sin(a) * (r === R && j % 2 ? .94 : 1); v.push(q * Math.cos(b) + .5, 6.55 + 1.35 * (Math.cos(a) - .3), q * Math.sin(b) + .55); n.push(Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)); }
  for (let r = 0; r < R; r++) for (let j = 0; j < S; j++) { const a = r * S + j, b = r * S + (j + 1) % S; f.push(a, b, b + S, a, b + S, a + S); }
  const o = v.length / 3; for (const [x, z] of [[.06, 0], [-.04, .05], [-.04, -.05]]) for (const y of [3.7, 7.5]) { v.push(.5 + x, y, .55 + z); n.push(x * 16, 0, z * 16); }
  for (let j = 0; j < 3; j++) { const a = o + j * 2, b = o + ((j + 1) % 3) * 2; f.push(a, b, b + 1, a, b + 1, a + 1); }
  return { v, n, f };
}

export function buildPeople(d) {
  const { pts, still, fp, fn, fi } = d.arrays, loops = d.meta.loops, u = umbrella(), base = fp.length / 4, extra = u.v.length / 3;
  const pos = new Float32Array((base + extra) * 4), nor = new Float32Array((base + extra) * 3), idx = new Uint16Array(fi.length + u.f.length);
  pos.set(fp); for (let i = 0; i < fn.length; i++) nor[i] = fn[i] / 127; idx.set(fi);
  for (let i = 0; i < extra; i++) { pos.set([u.v[i * 3], u.v[i * 3 + 1], u.v[i * 3 + 2], 9], (base + i) * 4); nor.set([u.n[i * 3], u.n[i * 3 + 1], u.n[i * 3 + 2]], (base + i) * 3); } u.f.forEach((q, i) => { idx[fi.length + i] = q + base; });
  const rnd = (i) => { const x = Math.sin(i * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };
  const walkers = loops.map(([o, n], i) => { const s = new Float32Array(n + 1); for (let k = 0; k < n; k++) { const a = (o + k) * 3, b = (o + (k + 1) % n) * 3; s[k + 1] = s[k] + Math.hypot(pts[b] - pts[a], pts[b + 2] - pts[a + 2]); } return { o, n, s, L: s[n], v: (3.6 + rnd(i) * 1.5) * (rnd(i + 50) > .5 ? 1 : -1), at: rnd(i + 9) * s[n], k: 0, h: null }; });
  const N = walkers.length + still.length / 5, iP = new InstancedBufferAttribute(new Float32Array(N * 4), 4), iQ = new InstancedBufferAttribute(new Float32Array(N * 4), 4); iP.setUsage(DynamicDrawUsage); iQ.setUsage(DynamicDrawUsage);
  const indoors = (y) => (y > 60 ? 1 : 0);
  for (let i = 0; i < still.length / 5; i++) { const j = walkers.length + i, q = i * 5; iP.setXYZW(j, still[q], still[q + 1], still[q + 2], still[q + 4]); iQ.setXYZW(j, 0, still[q + 3], indoors(still[q + 1]), rnd(i) * 6.28); }
  const geo = new InstancedBufferGeometry(); geo.setAttribute('position', new BufferAttribute(pos, 4)); geo.setAttribute('normal', new BufferAttribute(nor, 3)); geo.setIndex(new BufferAttribute(idx, 1)); geo.setAttribute('iP', iP); geo.setAttribute('iQ', iQ); geo.instanceCount = N;
  const all = new Group(), body = new Mesh(geo, material(BODY, BODY_F, P, { side: 2 })); body.frustumCulled = false; body.renderOrder = 2; all.add(body);
  // the light they shed on the floor
  const pg = new InstancedBufferGeometry(), q = new PlaneGeometry(2, 2); q.rotateX(-Math.PI / 2); pg.setIndex(q.index); pg.setAttribute('position', q.attributes.position); pg.setAttribute('iP', iP); pg.setAttribute('iQ', iQ); pg.instanceCount = N;
  const pool = new Mesh(pg, material(`in vec3 position; in vec4 iP,iQ; out vec2 v; void main(){ v=position.xz; vec3 p=position*vec3(5.4,1.,5.4)+iP.xyz; p.y+=.10+lift(iP.y+1.5); if(iQ.y>1.5&&iQ.y<2.5) p=vec3(0.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, `in vec2 v; uniform float uGlow; void main(){ float r=length(v), a=pow(max(0.,1.-r),2.4); o=vec4(vec3(1.,.93,.82)*a*.26*uGlow*mix(1.7,1.,uDay),1.); }`, P, { transparent: true, depthWrite: false, blending: AdditiveBlending })); pool.frustumCulled = false; pool.renderOrder = 3; all.add(pool);
  function step(t) {
    walkers.forEach((w, i) => {
      let s = (w.at + w.v * t) % w.L; if (s < 0) s += w.L;
      let k = w.k; if (s < w.s[k] || s >= w.s[k + 1]) { let a = 0, b = w.n; while (b - a > 1) { const m = (a + b) >> 1; if (w.s[m] <= s) a = m; else b = m; } k = w.k = a; }
      const f = (s - w.s[k]) / (w.s[k + 1] - w.s[k] || 1), a = (w.o + k) * 3, b = (w.o + (k + 1) % w.n) * 3, c = (w.o + (k + 2) % w.n) * 3, z = (w.o + (k + w.n - 1) % w.n) * 3;
      const x = pts[a] + (pts[b] - pts[a]) * f, y = Math.max(pts[a + 1], pts[b + 1]) * .5 + (pts[a + 1] + (pts[b + 1] - pts[a + 1]) * f) * .5, zz = pts[a + 2] + (pts[b + 2] - pts[a + 2]) * f;
      const dx = (pts[b] - pts[z]) * (1 - f) + (pts[c] - pts[a]) * f, dz = (pts[b + 2] - pts[z + 2]) * (1 - f) + (pts[c + 2] - pts[a + 2]) * f, sg = Math.sign(w.v);
      iP.setXYZW(i, x, y, zz, Math.atan2(dx * sg, dz * sg)); iQ.setXYZW(i, s * sg / 4.7 * 6.2832 + i, 1, indoors(y), i * 1.37);
    });
    iP.needsUpdate = iQ.needsUpdate = true;
  }
  step(0); return { all, step, count: N };
}
