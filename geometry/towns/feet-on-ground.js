/**
 * Things of a street on ground that slopes: a row of bicycles, a stand, a cart keep each foot on the ground under it, and what has a floor or a door of its own (a cabinet, a machine) stands
 * level with its plinth drawn down to the ground on the low side; what rolls (a container) stands on a level slab of concrete (`slab: true` in its row: also where the ground is level). Whoever sets a thing out of doors sets it with `standFitting`. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { standFitting } from 'roamwright/geometry/towns/feet-on-ground.js';
 *
 * const faces = new CityFaces(),
 *   heightAt = x => x * 0.06;
 * standFitting(faces, { kind: 'bicycles', x: 0, z: 0, ax: 1, az: 0, pick: 0.4, count: 4, parked: 1 }, { heightAt }); // each wheel is on the slope
 * standFitting(faces, { kind: 'container', x: 6, z: 0, ax: 1, az: 0, pick: 0.4 }, { heightAt }); // it does not roll away
 * ```
 *
 * @level place
 * @need bicycles, stands, carts and cabinets that stand on a slope without a foot in the air
 * @module
 */
import { CityFaces, SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { guardStairFoot } from './guard-house.js';
import { buildFitting } from './street-fittings.js';

const FOOT = 0.04, // metres over its foot up to which a corner stands on the ground
  APART = 0.3, // metres from one place where the ground is asked for to the next
  STEEP = 0.4, // metres in one: more than that is the edge of something, not a slope
  DROP = 0.3, // metres its feet reach down where no better place was found: over a kerb, on a bank
  UNEVEN = 0.04, // metres of a step that are none: a joint of paving, the lip of a lawn
  STEP = 0.2, // metres by which a better place is looked for
  SLAB = { over: 0.05, rim: 0.12, under: 0.12, colour: 0xa9a69d }, // metres it shows over the highest ground under it, reaches past the wheels and goes down into the lowest
  // the ways it is looked for, as shares along the thing's front and out of it: along first
  WAYS = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]; // prettier-ignore

/** The kinds that stay level on a slope. */
const LEVEL = new Set([
  ...['cabinet', 'transformer', 'binCage', 'recyclingPoint', 'chargingPost', 'cashMachine', 'returnBox', 'vendingMachine', 'parcelLockers'],
  ...['stop', 'kiosk', 'pillar', 'tallSign', 'noticeBoard', 'wayBoard', 'wordPanel', 'binNiche'],
  ...['planter', 'swings', 'slide', 'sandpit', 'carpetBeam', 'porterHut', 'guardCabin', 'guardHouse', 'barrierCabinet', 'boom'],
]);
/** Seats stay at the height of the sitter. */
const SEATS = new Set(['bench', 'wedgeBench', 'tables', 'stool']);
/** Those that would roll: where the ground falls they stand on a level slab. */
const ROLLS = new Set(['container']);

// How far the feet of a thing reach along it and out of it, metres; nothing if it touches the ground nowhere.
function feetOf({ position, faces }, from, { x, y, z, ax, az }, leftOf = Infinity, rightOf = -Infinity) {
  let [left, right, back, front] = [Infinity, -Infinity, Infinity, -Infinity];
  for (let at = from * 12; at < faces * 12; at += 3) {
    if (position[at + 1] > y + FOOT) continue;
    const [dx, dz] = [position[at] - x, position[at + 2] - z],
      [u, out] = [dx * ax + dz * az, dz * ax - dx * az];
    if (u > leftOf || u < rightOf) continue;
    [left, right, back, front] = [Math.min(left, u), Math.max(right, u), Math.min(back, out), Math.max(front, out)];
  }
  return right >= left ? [left, right, back, front] : null;
}

