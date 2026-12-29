/** The ground of the square: blocks and plazas by their true kerbs on one sheet of asphalt, what is painted on it, and the red steps. @module */
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { roadMarks } from 'roamwright/geometry/ground/road-marks.js';
import { kerbBags } from 'roamwright/geometry/towns/beside-line.js';
import { stepStand } from 'roamwright/geometry/towns/step-stand.js';
import { createOutlineField } from 'roamwright/math/plane/outline-field.js';
import { softCorners } from 'roamwright/math/plane/soft-corners.js';
import { BLOCKS, CROSSINGS, PLAZAS, STREETS } from './map.js';
import { holes, refuse, stairRoom, wearOf } from './pavement.js';
import { isOnFoot } from './streets.js';
import { houses } from './towers.js';

const RISE = 0.15, // metres of a kerb
  ALONG = 0.506, // across the avenue, east and south, so the long joints follow it
  PAVEMENT = { rise: RISE, group: 'pavement', wear: 0.6, turn: ALONG },
  CORNER = 6, // metres over which a kerb goes round a corner
  NOSE = 0.03, // metres its edge has been rounded off by wheels and feet
  LANE = 3.15,
  BICYCLES = 1.9; // metres of the green strip at the avenue's east kerb

const kerbOf = line => softCorners(readMapLine(line), CORNER);

const middle = ([[ax, az], [bx, bz]]) => [(ax + bx) / 2, (az + bz) / 2],
  widthOf = ([[ax, az], [bx, bz]]) => Math.hypot(bx - ax, bz - az),
  crossings = CROSSINGS.map(readMapLine);

// Seventh Avenue between two crossings: its lanes, the bicycles' strip on the left of who drives south, and the line to stop at.
function avenueMarks() {
  const avenue = readMapLine(STREETS.find(({ name }) => name === 'Seventh Avenue').line),
    over = crossings
      .filter(ends => widthOf(ends) > 12.5 && avenue.some(([x, z], i) => i && passes(avenue[i - 1], [x, z], middle(ends))))
      .sort((a, b) => middle(a)[1] - middle(b)[1]);
  return over.slice(1).flatMap((to, i) => {
    const from = over[i],
      line = [middle(from), middle(to)],
      long = widthOf(line);
    if (long < 32) return []; // over a street
    const wide = Math.min(widthOf(from), widthOf(to)),
      free = wide - BICYCLES - 0.8,
      lanes = Math.max(2, Math.floor(free / LANE)),
      left = -wide / 2 + BICYCLES + 0.8,
      ends = [2.6, 5.4];
    return [
      { line, ends, at: [-wide / 2 + BICYCLES / 2 + 0.25], width: BICYCLES, colour: 0x3c7a55, wear: 0.5 },
      { line, ends, at: [left - 0.4], width: 0.15 },
      { line, ends, at: Array.from({ length: lanes - 1 }, (_, k) => left + (free / lanes) * (k + 1)), dash: [3, 9] },
      { line: [[...stop(line, long, -wide / 2 + BICYCLES + 0.6)], [...stop(line, long, wide / 2 - 0.4)]], width: 0.5 },
    ];
  });
}
// A point 4.6 m before the end of a stretch and so far to the right of it.
function stop([[ax, az], [bx, bz]], long, right) {
  const [ux, uz] = [(bx - ax) / long, (bz - az) / long];
  return [bx - ux * 4.6 - uz * right, bz - uz * 4.6 + ux * right];
}
function passes([ax, az], [bx, bz], [x, z]) {
  const long = Math.hypot(bx - ax, bz - az),
    along = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / long;
  return along > -6 && along < long + 6 && Math.abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / long < 7;
}

/** The red steps over the ticket booth, alight day and night. */
export const redSteps = stepStand({
  ...{ x: 48.7, z: -128.6, yaw: -0.489, y: RISE },
  ...{ width: 10, back: 15.5, deep: 17.6, high: 5, steps: 27 },
  tread: { surface: 'lamp', colour: 0xee1f3d, wear: 0 },
  nose: { width: 0.05, surface: 'lamp', colour: 0xb00d26, wear: 0 },
  strip: { high: 0.045, colour: 0x3a0a12 },
});

