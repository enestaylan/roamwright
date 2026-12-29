/**
 * A petrified forest's trees: trees turned to stone where they grew, bone-pale and whole down to their twigs; trunks broken off
 * at a few metres with stubs of their limbs; and trunks fallen and cracked across into rounds, as stone logs break. Built like any
 * prop into a kit's builders (`stone`, `rubble`) about its own origin, from a stream (`R`) in a fixed order, and drawn as natural
 * rock is, not as a wall's cut blocks. Worker-safe.
 *
 * ```js
 * const trees = createStoneTreeProps({ shapes: createUnitShapes() }),
 *   parts = { stone: new GB(), rubble: new GB() };
 * trees.stoneTree(parts, mulberry32(4), 7); // seven metres tall
 * ```
 *
 * @level place
 * @need a petrified forest, its trees whole, broken off or lying
 * @module
 */

import { TAU } from '../../math/numbers/scalar.js';
import { dim } from '../../math/numbers/color.js';
import { C, TRS, stick } from '../builder/primitives.js';

/** The stone's tones, banded as the minerals that replaced the wood, and the paler stone of a fresh break (sRGB hex). */
export const STONE_TREE = Object.freeze({
  bands: Object.freeze([0xd6cdbb, 0xcbc1ac, 0xe0d8c8, 0xbfb39c, 0xd2c8b4]),
  broken: 0xece4d4,
});

/**
 * A petrified forest's props over a world's unit shapes.
 * @param {object} o
 * @param {object} o.shapes The unit shapes: `taper`, `taper16`, `cyl16` and `rock`.
 * @param {Partial<typeof STONE_TREE>} [o.palette]
 * @returns {{ stoneTree: Function, stoneStump: Function, stoneLog: Function }} `stoneTree(B, R, tall = 7, forks = 3)`, a whole
 *   tree about `tall` metres, its bare crown forking `forks` times (fewer for a wood seen whole, at a quarter of the faces at two); `stoneStump(B, R, tall = 4)`, a trunk broken off `tall` metres up;
 *   `stoneLog(B, R, length = 8)`, a trunk lying along z from the origin, cracked into rounds. Each stands at the origin.
 */
