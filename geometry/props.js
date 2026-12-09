// A world's props in one call: the furniture of camps, markets, streets, quays, farms, roads, graveyards, battlefields and
// sieges, bound to the world's unit shapes, noise, hash, sculptor and horse, and to the frame and palette of its house kit, so
// that every prop is built into the kit's builders like a house. Worker-safe: a worker's builders reach the same props.
import { createSculptor } from './sculpt.js';
import { createBattlefieldProps } from './prop-battlefield.js';
import { createCampProps } from './prop-camp.js';
import { createDoorProps } from './prop-door.js';
import { createHarbourProps } from './prop-harbour.js';
import { createHaycock } from './prop-haycock.js';
import { sackLying, sackStanding } from './prop-sacks.js';
import { createSheaf } from './prop-sheaf.js';
import { createSiegeProps } from './prop-siege.js';
import { createStreetProps } from './prop-street.js';
import { createTentProps } from './prop-tents.js';
import { createTombProps } from './prop-tombs.js';
import { createTradeProps } from './prop-trade.js';
import { CART_WHEELS, WAGON_WHEELS, createVehicleProps } from './prop-vehicles.js';

/**
 * Every prop builder, bound to one world.
 * @param {object} o
 * @param {object} o.houseKit - The world's house kit (`createHouseKit`): its frame (`kitPush`, `kitPop`), gable and palette.
 * @param {object} o.shapes - The unit shapes (`createUnitShapes`).
 * @param {Function} o.vnoise - Seeded value noise (`createNoise`).
 * @param {Function} o.hash - The world's hash (`createHash`).
 * @param {Function} [o.loft] - The sculptor's loft (`createSculptor`); a plain sculptor's if not given.
 * @param {Function} [o.horse] - A still horse cast into a builder, (builder, x, y, z, yaw, colour, R, graze, lying); the
 *   picketed and the dead horse need it.
 * @param {number} [o.crank] - The height of a well's windlass, metres.
 * @param {Function} [o.onStall] - Called as each market stall is begun (`createTradeProps`).
 * @returns {object} The builders of `createTradeProps`, `createTentProps`, `createCampProps`, `createVehicleProps`,
 * `createStreetProps`, `createHarbourProps`, `createDoorProps`, `createTombProps`, `createBattlefieldProps` and
 * `createSiegeProps`, with `sheaf`, `haycock`, `sackLying`, `sackStanding`, `CART_WHEELS` and `WAGON_WHEELS`.
 */
export function createProps({ houseKit, shapes, vnoise, hash, loft = createSculptor().loft, horse, crank, onStall }) {
  const { kitPush, kitPop, kitGable, palette } = houseKit,
    common = { shapes, kitPush, kitPop, palette },
    { sheaf } = createSheaf({ vnoise, loft }),
    { haycock } = createHaycock({ loft }),
    trade = createTradeProps({ ...common, onStall }),
    { propCrates, stavedBarrel } = trade;
  return {
    sackLying,
    sackStanding,
    sheaf,
    haycock,
    CART_WHEELS,
    WAGON_WHEELS,
    ...trade,
    ...createTentProps({ ...common, propCrates, stavedBarrel }),
    ...createCampProps({ shapes, palette, haycock, horse }),
    ...createVehicleProps({ ...common, propCrates, stavedBarrel, sheaf }),
    ...createStreetProps({ shapes, kitGable, palette, crank }),
    ...createHarbourProps({ shapes, palette }),
    ...createDoorProps({ shapes, hash }),
    ...createTombProps({ shapes }),
    ...createBattlefieldProps({ shapes, loft, horse }),
    ...createSiegeProps({ shapes, palette }),
  };
}
