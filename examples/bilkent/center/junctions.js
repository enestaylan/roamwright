/**
 * The two junctions with lights and the breaks in the median: rounded kerbs, paved islands, and what is painted where people cross and cars stop. Places read
 * off the crossings on the map, and off the view from above where it has none.
 * @module
 */
import { roundOutline } from 'roamwright/geometry/ground/basin.js';
import { junctionKerbs, trafficIslands } from 'roamwright/geometry/ground/junction-kerbs.js';
import { nearestOnLine } from 'roamwright/math/plane/along-line.js';
import { MIDDLES } from '../data/avenue.js';

const PAVED = { surface: 'asphalt', colour: 0xa09d9a, wear: 0.24, group: 'paving' },
  LIGHTS = [
    { x0: 675, z0: -1510, size: 150 },
    { x0: 935, z0: -1765, size: 165 },
  ],
  BREAKS = [
    { x0: 440, z0: -1335, size: 90 },
    { x0: 1150, z0: -1350, size: 75 },
    { x0: 1265, z0: -635, size: 60 },
    { x0: 1335, z0: -45, size: 95 },
    { x0: 615, z0: -1625, size: 85 },
  ],
  ISLAND = 9; // metres from kerb to middle: a deeper piece of land is a lawn

// Each number identifies a controlled approach, including the other half of its crossing.
// The free turns have their own yield lines. Durations are estimates.
const GATE = 0,
  CENTER = 1,
  SHOPS = 2,
  PARK = 3,
  WEST = 4,
  NORTH = 5,
  EAST = 6,
  MOSQUE = 7;
const pair = (a, b, green) => ({
  ends: [
    [a, 0],
    [b, 0],
  ],
  green,
});

/** The two lights in order from the gate, for createSignals. */
export const avenueSignals = {
  nodes: [
    { x: 752, z: -1429, phases: [pair(GATE, CENTER, 24), pair(SHOPS, PARK, 14)] },
    { x: 1025, z: -1686, phases: [pair(WEST, NORTH, 26), pair(EAST, MOSQUE, 18)] },
  ],
};

// Where one crosses, on which carriageway, and how far before it the cars stop. `bare` is a line to stop at with no crossing.
const CROSSINGS = [
  { light: GATE, on: 'back', at: [734.3, -1426] },
  { light: GATE, on: 'out', at: [738.1, -1419.3], stop: -2.5 },
  { light: CENTER, on: 'back', at: [761.2, -1440.2], bare: true },
  { light: SHOPS, on: 'lights in', at: [742.3, -1438.4], stop: -2.6 },
  { light: SHOPS, on: 'lights out', at: [750.6, -1443.8] },
  { on: 'lights from east', at: [756.3, -1451.3], stop: -2.5 },
  { on: 'lights to west', at: [727.4, -1434.9] },
  { light: PARK, on: 'park out', at: [755.4, -1418.2], stop: -2.2 },
  { on: 'park out', at: [755.8, -1412.2], bare: true },
  { on: 'park out', at: [756.2, -1410.2] },
  { light: WEST, on: 'out', at: [1014.4, -1664.9], stop: -2.6 },
  { light: WEST, on: 'back', at: [1006.1, -1672.7] },
  { light: EAST, on: 'south', at: [1034.3, -1662.2] },
  { light: EAST, on: 'north', at: [1047, -1677.4], stop: -2.6 },
  { on: 'south right', at: [1057, -1683.8], stop: -2.5 },
  { on: 'slip', at: [1023.5, -1647], stop: -2.5 },
  { light: NORTH, on: 'north in', at: [1032.9, -1706.2], bare: true },
  { light: MOSQUE, on: 'west in', at: [1007.6, -1692], bare: true },
];

/**
 * @param {object} road One carriageway or slip lane, with its `leg` or `arm` and its line.
 * @returns {object[]} The crossings with lights on it, as `avenueCrossings` gives the others; `bare` for a line to stop at alone.
 */
export const signalCrossings = ({ leg, arm, line }) =>
  CROSSINGS.filter(({ on }) => on === (arm ?? leg)).map(({ at, light, stop = 0, bare = false }) => ({
    light,
    ...nearestOnLine(line, ...at),
    stop,
    bare,
    hump: 0,
  }));

/**
 * @param {object[]} roads Every row of the avenue, as laid.
 * @param {object} asphalt The pavement and kerb of the road.
 * @returns {{ islands: object[], corners: object[], sweeps: object[] }} The paving of the islands, to be laid before the roads, the asphalt that rounds the corners, and those
 *   corners as `junctionKerbs` gives them.
 */
export function junctionAreas(roads, asphalt) {
  const all = [...roads, ...MIDDLES],
    sweeps = [...LIGHTS, ...BREAKS].flatMap(box => junctionKerbs(all, box, { corner: 8, nose: 0.7, open: 10 })),
    // two arms go on as one road: the square ends are covered
    joints = roads.flatMap(({ leg, line, width }) => (leg ? [] : [line[0], line.at(-1)].map(([x, z]) => roundOutline(x, z, width / 2))));
  return {
    sweeps,
    islands: LIGHTS.flatMap(box => trafficIslands(all, box))
      .filter(({ depth }) => depth < ISLAND)
      .map(({ points }) => ({ ...PAVED, points })),
    corners: [
      ...sweeps.map(({ points }) => points),
      ...joints,
      ...MIDDLES.map(({ line: [[x, z]], width }) => roundOutline(x, z, width / 2)),
    ].map(points => ({ ...asphalt, points })),
  };
}
