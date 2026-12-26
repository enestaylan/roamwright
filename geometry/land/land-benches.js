/**
 * A land's benches and mesas from its data: the tableland they raise over its sheet (`mountain-climate.js`), their rims worn in and out
 * by the weather, and the walls beside its places and roads left as they were drawn. Their rock faces are `land-cliffs.js`'s.
 *
 * ```js
 * import { createLandBenches } from 'roamwright/geometry/land/land-benches.js';
 * import { createNoise } from 'roamwright/math/numbers/noise.js';
 *
 * const benches = createLandBenches({ noise: createNoise(7) }),
 *   mesa = { outline: [[-300, -200], [300, -200], [300, 200], [-300, 200]], height: 60, apron: 80, lip: 14 },
 *   sheet = { x0: -1024, z0: -1024, spacing: 8, stride: 257 };
 * const heightAt = benches.tableland({ benches: [mesa] }, sheet);
 * heightAt(0, 0); // 60 on its top
 * ```
 *
 * @level part
 * @need mesas and benches of level rock over a plain, their rims worn and their walls clear of roads
 * @module
 */
import { createClearings } from './land-clearings.js';
import { createHeldWander } from './coast-wander.js';
import { createTableland } from './mountain-climate.js';

/** The figures of {@link createLandBenches}. */
export const LAND_BENCHES = Object.freeze({
  /** Metres weather has worn a rim in or out at the most, across which metres, and the seed of it. */
  worn: Object.freeze({ most: 12, long: 250, seed: 793 }),
  /** Points of the sheet to one of the grid their outlines are worked out on. */
  coarse: 8,
  /** Metres about a land's places and its roads where a wall stands as it was drawn, over which it comes to be worked, and the points of a road's line from one to the next that is asked. */
  drawn: Object.freeze({ place: 30, road: 24, fade: 60, every: 4 }),
});

/**
 * Makes the benches of a world's lands.
 * @param {object} options
 * @param {{ fbm: Function, vnoise: Function }} options.noise - The world's seeded noise (`createNoise`).
 * @param {Partial<typeof LAND_BENCHES>} [options.shape] - Changes to {@link LAND_BENCHES}.
 * @returns {{ wornAt: (land: { benchWander?: object }) => (x: number, z: number) => number,
 *   tableland: (land: { benches: object[], benchFine?: number, benchWander?: object, places?: Record<string, { x: number, z: number }>, roads?: { fine?: number[][] }[] }, sheet: { x0: number, z0: number, spacing: number, stride: number }, baked?: boolean) => ReturnType<typeof createTableland> }}
 *   `wornAt` makes what says how many metres weather has worn a land's rims in or out, in spurs and coves besides where it names a
 *   `benchWander` (`createHeldWander`). `tableland` makes the height of its benches over its sheet, outlined `benchFine` times finer than
 *   {@link LAND_BENCHES} says; `baked` over the sheet for a bake of all its rows, or asked of the outlines for a few places.
 */
export function createLandBenches({ noise, shape = {} }) {
  const { fbm, vnoise } = noise,
    { worn, coarse, drawn } = { ...LAND_BENCHES, ...shape },
    asDrawn = createClearings({ fade: drawn.fade }),
    wornRim = (x, z) => 2 * worn.most * (fbm(x / worn.long, z / worn.long, 3, worn.seed) - 0.5);
  function wornAt({ benchWander }) {
    const spurs = benchWander && createHeldWander({ noise, ...benchWander });
    return spurs ? (x, z) => wornRim(x, z) + spurs(x, z) : wornRim;
  }
  function tableland(land, { x0, z0, spacing, stride }, baked = true) {
    const { benches, benchFine: fine = 1, places = {}, roads = [] } = land;
    asDrawn.set([
      ...Object.values(places).map(({ x, z }) => [x, z, drawn.place]),
      ...roads.flatMap(({ fine: line = [] }) => line.filter((_, i) => i % drawn.every === 0).map(([x, z]) => [x, z, drawn.road])),
    ]);
    const frame = { x: x0, z: z0, spacing: (coarse * spacing) / fine, points: ((stride - 1) / coarse) * fine + 1 };
    return createTableland(benches, frame, wornAt(land), { baked, vnoise, free: asDrawn.clearOf });
  }
  return { wornAt, tableland };
}
