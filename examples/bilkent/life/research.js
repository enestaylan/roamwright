/**
 * The two walks past the research buildings. The west forecourt is a storey and a half above the garden.
 * Nobody cuts through the building between them or goes in at a closed door.
 * @module
 */
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { PLACE_PEOPLE } from 'roamwright/motion/towns/place-people.js';
import { ringOf } from 'roamwright/motion/towns/place-spots.js';
import { GARDEN_STAIR, GARDEN_WALKS, WEST_WALKS } from '../data/map.js';
import { STAY } from './hours.js';

const WORKDAY = [[0, 0], [6, 0], [8.5, 1], [17, 1], [19, 0.45], [22, 0]], // prettier-ignore
  day = { out: WORKDAY, stay: STAY },
  manners = { ...PLACE_PEOPLE, together: [0.52, 0.48, 0] };

const FORECOURTS = [
  {
    // North up the pavement on the far side of the crossing.
    paths: [...WEST_WALKS, { width: 1.4, line: '-190.6,179.1 -189.6,178 -189.9,176.5 -190.4,175.7 -191.35,169' }],
    ends: '-191.35,169 -179.5,151.6 -173.5,204',
    stays: [
      ringOf({ x: -185.45, z: 187.1, count: 2, wide: 0.61, turn: 1.2, rest: 'talk', minutes: [3, 9] }),
      { spots: [{ x: -179.5, z: 186.6, yaw: -1.9 }], rest: 'phone', minutes: [1, 4] },
    ],
    count: 6,
    seed: 611,
  },
  {
    // Along the apron below the steps, then between the two rows of canopy posts.
    paths: [...GARDEN_WALKS, GARDEN_STAIR, { width: 1.85, line: '-105,122.7 -98,123 -92,124 -90.4,125.5 -90.8,139' }],
    ends: '-90.8,139 -98.2,183.7',
    stays: [
      ringOf({ x: -101.2, z: 123.83, count: 2, wide: 0.58, turn: 1.65, rest: 'talk', minutes: [2, 8] }),
      { spots: [{ x: -96.6, z: 126.2, yaw: -2.7 }], rest: 'phone', minutes: [1, 3] },
    ],
    count: 8,
    seed: 612,
  },
];

/**
 * Walks for the campus crowd, with open ends on the ways beyond the two entrances.
 *
 * @param {(x: number, z: number) => number} heightAt Ground or stair tread height in metres.
 * @returns {object[]} Options for `createPlacePeople`, one per connected walk.
 */
export const researchVisitors = heightAt =>
  FORECOURTS.map(({ paths, ends, ...group }) => ({
    ...group,
    day,
    manners,
    heightAt,
    ways: paths.map(({ line, width }) => ({ line: readMapLine(line), width })),
    doors: readMapLine(ends).map(([x, z]) => ({ x, z })),
  }));
