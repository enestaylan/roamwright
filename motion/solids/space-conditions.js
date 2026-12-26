/**
 * What it is like at a point of a space: the floor underfoot and the sounds about. A land asks its own samplers; a room or a set says it of
 * the whole of itself.
 *
 * ```js
 * const cellar = { id: 'cellar', paved: true, surf: 0 },
 *   coast = { id: 'coast', pavedAt: (x, z) => x > 40, ambienceAt: (x, z, out) => Object.assign(out, { shore: 1, city: 0 }) };
 * stoneUnder(cellar, 0, 0); // true
 * heardAt(coast, 0, 0, {}).shore; // 1
 * ```
 *
 * @level part
 * @need the floor underfoot and the sounds about, the same question in a land and in a room
 * @module
 */

const STILL_WATER = 0.3; // how near the shore is heard to be in a set with water that says no more

/**
 * Whether the ground at a point is stone.
 * @param {{ paved?: boolean, pavedAt?: (x: number, z: number) => boolean }} space `pavedAt` is a land's sampler, `paved` the whole of a set.
 * @param {number} x Metres.
 * @param {number} z Metres.
 * @returns {boolean} True on paving and rock.
 */
export const stoneUnder = (space, x, z) => (space.pavedAt ? space.pavedAt(x, z) : !!space.paved);

/**
 * What is heard at a point.
 * @param {{ ambienceAt?: (x: number, z: number, out: object) => void, surf?: number, water?: boolean }} space `ambienceAt` is a land's sampler;
 *   a set says how loud the water at its side is, 0 to 1 (`surf`), or only that it has `water`.
 * @param {number} x Metres.
 * @param {number} z Metres.
 * @param {object} out Takes how near the `shore`, the `city`, the `harbour` and a `stream` are, each 0 to 1, and the `region`'s name.
 * @returns {object} `out`.
 */
export function heardAt(space, x, z, out) {
  if (space.ambienceAt) {
    space.ambienceAt(x, z, out);
    return out;
  }
  out.shore = space.surf ?? (space.water ? STILL_WATER : 0);
  out.city = out.harbour = out.stream = 0;
  out.region = '';
  return out;
}

/**
 * The height of the roof over a point. Some interiors include an open yard with its own flight limit; only a physical roof counts.
 * @param {{ roofHeight?: (x: number, z: number) => number, ceiling?: (x: number, z: number) => number }} space
 * @param {number} x Metres.
 * @param {number} z Metres.
 * @returns {number | null} In metres; null under the open sky.
 */
export function roofOver(space, x, z) {
  const roof = (space.roofHeight ?? space.ceiling)?.(x, z);
  return Number.isFinite(roof) ? roof : null;
}

/**
 * Whether a space is a room, lit by its own light and not by the sky.
 * @param {object} space
 * @param {boolean} [space.flyable] Whether it is flown in: a land, never a room.
 * @param {{ amb?: unknown, indoor?: boolean }} [space.env] Its environment (`env` for short), the light of its own: its `amb`ient light, or only that it lies `indoor`s.
 * @returns {boolean} True for a room.
 */
export const isRoom = ({ flyable, env }) => !flyable && !!(env && (env.amb || env.indoor));
