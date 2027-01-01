/**
 * The small things on the outer walls of a house of today: a camera under its dark dome, the lamp over a side door, the box of a wireless network, the alarm's, the meters' beside a door.
 * They go into the faces of the wall, so that they cost no draw of their own, and the lamp and the alarm's light burn by night. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { layWallService } from 'roamwright/geometry/premises/wall-services.js';
 *
 * const faces = new CityFaces(); // its frame stands at the foot of the wall and looks out of it
 * layWallService(faces, 'doorLamp', [0, 2.6]);
 * layWallService(faces, 'camera', [0.9, 2.9]);
 * ```
 *
 * @level part
 * @need security cameras, bulkhead lamps, wifi boxes, alarm boxes and meter boxes on the walls of a house
 * @module
 */
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { layRound } from '../builder/city-round.js';
import { C } from '../builder/primitives.js';

const WHITE = C(0xe4e5e2),
  GREY = C(0xa9aca8),
  DARK = C(0x1c1f22),
  GAS = C(0xd3b13a),
  WARM = C(0xffe2b0),
  RED = C(0xd23a2a),
  BACK = -0.03, // metres into the wall, so that none hangs before it where a plinth steps back
  CLOSED = SIDE.all - SIDE.back,
  DOWN = [0, -1, 0];

function camera(faces, u, v) {
  const out = 0.2;
  faces.use(SURFACE.paint, WHITE, 0.25);
  faces.slab([u - 0.055, u + 0.055], [v - 0.07, v + 0.07], [BACK, 0.02], CLOSED);
  faces.slab([u - 0.02, u + 0.02], [v + 0.01, v + 0.05], [0.02, out], CLOSED);
  layRound(faces, [u, v + 0.05, out], DOWN, [[1e-3, 0], [0.07, 0], [0.07, 0.06]], 10); // prettier-ignore
  faces.use(SURFACE.paint, DARK, 0.05);
  layRound(faces, [u, v - 0.01, out], DOWN, [[0.062, 0], [0.056, 0.03], [0.034, 0.053], [1e-3, 0.062]], 10); // prettier-ignore
}

function doorLamp(faces, u, v) {
  faces.use(SURFACE.metal, GREY, 0.4);
  faces.slab([u - 0.16, u + 0.16], [v - 0.075, v + 0.075], [BACK, 0.045], CLOSED);
  faces.use(SURFACE.lamp, WARM, 0.35);
  faces.slab([u - 0.13, u + 0.13], [v - 0.05, v + 0.05], [0.045, 0.1], CLOSED);
  faces.use(SURFACE.metal, GREY, 0.4);
  for (const at of [-0.07, 0.07]) faces.slab([u + at - 0.004, u + at + 0.004], [v - 0.062, v + 0.062], [0.045, 0.112], CLOSED);
}

function network(faces, u, v) {
  // The case and its aerials stand proud of the raised stone at the foot of a wall.
  faces.use(SURFACE.paint, WHITE, 0.2);
  faces.slab([u - 0.11, u + 0.11], [v - 0.11, v + 0.11], [BACK, 0.09], CLOSED);
  for (const at of [-0.08, 0.08]) faces.bar([u + at, v + 0.1, 0.07], [u + at, v + 0.27, 0.07], 0.007);
}

function alarm(faces, u, v) {
  faces.use(SURFACE.paint, WHITE, 0.3);
  faces.slab([u - 0.13, u + 0.13], [v - 0.16, v + 0.16], [BACK, 0.08], CLOSED);
  faces.use(SURFACE.lamp, RED, 0.6);
  faces.slab([u - 0.05, u + 0.05], [v - 0.21, v - 0.16], [0.012, 0.07], CLOSED);
}

function meters(faces, u, v) {
  for (const [at, wide, high, colour] of [
    [-0.29, 0.44, 0.58, GREY],
    [0.25, 0.5, 0.42, GAS],
  ]) {
    const [left, right] = [u + at - wide / 2, u + at + wide / 2];
    faces.use(SURFACE.paint, colour, 0.45);
    faces.slab([left, right], [v, v + high], [BACK, 0.17], CLOSED);
    faces.slab([left - 0.012, right + 0.012], [v + high, v + high + 0.016], [BACK, 0.2], CLOSED);
    faces.slab([left + 0.025, right - 0.025], [v + 0.025, v + high - 0.03], [0.17, 0.182], CLOSED); // its door
    faces.bar([right - 0.1, v - 0.4, 0.05], [right - 0.1, v, 0.05], 0.014);
    faces.use(SURFACE.paint, DARK, 0.1);
    faces.slab([left + 0.09, right - 0.13], [v + high * 0.55, v + high * 0.76], [0.182, 0.196], CLOSED);
  }
}

// Metres either side, below and above. Reserve extra room by openings and other fittings.
// The camera's dome is wider than its plate, and the aerial and red beacon need clear wall too.
const SERVICES = {
  camera: { lay: camera, caseSize: [0.07, 0.072, 0.07], reserved: [0.16, 0.1, 0.12] },
  doorLamp: { lay: doorLamp, caseSize: [0.16, 0.075, 0.075], reserved: [0.2, 0.1, 0.1] },
  network: { lay: network, caseSize: [0.11, 0.11, 0.28], reserved: [0.15, 0.14, 0.3] },
  alarm: { lay: alarm, caseSize: [0.13, 0.21, 0.16], reserved: [0.18, 0.24, 0.2] },
  meters: { lay: meters, caseSize: [0.522, 0.4, 0.596], reserved: [0.56, 0.42, 0.64] },
};

/** The names of what {@link layWallService} can lay. */
export const WALL_SERVICES = Object.freeze(Object.keys(SERVICES));

const serviceOf = name => {
  if (!SERVICES[name]) throw new RangeError(`On a wall there is no "${name}". It is one of ${WALL_SERVICES.join(', ')}.`);
  return SERVICES[name];
};

/**
 * The room one takes of a wall.
 *
 * @param {string} name One of {@link WALL_SERVICES}.
 * @param {number[]} at `[u, v]` of its middle, or of the foot of the meters: metres along the wall and up it.
 * @param {boolean} [tight=false] Use the dimensions of the part itself, without the space kept free round it.
 * @returns {{ u0: number, u1: number, v0: number, v1: number }} As the holes of a front are told.
 */
export function wallServiceRoom(name, [u, v], tight = false) {
  const { caseSize, reserved } = serviceOf(name),
    [wide, below, above] = tight ? caseSize : reserved;
  return { u0: u - wide, u1: u + wide, v0: v - below, v1: v + above };
}

/**
 * Lays one on a wall.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to; its frame has the wall in its plane and looks out of it.
 * @param {string} name One of {@link WALL_SERVICES}.
 * @param {number[]} at As {@link wallServiceRoom} takes it.
 */
export function layWallService(faces, name, [u, v]) {
  serviceOf(name).lay(faces, u, v);
}
