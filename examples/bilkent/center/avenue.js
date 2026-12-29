/**
 * The broad walk outside the gate and the slabs down the east boulevard. The walk runs under the mouths of the side streets so the asphalt cuts it off at each kerb.
 * @module
 */
import { roundOutline } from 'roamwright/geometry/ground/basin.js';
import { ironCover } from 'roamwright/geometry/ground/drains.js';
import { nearestOnLine } from 'roamwright/math/plane/along-line.js';
import { roadMarks } from 'roamwright/geometry/ground/road-marks.js';

const WALK = { surface: 'asphalt', colour: 0xada9a8, wear: 0.19 },
  SLABS = { surface: 'flags', colour: 0xb5b3b2, wear: 0.45, seed: 1 },
  GUIDE = { surface: 'tactile', colour: 0xd2c8bb, wear: 0.56, seed: 6 },
  PAINT = { colour: 0xe0b857, width: 0.15, wear: 0.13 },
  WHITE = { colour: 0xdad9d4, width: 0.12, wear: 0.24 };

// Inbound, just before the main gate. The cover is abreast of the rubber strip, on the outer walk.
const HUMP = { high: 0.055, deep: 0.46, panel: 0.44, alternate: 0x77705e };

/**
 * @param {number[][]} line The carriageway going towards the campus.
 * @returns {object} The crest on the lane line and its right-hand normal.
 */
export const gateHump = line => nearestOnLine(line, 550.1, -1339.2);

function gateApproach({ line, width }, rise) {
  const {
      x,
      z,
      aside: [ax, az],
    } = gateHump(line),
    kerb = width / 2,
    at = d => [x + ax * d, z + az * d],
    [u, v] = at(kerb + 0.78);
  return [
    ...roadMarks([{ line: [at(0.5 - kerb), at(kerb - 0.5)], rise, colour: 0x393b3e, wear: 0.26, hump: HUMP }]).map(row => ({
      ...row,
      group: 'road',
    })),
    ...ironCover(u, v, { round: 0.32, frame: 0.03, group: 'paving' }),
  ];
}

/**
 * At the bends where a new street name starts, the outside kerb sweeps round the two square ends.
 * @param {object[]} roads The roads on the map, as laid.
 * @param {object} asphalt The same pavement and kerb as those of the road.
 * @returns {object[]} The paved turns.
 */
export function avenueCorners(roads, asphalt) {
  return roads.flatMap(({ leg, line, width }) => {
    const turns = leg === 'out' ? [line[0], line.at(-1)] : ['back', 'north', 'south', 'exit'].includes(leg) ? [line.at(-1)] : [];
    return turns.map(([x, z]) => ({ ...asphalt, points: roundOutline(x, z, width / 2) }));
  });
}

/**
 * @param {object[]} roads The roads on the map, as laid.
 * @returns {object[]} The paving outside the two campuses.
 */
export function avenueWalks(roads) {
  return roads.flatMap(({ leg, line, width }) => {
    if (!leg || leg === 'circle') return [];
    // East of the lights one row of flags lies between the kerb and the ribs, two beyond them.
    const east = leg === 'south' || leg === 'north',
      kerb = width / 2,
      rows = east
        ? [
            // The flag bond starts at the strip centre. The road cuts off the inward half of the first pair.
            { line, at: [kerb, kerb + 1.2], width: 0.9, ...SLABS },
            { line, at: [kerb + 0.6], width: 0.3, ...GUIDE },
            { line, at: [kerb + 1.7], width: 0.1, surface: 'granite', colour: 0xa8a5a3, wear: 0.5 },
          ]
        : [{ line, at: [kerb + 1], width: 2.08, ...WALK }];
    return roadMarks(rows).map(row => ({ ...row, group: 'paving', follows: true }));
  });
}

/**
 * @param {object[]} roads The roads on the map, as laid.
 * @param {number} rise The level of the asphalt, metres from the land.
 * @returns {object[]} Lane markings on the two-lane avenue. The narrower road east has no line between lanes.
 */
export function avenuePaint(roads, rise) {
  // Leave the median breaks and the slip road free of paint.
  const joins = new Set(roads.filter(({ leg }) => !leg || leg === 'slip').flatMap(({ line }) => [line[0].join(), line.at(-1).join()]));
  const lines = roads.flatMap(({ leg, line, width }) => {
    if (leg !== 'out' && leg !== 'back') return [];
    const inset = width / 2 - 0.34,
      breaks = line.flatMap((point, i) => (!i || i === line.length - 1 || joins.has(point.join()) ? [i] : []));
    return breaks.slice(1).flatMap((end, i) => {
      const stretch = { line: line.slice(breaks[i], end + 1), rise, ends: [6, 6] };
      return roadMarks([
        { ...stretch, dash: [3, 5], ...WHITE },
        { ...stretch, at: [inset, -inset], ...PAINT },
      ]).map(row => ({ ...row, group: 'road' }));
    });
  });
  const back = roads.find(road => road.leg === 'back');
  return [...lines, ...gateApproach(back, rise)];
}
