/**
 * A fixed car park barrier with an arm that rests across the drive or stands lifted. For a gate that moves use the barrier in machines/gate-kinds.js.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { standFitting } from 'roamwright/geometry/towns/feet-on-ground.js';
 * import { boomSolids } from 'roamwright/geometry/towns/parking-boom.js';
 *
 * const faces = new CityFaces(),
 *   row = standFitting(faces, { kind: 'boom', x: 0, z: 0, ax: 1, az: 0, pick: 0.5, long: 4, beacon: 0xd88528, stripe: 0.25 }, { heightAt: x => 0.03 * x }),
 *   solids = boomSolids(row);
 * ```
 *
 * @level part
 * @need a car park barrier with a cabinet, reflectors and a rest, and room to pass under a raised arm
 * @module
 */
import { rectangleCorners } from '../../math/plane/rectangles.js';
import { GLOSS, SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { GUARD_HOUSE } from './guard-house.js';

const HALF = 0.035, // arm half thickness, metres
  IRON = 0x323438;

// Keep the pin and the far support in the same places whatever the angle of the arm.
function dimensions({ size = [0.36, 0.3, 1.08], long = 4.2, open = 0, rest = !open }) {
  const [wide, deep, high] = size,
    pin = wide / 2 + 0.06,
    at = high - 0.16,
    along = s => [pin + s * Math.cos(open), at + s * Math.sin(open), 0];
  return { size, wide, deep, high, at, long, along, fork: rest ? pin + long - 0.1 : null };
}

/**
 * Draws the `boom` fitting in the current frame.
 * @param {import('../builder/city-surface.js').CityFaces} faces Town surfaces.
 * @param {object} row The fitting.
 * @param {number[]} [row.size] Cabinet width, depth and height in metres.
 * @param {number} [row.box] Cabinet colour.
 * @param {number} [row.beacon] Colour of an optional lamp on the lid.
 * @param {number} [row.pad] Colour of an optional concrete foot.
 * @param {number} [row.long=4.2] Arm length from the pin, metres.
 * @param {number} [row.open=0] Radians above horizontal.
 * @param {number} [row.stripe=0.5] Coloured share of each metre of arm.
 * @param {number} [row.colour] Reflector colour.
 * @param {number} [row.stripeColour] Arm colour between reflectors.
 * @param {boolean} [row.rest] Give the far end a fork. Defaults to true when down.
 * @param {number} [row.post] Fork colour.
 */
export function parkingBoom(faces, row) {
  const { box = 0xd9a92e, beacon, pad, stripe = 0.5, colour = 0xb23428, stripeColour = 0xe8e6e0, post = IRON } = row,
    { size, wide, deep, at, long, along, fork } = dimensions(row);
  GUARD_HOUSE.barrierCabinet(faces, { size, colour: box, beacon });
  if (pad !== undefined) {
    faces.use(SURFACE.concrete, C(pad), 0.4);
    faces.slab([-wide / 2 - 0.1, wide / 2 + 0.1], [-0.15, 0.03], [-deep / 2 - 0.1, deep / 2 + 0.1], SIDE.all - SIDE.bottom);
  }
  faces.use(SURFACE.metal, C(IRON), 0.4);
  faces.slab([-wide / 2 - 0.16, wide / 2 + 0.08], [at - 0.05, at + 0.05], [-0.05, 0.05], SIDE.all);
  const count = Math.max(1, Math.round(long)),
    step = long / count;
  for (let i = 0; i < count; i++) {
    const start = i * step,
      end = start + step * (1 - stripe);
    faces.use(SURFACE.paint, C(stripeColour), 0.3, GLOSS);
    faces.bar(along(start), along(end), HALF);
    faces.use(SURFACE.paint, C(colour), 0.3, GLOSS);
    faces.bar(along(end), along(start + step), HALF);
  }
  if (fork === null) return;
  faces.use(SURFACE.metal, C(post), 0.4);
  faces.slab([fork - HALF, fork + HALF], [0, at - HALF], [-0.05, 0.05], SIDE.all);
  faces.use(SURFACE.metal, C(IRON), 0.4);
  for (const side of [-0.05, 0.05]) faces.slab([fork - HALF, fork + HALF], [at - HALF, at + 0.06], [side - 0.01, side + 0.01], SIDE.all);
}

/**
 * The cabinet, rest and arm as obstacles for addHouses. A tilted arm has short sections so the high end leaves its passage clear.
 * @param {object} row The placed boom returned by standFitting.
 * @param {number} row.x Easting of the cabinet, metres.
 * @param {number} row.y Ground at the cabinet, metres.
 * @param {number} row.z Southing of the cabinet, metres.
 * @param {number} row.ax East component of the unit direction across the drive.
 * @param {number} row.az South component of that direction.
 * @param {number} [row.scale=1] Uniform scale of the entire fitting.
 * @param {number} [row.beacon] Colour of the lamp when present. Its height is included.
 * @returns {{points: number[][], y0: number, y1: number}[]} Height bounds in world metres.
 */
export function boomSolids(row) {
  const { x, y, z, ax, az, scale = 1, beacon } = row,
    { wide, deep, high, at, long, along, fork } = dimensions(row),
    solid = (u, width, depth, low, top) => ({
      points: rectangleCorners(x + u * ax * scale, z + u * az * scale, width * scale, depth * scale, Math.atan2(-az, ax)),
      y0: y + low * scale,
      y1: y + top * scale,
    }),
    solids = [solid(0, wide + 0.06, deep + 0.06, -0.2, high + (beacon == null ? 0.03 : 0.225))];
  if (fork !== null) solids.push(solid(fork, HALF * 2, 0.12, -0.2, at + 0.06));
  const [end, top] = along(long),
    // A vertical bar, like a horizontal one, needs just one box.
    count = Math.max(1, Math.ceil(Math.min(top - at, end - along(0)[0]) / 0.25));
  for (let i = 0; i < count; i++) {
    const [a, low] = along((i * long) / count),
      [b, up] = along(((i + 1) * long) / count);
    solids.push(solid((a + b) / 2, b - a + HALF * 2, HALF * 2, low - HALF, up + HALF));
  }
  return solids;
}
