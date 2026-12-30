import { BufferGeometry, BufferAttribute, Mesh, CylinderGeometry, Vector3, Quaternion } from '../../ai-collaboration/vendor/three.js';

// the four sheets: middle, height, width, which way they face
const S = [[-16.9, 4.27, -.4, 8.9, 20], [-5.0, 12.5, -8.4, 7.7, 5], [5.2, 12.1, -8.0, 7.7, -6], [16.9, 4.4, -.2, 8.6, -20]];
const visit = (k, sx, sy, fov) => S.flatMap(([x, y, z, w, r], i) => { const a = 180 - r; return [[i + 1.14, a + 13, 5, x, y, z, w * k * .56, w * k, fov, sx, sy], [i + 1.86, a - 13, 7, x, y, z, w * k * .52, w * k * .94, fov, sx, sy]]; });
const N = 700, lap = 15, LINE = Array.from({ length: N }, (_, i) => { const t = i / (N - 1), a = t * 2 * Math.PI * 6 - 1.2, k = Math.min(1, Math.min(t, 1 - t) * 9); return [-13.4 + 26.4 * t + 1.5 * k * Math.sin(a), 9.1 + 1.55 * k * Math.cos(a) + .5 * Math.sin(t * 5)]; });

export default {
  cam: [[0, 184, 8.5, 0, 7.2, 0, 24, 47, 19, 0, .01], ...visit(1.82, -.31, 0, 17), [5.4, 192, 14, 0, 7.4, 0, 24, 46, 19, 0, 0]],
  camTall: [[0, 183, 9, 0, 7.8, 0, 38, 30.5, 17, .02, -.03], ...visit(1.1, 0, -.22, 15), [5.4, 190, 14, 0, 7.4, 0, 36, 30, 17, 0, 0]],
  clouds: [[-.90, .60, .16, .07, 1], [-.02, .70, .5, .045, 2], [.92, .58, .2, .066, 4]],
  async setup(api) {
    const { meta, material, scene, panel, picture, phone, U } = api, files = ['concept', 'elevation', 'plan', 'parti'], v = phone ? '-m.webp' : '.webp';
    const small = await Promise.all(files.map((f) => picture(`drawings-and-sketches/${f}-s.webp`))); const P = small.map((im, i) => panel(im, meta.sheets[i].at, { bend: meta.sheets[i].bend, k: .74 }));
    let sharp = 0; const sharpen = async () => { while (sharp < files.length) { const i = sharp++; const im = await picture(`drawings-and-sketches/${files[i]}${v}`).catch(() => null); if (im) P[i].set(im); } }; if (document.documentElement.classList.contains('still')) await sharpen(); else setTimeout(sharpen, 1200);
    // a pencil that keeps drawing the same line on the floor
    const pos = new Float32Array(N * 6), at = new Float32Array(N * 2), ix = []; for (let i = 0; i < N; i++) { const a = LINE[Math.max(0, i - 1)], b = LINE[Math.min(N - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, w = .085 + .03 * Math.sin(i * .21); pos.set([LINE[i][0] - dz / l * w, .02, LINE[i][1] + dx / l * w, LINE[i][0] + dz / l * w, .02, LINE[i][1] - dx / l * w], i * 6); at.set([i / (N - 1), i / (N - 1)], i * 2); if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); }
    const lg = new BufferGeometry(); lg.setAttribute('position', new BufferAttribute(pos, 3)); lg.setAttribute('at', new BufferAttribute(at, 1)); lg.setIndex(ix); const u = { uAt: { value: 0 }, uFade: { value: 1 } };
    const line = new Mesh(lg, material('in vec3 position; in float at; out float vA; void main(){ vA=at; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', 'in float vA; uniform float uAt,uFade; void main(){ if(vA>uAt) discard; o=vec4(vec3(.012)*uDay,.86*uFade); }', u, { transparent: true, depthWrite: false, side: 2, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })); line.frustumCulled = false; line.renderOrder = 1; scene.add(line);
    const tip = { value: new Vector3() }, turn = { value: new Vector3(.42, .84, -.34).normalize() }, parts = [[0, .5, .004, .16, .035], [.5, 1.9, .16, .46, .8], [1.9, 8.6, .46, .46, .52], [8.6, 8.95, .49, .49, .4], [8.95, 9.5, .43, .40, .8]];
    for (const [z0, z1, r0, r1, g] of parts) { const c = new CylinderGeometry(r1, r0, z1 - z0, z0 > 8.5 ? 20 : 6, 1, z0 < 8.9); c.translate(0, (z0 + z1) / 2, 0); const flat = c.toNonIndexed ? c.toNonIndexed() : c; if (z0 < 8.5) flat.computeVertexNormals(); const m = new Mesh(flat, material('in vec3 position, normal; out vec3 vN; uniform vec3 uTip,uDir; void main(){ vec3 y=uDir, x=normalize(cross(vec3(0.,1.,.01),y)), z=cross(x,y); mat3 M=mat3(x,y,z); vN=M*normal; gl_Position=projectionMatrix*viewMatrix*vec4(M*position+uTip,1.); }', 'in vec3 vN; uniform float uG; void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; o=vec4(vec3(uG*clay(n)*1.08)*uDay,1.); }', { uTip: tip, uDir: turn, uG: { value: g } }, { side: 2 })); m.frustumCulled = false; scene.add(m); }
    return (t, p) => {
      const c = (t / lap) % 1, s = Math.min(1, c / .78), i = Math.min(N - 1.001, s * (N - 1)), k = Math.floor(i), f = i - k, a = LINE[k], b = LINE[Math.min(N - 1, k + 1)], back = Math.max(0, (c - .82) / .18), e = back * back * (3 - 2 * back), x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f;
      u.uAt.value = s; u.uFade.value = 1 - Math.min(1, Math.max(0, (c - .84) / .1)); tip.value.set(x + (LINE[0][0] - x) * e, Math.sin(Math.PI * e) * 3.2 + (c > .78 ? Math.min(1, (c - .78) / .04) * .5 * (1 - e) : 0), z + (LINE[0][1] - z) * e);
      const q = Math.min(1, Math.max(0, (p - .3) / .55)), off = q * q * (3 - 2 * q); tip.value.y += off * 34; u.uFade.value *= 1 - off;   // it flies off before the tour begins
      const d = 2 * Math.PI * 6 * s; turn.value.set(.42 + .07 * Math.sin(d), .84, -.34 + .07 * Math.cos(d)).normalize();
    };
  },
};
