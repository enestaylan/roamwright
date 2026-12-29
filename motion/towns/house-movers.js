/**
 * Everybody in one house, as movers: those its rows tell of, at its own seats and stations (`peopleIndoors`), and the games played in its halls (`createCourtGame`).
 *
 * ```js
 * import { houseMovers } from 'roamwright/motion/towns/house-movers.js';
 *
 * const rows = [
 *   { storey: 0, room: 'reading', does: 'read', many: 6 },
 *   { game: { court: { x: 13, z: 20, yaw: 0 }, many: 5, hours: [[18, 0], [18.1, 1], [21, 1], [21.1, 0]] } }, // the court in the plan's metres
 * ];
 * people.add(...houseMovers({ plan, rows, hour: 18.5 }));
 * ```
 *
 * @level place
 * @need people in a building's rooms, and a match in its hall
 * @module
 */
import { readBuilding } from '../../geometry/premises/building-plan.js';
import { createCourtGame } from './court-game.js';
import { peopleIndoors } from './people-indoors.js';
import { createPlacePeople } from './place-people.js';
import { restOfHouse } from './rest-of-house.js';

const GAME_SEEN = 60; // metres from which a game is drawn: the length of the hall it is in

/**
 * @param {object} o
 * @param {object} o.plan The house's plan, with its `at`, `y` and `turn`.
 * @param {object[]} o.rows As `peopleIndoors` takes them; one with `game` holds the words of `createCourtGame`, its `court` in the plan's metres.
 * @param {Parameters<typeof restOfHouse>[2]} [o.usual] Who is in the rooms no row tells of, by their use (`restOfHouse`); without it those are empty.
 * @param {number} o.hour The hour it begins at.
 * @param {number} [o.seed=1]
 * @returns {object[]} Movers, each with `seen`, how far off it is drawn, and `inRooms`, that its rooms' lamps light them.
 */
export function houseMovers({ plan, rows, usual, hour, seed = 1 }) {
  const { at: [x0, z0] = [0, 0], y: ground = 0, turn = 0 } = plan,
    [cos, sin] = [Math.cos(turn), Math.sin(turn)],
    seated = rows.filter(({ game }) => !game),
    games = rows.flatMap(({ game }) => game ?? []),
    building = readBuilding(plan);
  const everybody = [
    ...peopleIndoors(building, usual ? [...seated, ...restOfHouse(building, seated, usual, seed)] : seated, { seed }).map(
      ({ seen, ...options }) => ({
        ...createPlacePeople({ ...options, hour }),
        seen,
      }),
    ),
    ...games.map(({ court: { x, z, y = 0, yaw = 0, ...court }, ...game }) => ({
      ...createCourtGame({
        ...game,
        court: { ...court, x: x0 + x * cos + z * sin, z: z0 - x * sin + z * cos, y: ground + y, yaw: yaw + turn },
        hour,
      }),
      seen: GAME_SEEN,
    })),
  ];
  return everybody.map(mover => ({ ...mover, inRooms: true })); // the rooms' lamps light them
}
