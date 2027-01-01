/**
 * The two junctions with lights and the breaks in the median: rounded kerbs, paved islands, and what is painted where people cross and cars stop. Places read
 * off the crossings on the map, and off the view from above where it has none.
 * @module
 */
import { roundOutline } from 'roamwright/geometry/ground/basin.js';
import { junctionKerbs } from 'roamwright/geometry/ground/junction-kerbs.js';
import { acrossRoad } from 'roamwright/geometry/ground/road-marks.js';
import { polygonArea } from 'roamwright/math/plane/polygon.js';
import { nearestOnLine } from 'roamwright/math/plane/along-line.js';
import { roadSheet } from '../outskirts.js';
import { APPROACHES, AT_LIGHTS, MIDDLES } from '../data/avenue.js';

const PAVED = { surface: 'asphalt', colour: 0xa09d9a, wear: 0.24, group: 'paving' },
  LIGHTS = [
    { x0: 650, z0: -1510, size: 165 },
    { x0: 935, z0: -1765, size: 165 },
  ],
  BREAKS = [
    { x0: 440, z0: -1335, size: 90 },
    { x0: 1150, z0: -1350, size: 75 },
    { x0: 1265, z0: -635, size: 60 },
    { x0: 1335, z0: -45, size: 95 },
    { x0: 615, z0: -1625, size: 85 },
    { x0: 610, z0: -1770, size: 80 },
  ];

/** The paved splitters at the lights, including the long wedge towards Ankuva. The planted medians run on beyond the junctions. */
export const splitterKerbs = () =>
  roadSheet().kerbs.filter(
    line =>
      LIGHTS.some(({ x0, z0, size }) => line.every(([x, z]) => x >= x0 && x <= x0 + size && z >= z0 && z <= z0 + size)) &&
      polygonArea(line) < 0,
  );

const pair = (a, b, green) => ({
  ends: [
    [a, 0],
    [b, 0],
  ],
  green,
});

const { GATE, CENTER, SHOPS, PARK, WEST, NORTH, EAST, MOSQUE } = APPROACHES;

/** The two lights in order from the gate, for createSignals. */
export const avenueSignals = {
  nodes: [
    { x: 752, z: -1429, phases: [pair(GATE, CENTER, 24), pair(SHOPS, PARK, 14)] },
    { x: 1025, z: -1686, phases: [pair(WEST, NORTH, 26), pair(EAST, MOSQUE, 18)] },
  ],
};

/**
 * @param {object} road One carriageway or slip lane, with its `leg` or `arm` and its line.
 * @returns {object[]} The crossings with lights on it, as `avenueCrossings` gives the others; `bare` for a line to stop at alone.
 */
export const signalCrossings = ({ leg, arm, line }) =>
  AT_LIGHTS.filter(({ on }) => on === (arm ?? leg)).map(({ at, light, stop = 0, bare = false }) => ({
    light,
    ...nearestOnLine(line, ...at),
    stop,
    bare,
    hump: 0,
  }));

/**
 * @param {object[]} roads Every row of the avenue, as driven.
 * @returns {{ x: number, z: number, light: number[] }[]} The lines painted before the lights, for `lines` of `planRoads`.
 */
export const linesAtLights = roads =>
  roads
    .flatMap(road => signalCrossings(road))
    .filter(({ light, stop, bare }) => light !== undefined && (stop || bare))
    .map(crossing => ({ at: acrossRoad(crossing, 0, crossing.stop)[0], light: [crossing.light, 0] }))
    .map(({ at: [x, z], light }) => ({ x, z, light }));

/**
 * @param {object[]} roads Every row of the avenue, as laid.
 * @param {object} asphalt The pavement and kerb of the road.
 * @returns {{ islands: object[], corners: object[], sweeps: object[] }} The paving of the islands, to be laid before the roads, the asphalt that rounds the corners, and those
 *   corners as `junctionKerbs` gives them.
 */
export function junctionAreas(roads, asphalt) {
  const all = [...roads, ...MIDDLES],
    turns = box => junctionKerbs(all, box, { corner: 8, nose: 0.7, open: 10 }),
    breaks = BREAKS.flatMap(turns),
    // two arms go on as one road: the square ends are covered
    joints = roads.flatMap(({ leg, line, width }) => (leg ? [] : [line[0], line.at(-1)].map(([x, z]) => roundOutline(x, z, width / 2))));
  return {
    sweeps: [...LIGHTS.flatMap(turns), ...breaks],
    islands: splitterKerbs().map(points => ({ ...PAVED, points })),
    corners: [
      // One resurfaced junction under the arms. The road sheet cuts it back to the final kerb, even at a rounded nose beyond both strips.
      ...LIGHTS.map(({ x0, z0, size }) => [
        [x0, z0],
        [x0 + size, z0],
        [x0 + size, z0 + size],
        [x0, z0 + size],
      ]),
      ...breaks.map(({ points }) => points),
      ...joints,
      ...MIDDLES.map(({ line: [[x, z]], width }) => roundOutline(x, z, width / 2)),
    ].map(points => ({ ...asphalt, points })),
  };
}
