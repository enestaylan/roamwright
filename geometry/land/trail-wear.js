/**
 * How far the ground holds a foot trail's tread: it shows on earth and fades out on bare rock, in a bog's peat and at the water's edge.
 *
 * ```js
 * import { createTrailWear } from 'roamwright/geometry/land/trail-wear.js';
 *
 * const wear = createTrailWear({ groundAt: (x, z) => x * 0.1, depthAt: () => -20 });
 * wear(4, 9); // 1: a gentle dry slope holds it
 * ```
 *
 * @level part
 * @need a footpath that fades on rock, in a bog and at the water
 * @module
 */
import { sstep } from '../../math/numbers/scalar.js';
import { ellipticalCover } from './land-clearings.js';

/** Where the ground holds no tread, for {@link createTrailWear}. */
export const TRAIL_WEAR = Object.freeze({
  /** The slopes, metres up to a metre along, over which a tread fades out as the soil gives way to bare rock; and across how many metres it is told. */
  steep: Object.freeze([0.75, 1.2]),
  across: 3,
  /** How much of it a bog's peat swallows, 0 to 1, and the shares of the bog's radii within which it does so in full and beyond which not at all. */
  bog: 0.8,
  bogEdge: Object.freeze([0.7, 1.15]),
  /** The water's depths, metres, over which it fades out at the edge: under nought the ground is dry. */
  wet: Object.freeze([-0.8, -0.15]),
});

/**
 * How far the ground of a land holds a foot trail's tread: it fades out on bare rock, where the ground is steep, in a bog's peat and at the water's
 * edge.
 *
 * @param {object} land
 * @param {(x: number, z: number) => number} land.groundAt The ground's height, metres.
 * @param {(x: number, z: number) => number} land.depthAt How deep the water stands there, metres; under nought on dry ground.
 * @param {object[]} [land.bogs=[]] Its bogs, as `ellipticalCover` (land-clearings.js) takes them.
 * @param {Partial<typeof TRAIL_WEAR>} [shape] Changes to {@link TRAIL_WEAR}.
 * @returns {(x: number, z: number) => number} 0 to 1, as a road's ribbon takes it (`wear`).
 */
export function createTrailWear({ groundAt, depthAt, bogs = [] }, shape = {}) {
  const { steep, across, bog, bogEdge, wet } = { ...TRAIL_WEAR, ...shape },
    half = across / 2;
  return (x, z) => {
    const slope = Math.hypot(groundAt(x + half, z) - groundAt(x - half, z), groundAt(x, z + half) - groundAt(x, z - half)) / across,
      peat = bogs.length ? ellipticalCover(bogs, x, z, ...bogEdge) : 0;
    return (1 - sstep(steep[0], steep[1], slope)) * (1 - bog * peat) * (1 - sstep(wet[0], wet[1], depthAt(x, z)));
  };
}
