/**
 * Puts up the railings, low walls and wire beside the ways, and lays the steps and the yard that belong to them. Where they stand is in `data/way-rails.js`.
 * @module
 */
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { guardFlight } from 'roamwright/geometry/ground/outdoor-flight.js';
import { IRON_FENCES, buildIronFence } from 'roamwright/geometry/towns/iron-fence.js';
import { placesAlong } from 'roamwright/math/plane/along-line.js';
import { insetPolygon } from 'roamwright/math/plane/polygon.js';
import { DORM_WIRE, DRIVE_WALL, LANDING_RAILS, LOT_STEPS, PORTAL_WALLS, TUBES, WEST_WIRE, YARD } from './data/way-rails.js';

const laid = row => ({ ...row, line: readMapLine(row.line) }),
  tubes = TUBES.map(laid),
  landings = LANDING_RAILS.map(laid),
  drive = laid(DRIVE_WALL),
  portal = PORTAL_WALLS.lines.map(line => ({ line: readMapLine(line) })),
  dorms = laid(DORM_WIRE),
  INSET = 0.1; // metres from the yard's edge to its wire

/** The outline of the yard's wall, `[x, z]`; nothing grows in it. */
export const YARD_OUTLINE = readMapLine(YARD.line);

/** Lines on the verge, `[x, z]`. */
export const RAIL_LINES = [...tubes, drive, ...portal, dorms].map(({ line }) => line).concat([[...YARD_OUTLINE, YARD_OUTLINE[0]]]);

/** The edges of the paved landings and their retaining walls. */
export const LANDING_LINES = landings.map(({ line }) => line);

const room = (line, r, spacing = 1.2) => placesAlong(line, spacing).map(({ x, z }) => ({ x, z, r }));

/** Clearance for the tips of branches along a rail or wall. Overlapping circles leave at least 10 cm at the narrowest point. */
export const railMargins = () => [...RAIL_LINES, ...LANDING_LINES].flatMap(line => room(line, 0.25, 0.36));

// what stands before the wire may come nearer; the shrubs behind the drive's wall must not reach over it
const ROOM = new Map([
  [dorms.line, 0.75],
  [drive.line, 2.7],
]);

/** Places that plants, benches and bins keep away from, metres: behind a railing nobody would reach them. */
export const RAIL_ROOM = [
  ...[...RAIL_LINES, ...LANDING_LINES].flatMap(line => room(line, ROOM.get(line) ?? 1.15)),
  ...[LOT_STEPS, YARD.steps].flatMap(({ from, to, width }) =>
    placesAlong([from, to], 0.8).map(({ x, z }) => ({ x, z, r: width / 2 + 0.9 })),
  ),
];

/** Country wire, outside the planted strips along the campus paths. */
export const BOUNDARY = WEST_WIRE.map(laid);

/** The wire along the road, at the yard and on the way to the dormitories, as `buildMeshFence` takes it; the yard's stands on its own level ground. */
export const RAIL_WIRES = [
  dorms,
  ...BOUNDARY,
  { ...YARD.wire, line: insetPolygon(YARD_OUTLINE, INSET), closed: true, gates: [YARD.gate], heightAt: () => YARD.y },
];

/**
 * The yard's ground and its wall.
 * @returns {object} One level patch, as `layGround` takes its paving.
 */
export const yardGround = () => ({
  ...{ surface: 'concrete', colour: YARD.concrete, wear: 0.55, seed: 7 },
  ...{ points: YARD_OUTLINE, y: YARD.y },
  edge: { width: 0.22, y: YARD.y + 0.03, surface: 'concrete', colour: YARD.wall, wear: 0.65 },
});

/**
 * The paving at the foot of the wall beside EE's portal; it follows the ground.
 * @returns {object} One area, as `layGround` takes its paving.
 */
export const portalWalk = () => ({
  surface: 'concrete',
  colour: PORTAL_WALLS.walk.colour,
  wear: 0.5,
  points: readMapLine(PORTAL_WALLS.walk.line),
});

/**
 * The two flights that go with them: down to the car park and up to the yard.
 * @returns {object[]} Flights with their cheeks and rails, as `layGround` takes them.
 */
export const railFlights = () => [
  guardFlight({
    ...{ from: LOT_STEPS.from, to: LOT_STEPS.to, steps: LOT_STEPS.count, width: LOT_STEPS.width },
    ...{ landings: [{ after: LOT_STEPS.count, long: LOT_STEPS.landing }], surface: 'granite', colour: LOT_STEPS.colour, wear: 0.4 },
    cheeks: { width: 0.12, rise: 0.02, surface: 'concrete', colour: 0x9b8b7a },
    rail: { surface: 'paint', colour: LOT_STEPS.rail, thick: 0.06, every: 9 },
  }),
  guardFlight({
    ...{ from: YARD.steps.from, to: YARD.steps.to, steps: YARD.steps.count, width: YARD.steps.width, y1: YARD.y },
    ...{ surface: 'concrete', colour: YARD.concrete, wear: 0.6 },
    cheeks: { width: 0.14, rise: 0.04, surface: 'concrete', colour: YARD.wall },
    rail: { surface: 'paint', colour: YARD.wire.colour, bars: 1 },
  }),
];

/**
 * Builds the tube railings and the low walls; the wire is `RAIL_WIRES`, for `buildMeshFence`.
 * @param {import('roamwright/geometry/builder/city-surface.js').CityFaces} faces What they are added to.
 * @param {(x: number, z: number) => number} groundAt The laid ground.
 * @returns {{ points: number[][], y0: number, y1: number }[]} What one cannot walk through, metres.
 */
export const buildWayRails = (faces, groundAt) => [
  ...buildIronFence(faces, { ...IRON_FENCES.bent, stuff: 'paint', runs: [...tubes, ...landings], heightAt: groundAt }).solids,
  ...buildIronFence(faces, { ...drive, heightAt: groundAt }).solids,
  ...buildIronFence(faces, { ...PORTAL_WALLS, runs: portal, heightAt: groundAt }).solids,
];
