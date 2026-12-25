/**
 * Ordinary houses that stand by themselves, each where its row says: an inn on its square, a manor within its walls, the towers of a hall. Each is
 * told to the town twice, as the spec of the house kit that is built in detail near by, and as the few blocks it is from afar.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { standHouses } from 'roamwright/geometry/towns/single-houses.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const town = { add: (shape, x, y, z) => `${shape} at ${x}, ${y}, ${z}` }; // createSettlementTown gives one
 * const quarter = { add: (spec, blocks) => console.log(spec.form, blocks) }; // createQuarterStream gives one
 * standHouses({ houses, quarter, town }, { x: 120, y: 4, z: -30 }, [
 *   { form: 'gable', wide: 12, deep: 9, high: 7, rise: 4, across: true, wall: 0xc79f66, roof: 0x7c3d2b, seed: 1 },
 *   { form: 'round', x: 10, z: 4, wide: 9, deep: 9, high: 12, rise: 6, wall: 0xa79b86, roof: 0x3f6e68, seed: 2 },
 * ]);
 * ```
 *
 * @level place
 * @need a few houses of a town set down one by one from a list, to be seen from near and from afar
 * @module
 */
import { C } from '../builder/primitives.js';
import { farPitched } from './town-pitched.js';

/**
 * A house of a list. What else the house kit reads in a spec (`n` storeys, `chim`, `noBal`, `litP`) may stand in it too.
 *
 * @typedef {object} SingleHouse
 * @property {string} [form='gable'] As the house kit has them: `gable`, `hip`, `flat`, `dome`, `tower`, `round`, or `body`, walls without a roof.
 * @property {number} [x=0] Metres from the place, and `z`; `up`, its floor over the ground there.
 * @property {number} [z=0]
 * @property {number} [up=0]
 * @property {number} [turn=0] Radians about the upright; at 0 its front looks to +z.
 * @property {boolean} [across=false] Whether its ridge runs along its front.
 * @property {number} wide Metres along its front; `deep`, from front to back; `high`, to its eaves; `rise`, its roof over them.
 * @property {number} deep
 * @property {number} high
 * @property {number} [rise]
 * @property {number} wall The colour of its walls, sRGB, and `roof`.
 * @property {number} roof
 * @property {string} [style] One of the kit's.
 * @property {number} seed Its tones, its windows, its lamplight.
 */

/**
 * The spec (its specification) of the house kit for a house of a list.
 *
 * @param {{ x: number, y: number, z: number }} place Where its list stands, on the ground.
 * @param {SingleHouse} row
 * @returns {object} As `createHouseKit` takes it: whole, and lit by its street.
 */
export function singleHouseSpec(place, { x = 0, z = 0, up = 0, turn = 0, across = false, wide, deep, high, wall, roof, ...more }) {
  const size = { w: wide, d: deep, h: high },
    stands = { x: place.x + x, y: place.y + up, z: place.z + z, rot: turn };
  return { form: 'gable', streetLit: 1, ruin: 1, ...more, ...size, ...stands, turn: across, col: C(wall), rc: C(roof) };
}

/**
 * Stands them on their place, in their order.
 *
 * @param {object} into
 * @param {object} into.houses The world's house kit (`createHouseKit`).
 * @param {{ add: (spec: object, blocks: Array) => void }} into.quarter Takes each spec with the blocks that stand for it far away.
 * @param {{ add: Function }} into.town Takes those blocks.
 * @param {{ x: number, y: number, z: number }} place
 * @param {SingleHouse[]} rows
 * @returns {object[]} Their specs.
 */
export function standHouses({ houses, quarter, town }, place, rows) {
  return rows.map(row => {
    const spec = singleHouseSpec(place, row);
    quarter.add(spec, farPitched(town, spec, spec, houses));
    return spec;
  });
}
