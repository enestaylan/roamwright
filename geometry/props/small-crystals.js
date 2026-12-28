/**
 * Small crystals sunk in rock or in the ground, each a low facet that stands little out of it, so that they glitter as the light finds them and lie nowhere
 * loose: set in the veins of a rock face, or packed in a patch on the ground. Worker-safe.
 *
 * ```js
 * import { GeometryBuilder, createUnitShapes } from 'roamwright';
 * import { cleftCavern } from 'roamwright/geometry/rooms/cleft-cavern.js';
 * import { setVeinCrystals, strewCrystals } from 'roamwright/geometry/props/small-crystals.js';
 * import { mulberry32 } from 'roamwright/math/numbers/random.js';
 *
 * const glints = new GeometryBuilder(), // drawn by `createShinyMaterial('wet')`, for one
 *   crystals = { shape: createUnitShapes().pyr, random: mulberry32(3) };
 * setVeinCrystals(glints, cleftCavern().inside, { ...crystals, count: 400 });
 * strewCrystals(glints, { ...crystals, z: 12, wide: 6 });
 * ```
 *
 * @level part
 * @need crystals, ore or glints of quartz in the walls of a cave or a cliff
 * @need a patch of ground covered with crystals, broken glass or shards
 * @module
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { createNoise } from '../../math/numbers/noise.js';
import { pickR } from '../../math/numbers/random.js';
import { TAU, sstep } from '../../math/numbers/scalar.js';
import { C, TRS } from '../builder/primitives.js';

const UP = new Vector3(0, 1, 0);

/**
 * Sets them in the veins of a face.
 *
 * @param {{ add: Function }} sink A builder, or instances of remains.
 * @param {{ position: ArrayLike<number>, index: ArrayLike<number> }} face The rock's corners and triangles, wound to face out of it.
 * @param {object} options
 * @param {import('three').BufferGeometry} options.shape One of them, a metre across, its point up.
 * @param {number} options.count How many. Fewer are set where the face has little vein.
 * @param {() => number} options.random Numbers from 0 to 1.
 * @param {[number, number]} [options.size=[0.018, 0.063]] The smallest and the largest, metres; most are small.
 * @param {number[]} [options.colors] sRGB, one by chance for each.
 * @param {number} [options.narrow=0.03] How narrow the veins are, 0 to 0.5: at 0.5 they are everywhere.
 * @param {number} [options.sunk=0.7] The share of each that is in the rock.
 * @param {number} [options.seed=0] Other veins.
 * @param {(x: number, z: number, octaves: number, seed: number) => number} [options.fbm] Smooth noise from 0 to 1.
 */
export function setVeinCrystals(
  sink,
  { position, index },
  {
    shape,
    count,
    random,
    size: [least, most] = [0.018, 0.063],
    colors = [0xe8dcc0, 0xf0ece0],
    narrow = 0.03,
    sunk = 0.7,
    seed = 0,
    fbm = createNoise(0).fbm,
  },
) {
  const [place, second, third, normal, size] = Array.from({ length: 5 }, () => new Vector3()),
    [turn, spin] = [new Quaternion(), new Quaternion()],
    matrix = new Matrix4(),
    faces = index.length / 3;
  for (let set = 0, tries = 0; set < count && tries < count * 12; tries++) {
    const face = Math.floor(random() * faces) * 3;
    place.fromArray(position, index[face] * 3);
    // a vein runs where a slow noise through the rock crosses its middle
    if (Math.abs(fbm(place.x * 0.9 + place.y * 0.5, place.z * 0.9 - place.y * 0.4, 2, seed) - 0.5) > narrow) continue;
    set++;
    second.fromArray(position, index[face + 1] * 3);
    third.fromArray(position, index[face + 2] * 3);
    normal.subVectors(second, place).cross(size.subVectors(third, place)).normalize();
    const u = random(),
      v = random() * (1 - u),
      wide = least + random() ** 2 * (most - least),
      high = wide * 0.32;
    place
      .multiplyScalar(1 - u - v)
      .addScaledVector(second, u)
      .addScaledVector(third, v)
      .addScaledVector(normal, -high * sunk);
    turn.setFromUnitVectors(UP, normal).multiply(spin.setFromAxisAngle(UP, random() * TAU));
    matrix.compose(place, turn, size.set(wide * (0.8 + random() * 0.6), high, wide * (0.6 + random() * 0.6)));
    sink.add(shape, C(pickR(random, colors), 0.1, random), matrix);
  }
}

/**
 * Strews a round patch of ground with them, packed close at its middle and thinning to its edge.
 *
 * @param {{ add: Function }} sink A builder, or instances of remains.
 * @param {object} options Metres.
 * @param {import('three').BufferGeometry} options.shape One of them, a metre across, its point up.
 * @param {() => number} options.random Numbers from 0 to 1.
 * @param {number} [options.x=0] The patch's middle; `z` likewise.
 * @param {number} [options.z=0]
 * @param {number} [options.wide=6] Across the patch.
 * @param {number} [options.each=30] How many to a square metre of the square on its radius.
 * @param {(x: number, z: number) => number} [options.groundAt] The ground's height; level if not said.
 * @param {[number, number]} [options.size=[0.03, 0.1]] The smallest and the largest across.
 * @param {{ share: number, size: [number, number] }} [options.large] What share of them is of another size.
 * @param {number[]} [options.colors] sRGB, one by chance for each.
 * @param {{ share: number, colors: number[] }} [options.rare] What share of them is of other colours.
 * @param {number} [options.sunk=0.55] The share of each facet's height that is in the ground.
 */
export function strewCrystals(
  sink,
  {
    shape,
    random,
    x: midX = 0,
    z: midZ = 0,
    wide = 6,
    each = 30,
    groundAt = () => 0,
    size = [0.03, 0.1],
    large = { share: 0.05, size: [0.14, 0.34] },
    colors = [0xe8dcc0, 0xf0ece0],
    rare = { share: 0, colors: [] },
    sunk = 0.55,
  },
) {
  const radius = wide / 2;
  for (let i = Math.round(radius * radius * each); i > 0; i--) {
    const angle = random() * TAU,
      out = Math.sqrt(random()) * radius,
      [x, z] = [midX + Math.cos(angle) * out, midZ + Math.sin(angle) * out],
      [least, most] = random() < large.share ? large.size : size,
      across = least + random() * (most - least),
      high = across * (0.22 + random() * 0.18),
      kin = random() < rare.share ? rare.colors : colors;
    if (random() > 0.3 + 0.7 * sstep(radius, radius * 0.55, out)) continue;
    const at = TRS(
      ...[x, groundAt(x, z) - high * sunk, z, across * (0.7 + random() * 0.6), high, across * (0.6 + random() * 0.5)],
      ...[random() * TAU, (random() - 0.5) * 0.3, (random() - 0.5) * 0.3],
    );
    sink.add(shape, C(pickR(random, kin), 0.12, random), at);
  }
}
