/**
 * A fabric hall from its outline, a solar roof from a parking row. The roof and the bays use the same axis even where the row runs at an angle to the street.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { hallOnOutline, carportRoof, carportBays, buildRoofs } from 'roamwright/geometry/towns/roof-plans.js';
 *
 * const hall = hallOnOutline([[0, 0], [36, 0], [36, 18], [0, 18]]);
 * const row = { line: [[0, 30], [35, 30]], deep: 10 };
 * const roof = carportRoof(row), bays = carportBays(row);
 * const solids = buildRoofs(new CityFaces(), [hall, roof]);
 * ```
 *
 * @level place
 * @need fabric halls on mapped footprints and solar carports with one or two rows of bays
 * @module
 */
import { createHash } from '../../math/numbers/random.js';
import { FABRIC_HALL, SUN_ROOF } from './fabric-roofs.js';
import { buildFitting } from './street-fittings.js';

function along([[ax, az], [bx, bz]]) {
  const long = Math.hypot(bx - ax, bz - az);
  if (!(long > 0)) throw new RangeError('The roof needs a side of positive length');
  return { ax, az, long, ux: (bx - ax) / long, uz: (bz - az) / long };
}

// A map may give an extra corner along an eave. Keep the bearing of the first side.
function cornersOf(points) {
  const { ux, uz } = along(points),
    us = points.map(([x, z]) => x * ux + z * uz),
    vs = points.map(([x, z]) => -x * uz + z * ux),
    at = (u, v) => [u * ux - v * uz, u * uz + v * ux],
    [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
  return [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
}

/**
 * @param {number[][]} points A hall's outline as [x,z] pairs.
 * @param {object} [options] Options of the fabricHall fitting.
 * @param {number} [options.pick=0] Variation in the fabric from zero to one.
 * @param {number} [options.over=0.2] Extra width on each side in metres.
 * @param {number} [options.solidHeight=6] Height of the collision volume in metres above ground.
 * @returns {object} A hall for {@link buildRoofs}, its ridge along the longer side.
 */
export function hallOnOutline(points, { over = 0.2, pick = 0, ...look } = {}) {
  const corners = cornersOf(points),
    [a, b, c] = corners,
    first = along([a, b]),
    second = along([b, c]),
    { long, ux, uz } = first.long > second.long ? first : second,
    [x, z] = corners.reduce(([x, z], point) => [x + point[0] / 4, z + point[1] / 4], [0, 0]);
  return { kind: 'fabricHall', x, z, pick, long, wide: Math.min(first.long, second.long) + 2 * over, ax: ux, az: uz, ...look };
}

/**
 * @param {object} options
 * @param {number[][]} options.line Endpoints of the roof's centre line.
 * @param {number} [options.deep] Depth across the row. Above eight metres the cars stand nose to nose.
 * @param {boolean} [options.paired] Override the choice of two rows.
 * @param {object} [options.look] Options of the sunRoof fitting.
 * @returns {object} A roof for {@link buildRoofs}.
 */
export function carportRoof({ line, deep = SUN_ROOF.deep, paired = deep > 8, look }) {
  const { ax, az, long, ux, uz } = along(line);
  return {
    kind: 'sunRoof',
    x: ax + (ux * long) / 2,
    z: az + (uz * long) / 2,
    ax: ux,
    az: uz,
    pick: 0,
    long,
    deep,
    upper: paired ? 3.9 : SUN_ROOF.upper,
    ...look,
  };
}

/**
 * @param {object} options
 * @param {number[][]} options.line Endpoints as for {@link carportRoof}.
 * @param {number} [options.deep] Roof depth.
 * @param {boolean} [options.paired] Two rows under the roof, by default where deeper than eight metres.
 * @param {number} [options.width=2.6] Spacing between bays in metres.
 * @param {number} [options.offset=2.6] Distance of each paired row from the centre.
 * @param {number} [options.seed=0] Seed for variations in use along the row.
 * @param {number[]} [options.occupancy] Lower and upper chance of a car in each bay.
 * @returns {object[]} Places for `carsInBays`.
 */
export function carportBays({
  line,
  deep = SUN_ROOF.deep,
  paired = deep > 8,
  width = 2.6,
  offset = 2.6,
  seed = 0,
  occupancy = [0.24, 0.48],
}) {
  if (!(width > 0)) throw new RangeError('A parking bay needs positive width');
  const { ax, az, long, ux, uz } = along(line),
    chance = createHash(seed),
    count = Math.floor((long - 1) / width),
    bays = [];
  for (let i = 0; i < count; i++) {
    const at = (i + 0.8) * width;
    for (const side of paired ? [-1, 1] : [1]) {
      const out = paired ? side * offset : 0;
      bays.push({
        x: ax + ux * at - uz * out,
        z: az + uz * at + ux * out,
        yaw: Math.atan2(uz * side, -ux * side),
        way: [-uz * side, ux * side],
        taken: occupancy[0] + (occupancy[1] - occupancy[0]) * chance(Math.floor(at / 8), ax, 5),
      });
    }
  }
  return bays;
}

// The lowest ground under a roof, looked for every two metres: on a slope its posts and walls reach down to it.
function lowestUnder(at, [half, broad], heightAt, y) {
  const [steps, rows] = [Math.ceil(half), Math.ceil(broad)];
  let low = y;
  for (let i = 0; i <= steps; i++)
    for (let row = 0; row <= rows; row++)
      low = Math.min(low, heightAt(...at(-half + (2 * half * i) / steps, -broad + (2 * broad * row) / rows)));
  return low;
}

/**
 * @param {import('../builder/city-surface.js').CityFaces} faces Where to add roofs.
 * @param {object[]} roofs Halls and carport roofs.
 * @param {(x:number,z:number)=>number} [heightAt] The ground: each roof stands at the height of its centre, its posts and walls reach down to the lowest place under it.
 * @returns {object[]} Closed hall footprints. A carport is open below.
 */
export function buildRoofs(faces, roofs, heightAt = () => 0) {
  const solids = [];
  for (const roof of roofs) {
    const { x, z, ax, az, long, wide, deep } = roof,
      y = heightAt(x, z),
      at = (u, out) => [x + ax * u - az * out, z + az * u + ax * out],
      [half, broad] = [long / 2, (wide ?? deep) / 2],
      foot = roof.sunk ?? (roof.kind === 'fabricHall' ? FABRIC_HALL : SUN_ROOF).sunk;
    buildFitting(faces, { ...roof, y, sunk: foot + y - lowestUnder(at, [half, broad], heightAt, y) });
    if (roof.kind !== 'fabricHall') continue;
    solids.push({
      points: [at(-half, -broad), at(half, -broad), at(half, broad), at(-half, broad)],
      y0: y - 2,
      y1: y + (roof.solidHeight ?? 6),
    });
  }
  return solids;
}
