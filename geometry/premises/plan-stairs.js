/**
 * The stairs of a plan: a straight one, one that turns on a landing, a round one and a moving one, each with its flights or its steps, the hole it needs in the floor above
 * and the ground nothing else may stand on. Worker-safe.
 *
 * @level part
 * @module
 */
import { cleanOutline, convexParts } from '../../math/plane/polygon-cut.js';
import { stepsOfMovingStair } from '../props/moving-stair.js';

const WAYS = { '+x': [1, 0], '-x': [-1, 0], '+z': [0, 1], '-z': [0, -1] },
  CLEAR = 1.1, // metres kept free before a stair
  CLEAR_MOVING = 2.8, // and before a moving one, whose plate lies in that
  LANE = 1.34, // metres of a moving stair for one lane
  DECK = 0.17, // of that, each of its balustrades
  LEAST_TREAD = 0.2, // metres: on less nobody walks
  STRING = 0.1, // metres the sides of a round stair are thick
  MOST_TURN = 5.8, // radians: farther round it would come up under itself
  BEND = 0.3; // radians to one side of a round hole

const boxOf = ([x0, z0, x1, z1]) => {
  const [a, b, c, d] = [Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)];
  return [[a, b], [a, d], [c, d], [c, b]]; // prettier-ignore
};

/**
 * Reads one stair of a storey.
 *
 * @param {object} told Its row in the plan: `area`, or `round`, the middle of a round one; `up`, the way of its first step; `turns` and to which `hand`; `wide`; `rise`, about how high a step
 *   is; `surface` and `colour`; its `rail`. One with `moving`, the words of `movingStair` or none (`{}`), climbs in its `area` and lays its plates before and behind that. A round one has `well`, `wide`, `turn`, `from` and `steps`.
 * @param {{ storey: object, where: string, style: object }} o The storey, its name for an error, and the building's `style`.
 * @returns {object} `flights` with their `landing`, or `round`, the words of `roundStair` with `at`; `moving`, those of `movingStair` with `at` and `yaw`; the `hole` over it, and that as convex `pieces`; the `gate` one arrives by, two points, and the
 *   `mouth`, the side of the hole that has no rail; and what it `keeps` free, on its own floor and on the one above.
 * @throws {TypeError | RangeError}
 */
export function readStair(told, { storey, where, style }) {
  if (told.round) return readRound(told, { storey, where, style });
  const { area, up = '-z', turns = 0, moving, hand = 1, rise = 0.165, surface = 'granite', colour = 0x9d988f, rail = {} } = told,
    way = WAYS[up];
  if (!way) throw new TypeError(`${where}: a stair goes up by ${Object.keys(WAYS).join(', ')} (it is ${JSON.stringify(up)})`);
  if (moving && turns) throw new TypeError(`${where}: a moving stair does not turn: a second one leads on from it`);
  if (!(area?.length === 4)) throw new TypeError(`${where}: a stair needs its \`area\`, [x0, z0, x1, z1]`);
  const hole = boxOf(area),
    [[x0, z0], , [x1, z1]] = hole,
    middle = [(x0 + x1) / 2, (z0 + z1) / 2],
    along = way[0] ? x1 - x0 : z1 - z0,
    across = way[0] ? z1 - z0 : x1 - x0,
    left = [way[1], -way[0]], // of one who goes up it
    count = moving ? stepsOfMovingStair({ high: storey.height }) : Math.max(turns ? 4 : 2, Math.round(storey.height / rise)),
    at = (u, v) => [middle[0] + way[0] * (u - along / 2) + left[0] * v, middle[1] + way[1] * (u - along / 2) + left[1] * v],
    look = { surface, colour, rail: rail && { ...style.rail, ...rail } };
  const flights = [];
  let landing = null;
  if (turns) {
    const wide = Math.min(told.wide ?? across / 2 - 0.05, across / 2),
      deep = Math.max(told.landing ?? wide, 0.8),
      first = Math.ceil(count / 2),
      half = storey.y + (storey.height * first) / count,
      side = hand * (across / 2 - wide / 2),
      run = along - deep;
    if (run / first < LEAST_TREAD)
      throw new RangeError(`${where}: a stair of ${count} steps in two flights needs more than ${along.toFixed(1)} m of length`);
    flights.push(
      { ...look, from: at(0, -side), to: at(run, -side), y0: storey.y, y1: half, width: wide, steps: first },
      { ...look, from: at(run, side), to: at(0, side), y0: half, y1: storey.y + storey.height, width: wide, steps: count - first },
    );
    const [a, b] = [at(run, -across / 2), at(along, across / 2)];
    landing = { points: boxOf([...a, ...b]), y: half };
  } else {
    const wide = Math.min(told.wide ?? across, across);
    if (along / count < LEAST_TREAD)
      throw new RangeError(`${where}: a stair of ${count} steps needs more than ${along.toFixed(1)} m of length`);
    const { lanes = 1 } = moving ? { lanes: Math.max(1, Math.floor(across / LANE)), ...moving } : {},
      each = wide / lanes;
    for (let i = 0; i < lanes; i++) {
      const v = (i + 0.5) * each - wide / 2;
      flights.push({ ...look, from: at(0, v), to: at(along, v), y0: storey.y, y1: storey.y + storey.height, width: each, steps: count });
    }
    if (moving)
      Object.assign(look, {
        moving: {
          wide: each - DECK * 2,
          side: DECK,
          ...moving,
          lanes,
          high: storey.height,
          long: along,
          at: at(0, 0),
          yaw: Math.atan2(...way),
        },
      });
  }
  const { to, width } = turns ? flights[1] : { to: at(along, 0), width: flights.length * flights[0].width },
    ends = turns ? 0 : along,
    reach = moving ? CLEAR_MOVING : CLEAR,
    half = width / 2;
  return {
    ...{ ...look, hole, pieces: [hole], middle, flights, landing, storey: storey.index },
    gate: [-half, half].map(v => [to[0] + left[0] * v, to[1] + left[1] * v]),
    mouth: [at(ends, -across / 2), at(ends, across / 2)],
    keeps: [beforeIt(hole, way, -reach), beforeIt(hole, way, turns ? -reach : reach)],
  };
}