// The ground under those feet as a net of heights over `y`, and whether it breaks off somewhere among them.
function groundUnder([left, right, back, front], { x, y, z, ax, az }, heightAt) {
  const [columns, rows] = [Math.max(1, Math.ceil((right - left) / APART)), Math.max(1, Math.ceil((front - back) / APART))],
    [wide, deep] = [(right - left) / columns || 1, (front - back) / rows || 1],
    rise = Array.from({ length: (columns + 1) * (rows + 1) }, (_, n) => {
      const [u, out] = [left + (n % (columns + 1)) * wide, back + Math.floor(n / (columns + 1)) * deep];
      return heightAt(x + ax * u - az * out, z + az * u + ax * out) - y;
    }),
    isBroken = rise.some(
      (height, n) =>
        (n % (columns + 1) < columns && Math.abs(rise[n + 1] - height) > STEEP * wide + UNEVEN) ||
        (n < (columns + 1) * rows && Math.abs(rise[n + columns + 1] - height) > STEEP * deep + UNEVEN),
    );
  return { columns, rows, wide, deep, rise, isBroken };
}

/**
 * Whether things may stand where they are told: a thing over the edge of a terrace, a kerb or a step has a foot in the air whatever is done, so it goes to the nearest place that bears all of it, or nowhere.
 * Every kind and size is measured once, however many there are.
 *
 * ```js
 * const bearing = groundBearing({ heightAt: x => (x > 0.2 ? 0.5 : 0) }); // a terrace
 * bearing({ kind: 'postBin', x: 0.2, z: 0, ax: 1, az: 0, pick: 0.5 }).x; // a step beside it
 * ```
 *
 * @param {object} o
 * @param {(x: number, z: number) => number} o.heightAt The ground's height, metres.
 * @param {number} [o.reach=3] Metres it may go.
 * @returns {(row: object, isFree?: (x: number, z: number) => boolean) => object | null} Gives a row of `buildFitting` back as it is where the ground bears it, else moved to the nearest place that does and
 *   `isFree` allows, along its own front rather than off it; `null` if there is none. One with a `y` of its own is let be.
 */
export function groundBearing({ heightAt, reach = 3 }) {
  const measured = new Map(),
    feetFor = ({ x: _x, z: _z, ax: _ax, az: _az, pick: _pick, ...kind }) => {
      const key = JSON.stringify(kind);
      if (!measured.has(key)) {
        const [faces, row] = [new CityFaces(), { ...kind, x: 0, y: 0, z: 0, ax: 1, az: 0, pick: 0.5 }];
        buildFitting(faces, row);
        const feet = feetOf(faces, 0, row);
        // The kerbs between a cabinet and its fork do not support either foot.
        if (feet && row.kind === 'boom' && (row.rest ?? !row.open)) {
          const middle = (feet[0] + feet[1]) / 2;
          measured.set(key, [feetOf(faces, 0, row, middle), feetOf(faces, 0, row, Infinity, middle)]);
        } else measured.set(key, feet ? [feet] : null);
      }
      return measured.get(key);
    },
    bears = (feet, row, x, z) => feet.every(foot => !groundUnder(foot, { ...row, x, y: 0, z }, heightAt).isBroken);
  return (row, isFree = () => true) => {
    const feet = row.y === undefined && feetFor(row);
    if (!feet || bears(feet, row, row.x, row.z)) return row;
    for (let far = STEP; far <= reach + 1e-6; far += STEP)
      for (const [along, out] of WAYS) {
        const x = row.x + (row.ax * along - row.az * out) * far,
          z = row.z + (row.az * along + row.ax * out) * far;
        if (isFree(x, z) && bears(feet, row, x, z)) return { ...row, x, z };
      }
    return null;
  };
}

/**
 * Sets the last faces, those of one thing, on the ground, also over a kerb. Where the ground breaks off under it, at the edge of a terrace, it is left as it stands: {@link groundBearing} finds it a better place.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What the thing was added to; the corners in its `position` are moved.
 * @param {number} from How many faces there were before it.
 * @param {import('./street-fittings.js').Fitting} row The thing, as `buildFitting` took it, with its `y`.
 * @param {object} o
 * @param {(x: number, z: number) => number} o.heightAt The ground's height, metres.
 * @param {boolean} [o.level] Whether it stays level; as its kind does unless told.
 * @returns {number} The lift of the rigid part above the ground at its centre, metres.
 */
