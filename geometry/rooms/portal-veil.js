/**
 * Pure typed-array geometry of a gateway's veil (`portalVeilArrays`): a flat round-headed arch, the shape of the opening between
 * two jambs under a semicircular head, laid out as rows of quads from its foot to its crown with uvs across it. Worker-safe and
 * free of Three.js.
 *
 * ```js
 * const veil = portalVeilArrays({ width: 2.2, height: 3.4 });
 * ```
 *
 * @level part
 * @need a shimmering veil in an arch, to step through
 * @module
 */

/** Default size and subdivision of a gateway's veil. */
export const PORTAL_VEIL_DEFAULTS = Object.freeze({
  width: 4, // metres between the jambs
  height: 6, // metres from the threshold to the crown of the arch
  across: 16, // columns of quads across the opening
  up: 24, // rows of quads from foot to crown
});

/**
 * The half-width of a round-headed arch `width` wide and `height` tall at height `y` above its threshold: the full half-width up
 * to the springing line (where the semicircular head begins), then the circle's.
 * @param {number} y - Metres above the threshold.
 * @param {number} width - Metres between the jambs.
 * @param {number} height - Metres from the threshold to the crown.
 * @returns {number} Metres from the middle to the edge of the opening (0 at and above the crown).
 */
export function archHalfWidth(y, width, height) {
  const half = width / 2,
    spring = Math.max(0, height - half);
  if (y <= spring) return half;
  const up = Math.min(y - spring, half);
  return Math.sqrt(Math.max(0, half * half - up * up));
}

/**
 * The arrays of a round-headed veil standing on its threshold at the origin in the x-y plane, facing +z.
 * @param {object} [options]
 * @param {number} [options.width=PORTAL_VEIL_DEFAULTS.width] - Metres between the jambs.
 * @param {number} [options.height=PORTAL_VEIL_DEFAULTS.height] - Metres from the threshold to the crown (at least half the width).
 * @param {number} [options.across=PORTAL_VEIL_DEFAULTS.across] - Columns of quads.
 * @param {number} [options.up=PORTAL_VEIL_DEFAULTS.up] - Rows of quads.
 * @returns {{ position: Float32Array, uv: Float32Array, index: Uint16Array | Uint32Array }} uv: u 0 to 1 across the opening, v
 *   0 at the threshold to 1 at the crown.
 */
export function portalVeilArrays({
  width = PORTAL_VEIL_DEFAULTS.width,
  height = PORTAL_VEIL_DEFAULTS.height,
  across = PORTAL_VEIL_DEFAULTS.across,
  up = PORTAL_VEIL_DEFAULTS.up,
} = {}) {
  const crown = Math.max(height, width / 2),
    columns = across + 1,
    rows = up + 1,
    position = new Float32Array(columns * rows * 3),
    uv = new Float32Array(columns * rows * 2),
    index = new (columns * rows > 65535 ? Uint32Array : Uint16Array)(across * up * 6);
  for (let j = 0; j < rows; j++) {
    const v = j / up,
      y = v * crown,
      half = archHalfWidth(y, width, crown);
    for (let i = 0; i < columns; i++) {
      const u = i / across,
        k = j * columns + i;
      position[k * 3] = (u * 2 - 1) * half;
      position[k * 3 + 1] = y;
      position[k * 3 + 2] = 0;
      uv[k * 2] = 0.5 + (u - 0.5) * (half / (width / 2)); // the uv follows the narrowing head, so the swirl is not squeezed
      uv[k * 2 + 1] = v;
    }
  }
  let n = 0;
  for (let j = 0; j < up; j++)
    for (let i = 0; i < across; i++) {
      const a = j * columns + i,
        b = a + 1,
        c = a + columns,
        d = c + 1;
      index[n++] = a;
      index[n++] = b;
      index[n++] = d;
      index[n++] = a;
      index[n++] = d;
      index[n++] = c;
    }
  return { position, uv, index };
}
