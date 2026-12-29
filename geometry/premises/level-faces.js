/**
 * Level things of any outline: a piece of floor or roof seen from above or below, a block with its sides, and the rail along an edge. Worker-safe.
 *
 * @level part
 * @module
 */
import { OPEN_SKY, SIDE, SURFACE, wallFrame } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { insetPolygon } from '../../math/plane/polygon.js';
import { convexParts } from '../../math/plane/polygon-cut.js';
import { SLAB } from './plan-rooms.js';

/**
 * Lays a convex piece as faces, its height told by the place.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces Its stuff set.
 * @param {number[][]} piece Counter-clockwise from above.
 * @param {(x: number, z: number) => number} heightAt
 * @param {number} [looks=1] 1 for one seen from above, -1 from below.
 */
export function lay(faces, piece, heightAt, looks = 1) {
  const corners = (looks > 0 ? piece : [...piece].reverse()).map(([x, z]) => [x, heightAt(x, z), z]),
    // over all its sides, for two of its corners may be one
    normal = corners.reduce(([x, y, z], [ax, ay, az], i) => {
      const [bx, by, bz] = corners[(i + 1) % corners.length];
      return [x + (ay - by) * (az + bz), y + (az - bz) * (ax + bx), z + (ax - bx) * (ay + by)];
    }, [0, 0, 0]), // prettier-ignore
    long = Math.hypot(...normal) || 1,
    unit = normal.map(value => value / long);
  for (let i = 1; i + 1 < corners.length; i += 2) {
    const start = faces.claim();
    [corners[0], corners[i], corners[Math.min(i + 2, corners.length - 1)], corners[i + 1]].forEach((point, k) =>
      faces.corner(start + k, point, unit, [point[0], point[2]], [0, 1]),
    );
  }
}

/** Metres over which the edge of a slab, a step or a pier is rounded: worn, as nothing outside keeps a sharp one. */
export const WORN = 0.015;

const SMOOTH = Math.PI / 3, // radians two sides turn by at the most to be read as one bent one
  MUCH_LONGER = 3; // times: beside a side so much longer a short one is its rounded corner

// The way each side looks at its two ends: across the corner where it goes on in a bend, its own where it ends.
function looksOf(outline) {
  const sides = outline.map(([x, z], i) => {
    const [nx, nz] = outline[(i + 1) % outline.length],
      long = Math.hypot(nx - x, nz - z) || 1;
    return { long, out: [-(nz - z) / long, (nx - x) / long] }; // to the right of who goes round it, turned below if that is within
  });
  const across = (one, other) => {
    const cos = one.out[0] * other.out[0] + one.out[1] * other.out[1];
    if (cos < Math.cos(SMOOTH)) return null;
    if (one.long > other.long * MUCH_LONGER) return one.out;
    if (other.long > one.long * MUCH_LONGER) return other.out;
    const sum = [one.out[0] + other.out[0], one.out[1] + other.out[1]],
      far = Math.hypot(...sum);
    return sum.map(value => value / far);
  };
  return sides.map((side, i) => {
    const [before, after] = [sides[(i + sides.length - 1) % sides.length], sides[(i + 1) % sides.length]];
    return [across(before, side) ?? side.out, across(side, after) ?? side.out];
  });
}

/**
 * A block over an outline: its top, its underside and its sides. A side that goes on in a bend is lit as one with the next, so that a round column has no facets.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces Its stuff set.
 * @param {number[][]} outline Counter-clockwise from above.
 * @param {(number | ((x: number, z: number) => number))[]} high `[low, top]`, metres; `top` a function of the place where it slopes.
 * @param {{ worn?: number, cuts?: Set<number>, about?: number[] | null }} [o] `worn`, over how many metres its upper edge is rounded (0: sharp; one that slopes stays so), but for the
 *   sides whose numbers are `cuts`, where it goes on in another block; `about`, the middle of the round it is a piece of.
 */
export function buildBlock(faces, outline, [low, top], { worn = 0, cuts = new Set(), about = null } = {}) {
  const slopes = typeof top === 'function',
    topAt = slopes ? top : () => top,
    round = slopes ? 0 : Math.min(worn, (top - low) / 2),
    rim =
      (round > 0 &&
        insetPolygon(
          outline,
          outline.map((_, i) => (cuts.has(i) ? 0 : round)),
        )) ||
      outline,
    down = rim === outline ? 0 : round,
    looks = looksOf(outline);
  faces.place(wallFrame([0, 0], [1, 0], 0).frame, OPEN_SKY);
  for (const piece of convexParts(rim)) lay(faces, piece, topAt);
  for (const piece of convexParts(outline)) lay(faces, piece, () => low, -1);
  outline.forEach((from, i) => {
    const next = (i + 1) % outline.length,
      to = outline[next],
      { frame, length } = wallFrame(from, to, 0),
      { ax, az, nx, nz } = frame,
      isArc = about && Math.abs(Math.hypot(from[0] - about[0], from[1] - about[1]) - Math.hypot(to[0] - about[0], to[1] - about[1])) < 0.01,
      // the way it looks at each end, in the wall's own frame `[along, up, out]`
      ways = [from, to].map((point, end) => {
        let [x, z] = looks[i][end];
        if (isArc) {
          const far = Math.hypot(point[0] - about[0], point[1] - about[1]) || 1;
          [x, z] = [(point[0] - about[0]) / far, (point[1] - about[1]) / far];
        }
        const out = x * nx + z * nz,
          turned = out < 0 ? -1 : 1; // the inner side of a ring looks at its middle
        return [(x * ax + z * az) * turned, 0, Math.abs(out)];
      }),
      isBent = ways.some(([along]) => Math.abs(along) > 1e-3),
      [lift, wide] = [topAt(...from) - down, topAt(...to) - down];
    faces.place(frame, OPEN_SKY);
    if (slopes || isBent)
      faces.face([[0, low, 0], [length, low, 0], [0, lift, 0], [length, wide, 0]], [[0, low], [length, low], [0, lift], [length, wide]], isBent ? [ways[0], ways[1], ways[0], ways[1]] : null); // prettier-ignore
    else faces.panel(0, low, length, lift);
    if (!down || cuts.has(i)) return;
    // its edge, worn: lit from the side's own way to straight up
    const inFrame = ([x, z]) => [(x - from[0]) * ax + (z - from[1]) * az, top, (x - from[0]) * nx + (z - from[1]) * nz];
    faces.face([[0, lift, 0], [length, wide, 0], inFrame(rim[i]), inFrame(rim[next])], null, [ways[0], ways[1], [0, 1, 0], [0, 1, 0]]); // prettier-ignore
  });
}

