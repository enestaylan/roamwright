/**
 * The ring road, the stops of the campus shuttle on it, and the green shelters where people wait. "Tunus", below the main square, is the long one.
 * @module
 */
import { smoothRoads } from 'roamwright/geometry/ground/smooth-roads.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { buildStop, stopPaving, stopPlaces, stopSolids } from 'roamwright/geometry/towns/street-stop.js';
import { AVENUE_WALK } from './data/avenue.js';
import { ENGINEERING, LIBRARY, STOPS_ON_RING, TURNS } from './data/stops.js';
import { campusRoute } from './outskirts.js';

const around = [
  ...campusRoute(({ ring }) => ring - 1).slice(0, -1),
  ...readMapLine(TURNS),
  ...campusRoute(({ ring }) => (ring === 1 ? 1 : 0)).slice(1),
];
/** The way the shuttle goes round, `[x, z]`, on the bends of the roads: down past the library, round by the rectorate and back up past the car parks. */
export const RING = smoothRoads([{ line: around, width: 7 }])[0].line;

const HALF = 3.5, // of the road, metres
  PAD = { width: 5.4, over: 2.5, off: HALF + 2.75 },
  WALK = HALF + 1.55, // how far from the middle of the road one walks along the kerb
  SHELTER = HALF + 3.6,
  FORWARD = 4.7, // metres the front door of the bus is before the middle of the shelter
  EVERY = 3; // metres between two points of a pad

/** Bottle-green steel under white barrel roofs, with a bench of slats. */
const GREEN = [0.015, 0.04, 0.027],
  SCREEN = { frosted: [0.98, 0.87, 0.56], ribs: 3, fascia: 0.32 },
  SHORT = { ...SCREEN, long: 4.2 },
  LONG = { ...SCREEN, long: 7.4, ribs: 5, high: 2.72 },
  FLAG = { long: 0, paint: GREEN, plate: [0.48, 0.115, 0.018], postHeight: 2.64, plateSize: [0.31, 0.4] },
  FORM = { deep: 1.5, high: 2.35, roof: 'arched', cover: [0.95, 0.97, 0.95], poster: false, paint: GREEN, plate: [0.75, 0.2, 0.015] };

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
  const station = nearestOnRing(point),
    // At the library a strip of parallel parking separates the walk from the through lane.
    parking = point.join() === LIBRARY ? 2.95 : 0,
    // How much narrower the walk becomes at each end of the slab, where the parking kerb bends.
    setbacks = parking ? [0.76, 0.35] : point.join() === ENGINEERING ? [0.6, 0.6] : null,
    half = i ? 2.1 : 11.7,
    front = at(station + FORWARD, HALF + 0.4),
    strip = off => {
      const many = Math.ceil((2 * (half + PAD.over)) / EVERY);
      return Array.from({ length: many + 1 }, (_, n) => at(station - half - PAD.over + (2 * (half + PAD.over) * n) / many, off)).map(({ x, z }) => [x, z]);
    },
    shelters = (i ? [0] : [-7.8, 0, 7.8]).map((along, index) => {
      const { x, z, ux, uz } = at(station + along, SHELTER + parking);
      return { x, z, ax: ux * -1, az: uz * -1, nx: uz, nz: -ux, form: { ...FORM, ...(i ? SHORT : LONG), post: !setbacks && index === 0 } };
    });
  // The uphill stops have a separate flag on the verge, edge-on from the opposite pavement.
  const { x, z, ux, uz } = at(station - 3.52, SHELTER + parking - 1.02),
    flag = setbacks ? { x, z, ax: -ux, az: -uz, nx: uz, nz: -ux, form: FLAG } : null;
  return { x: front.x, z: front.z, flag, setbacks, pad: strip(PAD.off + parking), walk: strip(WALK + parking), shelters };
}); // prettier-ignore

/** Each stop: where the front door of the bus comes to stand (`x`, `z`), its paving (`pad`), the line one walks along at the kerb and its shelters with a separate flag where the walk has a verge. */
export const STOPS = stops;
const written = line => line.map(([x, z]) => `${x.toFixed(1)},${z.toFixed(1)}`).join(' ');

/**
 * @param {(x:number,z:number)=>number} heightAt The paving beside the road.
 * @param {object} verge The ground under the trees at the ends of the avenue shelters.
 * @returns {object[]} The concrete slabs under the green shelters, with a narrow joint between consecutive roofs.
 */
export const shelterPads = (heightAt, verge) =>
  STOPS.flatMap(({ shelters, setbacks }) =>
    shelters.flatMap(frame =>
      stopPaving(frame, frame.form, heightAt, {
        apron: 0.18,
        // At the long stop the pavement rises by two metres. Keep only the bench bay level.
        ...(shelters.length > 1 ? { ends: [-1.9, -1.9], sides: 2, approach: 2.35, rear: 1.5 } : { sides: 1.5, approach: 1.8 }),
        ...(setbacks && { paving: AVENUE_WALK, verge, setbacks, rear: 1.5 }),
      }),
    ),
  );

/** Grade the paths to meet the road even where the avenue already has a walk. */
export const PADS = STOPS.map(({ pad, setbacks }) => ({ width: PAD.width, line: written(pad), gradeOnly: !!setbacks }));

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
  return STOPS.flatMap(({ shelters, flag }) =>
    (flag ? [...shelters, flag] : shelters).flatMap(({ form, ...frame }) => {
      const placed = { ...frame, y: groundAt(frame.x, frame.z) },
        slope = shelters.length > 1 ? groundAt : undefined;
      faces.place(placed);
      buildStop(faces, form, slope);
      return stopSolids(placed, form, slope);
    }),
  );
}
