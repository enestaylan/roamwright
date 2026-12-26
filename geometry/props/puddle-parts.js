/**
 * Something wet that lies on the ground: rain in a hollow, spilt oil, blood, what thaws out of a carcass. Its edge is ragged and it stands no higher
 * than a finger.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { puddle } from 'roamwright/geometry/props/puddle-parts.js';
 *
 * const into = { cloth: new GeometryBuilder() };
 * puddle(into, { wide: 2.4, deep: 1.5, wet: 0x1f1714, rim: 0x3a2a20 });
 * ```
 *
 * @level part
 * @need a puddle, or something spilt on the ground
 * @module
 */
import { Matrix4, Vector3 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { standAt, within } from './craft.js';

/** The puddle, its middle at the frame's origin. Joint: `top`, on it. */
export const puddle = definePart(
  'puddle',
  {
    wide: [1.6, 0.05, 60, 'm'],
    deep: [null, 0.05, 60, 'm'], // three quarters of that, if not said
    high: [0.02, 0.002, 0.5, 'm'], // how thick it lies at its middle
    ragged: [0.22, 0, 0.8], // how far its edge runs in and out, a share of its reach
    wet: [0x2a251f],
    rim: [null], // the colour it has soaked its edge with, if another
    sides: [22, 6, 80],
    rings: [2, 1, 40], // from its middle to its edge: more, for a wide one on ground that rolls
    groundAt: [null], // the ground's height by place, `(x, z) => y`, in the frame the whole is built in: `at` counts for it. Level if not said
    stuff: ['cloth'],
  },
  (into, own) => {
    const { wide, high, ragged, sides, rings, groundAt, stuff } = own,
      frame = own.at ?? new Matrix4(),
      foot = new Vector3(),
      // how far the ground is over the frame at a place in it
      lies = (x, z) => {
        if (!groundAt) return 0;
        foot.set(x, 0, z).applyMatrix4(frame);
        return groundAt(foot.x, foot.z) - foot.y;
      },
      deep = own.deep ?? wide * 0.75,
      chance = mulberry32(own.seed),
      waves = [2, 3, 5, 7].map((times, i) => ({ times, by: chance() * TAU, far: ragged / (i + 2) })),
      reach = angle => 1 - ragged * 0.4 + waves.reduce((sum, { times, by, far }) => sum + far * Math.sin(times * angle + by), 0),
      [middle, edge] = [C(own.wet), C(own.rim ?? own.wet)];
    within(into, stuff, own, builder =>
      sampleSurface(
        builder,
        sides,
        rings,
        (u, v) => {
          const angle = u * TAU,
            out = (reach(angle) * v) / 2,
            [x, z] = [Math.sin(angle) * out * wide, Math.cos(angle) * out * deep];
          return [x, high * (1 - v ** 3) + lies(x, z), z];
        },
        (u, v) => middle.map((value, k) => lerp(value, edge[k], v * v)),
      ),
    );
    return { top: standAt(own, [0, high, 0], wide * 0.6, deep * 0.6) };
  },
);
