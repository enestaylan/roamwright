/**
 * The ring road, the stops of the campus shuttle on it, and the green shelters where people wait. "Tunus", below the main square, is the long one.
 * @module
 */
import { smoothRoads } from 'roamwright/geometry/ground/smooth-roads.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { STOP_FORM, buildStop, stopPlaces } from 'roamwright/geometry/towns/street-stop.js';
import { ROADS } from './data/map.js';

const lineOf = i => readMapLine(ROADS[i].line);

// Leave the westbound carriageway at the fork beside 78, pass 77 and the canteen, then take the roundabout back to the faculties.
const hill = [...lineOf(152).slice(0, 9), ...[22, 214, 213, 201, 286, 284, 285, 24, 154, 155].flatMap(lineOf)],
  same = ([ax, az], [bx, bz]) => Math.hypot(ax - bx, az - bz) < 0.2,
  around = [...lineOf(50), [-12.7, -259.1], ...lineOf(6), ...lineOf(53), ...hill, ...lineOf(52)];
/** The way the shuttle goes round, `[x, z]`, bent as the roads are: down past the library, round the dormitories and back up past the car parks. */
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

/** Those by the dormitories, their shelters alone: the one below 69. Yurt, on the avenue behind the campus, and the pane of glass on dark steel over the steps of 77. */
const UP_THE_HILL = {
  shelters: [
    {
      x: -186.1,
      z: 545.0,
      ax: -0.059,
      az: -0.998,
      nx: 0.998,
      nz: -0.059,
      form: {
        long: 6.4,
        deep: 2.1,
        high: 2.8,
        roof: 'glass',
        back: null,
        bench: false,
        poster: false,
        lit: false,
        post: false,
        paint: [0.022, 0.026, 0.028],
      },
    },
    { x: -91.2, z: 424, ax: -0.844, az: -0.536, nx: 0.536, nz: -0.844, form: { ...FORM, long: 4.6 } },
  ],
};

// The stop at 77 already has its own canopy and paving. The other shelter is across the median, on the outward carriageway.
export const ringStops = [...STOPS, at(nearestOnRing([UP_THE_HILL.shelters[0].x, UP_THE_HILL.shelters[0].z]) + FORWARD, HALF + 0.4)];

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
 * @param {{ shelters: object[] }[]} [stops] Which; all of them unless given.
 * @returns {object[]} What is solid of them, for `addHouses`.
 */
export function buildStops(faces, groundAt, stops = [...STOPS, UP_THE_HILL]) {
  return stops.flatMap(({ shelters }) =>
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
