/**
 * How truly a lighter skin of an animal is lit beside its near one, for tests: what a viewer sees at the change from one to the other.
 * @module
 */
import { atOnce } from '../runtime/frames/in-steps.js';

const CELL = 0.03, // metres of the grid the near skin's points are looked up in
  SPAN = 512, // cells to each side of the middle
  CENTRE = 1 / 3,
  LEGS = 0.33; // the share of an animal's height below which it is legs

/**
 * How far any animal's middle skin may be lit from its near one: degrees on average over its body and over its legs, degrees that 99% of
 * the body stays under, and the share of the open light. The angle between neighbouring normals is no measure of it: turning normals away
 * from the body brings that down and spoils the light.
 */
export const LIGHT_LIMITS = Object.freeze({ body: 8.5, legs: 23, most: 46, shade: 0.03 });

/**
 * Compares a lighter skin with the near skin of the same body, at the middle of each of its triangles, weighted by their size.
 *
 * @param {{ position: Float32Array, normal: Float32Array, index: Uint32Array, open?: Float32Array }} light The lighter skin.
 * @param {{ position: Float32Array, normal: Float32Array, open?: Float32Array }} near The near skin.
 * @param {(y: number) => boolean} [within] Which part of the body counts, by height as a share of it (0 the ground, 1 the top); all of it
 *   when left out.
 * @returns {{ mean: number, most: number, shade: number }} Degrees between the drawn normal and the near body's: the mean, and what 99%
 *   of the surface stays under; and how much more open to the light it is baked, on average (below 0 it is darker, and 0 for skins without that shade).
 */
export function drawnLight(light, near, within = () => true) {
  const grid = new Map(),
    // one number for each cell; a body is a few metres long, so no two of its cells share one
    cellAt = (x, y, z) =>
      (Math.floor(x / CELL) + SPAN) * SPAN * SPAN * 4 + (Math.floor(y / CELL) + SPAN) * SPAN * 2 + Math.floor(z / CELL) + SPAN,
    { position, normal, index, open } = light;
  for (let at = 0; at < near.position.length; at += 3) {
    const key = cellAt(near.position[at], near.position[at + 1], near.position[at + 2]);
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(at);
  }
  const nearest = ([x, y, z]) => {
    let best = Infinity,
      found = -1;
    for (let i = 0; i < 27; i++)
      for (const at of grid.get(
        cellAt(x + ((i % 3) - 1) * CELL, y + ((Math.floor(i / 3) % 3) - 1) * CELL, z + (Math.floor(i / 9) - 1) * CELL),
      ) ?? []) {
        const far = Math.hypot(x - near.position[at], y - near.position[at + 1], z - near.position[at + 2]);
        if (far < best) [best, found] = [far, at];
      }
    return found;
  };
  let low = Infinity,
    high = -Infinity;
  for (let i = 1; i < position.length; i += 3) {
    low = Math.min(low, position[i]);
    high = Math.max(high, position[i]);
  }
  const errors = [];
  let whole = 0,
    turned = 0,
    shade = 0;
  for (let t = 0; t < index.length; t += 3) {
    const corners = [index[t], index[t + 1], index[t + 2]],
      middle = values => [0, 1, 2].map(axis => corners.reduce((sum, corner) => sum + values[corner * 3 + axis] * CENTRE, 0)),
      point = middle(position),
      at = nearest(point);
    if (at < 0 || !within((point[1] - low) / (high - low))) continue;
    const [a, b] = [1, 2].map(k => [0, 1, 2].map(axis => position[corners[k] * 3 + axis] - position[corners[0] * 3 + axis])),
      size = Math.hypot(a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]),
      way = middle(normal),
      body = [0, 1, 2].map(axis => near.normal[at + axis]),
      cos = way.reduce((sum, value, axis) => sum + value * body[axis], 0) / (Math.hypot(...way) * Math.hypot(...body) || 1),
      degrees = (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
    errors.push([degrees, size]);
    whole += size;
    turned += degrees * size;
    if (open && near.open) shade += (corners.reduce((sum, corner) => sum + open[corner] * CENTRE, 0) - near.open[at / 3]) * size;
  }
  errors.sort((a, b) => a[0] - b[0]);
  let covered = 0;
  const [most] = errors.find(([, size]) => (covered += size) >= whole * 0.99);
  return { mean: turned / whole, most, shade: shade / whole };
}

/**
 * Holds the middle skins of one body, as `createBodyStore` makes them, to `LIGHT_LIMITS`: the one from its own net and the one thinned
 * from the near skin it is worn beside.
 *
 * @param {{ skin: (detail: number, finer?: number) => Generator<void, object> }} body The body.
 * @returns {string[]} What each skin past a limit measures; empty when both are lit as the near one.
 */
export function middleSkinFaults({ skin }) {
  const near = atOnce(skin(2)),
    faults = [];
  for (const finer of [1, 2]) {
    const middle = atOnce(skin(1, finer)),
      body = drawnLight(middle, near, height => height >= LEGS),
      legs = drawnLight(middle, near, height => height < LEGS),
      shade = Math.max(Math.abs(body.shade), Math.abs(legs.shade));
    if (body.mean > LIGHT_LIMITS.body || body.most > LIGHT_LIMITS.most || legs.mean > LIGHT_LIMITS.legs || shade > LIGHT_LIMITS.shade)
      faults.push(`thinned from skin ${finer}: ${JSON.stringify({ body, legs })}`);
  }
  return faults;
}
