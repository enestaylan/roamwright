/**
 * A throne of bones: a plain seat of blocks gone into shadow, clad on every side in long bones that lean and cross, some of them healed wrong, its arms
 * ending in fists of small ones and its back going up past the head in ribs that lean out and turn back on themselves.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { boneThrone } from 'roamwright/geometry/props/bone-throne.js';
 *
 * boneThrone(new GeometryBuilder(), { wide: 1.7, back: 2.5 });
 * boneThrone(new GeometryBuilder(), { wide: 1, deep: 0.9, seat: 0.45, back: 1.4, crown: 0, thickly: 0.6 }); // a chief's
 * ```
 *
 * It stands on the ground, its front to +z.
 *
 * @level part
 * @need a throne or a seat made of bones, for a goddess, a necromancer or a chief
 * @module
 */
import { mulberry32, pickR, seedFrom } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { boneBetween } from './skeleton-parts.js';

const NO_BEND = [0, 0, 0],
  kept = share => Math.min(1, Math.max(0, share));

/** The throne. Joint: `seat`, the middle of what one sits on, as wide and deep as that is. */
export const boneThrone = definePart(
  'boneThrone',
  {
    wide: [1.68, 0.5, 8, 'm'],
    deep: [1.48, 0.5, 8, 'm'],
    seat: [0.575, 0.2, 3, 'm'], // how high one sits
    arms: [0.545, 0, 2, 'm'], // how high its arms are over that; 0 for none
    back: [2.53, 0.6, 12, 'm'], // how high its back is over the ground
    crown: [0.51, 0, 4, 'm'], // how far the ribs go on over that; 0 for none
    ribs: [15, 0, 80],
    thickly: [1, 0.2, 3, 'times'], // how close the bones lie
    bones: [[0xc9bfa6, 0xb8ad92, 0xa89c82, 0xd2c9b4, 0x988d75]],
    dark: [0x4a4236], // the seat under them
  },
  (into, own) => {
    const { wide, deep, seat, arms, back, crown, ribs, thickly, bones, dark, detail, seed } = own,
      random = mulberry32(seed),
      [half, front, rear, top] = [wide / 2, deep / 2, -(deep / 2 - 0.14), seat + arms];

    within(into, 'clay', own, builder => {
      // `[ahead, up, aside]` as the throne is told below; its front is +z
      const at = ([ahead, up, aside]) => [aside, up, ahead],
        bone = (a, b, thick, bend, out, rib = false) => {
          const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
            bent = out.some(Boolean);
          boneBetween(builder, at(a), at(b), {
            out: at(bent ? out : [0, 1, 0]),
            bends: bent ? bend / long : 0,
            thick: thick * (rib ? 0.62 : 0.8),
            knobs: rib ? 1 : 1.7 + 0.8 * random(), // some healed wrong
            broken: rib,
            bones: pickR(random, bones),
            detail: Math.max(1, detail),
            seed: seedFrom(random),
          });
        },
        // bones laid over one face: `spot(u, v)` gives the place u along it (0 to 1) and v up it, `out` leads away
        clad = (few, lean, thick, spot, out) => {
          const count = Math.max(1, Math.round(few * thickly));
          for (let i = 0; i < count; i++) {
            const u = (i + 0.5) / count,
              tilt = (random() - 0.5) * lean,
              [a, b] = [spot(kept(u - tilt), 0.05 * random()), spot(kept(u + tilt), 1 - 0.06 * random())];
            bone(a, b, thick * (0.8 + 0.45 * random()), 0.02 + 0.03 * random(), out);
          }
        },
        block = (ahead, up, aside, long, high, broad) => builder.box(aside, up, ahead, broad, high, long, C(dark));
      block(0, 0, 0, deep, seat, wide);
      block(rear, seat - 0.025, 0, 0.27, back - seat + 0.025, wide - 0.1);
      clad(22, 0.24, 0.066, (u, v) => [front + 0.01, 0.03 + v * (seat - 0.045), (u - 0.5) * (wide - 0.02)], [1, 0, 0]);
      // flat enough to sit on
      clad(20, 0.14, 0.05, (u, v) => [rear + 0.18 + v * (front - rear - 0.2), seat - 0.015, (u - 0.5) * (wide - 0.38)], NO_BEND);
      for (const side of [-1, 1]) {
        const out = [0, 0, side];
        clad(20, 0.24, 0.066, (u, v) => [(u - 0.5) * (deep - 0.02), 0.03 + v * (seat - 0.025), side * (half + 0.01)], out);
        if (!arms) continue;
        block((front + rear + 0.06) / 2, seat - 0.025, side * (half - 0.06), front - rear - 0.11, arms, 0.21);
        clad(
          17,
          0.2,
          0.06,
          (u, v) => [rear + 0.12 + u * (front - rear - 0.17), seat + 0.005 + v * (arms - 0.045), side * (half + 0.05)],
          out,
        );
        clad(18, 0.16, 0.052, (u, v) => [rear + 0.16 + u * (front - rear - 0.21), seat + 0.025 + v * (arms - 0.065), side * (half - 0.17)], NO_BEND); // prettier-ignore
        clad(3, 0.2, 0.06, (u, v) => [front - 0.02, seat + 0.005 + v * (arms - 0.045), side * (half - 0.16 + u * 0.2)], [1, 0, 0]);
        // two long bones over it, that end in a fist of small ones
        for (const aside of [half - 0.115, half - 0.005])
          bone([rear + 0.14, top - 0.02, side * aside], [front - 0.04, top - 0.01, side * aside], 0.095, 0.03, [0, 1, 0]);
        for (let i = 0; i < 4; i++) {
          const aside = side * (half - 0.14 + i * 0.053);
          bone([front - 0.06, top, aside], [front + 0.05, top - 0.12, aside], 0.042, 0.03, [1, 0, 0]);
        }
      }
      // the back: two layers before, one behind, some down each edge
      const tall = back - seat;
      clad(22, 0.26, 0.07, (u, v) => [rear + 0.15, seat + 0.025 + v * (tall - 0.035), (u - 0.5) * (wide - 0.16)], [1, 0, 0]);
      clad(10, 0.9, 0.058, (u, v) => [rear + 0.19, seat + 0.145 + v * (tall - 0.215), (u - 0.5) * (wide - 0.22)], [1, 0, 0]);
      clad(21, 0.26, 0.07, (u, v) => [rear - 0.15, 0.04 + v * (back - 0.05), (u - 0.5) * (wide - 0.08)], [-1, 0, 0]);
      for (const side of [-1, 1])
        clad(4, 0.4, 0.074, (u, v) => [rear - 0.12 + u * 0.24, seat + 0.025 + v * (tall - 0.035), side * (half - 0.04)], [0, 0, side]);
      for (let i = 0; crown && i < ribs; i++) {
        const side = ribs > 1 ? (2 * i) / (ribs - 1) - 1 : 0,
          foot = [rear, back - 0.13, side * (half - 0.12)],
          tip = [
            rear - 0.02 + 0.24 * random(),
            back + crown * (1 - 0.88 * side * side) + 0.14 * random(),
            side * (half - 0.04) + (random() - 0.5) * 0.14,
          ];
        bone(foot, tip, 0.075 + 0.02 * random(), 0.09 + 0.08 * random(), [0.6, 0, side], true);
      }
    });
    return { seat: standAt(own, [0, seat + 0.03, (front + rear) / 2], wide - 0.38, front - rear) };
  },
);
