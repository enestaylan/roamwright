/**
 * What the restaurants of Bilkent Center share: how a room is told, and the seats, tables and lamps that more than one of them has. Colours are read off the photographs with the light of the place taken out.
 *
 * @module
 */
import { fromFront } from 'roamwright/geometry/rooms/dining-sets.js';

/** The way the front of a thing looks, radians: from the left wall to the right. */
export const RIGHT = Math.PI / 2;
/** From the right wall to the left. */
export const LEFT = -Math.PI / 2;
/** To the far end of the room. */
export const BACK = Math.PI;
/** The height of their ceilings, metres. */
export const UP = 4.2;

/**
 * Boards for a floor.
 *
 * @param {number} colour @param {number} [wear=0.25] 0 to 1.
 * @returns {object} A stuff, as a plan tells it.
 */
export const wood = (colour, wear = 0.25) => ({ surface: 'wood', colour, wear });
/**
 * Paint on a wall.
 *
 * @param {number} colour
 * @returns {object} A stuff.
 */
export const paint = colour => ({ surface: 'paint', colour });
/**
 * Bare brick.
 *
 * @param {number} colour @param {number} [wear=0.3] 0 to 1.
 * @returns {object} A stuff.
 */
export const brick = (colour, wear = 0.3) => ({ surface: 'brick', colour, wear });
/**
 * Little lamps let into a dark ceiling.
 *
 * @param {number} every Metres from one to the next. @param {number} power Of each. @param {number} [colour=0xffe6c4]
 * @returns {object} The lamps of a room.
 */
export const spots = (every, power, colour = 0xffe6c4) => ({ every, power, colour, size: 0.15 });

/**
 * A chair with a buttoned back, on wooden legs: a dining chair in cloth.
 *
 * @param {number} cloth Its colour. @param {object} [more] What else it is told.
 * @returns {object} A row without its places.
 */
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
/**
 * A shell with arms, deeper, for coffee.
 *
 * @param {number} cloth Its colour. @param {object} [more] What else it is told.
 * @returns {object} A row without its places.
 */
export const armchair = (cloth, more) => ({ thing: 'tubChair', cloth, back: 0.36, metal: 0x2a221c, ...more });
/**
 * A chair with a pad on its seat and at its back.
 *
 * @param {number} cloth The pads' colour. @param {number} [wooden=0x2e211a] The frame's. @param {object} [more] What else it is told.
 * @returns {object} A row without its places.
 */
export const padded = (cloth, wooden = 0x2e211a, more) => ({ thing: 'paddedChair', cloth, wood: wooden, ...more });
/**
 * A chair of wood alone.
 *
 * @param {number} colour @param {object} [more] What else it is told.
 * @returns {object} A row without its places.
 */
export const plain = (colour, more) => ({ thing: 'chair', wood: colour, ...more });
/**
 * A chair to sit at a bar on.
 *
 * @param {number} cloth The pads' colour. @param {number} wooden The frame's.
 * @returns {object} A row without its places.
 */
export const barChair = (cloth, wooden) => padded(cloth, wooden, { high: 0.72, wide: 0.42, deep: 0.42 });

/**
 * A square top on one foot.
 *
 * @param {number} top Its colour. @param {number} [metal=0x1d1e20] The foot's.
 * @returns {object} A row without its places.
 */
export const footed = (top, metal = 0x1d1e20) => ({ thing: 'footTable', round: false, top, metal });
/**
 * A table of wood on four legs.
 *
 * @param {number} colour
 * @returns {object} A row without its places.
 */
export const board = colour => ({ thing: 'table', wood: colour });

/**
 * A bulb on its cord.
 *
 * @param {number} [color=0x8a6a34] Its holder's colour.
 * @returns {object} A row without its places.
 */
export const bulb = (color = 0x8a6a34) => ({ thing: 'shadeLamp', shape: 'cone', wide: 0.07, high: 0.07, bulb: 0.11, color });
/**
 * A shade on its cord.
 *
 * @param {number} color @param {object} [more] What else it is told: its shape, size and `drop`.
 * @returns {object} A row without its places.
 */
export const shade = (color, more) => ({ thing: 'shadeLamp', shape: 'bell', wide: 0.42, high: 0.3, bulb: 0.11, color, ...more });

const TOP = 0.76;
/** What tables are laid with by turns: a glass and the box of napkins. */
export const LAID = [[{ thing: 'napkinBox', y: TOP }, { thing: 'teaGlass', y: TOP }], [{ thing: 'napkinBox', y: TOP }], []]; // prettier-ignore
/** The same for a meal: plates and water. */
export const SET = [[{ thing: 'platePile', piles: 1, y: TOP }, { thing: 'napkinBox', y: TOP }], [{ thing: 'waterBottle', y: TOP }]]; // prettier-ignore

/** Paper cups beside the machine. */
export const CUPS = { thing: 'cupStacks', stacks: 2, lids: 1 };

/**
 * A pipe for the air under the ceiling.
 *
 * @param {number} long Metres. @param {number[]} place Its middle, `[across, in, turn]`. @param {object} [more] What else it is told.
 * @returns {object} A row.
 */
export const pipe = (long, place, more) => ({ thing: 'airDuct', y: UP, long, wide: 0.42, round: true, drop: 0.12, mouths: 3.2, of: 'iron', color: 0x66676b, places: [place], ...more }); // prettier-ignore

/**
 * The wall before a kitchen, with a hatch over a sill to see the cooks by, what stands behind it, and at its right end the way for the plates.
 *
 * @param {object} o
 * @param {number} o.at Metres in from the front. @param {number} o.wide From wall to wall, metres.
 * @param {number[]} [o.hatch=[1.05, 1.15]] Its sill and its height, metres. @param {number} [o.color=0x3a3431] The wall's. @param {number} [o.across=3] How many openings.
 * @returns {object[]} Rows for `fromFront`.
 */
export function kitchenBehind({ at, wide, hatch = [1.05, 1.15], color = 0x3a3431, across = 3 }) {
  const long = wide - 1.75,
    side = 0.1 + long / 2;
  return [
    { thing: 'piercedWall', wide: long, high: UP, thick: 0.14, across, head: 'flat', tiers: [{ foot: hatch[0], high: hatch[1], wide: long / across - 0.5 }], color, places: [[side, at]] }, // prettier-ignore
    // over the way in for those who serve
    { thing: 'piercedWall', wide: 1.6, high: UP - 2.3, thick: 0.14, tiers: [], color, y: 2.3, places: [[wide - 0.85, at]] },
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