// A round stair: the hole over it is all that it goes round, and the slice it leaves out is the floor one arrives on.
function readRound(told, { storey, where, style }) {
  const {
    round: at,
    well = 0.6,
    wide = 1.2,
    turn = 4.7,
    from = 0,
    steps = Math.round(storey.height / 0.165),
    rise: _,
    rail,
    ...look
  } = told;
  if (Math.abs(turn) > MOST_TURN)
    throw new RangeError(`${where}: a round stair turns by ${MOST_TURN} radians at the most (it is ${turn}): a second one over it goes on`);
  if (well < STRING * 1.5) throw new RangeError(`${where}: the well of a round stair is ${STRING * 1.5} m from its middle at the least`);
  const on = (radius, share) => [at[0] + Math.sin(from + turn * share) * radius, at[1] + Math.cos(from + turn * share) * radius],
    outer = well + wide + STRING,
    sides = Math.ceil(Math.abs(turn) / BEND),
    hole = cleanOutline([at, ...Array.from({ length: sides + 1 }, (_each, i) => on(outer + 0.02, i / sides))]),
    kept = reach => boxOf([at[0] - outer - reach, at[1] - outer - reach, at[0] + outer + reach, at[1] + outer + reach]),
    gate = [on(well - STRING, 1), on(outer, 1)],
    stepAt = (radius, i) => on(radius, i / steps),
    ring = (inner, rim) =>
      Array.from({ length: steps }, (_each, i) =>
        cleanOutline([stepAt(inner, i), stepAt(rim, i), stepAt(rim, i + 1), stepAt(inner, i + 1)]),
      );
  return {
    round: { ...look, at, well, wide, turn, from, steps, high: storey.height, string: STRING },
    ...{ hole, pieces: convexParts(hole), middle: at, flights: [], landing: null, storey: storey.index, gate, mouth: gate },
    rail: rail === null ? null : { ...style.rail, ...rail },
    keeps: [kept(0.4), kept(0.4)],
    treads: ring(well, well + wide),
    strings: [...ring(well - STRING, well), ...ring(well + wide, outer)],
  };
}

// The ground a stair takes with what must be free `reach` metres beyond its end, or before its beginning if that is under nought, as an outline.
function beforeIt([[x0, z0], , [x1, z1]], [wx, wz], reach) {
  const [ox, oz] = [wx * reach, wz * reach];
  return boxOf([x0 + Math.min(0, ox), z0 + Math.min(0, oz), x1 + Math.max(0, ox), z1 + Math.max(0, oz)]);
}
