/**
 * Bones by the hundred: single ones littered over a wide ground, and a mound of them with skulls among them, that something may stand on. Both go into any
 * sink that takes a shape and its place: a kit's builder, or `createRemains`, which draws them as instances. A few bones strewn about are the thing
 * `strewnBones` (docs/make-a-thing.md).
 *
 * ```js
 * import { createUnitShapes } from 'roamwright';
 * import { scatteredPlaces } from 'roamwright/geometry/ground/scattered-places.js';
 * import { boneMound, litterBones } from 'roamwright/geometry/props/littered-bones.js';
 * import { createRemains } from 'roamwright/geometry/props/remains.js';
 *
 * const bones = createRemains();
 * const shapes = createUnitShapes();
 * const colorOf = () => [0.7, 0.66, 0.56];
 * litterBones(bones, shapes, scatteredPlaces({ count: 900, area: [-20, -8, 20, 8] }), { colorOf });
 * boneMound(bones, shapes, { x: 0, z: 30, wide: 8, rise: 0.6, colorOf });
 * console.log(bones.count);
 * ```
 *
 * @level part
 * @need a field littered with bones, or a mound of bones and skulls under a throne or a gate
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { TRS } from '../builder/primitives.js';
import { femur, longBone, skull } from './remains.js';

/** Single bones over a wide ground, in metres: how high one lies and its radius, its least length and how much longer another is, a skull's breadth. */
export const LITTERED = Object.freeze({ lift: 0.06, radius: 0.05, length: 0.36, more: 0.18, skull: 0.12 });

/**
 * A ground littered with single bones, as the trenches under a wall or the field of an old battle are, each on the ground where it lies.
 *
 * @param {{ add: Function }} sink
 * @param {{ cyl6: import('three').BufferGeometry, sph: import('three').BufferGeometry }} shapes
 * @param {import('../ground/scattered-places.js').ScatteredPlace[]} places
 * @param {object} options
 * @param {(place: import('../ground/scattered-places.js').ScatteredPlace) => number[]} options.colorOf One's colour, linear.
 * @param {(x: number, z: number) => number} [options.groundAt] The ground's height, metres; level at 0 unless told.
 * @param {number} [options.skulls=0] The share of them that are skulls.
 * @param {Partial<typeof LITTERED>} [options.shape]
 */
export function litterBones(sink, shapes, places, { colorOf, groundAt = () => 0, skulls = 0, shape }) {
  const { lift, radius, length, more, skull: broad } = { ...LITTERED, ...shape };
  for (const place of places) {
    const { x, z, turn, share, other } = place,
      y = groundAt(x, z);
    if (other < skulls) sink.add(shapes.sph, colorOf(place), TRS(x, y + broad * 0.6, z, broad * 0.9, broad, broad * 1.15, turn));
    else longBone(sink, shapes, { x, y: y + lift, z, radius, length: length + share * more, ry: turn, rx: 0, rz: Math.PI / 2 - 0.1 * other, color: colorOf(place) }); // prettier-ignore
  }
}

/** A mound of bones: how many, every which of them is a skull, a bone's least length and how much longer another is, its radius, a skull's height, metres. */
export const MOUNDED = Object.freeze({
  count: 360,
  every: 7,
  length: 0.38,
  more: 0.48,
  radius: 0.026,
  thicker: 0.018,
  skull: 0.3,
  bigger: 0.17,
});

/**
 * A mound of long bones and skulls in layers, highest in its middle and tapering to its edge, where a last fifth of them lie wide.
 *
 * @param {{ add: Function }} sink
 * @param {{ cyl6: import('three').BufferGeometry, sph: import('three').BufferGeometry }} shapes
 * @param {object} options Metres.
 * @param {number} [options.x=0] Its middle; `z` likewise.
 * @param {number} [options.z=0]
 * @param {number} [options.wide=8]
 * @param {number} [options.deep] As broad as it is wide, if not said.
 * @param {number} [options.rise=0.6] Of its middle over the ground.
 * @param {(chance: () => number) => number[]} options.colorOf One's colour, linear, drawn by the mound's own chance.
 * @param {number[]} [options.dark=[0.02, 0.017, 0.015]] A skull's sockets.
 * @param {(x: number, z: number) => number} [options.groundAt] Level at 0 unless told.
 * @param {number} [options.seed=1]
 * @param {Partial<typeof MOUNDED>} [options.shape]
 */
export function boneMound(
  sink,
  shapes,
  { x = 0, z = 0, wide = 8, deep = wide, rise = 0.6, colorOf, dark = [0.02, 0.017, 0.015], groundAt = () => 0, seed = 1, shape },
) {
  const { count, every, length, more, radius, thicker, skull: high, bigger } = { ...MOUNDED, ...shape },
    chance = mulberry32(seed),
    bone = (from, way, long, up, thick, tone) => {
      const to = [from[0] + Math.cos(way) * long, from[1] + up, from[2] + Math.sin(way) * long];
      femur(sink, shapes, from, to, { radius: thick, tone });
      return to;
    };
  for (let i = 0; i < count; i++) {
    const angle = chance() * TAU,
      out = Math.sqrt(chance()) * (i < count * 0.8 ? 0.68 : 1),
      atX = x + (Math.cos(angle) * out * wide) / 2,
      atZ = z + (Math.sin(angle) * out * deep) / 2,
      y = groundAt(atX, atZ) + rise * (1 - out) ** 1.35 + chance() * 0.12,
      way = chance() * TAU,
      tone = colorOf(chance);
    if (i % every === 0) {
      skull(sink, shapes, { x: atX, y, z: atZ, scale: high + chance() * bigger, yaw: way, tone, dark });
      continue;
    }
    const long = length + chance() * more,
      end = bone([atX, y + 0.04, atZ], way, long, 0.01 + (chance() - 0.5) * 0.24, radius + chance() * thicker, tone);
    if (i % 5 === 0) bone(end, way + 0.7, long * 1.3, 0.04, radius * 0.85, tone); // another lies across its end
  }
}
