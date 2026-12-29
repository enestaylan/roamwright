/**
 * The building maker for an old town: a building of a map (`planMapBuildings`) as specs of the house kit, a spec to each block of its
 * plan, and those specs stood in a settlement, plain from afar and built in detail near by.
 *
 * ```js
 * const heights = { values: new Float32Array(256).fill(4), columns: 16, rows: 16, x0: -300, z0: -300, spacing: 40 },
 *   footprints = [{ outline: [[0, 0], [12, 0], [12, 9], [0, 9]], height: 8 }];
 * const { data } = mendMapData({ heights, footprints, streets: [{ kind: 'main', line: [[-60, -6], [60, -6]] }] });
 * const place = createMapGround({ data, noise: createNoise(2) });
 * const [house] = planMapBuildings({ footprints: data.footprints, place });
 * const specs = createOldHouses(OLD_TOWN_LOOK)(house, place); // for the house kit
 * ```
 *
 * @level place
 * @need a real old town of stone and tiled houses, from its map
 * @module
 */

import { mulberry32, pickR } from '../../math/numbers/random.js';
import { SRGB2LIN } from '../../math/numbers/color.js';
import { clamp, sstep } from '../../math/numbers/scalar.js';
import { farPitched } from '../towns/town-pitched.js';

/**
 * The look of an old town's houses. A world gives its own for the stone, the render and the roofs of its country.
 * @typedef {object} OldTownLook
 * @property {number[]} walls - Render colours of the houses, sRGB hex.
 * @property {number[]} stone - Wall colours of what is built of stone.
 * @property {number[]} roofs - Roof colours.
 * @property {number} hip - The share of houses with a hipped roof, 0 to 1.
 * @property {number} chimney - The share with a chimney.
 * @property {number} steep - How high a roof rises, as a share of the span it covers.
 * @property {string} house - The house kit's style (`styles` of `createHouseKit`) of a house,
 * @property {string} hall - and of a church, a hall or a warehouse.
 */
/** The default {@link OldTownLook}: limewashed render, grey stone, weathered tile and slate. */
export const OLD_TOWN_LOOK = Object.freeze({
  walls: [0xd8cbb0, 0xcdbb98, 0xe1d8c2, 0xc4b08c, 0xd2c3ae, 0xbfae98],
  stone: [0x9f9888, 0xa8a090, 0x938c7e],
  roofs: [0x8a5542, 0x7c4c3c, 0x94624a, 0x6d5247, 0x62666a],
  hip: 0.16,
  chimney: 0.7,
  steep: 0.46,
  house: 'house',
  hall: 'hall',
});

/** The words of map data for a building with a tower at its front, and for one that is a great plain hall. */
const CHURCHES = new Set(['church', 'chapel', 'cathedral', 'temple', 'monastery']),
  HALLS = new Set(['warehouse', 'barn', 'townhall', 'hall', 'granary', 'boathouse', 'market', 'civic', 'public', 'industrial']);
const GREATEST_RISE = 6.5; // metres a roof rises at the most, however wide the house
const linear = hex => [hex >> 16, (hex >> 8) & 255, hex & 255].map(channel => SRGB2LIN[channel]);

/**
 * Makes the building maker of an old town, for `raiseMapBuildings`.
 * @param {Partial<OldTownLook>} [look] - Changes to {@link OLD_TOWN_LOOK}.
 * @returns {(building: import('./map-buildings.js').MapBuilding) => object[]} Gives a building's specs for the house kit (`genHouse` of
 *   `createHouseKit`): plain numbers and names, so a worker can build them. The greatest block carries the building's height,
 *   its wings stand lower; a church has a tower over its door.
 */
