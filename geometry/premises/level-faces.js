/**
 * Level things of any outline: a piece of floor or roof seen from above or below, a block with its sides, and the rail along an edge. Worker-safe.
 *
 * @level part
 * @module
 */
import { OPEN_SKY, SIDE, SURFACE, wallFrame } from '../builder/city-surface.js';
import { layBoard, layTube } from '../builder/city-tube.js';
import { C } from '../builder/primitives.js';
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

/**
 * A block over an outline: its top, its underside and its sides.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces Its stuff set.
 * @param {number[][]} outline Counter-clockwise from above.
 * @param {number[]} high `[low, top]`, metres.
 */
export function buildBlock(faces, outline, [low, top]) {
  faces.place(wallFrame([0, 0], [1, 0], 0).frame, OPEN_SKY);
  for (const piece of convexParts(outline)) {
    lay(faces, piece, () => top);
    lay(faces, piece, () => low, -1);
  }
  outline.forEach((from, i) => {
    const { frame, length } = wallFrame(from, outline[(i + 1) % outline.length], 0);
    faces.place(frame, OPEN_SKY);
    faces.panel(0, low, length, top);
  });
}

const FOOT = -SLAB - 0.014; // metres: how far a closed parapet goes down, a little under the ceiling below, for in one plane with it the two would flicker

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
      faces.slab([u0, u1], [FOOT, 0.08], [-0.1, 0.012], sides + (front ? SIDE.bottom : 0));
      faces.slab([u0, u1], [0.08, high - 0.02], [-0.1, 0.012], sides);
    }
    // round where it turns: two sheets that meet at an angle leave a wedge open between them
    for (const [y0, y1] of [[FOOT, 0.08], [0.08, high - 0.02]]) faces.drum([0, y0, -0.044], y1 - y0, [0.056, 0.056], 8, false); // prettier-ignore
    faces.drum([0, FOOT, -0.044], 0.004, [0.001, 0.056], 8, false); // and closed from below
  } else {
    faces.use(SURFACE.metal, C(colour), 0.2, 0);
    const posts = Math.max(1, Math.round(length / 1.4));
    for (let i = 0; i <= posts; i++) {
      const u = 0.03 + ((length - 0.06) * i) / posts;
      layTube(faces, [[u, -0.05, -0.05], [u, high, -0.05]], 0.019, { closed: false }); // prettier-ignore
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
  layBoard(faces, [0, length], [high - 0.02, high + 0.03], filled ? [-0.12, 0.032] : [-0.085, -0.015], { round: filled ? 0.014 : 0.022 });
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
