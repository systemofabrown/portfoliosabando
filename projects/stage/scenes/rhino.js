import { BufferGeometry, BufferAttribute, Mesh } from '../../ai-collaboration/vendor/three.js';

const S = [[-12.612, 10.365, -1.5, 6.56, 1.678], [-5.649, 10.187, -1.5, 6.762, 1.254], [-0.015, 13.265, -1.5, 6.309, 2.037], [5.613, 10.16, -1.5, 6.492, 1.189], [12.591, 10.356, -1.5, 6.029, 1.658], [-17.2, 1.649, 6.0, 8.525, 1.188], [17.2, 2.129, 6.0, 7.722, 2.331]];
// one stop per model: bearing on arrival and on leaving, height angle, how much room round the model
const L = [[196, 162, 17, 1.0], [168, 194, 15, .98], [200, 160, 13, 1.0], [160, 196, 18, .98], [198, 166, 23, 1.0], [158, 192, 25, .92], [204, 170, 20, .98]];
const tour = (k, sx, sy, fov) => L.flatMap(([a, b, e, r], i) => { const [x, y, z, w] = S[i], h = w * r * k; return [[i + 1.16, a, e, x, y, z, h * .56, h, fov, sx, sy], [i + 1.86, b, e + 2, x, y, z, h * .56, h, fov, sx, sy]]; });
export default {
  cam: [[0, 187, 9, 0, 6.4, 0, 24, 49, 19, 0, .02], ...tour(1.72, -.27, -.03, 17), [8.4, 196, 18, 0, 8, 0, 24, 46, 19, 0, 0]],
  camTall: [[0, 185, 8, 0, 7.6, 0, 38, 35.5, 17, .02, -.05], ...tour(1.16, 0, -.2, 15), [8.4, 192, 18, 0, 8, 0, 36, 34, 17, 0, 0]],
  clouds: [[-.86, .52, .12, .074, 1], [-.40, .66, .3, .05, 2], [.40, .64, .32, .05, 3], [.86, .50, .16, .07, 4]],
  turn: true,
  // the lake round Moonlight Library: dark water over the baked light, with slow ripples
  setup({ scene, material }) {
    const [x, , z] = S[6], r = 3.858, y = 1.4138, g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([x - r, y, z - r, x - r, y, z + r, x + r, y, z + r, x - r, y, z - r, x + r, y, z + r, x + r, y, z - r]), 3));
    const lake = new Mesh(g, material('in vec3 position; out vec3 vP; out vec3 vE; void main(){ vP=position; vE=-transpose(mat3(viewMatrix))*viewMatrix[3].xyz-position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      `in vec3 vP; in vec3 vE; void main(){ vec2 s=vec2(0.), w=vP.xz+.09*vec2(sin(vP.z*3.1+uTime*.21),cos(vP.x*2.7-uTime*.17)); float far=length(fwidth(vP.xz)); for(int i=0;i<9;i++){ float f=float(i), a=.55+f*2.399, k=9.*pow(1.38,f); vec2 d=vec2(cos(a),sin(a)); s+=d*cos(dot(d,w)*k+uTime*(.4+.16*f)+f*1.7)*.021*smoothstep(1.8,.4,far*k); }
        vec3 n=normalize(vec3(-s.x,1.,-s.y)), v=normalize(vE), q=reflect(-v,n); float F=.06+.94*pow(1.-max(dot(n,v),0.),4.), lift=q.y-v.y;
        o=vec4(vec3(.012+mix(.10,.55,smoothstep(.1,.8,q.y))*F+.085*smoothstep(.07,.13,lift)*(1.-smoothstep(.13,.24,lift)))*uDay,.88); }`, {}, { transparent: true, depthWrite: false, side: 2 })); lake.frustumCulled = false; lake.renderOrder = 1; scene.add(lake);
  },
};
