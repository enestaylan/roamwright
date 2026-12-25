/**
 * What carries a coach's body and stops it: the springs between the frame and the body, steps and ledges on its sides, and brakes on the
 * wheels. Worker-safe.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { frame } from 'roamwright/geometry/vehicles/cart-frame.js';
 * import { coachBody } from 'roamwright/geometry/vehicles/coach-body.js';
 * import { springs } from 'roamwright/geometry/vehicles/coach-running.js';
 *
 * const yard = new GeometryBuilder();
 * const under = frame(yard, { track: 1.6 });
 * const { top } = springs(yard, { at: under.bed.at, fits: under.bed, apart: 1.8 });
 * coachBody(yard, { at: top.at, long: 2.4 }); // hangs on them
 * ```
 *
 * @level part
 * @need springs under a body, a step or a brake, for a coach or a wagon of my own
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { beam, frontOf, jointOn, within, woodOf } from './part-stuffs.js';

const IRON = 0x34322f,
  WOOD = 0x5a4632;

/**
 * The springs between a frame and a body, a pair at each end `apart` along it: `leaves` of steel bent like a bow, or with 0 of them broad
 * straps of leather from post to post, as the first coaches had. They lift the body `high`. A kind whose `moves` has the body as `'gives'`
 * sways on them. Joint: `top`, where the body stands.
 */
export const springs = definePart(
  'springs',
  {
    wide: [null, 0.2, 5, 'm'],
    apart: [2, 0, 12, 'm'],
    long: [0.9, 0.2, 3, 'm'],
    high: [0.24, 0.05, 1, 'm'],
    leaves: [5, 0, 12],
    iron: [IRON],
    leather: [0x3a2c20],
  },
  (into, own) => {
    const { fits, apart, long, high, leaves, detail } = own,
      half = (own.wide ?? (fits?.wide ?? 1.5) * 0.6) / 2,
      metal = C(own.iron),
      hide = C(own.leather),
      ends = apart ? [-1, 1] : [0];
    within(into, own, ['trim'], iron => {
      for (const side of [-1, 1])
        for (const end of ends) {
          const x = side * half,
            z = (end * apart) / 2;
          if (!leaves) {
            // a post at the end, bent back over it, and the strap from its head to the body's foot
            const head = high + 0.34,
              away = end || 1;
            beam(
              iron,
              [
                [x, -0.04, z + away * long * 0.35],
                [x, head, z + away * long * 0.5],
              ],
              [0.06, 0.05],
              metal,
            );
            beam(
              iron,
              [
                [x, head, z + away * long * 0.5],
                [x, head - 0.03, z + away * long * 0.3],
              ],
              [0.06, 0.04],
              metal,
            );
            beam(
              iron,
              [
                [x, head - 0.03, z + away * long * 0.3],
                [x, high, z - away * long * 0.3],
              ],
              [0.09, 0.02],
              hide,
            );
            continue;
          }
          // two bows, one on the other, thickest where the leaves lie together
          const drawn = detail ? 1 : leaves,
            pieces = detail > 1 ? 2 : 6,
            leaf = Math.min(0.016, (high * 0.3) / leaves) * (detail ? leaves : 1);
          for (const over of [-1, 1])
            for (let k = 0; k < drawn; k++) {
              const reach = (long / 2) * (1 - (k / leaves) * 0.8),
                bow = along => high / 2 + over * ((high / 2 - 0.02) * (1 - (along / (long / 2)) ** 2) - (k + 0.5) * leaf);
              for (let i = 0; i < pieces; i++) {
                const run = [i, i + 1].map(step => (step / pieces - 0.5) * 2 * reach).map(along => [x, bow(along), z + along]);
                beam(iron, run, [0.055, leaf * 0.86], k % 2 ? dim(metal, 0.8) : metal, { ends: k > 0 || i === 0 || i === pieces - 1 });
              }
            }
          beam(
            iron,
            [
              [x, 0, z - 0.05],
              [x, 0, z + 0.05],
            ],
            [0.075, 0.07],
            dim(metal, 0.7),
          );
        }
    });
    return { top: jointOn(own, [0, high, 0], fits?.wide, fits?.deep) };
  },
);