/**
 * A rail of steel posts and bars under a wooden hand, along the edge of a floor.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces
 * @param {{ from: number[], to: number[], length: number, y: number }} edge The drop to its right.
 * @param {{ high: number, colour: number, hand: number, filled?: boolean, glass?: boolean }} look Metres, and the colours of the steel and the hand, sRGB; `filled`, and it is one
 *   closed sheet of that colour under its hand, as a balcony of masonry is; `glass`, and there are panes between its posts in place of bars.
 * @param {{ front?: boolean, back?: boolean, panes?: import('../builder/city-surface.js').CityFaces }} [seen] Of one that is filled, whether the side over the drop is built, and the one within with the
 *   hand; and where panes of glass go.
 */
export function buildRail(
  faces,
  { from, to, length, y },
  { high, colour, hand, filled, glass },
  { front = true, back = true, panes } = {},
) {
  const { frame } = wallFrame(from, to, y);
  faces.place(frame, OPEN_SKY);
  if (filled) {
    const sides = (front ? SIDE.front : 0) + (back ? SIDE.back : 0),
      lengths = Math.max(1, Math.round(length / 1.4)); // light is baked at the corners, and those at its ends stand in the walls
    faces.use(SURFACE.paint, C(colour), 0.1, 0);
    for (let i = 0; i < lengths; i++) {
      const [u0, u1] = [i, i + 1].map(k => (length * k) / lengths);
      // the lower one covers the edge of the floor to its underside: ending over it, it would throw a frayed shadow there
      faces.slab([u0, u1], [-SLAB, 0.08], [-0.1, 0.012], sides + (front ? SIDE.bottom : 0));
      faces.slab([u0, u1], [0.08, high - 0.02], [-0.1, 0.012], sides);
    }
    // round where it turns: two sheets that meet at an angle leave a wedge open between them
    faces.drum([0, -SLAB, -0.044], high - 0.02 + SLAB, [0.056, 0.056], 8, false);
  } else {
    faces.use(SURFACE.metal, C(colour), 0.2, 0);
    const posts = Math.max(1, Math.round(length / 1.4));
    for (let i = 0; i <= posts; i++) {
      const u = 0.03 + ((length - 0.06) * i) / posts;
      faces.bar([u, -0.05, -0.05], [u, high, -0.05], 0.02);
    }
    if (glass && panes) {
      panes.place(frame, OPEN_SKY);
      for (let i = 0; i < posts; i++) {
        const [u0, u1] = [i, i + 1].map(k => 0.03 + ((length - 0.06) * k) / posts);
        panes.panel(u0 + 0.05, 0.07, u1 - 0.05, high - 0.07, -0.05);
        for (const u of [u0 + 0.045, u1 - 0.045])
          for (const v of [0.2, high - 0.22]) faces.bar([u - 0.025, v, -0.05], [u + 0.025, v, -0.05], 0.022); // what holds it
      }
    } else for (const v of [0.12, 0.34, 0.56, 0.78]) faces.bar([0, v, -0.05], [length, v, -0.05], 0.009);
  }
  if (!back) return;
  faces.use(SURFACE.wood, C(hand), 0.2, 0);
  faces.slab([0, length], [high - 0.02, high + 0.03], filled ? [-0.12, 0.032] : [-0.085, -0.015], SIDE.all);
  if (filled) faces.drum([0, high - 0.021, -0.044], 0.05, [0.076, 0.076], 8, true);
}

/**
 * The side of an outline that lies nearest to a point.
 *
 * @param {number[][]} outline
 * @param {number[]} point `[x, z]`
 * @returns {{ side: number, at: number[], off: number }} The number of the corner it begins at, its nearest place, and how far that is, metres.
 */
export function nearestSide(outline, [x, z]) {
  let best = { side: 0, at: outline[0], off: Infinity };
  outline.forEach(([ax, az], side) => {
    const [bx, bz] = outline[(side + 1) % outline.length],
      [dx, dz] = [bx - ax, bz - az],
      u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))),
      at = [ax + dx * u, az + dz * u],
      off = Math.hypot(x - at[0], z - at[1]);
    if (off < best.off) best = { side, at, off };
  });
  return best;
}
