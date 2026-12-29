/**
 * The houses of a town of today as they stop who flies: their walls up to the eaves, and over them every slope, chimney, parapet, dormer and tank as one plain shape, told by the same roof builders
 * that draw them. A dozen shapes to a house, no triangle among them. Worker-safe.
 *
 * ```js
 * import { addHouses } from 'roamwright/motion/solids/house-solids.js';
 * import { createSpaces } from 'roamwright/motion/solids/spaces.js';
 * import { standingHouse } from 'roamwright/geometry/towns/city-solids.js';
 *
 * const spaces = createSpaces({ id: 'town', flyable: true, ground: () => 0, bound: 200 }),
 *   footprint = [[0, 0], [12, 0], [12, -14], [0, -14]],
 *   house = { footprint, height: 13, seed: 7, style: { like: 'apartment', roof: 'hip' } };
 * addHouses(spaces, [standingHouse(house)]); // worked out when somebody first comes near; `solidsOfHouse(house)` tells it at once
 * console.log(spaces.overhead.ground(6, -7, 40) > 13); // true: the ridge, over the walls
 * ```
 *
 * @level whole
 * @need the pitched roofs and chimneys of a town that nobody flies through
 * @module
 */
import { CityFaces } from '../builder/city-surface.js';
import { houseWork, roofTier } from './city-building.js';
import { LEVEL } from './city-window.js';

const LEAST = 0.2, // metres: what is thinner both ways on the plan is a rail or a wire, which stops nobody
  ROUND = 8; // sides of a shape for what is round

/** Takes what a roof builder lays, and keeps of it the blocks and drums alone, as shapes for `solidUnder`. */
class RoofBlocks extends CityFaces {
  /** @param {(shape: object) => void} stands Told of each. */
  constructor(stands) {
    super();
    this.stands = stands;
  }

  /** Nothing of a face is kept: what lies under a slope is told by who lays it. */
  face() {}

  /** Nor of an upright one. */
  panel() {}

  /**
   * A block, whole.
   * @param {number[]} across Its left and right. @param {number[]} up Its foot and top. @param {number[]} deep Its back and front.
   */
  slab([u0, u1], [v0, v1], [rear, front]) {
    if (v1 <= v0 || Math.max(u1 - u0, front - rear) < LEAST) return;
    const corners = [
      [u0, rear],
      [u1, rear],
      [u1, front],
      [u0, front],
    ].map(([u, out]) => this.point(u, 0, out));
    this.stands({ points: corners.map(([x, , z]) => [x, z]), y0: corners[0][1] + v0, y1: corners[0][1] + v1 });
  }

  /**
   * A drum, as wide as its broader end.
   * @param {number[]} foot The middle of its foot. @param {number} height How high. @param {number[]} radii At its foot and at its top.
   */
  drum([u, v, out], height, radii) {
    const radius = Math.max(...radii);
    if (radius * 2 < LEAST) return;
    const [x, y, z] = this.point(u, v, out),
      points = Array.from({ length: ROUND }, (_, i) => {
        const angle = (i / ROUND) * Math.PI * 2;
        return [x + Math.sin(angle) * radius, z + Math.cos(angle) * radius];
      });
    this.stands({ points, y0: y, y1: y + height });
  }
}

/**
 * What of a house stops a flyer.
 *
 * @param {import('./city-building.js').HouseSpec} spec The house, as `buildHouse` takes it.
 * @param {object} [options]
 * @param {number} [options.sunk=6] Metres its walls go on under its foot, for a street that falls along them.
 * @param {Object<string, import('./city-styles.js').CityStyle>} [options.styles] The ways of building to choose from, if not the engine's.
 * @returns {{ points: number[][], y0: number, y1: number, over: object[] }[]} Its parts one over another, for `addHouses`: the outline of each, the foot and the top of its walls in the world, and
 *   `over`: what stands on them, for `solidUnder`.
 */
export function solidsOfHouse(spec, { sunk = 6, styles } = {}) {
  let over = [],
    ends = 0;
  const { y = 0 } = spec,
    stands = shape => over.push(shape),
    blocks = new RoofBlocks(stands),
    { tiers, workOf } = houseWork(spec, { level: LEVEL.far, styles, walls: blocks, glass: new RoofBlocks(() => {}) });
  return tiers.map((tier, i) => {
    over = [];
    ends = y + tier.top;
    if (!tier.joined)
      roofTier({ ...workOf(tier), stands, endsAt: height => (ends = height) }, tier, { house: spec, isLast: i === tiers.length - 1 });
    return { points: tier.outline, y0: y + tier.foot - (tier.foot ? 0 : sunk), y1: ends, over };
  });
}

const REACH = { over: 14, wide: 1.8 }; // metres a roof may stand over its walls, and as many times half as wide as the house besides: the steepest crown

/**
 * A house for `addHouses` that is worked out only when somebody first comes near it: a town has thousands, and a visit sees the roofs of a few.
 *
 * @param {import('./city-building.js').HouseSpec} spec The house, as `buildHouse` takes it.
 * @param {object} [options]
 * @param {number} [options.sunk=6] Metres its walls go on under its foot, for a street that falls along them.
 * @param {Object<string, import('./city-styles.js').CityStyle>} [options.styles] The ways of building to choose from, if not the engine's.
 * @returns {{ bounds: { x: number, y: number, z: number, r: number }, parts: () => object[] }} A ball round it, and what gives its parts.
 */
export function standingHouse(spec, { sunk = 6, styles } = {}) {
  const { footprint, height, y = 0 } = spec,
    [x, z] = [0, 1].map(axis => (Math.min(...footprint.map(p => p[axis])) + Math.max(...footprint.map(p => p[axis]))) / 2),
    wide = Math.max(...footprint.map(p => Math.hypot(p[0] - x, p[1] - z))),
    [low, high] = [y - sunk, y + height + REACH.over + wide * REACH.wide];
  return {
    bounds: { x, y: (low + high) / 2, z, r: Math.hypot(wide + 1, (high - low) / 2) },
    parts: () => solidsOfHouse(spec, { sunk, styles }),
  };
}
