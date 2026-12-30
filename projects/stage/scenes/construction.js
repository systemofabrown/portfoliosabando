import { Matrix4 } from '../../ai-collaboration/vendor/three.js';

const A = new Matrix4(), B = new Matrix4();
export default {
  cam: [[0, 186, 7, .6, 8.0, 0, 25, 48, 19, 0, .02],
    [1.12, 172, 22, -23, 9.6, -37, 50, 100, 17, -.29, 0], [1.86, 196, 17, -23, 9.8, -37, 46, 93, 17, -.29, 0],
    [2.14, 193, 15, 57.9, 5.0, -2, 23, 45, 18, -.29, .02], [2.86, 168, 13, 57.9, 5.0, -2, 22, 42.5, 18, -.29, .02], [4.4, 182, 14, 40, 6, -6, 40, 70, 18, 0, 0]],
  camTall: [[0, 184, 7.5, .6, 8.6, 0, 40, 34.5, 17, .02, -.03],
    [1.12, 172, 24, -23, 9.4, -37, 62, 66, 16, 0, -.2], [1.86, 194, 20, -23, 9.6, -37, 60, 64, 16, 0, -.2],
    [2.14, 192, 16, 57.9, 5.0, -2, 35, 30.5, 16, 0, -.22], [2.86, 170, 14, 57.9, 5.0, -2, 34, 29.5, 16, 0, -.22], [4.4, 182, 14, 40, 6, -6, 60, 50, 16, 0, 0]],
  clouds: [[-.90, .56, .16, .07, 1], [-.50, .70, .4, .05, 2], [-.02, .72, .5, .046, 3], [.93, .40, .34, .06, 4]],
  far: [110, 420, 20, -10],
  setup({ meta, MOVE, spin }) {
    const [x, y, z] = meta.top;
    return (t, p) => { // the last letter comes down on the hook as the story begins
      const k = Math.min(1, Math.max(0, (p - .04) / .62)), s = k * k * (3 - 2 * k), a = (1 - s) * .017 * Math.sin(t * .9), dy = -meta.up * s + (1 - s) * .22 * Math.sin(t * .55);
      spin(1, meta.top, 2, a, 0, dy, 0); MOVE[2].makeTranslation(x, y, z).multiply(A.makeRotationZ(a)).multiply(B.makeScale(1, (y - meta.hook - dy) / (y - meta.hook), 1)).multiply(A.makeTranslation(-x, -y, -z));
    };
  },
};