export function createStoneTreeProps({ shapes, palette = {} }) {
  const colours = { ...STONE_TREE, ...palette },
    band = R => C(colours.bands[Math.floor(R() * colours.bands.length)], 0.05, R);

  // A trunk in pieces from the ground to `tall`, each narrower than the last and of its own band, leaning as the tree did;
  // its root flare; the top of it, [x, y, z, radius].
  function trunk(builders, random, tall, girth) {
    const lean = [(random() - 0.5) * 0.5, (random() - 0.5) * 0.5],
      pieces = 3 + Math.floor(random() * 2);
    let x = 0,
      z = 0,
      y = -0.3,
      radius = girth;
    for (let k = 0; k < pieces; k++) {
      const h = (tall + 0.3) / pieces,
        nx = x + (lean[0] * h) / tall,
        nz = z + (lean[1] * h) / tall;
      stick(builders.stone, [x, y, z], [nx, y + h, nz], radius, band(random), shapes.taper16);
      [x, y, z] = [nx, y + h, nz];
      radius *= 0.88;
    }
    for (let k = 0; k < 4; k++) {
      const a = k * 1.6 + random() * 0.6;
      stick(
        builders.stone,
        [Math.cos(a) * girth * 0.8, -0.2, Math.sin(a) * girth * 0.8],
        [Math.cos(a) * girth * 1.9, -0.3, Math.sin(a) * girth * 1.9],
        girth * 0.32,
        band(random),
        shapes.taper,
      );
    }
    return [x, y, z, radius];
  }
  // A limb from `from` along the unit direction `dir`, forking `depth` more times, thinner and shorter at each fork.
  function limb(B, R, from, dir, len, r, depth) {
    const to = [from[0] + dir[0] * len, from[1] + dir[1] * len, from[2] + dir[2] * len];
    stick(B.stone, from, to, r, band(R), shapes.taper);
    if (!depth) return;
    const forks = 2 + (R() < 0.4 ? 1 : 0);
    for (let k = 0; k < forks; k++) {
      const a = Math.atan2(dir[2], dir[0]) + (k - (forks - 1) / 2) * 0.9 + (R() - 0.5) * 0.4,
        up = Math.min(0.95, Math.max(-0.2, dir[1] + 0.15 + (R() - 0.5) * 0.4)),
        flat = Math.sqrt(1 - up * up);
      limb(B, R, to, [Math.cos(a) * flat, up, Math.sin(a) * flat], len * (0.6 + R() * 0.15), r * 0.58, depth - 1);
    }
  }

  function stoneTree(builders, random, tall = 7, forks = 3) {
    const girth = 0.32 + random() * 0.22,
      bole = tall * (0.45 + random() * 0.15),
      [x, y, z, r] = trunk(builders, random, bole, girth),
      limbs = 3 + Math.floor(random() * 2);
    for (let k = 0; k < limbs; k++) {
      const a = (k / limbs) * TAU + random() * 0.8,
        up = 0.45 + random() * 0.35,
        flat = Math.sqrt(1 - up * up),
        at = k ? [x, y - random() * bole * 0.25, z] : [x, y, z];
      limb(builders, random, at, [Math.cos(a) * flat, up, Math.sin(a) * flat], (tall - bole) * (0.55 + random() * 0.2), r * 0.7, forks);
    }
  }

  function stoneStump(builders, random, tall = 4) {
    const girth = 0.45 + random() * 0.35,
      [x, y, z, r] = trunk(builders, random, tall, girth);
    builders.stone.add(
      shapes.cyl16,
      C(colours.broken, 0.05, random),
      TRS(x, y - 0.06, z, 2 * r * 0.98, 0.1, 2 * r * 0.98, random() * TAU, (random() - 0.5) * 0.3),
    ); // the break
    const stubs = 1 + Math.floor(random() * 3);
    for (let k = 0; k < stubs; k++) {
      const t = 0.35 + random() * 0.5,
        a = random() * TAU,
        len = 0.4 + random() * 0.7,
        from = [x * t, tall * t, z * t];
      stick(
        builders.stone,
        from,
        [from[0] + Math.cos(a) * len, from[1] + 0.35 * len, from[2] + Math.sin(a) * len],
        girth * 0.3,
        band(random),
        shapes.taper,
      );
    }
    for (let k = 0; k < 3; k++) {
      const a = random() * TAU,
        d = girth + 0.4 + random() * 1.2;
      builders.rubble.add(
        shapes.rock,
        dim(band(random), 0.9),
        TRS(Math.cos(a) * d, -0.05, Math.sin(a) * d, 0.3 + random() * 0.3, 0.2 + random() * 0.15, 0.3 + random() * 0.3, random() * TAU),
      ); // pieces fallen from it
    }
  }

  function stoneLog(builders, random, length = 8) {
    const girth = 0.4 + random() * 0.3,
      rounds = Math.max(2, Math.round(length / (0.8 + random() * 0.8)));
    let z = 0;
    for (let k = 0; k < rounds; k++) {
      const len = (length / rounds) * (0.86 + random() * 0.1),
        r = girth * (1 - (0.35 * k) / rounds),
        shift = (random() - 0.5) * 0.12;
      builders.stone.add(
        shapes.cyl16,
        band(random),
        TRS(shift, r * 0.85, z, 2 * r, len, 2 * r, random() * 0.1, Math.PI / 2, (random() - 0.5) * 0.08),
      );
      z += length / rounds;
    }
    for (let k = 0; k < 4; k++)
      builders.rubble.add(
        shapes.rock,
        C(colours.broken, 0.08, random),
        TRS((random() - 0.5) * 2.4, -0.05, random() * length, 0.25, 0.15, 0.25, random() * TAU),
      ); // chips of its breaking
  }

  // Natural rock: no wall's courses are laid over it where the material draws the two apart.
  const uncut =
    build =>
    (builders, ...told) =>
      void builders.stone.addUncut(() => build(builders, ...told));
  return { stoneTree: uncut(stoneTree), stoneStump: uncut(stoneStump), stoneLog: uncut(stoneLog) };
}