export function createOldHouses(look = {}) {
  const town = { ...OLD_TOWN_LOOK, ...look };
  return function oldHouse(building) {
    const random = mulberry32(building.seed),
      church = CHURCHES.has(building.kind),
      hall = church || HALLS.has(building.kind),
      wall = linear(pickR(random, hall ? town.stone : town.walls)),
      roof = linear(pickR(random, town.roofs)),
      hipped = random() < town.hip,
      chimney = !hall && building.area > 28 && random() < town.chimney;
    const specs = building.blocks.map((block, i) => {
      const lower = i === 0 ? 1 : building.storeys > 1 ? (building.storeys - 1) / building.storeys : 0.86,
        height = building.height * lower,
        turn = church ? false : block.w > block.d * (0.8 + 0.4 * random()), // the ridge runs along the longer side, near enough
        span = turn ? block.d : block.w,
        length = turn ? block.w : block.d;
      const spec = {
        x: block.x,
        y: building.floor,
        z: block.z,
        w: block.w,
        d: block.d,
        h: height,
        n: hall ? Math.max(1, Math.round(height / 4)) : Math.max(1, Math.round(building.storeys * lower)),
        rot: block.rot,
        style: hall ? town.hall : town.house,
        form: hipped && !hall && length < span * 1.8 ? 'hip' : 'gable',
        pitched: true,
        turn,
        rise: clamp(span * town.steep * (0.92 + 0.16 * random()), 1.2, GREATEST_RISE),
        chim: chimney && i === 0,
        chimAt: [0, 0],
        col: wall,
        rc: roof,
        party: block.party,
        found: building.found,
        seed: building.seed + i,
        streetLit: building.toStreet < 12 ? 1 : 0,
        ruin: 1,
      };
      if (spec.chim) {
        // by the ridge, near one end of it
        const along = (random() < 0.5 ? -1 : 1) * length * 0.3;
        spec.chimAt = turn ? [along, span * 0.1] : [span * 0.1, along];
      }
      if (hall) Object.assign(spec, { shop: false, noBal: true, skip: 0.45, center: true });
      return spec;
    });
    if (church) raiseTower(specs, building);
    return specs;
  };
}

// The nave gives up its front end to a tower, as wide as looks right for it.
function raiseTower(specs, building) {
  const [nave] = specs,
    side = clamp(nave.w * 0.72, 3.5, 9);
  if (nave.d < side * 1.8) return;
  const ahead = [Math.sin(nave.rot), Math.cos(nave.rot)],
    tower = {
      ...nave,
      // the kit's tower fills four fifths of its spec's ground
      w: side / 0.8,
      d: side / 0.8,
      x: nave.x + ahead[0] * (nave.d / 2 - side / 2),
      z: nave.z + ahead[1] * (nave.d / 2 - side / 2),
      h: nave.h + nave.rise + side * 0.5,
      n: 3 + Math.round(sstep(6, 14, nave.h) * 2),
      form: 'tower',
      rise: side * 1.1,
      party: [nave.h, 0, 0],
      skip: 0.6,
      seed: building.seed + 91,
    };
  nave.x -= ahead[0] * side * 0.45;
  nave.z -= ahead[1] * side * 0.45;
  nave.d -= side * 0.9;
  specs.push(tower);
}

/**
 * Stand houses in a settlement: each as plain blocks for the distance, and its spec for the stream that builds it near the viewer.
 * @param {object[]} specs - The house kit's specs ({@link createOldHouses}).
 * @param {object} settlement
 * @param {{ add: Function }} settlement.town - The settlement's far version (`createTowns`' `Town`).
 * @param {{ add: (spec: object, ids: Array) => void }} settlement.quarter - Its detail near by (`createQuarterStream`'s `Quarter`).
 * @param {ReturnType<typeof import('../towns/house-kit.js').createHouseKit>} settlement.houseKit - The house kit that builds them near.
 * @param {(x: number, z: number, halfX: number, halfZ: number, rot: number) => void} [settlement.addBox] - Told of each block, for
 *   what walkers may not pass.
 */
export function standOldHouses(specs, { town, quarter, houseKit, addBox = () => {} }) {
  for (const spec of specs) {
    quarter.add(spec, farPitched(town, spec, spec, houseKit));
    const { wide, deep } = houseKit.footprint(spec);
    addBox(spec.x, spec.z, wide / 2, deep / 2, spec.rot);
  }
}