/** What stands along the kerbs of the avenue and the streets that cross it: lamps, whose arms reach out over the roadway. */
export const fittings = lampRows();
function lampRows() {
  const rows = STREETS.flatMap(({ name, line, width }) => {
    const every = name === 'Seventh Avenue' ? 27 : 34;
    return readMapLine(line).flatMap(([bx, bz], i, points) => {
      if (!i) return [];
      const [ax, az] = points[i - 1],
        long = Math.hypot(bx - ax, bz - az),
        [ux, uz] = [(bx - ax) / long, (bz - az) / long];
      return Array.from({ length: Math.floor(long / every) }, (_, k) => {
        const along = (k + 0.5) * (long / Math.floor(long / every)),
          side = (k + i) % 2 ? 1 : -1,
          out = side * (width / 2 + 0.75);
        // it looks out over the road: a quarter turn from the way along it
        return { x: ax + ux * along - uz * out, z: az + uz * along + ux * out, ax: -ux * side, az: -uz * side };
      });
    });
  });
  return rows.map((row, leg) => ({ kind: 'lamp', y: RISE, pick: 0.9, leg, ...row }));
}

// What years of use have left on it, near where one walks.
const NEAR = 260,
  builtAt = createOutlineField(houses.map(({ footprint }) => footprint)),
  openAt = createOutlineField([stairRoom]),
  isNear = ([x, z]) => Math.hypot(x, z) < NEAR,
  pavements = [...BLOCKS, ...PLAZAS].map(kerbOf).filter(points => points.some(isNear)),
  worn = wearOf({
    pavements,
    roads: STREETS.map(({ line, width }) => ({ line: readMapLine(line), width: width * 0.7 })),
    isPavement: (x, z) => isNear([x, z]) && isOnFoot(x, z) && builtAt(x, z) < 0 && openAt(x, z) < 0,
    isRoad: (x, z) => isNear([x, z]) && !isOnFoot(x, z),
  });
/** The iron and the litter of the streets, rows for `placeThings` that are made as one comes near. */
export const strewn = [
  ...worn.things,
  ...kerbBags(pavements, {
    ...refuse,
    isFree: (x, z) => isOnFoot(x, z) && builtAt(x, z) < 0 && crossings.every(([[ax, az], [bx, bz]]) => Math.min(Math.hypot(x - ax, z - az), Math.hypot(x - bx, z - bz)) > 5), // prettier-ignore
  }),
];

/** What `createLaidLand` lays. */
export const ground = {
  size: 1296,
  // what one sees of it is `horizon.js`
  round: { size: 12960, cell: 648, isDrawn: false },
  cell: 8,
  bound: 560,
  holes,
  base: { surface: 'asphalt', colour: 0x6a6a6c, wear: 0.6, seed: 2 },
  areas: [
    // half of each gutter lies under the pavement beside it
    ...worn.areas,
    ...BLOCKS.map(line => ({
      ...PAVEMENT,
      points: kerbOf(line),
      surface: 'flags',
      colour: 0x86857f,
      seed: 4,
      edge: { width: 0.18, colour: 0xaaa69e, nose: NOSE },
    })),
    ...PLAZAS.map(line => ({
      ...PAVEMENT,
      points: kerbOf(line),
      surface: 'precast',
      colour: 0x827f79,
      edge: { width: 0.18, colour: 0x8f8d88, nose: NOSE },
    })),
    ...roadMarks([
      ...crossings.map(line => ({
        line,
        bars: { long: 4, wide: 0.6, gap: 0.62 },
        plates: { rise: RISE, group: 'pavement', wide: 2.6, inset: 0.8 },
      })),
      ...avenueMarks(),
    ]),
    ...redSteps.areas,
  ],
};
