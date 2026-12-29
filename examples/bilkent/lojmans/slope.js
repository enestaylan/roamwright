/**
 * What stands on the slope under the staff's houses: the kindergarten with its green porch and small yard, the gardeners' glasshouse, their two huts and the old strip of a shed.
 * Outlines are the map's (OpenStreetMap contributors, ODbL); fronts and yard are after photographs.
 * @module
 */
import { SIDE, SURFACE } from 'roamwright/geometry/builder/city-surface.js';
import { C } from 'roamwright/geometry/builder/primitives.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { houseBody } from 'roamwright/geometry/premises/house-body.js';
import { buildGlasshouse, glasshouseBeds } from 'roamwright/geometry/towns/glasshouse.js';
import { buildMeshFence } from 'roamwright/geometry/towns/mesh-fence.js';
import { HOUSES } from '../data/houses.js';

const CREAM = 0xe0ddc5,
  GREEN = 0x86b96e,
  RED_TILES = { kind: 'pitched', slope: 0.42, eave: 1.1, surface: 'pantiles', colour: 0xb5745c, wear: 0.4, parts: 'wings' },
  EAVES = { kind: 'parapet', high: 0.3, out: 0.12, surface: 'metal', colour: 0xb9bcb8 };

const LOOKS = {
  // below, rooms behind yellow frames; above, a dark timber loggia under the eaves
  kindergarten: {
    windows: { band: true, every: 2.6, sill: 0.95, head: 2.7, panes: [1, 1], bar: 0.12, frame: 0x4a3526, room: 'school', sunk: 0.5 },
    ground: { windows: { every: 3.4, width: 2.3, sill: 0.7, head: 2.6, panes: [3, 1], bar: 0.09, frame: 0xc9b04a, room: 'school' } },
    base: { high: 0.35, out: 0.04, surface: 'concrete', colour: 0x9d988c },
  },
  porch: {
    windows: { band: true, every: 1.7, sill: 0.15, head: 2.7, panes: [2, 2], bar: 0.1, frame: 0xc9b04a, room: 'school' },
    wall: { surface: 'paint', colour: GREEN },
    only: [0],
  },
  hut: {
    windows: { every: 4.2, width: 1.3, sill: 0.95, head: 2, panes: [2, 1], bar: 0.07, frame: 0x6b5a48, room: 'office', stain: 0.4 },
    crown: EAVES,
  },
};

const KINDS = {
  kindergarten: {
    ...{ name: 'Anaokulu', storeys: [3.2, 3.1], colour: CREAM, look: 'kindergarten', roof: RED_TILES },
    fronts: [{ from: '266.1,-466.1', to: '252.2,-465.8', look: 'porch' }],
  },
  hut: { name: 'Bahçıvanlar', storeys: [2.9], colour: 0xe0ddcf, look: 'hut', roof: { kind: 'flat', surface: 'metal', colour: 0xd9d8d0 } }, // prettier-ignore
  redHut: { name: 'Bahçıvanlar', storeys: [2.7], colour: 0xcfc6b4, look: 'hut', roof: { ...RED_TILES, eave: 0.4, slope: 0.3 } },
};

const corner = text => readMapLine(text)[0],
  rows = HOUSES.filter(({ onSlope }) => onSlope);

/**
 * The plans of its houses.
 * @param {(x: number, z: number) => number} groundAt The bare land.
 * @returns {object[]} For `readBuilding`.
 */
export const slopePlans = groundAt =>
  rows
    .filter(({ onSlope }) => KINDS[onSlope])
    .map(({ onSlope, line }) => {
      const { fronts = [], ...kind } = KINDS[onSlope],
        points = readMapLine(line),
        y = Math.min(...points.map(([x, z]) => groundAt(x, z))) + 0.25;
      return houseBody({ ...kind, points, y, fronts: fronts.map(({ from, to, look }) => ({ look, from: corner(from), to: corner(to) })) }, { looks: LOOKS, groundAt }); // prettier-ignore
    });

const middleOf = points => [0, 1].map(axis => (Math.min(...points.map(p => p[axis])) + Math.max(...points.map(p => p[axis]))) / 2),
  GLASS = readMapLine(rows.find(({ onSlope }) => onSlope === 'glasshouse').line),
  YARD = readMapLine('254.6,-464.4 267.4,-464.4 267.4,-447.6 254.6,-447.6'); // beside the kindergarten's south end

/**
 * What this asks of the land and lays on it: the kindergarten's green yard and the plan of the glasshouse, both level.
 * @param {(x: number, z: number) => number} heightAt The bare land, metres.
 * @returns {{ grades: object[], areas: object[] }}
 */
export const slopeGround = heightAt => ({
  grades: [YARD, GLASS].map(points => ({ points, y: heightAt(Math.max(...points.map(([x]) => x)), middleOf(points)[1]), blend: 3 })),
  areas: [{ points: YARD, surface: 'grass', colour: 0x5f7a45, wear: 0.35 }],
});

const GLASSHOUSE = { at: middleOf(GLASS), turn: Math.PI / 2, spans: 2, span: 6.3, long: 28.4 };
/** Where plants grow under its glass, `[x, z]` each. */
export const SLOPE_BEDS = glasshouseBeds(GLASSHOUSE);

