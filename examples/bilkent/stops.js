/**
 * The ring road, the stops of the campus shuttle on it, and the green shelters where people wait. "Tunus", below the main square, is the long one.
 * @module
 */
import { besideLine } from 'roamwright/geometry/ground/kerb-side.js';
import { smoothRoads } from 'roamwright/geometry/ground/smooth-roads.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { STOP_FORM, buildStop, stopPlaces } from 'roamwright/geometry/towns/street-stop.js';
import { ROADS } from './data/map.js';

const lineOf = i => readMapLine(ROADS[i].line);

// Buses keep a little to the right of the ring. A road narrower than most of it is driven nearer to its middle: there the ring lies so much to the left of the road's own line. Without its ends, which the next road has.
const LEFT = { 5: -1.05, 6: -0.75 }, // metres, by the breadth of the road
  narrow = (i, isBack) => {
    const line = lineOf(i);
    return besideLine(isBack ? line.reverse() : line, LEFT[ROADS[i].width]).slice(1, -1);
  };
const same = ([ax, az], [bx, bz]) => Math.hypot(ax - bx, az - bz) < 0.2,
  // at the south end over the islands to the dormitories, round between them and back
  dormitories = [
    ...[...lineOf(153), ...lineOf(23), ...narrow(168), ...narrow(213, true), ...narrow(214, true), ...narrow(22, true)],
    ...[...lineOf(151).filter(([x]) => x > -188), ...lineOf(148), ...lineOf(155)],
  ],
  around = [...lineOf(50), [-12.7, -259.1], ...lineOf(6), ...lineOf(53), ...dormitories, ...lineOf(52).slice(1)];
/** The way the shuttle goes round, `[x, z]`, bent as the roads are: down past the library, round between the dormitories and by the rectorate, and back up past the car parks. */
export const RING = smoothRoads([{ line: around.filter((point, i) => !i || !same(point, around[i - 1])), width: 7 }])[0].line;

const TUNUS = '-64.4,-44.1',
  STOPS_ON_RING = `${TUNUS} -128.2,-34.1 2.4,-223.6 -17.7,-223.6 -186.6,-48.8 -2.3,-153.9`,
  HALF = 3.5, // of the road, metres
  PAD = { width: 5.4, over: 2.5, off: HALF + 2.75 },
  WALK = HALF + 1.55, // how far from the middle of the road one walks along the kerb
  SHELTER = HALF + 3.6,
  FORWARD = 4.7, // metres the front door of the bus is before the middle of the shelter
  EVERY = 3; // metres between two points of a pad

/** Bottle-green steel under white barrel roofs, with a bench of slats. */
const GREEN = [0.012, 0.07, 0.04],
  FORM = { deep: 1.5, high: 2.35, roof: 'arched', cover: [0.72, 0.74, 0.72], poster: false, paint: GREEN, plate: [0.75, 0.2, 0.015] };

// The ring by metres: the point `off` metres to the right of it at `s`, and the way it goes there.
const gone = [0];
for (let i = 1; i < RING.length; i++) gone.push(gone[i - 1] + Math.hypot(RING[i][0] - RING[i - 1][0], RING[i][1] - RING[i - 1][1]));
function at(s, off) {
  const i = Math.max(1, gone.findIndex(metres => metres >= s)), // prettier-ignore
    [[ax, az], [bx, bz]] = [RING[i - 1], RING[i]],
    long = gone[i] - gone[i - 1],
    [ux, uz] = [(bx - ax) / long, (bz - az) / long],
    on = s - gone[i - 1];
  return { x: ax + ux * on - uz * off, z: az + uz * on + ux * off, ux, uz };
}
function nearestOnRing([x, z]) {
  let [best, least] = [0, Infinity];
  for (let s = 1, i = 1; s < gone.at(-1); s += 0.5) {
    while (gone[i] < s) i++;
    const [[ax, az], [bx, bz]] = [RING[i - 1], RING[i]],
      share = (s - gone[i - 1]) / (gone[i] - gone[i - 1]),
      off = Math.hypot(ax + (bx - ax) * share - x, az + (bz - az) * share - z);
    if (off < least) [best, least] = [s, off];
  }
  return best;
}

const stops = readMapLine(STOPS_ON_RING).map((point, i) => {
  const s = nearestOnRing(point),
    half = i ? 2.1 : 11.7,
    front = at(s + FORWARD, HALF + 0.4),
    strip = off => {
      const many = Math.ceil((2 * (half + PAD.over)) / EVERY);
      return Array.from({ length: many + 1 }, (_, n) => at(s - half - PAD.over + (2 * (half + PAD.over) * n) / many, off)).map(({ x, z }) => [x, z]);
    },
    shelters = (i ? [0] : [-7.8, 0, 7.8]).map(along => {
      const { x, z, ux, uz } = at(s + along, SHELTER);
      return { x, z, ax: ux * -1, az: uz * -1, nx: uz, nz: -ux, form: { ...FORM, long: i ? 4.2 : 7.4 } };
    });
  return { x: front.x, z: front.z, pad: strip(PAD.off), walk: strip(WALK), shelters };
}); // prettier-ignore

/** Each stop: where the front door of the bus comes to stand (`x`, `z`), its paving (`pad`), the line one walks along at the kerb and its shelters. */
export const STOPS = stops;
const written = line => line.map(([x, z]) => `${x.toFixed(1)},${z.toFixed(1)}`).join(' ');

/** The paving of the stops, as rows of paths. */
export const PADS = STOPS.map(({ pad }) => ({ width: PAD.width, line: written(pad) }));

/**
 * Where one waits at a stop.
 * @param {typeof STOPS[number]} stop
 * @returns {{ sits: object[], stands: object[] }} Spots in the world, looking at the road; `at` is the middle of the shelter, which stands level there.
 */
export function waitingAt({ shelters }) {
  const spots = kind =>
    shelters.flatMap(({ x, z, ax, az, nx, nz, form }) =>
      stopPlaces(form)[kind].map(([u, v]) => ({ x: x + ax * u + nx * v, z: z + az * u + nz * v, yaw: Math.atan2(nx, nz), at: [x, z] })),
    );
  return { sits: spots('sits'), stands: spots('stands') };
}

/**
 * Builds the shelters.
 * @param {import('roamwright/geometry/builder/city-surface.js').CityFaces} faces
 * @param {(x: number, z: number) => number} groundAt
 * @returns {object[]} What is solid of them, for `addHouses`.
 */
export function buildStops(faces, groundAt) {
  return STOPS.flatMap(({ shelters }) =>
    shelters.map(({ form, ...frame }, i) => {
      const { x, z, ax, az, nx, nz } = frame,
        y = groundAt(x, z),
        { long, deep } = { ...STOP_FORM, ...form },
        corner = (u, v) => [x + ax * u + nx * v, z + az * u + nz * v];
      faces.place({ ...frame, y });
      buildStop(faces, { ...form, ...(i > 0 && { post: false }) });
      return { points: [corner(-long / 2, -deep / 2 - 0.05), corner(long / 2, -deep / 2 - 0.05), corner(long / 2, -deep / 2 + 0.5), corner(-long / 2, -deep / 2 + 0.5)], y0: y - 0.5, y1: y + 2.3 };
    }),
  ); // prettier-ignore
}
