/**
 * A tree the storm threw down: its root plate torn up and leaning back, a clod beside it and roots fanning and forking from its
 * rim, the trunk lying from it to where its crown rests on the ground, the leader beyond, and the crown's limbs, those on the
 * ground side broken short and the rest sprawled out and up, a tangle of weed caught in two. Built into a town pass (`rock`,
 * `wood`, its ground `Y(u, v)` and `solid`) in its frame (`u` across, `v` along, placed at (u, y, -v)). Worker-safe.
 * @module
 */

import { C, TRS, stick } from './primitives.js';

/** Bark, dead wood, the torn earth of the root plate and caught weed (sRGB hex). */
export const TOPPLED_TREE = Object.freeze({ bark: 0x5e5345, dead: 0x75695a, earth: 0x6a5b45, weed: 0x4b5536 });

/**
 * A tree fallen from (u, v) toward `fall` (radians from +u toward +v).
 * @param {{ rock: object, wood: object, Y: Function, solid: Function }} K The town pass.
 * @param {() => number} R The stream it is drawn from.
 * @param {object} U The unit shapes: `rock`, `taper`, `taper16` and `sph`.
 * @param {number} u Where it stood.
 * @param {number} v
 * @param {number} fall The way it fell.
 * @param {Partial<typeof TOPPLED_TREE>} [palette]
 */
export function toppledTree(K, R, U, u, v, fall, palette = {}) {
  const tones = { ...TOPPLED_TREE, ...palette };
  const du = Math.cos(fall),
    dv = Math.sin(fall),
    at = (t, lift, side = 0, uOff = u, vOff = v) => [uOff + du * t - dv * side, lift, -(vOff + dv * t + du * side)],
    bark = C(tones.bark, 0.08, R),
    dead = C(tones.dead, 0.08, R),
    earth = C(tones.earth, 0.1, R),
    weed = C(tones.weed, 0.1, R),
    y = K.Y(u, v);
  // the root plate, upright and leaning back, a clod torn ragged, with thin roots fanning out from its rim and forking
  const plate = at(0.7, y + 1.05),
    face = Math.atan2(du, -dv);
  K.rock.add(U.rock, earth, TRS(plate[0], plate[1], plate[2], 3, 2.6, 1.0, face, -0.22));
  const clod = at(0.45, y + 0.75, (R() - 0.5) * 0.8);
  K.rock.add(U.rock, earth, TRS(clod[0], clod[1], clod[2], 2.1, 1.7, 0.9, face + 0.5, 0.15));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + (R() - 0.5) * 0.4,
      side = Math.cos(a),
      lift = Math.sin(a);
    if (lift < -0.55) continue;
    const rim = 1.05 + R() * 0.15,
      r = 1.7 + R() * 0.8,
      back = 0.35 + R() * 0.35,
      from = at(0.6, y + 1.05 + lift * rim * 0.85, side * rim),
      to = at(0.6 - back, y + 1.05 + lift * r * 0.85, side * r);
    stick(K.wood, from, to, 0.09 + R() * 0.05, earth, U.taper);
    // a fork from the root's middle, bent further round the rim
    const b = a + (R() < 0.5 ? -1 : 1) * (0.35 + R() * 0.3),
      mid = (rim + r) / 2,
      fr = mid + 0.4 + R() * 0.4;
    stick(
      K.wood,
      at(0.6 - back / 2, y + 1.05 + lift * mid * 0.85, side * mid),
      at(0.6 - back - 0.1, y + 1.05 + Math.sin(b) * fr * 0.85, Math.cos(b) * fr),
      0.06,
      earth,
      U.taper,
    );
  }
  K.solid(u + du * 0.7, v + dv * 0.7, 0.4 + 1.3 * Math.abs(dv), 0.4 + 1.3 * Math.abs(du));
  // the trunk, resting at its crown end on the ground, and the leader beyond it
  const len = 5.6 + R() * 1.4,
    rest = K.Y(u + du * (len + 0.9), v + dv * (len + 0.9)) + 0.45,
    trunk0 = at(0.9, y + 1),
    trunk1 = at(len + 0.9, rest),
    lerp = t => trunk0.map((a, i) => a + (trunk1[i] - a) * t);
  stick(K.wood, trunk0, trunk1, 0.62, bark, U.taper16);
  stick(K.wood, trunk1, at(len + 3.2, rest + 0.5, (R() - 0.5) * 0.8), 0.28, bark, U.taper);
  // the crown's limbs, each with a twig: those on the ground side broken off short, the rest sprawled out and up
  for (let i = 0; i < 5; i++) {
    const t = 0.55 + i * 0.1,
      o = lerp(t),
      side = (i % 2 ? 1 : -1) * (0.8 + R() * 0.8),
      up = i === 2 ? 2.4 : 0.3 + R() * 0.9,
      reach = 1.2 + R() * 1.2,
      tip = [o[0] + du * reach - dv * side, o[1] + up, o[2] - (dv * reach + du * side)];
    stick(K.wood, o, tip, 0.24, i % 2 ? bark : dead, U.taper);
    const mid = o.map((a, j) => a + (tip[j] - a) * 0.6);
    stick(K.wood, mid, [mid[0] + du * 1.1 + (R() - 0.5), mid[1] + 0.5 + R() * 0.6, mid[2] - dv * 1.1 + (R() - 0.5)], 0.1, dead, U.taper);
    if (i === 1 || i === 3) K.wood.add(U.sph, weed, TRS(mid[0], mid[1] - 0.05, mid[2], 1, 0.38, 0.75, R() * Math.PI));
  }
}
