/**
 * A world's props in one call: the furniture of camps, markets, streets, quays, farms, roads, graveyards and battlefields,
 * bound to the world's unit shapes, noise, hash, sculptor and horse, and to the frame and palette of its house kit, so that every prop
 * is built into the kit's builders like a house. Worker-safe: a worker's builders reach the same props.
 * What turns, lifts or throws is a machine (geometry/machines/).
 *
 * ```js
 * const shapes = createUnitShapes(),
 *   { vnoise } = createNoise(5),
 *   houseKit = createHouseKit({ shapes }),
 *   props = createProps({ houseKit, shapes, vnoise, hash: createHash(5) });
 * props.haycock; // each builds into a house kit's builders: its own comment says what it takes
 * ```
 *
 * @level place
 * @need everything that stands about a camp, a market, a quay, a farm or a road, from one call
 * @module
 */

import { createSculptor } from '../shapes/sculpt.js';
import { createBattlefieldProps } from './prop-battlefield.js';
import { createCampProps } from './prop-camp.js';
import { createDoorProps } from './prop-door.js';
import { createHarbourProps } from './prop-harbour.js';
import { createHaycock } from './prop-haycock.js';
import { sackLying, sackStanding } from './prop-sacks.js';
import { createSheaf } from './prop-sheaf.js';
import { createStreetProps } from './prop-street.js';
import { createTentProps } from './prop-tents.js';
import { createTombProps } from './prop-tombs.js';
import { createTradeProps } from './prop-trade.js';
import { createVehicleProps } from './prop-vehicles.js';

/**
 * Every prop builder, bound to one world.
 * @param {object} o
 * @param {object} o.houseKit - The world's house kit (`createHouseKit`): its frame (`kitPush`, `kitPop`), gable and palette.
 * @param {object} o.shapes - The unit shapes (`createUnitShapes`).
 * @param {Function} o.vnoise - Seeded value noise (`createNoise`).
 * @param {Function} o.hash - The world's hash (`createHash`).
 * @param {Function} [o.loft] - The sculptor's loft (`createSculptor`); a plain sculptor's if not given.
 * @param {number} [o.crank] - The height of a well's windlass, metres.
 * @param {Function} [o.onStall] - Called as each market stall is begun (`createTradeProps`).
 * @param {import('../../runtime/kinds/kinds.js').KindList} [o.list] - The world's own list of kinds, where a page has more than one world.
 * @returns {object} The builders of `createTradeProps`, `createTentProps`, `createCampProps`, `createVehicleProps`,
 * `createStreetProps`, `createHarbourProps`, `createDoorProps`, `createTombProps` and `createBattlefieldProps`, with `sheaf`, `haycock`, `sackLying` and `sackStanding`.
 */
export function createProps({ houseKit, shapes, vnoise, hash, loft = createSculptor().loft, crank, onStall, list }) {
  const { kitPush, kitPop, kitGable, palette } = houseKit,
    common = { shapes, kitPush, kitPop, palette },
    { sheaf } = createSheaf({ vnoise, loft }),
    { haycock } = createHaycock({ loft }),
    trade = createTradeProps({ ...common, onStall }),
    { propBarrel, propCrates } = trade;
  return {
    sackLying,
    sackStanding,
    sheaf,
    haycock,
    ...trade,
    ...createTentProps({ ...common, propCrates, propBarrel }),
    ...createCampProps({ shapes, palette, haycock }),
    ...createVehicleProps({ kitPush, kitPop, palette, propCrates, propBarrel, sheaf, list }),
    ...createStreetProps({ shapes, kitGable, palette, crank }),
    ...createHarbourProps({ shapes }),
    ...createDoorProps({ shapes, hash }),
    ...createTombProps({ shapes }),
    ...createBattlefieldProps({ shapes, loft }),
  };
}
