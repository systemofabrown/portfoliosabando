// The whole journey as curves over one number, p: 0 is the opening view, every chapter adds a stretch.
import { Color } from '../vendor/three.js';
import { U } from './stage.js';
import { SYS } from './flow.js';
import { FX } from './effects.js';
import { P } from './people.js';

export const CHAPTERS = [['open', 0], ['lift', 1], ['air', 2.6], ['water', 5], ['fire', 7.4], ['power', 9.4], ['all', 11.8], ['end', 13.6]];

// a smooth curve through points that never overshoots
export function curve(k) {
  const n = k.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((k[i + 1][1] - k[i][1]) / (k[i + 1][0] - k[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 || i === n - 1 ? 0 : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return (x) => {
    if (x <= k[0][0]) return k[0][1]; if (x >= k[n - 1][0]) return k[n - 1][1];
    let i = 0; while (x > k[i + 1][0]) i++;
    const h = k[i + 1][0] - k[i][0], t = (x - k[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return k[i][1] * (2 * t3 - 3 * t2 + 1) + m[i] * h * (t3 - 2 * t2 + t) + k[i + 1][1] * (3 * t2 - 2 * t3) + m[i + 1] * h * (t3 - t2);
  };
}

// camera: p, bearing, height angle, point looked at (x, y, z), feet of picture height, feet that must fit across, lens angle, shift right, shift up
const CAM = [
  [0.0, 246, 17, 0, 28, 0, 350, 366, 17.4, 0, 0],
  [0.9, 243, 20, 8, 38, 0, 356, 370, 15, -.03, 0],
  [2.0, 231, 31, 46, 118, 0, 440, 330, 9, -.16, 0],
  [2.7, 224, 31, 60, 84, 40, 262, 210, 7.5, -.20, -.02],
  [3.5, 231, 32, 62, 112, -14, 236, 190, 7, -.20, 0],
  [4.5, 239, 35, 62, 140, -14, 196, 180, 7, -.20, 0],
  [5.3, 233, 31, 66, 112, -14, 214, 185, 7, -.20, 0],
  [6.2, 246, 30, 74, 132, -14, 236, 185, 7, -.20, 0],
  [7.0, 236, 33, 64, 138, -14, 250, 190, 7, -.20, 0],
  [7.9, 222, 34, 62, 118, -14, 222, 185, 7, -.20, 0],
  [9.0, 226, 38, 62, 130, -14, 224, 185, 7, -.20, 0],
  [9.7, 214, 31, 56, 92, 24, 250, 210, 7.5, -.18, 0],
  [10.6, 228, 33, 62, 124, -14, 238, 190, 7, -.20, 0],
  [11.6, 241, 30, 60, 122, -10, 262, 200, 8, -.18, 0],
  [12.5, 238, 31, 52, 112, -4, 370, 330, 9, -.12, 0],
  [13.6, 246, 22, 10, 40, 0, 372, 380, 15, 0, 0],
  [15.0, 251, 19, 4, 34, 0, 364, 380, 16, 0, 0],
];
const cam = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((c) => curve(CAM.map((r) => [r[0], c === 6 || c === 7 || c === 8 ? Math.log(r[c]) : r[c]])));
export function camera(p, v) { [v.az, v.el, v.x, v.y, v.z] = [0, 1, 2, 3, 4].map((i) => cam[i](p)); v.h = Math.exp(cam[5](p)); v.w = Math.exp(cam[6](p)); v.fov = Math.exp(cam[7](p)); v.sx = cam[8](p); v.sy = cam[9](p); }

const T = {
  lid: curve([[1.0, 0], [2.05, 150], [2.75, 420], [11.9, 420], [12.45, 150], [13.35, 0]]),
  stub: curve([[1.35, 0], [1.9, 1], [12.5, 1], [13.0, 0]]),
  g0: curve([[1.55, 0], [2.3, 36], [12.35, 36], [13.05, 0]]), g1: curve([[1.45, 0], [2.2, 24], [12.4, 24], [13.1, 0]]), g2: curve([[1.35, 0], [2.1, 24], [12.45, 24], [13.15, 0]]),
  open: curve([[1.1, 0], [2.2, 1], [12.3, 1], [13.35, 0]]), clouds: curve([[.9, 0], [2.1, 330], [2.6, 700], [12.2, 700], [13.6, 46]]),
  day: curve([[9.35, 1], [9.95, .15], [11.7, .15], [12.35, 1], [13.35, 1], [14.3, .16]]), lamp: curve([[9.9, 0], [10.1, 1]]),
  // fronts: feet from the source of each system
  ground: curve([[2.55, -8], [3.02, 300], [3.45, 620]]), heat: curve([[2.98, 130], [3.75, 530]]), air: curve([[3.05, -20], [3.3, 60], [4.1, 420]]),
  cold: curve([[5.05, -8], [5.75, 275]]), waste: curve([[5.5, 140], [6.25, 530]]), fall: curve([[5.95, -8], [6.45, 250]]), storm: curve([[6.5, -8], [7.1, 330]]),
  fire: curve([[7.75, -8], [8.75, 430]]), feed: curve([[9.5, -10], [10.25, 800]]), circuit: curve([[10.05, 430], [11.25, 1960]]),
  // how big each group stands there
  sAir: curve([[2.5, 0], [2.68, 1], [4.85, 1], [5.05, 0], [11.9, 0], [12.05, 1], [13.0, 1], [13.2, 0]]), sWater: curve([[4.95, 0], [5.15, 1], [7.25, 1], [7.45, 0], [11.98, 0], [12.13, 1], [13.0, 1], [13.2, 0]]), sFire: curve([[7.35, 0], [7.55, 1], [9.25, 1], [9.45, 0], [12.06, 0], [12.21, 1], [13.0, 1], [13.2, 0]]), sPower: curve([[9.35, 0], [9.55, 1], [13.0, 1], [13.2, 0]]), bulb: curve([[9.9, 0], [10, 1]]),
  water: curve([[5.95, 0], [6.35, 1], [7.3, 1], [7.6, 0], [11.9, 0], [12.1, 1], [12.9, 1], [13.4, 0]]), rainup: curve([[5.9, 260], [6.6, 0], [7.15, 0], [7.6, 260]]), rain: curve([[6.5, 0], [6.7, 1], [7.2, 1], [7.4, 0]]), air2: curve([[3.1, 0], [3.2, 1], [4.8, 1], [5.0, 0], [11.95, 0], [12.1, 1], [12.7, 1], [12.9, 0]]),
  spray: curve([[7.8, 0], [7.95, 1], [9.0, 1], [9.3, 0]]), flame: curve([[7.42, 0], [7.62, 1], [8.9, 1], [9.1, 0]]), umb: curve([[7.9, 0], [8.1, 1], [9.15, 1], [9.35, 0]]), cheer: curve([[12.3, 0], [12.5, 1], [13.1, 1], [13.4, 0]]),
  glow: curve([[0, .92], [9.4, .92], [10, .72], [11.8, .72], [12.4, .92], [13.5, .92], [14.3, .6]]), ghost: curve([[2.6, 1], [12.5, 1], [12.8, 0]]), soft: curve([[0, .55], [1.2, .35], [2.2, .55], [13.6, .55], [14.6, 1]]), floor: curve([[0, .50], [1.0, .46], [2.4, .27], [12.2, .27], [13.5, .40]]), fog: curve([[0, .15], [1.0, .13], [2.4, .040], [12.2, .040], [13.5, .10]]), scrim: curve([[.95, 0], [1.3, .62], [13.0, .62], [13.5, 0]]),
  exp: curve([[0, 1.45], [13.7, 1.45], [14.5, .62]]),
};
const AIR = [0, 1, 2, 3], HEAT = [4, 5], GROUND = [6, 7];

export const FOGGY = new Color();
export function tell(p, { clouds, fx, flow, post, lampS, stage }) {
  const f = (k) => T[k](p), S = SYS.uSys.value, late = p > 11.88;
  U.uLid.value = f('lid'); U.uStub.value = f('stub'); U.uOpen.value = f('open'); U.uGap.value.set(f('g0'), f('g1'), f('g2'), 0); U.uSway.value = .035 * Math.sin(U.uTime.value * .5) * Math.min(1, f('lid') / 60);
  const day = U.uDay.value = f('day'); clouds.items.forEach((c, i) => { c.uUp.value = i < 5 ? f('clouds') * (1 + i * .12) : f('rainup'); }); 
  const fat = window.stageFat || 1, set = (ks, front, size) => { for (const k of ks) S[k].set(front, 1, size, size * fat); }, full = 3000;
  set(GROUND, late ? full : f('ground'), f('sAir')); set(HEAT, late ? full : f('heat'), f('sAir')); set(AIR, late ? full : Math.max(f('air'), p > 3.1 ? f('air') : -1), f('sAir'));
  set([8, 9], late ? full : f('cold'), f('sWater')); set([10, 11], late ? full : f('waste'), f('sWater')); set([13], late ? full : f('fall'), f('sWater')); set([12], late ? full : f('storm'), f('sWater'));
  set([14, 15], late ? full : f('fire'), f('sFire')); set([16], late ? full : f('feed'), f('sPower')); set([17], late ? full : f('circuit'), f('sPower'));
  SYS.uGhost.value = f('ghost'); U.uFloor.value = f('floor'); U.uFog.value.setScalar(f('fog')); FOGGY.setScalar(f('fog') * (day * .45 + .55)); stage.lines.forEach((l) => { l.visible = U.uLid.value > 1; });
  flow.groups[0].visible = f('sAir') > .01; flow.groups[1].visible = f('sWater') > .01; flow.groups[2].visible = f('sFire') > .01; flow.groups[3].visible = flow.groups[4].visible = f('sPower') > .01;
  FX.uAir.value = f('air2'); fx.puffs.visible = FX.uAir.value > .01; FX.uWater.value = f('water'); FX.uRain.value = f('rain'); fx.rain.visible = FX.uRain.value > .01; FX.uSpray.value = f('spray'); fx.spray.visible = FX.uSpray.value > .01; FX.uFlame.value = f('flame'); fx.flames.visible = FX.uFlame.value > .01; FX.uLamp.value = f('lamp'); FX.uBulb.value = f('bulb'); fx.lamps.visible = FX.uBulb.value > .01; fx.heads.visible = f('sFire') > .01;
  P.uUmb.value = f('umb'); P.uGlow.value = f('glow'); P.uCheer.value = f('cheer');
  // lamps that already burn, floor by floor
  const front = S[17].x; lampS.forEach((a, g) => { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] < front) lo = m + 1; else hi = m; } U.uNight.value.setComponent(g, a.length ? lo / a.length * FX.uLamp.value : 0); });
  post.u.uSoft.value = f('soft'); post.u.uExp.value = f('exp') * (1 + (1 - day) * .25); post.u.uHaze.value = Math.min(1, Math.max(0, (p - 14) / .8));
}