/**
 * The islands of the two car parks under the houses, earth within rough stones, and what stands on each: `box` its corners `x0,z0 x1,z1`, a tree `x,z` and its size. All else there is open
 * asphalt, bay by bay (satellite, and Street View of July 2020).
 */
export const LOT_ISLANDS = [
  { box: '287.6,-613.2 297.2,-610.8', ash: '290,-612 295,-612', size: 0.4 },
  { box: '306.2,-613 311.8,-610', redPlum: '309,-611.5', size: 0.82 },
  { box: '281.4,-534.4 286.4,-531.8', redPlum: '284,-533.1', size: 0.7 },
  { box: '298.2,-534.3 300.9,-531.7', ash: '299.5,-533', size: 0.62 },
  { box: '296.2,-524.8 306.4,-522.3', redPlum: '298,-523.6 301.3,-523.4 304.6,-523.6', size: 0.78 },
  { box: '287,-440.2 290.6,-437.9', ash: '288.8,-439', size: 0.3 },
  { box: '297,-440.2 304.2,-437.9', ash: '300.8,-439', size: 0.3 },
  { box: '290.3,-393.6 294.3,-390.4', redPlum: '292.2,-392', size: 0.86 },
  { box: '291.2,-383.2 294,-380.6', ash: '292.6,-381.9', size: 0.5 },
  { box: '297.6,-393.8 301.4,-391.8', standingJuniper: '298.5,-392.8 300.4,-392.8', size: 0.32 },
  { box: '303.4,-393.8 307.2,-391.8', standingJuniper: '304.4,-392.8 306.2,-392.8', size: 0.32 },
  { box: '299.6,-382.6 305,-379.4', redPlum: '302.3,-381', size: 1 },
].map(({ box, size, ...trees }) => {
  const [[x0, z0], [x1, z1]] = readMapLine(box);
  return {
    points: [[x0, z0], [x0, z1], [x1, z1], [x1, z0]], // prettier-ignore
    trees: Object.entries(trees).flatMap(([kind, at]) => readMapLine(at).map(([x, z]) => ({ kind, x, z, size }))),
  };
});

/** The outline of the strip shed, which the map does not have. */
export const SLOPE_SHEDS = [readMapLine('253.6,-430.4 258.8,-430.4 258.8,-405.6 253.6,-405.6')];

/**
 * Builds what is no house: the glasshouse, the yard's fence with its violet canopy and red shed, and the strip shed.
 * @param {import('roamwright/geometry/builder/city-surface.js').CityFaces} faces What it is added to. @param {(x: number, z: number) => number} groundAt Metres.
 * @returns {{ panes: object[], panels: object[], solids: object[] }} Its glass, its mesh, and what bars the way.
 */
export function buildSlope(faces, groundAt) {
  const glass = buildGlasshouse(faces, { ...GLASSHOUSE, y: groundAt(...GLASSHOUSE.at) }),
    { panels, solids } = buildMeshFence(faces, { line: YARD, closed: true, high: 1.3, post: 2.4, colour: 0x4f8a57, heightAt: groundAt, gates: [{ at: 21, width: 1.3, open: 1.3 }] }); // prettier-ignore
  const box = ([x, z], turn, [wide, high, deep], stuff, colour, wear, from = -0.3, sides = SIDE.all - SIDE.bottom) => {
    const [ax, az] = [Math.cos(turn), Math.sin(turn)],
      y = groundAt(x, z);
    faces.use(SURFACE[stuff], C(colour), wear);
    faces.place({ x, y, z, ax, az, nx: -az, nz: ax });
    faces.slab([-wide / 2, wide / 2], [from, high], [-deep / 2, deep / 2], sides);
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, w]) => [x + (ax * u * wide - az * w * deep) / 2, z + (az * u * wide + ax * w * deep) / 2]); // prettier-ignore
    return { points: corners, y0: y - 0.3, y1: y + high };
  };
  // a red shed, and a canopy of violet cloth on four posts
  solids.push(box([256.3, -459.4], Math.PI / 2, [7.6, 2.3, 2.6], 'metal', 0xb0403a, 0.3));
  const [cx, cz, turn] = [262.6, -459.2, 0.42];
  for (const [u, w] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    const [x, z] = [cx + 1.9 * (u * Math.cos(turn) - w * Math.sin(turn)), cz + 1.9 * (u * Math.sin(turn) + w * Math.cos(turn))];
    solids.push(box([x, z], turn, [0.09, 2.55, 0.09], 'metal', 0xd8d6cf, 0.3));
  }
  box([cx, cz], turn, [4.4, 2.66, 4.4], 'cloth', 0xa78bb4, 0.2, 2.55, SIDE.all);
  // the strip shed behind the glasshouse: low blocks under patched sheets
  solids.push(box([256.2, -418], Math.PI / 2, [23, 1.9, 3.8], 'concrete', 0xa99f90, 0.8));
  box([256.2, -418], Math.PI / 2, [23.6, 2.02, 4.4], 'metal', 0xa08070, 0.95, 1.9, SIDE.all);
  return { panes: glass.panes, panels, solids: [...solids, ...glass.solids] };
}
