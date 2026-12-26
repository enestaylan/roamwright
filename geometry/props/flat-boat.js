/**
 * A flat-bottomed boat of planks, as anybody can nail one together for a lake or a marsh: a punt, a scow, a duck boat. Its bottom rises to a
 * square end at either side of a flat middle, its sides lean out, and a few boards across it are what one sits on.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { flatBoat } from 'roamwright/geometry/props/flat-boat.js';
 *
 * flatBoat(new GeometryBuilder(), { long: 5, wide: 1.5, seats: 3 }); // its bottom at the origin, its bow to +z; the thing `punt` is one
 * ```
 *
 * @level part
 * @need a punt or a flat boat drawn up on a bank, or afloat on still water
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C, TRS, defaultUnitShapes, stick } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { standAt, within } from './craft.js';

/** The boat, its bottom's middle at the joint, its bow to +z. Joints: `inside`, the middle of its bottom boards; `seats`, on each thwart. */
export const flatBoat = definePart(
  'flatBoat',
  {
    long: [4.2, 0.5, 60, 'm'],
    wide: [1.3, 0.2, 20, 'm'], // at its gunwales, in the middle
    high: [0.42, 0.05, 10, 'm'], // its sides
    flare: [0.12, 0, 5, 'm'], // how far each leans out from the bottom up
    narrows: [0.78, 0.05, 1], // its width at the ends, a share of the middle's
    rises: [0.26, 0, 8, 'm'], // how much higher its bottom is at the ends
    flat: [0.5, 0, 0.95], // the share of its length that lies flat
    thick: [0.035, 0.005, 1, 'm'], // its planks
    strakes: [2, 1, 12], // to a side
    seats: [2, 0, 20],
    wood: [0x5a4a36],
    inside: [0x3c3226], // where the wet has stood
  },
  (into, own) => {
    const { long, wide, high, flare, narrows, rises, flat, thick, strakes } = own,
      chance = mulberry32(own.seed ?? 1),
      wood = C(own.wood),
      damp = C(own.inside),
      tones = Array.from({ length: strakes * 2 + 12 }, () => 0.86 + chance() * 0.24),
      cuts = own.detail === 2 ? 4 : own.detail === 1 ? 8 : 14,
      end = z => sstep(flat, 1, Math.abs(z) / (long / 2)),
      floor = z => rises * end(z) ** 1.4,
      half = (z, share) => (wide / 2 - flare * (1 - share)) * lerp(1, narrows, end(z)),
      along = u => lerp(-long / 2, long / 2, u),
      tone = (color, k) => color.map(v => v * tones[k % tones.length]),
      seats = [],
      { box } = defaultUnitShapes();
    within(into, 'wood', own, builder => {
      for (const side of [-1, 1]) {
        const planked = (inner, color) =>
          sampleSurface(
            builder,
            cuts,
            strakes,
            (u, v) => [side * (half(along(u), v) - inner), floor(along(u)) + v * high, along(u)],
            (u, v) => tone(color, Math.min(strakes - 1, Math.floor(v * strakes)) + (side > 0 ? strakes : 0)),
            { back: true },
          );
        planked(0, wood);
        planked(thick, damp);
      }
      for (const [lift, color] of [
        [0, wood],
        [thick, damp],
      ])
        sampleSurface(
          builder,
          cuts,
          4,
          (u, v) => [lerp(-1, 1, v) * half(along(u), 0), floor(along(u)) + lift, along(u)],
          (u, v) => tone(color, 5 + Math.floor(v * 3.99)),
          { back: true },
        );
      for (const z of [-long / 2, long / 2]) {
        const y = floor(z);
        builder.box(0, y, z, half(z, 0.6) * 2, high, thick, tone(wood, 9)); // its square ends
        builder.box(0, y + high - 0.01, z, half(z, 1) * 2 + thick * 2, thick, thick * 3, tone(wood, 10));
      }
      for (const side of [-1, 1])
        for (let k = 0; k < cuts; k++) {
          const [a, b] = [along(k / cuts), along((k + 1) / cuts)].map(z => [side * half(z, 1), floor(z) + high, z]);
          stick(builder, a, b, thick * 1.7, tone(wood, 11), box);
        }
      for (let k = 0; k < own.seats; k++) {
        const z = along((k + 1) / (own.seats + 1)),
          y = floor(z) + high * 0.68;
        builder.add(box, tone(wood, 12 + k), TRS(0, y, z, half(z, 0.7) * 2 - thick, thick, 0.24));
        seats.push(standAt(own, [0, y + thick, z], wide, 0.24));
      }
    });
    return { inside: standAt(own, [0, thick, 0], wide - flare * 2, long * flat), seats };
  },
);
