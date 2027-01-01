/**
 * Whoever is about at the Odeon on a working day: who comes over the forecourt and in at its doors, sits in the sun on its steps and round its fountain; who has gone in to the rows, in ones, twos and
 * threes with a book, a sandwich or a telephone; and who keeps it swept.
 * @module
 */
import { solidsAround } from 'roamwright/geometry/premises/around-house.js';
import { heightOnFloors } from 'roamwright/motion/towns/foot-blocks.js';
import { joinWays } from 'roamwright/motion/towns/foot-net.js';
import { ringOf, rowAlong } from 'roamwright/motion/towns/place-spots.js';
import { createPrismField } from 'roamwright/motion/solids/prism-field.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { OUT, STAY } from '../life/hours.js';
import { AT, COURT, FOYER, HOUSE, LEVELS, STAGE_STEPS, STAIRS, SUNK, rows } from './figures.js';
import { buildForecourt } from './forecourt.js';
import { dressOdeon, dressStage } from './dressing.js';
import { buildBooths, buildFoyer, buildStage } from './house.js';
import { createMason } from './mason.js';
import { buildTowers } from './towers.js';
import { pianist, rehearsal } from './rehearsal.js';
import { concert } from './concert.js';

const SIDES = [1, -1],
  ROUND = 12.02, // metres from the middle that one goes round the stage: halfway between it and the first row, whose chairs stand close to the edge
  PAST_STEPS = 12.25, // and before the steps up to it
  TOP = 39.2, // and to which one climbs
  ROW_END = 2.2, // how far east of the middle a seat is taken: beyond it the row ends over a drop
  BEHIND = 0.2, // metres behind the middle of a chair that whoever sits in it is told to be
  DOORS = Math.PI / 2, // the main doors look east
  put = ([x, z]) => [x + AT.x, z + AT.z],
  at = (angle, radius) => [-Math.cos(angle) * radius, Math.sin(angle) * radius],
  arc = (radius, from, to, parts) => Array.from({ length: parts + 1 }, (_, i) => at(from + ((to - from) * i) / parts, radius)),
  roundAt = angle => (Math.abs(Math.abs(angle) - STAGE_STEPS.angle) < 0.1 ? PAST_STEPS : ROUND),
  way = (line, width = 2) => ({ line: line.map(put), width });

const IN_THE_ROWS = { read: 3, phone: 3, chat: 4, eat: 1.5, drink: 2, listen: 2, type: 1, write: 1 },
  ON_THE_STEPS = { chat: 4, phone: 2, drink: 2, eat: 1.5, read: 1.5 };

const inPlace = ({ points, y0, y1, floor }) => ({ points: points.map(put), y0: y0 + AT.y, y1: y1 + AT.y, floor }),
  built = (...builds) => {
    const mason = createMason({ isBare: true });
    for (const build of builds) build(mason);
    return mason.solids.map(inPlace);
  },
  isFloor = ({ floor }) => floor,
  FLOOR = AT.y + LEVELS.foyer;

/** What stands on the forecourt, and what within, for the heights people walk at and for whoever steps aside: they keep clear of its walls, columns, rails and parapets. */
function standing(theatre) {
  const instruments = solidsAround({ at: [AT.x, AT.z], y: FLOOR }, rehearsal, { grandPiano: ({ wide, long }) => [wide, long] });
  // Even a low stool is occupied. Passers-by cannot step over the seated player.
  for (const solid of instruments) solid.y1 = Math.max(solid.y1, solid.y0 + 0.8);
  const court = built(buildFoyer, buildForecourt, dressOdeon),
    towers = built(buildTowers),
    within = [...built(buildStage, mason => buildBooths(mason, theatre), dressStage), ...theatre.solids.map(inPlace)];
  return { court, towers, within, obstacles: createPrismField([...court, ...towers, ...within, ...instruments]) };
}

/** The height within, from the foyer's level up to the last row: nobody walks under the rows or the stage, so what lies beneath them is not asked for. */
const heightWithin = ({ towers, within }) =>
  heightOnFloors(() => FLOOR, [...towers.filter(isFloor), ...within.filter(isFloor).map(solid => ({ ...solid, y0: FLOOR }))]);

