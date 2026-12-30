/**
 * The water about a hull: the line her side cuts through the surface, and a collar of water laid along it, fine at her planking
 * and coarser outward, for the waves to be raised in where they meet her. Plain arithmetic, for workers and the page alike.
 *
 * ```js
 * const outline = Array.from({ length: 24 }, (_, i) => [Math.sin(i / 3.82) * 2, Math.cos(i / 3.82) * 8, 1]).flat();
 * const collar = hullCollar(outline);
 * ```
 *
 * @level part
 * @need a bow wave and foam that meet the side of my ship exactly
 * @module
 */

const STATIONS = 24, // points down each side of her, bow to stern
  // metres off her side of the collar's rings: the first lies just inside her planking, so no gap opens where the water rises
  RINGS = [-0.18, 0.04, 0.3, 0.8, 1.6, 3, 5.2, 8.5, 13];

const SMOOTHED = 3; // times the ways out from her are evened between one ring and the next
const unit = (x, z) => {
  const length = Math.hypot(x, z) || 1;
  return [x / length, z / length];
};
const between = (before, way, after) => unit(before[0] + way[0] + after[0], before[1] + way[1] + after[1]);

/**
 * The line a hull cuts through still water, from her lines, closed: down her starboard side from the stem and back up her port.
 * @param {ReturnType<typeof import('../ships/ship-lines.js').shipLines>} lines - Her lines, the waterline at height 0.
 * @returns {number[]} For each point its x and z in her frame (bow to -z) and how high her side stands over it, in metres.
 */
export function hullOutline(lines) {
  const starboard = [];
  for (let i = 0; i <= STATIONS; i++) {
    const z = -lines.L * Math.cos((i / STATIONS) * Math.PI), // closest at her ends, where she turns
      [x, , at] = lines.frame(z, lines.uAt(z, 0));
    starboard.push([x, at, lines.top(z)]);
  }
  // the stem is one point, and so is a pointed stern: a sliver beside either would turn its way out askew
  const side = starboard.filter(([x], i) => x > 0.02 || i === 0 || i === STATIONS),
    port = side.filter(([x]) => x > 0.02).reverse();
  return [...side, ...port.map(([x, z, top]) => [-x, z, top])].flat();
}

/**
 * The collar of water round an outline: rings of vertices from just inside her side out to about {@link hullCollarReach} metres.
 * @param {ArrayLike<number>} outline - As {@link hullOutline} gives it.
 * @returns {{ position: Float32Array, hull: Float32Array, index: Uint16Array }} `position` flat at height 0; `hull`, four to a
 *   vertex: metres off her side, the way out from it (x, z), and how high her side stands there.
 */
export function hullCollar(outline) {
  const n = outline.length / 3,
    position = new Float32Array(n * RINGS.length * 3),
    hull = new Float32Array(n * RINGS.length * 4),
    index = new Uint16Array(n * (RINGS.length - 1) * 6);
  // she is walked round with the water on the left hand
  let ways = Array.from({ length: n }, (_, i) => {
    const before = ((i + n - 1) % n) * 3,
      after = ((i + 1) % n) * 3;
    return unit(outline[after + 1] - outline[before + 1], outline[before] - outline[after]);
  });
  for (let ring = 0; ring < RINGS.length; ring++) {
    for (let i = 0; i < n; i++) {
      const v = ring * n + i,
        from = ring ? (v - n) * 3 : -1,
        step = ring ? RINGS[ring] - RINGS[ring - 1] : RINGS[0],
        [nx, nz] = ways[i];
      position[v * 3] = (ring ? position[from] : outline[i * 3]) + nx * step;
      position[v * 3 + 2] = (ring ? position[from + 2] : outline[i * 3 + 1]) + nz * step;
      hull.set([RINGS[ring], nx, nz, outline[i * 3 + 2]], v * 4);
    }
    // a hollow bow turns the ways out of it together: farther out each ring leans more with its neighbours, so none cross
    if (ring > 0)
      for (let pass = 0; pass < SMOOTHED; pass++) ways = ways.map((_, i) => between(ways[(i + n - 1) % n], ways[i], ways[(i + 1) % n]));
  }
  let at = 0;
  for (let r = 0; r < RINGS.length - 1; r++)
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n,
        a = r * n + i,
        b = r * n + next;
      index.set([a, b, a + n, b, b + n, a + n], at);
      at += 6;
    }
  return { position, hull, index };
}
/** Metres off a hull's side that her collar of water reaches. */
export const hullCollarReach = RINGS[RINGS.length - 1];
