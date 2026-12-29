/**
 * The broad walk outside the gate and the slabs down the east boulevard. The walk runs under the mouths of the side streets so the asphalt cuts it off at each kerb.
 * @module
 */
import { roundOutline } from 'roamwright/geometry/ground/basin.js';
import { roadMarks } from 'roamwright/geometry/ground/road-marks.js';

const WALK = { surface: 'concrete', colour: 0x95969a, wear: 0.54 },
  SLABS = { surface: 'flags', colour: 0x989794, wear: 0.45 },
  GUIDE = { surface: 'tile', colour: 0xb69e76, wear: 0.56 },
  PAINT = { colour: 0xc4a24b, width: 0.14, wear: 0.47 },
  WHITE = { colour: 0xdad9d4, width: 0.12, wear: 0.46 };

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
    const east = leg === 'south' || leg === 'north',
      at = [width / 2 + 1],
      rows = roadMarks([{ line, at, width: 2.08, ...(east ? SLABS : WALK) }, ...(east ? [{ line, at, width: 0.38, ...GUIDE }] : [])]);
    return rows.map((row, i) => ({ ...row, group: 'paving', seed: i ? 30 : 2, follows: true }));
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
  return roads.flatMap(({ leg, line, width }) => {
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
}
