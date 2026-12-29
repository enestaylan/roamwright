/**
 * Builds a vehicle of today from the recipe of its kind (`vehicle-kinds.js`): its body, cut into panels, with all that is fixed to it and
 * seen in it, at five levels of detail, ready to be drawn many times over; and tells its shape: where its axles and its seats are.
 * Worker-safe.
 *
 * ```js
 * import { buildVehicle } from 'roamwright/geometry/vehicles/vehicle-build.js';
 *
 * buildVehicle('saloon', 0).triangles; // near, in full
 * buildVehicle('saloon', 2).triangles; // far off
 * ```
 *
 * @level whole
 * @need a car, a bus, a lorry, a tram of today or a vehicle of my own
 * @module
 */

import { Vector3 } from 'three';
import { assemble } from '../builder/assemble.js';
import { vehicleKind } from './vehicle-kinds.js';
import { VEHICLE_FACE, VEHICLE_LEVELS, VehicleMesh } from './vehicle-mesh.js';

const FARTHEST = VEHICLE_LEVELS.length - 1,
  NEAR_ENOUGH = 1e-6, // metres it may stand off its middle
  GOLDEN = 0.6180339887,
  CROWD = 8; // seats, from which it carries whoever comes and not a driver's friends

/**
 * What follows from the parts of a vehicle.
 * @typedef {object} VehicleShape
 * @property {number} length Metres from its front to its rear.
 * @property {number} width Metres, as broad as the shade under it.
 * @property {number[]} axles Its axles, metres behind its front, the foremost first.
 * @property {number[]} tracks How far apart the outsides of the two wheels on each axle are, metres; 0 where there is one, in the middle.
 * @property {number} radius The radius of its foremost wheel, metres.
 * @property {number[][]} seats The hips of those who sit in it, `[x, y, z]` about the middle of its length on the road, the driver's first.
 * @property {boolean} crowd Whether it carries whoever comes, as a bus does.
 */

const place = new Vector3(),
  placeOf = ({ at }) => place.setFromMatrixPosition(at).toArray();

// The joints of a name over all parts.
const allOf = (made, name) =>
  Object.values(made)
    .flat()
    .flatMap(joints => joints[name] ?? []);

// The driver first, then the rest in an order that leaves no end of any deck empty however few come.
const mingled = ([first, ...rest]) => [
  first,
  ...rest
    .map((seat, i) => ({ seat, turn: (i * GOLDEN) % 1 }))
    .sort((a, b) => a.turn - b.turn)
    .map(({ seat }) => seat),
];

// Its shape, and how far its middle lies before the place its parts were built about.
function shapeOfParts(made) {
  const ends = [...allOf(made, 'front'), ...allOf(made, 'back')],
    along = ends.map(end => placeOf(end)[2]);
  if (!ends.length) throw new Error('A vehicle needs a body or a chassis, which says where its front and its back are');
  const front = Math.max(...along),
    back = Math.min(...along),
    ahead = (front + back) / 2,
    hubs = allOf(made, 'hub')
      .map(({ at, radius }) => {
        const [x, , z] = placeOf({ at });
        return { s: front - z, track: Math.abs(x) * 2, radius };
      })
      .sort((a, b) => a.s - b.s),
    axles = hubs.filter(({ s }, i) => !i || s - hubs[i - 1].s > 0.01),
    seats = allOf(made, 'seats').map(seat => {
      const [x, y, z] = placeOf(seat);
      return [x, y, z - ahead];
    });
  return {
    ahead: Math.abs(ahead) > NEAR_ENOUGH ? ahead : 0,
    shape: {
      length: front - back,
      width: Math.max(...ends.map(({ wide = 0 }) => wide)),
      axles: axles.map(({ s }) => s),
      tracks: axles.map(({ track }) => track),
      radius: hubs[0]?.radius ?? 0.3,
      seats: seats.length > CROWD ? mingled(seats) : seats,
      crowd: seats.length > CROWD,
    },
  };
}

// Only assembly knows the driver's head behind a distant pane and the axles that throw spray onto the paint.
// The shell already put panel coordinates in these marks. Keep the distance to the seam in the first slot.
function markSurfaces({ face, mark }, head, { length, axles }) {
  const first = axles.length ? length / 2 - axles[0] : 0,
    last = axles.length ? length / 2 - axles.at(-1) : 0;
  for (let i = 0; i < face.length; i++) {
    const surface = face[i];
    if (surface === VEHICLE_FACE.pane) mark.set(head, i * 3);
    else if (surface === VEHICLE_FACE.paint || surface === VEHICLE_FACE.second || surface === VEHICLE_FACE.gloss) {
      mark[i * 3 + 1] = first;
      mark[i * 3 + 2] = last;
    }
  }
}

// Moves all that was built, so that the middle of its length is where it turns about.
function centre(parts, ahead) {
  const { position, wheel, face } = parts;
  for (let i = 0; i < face.length; i++) {
    position[i * 3 + 2] -= ahead;
    if (wheel[i * 3 + 1]) wheel[i * 3] -= ahead;
  }
}

/**
 * Builds one kind of vehicle.
 *
 * @param {string | import('./vehicle-kinds.js').VehicleKind} kind Its name, or its row.
 * @param {number} [level=0] 0 near, up to 4 farthest off.
 * @param {object} [options]
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.list] The world's own list, where a page has more than one world.
 * @returns {{ position: Float32Array, normal: Float32Array, face: Uint8Array, wheel: Float32Array, mark: Float32Array, index: Uint16Array,
 *   triangles: number, glass: object | null, shape: VehicleShape }} Its corners about the middle of its length on the road, facing +z. `face`: what
 *   each belongs to ({@link geometry/vehicles/vehicle-mesh!VEHICLE_FACE VEHICLE_FACE}); `wheel`: `[z, y, x]` of the axle a wheel's corner turns
 *   about, `y` 0 for all else and `x` 0 where the wheel does not steer; `mark`: as {@link VehicleMesh#corner} takes it; `glass`: the same of the
 *   panes and lenses one sees through, near by only.
 */
export function buildVehicle(kind, level = 0, { list } = {}) {
  const mesh = new VehicleMesh(),
    glass = new VehicleMesh(),
    made = assemble({ mesh, glass, level }, vehicleKind(kind, list).recipe),
    { shape, ahead } = shapeOfParts(made),
    parts = mesh.parts(),
    panes = glass.count ? glass.parts() : null,
    [head] = allOf(made, 'head'),
    [x, y, z] = head ? placeOf(head) : [0, 0, 0];
  for (const one of panes ? [parts, panes] : [parts]) {
    markSurfaces(one, [x, y, head ? z - ahead : 0], shape);
    if (ahead) centre(one, ahead);
  }
  return { ...parts, glass: panes, shape };
}

const shapes = new WeakMap();

/**
 * The shape of a kind, without a mesh of it: for traffic, for a harbour that leaves room, for who sits in it.
 *
 * @param {string | import('./vehicle-kinds.js').VehicleKind} kind Its name, or its row.
 * @param {object} [options]
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.list] The world's own list, where a page has more than one world.
 * @returns {VehicleShape} Built once for each row, and shared.
 */
export function shapeOf(kind, { list } = {}) {
  const row = vehicleKind(kind, list);
  if (!shapes.has(row)) shapes.set(row, buildVehicle(row, FARTHEST).shape);
  return shapes.get(row);
}