export function feetOnGround(faces, from, row, { heightAt, level = LEVEL.has(row.kind) || SEATS.has(row.kind) }) {
  const { position } = faces,
    { x, y, z, ax, az } = row,
    [first, last] = [from * 12, faces.faces * 12];
  if (row.kind === 'boom' && level) {
    // Keep the arm at pin height. Only the buried base and the foot of the far post meet the ground.
    for (let at = first; at < last; at += 3)
      if (position[at + 1] <= y + 1e-5) position[at + 1] += heightAt(position[at], position[at + 2]) - y;
    return 0;
  }
  const feet = feetOf(faces, from, row);
  if (!feet) return 0;
  const [left, right, back, front] = feet,
    { columns, rows, wide, deep, rise, isBroken } = groundUnder(feet, row, heightAt);
  if (isBroken && Math.max(...rise) - Math.min(...rise) > DROP) return 0;
  const [low, top] = [Math.min(...rise), Math.max(...rise)];
  if (ROLLS.has(row.kind)) {
    if (!row.slab && top - low < UNEVEN) return 0;
    const up = top + SLAB.over;
    for (let at = first; at < last; at += 3) position[at + 1] += up;
    faces.use(SURFACE.concrete, C(SLAB.colour), 0.5);
    faces.slab([left - SLAB.rim, right + SLAB.rim], [low - SLAB.under, up], [back - SLAB.rim, front + SLAB.rim], SIDE.all - SIDE.bottom);
    return up;
  }
  // A landing is measured up from the foot of its stairs. Lifting the whole flight to the uphill corner leaves a tall first step.
  const stepped = row.kind === 'guardHouse' && row.platform?.steps,
    seat = stepped ? heightAt(...guardStairFoot(row)) - y : SEATS.has(row.kind) ? 0 : top,
    share = (value, most) => Math.min(most, Math.max(0, value)),
    under = at => {
      const [dx, dz] = [position[at] - x, position[at + 2] - z],
        [i, j] = [share((dx * ax + dz * az - left) / wide, columns), share((dz * ax - dx * az - back) / deep, rows)],
        [column, line] = [Math.min(columns - 1, Math.floor(i)), Math.min(rows - 1, Math.floor(j))],
        n = line * (columns + 1) + column,
        near = rise[n] + (rise[n + 1] - rise[n]) * (i - column),
        far = rise[n + columns + 1] + (rise[n + columns + 2] - rise[n + columns + 1]) * (i - column);
      return near + (far - near) * (j - line);
    };
  for (let at = first; at < last; at += 3) position[at + 1] += level && position[at + 1] > y + FOOT ? seat : under(at);
  return level ? seat : 0;
}

/**
 * Builds a thing where it stands: `buildFitting` with its feet on the ground (`feetOnGround`).
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to; its frame is changed.
 * @param {object} row As `buildFitting` takes it, or with `yaw`, radians, for the way it looks (0: +z), and its `y` left out: one with a `y` of its own hangs or stands there as it is.
 * @param {{ heightAt: (x: number, z: number) => number }} o The ground's height, metres.
 * @returns {object} The row with its `y` at the base of the fitting, including any lift above the slope.
 */
export function standFitting(faces, row, { heightAt }) {
  const from = faces.faces,
    turned = row.yaw === undefined ? null : { ax: Math.cos(row.yaw), az: -Math.sin(row.yaw), pick: 0.5 },
    stood = { ...turned, ...row, y: row.y ?? heightAt(row.x, row.z) };
  buildFitting(faces, stood);
  if (row.y === undefined) stood.y += feetOnGround(faces, from, stood, { heightAt });
  return stood;
}
