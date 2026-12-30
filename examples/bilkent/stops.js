/**
 * The ring road, the stops of the campus shuttle on it, and the green shelters where people wait. "Tunus", below the main square, is the long one.
 * @module
 */
import { besideLine } from 'roamwright/geometry/ground/kerb-side.js';
import { smoothRoads } from 'roamwright/geometry/ground/smooth-roads.js';
import { besideWay } from 'roamwright/geometry/towns/way-places.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { buildStop, stopPaving, stopPlaces, stopSolids } from 'roamwright/geometry/towns/street-stop.js';
import { nearestOnLine } from 'roamwright/math/plane/along-line.js';
import { AVENUE_WALK } from './data/avenue.js';
import { SHELTER as GREEN_STOP } from './data/furniture.js';
import { POINTS, ROADS } from './data/map.js';
import { ENGINEERING, LIBRARY, STOPS_ON_RING } from './data/stops.js';
import { ROUND_ROADS, campusRoute, roadSheet } from './outskirts.js';

/** The way the shuttle goes round, `[x, z]`: down past the library, round by the rectorate and back up past the car parks. */
export const RING = campusRoute(road => road.ring);

// Buses keep a little to the right of the ring. A road narrower than most of it is driven nearer to its middle: there the way lies so much to the left of the road's own line.
const LEFT = { 5: -1.05, 6: -0.75 }; // metres, by the breadth of the road
// A southbound bus opens on the side of the glass shelter at 77. Turn onto its road
// at the fork below 78 and return by the one-way arm of the roundabout below 69.
const legs = ROADS.filter(({ dorms }) => dorms).sort((a, b) => a.dorms - b.dorms),
  [forkX, forkZ] = readMapLine(legs[1].line)[0],
  between = [RING.at(-1)];
legs.forEach(({ width, line }, i) => {
  const points = readMapLine(line);
  if (!i) {
    const distance = points.map(([x, z]) => Math.hypot(x - forkX, z - forkZ));
    points.length = distance.indexOf(Math.min(...distance)) + 1;
  }
  const [x, z] = between.at(-1),
    start = Number(Math.hypot(points[0][0] - x, points[0][1] - z) < 0.2);
  between.push(...(LEFT[width] ? besideLine(points, LEFT[width]) : points).slice(start));
});
/** The same as it is driven, a closed line over the islands and round the dormitories. */
export const CIRCUIT = [
  ...RING,
  ...smoothRoads([{ line: between, width: 7 }])[0].line.slice(1),
  ...campusRoute(({ drive }) => drive <= 4 && drive),
].filter(([x, z], i, route) => !i || Math.hypot(x - route[i - 1][0], z - route[i - 1][1]) > 0.2);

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

// The shelter beside the Mayfest lawn stands apart from the shuttle circuit (south-middle/106).
const mescit = besideWay(ROUND_ROADS, POINTS.mescit, { back: 3, isOnRoad: roadSheet().isOnRoad });
/** The Mescit stop and its frame for paving the foot of it. */
export const MESCIT = {
  ...GREEN_STOP,
  ...mescit,
  nx: -mescit.az,
  nz: mescit.ax,
  kind: 'stop',
  pick: 0.5,
  ribs: 3,
  frosted: [0.44, 0.48, 0.39],
  poster: true,
  fascia: 0.26,
};

// The ring by metres: the point `off` metres to the right of it at `s`, and the way it goes there.
const gone = [0];
for (let i = 1; i < CIRCUIT.length; i++)
  gone.push(gone[i - 1] + Math.hypot(CIRCUIT[i][0] - CIRCUIT[i - 1][0], CIRCUIT[i][1] - CIRCUIT[i - 1][1]));
function at(s, off) {
  const i = Math.max(1, gone.findIndex(metres => metres >= s)), // prettier-ignore
    [[ax, az], [bx, bz]] = [CIRCUIT[i - 1], CIRCUIT[i]],
    long = gone[i] - gone[i - 1],
    [ux, uz] = [(bx - ax) / long, (bz - az) / long],
    on = s - gone[i - 1];
  return { x: ax + ux * on - uz * off, z: az + uz * on + ux * off, ux, uz };
}

const stops = readMapLine(STOPS_ON_RING).map((point, i) => {
  const station = nearestOnLine(RING, ...point).along,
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

// The shelter at 77 has its own paving. The one at 69 is across the median, on the outward carriageway.
const canopy = UP_THE_HILL.shelters[0];
/** Stops on the driven circuit, including the one at the steps of 77. */
export const ringStops = [...STOPS, at(nearestOnLine(CIRCUIT, canopy.x, canopy.z).along + FORWARD, HALF + 0.4)];

/**
 * @param {(x:number,z:number)=>number} heightAt The paving beside the road.
 * @param {object} verge The ground under the trees at the ends of the avenue shelters.
 * @returns {object[]} The concrete slabs under the green shelters, with a narrow joint between consecutive roofs.
 */
export const shelterPads = (heightAt, verge) => [
  ...stopPaving(MESCIT, MESCIT, heightAt, { approach: 1.7, sides: 0.7, rear: 0.7, verge }),
  ...STOPS.flatMap(({ shelters, setbacks }) =>
    shelters.flatMap(frame =>
      stopPaving(frame, frame.form, heightAt, {
        rear: 1.5,
        // Take the slab level from the walk beyond the posts, keeping the narrower frontage on the avenue.
        sides: 1.5,
        apron: 0.48,
        approach: 1.5,
        ...(setbacks && { paving: AVENUE_WALK, verge, setbacks, apron: 0.18, approach: 1.8 }),
        // At the long stop the pavement rises by two metres. Keep only the bench bay level.
        ...(shelters.length > 1 && { ends: [-1.9, -1.9], sides: 2, apron: 0.18, approach: 2.35 }),
      }),
    ),
  ),
];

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
  return [...STOPS, UP_THE_HILL].flatMap(({ shelters, flag }) =>
    (flag ? [...shelters, flag] : shelters).flatMap(({ form, ...frame }) => {
      const placed = { ...frame, y: groundAt(frame.x, frame.z) },
        slope = shelters.length > 1 ? groundAt : undefined;
      faces.place(placed);
      buildStop(faces, form, slope);
      return stopSolids(placed, form, slope);
    }),
  );
}
