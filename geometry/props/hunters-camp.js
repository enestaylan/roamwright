/**
 * The work of a people after a great hunt, out on the open ground: meat cut thin and hung on racks over a slow fire, hides pegged out to scrape,
 * bones boiled for their fat in a skin slung in a ring of stones. Each stands on the ground of its place, on a slope too.
 *
 * ```js
 * import { mulberry32 } from 'roamwright/math/numbers/random.js';
 * import { boilingPit, dryingRack, peggedHide } from 'roamwright/geometry/props/hunters-camp.js';
 *
 * const place = { shapes: createUnitShapes(), groundAt, random: mulberry32(5) };
 * dryingRack(into, { x: 4, z: -9, turn: 0.2, ...place });
 * peggedHide(into, { x: 0, z: -5, turn: 0.4, ...place });
 * boilingPit(into, { x: 2, z: 1, ...place });
 * ```
 *
 * @level part
 * @need a hunt's meat, hides and bones being worked in the open
 * @module
 */
import { TAU } from '../../math/numbers/scalar.js';
import { C, TRS, stick } from '../builder/primitives.js';

/** What the work is made of, as 0xrrggbb; the meat hangs in two tones, and a hide shows its rim round its flesh. */
const COLOURS = {
    pole: 0x86694a,
    meat: 0x5e2a22,
    darkMeat: 0x47201a,
    ash: 0x4b4540,
    char: 0x2a2320,
    hide: 0xa07a5c,
    flesh: 0xb58e72,
    stone: 0x7a6a58,
    skin: 0x6b5a44,
    bone: 0xd8ccb2,
    oldBone: 0xcfc2a6,
  },
  RACK = { half: 1.7, overhang: 0.25, foot: 0.62, head: -0.1, high: 1.72, strips: 17 },
  // the rails of a rack: how far across its middle each lies, and how high
  RAILS = [
    [-0.32, 1.2],
    [0.32, 1.2],
    [0, 1.56],
  ],
  HIDE = { pegs: 12, wide: 0.92, long: 1.12 },
  PIT = { stones: 14, radius: 0.72, bones: 7, stacked: 34 };

/**
 * @typedef {object} Standing Where a piece of the work stands.
 * @property {number} x Metres.
 * @property {number} z
 * @property {number} [turn=0] Radians round the upright.
 * @property {(x: number, z: number) => number} groundAt The ground's height, metres.
 * @property {() => number} random Numbers from 0 to 1.
 * @property {object} shapes The unit shapes it is made of (`createUnitShapes`).
 * @property {Partial<typeof COLOURS>} [colours] Colours that differ from this module's: `pole`, `meat` and `darkMeat`, `ash` and `char` of the
 *   fire, `hide` and its `flesh` side, `stone`, `skin`, `bone` and the stacked `oldBone`.
 */

const pole = (tones, random) => C(tones.pole, 0.2, random);

/**
 * Two trestles and three rails with meat hung over them in strips, and a slow fire of ash and charred sticks under it.
 *
 * @param {import('../builder/builder.js').GeometryBuilder} builder
 * @param {Standing} place
 */
export function dryingRack(builder, { x, z, turn = 0, groundAt, random, shapes, colours }) {
  const tones = { ...COLOURS, ...colours },
    [s, c] = [Math.sin(turn), Math.cos(turn)],
    at = (along, across, high) => {
      const px = x + along * s + across * c,
        pz = z + along * c - across * s;
      return [px, groundAt(px, pz) + high, pz];
    },
    { half, overhang, foot, head, high, strips } = RACK,
    end = half + overhang;
  for (const along of [-half, half])
    for (const side of [-1, 1]) stick(builder, at(along, side * foot, 0), at(along, side * head, high), 0.03, pole(tones, random));
  for (const [across, up] of RAILS) {
    stick(builder, at(-end, across, up), at(end, across, up), 0.022, pole(tones, random));
    for (let k = 0; k < strips; k++) {
      const [px, py, pz] = at(-half + k * 0.212 + random() * 0.05, across, up),
        long = 0.3 + random() * 0.26;
      builder.box(px, py - long, pz, 0.018, long, 0.1 + random() * 0.05, C(k % 3 ? tones.meat : tones.darkMeat, 0.2, random), turn);
    }
  }
  const [fx, fy, fz] = at(0, 0, 0),
    near = up => [fx + random() - 0.5, fy + up, fz + random() * 1.6 - 0.8];
  builder.add(shapes.sph, C(tones.ash), TRS(fx, fy, fz, 1.5, 0.1, 2.3, turn));
  for (let k = 0; k < 9; k++) stick(builder, near(0.05), near(0.09), 0.03, C(tones.char));
}

/**
 * A hide stretched flat, its flesh side up, by pegs round its edge.
 *
 * @param {import('../builder/builder.js').GeometryBuilder} builder
 * @param {Standing} place
 */
export function peggedHide(builder, { x, z, turn = 0, groundAt, random, shapes, colours }) {
  const tones = { ...COLOURS, ...colours },
    y = groundAt(x, z);
  builder.add(shapes.cyl16, C(tones.hide), TRS(x, y + 0.02, z, 1.7, 0.02, 2.2, turn));
  builder.add(shapes.cyl16, C(tones.flesh), TRS(x, y + 0.035, z, 1.45, 0.012, 1.9, turn));
  for (let k = 0; k < HIDE.pegs; k++) {
    const bearing = (k / HIDE.pegs) * TAU,
      [bx, bz] = [Math.cos(bearing), Math.sin(bearing)],
      px = x + HIDE.wide * bx,
      pz = z + HIDE.long * bz;
    stick(builder, [px, y - 0.02, pz], [px + 0.05 * bx, y + 0.13, pz + 0.05 * bz], 0.014, pole(tones, random));
  }
}

/**
 * A skin of water slung in a ring of stones with long bones standing in it, and more of them stacked beside.
 *
 * @param {import('../builder/builder.js').GeometryBuilder} builder
 * @param {Standing} place - It has no front, so no `turn`: the stack lies along x.
 */
export function boilingPit(builder, { x, z, groundAt, random, shapes, colours }) {
  const tones = { ...COLOURS, ...colours },
    y = groundAt(x, z);
  for (let k = 0; k < PIT.stones; k++) {
    const bearing = (k / PIT.stones) * TAU,
      [px, pz] = [x + Math.cos(bearing) * PIT.radius, z + Math.sin(bearing) * PIT.radius];
    builder.add(shapes.rock, C(tones.stone, 0.2, random), TRS(px, y, pz, 0.36, 0.34, 0.32, bearing));
  }
  builder.add(shapes.cyl16, C(tones.skin), TRS(x, y + 0.16, z, 1.2, 0.03, 1.2));
  for (let k = 0; k < PIT.bones; k++) {
    const bearing = random() * TAU,
      [bx, bz] = [Math.cos(bearing), Math.sin(bearing)],
      foot = [x + bx * 0.3, y + 0.1, z + bz * 0.3];
    stick(builder, foot, [x + bx * 0.55, y + 0.62 + random() * 0.2, z + bz * 0.55], 0.03, C(tones.bone));
  }
  for (let k = 0; k < PIT.stacked; k++) {
    const px = x + 1.5 + random() * 0.8,
      pz = z + random() * 1.7 - 0.85,
      up = y + random() * 0.34,
      way = random() * 0.6;
    stick(builder, [px, up, pz], [px + 0.4 * Math.cos(way), up + 0.05, pz + 0.4 * Math.sin(way)], 0.028, C(tones.oldBone, 0.1, random));
  }
}