/**
 * A step or a ledge under the side of a body, `ahead` of the middle of what it stands on and hung `drop` below it on two irons. With `ring`
 * there is a ring to hold on to so far above it, for whoever rides there. Joint: `tread`, the middle of its top.
 */
export const coachStep = definePart(
  'coachStep',
  {
    ahead: [0, -7, 7, 'm'],
    long: [0.42, 0.1, 8, 'm'],
    deep: [0.22, 0.05, 1, 'm'],
    drop: [0.34, 0, 1.5, 'm'],
    ring: [0, 0, 3, 'm'],
    wood: [WOOD],
    iron: [IRON],
  },
  (into, own) => {
    const { long, deep, drop, ring, detail } = own,
      x = own.ahead * frontOf(own),
      metal = C(own.iron),
      out = 0.03 + deep / 2;
    within(into, own, ['wood', 'trim'], (timber, iron) => {
      beam(
        timber,
        [
          [x - long / 2, -drop, out],
          [x + long / 2, -drop, out],
        ],
        [deep, 0.045],
        woodOf(own.wood, own.seed)(),
      );
      if (detail > 1) return;
      for (const side of [-1, 1]) {
        const at = x + side * (long / 2 - 0.05);
        beam(
          iron,
          [
            [at, 0.02, 0.02],
            [at, -drop - 0.02, deep * 0.9],
          ],
          [0.03, 0.016],
          metal,
          { side: [1, 0, 0] },
        );
      }
      if (!ring) return;
      for (const [from, to] of [
        [
          [-0.06, 0],
          [-0.06, 0.1],
        ],
        [
          [0.06, 0],
          [0.06, 0.1],
        ],
        [
          [-0.07, 0],
          [0.07, 0],
        ],
        [
          [-0.07, 0.1],
          [0.07, 0.1],
        ],
      ])
        beam(
          iron,
          [from, to].map(([along, y]) => [x + along, ring - drop + y, 0.06]),
          [0.024, 0.024],
          metal,
          { side: [0, 0, 1] },
        );
    });
    return { tread: jointOn(own, [x, 0.022 - drop, out], long, deep) };
  },
);

/**
 * A brake behind a wheel: a shoe of wood against its tyre and the lever that draws it on, `high`. It stands on the end of an axle that does
 * not steer, as the wheel does (`ends` of `axle`).
 */
export const brake = definePart(
  'brake',
  {
    wheel: [null, 0.08, 8, 'm'],
    high: [0.9, 0.2, 3, 'm'],
    inward: [0.19, 0, 1, 'm'],
    wood: [WOOD],
    iron: [IRON],
  },
  (into, own) => {
    const radius = (own.wheel ?? own.fits?.deep ?? 1.12) / 2,
      back = -frontOf(own),
      on = (away, turn) => [back * Math.cos(turn) * (radius + away), Math.sin(turn) * (radius + away), 0],
      shoe = 0.62; // radians up from level, behind the wheel
    within(into, own, ['wood', 'trim'], (timber, iron) => {
      beam(timber, [on(0.055, shoe - 0.16 / radius), on(0.055, shoe + 0.16 / radius)], [0.14, 0.09], woodOf(own.wood, own.seed)(), {
        side: [0, 0, 1],
      });
      const [x, y] = on(0.12, shoe),
        metal = C(own.iron);
      beam(
        iron,
        [
          [x, y, 0],
          [x, y, -own.inward],
        ],
        [0.045, 0.045],
        metal,
      );
      beam(
        iron,
        [
          [x + back * 0.04, y - 0.14, -own.inward],
          [x - back * own.high * 0.28, y + own.high, -own.inward],
        ],
        [0.045, 0.045],
        metal,
      );
    });
    return { shoe: jointOn(own, on(0.01, shoe), 0.14, 0.3) };
  },
);
