// The picture after the 3D: bloom from a chain of ever smaller copies, soft edges above and below, tone, vignette, grain.
import { WebGLRenderTarget, HalfFloatType, LinearFilter, NoColorSpace, Scene, OrthographicCamera, Mesh, BufferGeometry, BufferAttribute, RawShaderMaterial, GLSL3, Vector2, Vector3, AdditiveBlending, NormalBlending } from '../ai-collaboration/vendor/three.js';

const VERT = `in vec3 position; out vec2 vUv; void main(){ vUv = position.xy*.5+.5; gl_Position = vec4(position.xy,0.,1.); }`;
const HEAD = `precision highp float; in vec2 vUv; out vec4 o; `;

export class Post {
  constructor(gl) {
    this.gl = gl; this.scene = new Scene(); this.cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.quad = new Mesh(g); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const mat = (frag, uniforms, blending = NormalBlending) => new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: VERT, fragmentShader: HEAD + frag, uniforms, blending, depthTest: false, depthWrite: false, transparent: blending !== NormalBlending });
    this.down = mat(`uniform sampler2D t; uniform vec2 px; uniform float first;
      vec3 s(float x,float y){ return min(texture(t,vUv+vec2(x,y)*px).rgb, vec3(24.)); }
      float w(vec3 c){ return first>.5 ? 1./(1.+max(c.r,max(c.g,c.b))) : 1.; }
      void main(){ vec3 a=s(-2.,2.),b=s(0.,2.),c=s(2.,2.),d=s(-2.,0.),e=s(0.,0.),f=s(2.,0.),g=s(-2.,-2.),h=s(0.,-2.),i=s(2.,-2.),j=s(-1.,1.),k=s(1.,1.),l=s(-1.,-1.),m=s(1.,-1.);
        vec3 q0=(j+k+l+m)*.25,q1=(a+b+d+e)*.25,q2=(b+c+e+f)*.25,q3=(d+e+g+h)*.25,q4=(e+f+h+i)*.25; float w0=.5*w(q0),w1=.125*w(q1),w2=.125*w(q2),w3=.125*w(q3),w4=.125*w(q4);
        o=vec4((q0*w0+q1*w1+q2*w2+q3*w3+q4*w4)/(w0+w1+w2+w3+w4),1.); }`, { t: { value: null }, px: { value: new Vector2() }, first: { value: 0 } });
    this.bright = mat(`uniform sampler2D t; void main(){ vec3 c=texture(t,vUv).rgb; float l=max(c.r,max(c.g,c.b)); o=vec4(c*smoothstep(.85,2.2,l),1.); }`, { t: { value: null } });
    this.up = mat(`uniform sampler2D t; uniform vec2 px; uniform float k; void main(){ vec3 c=texture(t,vUv).rgb*4.; vec2 a=vec2(px.x,0.),b=vec2(0.,px.y); c+=(texture(t,vUv+a).rgb+texture(t,vUv-a).rgb+texture(t,vUv+b).rgb+texture(t,vUv-b).rgb)*2.; c+=texture(t,vUv+a+b).rgb+texture(t,vUv+a-b).rgb+texture(t,vUv-a+b).rgb+texture(t,vUv-a-b).rgb; o=vec4(c/16.*k,1.); }`, { t: { value: null }, px: { value: new Vector2() }, k: { value: 1 } }, AdditiveBlending);
    this.end = mat(`uniform sampler2D t,tb,t1,t2; uniform vec2 res; uniform float time,uBloom,uSoft,uFocus,uFade,uVig,uExp; uniform vec3 uScrim; uniform float uHaze; 
      float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      vec3 tone(vec3 x){ vec3 a=max(x,0.); return mix(a, .72+(1.-exp(-(a-.72)*2.6))*.28, step(.72,a)); }
      void main(){ vec3 c=texture(t,vUv).rgb; float d=abs(vUv.y-uFocus); float k=max(smoothstep(.22,.62,d)*uSoft,uHaze*.85); vec3 b1=texture(t1,vUv).rgb,b2=texture(t2,vUv).rgb; c=mix(c,b1,clamp(k*2.,0.,1.)); c=mix(c,b2,clamp(k*2.-1.,0.,1.));
        c=c*uExp+texture(tb,vUv).rgb*uBloom; vec2 q=(vUv-.5)*vec2(1.,.92); c*=1.-uVig*smoothstep(.25,.86,length(q)*1.18); float sl=1.-smoothstep(.02,.56,vUv.x), sb=1.-smoothstep(.16,.62,vUv.y); c*=1.-uScrim.x*sl*sl*(3.-2.*sl)*(.45+.55*smoothstep(1.,.35,vUv.y))-uScrim.y*sb; c*=1.-uScrim.z*(1.-smoothstep(.02,.24,vUv.y))*(1.-smoothstep(.40,.90,vUv.x))*.8;
        c=tone(c); c=mix(c,c*c*(3.-2.*c),.22); c=mix(12.92*c,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
        c+=(hash(gl_FragCoord.xy+fract(time)*61.)-.5)*.022; o=vec4(c*uFade,1.); }`, { t: { value: null }, tb: { value: null }, t1: { value: null }, t2: { value: null }, res: { value: new Vector2() }, time: { value: 0 }, uBloom: { value: .9 }, uSoft: { value: .6 }, uFocus: { value: .5 }, uFade: { value: 1 }, uVig: { value: .34 }, uExp: { value: 1.45 }, uScrim: { value: new Vector3() }, uHaze: { value: 0 } });
    this.u = this.end.uniforms;
  }
  size(w, h, samples) {
    if (this.w === w && this.h === h && this.samples === samples) return;
    this.free(); this.w = w; this.h = h; this.samples = samples;
    const rt = (w, h, o = {}) => new WebGLRenderTarget(Math.max(1, w), Math.max(1, h), { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, colorSpace: NoColorSpace, depthBuffer: false, ...o });
    this.main = rt(w, h, { depthBuffer: true, samples });
    this.soft = [rt(w >> 1, h >> 1), rt(w >> 2, h >> 2)];
    this.chain = []; for (let i = 0, a = w >> 1, b = h >> 1; i < 6 && b > 6; i++, a >>= 1, b >>= 1) this.chain.push(rt(a, b));
  }
  free() { for (const r of [this.main, ...(this.soft || []), ...(this.chain || [])]) r && r.dispose(); }
  pass(mat, target, clear = false) { this.quad.material = mat; this.gl.setRenderTarget(target); if (clear) this.gl.clear(); this.gl.render(this.scene, this.cam); }
  draw(time) {
    const { down, bright, up, end, chain, soft } = this, gl = this.gl;
    down.uniforms.first.value = 1; down.uniforms.t.value = this.main.texture; down.uniforms.px.value.set(1 / this.w, 1 / this.h); this.pass(down, soft[0]);
    down.uniforms.first.value = 0; down.uniforms.t.value = soft[0].texture; down.uniforms.px.value.set(1 / soft[0].width, 1 / soft[0].height); this.pass(down, soft[1]);
    bright.uniforms.t.value = soft[0].texture; this.pass(bright, chain[0]);
    for (let i = 1; i < chain.length; i++) { down.uniforms.t.value = chain[i - 1].texture; down.uniforms.px.value.set(1 / chain[i - 1].width, 1 / chain[i - 1].height); this.pass(down, chain[i]); }
    for (let i = chain.length - 1; i > 0; i--) { up.uniforms.t.value = chain[i].texture; up.uniforms.px.value.set(1 / chain[i].width, 1 / chain[i].height); up.uniforms.k.value = .92; this.pass(up, chain[i - 1]); }
    const u = end.uniforms; u.t.value = this.main.texture; u.tb.value = chain[0].texture; u.t1.value = soft[0].texture; u.t2.value = soft[1].texture; u.res.value.set(this.w, this.h); u.time.value = time; this.pass(end, null);
  }
}
