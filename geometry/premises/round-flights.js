/**
 * A long stair that climbs round something round: behind the rows of a theatre, about a tower or a tank, along a curved quay. Straight flights of `blockFlight` follow one another on a
 * circle with a landing at each bend. It tells the steps, the landings, the wall along its outer side and the lines of its rails; what all that is of is the caller's. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { buildBlock } from 'roamwright/geometry/premises/level-faces.js';
 * import { roundFlights } from 'roamwright/geometry/premises/round-flights.js';
 *
 * const faces = new CityFaces(),
 *   stair = roundFlights({ radius: 12, wide: 1.6, start: 0, to: 6, flights: 2 });
 * for (const { points, up, cuts } of [...stair.steps, ...stair.landings, ...stair.wall({ high: 1 })]) buildBlock(faces, points, up, { cuts });
 * ```
 *
 * The circle's middle is the origin. Angles are radians from -x, over +z, as `roundTheatre` counts them.
 *
 * @level part
 * @need a curved outside stair along a round wall, the way up behind the rows of an open-air theatre or a stand
 * @module
 */
import { polygonArea } from '../../math/plane/polygon.js';
import { blockFlight } from './block-flight.js';

/** What such a stair is that does not say; metres. */
export const ROUND_FLIGHTS = Object.freeze({
  wide: 1.8,
  from: 0,
  flights: 3,
  riser: 0.17,
  tread: 0.29,
  landing: 1.4,
  last: 1.4,
  way: 1,
  under: 0,
});

const placeAt = (angle, radius) => [-Math.cos(angle) * radius, Math.sin(angle) * radius],
  JOINTS = [0, 2]; // the two sides of a piece of four at which the next one begins, whichever way round it is told

const piece = (a, b, c, d, more) => {
  const points = [a, b, c, d];
  return { points: polygonArea(points) < 0 ? points.reverse() : points, cuts: new Set(JOINTS), ...more };
};

/**
 * @param {Partial<typeof ROUND_FLIGHTS> & { radius: number, start: number, to: number }} o `radius`, of its inner side, which it touches at each landing and comes a few centimetres within
 *   between two; `wide`, its breadth; `start`, at which angle its first riser stands; `from` and `to`, the heights of its foot and of the floor it comes up to; `flights`, how many; `riser`, the
 *   highest step it may have; `tread`, the depth of each; `landing`, metres along the middle of one, `last` of the uppermost; `way`, 1 where it climbs with the angle and -1 against it;
 *   `under`, how deep its blocks go.
 * @returns {{ steps: object[], landings: object[], ends: { angle: number, y: number }[], rises: number, wall: (o?: { high?: number | ((share: number) => number), thick?: number }) => object[],
 *   line: (across: number) => number[][] }} `steps` and `landings` as blocks: `points` counter-clockwise from above, `up` their foot and top, `cuts` the sides at which the next goes on.
 *   `ends`, where each landing ends and how high it lies; `rises`, how many steps. `wall`, the blocks of a wall along the outer side, `high` over the edges of the steps, a number or by how
 *   far up one is, 0 to 1; `line`, `[x, y, z]` along the edges of all steps and over the landings, `across` metres from the middle, outward over 0.
 */
export function roundFlights(o) {
  const { radius, wide, start, from, to, flights, riser, tread, landing, last, way, under } = { ...ROUND_FLIGHTS, ...o },
    each = Math.ceil((to - from) / riser / flights),
    rises = each * flights,
    rise = (to - from) / rises,
    middle = radius + wide / 2,
    half = wide / 2,
    turn = 2 * Math.asin(((each - 1) * tread) / 2 / middle),
    legs = [],
    ends = [];
  let angle = start;
  for (let i = 0; i < flights; i++) {
    const foot = placeAt(angle, middle),
      head = placeAt(angle + way * turn, middle),
      long = Math.hypot(head[0] - foot[0], head[1] - foot[1]),
      along = [(head[0] - foot[0]) / long, (head[1] - foot[1]) / long],
      y = from + i * each * rise;
    legs.push(blockFlight({ foot, way: along, steps: each, tread, wide, from: y, to: y + each * rise, under }));
    angle += way * (turn + (i + 1 < flights ? landing : last) / middle);
    ends.push({ angle, y: y + each * rise });
  }
  // to the right of one who climbs lies the outer side where the angle grows, the inner where it falls
  const side = way,
    run = (each - 1) * tread,
    // where a landing begins and ends, so far across: the uppermost ends square to the circle
    edge = (i, across) => (i < flights ? legs[i].at(0, side * across) : placeAt(ends.at(-1).angle, middle + across)),
    share = y => (y - from) / (to - from);
  return {
    ...{ ends, rises },
    steps: legs.flatMap(({ blocks }) =>
      blocks.map(({ points, up }) => ({ points: polygonArea(points) < 0 ? points.toReversed() : points, up, cuts: new Set() })),
    ),
    landings: legs.map((leg, i) => piece(leg.at(run, -half * side), leg.at(run, half * side), edge(i + 1, half), edge(i + 1, -half), { up: [under, ends[i].y] })), // prettier-ignore
    wall({ high = 1, thick = 0.4 } = {}) {
      const over = typeof high === 'function' ? high : () => high;
      return legs.flatMap((leg, i) => {
        const [near, far] = [half, half + thick],
          { y } = ends[i],
          low = leg.heightAt(0),
          top = (x, z) => {
            const [fx, fz] = leg.at(0),
              [hx, hz] = leg.at(run),
              part = Math.min(1, Math.max(0, ((x - fx) * (hx - fx) + (z - fz) * (hz - fz)) / run ** 2)),
              level = low + (y - low) * part;
            return level + over(share(level));
          };
        return [
          piece(leg.at(0, near * side), leg.at(0, far * side), leg.at(run, far * side), leg.at(run, near * side), { up: [under, top] }),
          piece(leg.at(run, near * side), leg.at(run, far * side), edge(i + 1, far), edge(i + 1, near), {
            // up to the first edge of the next flight's steps, or their two walls would meet in a notch
            up: [under, (x, z) => landingTop(i, x, z)],
          }),
        ];
        function landingTop(i, x, z) {
          const [ax, az] = leg.at(run, near * side),
            [bx, bz] = edge(i + 1, near),
            part = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2))),
            next = legs[i + 1]?.heightAt(0) ?? y,
            level = y + (next - y) * part;
          return level + over(share(Math.min(level, to)));
        }
      });
    },
    line: across =>
      legs.flatMap((leg, i) => {
        const at = (along, y) => {
          const [x, z] = leg.at(along, side * across);
          return [x, y, z];
        };
        const [x, z] = edge(i + 1, across);
        return [at(0, leg.heightAt(0)), at(run, ends[i].y), ...(i + 1 < flights ? [] : [[x, ends[i].y, z]])];
      }),
  };
}
