/**
 * Everybody in one house, as movers: those its rows tell of, at its own seats and stations (`peopleIndoors`), and the games played in its halls (`createCourtGame`).
 *
 * ```js
 * import { houseMovers } from 'roamwright/motion/towns/house-movers.js';
 *
 * const plan = {
 *   ...{ name: 'Gym', at: [0, 0], outline: [[0, 0], [0, 20], [40, 20], [40, 0]] },
 *   storeys: [{ height: 7, rooms: { name: 'hall', use: 'gym', doors: [{ at: [0, 6], wide: 1.8 }] } }],
 * };
 * const rows = [
 *   { room: 'hall', does: 'run', many: 4 },
 *   { game: { court: { x: 20, z: 10 }, many: 5, hours: [[18, 0], [18.1, 1], [21, 1], [21.1, 0]] } }, // the court in the plan's metres
 * ];
 * const people = { movers: () => houseMovers({ plan, rows, hour: 18.5 }) }; // `people` of createWorld
 * ```
 *
 * @level place
 * @need people in a building's rooms, and a match in its hall
 * @module
 */
import { atOnce } from '../../runtime/frames/in-steps.js';
import { readBuilding } from '../../geometry/premises/building-plan.js';
import { createPosts } from './at-posts.js';
import { createBowlingGame } from './bowling-game.js';
import { createCourtGame } from './court-game.js';
import { housePosts, houseVisibility, standHousePeopleInSteps } from './house-people.js';
import { createLiftPassenger } from './lift-passengers.js';
import { restOfHouse } from './rest-of-house.js';

const GAME_SEEN = 60; // metres from which a game is drawn: the length of the hall it is in

/**
 * The games in a house's halls by themselves, where its other people come from elsewhere (`createHousePeople`).
 *
 * @param {object} plan The house's plan, with its `at`, `y` and `turn`.
 * @param {object[]} games Options for `createCourtGame` or `createBowlingGame`, the `court` or `lane` in the plan's metres.
 * @param {number} hour The hour it begins at.
 * @returns {object[]} Movers, each with its `ball`, `seen` and `inRooms`.
 */
export function houseGames(plan, games, hour) {
  if (!games.length) return [];
  const { at: [x0, z0] = [0, 0], y: ground = 0, turn = 0 } = plan,
    gate = houseVisibility(plan);
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return games.map(({ court, lane, ...game }) => {
    const { x, z, y = 0, yaw = 0, ...size } = lane ?? court,
      at = { ...size, x: x0 + x * cos + z * sin, z: z0 - x * sin + z * cos, y: ground + y, yaw: yaw + turn };
    return {
      ...(lane ? createBowlingGame({ ...game, lane: at, hour }) : createCourtGame({ ...game, court: at, hour })),
      ...gate,
      ...{ seen: GAME_SEEN, inRooms: true }, // the hall's lamps light them
    };
  });
}

/**
 * @param {object} o
 * @param {object} o.plan The house's plan, with its `at`, `y` and `turn`.
 * @param {object[]} o.rows As `peopleIndoors` takes them; one with `game` holds a game from `houseGames`, one with `ride` a trip from `createLiftPassenger`.
 * @param {Parameters<typeof restOfHouse>[2]} [o.usual] Who is in the rooms no row tells of, by their use (`restOfHouse`); without it those are empty.
 * @param {object[]} [o.staff] Who works in it at a place of their own, as `housePosts` takes them.
 * @param {string[]} [o.without] Looks, by name, that nobody in it has.
 * @param {number} o.hour The hour it begins at.
 * @param {Map<number, object[]>} [o.floors] Share an empty map across separate groups on the same plan so their walkers pass each other.
 * @param {number} [o.seed=1]
 * @returns {object[]} Movers, including staff at fitted counters and tills, each with `seen`, how far off it is drawn, and `inRooms`, that its rooms' lamps light them.
 */
export function houseMovers(o) {
  return atOnce(houseMoversInSteps(o));
}

/** As `houseMovers`, in steps for the world's `moversInSteps` so the loading page can keep drawing.
 * @param {Parameters<typeof houseMovers>[0]} options
 * @returns {Generator<void, object[]>}
 */
export function* houseMoversInSteps({ plan, rows, usual, staff, without, hour, floors, seed = 1 }) {
  const seated = rows.filter(({ game }) => !game),
    games = rows.flatMap(({ game }) => game ?? []);
  const people = yield* standHousePeopleInSteps(
    plan,
    usual ? [...seated, ...restOfHouse(readBuilding(plan), seated, usual, seed)] : seated,
    {
      hour,
      seed,
      floors,
    },
  );
  yield;
  const everybody = [
    ...people,
    ...houseGames(plan, games, hour),
    ...rows.filter(row => row.ride).map(row => ({ ...createLiftPassenger(plan, row.ride), ...houseVisibility(plan) })),
    ...(staff?.length
      ? [{ ...createPosts({ posts: housePosts([{ plan, staff }]), heightAt: () => plan.y ?? 0, hour, seed }), ...houseVisibility(plan) }]
      : []),
  ];
  return everybody.map(mover => ({ ...mover, ...(without && { without }), inRooms: true })); // the rooms' lamps light them
}
