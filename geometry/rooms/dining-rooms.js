/**
 * A whole restaurant told as itself: its rows laid in from its front with whoever serves there, the kitchen one sees the cooks by behind a hatch, seats about a round counter, and tiles let into its floor.
 *
 * ```js
 * import { buttonedChair, diningRoom, kitchenBehind, seatsRound } from 'roamwright/geometry/rooms/dining-rooms.js';
 * import { tables } from 'roamwright/geometry/rooms/dining-sets.js';
 *
 * const grill = { at: [4, 6], turn: 0.9 };
 * const { room, staff } = diningRoom({ area: [0, 0, 12, 20], towards: '-z', staff: [4, 6] }, [
 *   { thing: 'canopyKitchen', radius: 2.2, arc: 4, places: [[...grill.at, grill.turn]] },
 *   ...seatsRound({ ...grill, radius: 2.2, arc: 2.3, many: 8, seat: { thing: 'highStool' } }),
 *   ...tables({ places: [[9, 3], [9, 7]], chairs: 4, chair: buttonedChair(0x66672c) }),
 *   ...kitchenBehind({ at: 15, wide: 11.8, high: 4 }),
 * ]);
 * const plan = { name: 'grill', towards: '-z', ...room }; // a room of a plan; `staff` is `[x, z, yaw]` in it
 * ```
 *
 * @level place
 * @need a restaurant that is its own, with its cooks in sight, and not one more room of even tables
 * @module
 */
import { fromFront } from './dining-sets.js';

const LEGS = 0x33251c, // of a buttoned chair
  PLASTER = 0xcfccc2; // behind the cooks

/**
 * A dining chair in cloth with a buttoned back, on wooden legs: a `sofa` for one, without arms.
 *
 * @param {number} cloth Its colour. @param {object} [told] What else it is told: any word of `sofa`, as its `back` or its `wood`.
 * @returns {object} A thing without its places.
 */
export function buttonedChair(cloth, told) {
  const size = { each: 0.5, deep: 0.56, high: 0.47, back: 0.46, legs: 0.3 };
  return { thing: 'sofa', seats: 1, arms: 0, lean: 0.12, tufted: 3, wood: LEGS, ...size, cloth, ...told };
}

/**
 * Seats before a round counter, each looking to its middle.
 *
 * @param {object} o
 * @param {number[]} o.at The counter's middle, `[across, in]`. @param {number} o.radius To its outer edge, metres.
 * @param {number} [o.turn=0] The bearing of the middle seat, radians: at 0 it is on the side of the room's front, as the front of a `canopyKitchen` of the same turn is.
 * @param {number} [o.arc=2.4] From the first seat to the last, radians. @param {number} [o.many=6]
 * @param {number} [o.off=0.34] From the counter's edge to the middle of a seat, metres. @param {object} [o.seat] The thing and its words.
 * @returns {{ thing: string, places: number[][] }[]} One row for `fromFront`.
 */
export function seatsRound({ at: [u, v], radius, turn = 0, arc = 2.4, many = 6, off = 0.34, seat = { thing: 'highStool' } }) {
  const far = radius + off;
  return [
    {
      ...seat,
      places: Array.from({ length: many }, (_, i) => {
        const bearing = turn + (many > 1 ? (i / (many - 1) - 0.5) * arc : 0);
        return [u + Math.sin(bearing) * far, v - Math.cos(bearing) * far, bearing + Math.PI];
      }),
    },
  ];
}

/**
 * The wall before a kitchen, with a hatch over a sill to see the cooks by, what stands behind it, and at its right end the way for the plates.
 *
 * @param {object} o
 * @param {number} o.at Metres in from the front. @param {number} o.wide From wall to wall, metres. @param {number} o.high The ceiling's height.
 * @param {number} [o.deep=3.7] From this wall to the one behind the cooks. @param {number} [o.way=1.6] How broad the way in is for those who serve.
 * @param {{ sill?: number, high?: number, many?: number }} [o.hatch] Its sill, how high it is over that, and in how many openings.
 * @param {number} [o.color=0x3a3431] The wall's before the kitchen. @param {number} [o.back=0xcfccc2] The one's behind it.
 * @returns {{ thing: string, places: number[][] }[]} Rows for `fromFront`.
 */
