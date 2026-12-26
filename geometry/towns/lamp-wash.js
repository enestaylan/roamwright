/**
 * Lamp light on walls, as geometry: each spot a fan of triangles on a wall's face, brightest at the lamp and none at its edge, in
 * rings that fall off fast and then slowly. Drawn added to what is there (`createLampWashMaterial`). Worker-safe.
 *
 * ```js
 * const spots = [0, 2, 0, 1, 0, 3, 1, 0.5, 1]; // a lamp two metres up a wall that faces +x, its light three metres wide
 * lampWashArrays(spots, [1, 0.5, 0.25]);
 * ```
 *
 * @level matter
 * @need lamp light on walls as geometry
 * @module
 */

/** Rings of a spot: at this share of its reach, with this share of its light. */
export const WASH_RINGS = [
  [0.42, 0.38],
  [1, 0],
];
/** Triangles round the edge of a spot. */
export const WASH_SEGMENTS = 20;

/**
 * The fans of a wash of lamp light.
 * @param {ArrayLike<number>} spots - Each spot as nine numbers: `x, y, z` (the lamp on the wall, metres), `nx, nz` (the way the
 * wall faces), `reach` (metres along the wall), `up` and `down` (metres above and below), `strength` (0 to 1).
 * @param {number[]} col - The light's colour, linear RGB.
 * @param {object} [o]
 * @param {number} [o.segments] - Triangles round a spot's edge ({@link WASH_SEGMENTS}).
 * @param {number[][]} [o.rings] - Its rings ({@link WASH_RINGS}).
 * @returns {{ position: Float32Array, color: Float32Array }} Unindexed triangles, three numbers to a vertex each.
 */
export function lampWashArrays(spots, col, { segments = WASH_SEGMENTS, rings = WASH_RINGS } = {}) {
  const n = spots.length / 9,
    perSpot = segments * (1 + 2 * (rings.length - 1)) * 3,
    pos = new Float32Array(n * perSpot * 3),
    rgb = new Float32Array(n * perSpot * 3);
  let k = 0;
  const vertex = (x, y, z, light) => {
    pos.set([x, y, z], k);
    rgb.set([col[0] * light, col[1] * light, col[2] * light], k);
    k += 3;
  };
  for (let s = 0; s < spots.length; s += 9) {
    const [x, y, z, nx, nz, reach, up, down, strength] = Array.prototype.slice.call(spots, s, s + 9),
      len = Math.hypot(nx, nz),
      tx = -nz / len,
      tz = nx / len,
      at = (a, ring) => {
        const [r, light] = rings[ring],
          h = Math.cos(a) * reach * r,
          v = Math.sin(a) * (Math.sin(a) > 0 ? up : down) * r;
        return [x + tx * h, y + v, z + tz * h, light * strength];
      };
    for (let i = 0; i < segments; i++) {
      const a0 = (i / segments) * Math.PI * 2,
        a1 = ((i + 1) / segments) * Math.PI * 2;
      vertex(x, y, z, strength);
      vertex(...at(a0, 0));
      vertex(...at(a1, 0));
      for (let ring = 1; ring < rings.length; ring++) {
        const p0 = at(a0, ring - 1),
          p1 = at(a1, ring - 1),
          q0 = at(a0, ring),
          q1 = at(a1, ring);
        vertex(...p0);
        vertex(...q0);
        vertex(...q1);
        vertex(...p0);
        vertex(...q1);
        vertex(...p1);
      }
    }
  }
  return { position: pos, color: rgb };
}