// From the side doors up to the round, about the stage, up every stair and along the cross aisle.
const waysWithin = aisle =>
  joinWays([
    way(Array.from({ length: 25 }, (_, i) => -1.42 + (2.84 * i) / 24).map(angle => at(angle, roundAt(angle)))),
    way(arc(aisle, -1.3, 1.3, 30)),
    ...SIDES.map(side => way([[SUNK.foot + 0.4, side * (HOUSE.tower.aside + 1.3)], [SUNK.foot - 0.4, side * 13.55], [2.6, side * 13.55], at(side * 1.62, 13), at(side * 1.42, ROUND)])), // prettier-ignore
    ...STAIRS.filter(stair => typeof stair === 'number').map(angle => way([at(angle, ROUND), at(angle, aisle), at(angle, TOP)], 1.2)),
    // onto the stage and round the orchestra's chairs to the doors of who plays
    ...SIDES.map(side => way([at(side * STAGE_STEPS.angle, PAST_STEPS), at(side * STAGE_STEPS.angle, 9.7), [-1.2, side * 9.3], [2.2, side * 8.1], [3.9, side * 7.75]], 0.8)), // prettier-ignore
  ]);

// Ones, twos and threes on chairs side by side, most of them low down and near a stair, by which they come along their row.
function seated({ seats, rows: steps }, count) {
  const random = mulberry32(4711),
    stairs = STAIRS.filter(stair => typeof stair === 'number'),
    angleOf = ({ x, z }) => Math.atan2(z, -x),
    taken = [],
    stays = [];
  for (let tries = 0; stays.length < count && tries < count * 40; tries++) {
    const first = Math.floor(random() ** 1.5 * seats.length),
      many = 1 + Math.floor(random() * 3),
      group = seats.slice(first, first + many),
      { x, z, row } = group[0],
      stair = stairs.reduce((best, angle) => (Math.abs(angle - angleOf(group[0])) < Math.abs(best - angleOf(group[0])) ? angle : best)),
      radius = Math.hypot(x, z),
      off = angleOf(group[0]) - stair;
    const isApart = taken.every(one => Math.hypot(one.x - x, one.z - z) > 3.2);
    if (!isApart || Math.abs(off) * radius > 6.5 || group.some(seat => seat.x > ROW_END) || group.some(seat => seat.row !== row) || Math.hypot(group.at(-1).x - x, group.at(-1).z - z) > many * 0.62) continue; // prettier-ignore
    taken.push(...group);
    // Companions spread along the row. Across it there is only 26 cm between the edge of the tread and the chair lips.
    const along = steps[row].inner + 0.13,
      parts = Math.ceil((Math.abs(off) * radius) / 1.6);
    stays.push({
      ...{ rest: 'sit', at: IN_THE_ROWS, minutes: [6, 28], busy: 3, roofed: true, narrow: true },
      yaw: group[0].yaw - off / 2,
      by: arc(along, stair, stair + off, parts)
        .slice(0, -1)
        .map(put),
      spots: group.map(seat => {
        const [px, pz] = put([seat.x - Math.sin(seat.yaw) * BEHIND, seat.z - Math.cos(seat.yaw) * BEHIND]);
        return { x: px, z: pz, y: AT.y + seat.y, perch: 0, yaw: seat.yaw };
      }),
    });
  }
  return stays;
}

function courtStays() {
  const { fountain } = COURT,
    ring = (from, to) =>
      Array.from({ length: 41 }, (_, i) => {
        const turn = from + ((to - from) * i) / 40;
        return put([fountain.x + Math.sin(turn) * fountain.radius, fountain.z + Math.cos(turn) * fountain.radius]);
      }),
    // on the steps before the doors, between the way up their middle and the rail at each side
    steps = SIDES.flatMap(side => {
      const line = Array.from({ length: 11 }, (_, i) => {
        const turn = side * (0.27 + (0.21 * (side > 0 ? 10 - i : i)) / 10);
        return put([HOUSE.glass.x - 0.6 + Math.cos(turn) * 8.98, Math.sin(turn) * 8.98]);
      });
      return rowAlong({ line, y: AT.y + LEVELS.plaza + 0.15 * 5, back: 0.37, rest: 'ground', at: ON_THE_STEPS, minutes: [4, 18], between: 2.2, seed: 5 + side, busy: 3 }); // prettier-ignore
    }),
    rim = rowAlong({ line: ring(3.4, 6.1), y: AT.y + LEVELS.court + 0.42 - 0.45, back: 0.36, at: ON_THE_STEPS, minutes: [4, 18], between: 4.5, seed: 8, busy: 3 }); // prettier-ignore
  const groups = [
    [27, 6.5],
    [31, -9],
    [24.5, -21],
    [35, 14],
    [26, 33],
    [40, -27],
    [57, 12],
    [23.8, 11.3], // before the window that is open
  ].map(([x, z], i) => {
    const [px, pz] = put([x, z]);
    return ringOf({ x: px, z: pz, count: 2 + (i % 3 === 1), wide: 0.55, turn: i * 1.7, rest: 'talk', minutes: [2, 8] });
  });
  return [...steps, ...rim, ...groups];
}

