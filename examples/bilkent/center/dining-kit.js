/**
 * What the restaurants of Bilkent Center share: how a room is told, and the seats, tables and lamps that more than one of them has. Colours are read off the photographs with the light of the place taken out.
 *
 * @module
 */
import { fromFront } from 'roamwright/geometry/rooms/dining-sets.js';

export const RIGHT = Math.PI / 2,
  LEFT = -Math.PI / 2,
  BACK = Math.PI,
  /** The height of their ceilings. */
  UP = 4.2;

export const wood = (colour, wear = 0.25) => ({ surface: 'wood', colour, wear }),
  paint = colour => ({ surface: 'paint', colour }),
  brick = (colour, wear = 0.3) => ({ surface: 'brick', colour, wear }),
  /** Little lamps let into a dark ceiling, `every` so many metres. */
  spots = (every, power, colour = 0xffe6c4) => ({ every, power, colour, size: 0.15 });

/** A chair with a buttoned back, on wooden legs: a dining chair in cloth. */
export const buttoned = (cloth, more) => ({
  ...{
    thing: 'sofa',
    seats: 1,
    arms: 0,
    each: 0.5,
    deep: 0.56,
    high: 0.47,
    back: 0.46,
    lean: 0.12,
    legs: 0.3,
    tufted: 3,
    wood: 0x33251c,
    cloth,
  },
  ...more,
});
/** A shell with arms, deeper, for coffee. */
export const armchair = (cloth, more) => ({ thing: 'tubChair', cloth, back: 0.36, metal: 0x2a221c, ...more });
export const padded = (cloth, wooden = 0x2e211a, more) => ({ thing: 'paddedChair', cloth, wood: wooden, ...more });
export const plain = (colour, more) => ({ thing: 'chair', wood: colour, ...more });
/** A chair to sit at a bar on. */
export const barChair = (cloth, wooden) => padded(cloth, wooden, { high: 0.72, wide: 0.42, deep: 0.42 });

/** A square top on one foot. */
export const footed = (top, metal = 0x1d1e20) => ({ thing: 'footTable', round: false, top, metal });
export const board = colour => ({ thing: 'table', wood: colour });

/** A bulb on its cord, and a shade. */
export const bulb = (color = 0x8a6a34) => ({ thing: 'shadeLamp', shape: 'cone', wide: 0.07, high: 0.07, bulb: 0.11, color });
export const shade = (color, more) => ({ thing: 'shadeLamp', shape: 'bell', wide: 0.42, high: 0.3, bulb: 0.11, color, ...more });

const TOP = 0.76;
/** What a table is laid with: a glass and the box of napkins; or plates and glasses, as for a meal. */
export const LAID = [[{ thing: 'napkinBox', y: TOP }, { thing: 'teaGlass', y: TOP }], [{ thing: 'napkinBox', y: TOP }], []], // prettier-ignore
  SET = [[{ thing: 'platePile', piles: 1, y: TOP }, { thing: 'napkinBox', y: TOP }], [{ thing: 'waterBottle', y: TOP }]]; // prettier-ignore

/** Paper cups beside the machine. */
export const CUPS = { thing: 'cupStacks', stacks: 2, lids: 1 };

/** A pipe for the air under the ceiling, in the length of the room or across it. */
export const pipe = (long, place, more) => ({ thing: 'airDuct', y: UP, long, wide: 0.42, round: true, drop: 0.12, mouths: 3.2, of: 'iron', color: 0x66676b, places: [place], ...more }); // prettier-ignore

/** The wall before a kitchen, with a hatch over a sill to see the cooks by, what stands behind it, and the door the plates come out of. `at` metres in from the front, `wide` from wall to wall. */
export function kitchenBehind({ at, wide, hatch = [1.05, 1.15], color = 0x3a3431, across = 3 }) {
  const long = wide - 1.75,
    side = 0.1 + long / 2;
  return [
    { thing: 'piercedWall', wide: long, high: UP, thick: 0.14, across, head: 'flat', tiers: [{ foot: hatch[0], high: hatch[1], wide: long / across - 0.5 }], color, places: [[side, at]] }, // prettier-ignore
    // over the way in for those who serve
    { thing: 'piercedWall', wide: 1.66, high: UP - 2.3, thick: 0.14, tiers: [], color, y: 2.3, places: [[wide - 0.8, at]] },
    { thing: 'steelTable', wide: 2, places: [[side - long / 4, at + 0.75, BACK]] },
    { thing: 'busyStove', places: [[side - long / 4, at + 3]] },
    { thing: 'extractHood', y: 0, wide: 2.6, duct: 1.4, places: [[side - long / 4, at + 3]] },
    { thing: 'steamOven', places: [[side + long / 4, at + 3]] },
    { thing: 'potShelves', places: [[side + long / 4 - 1.5, at + 3]] },
    { thing: 'refrigerator', places: [[side + long / 4 + 1.2, at + 3]] },
    // the wall behind the cooks: what lies beyond is nobody's to see
    { thing: 'piercedWall', wide: wide - 0.2, high: UP, thick: 0.12, tiers: [], color: 0xcfccc2, places: [[wide / 2, at + 3.7]] },
  ];
}

/**
 * One restaurant.
 *
 * @param {object} shop As a shop of `shopArcade` is told: its sign, how broad, its floor, walls and lamps.
 * @param {number[]} area `[x0, z0, x1, z1]` in the plan.
 * @param {string} towards The way one goes in.
 * @param {object[]} rows Its things, metres from the left and metres in, as `fromFront` takes them.
 * @param {{ staff?: number[], seats?: string[] }} [people] Where whoever serves stands, told alike, and what kinds of seats its guests take.
 * @returns {{ shop: object, staff: number[] | null, seats: string[] }}
 */
export function restaurant(shop, area, towards, rows, { staff = null, seats = ['chair'] } = {}) {
  const lay = list => fromFront({ area, towards }, list);
  return {
    shop: { ...shop, room: { ...shop.room, things: lay(rows) } },
    staff: staff && lay([{ places: [staff] }])[0].places[0],
    seats,
  };
}
