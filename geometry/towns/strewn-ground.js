/**
 * What lies and grows wild on open ground about a town, a farm or a ruin: loose stones, many small and few large, brush by the patch, and what people have let
 * fall there: straw, a sherd, a chip of wood. The ways across
 * it and whatever else is told stay free. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { strewGround } from 'roamwright/geometry/towns/strewn-ground.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const kit = houses.kitNew();
 * strewGround(() => houses.site(kit, { seed: 2 }), {
 *   groundAt: (x, z) => x / 20,
 *   stones: { count: 40, size: [0.2, 1.4], area: [-40, -40, 40, 40] },
 *   litter: [{ thing: 'straw', count: 12, area: [-6, -6, 6, 6], words: { wide: 1.4 } }],
 *   brush: [{ at: [10, 5], wide: 20, deep: 12, grows: ['bramble', 'thistle'], count: 30, size: 0.8 }], // on a site that has `plant`
 *   but: (x, z) => Math.abs(z) < 3, // the road
 * });
 * ```
 *
 * @level place
 * @need loose stones and bushes on a slope, a pasture or waste ground
 * @cost some 350 triangles a stone
 * @module
 */
import { Matrix4 } from 'three';
import { scatteredPlaces } from '../ground/scattered-places.js';
import { standOnGround } from '../props/on-ground.js';
import { grownPlants } from './garden-parts.js';

const FLAT = 3, // one stone in so many is a slab
  SUNK = 0.12, // of its breadth, how deep a stone lies in the earth
  HIGH = 0.5; // of its breadth; they are drawn in `cloth`, a plain rough stuff, for a wall's would show its joints on them

/**
 * @param {(x: number, z: number) => object} siteAt The house kit's site for a place.
 * @param {object} options
 * @param {(x: number, z: number) => number} options.groundAt The ground's height, metres.
 * @param {{ count: number, size?: [number, number], area?: number[], round?: object, beside?: object }} [options.stones] How many are drawn, how broad the
 *   least and the greatest are (0.25 to 1.1 m), and where, as `scatteredPlaces` takes it.
 * @param {{ thing: string, count: number, words?: object, area?: number[], round?: object, beside?: object }[]} [options.litter=[]] Things of `THINGS` strewn flat, by their
 *   names with what they are told, and where, as `scatteredPlaces` takes it.
 * @param {{ at: [number, number], wide: number, deep?: number, grows: string[], count: number, size?: number }[]} [options.brush=[]] The patches, each its
 *   middle and the words of `grownPlants`.
 * @param {(x: number, z: number) => boolean} [options.but] Where no stone lies.
 * @param {(x: number, z: number) => boolean} [options.bare] Where nothing grows, though a patch reaches there: paving, a trodden way.
 * @param {number} [options.detail=1] How finely the stones are made: 0 beside a path.
 * @param {number} [options.seed=1]
 */
export function strewGround(siteAt, { groundAt, stones, litter = [], brush = [], but, bare, detail = 1, seed = 1 }) {
  if (stones) {
    const { size: [least, most] = [0.25, 1.1], ...where } = stones;
    for (const { x, z, turn, share, seed: own } of scatteredPlaces({ ...where, but, seed })) {
      const wide = least + (most - least) * share ** 3;
      standOnGround(siteAt(x, z), own % FLAT ? 'boulder' : 'slab', { x, y: groundAt(x, z) - wide * SUNK, z, yaw: turn, wide, high: wide * HIGH, stuff: 'cloth', seed: own, detail }); // prettier-ignore
    }
  }
  litter.forEach(({ thing, words, ...where }, i) => {
    for (const { x, z, turn, seed: own } of scatteredPlaces({ ...where, but, seed: seed + i * 13 + 1 }))
      standOnGround(siteAt(x, z), thing, { x, y: groundAt(x, z), z, yaw: turn, shade: false, seed: own, ...words });
  });
  brush.forEach(({ at: [x, z], ...patch }, i) => {
    const site = siteAt(x, z),
      plant = (name, color, matrix) => {
        const { 12: aside, 14: ahead } = matrix.elements;
        if (!bare(x + aside, z + ahead)) site.plant(name, color, matrix);
      };
    grownPlants(bare && site.plant ? Object.create(site, { plant: { value: plant } }) : site, { at: new Matrix4().makeTranslation(x, groundAt(x, z), z), onGround: true, seed: seed + i, ...patch }); // prettier-ignore
  });
}