/**
 * @param {(x: number, z: number) => number} landAt The land's height, metres.
 * @returns {object[]} Those of the forecourt and those of the rows: options of `createPlacePeople`.
 */
export function odeonPeople(landAt) {
  const theatre = rows(),
    aisle = (theatre.walks[0].inner + theatre.walks[0].outer) / 2 + 0.2,
    day = { out: OUT, stay: STAY },
    stands = standing(theatre),
    { obstacles } = stands,
    main = { yaw: DOORS, busy: 3 },
    [doorX, doorZ] = put([HOUSE.glass.x, 0]),
    end = (x, z) => Object.fromEntries(put([x, z]).map((value, i) => ['xz'[i], value]));
  return [
    {
      ...{ heightAt: heightOnFloors(landAt, stands.court.filter(isFloor)), obstacles, day, count: 34, seed: 61, stays: courtStays() },
      ways: joinWays([
        // the pyramids of steps at both ends reach out to 33.8
        way(
          [
            [HOUSE.glass.x + 1.2, 0],
            [25, 0],
            [40, 0],
            [46, 7.5],
            [60, 9],
          ],
          4,
        ),
        way(
          [
            [36.5, COURT.north + 1],
            [36.5, -36],
            [27.5, -24],
            [26.5, -12],
            [25, 0],
            [26.5, 12],
            [27.5, 24],
            [36.5, 36],
            [36.5, COURT.south - 1],
          ],
          4,
        ),
        way(
          [
            [36.5, -36],
            [40, -26],
            [40, 0],
            [40, 20],
            [36.5, 36],
          ],
          4,
        ),
      ]),
      doors: [{ x: doorX, z: doorZ, ...main }, end(36.5, COURT.north + 1), end(36.5, COURT.south - 1), end(60, 9)],
    },
    {
      ...{
        heightAt: heightWithin(stands),
        gathering: concert(theatre),
        obstacles,
        day: { out: OUT, stay: STAY.map(([hour, share]) => [hour, Math.min(1, share * 1.5)]) },
        count: 44,
        seed: 67,
      },
      ways: waysWithin(aisle),
      doors: SIDES.map(side => ({ ...end((FOYER.ways[0] + FOYER.ways[1]) / 2, side * HOUSE.tower.aside), yaw: side > 0 ? 0 : Math.PI })),
      stays: [
        ...seated(theatre, 26),
        ringOf({ ...end(3, 3.4), y: AT.y + LEVELS.stage, count: 2, wide: 0.55, turn: 0.6, rest: 'talk', minutes: [3, 9], busy: 4 }),
      ],
    },
  ];
}

const WORKING = [[7.4, 0], [7.5, 1], [16.9, 1], [17, 0]], // prettier-ignore
  SETTING_UP = [[8.9, 0], [9, 1], [17.9, 1], [18, 0]], // prettier-ignore
  setsUp = spots => ({ y: AT.y + LEVELS.stage + 0.004, at: { carry: 3, point: 1, phone: 1, '': 1 }, minutes: [0.3, 1], hours: SETTING_UP, look: 'technician', spots: spots.map(([x, z, ...rest]) => [...put([x, z]), ...rest]) }), // prettier-ignore
  swept = (y, spots) => ({ y: AT.y + y, at: { sweep: 1 }, minutes: [0.3, 0.9], hours: WORKING, look: 'sweeper', spots: spots.map(([x, z, yaw]) => [...put([x, z]), yaw]) }); // prettier-ignore

/** Two sweepers, two technicians and a student rehearsing on stage, for `createPosts`. */
export const ODEON_POSTS = [
  swept(LEVELS.stage + 0.004, [[-9.6, -2, 1.2], [-9.7, 0.4, 1.6], [-9.5, 2.6, 1.9], [-9.4, 1.2, 4.4]]), // prettier-ignore
  setsUp([[2.6, 9.3, 1.5, 'pick'], [1.2, 9.2, -2.2], [2.2, 7.4, 1.2, 'point'], [-0.4, 9.7, 0.4]]), // prettier-ignore
  setsUp([[2.7, -9.2, 1.7, 'write'], [1.1, -8.4, -2.6], [-1.6, -9.3, -0.6]]), // prettier-ignore
  { ...pianist, hours: SETTING_UP },
  swept(LEVELS.plaza, [[33, -3, 1], [34.4, -5.2, 0.4], [33.6, -7.6, 2.2], [35.4, -6, 3.6]]), // prettier-ignore
];
