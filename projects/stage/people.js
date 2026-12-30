// Little glowing people. Walkers follow closed loops, others stand and talk or sit. Meters; the figure itself is drawn in feet.
import { InstancedBufferGeometry, InstancedBufferAttribute, BufferAttribute, Mesh, Group, DynamicDrawUsage, AdditiveBlending, PlaneGeometry } from '../ai-collaboration/vendor/three.js';
import { material, U } from './scene.js';

const BODY = `
in vec4 position, iP, iQ; in vec3 normal; out vec3 vN;
void rx(inout vec3 p, inout vec3 n, vec2 o, float a){ float c=cos(a), s=sin(a); p.yz-=o; p.yz=vec2(p.y*c+p.z*s,-p.y*s+p.z*c)+o; n.yz=vec2(n.y*c+n.z*s,-n.y*s+n.z*c); }
void main(){ vec3 p=position.xyz, n=normal; int k=int(position.w+.5); float ph=iQ.x, pose=iQ.y, seed=iQ.w, T=uTime; bool walk=pose>.5&&pose<1.5, sit=pose>1.5&&pose<2.5, talk=pose>2.5;
  float side=(k==3||k==4||k==7||k==8)?3.14159:0., a=0., b=0.;
  if(k>0&&k<5){ float q=ph+side; if(walk){ a=.52*sin(q); b=-.12-.85*pow(max(0.,cos(q)),1.4); } else if(sit){ a=1.42; b=-1.42; } else { a=.03*sin(T*.7+seed+side); }
    if(k==2||k==4) rx(p,n,vec2(1.65,.03),b); rx(p,n,vec2(3.02,0.),a); }
  if(k>4&&k<9){ float q=ph+side; float e=.25; if(walk){ a=-.46*sin(q); e=.35+.25*max(0.,sin(q)); } else if(sit){ a=.45; e=.75; }
    else { float g=pow(max(0.,sin(T*(talk?1.3:.8)+seed*3.+side*.7)),2.); a=.12+g*(talk?1.0:.55); e=.3+g*1.1; }
    if(k==6||k==8) rx(p,n,vec2(3.46,-.06),e); rx(p,n,vec2(4.45,-.03),a); }
  if(walk) p.y+=.09*abs(cos(ph))-.05; if(sit) p.y-=2.62;
  p*=.323*iQ.z*uBody; float h=iP.w, c=cos(h), s=sin(h); p.xz=vec2(p.x*c+p.z*s,-p.x*s+p.z*c); n.xz=vec2(n.x*c+n.z*s,-n.x*s+n.z*c);
  p+=iP.xyz; vN=n; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const BODY_F = `in vec3 vN; void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; float l=.74+.26*clay(n)*1.2; o=vec4(vec3(1.,.975,.93)*uGlow*l,1.); }`;

export function buildPeople(fig, d, tall = 1) {
  const { fp, fn, fi } = fig.arrays, pts = d.arrays.pts || new Float32Array(0), still = d.arrays.still || new Float32Array(0), nor = new Float32Array(fn.length); for (let i = 0; i < fn.length; i++) nor[i] = fn[i] / 127;
  const rnd = (i) => { const x = Math.sin(i * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };
  const walkers = d.meta.loops.map(([o, n, z = 1], i) => { const s = new Float32Array(n + 1); for (let k = 0; k < n; k++) { const a = (o + k) * 3, b = (o + (k + 1) % n) * 3; s[k + 1] = s[k] + Math.hypot(pts[b] - pts[a], pts[b + 2] - pts[a + 2]); } return { o, n, s, L: s[n], z, v: (1.1 + rnd(i) * .45) * tall * z * (rnd(i + 50) > .5 ? 1 : -1), at: rnd(i + 9) * s[n], k: 0 }; });
  const C = d.arrays.still ? d.size.still : 5, M = still.length / C, N = walkers.length + M, iP = new InstancedBufferAttribute(new Float32Array(N * 4), 4), iQ = new InstancedBufferAttribute(new Float32Array(N * 4), 4); iP.setUsage(DynamicDrawUsage); iQ.setUsage(DynamicDrawUsage);
  for (let i = 0; i < M; i++) { const j = walkers.length + i, q = i * C; iP.setXYZW(j, still[q], still[q + 1], still[q + 2], still[q + 4]); iQ.setXYZW(j, 0, still[q + 3], tall * (C > 5 ? still[q + 5] : 1) * (.96 + rnd(i + 3) * .08), rnd(i) * 6.28); }
  const geo = new InstancedBufferGeometry(); geo.setAttribute('position', new BufferAttribute(fp, 4)); geo.setAttribute('normal', new BufferAttribute(nor, 3)); geo.setIndex(new BufferAttribute(fi, 1)); geo.setAttribute('iP', iP); geo.setAttribute('iQ', iQ); geo.instanceCount = N;
  const all = new Group(), body = new Mesh(geo, material(BODY, BODY_F, {}, { side: 2 })); body.frustumCulled = false; body.renderOrder = 2; all.add(body);
  // the light they shed on the floor
  const pg = new InstancedBufferGeometry(), q = new PlaneGeometry(2, 2); q.rotateX(-Math.PI / 2); pg.setIndex(q.index); pg.setAttribute('position', q.attributes.position); pg.setAttribute('iP', iP); pg.setAttribute('iQ', iQ); pg.instanceCount = N;
  const pool = new Mesh(pg, material(`in vec3 position; in vec4 iP,iQ; out vec2 v; void main(){ v=position.xz; vec3 p=position*vec3(1.65,1.,1.65)*iQ.z+iP.xyz; p.y+=.03*min(1.,iQ.z); if(iQ.y>1.5&&iQ.y<2.5) p=vec3(0.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, `in vec2 v; void main(){ float r=length(v), a=pow(max(0.,1.-r),2.4); o=vec4(vec3(1.,.93,.82)*a*.26*uGlow*uBody*mix(1.7,1.,uDay),1.); }`, {}, { transparent: true, depthWrite: false, blending: AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })); pool.frustumCulled = false; pool.renderOrder = 3; all.add(pool);
  function step(t) {
    walkers.forEach((w, i) => {
      let s = (w.at + w.v * t) % w.L; if (s < 0) s += w.L;
      let k = w.k; if (s < w.s[k] || s >= w.s[k + 1]) { let a = 0, b = w.n; while (b - a > 1) { const m = (a + b) >> 1; if (w.s[m] <= s) a = m; else b = m; } k = w.k = a; }
      const f = (s - w.s[k]) / (w.s[k + 1] - w.s[k] || 1), a = (w.o + k) * 3, b = (w.o + (k + 1) % w.n) * 3, c = (w.o + (k + 2) % w.n) * 3, z = (w.o + (k + w.n - 1) % w.n) * 3, sg = Math.sign(w.v);
      const dx = (pts[b] - pts[z]) * (1 - f) + (pts[c] - pts[a]) * f, dz = (pts[b + 2] - pts[z + 2]) * (1 - f) + (pts[c + 2] - pts[a + 2]) * f;
      iP.setXYZW(i, pts[a] + (pts[b] - pts[a]) * f, pts[a + 1] + (pts[b + 1] - pts[a + 1]) * f, pts[a + 2] + (pts[b + 2] - pts[a + 2]) * f, Math.atan2(dx * sg, dz * sg)); iQ.setXYZW(i, s * sg / (1.43 * tall * w.z) * 6.2832 + i, 1, tall * w.z * (.95 + rnd(i + 70) * .1), i * 1.37);
    });
    iP.needsUpdate = iQ.needsUpdate = true;
  }
  step(0); return { all, step, count: N, iP, iQ };
}
