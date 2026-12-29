/**
 * The people of a quarter of a town by the day's hours, from what its map and its houses already say: they come out of their own front doors, go along
 * the lanes and over the squares, stop where people meet, at the stalls or before a temple when it calls, stand in line at a fountain, and are home when
 * the gates shut. For `movers` of a world's people; whoever has other needs calls `createPlacePeople` itself.
 *
 * ```js
 * const lanes = [{ line: [[-40, 0], [40, 0]], width: 4 }];
 * const plots = [{ x: -20, z: -7, deep: 8, turn: 0 }, { x: 20, z: 7, deep: 8, turn: Math.PI }];
 * const [people] = quarterDay({
 *   lanes, plots, count: 30, groundAt: () => 0,
 *   meetings: [{ x: 3, z: 5, count: 3, hours: [[7, 0], [8, 1], [18, 0]] }],
 *   queues: [{ line: [[0, -3], [6, -3]], serves: 20 }],
 * });
 * people.update(1 / 60, 9); // each frame, at nine in the morning
 * ```
 *
 * @level place
 * @need townspeople who live in their houses and go about by the hour, a market, a fountain, a call to prayer
 * @module
 */
import { joinWays } from './foot-net.js';
import { createPlacePeople, PLACE_PEOPLE } from './place-people.js';
import { ringOf } from './place-spots.js';

/** A day by the light, in a town without lamps: how many are `out` by the hour, and how many of those `stay` somewhere. */
export const DAY_BY_THE_LIGHT = Object.freeze({
  out: [[4.6, 0], [6, 0.6], [8, 1], [12, 0.85], [14, 0.7], [16.5, 1], [18.6, 0.8], [20, 0.25], [21.5, 0.04], [23, 0]],
  stay: [[6, 0.4], [9, 0.62], [12.5, 0.7], [17, 0.62], [20, 0.4]],
}); // prettier-ignore

/**
 * @param {object} options
 * @param {{ line: number[][], width?: number }[]} options.lanes The lanes and the ways over squares; those that cross are joined.
 * @param {{ x: number, z: number, deep: number, turn: number }[]} options.plots The houses (`planCloseRows`), each with a door in the middle of its front.
 * @param {(x: number, z: number) => boolean} [options.within] Whether a house or a lane belongs to the quarter; all unless given.
 * @param {object[]} [options.meetings=[]] Where people stand together, as `ringOf` takes them; they `talk` unless told, and `hours` says when.
 * @param {object[]} [options.queues=[]] Lines they stand in, as `createPlacePeople` takes them.
 * @param {(x: number, z: number) => number} options.groundAt The ground's height, metres.
 * @param {number} [options.count=60] How many live there and go out.
 * @param {{ out: number[][], stay: number[][] }} [options.day=DAY_BY_THE_LIGHT]
 * @param {number} [options.verge=0.5] Metres of a lane's width kept free on either side.
 * @param {number} [options.seed=0]
 * @param {?object} [options.free] A place they keep free for a while (`createPlacePeople`).
 * @param {object} [options.manners] What differs from `PLACE_PEOPLE`; of themselves they have neither telephones nor bags.
 * @returns {object[]} One `createPlacePeople`, as `movers` gives them.
 */
export function quarterDay({
  lanes,
  plots,
  within = () => true,
  meetings = [],
  queues = [],
  groundAt,
  count = 60,
  day = DAY_BY_THE_LIGHT,
  verge = 0.5,
  seed = 0,
  manners = {},
  free,
}) {
  const ways = lanes
      .filter(({ line }) => line.some(([x, z]) => within(x, z)))
      .map(({ line, width = 3 }) => ({ line, width: Math.max(1.4, width - verge * 2) })),
    doors = plots
      .filter(({ x, z }) => within(x, z))
      .map(({ x, z, deep, turn }) => ({ x: x + (Math.sin(turn) * deep) / 2, z: z + (Math.cos(turn) * deep) / 2, yaw: turn })),
    stays = meetings.map(ring => ringOf({ rest: 'talk', wide: 0.75, at: { chat: 1 }, ...ring }));
  return [
    createPlacePeople({
      ...{ ways: joinWays(ways), doors, stays, queues, heightAt: groundAt, day, count, seed, free },
      manners: { ...PLACE_PEOPLE, phones: 0, bags: 0, minutes: [1, 6], ...manners },
    }),
  ];
}
