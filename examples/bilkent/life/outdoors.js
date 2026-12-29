/**
 * Where people go and stay out of doors on the campus, for `createPlacePeople`: the ways of the map, the doors they lead to, and the benches, rims, steps and corners of the square where
 * somebody is always sitting, reading, eating or talking.
 * @module
 */
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { joinWays } from 'roamwright/motion/towns/foot-net.js';
import { onBench, onFlight, ringOf, rowAlong } from 'roamwright/motion/towns/place-spots.js';
import { HOUSES } from '../data/houses.js';
import { PATHS, STEPS, WATERS } from '../data/map.js';
import { LEVELS } from '../levels.js';
import { spots } from '../place.js';
import { BOWL } from '../square.js';
import { BENCHES, ROUNDED } from '../things.js';
import { STAFF_HOUSES, staffDoors, staffWays, yardStays } from '../staff-quarter.js';
import { entrances } from './entrances.js';
import { OUT, STAY } from './hours.js';

/** What hands are at on a bench or a rim, and on the steps. */
const ON_A_BENCH = { chat: 5, phone: 3, drink: 3, read: 2, eat: 1.5, type: 1 },
  ON_STEPS = { chat: 5, phone: 2, drink: 2.5, eat: 1.5, read: 1.5, write: 0.5 };

// Over the paving, where the map has no line: across the square and the terrace, and along the main road to the bus stop.
const OVER_PAVING = [
  { width: 5, line: '-49.6,20.6 -38,20.4 -22,21.2 -10,20.6' },
  { width: 3, line: '-49.6,14.6 -38,20.4 -28.6,17.7' },
  { width: 3, line: '-10,20.6 -22,21.2 -28.6,17.7' },
  { width: 3, line: '-26.6,-52 -34,-58.6 -50,-50.6 -63,-46.6 -100.6,-37.2' },
  { width: 3, line: '46.3,16.4 58.5,16.5 82.3,16.7 104,18' }, // the car park by L
  { width: 3, line: '-4.5,68.7 0.1,69 28,71.7 38.3,79.5 52.8,98.5 90.7,102.1' }, // the lane by G
  { width: 4, line: '0.3,-62 -12,-70 -24.4,-70' },
];

/** The parts of the campus, each with people of its own: the ground they keep to, `[x0, z0, x1, z1]`, how many there are at the busiest hour, and what is theirs alone. */
const PARTS = [
  {
    ...{ name: 'square', within: [-118, -134, 116, 200], count: 300 },
    rings: '-43.2,17.4 -20.6,23.6 -13.6,16.6 -36.4,16.2 -47.6,24.2 -47,59.4 -21.6,60.4 -31,-49 2.6,-57 6.6,-64.6 -30.8,99.6 -46,104 12.6,116.4 -6.4,120 -52,28.6 -11.6,41',
  },
  {
    ...{ name: 'arts', within: [-118, 186, 116, 348], count: 120 },
    rings: '-40,300 -36,306 -33.6,280 -8,281 14,280.6 26,298 -24,200.4 -29,240 47.6,322 14,331',
  },
  // the staff's quarter and the market: a few on their way, somebody on a bench, children in the yard with whoever minds them
  { ...{ name: 'quarter', within: [22, -660, 262, -330], count: 120 }, rings: `${yardStays.rings} ${yardStays.play}`, benches: yardStays.benches, doors: staffDoors },
]; // prettier-ignore

