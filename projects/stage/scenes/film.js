import { BufferGeometry, BufferAttribute, Mesh, AdditiveBlending, Texture } from '../../ai-collaboration/vendor/three.js';

export default {
  short: [1.34, .1], // how much smaller and higher the model stands on a phone with little height
  cam: [[0, 183, 6, 0, 8.7, 0, 26.4, 45, 19, 0, .01], [1.08, 172, 4.5, 0, 8.6, -2, 16, 28.4, 19, -.31, -.02], [1.9, 178, 3.5, 0, 8.9, -2, 13, 23.4, 19, -.31, -.02], [3.4, 188, 12, 0, 7.6, 0, 24, 42, 19, 0, 0]],
  camTall: [[0, 182, 6.5, 0, 8.2, 0, 36, 25.5, 17, .02, -.03], [1.08, 176, 5, 0, 8.6, -2, 22, 18.5, 17, 0, -.24], [1.9, 180, 4, 0, 8.8, -2, 20, 17, 17, 0, -.24], [3.4, 188, 12, 0, 7.6, 0, 34, 26, 17, 0, 0]],
  clouds: [[-.88, .60, .14, .074, 1], [-.56, .70, .4, .048, 2], [.58, .70, .4, .048, 3], [.90, .58, .18, .07, 4]],
  day: () => .60, exp: 1.45,
  async setup(api) {
    const { meta, scene, panel, picture, material, U } = api, root = document.documentElement, still = root.classList.contains('still') || new URLSearchParams(location.search).has('still');
    const film = panel(await picture('architectural-film/loop.webp'), meta.screen, { k: 0, e: 1.02, mips: false });
    // the light on its way from the projector to the screen
    const L = meta.lens, C = meta.screen, P = [], A = []; for (let i = 0; i < 4; i++) { const a = C[i], b = C[(i + 1) % 4]; P.push(...L, ...a, ...b); A.push(0, 1, 1); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('far', new BufferAttribute(new Float32Array(A), 1));
    const beam = new Mesh(g, material('in vec3 position; in float far; out float vF; out vec3 vP; void main(){ vF=far; vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', 'in float vF; in vec3 vP; uniform float uOn; float h(vec3 p){ return .5+.5*sin(p.x*1.3+uTime*.5+2.*sin(p.y*.9+uTime*.21))*sin(p.y*1.7-uTime*.33+p.z); } void main(){ float a=pow(max(0.,1.-vF),1.6)*.30+.018; o=vec4(vec3(1.,.97,.9)*a*(.7+.5*h(vP))*uOn,1.); }', { uOn: { value: 1 } }, { transparent: true, depthWrite: false, blending: AdditiveBlending, side: 2 })); beam.frustumCulled = false; beam.renderOrder = 4; scene.add(beam);
    const v = document.createElement('video'); Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'auto' }); v.setAttribute('playsinline', ''); let tex = null, seen = -1; if (!still) v.src = 'architectural-film/loop.mp4';
    return (t, p) => {
      beam.material.uniforms.uOn.value = Math.max(0, 1 - Math.max(0, p - .55) * 2.2); if (still) return;
      const go = !root.classList.contains('paused') && p < api.END + .8; if (go && v.paused) v.play().catch(() => {}); else if (!go && !v.paused) v.pause();
      if (v.readyState > 1 && v.currentTime !== seen) { seen = v.currentTime; if (!tex) { v.width = v.videoWidth; v.height = v.videoHeight; film.set(v); tex = film.u.tP.value; } tex.needsUpdate = true; }
    };
  },
};
