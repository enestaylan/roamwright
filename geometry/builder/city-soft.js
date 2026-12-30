/**
 * Boxes of a town's faces with soft edges: sheet metal bent round, cast plastic, a crate worn at its corners. Nothing people make and use for years keeps a sharp edge. Worker-safe.
 *
 * ```js
 * import { softBox } from 'roamwright/geometry/builder/city-soft.js';
 * import { CityFaces, SURFACE } from 'roamwright/geometry/builder/city-surface.js';
 *
 * const faces = new CityFaces();
 * faces.use(SURFACE.metal, [0.2, 0.24, 0.2], 0.5);
 * softBox(faces, { wide: 1.2, deep: 0.4, from: 0.1, to: 1.3, round: 0.03 });
 * ```
 *
 * @level matter
 * @need a box with rounded corners among a town's faces: a cabinet, a machine, a crate
 * @module
 */

/**
 * A rectangle with round corners as points in a row, begun at its front's right end and going round over the right, the back and the left.
 *
 * @param {number} half Half its breadth, metres. @param {number} deep Half its depth.
 * @param {number} round How far its corners are rounded. @param {number} [steps=4] Pieces to a corner.
 * @returns {number[][]} `[u, out, nu, nout]` each: where it lies and which way it looks.
 */
export function roundedRim(half, deep, round, steps = 4) {
  const corners = [[1, 1], [1, -1], [-1, -1], [-1, 1]]; // prettier-ignore
  const rim = corners.flatMap(([su, so], quarter) =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const angle = ((quarter + i / steps) * Math.PI) / 2,
        [nu, no] = [Math.sin(angle), Math.cos(angle)];
      return [su * (half - round) + nu * round, so * (deep - round) + no * round, nu, no];
    }),
  );
  // where a side is all corner, one begins where the last ends
  return rim.filter((point, i) => point.some((n, axis) => Math.abs(n - rim[(i + 1) % rim.length][axis]) > 1e-6));
}

/**
 * Lays an upright box with soft corners and a soft upper edge, in the colour that is set.
 *
 * @param {import('./city-surface.js').CityFaces} faces Its frame set.
 * @param {object} o
 * @param {number} o.wide @param {number} o.deep Metres. @param {number} [o.from=0] Its foot over the ground. @param {number} o.to Its top.
 * @param {number} [o.u=0] Its middle along the frame. @param {number} [o.out=0] And out of it.
 * @param {number} [o.round=0.02] How far its upright corners are rounded. @param {number} [o.lip] How far its upper edge is; half of that.
 * @param {number} [o.taper=0] How much narrower on every side its foot is than its top.
 * @param {boolean} [o.under=false] Whether its underside is seen. @param {number} [o.steps=3] Pieces to a corner.
 */
export function softBox(
  faces,
  { wide, deep, from = 0, to, u = 0, out = 0, round = 0.02, lip = round / 2, taper = 0, under = false, steps = 3 },
) {
  const rim = roundedRim(wide / 2, deep / 2, Math.min(round, wide / 2, deep / 2), steps),
    // each ring: how far in from the rim, how high, how much its faces look up
    rings = [[taper, from, 0], [0, to - lip, 0], [lip * 0.3, to - lip * 0.3, 0.7], [lip, to, 1]], // prettier-ignore
    at = ([x, y, nu, no], [inset, high]) => [u + x - nu * inset, high, out + y - no * inset],
    look = ([, , nu, no], [, , up]) => [nu * (1 - up), up, no * (1 - up)],
    lies = ([x, y], v) => [Math.abs(x) * wide > Math.abs(y) * deep ? y : x, v];
  for (let i = 0; i < rim.length; i++) {
    const [a, b] = [rim[i], rim[(i + 1) % rim.length]];
    for (let k = 0; k + 1 < rings.length; k++)
      faces.face(
        [at(a, rings[k]), at(b, rings[k]), at(a, rings[k + 1]), at(b, rings[k + 1])],
        k ? null : [lies(at(a, rings[0]), from), lies(at(b, rings[0]), from), lies(at(a, rings[0]), to), lies(at(b, rings[0]), to)],
        [look(a, rings[k]), look(b, rings[k]), look(a, rings[k + 1]), look(b, rings[k + 1])],
      );
  }
  layPlate(faces, rim.map(point => at(point, rings[3]))); // prettier-ignore
  if (under) layPlate(faces, rim.map(point => at(point, rings[0])).reverse()); // prettier-ignore
}

/**
 * Fills a flat outline that bulges everywhere, its points told against the clock as it is seen.
 * @param {import('./city-surface.js').CityFaces} faces Its frame set.
 * @param {number[][]} outline `[u, v, out]` each.
 */
export function layPlate(faces, outline) {
  // two that lie on each other, where one round corner begins as another ends, are one
  const points = outline.filter((point, i) => {
    const next = outline[(i + 1) % outline.length];
    return Math.hypot(...point.map((n, axis) => n - next[axis])) > 1e-6;
  });
  for (let i = 1; i + 1 < points.length; i += 2) {
    const far = points[Math.min(i + 2, points.length - 1)];
    faces.face([points[0], points[i], far, points[i + 1]]);
  }
}

/**
 * Lays a sheet with round corners that stands proud of what looks out: a door's leaf, a panel, a key.
 *
 * @param {import('./city-surface.js').CityFaces} faces Its frame set.
 * @param {object} o
 * @param {number} [o.u=0] @param {number} o.v Its middle, metres. @param {number} o.out What it lies on.
 * @param {number} o.wide @param {number} o.high Metres. @param {number} [o.thick=0.012]
 * @param {number} [o.round=0.015] How far its corners are rounded. @param {number} [o.lean=0] Metres its head is further back than its foot. @param {number} [o.steps=3] Pieces to a corner.
 */
export function softPad(faces, { u = 0, v, out, wide, high, thick = 0.012, round = 0.015, lean = 0, steps = 3 }) {
  const rim = roundedRim(wide / 2, high / 2, Math.min(round, high / 2, wide / 2), steps).map(([x, y]) => [
    u + x,
    v + y,
    -lean * (y / high + 0.5),
  ]);
  rim.forEach(([x, y, back], i) => {
    const [nextX, nextY, nextBack] = rim[(i + 1) % rim.length];
    faces.face([[nextX, nextY, out + nextBack], [x, y, out + back], [nextX, nextY, out + thick + nextBack], [x, y, out + thick + back]]); // prettier-ignore
  });
  layPlate(faces, rim.map(([x, y, back]) => [x, y, out + thick + back]).reverse()); // prettier-ignore
}
