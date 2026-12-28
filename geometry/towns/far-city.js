/**
 * A whole city seen over water or across a valley: its great halls in full (`greatDomedHall`), each with the courts and tombs that belong to it,
 * and round them everything a far shore has (`buildFarShore`): dense quarters that keep off the halls, a wall, towers, smaller domes. Quarters
 * and walls may follow a shore instead of an outline of their own. Worker-safe: it gives arrays, for `kitMeshes` and `cityMesh`.
 *
 * ```js
 * import { buildFarCity } from 'roamwright/geometry/towns/far-city.js';
 *
 * const { halls, shore } = buildFarCity({
 *   halls: [{ x: 0, z: 1200, turn: Math.PI, dome: 24, high: 46, towers: [{ at: 'door', high: 40, wide: 3 }], around: [[70, 0, 40, 34]] }],
 *   things: [
 *     { kind: 'roofs', shore: [-600, 600], away: 28, outline: [[600, 1900], [-600, 1900]], heights: [5, 9], every: 12 },
 *     { kind: 'wall', shore: [-600, 600], away: 18, height: 9 },
 *   ],
 *   shoreAt: (x, z) => z - 800,
 *   out: () => 500,
 *   heightAt: (x, z) => Math.max(0, (z - 800) / 12),
 * });
 * ```
 *
 * @level whole
 * @need an old city over the water, with its great domes and thousands of roofs
 * @module
 */
import { Matrix4 } from 'three';
import { createUnitShapes } from '../builder/primitives.js';
import { shoreLine } from '../ground/shore-line.js';
import { buildFarShore } from './far-shore.js';
import { greatDomedHall } from './great-domed-hall.js';
import { finishedKitParts } from './house-kit-frame.js';
import { createHouseKit } from './house-kit.js';

const COURT_KEPT = 0.6, // of a court's length, and how many domes wide the ground is that houses leave to a hall
  HALL_KEPT = 1.35;

/**
 * What belongs to a hall: courts of small domed rooms and domed tombs, told from its middle as one stands in its door.
 *
 * @param {{ x: number, z: number, turn?: number, around?: number[][], tombs?: number[][] }} hall Its middle and the way its door looks (`turn`,
 *   radians); `around`, courts, `[aside, ahead, width, deep]`; `tombs`, `[aside, ahead, size, height]`; all metres.
 * @returns {import('./far-shore.js').FarThing[]} Rows for `buildFarShore`.
 */
export function thingsAround({ x, z, turn = 0, around = [], tombs = [] }) {
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)],
    at = (aside, ahead) => ({ x: x + aside * cos + ahead * sin, z: z - aside * sin + ahead * cos, turn });
  return [
    ...around.map(([aside, ahead, width, deep]) => ({ kind: 'cells', ...at(aside, ahead), width, deep })),
    ...tombs.map(([aside, ahead, size, height]) => ({ kind: 'domes', ...at(aside, ahead), size, height })),
  ];
}

// A thing told by a `shore` gets its line, or its outline's first side: a quarter begins there, or lies between two lines beside the water.
function alongShore({ shore, away = 0, until, ...thing }, { shoreAt, out, isNorth }) {
  if (!shore) return thing;
  if (!shoreAt || !out) throw new TypeError('buildFarCity: a thing with a `shore` needs `shoreAt` and `out`');
  const beside = metres => shoreLine({ shoreAt, span: shore, away: metres, out, isNorth });
  // a wall's teeth stand on the right of its line, and look over the water
  if (thing.kind === 'wall') return { ...thing, line: isNorth ? beside(away) : beside(away).reverse() };
  return { ...thing, outline: [...beside(away), ...(until === undefined ? [] : beside(until).reverse()), ...(thing.outline ?? [])] };
}

/**
 * Builds it.
 *
 * @param {object} options
 * @param {object[]} [options.halls=[]] The great ones: what `greatDomedHall` takes, with `x`, `z` and `turn`, and what `thingsAround` takes.
 * @param {import('./far-shore.js').FarThing[]} [options.things=[]] The rest, as `buildFarShore` takes it. One of kind `roofs` or `wall` may tell a
 *   `shore`, `[from, to]` in metres to the east, with `away`, metres from the water, in place of its line; `roofs` with `until` lie between the two distances.
 * @param {object} [options.houses={}] What every quarter is unless it says another: `walls`, `tiles`, `heights` and so on.
 * @param {(x: number, z: number) => number} [options.heightAt] The ground's height, metres; level at 0 if not given.
 * @param {(x: number, z: number) => number} [options.shoreAt] Metres from the water's edge, less than 0 on the water.
 * @param {(x: number) => number} [options.out] A place on the water at an `x`, from where the shore is looked for ({@link shoreLine}).
 * @param {boolean} [options.isNorth=false] The city lies to the north of its water.
 * @param {number[][]} [options.clear=[]] Where no house stands besides, `[x, z, metres]`.
 * @param {string} [options.stuff='wall'] What the halls are built of, a stuff of the house kit.
 * @param {number} [options.sunk=12] How far the halls' walls go into sloping ground, metres.
 * @param {number} [options.seed=0]
 * @returns {{ halls: object[], shore: object }} The halls' arrays by what they are made of, for `kitMeshes`; the rest, for `cityMesh`.
 */
export function buildFarCity({
  halls = [],
  things = [],
  houses = {},
  heightAt = () => 0,
  shoreAt,
  out,
  isNorth = false,
  clear = [],
  stuff = 'wall',
  sunk = 12,
  seed = 0,
}) {
  const kits = createHouseKit({ shapes: createUnitShapes() }),
    kit = kits.kitNew(),
    site = kits.site({ ...kit, groundAt: heightAt }, { seed });
  for (const { x, z, turn = 0, around: _, tombs: __, ...words } of halls) {
    const at = new Matrix4().makeRotationY(turn).setPosition(x, heightAt(x, z), z);
    greatDomedHall(site, { seed, detail: 1, sunk, stuff, solid: false, ...words, at });
  }
  const rows = things.map(thing => alongShore(thing.kind === 'roofs' ? { ...houses, ...thing } : thing, { shoreAt, out, isNorth }));
  return {
    halls: finishedKitParts(kit),
    shore: buildFarShore({
      things: [...halls.flatMap(thingsAround), ...rows],
      heightAt,
      clear: [...halls.map(({ x, z, dome, court = 0 }) => [x, z, dome * HALL_KEPT + court * COURT_KEPT]), ...clear],
      seed,
    }),
  };
}