const areaOf = line => readMapLine(line),
  boxOf = points => [0, 1].map(axis => points.map(point => point[axis])).flatMap(values => [Math.min(...values), Math.max(...values)]),
  isInside = ({ points, box: [x0, x1, z0, z1] }, x, z) => x > x0 && x < x1 && z > z0 && z < z1 && insidePolygon(points, x, z),
  walls = [...HOUSES, ...STAFF_HOUSES].map(({ line }) => areaOf(line)),
  waters = [WATERS.square, WATERS.bubble, WATERS.channel].map(areaOf),
  barred = [...walls, ...waters].map(points => ({ points, box: boxOf(points) })),
  isIn = ([x0, z0, x1, z1], x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1,
  ways = joinWays([...[...PATHS, ...STEPS, ...OVER_PAVING].map(({ line, width }) => ({ line: readMapLine(line), width })), ...staffWays]);

// The pieces of the ways that lie within a part.
const waysWithin = within =>
  ways.flatMap(({ line, width }) => {
    const pieces = [[]];
    for (const point of line)
      if (isIn(within, ...point)) pieces.at(-1).push(point);
      else pieces.push([]);
    return pieces.filter(({ length }) => length > 1).map(piece => ({ line: piece, width }));
  });

// Where a way ends at no house, one comes from beyond and goes on out of sight.
function openEnds(lines) {
  const met = ([x, z]) => lines.reduce((sum, { line }) => sum + line.filter(([px, pz]) => Math.hypot(px - x, pz - z) < 1).length, 0);
  return lines
    .flatMap(({ line }) => [line[0], line.at(-1)])
    .filter(point => met(point) === 1 && !walls.some(points => nearOutline(points, point)))
    .map(([x, z]) => ({ x, z, busy: 0.6 }));
}
const nearOutline = (points, [x, z]) =>
  points.some(([ax, az], i) => {
    const [bx, bz] = points[(i + 1) % points.length],
      [dx, dz] = [bx - ax, bz - az],
      share = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(x - ax - dx * share, z - az - dz * share) < 4;
  });

const HEART = [-56, 8, -4, 68], // the square about the pool, where nobody finds a bench free by day
  benchStays = within =>
    BENCHES.filter(({ x, z }) => isIn(within, x, z)).map(({ x, z, looks }) => ({
      ...onBench({ x, z, yaw: looks, at: ON_A_BENCH, minutes: [3, 14] }),
      busy: isIn(HEART, x, z) ? 6 : 2,
    }));

// The benches in a yard, `x,z,turn` as `staff-quarter.js` sets them: turned by eighths of a circle, one looks away from their backs.
const yardBenches = benches =>
  benches
    .split(' ')
    .filter(Boolean)
    .map(place => {
      const [x, z, turn] = place.split(',').map(Number);
      return {
        ...onBench({
          x,
          z,
          yaw: Math.atan2(-Math.sin((turn * Math.PI) / 4), Math.cos((turn * Math.PI) / 4)),
          at: ON_A_BENCH,
          minutes: [4, 18],
        }),
        busy: 3,
      };
    });

// On the rim of the main pool, all round but for the arc at the terrace, and on the bowl of the science fountain.
const RIM = { y: 0.42 - 0.45, rest: 'sit', back: 0.2, at: ON_A_BENCH, minutes: [2, 9], busy: 5 }; // as high as its stone, less what the seat of whoever sits is over the ground
const rimStays = () =>
  ['-36.4,28.1 -44.2,27.8', '-15,29.1 -26.6,28.6', '-44.5,29 -45.2,47', '-15.8,48.6 -15,30'].flatMap((line, i) =>
    rowAlong({ ...RIM, line: readMapLine(line), between: 1.5, seed: i }),
  );
function bowlStays() {
  const { x, z, first, deep, high } = BOWL,
    { y } = LEVELS.find(({ name }) => name === 'science');
  return [2, 3, 5, 6, 8].flatMap(row => {
    const r = first + (row - 1) * deep + 0.3,
      line = Array.from({ length: 13 }, (_, i) => {
        const turn = (0.2 + (0.9 * i) / 12) * Math.PI;
        return [x + Math.cos(turn) * r, z + Math.sin(turn) * r];
      });
    return rowAlong({ line, y: y + row * high, perch: high, rest: 'ground', at: ON_STEPS, minutes: [3, 15], between: 4.5, seed: row });
  });
}
const BROAD = 4.5; // metres from which a flight has room for whoever sits on it
const flightStays = (within, groundAt) =>
  STEPS.flatMap(({ line, count, width }, i) => {
    const [from, to] = readMapLine(line);
    if (!(count >= 5) || width < BROAD || !isIn(within, ...from)) return [];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]),
      [ux, uz] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long],
      [y0, y1] = [groundAt(from[0] - ux * 0.5, from[1] - uz * 0.5), groundAt(to[0] + ux * 0.5, to[1] + uz * 0.5)];
    return onFlight({ from, to, y0, y1, steps: count, width, count: width > 6 ? 6 : 3, seed: i, at: ON_STEPS, minutes: [2, 10], busy: 2 });
  });
const ringStays = rings =>
  readMapLine(rings).map(([x, z], i) => ringOf({ x, z, count: 2 + (i % 2), wide: 0.55, turn: i * 1.9, rest: 'talk', minutes: [1.5, 6] }));

// The bus stop: they look down the road for it.
const STOP = '-60,-45.4 -61.4,-45.1 -63.2,-44.6 -65.6,-44 -67,-43.7';
const stopStays = () =>
  readMapLine(STOP).map(([x, z], i) => ({
    ...(i % 3 === 1
      ? ringOf({ x, z, count: 2, wide: 0.45, turn: 0.4, rest: 'talk' })
      : { spots: [{ x, z, yaw: Math.PI + 0.7 - i * 0.2 }], rest: i % 2 ? 'wait' : 'phone' }),
    ...{ minutes: [3, 9], busy: 3 },
  }));

/**
 * The people out of doors of each part of the campus.
 *
 * @param {(x: number, z: number) => number} groundAt The ground's height, metres: on stairs, the step's.
 * @returns {object[]} Options of `createPlacePeople`.
 */
export function campusOutdoors(groundAt) {
  const { x: ownX, z: ownZ, free } = spots['statue-man'],
    kept = { x: ownX, z: ownZ, r: free + 0.3 };
  return PARTS.map(({ name, within, count, rings, benches = '', doors = [] }, i) => {
    const own = waysWithin(within),
      isSquare = name === 'square';
    return {
      ways: own,
      doors: [...doors, ...entrances.filter(({ x, z }) => isIn(within, x, z)), ...openEnds(own)],
      stays: [
        ...benchStays(within),
        ...yardBenches(benches),
        ...flightStays(within, groundAt),
        ...ringStays(rings),
        ...(isSquare ? [...rimStays(), ...bowlStays(), ...stopStays()] : []),
      ],
      blocks: [...ROUNDED, kept, ...BENCHES.map(({ x, z }) => ({ x, z, r: 1.1 }))],
      heightAt: groundAt,
      isFree: (x, z) => !barred.some(area => isInside(area, x, z)),
      day: { out: OUT, stay: STAY },
      ...{ count, seed: 40 + i },
    };
  });
}
