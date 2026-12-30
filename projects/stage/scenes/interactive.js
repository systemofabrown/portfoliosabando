import { BufferGeometry, BufferAttribute, Mesh, AdditiveBlending, Matrix4 } from '../../ai-collaboration/vendor/three.js';

const A = new Matrix4(), B = new Matrix4(), ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
export default {
  short: [1.3, .19], // how much smaller and higher the model stands on a phone with little height
  cam: [[0, 184, 14, 0, 4.6, 8, 30, 53, 19, 0, .01],
    [1.10, 197, 22, 0, 6.6, -3, 22, 48, 18, -.29, 0], [1.42, 171, 20, 0, 6.8, -3, 21, 46, 18, -.29, 0], [1.66, 188, 20, -7.5, 4.6, 4.5, 10, 20, 18, -.29, 0], [1.90, 205, 17, -9.88, 3.35, 6.7, 3.7, 7.4, 18, -.29, 0],
    [2.14, 196, 20, 48, 4.4, 7, 14.5, 29, 18, -.27, 0], [2.52, 176, 13, 48, 6.6, 7, 17, 33, 18, -.27, 0], [2.88, 163, 11, 48, 6.8, 7, 17, 33, 18, -.27, 0], [4.4, 180, 18, 24, 6, 4, 34, 66, 18, 0, 0]],
  camTall: [[0, 183, 17, 0, 6.2, 6, 44, 39.5, 17, .02, -.03],
    [1.10, 198, 28, 0, 5.2, 0, 38, 36, 16, 0, -.275], [1.42, 168, 25, 0, 5.4, 0, 37, 35, 16, 0, -.275], [1.66, 190, 22, -7.5, 4.4, 4.5, 20, 16, 16, 0, -.2], [1.90, 204, 19, -9.88, 3.3, 6.7, 6.4, 4.9, 16, 0, -.2],
    [2.14, 194, 22, 48, 4.0, 7, 24, 19, 16, 0, -.2], [2.52, 177, 15, 48, 6.2, 7, 28, 20, 16, 0, -.2], [2.88, 165, 13, 48, 6.4, 7, 28, 20, 16, 0, -.2], [4.4, 180, 18, 24, 6, 4, 50, 46, 16, 0, 0]],
  clouds: [[-.88, .60, .10, .070, 1], [-.44, .70, .30, .048, 2], [.44, .70, .30, .048, 3], [.90, .58, .14, .066, 4]],
  far: [120, 420, 20, 0],
  setup({ meta, MOVE, material, scene, U }) {
    // the light over the crater
    const [bx, by, bz] = meta.beam, quad = (w, h) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-w, 0, 0, w, 0, 0, w, h, 0, -w, h, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
    const beam = new Mesh(quad(1.5, 60), material(`in vec3 position; out vec2 vP; void main(){ vP=position.xy; vec4 c=viewMatrix*vec4(${bx.toFixed(3)},${by.toFixed(3)}+position.y,${bz.toFixed(3)},1.); c.x+=position.x; gl_Position=projectionMatrix*c; }`, 'in vec2 vP; void main(){ float x=abs(vP.x), k=exp(-x*x*900.)*3.2+exp(-x*9.)*.30+exp(-x*2.6)*.05; k*=smoothstep(60.,18.,vP.y)*smoothstep(0.,.25,vP.y)*(1.-smoothstep(1.1,1.5,x)); o=vec4(vec3(1.,.985,.95)*k*(.94+.06*sin(uTime*3.)),1.); }', {}, { transparent: true, depthWrite: false, blending: AdditiveBlending, side: 2 })); beam.frustumCulled = false; beam.renderOrder = 5; scene.add(beam);
    const R = [[14.2, 15.8, 8.4, .070, 2.6], [12.6, 14.2, 10.2, -.058, .3], [6.6, 7.4, 12.4, .085, 4.4]];
    return (t, p) => {
      R.forEach(([rx, rz, h, w, o], i) => { // three gondolas on their rounds
        const a = o + t * w, s = Math.sign(w), x = Math.sin(a) * rx, z = Math.cos(a) * rz - 1, y = h + Math.sin(a * 3 + i) * .7 + Math.sin(t * 1.3 + i * 2) * .06, dx = Math.cos(a) * rx * s, dz = -Math.sin(a) * rz * s, H = meta.home[i];
        MOVE[13 + i].makeTranslation(x, y, z).multiply(A.makeRotationY(Math.atan2(dx, dz) - Math.PI / 2)).multiply(B.makeRotationX(Math.sin(t * .8 + i) * .03)).multiply(A.makeTranslation(-H[0], -H[1], -H[2]));
      });
      const e = ease((p - 2.16) / .5) * (1 - ease((p - 3.05) / .8)); // the Cultural Center comes apart and goes together again
      meta.lifts.forEach(([x, y, z], i) => { const k = ease(e * 1.35 - .35 * (1 - z / 15)); MOVE[1 + i].makeTranslation(x * .42 * k, z * .42 * k, -y * .60 * k); }); U.uAlt.value = e;
    };
  },
};
