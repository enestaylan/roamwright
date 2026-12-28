/**
 * A low heap of heads struck from their bodies, as a conqueror or an executioner leaves one: most lie face up or on a cheek, their faces turned out
 * of the heap. Their eyes are told, for irises that follow whoever goes by (`createWatchingEyes`, rendering/people/watching-eyes.js).
 *
 * ```js
 * import { GeometryBuilder, createUnitShapes } from 'roamwright';
 * import { headHeap } from 'roamwright/geometry/props/head-heap.js';
 *
 * const builder = new GeometryBuilder();
 * const eyes = headHeap(builder, createUnitShapes(), { count: 64, wide: 1.3, looks: [{ skin: 0x1f1c1c, braids: 6 }, { skin: 0x9a7a62 }] });
 * console.log(eyes.length); // 128
 * ```
 *
 * @level part
 * @need a heap of severed heads, on a deck, before a gate or at a gallows' foot
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { severedHead } from './remains.js';

/**
 * Heaps them.
 *
 * @param {{ add: Function }} sink A geometry builder.
 * @param {object} shapes `createUnitShapes()`.
 * @param {object} [heap] Metres and radians.
 * @param {number} [heap.count=20]
 * @param {number} [heap.x=0] Its middle on what it lies on.
 * @param {number} [heap.y=0]
 * @param {number} [heap.z=0]
 * @param {number} [heap.wide=0.8] How far it reaches along x, from its middle.
 * @param {number} [heap.deep=heap.wide] And along z.
 * @param {number} [heap.high=0.4] How high it stands in the middle.
 * @param {number} [heap.size=1] Each head beside a grown man's.
 * @param {object[]} [heap.looks=[{}]] What the heads are told, one after another (`severedHead`).
 * @param {number} [heap.seed=1]
 * @returns {{ centre: number[], forward: number[], radius: number }[]} Their eyes, in the sink's frame.
 */
export function headHeap(
  sink,
  shapes,
  { count = 20, x = 0, y = 0, z = 0, wide = 0.8, deep = wide, high = 0.4, size = 1, looks = [{}], seed = 1 } = {},
) {
  const random = mulberry32(seed),
    eyes = [];
  for (let i = 0; i < count; i++) {
    const around = random() * TAU,
      out = Math.sqrt(random()),
      at = {
        x: x + Math.cos(around) * out * wide,
        y: y + 0.02 + (1 - out) * high + random() * 0.06,
        z: z + Math.sin(around) * out * deep,
        yaw: Math.atan2(Math.cos(around), Math.sin(around)) + (random() - 0.5) * 1.4,
        pitch: -0.5 - random() * 0.9,
        roll: (random() - 0.5) * 1.2,
        scale: size,
      };
    eyes.push(...severedHead(sink, shapes, at, { random, ...looks[i % looks.length] }));
  }
  return eyes;
}