export function kitchenBehind({ at, wide, high, deep = 3.7, way = 1.6, hatch = {}, color = 0x3a3431, back = PLASTER }) {
  const { sill = 1.05, high: tall = 1.15, many = 3 } = hatch,
    long = wide - way - 0.15,
    side = 0.1 + long / 2,
    lintel = 2.3, // over the way in
    stoves = at + deep - 0.7;
  return [
    { thing: 'piercedWall', wide: long, high, thick: 0.14, across: many, head: 'flat', tiers: [{ foot: sill, high: tall, wide: long / many - 0.5 }], color, places: [[side, at]] }, // prettier-ignore
    { thing: 'piercedWall', wide: way, high: high - lintel, thick: 0.14, tiers: [], color, y: lintel, places: [[wide - 0.05 - way / 2, at]] }, // prettier-ignore
    { thing: 'steelTable', wide: 2, places: [[side - long / 4, at + 0.75, Math.PI]] },
    { thing: 'busyStove', places: [[side - long / 4, stoves]] },
    { thing: 'extractHood', y: 0, wide: 2.6, duct: 1.4, places: [[side - long / 4, stoves]] },
    { thing: 'steamOven', places: [[side + long / 4, stoves]] },
    { thing: 'potShelves', places: [[side + long / 4 - 1.5, stoves]] },
    { thing: 'refrigerator', places: [[side + long / 4 + 1.2, stoves]] },
    // the wall behind the cooks: what lies beyond is nobody's to see
    { thing: 'piercedWall', wide: wide - 0.2, high, thick: 0.12, tiers: [], color: back, places: [[wide / 2, at + deep]] },
  ];
}

/**
 * The wall the cooks of a small counter have behind them, with a stove under a hood and a table for the plates before it: for a shop whose windows would else show past them.
 *
 * @param {object} o
 * @param {number[]} o.at The wall's middle, `[across, in]`. @param {number} o.wide Metres. @param {number} o.high The ceiling's height. @param {number} [o.color] The wall's.
 * @returns {{ thing: string, places: number[][] }[]} Rows for `fromFront`.
 */
export function cooksWall({ at: [u, v], wide, high, color = PLASTER }) {
  return [
    { thing: 'piercedWall', wide, high, thick: 0.12, tiers: [], color, places: [[u, v]] },
    { thing: 'busyStove', places: [[u + 0.9, v - 0.52]] },
    { thing: 'extractHood', y: 0, wide: 2.4, deep: 0.9, duct: 1.6, places: [[u + 0.6, v - 0.56]] },
    { thing: 'steelTable', wide: 1.4, places: [[u - 0.7, v - 0.45]] },
    { thing: 'platePile', y: 0.9, places: [[u - 0.8, v - 0.45]] },
  ];
}

/**
 * Lozenges let into a floor in rows, by turns of one stuff and the next.
 *
 * @param {object} o
 * @param {number[]} o.from The middle of the first, `[x, z]` in the plan. @param {number} o.every Metres from one to the next, both ways.
 * @param {number} o.across How many along x. @param {number} o.along How many along z.
 * @param {{ half: number, surface: string, colour: number }[]} o.of The kinds that take turns: `half` a lozenge's breadth, metres, and its stuff.
 * @returns {object[]} The `patches` of a floor.
 */
export function lozenges({ from: [x0, z0], every, across, along, of }) {
  return Array.from({ length: across * along }, (_, i) => {
    const column = i % across,
      row = Math.floor(i / across),
      [x, z] = [x0 + column * every, z0 + row * every],
      { half, ...stuff } = of[(column + row) % of.length];
    return { ...stuff, outline: [[x - half, z], [x, z + half], [x + half, z], [x, z - half]] }; // prettier-ignore
  });
}

/**
 * A restaurant's things and whoever serves in it, told from its front and laid into the plan.
 *
 * @param {object} o
 * @param {number[]} o.area `[x0, z0, x1, z1]`, the room's corners in the plan, metres. @param {'-z' | '+z' | '-x' | '+x'} o.towards The way one goes in.
 * @param {number[]} [o.staff] Where whoever serves stands, `[across, in, turn]`. @param {object} [o.room] What else the room is told.
 * @param {{ thing: string, places: number[][] }[]} rows Its things, as `fromFront` takes them.
 * @returns {{ room: object, staff: number[] | null }} The room with its `things`, and `[x, z, yaw]` in the plan.
 */
export function diningRoom({ area, towards, staff, room = {} }, rows) {
  const lay = list => fromFront({ area, towards }, list);
  return { room: { ...room, things: lay(rows) }, staff: staff ? lay([{ places: [staff] }])[0].places[0] : null };
}
