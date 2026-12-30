/**
 * Things of a street on ground that slopes: a row of bicycles, a stand, a cart keep each foot on the ground under it, and what has a floor or a door of its own (a cabinet, a machine) stands
 * level with its plinth drawn down to the ground on the low side. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { feetOnGround } from 'roamwright/geometry/towns/feet-on-ground.js';
 * import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
 *
 * const faces = new CityFaces(),
 *   row = { kind: 'bicycles', x: 0, y: 0, z: 0, ax: 1, az: 0, pick: 0.4, count: 4, parked: 1 };
 * buildFitting(faces, row);
 * feetOnGround(faces, 0, row, { heightAt: x => x * 0.06 }); // each wheel is on the slope now
 * ```
 *
 * @level part
 * @need bicycles, stands, carts and cabinets that stand on a slope without a foot in the air
 * @module
 */

const FOOT = 0.04, // metres over its foot up to which a corner stands on the ground
  APART = 0.45, // metres from one place where the ground is asked for to the next
  STEEP = 0.4; // metres in one: more than that is the edge of something, not a slope

/** The kinds that stay level on a slope. */
const LEVEL = new Set([
  ...['cabinet', 'transformer', 'binCage', 'chargingPost', 'cashMachine', 'returnBox', 'vendingMachine', 'parcelLockers'],
  ...['stop', 'kiosk', 'pillar', 'tallSign', 'noticeBoard', 'wayBoard', 'wordPanel', 'binNiche'],
]);

/**
 * Sets the last faces, those of one thing, on the ground. Where the ground breaks off under it, at the edge of a terrace, it is left as it stands.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What the thing was added to; the corners in its `position` are moved.
 * @param {number} from How many faces there were before it.
 * @param {import('./street-fittings.js').Fitting} row The thing, as `buildFitting` took it, with its `y`.
 * @param {object} o
 * @param {(x: number, z: number) => number} o.heightAt The ground's height, metres.
 * @param {boolean} [o.level] Whether it stays level; as its kind does unless told.
 */
export function feetOnGround(faces, from, { kind, x, y, z, ax, az }, { heightAt, level = LEVEL.has(kind) }) {
  const { position } = faces,
    [first, last] = [from * 12, faces.faces * 12],
    alongOf = at => (position[at] - x) * ax + (position[at + 2] - z) * az,
    outOf = at => (position[at + 2] - z) * ax - (position[at] - x) * az;
  let [left, right, back, front] = [Infinity, -Infinity, Infinity, -Infinity];
  for (let at = first; at < last; at += 3) {
    if (position[at + 1] > y + FOOT) continue;
    const [u, out] = [alongOf(at), outOf(at)];
    [left, right, back, front] = [Math.min(left, u), Math.max(right, u), Math.min(back, out), Math.max(front, out)];
  }
  if (!(right >= left)) return; // nothing of it touches the ground
  const [columns, rows] = [Math.max(1, Math.ceil((right - left) / APART)), Math.max(1, Math.ceil((front - back) / APART))],
    [wide, deep] = [(right - left) / columns || 1, (front - back) / rows || 1],
    rise = Array.from({ length: (columns + 1) * (rows + 1) }, (_, n) => {
      const [u, out] = [left + (n % (columns + 1)) * wide, back + Math.floor(n / (columns + 1)) * deep];
      return heightAt(x + ax * u - az * out, z + az * u + ax * out) - y;
    }),
    isBroken = rise.some(
      (height, n) =>
        (n % (columns + 1) < columns && Math.abs(rise[n + 1] - height) > STEEP * wide) ||
        (n < (columns + 1) * rows && Math.abs(rise[n + columns + 1] - height) > STEEP * deep),
    );
  if (isBroken) return;
  const share = (value, most) => Math.min(most, Math.max(0, value)),
    under = at => {
      const [i, j] = [share((alongOf(at) - left) / wide, columns), share((outOf(at) - back) / deep, rows)],
        [column, line] = [Math.min(columns - 1, Math.floor(i)), Math.min(rows - 1, Math.floor(j))],
        n = line * (columns + 1) + column,
        near = rise[n] + (rise[n + 1] - rise[n]) * (i - column),
        far = rise[n + columns + 1] + (rise[n + columns + 2] - rise[n + columns + 1]) * (i - column);
      return near + (far - near) * (j - line);
    },
    top = Math.max(...rise);
  for (let at = first; at < last; at += 3) position[at + 1] += level && position[at + 1] > y + FOOT ? top : under(at);
}
