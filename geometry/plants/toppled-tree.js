/**
 * A tree the storm threw down: its root plate torn up and leaning back, a clod beside it and roots fanning and forking from its
 * rim, the trunk lying from it to where its crown rests on the ground, the leader beyond, and the crown's limbs, those on the
 * ground side broken short and the rest sprawled out and up, a tangle of weed caught in two. Built into a town pass (`rock`,
 * `wood`, its ground `Y(u, v)` and `solid`) in its frame (`u` across, `v` along, placed at (u, y, -v)). Worker-safe.
 *
 * ```js
 * const kit = { rock: into, wood: into, Y: groundAt, solid() {} };
 * toppledTree(kit, mulberry32(4), createUnitShapes(), { u: 4, v: 9, fall: 0.8 });
 * ```
 *
 * @level whole
 * @need a tree the storm threw down, with its root plate torn up
 * @module
 */

import { C, TRS, stick } from '../builder/primitives.js';

/** Bark, dead wood, the torn earth of the root plate and caught weed (sRGB hex). */
export const TOPPLED_TREE = Object.freeze({ bark: 0x5e5345, dead: 0x75695a, earth: 0x6a5b45, weed: 0x4b5536 });

/**
 * A tree fallen from (u, v) toward `fall` (radians from +u toward +v).
 * @param {{ rock: object, wood: object, Y: Function, solid: Function }} kit The town pass.
 * @param {() => number} random The stream it is drawn from.
 * @param {object} unitShapes The unit shapes: `rock`, `taper`, `taper16` and `sph`.
 * @param {object} options
 * @param {number} options.u Where it stood.
 * @param {number} options.v
 * @param {number} options.fall The way it fell.
 * @param {Partial<typeof TOPPLED_TREE>} [options.palette]
 */
export function toppledTree(kit, random, unitShapes, { u, v, fall, palette = {} }) {
  const tones = { ...TOPPLED_TREE, ...palette };
  const du = Math.cos(fall),
    dv = Math.sin(fall),
    at = (t, lift, side = 0, uOff = u, vOff = v) => [uOff + du * t - dv * side, lift, -(vOff + dv * t + du * side)],
    bark = C(tones.bark, 0.08, random),
    dead = C(tones.dead, 0.08, random),
    earth = C(tones.earth, 0.1, random),
    weed = C(tones.weed, 0.1, random),
    y = kit.Y(u, v);
  // the root plate, upright and leaning back, a clod torn ragged, with thin roots fanning out from its rim and forking
  const plate = at(0.7, y + 1.05),
    face = Math.atan2(du, -dv);
  kit.rock.add(unitShapes.rock, earth, TRS(plate[0], plate[1], plate[2], 3, 2.6, 1.0, face, -0.22));
  const clod = at(0.45, y + 0.75, (random() - 0.5) * 0.8);
  kit.rock.add(unitShapes.rock, earth, TRS(clod[0], clod[1], clod[2], 2.1, 1.7, 0.9, face + 0.5, 0.15));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + (random() - 0.5) * 0.4,
      side = Math.cos(a),
      lift = Math.sin(a);
    if (lift < -0.55) continue;
    const rim = 1.05 + random() * 0.15,
      r = 1.7 + random() * 0.8,
      back = 0.35 + random() * 0.35,
      from = at(0.6, y + 1.05 + lift * rim * 0.85, side * rim),
      to = at(0.6 - back, y + 1.05 + lift * r * 0.85, side * r);
    stick(kit.wood, from, to, 0.09 + random() * 0.05, earth, unitShapes.taper);
    // a fork from the root's middle, bent further round the rim
    const b = a + (random() < 0.5 ? -1 : 1) * (0.35 + random() * 0.3),
      mid = (rim + r) / 2,
      fr = mid + 0.4 + random() * 0.4;
    stick(
      kit.wood,
      at(0.6 - back / 2, y + 1.05 + lift * mid * 0.85, side * mid),
      at(0.6 - back - 0.1, y + 1.05 + Math.sin(b) * fr * 0.85, Math.cos(b) * fr),
      0.06,
      earth,
      unitShapes.taper,
    );
  }
  kit.solid(u + du * 0.7, v + dv * 0.7, 0.4 + 1.3 * Math.abs(dv), 0.4 + 1.3 * Math.abs(du));
  // the trunk, resting at its crown end on the ground, and the leader beyond it
  const len = 5.6 + random() * 1.4,
    rest = kit.Y(u + du * (len + 0.9), v + dv * (len + 0.9)) + 0.45,
    trunk0 = at(0.9, y + 1),
    trunk1 = at(len + 0.9, rest),
    lerp = t => trunk0.map((a, i) => a + (trunk1[i] - a) * t);
  stick(kit.wood, trunk0, trunk1, 0.62, bark, unitShapes.taper16);
  stick(kit.wood, trunk1, at(len + 3.2, rest + 0.5, (random() - 0.5) * 0.8), 0.28, bark, unitShapes.taper);
  // the crown's limbs, each with a twig: those on the ground side broken off short, the rest sprawled out and up
  for (let i = 0; i < 5; i++) {
    const t = 0.55 + i * 0.1,
      o = lerp(t),
      side = (i % 2 ? 1 : -1) * (0.8 + random() * 0.8),
      up = i === 2 ? 2.4 : 0.3 + random() * 0.9,
      reach = 1.2 + random() * 1.2,
      tip = [o[0] + du * reach - dv * side, o[1] + up, o[2] - (dv * reach + du * side)];
    stick(kit.wood, o, tip, 0.24, i % 2 ? bark : dead, unitShapes.taper);
    const mid = o.map((a, j) => a + (tip[j] - a) * 0.6);
    stick(
      kit.wood,
      mid,
      [mid[0] + du * 1.1 + (random() - 0.5), mid[1] + 0.5 + random() * 0.6, mid[2] - dv * 1.1 + (random() - 0.5)],
      0.1,
      dead,
      unitShapes.taper,
    );
    if (i === 1 || i === 3) kit.wood.add(unitShapes.sph, weed, TRS(mid[0], mid[1] - 0.05, mid[2], 1, 0.38, 0.75, random() * Math.PI));
  }
}
