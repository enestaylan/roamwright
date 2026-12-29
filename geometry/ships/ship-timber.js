/**
 * Timber as a shipwright works it, for the ship kit: a builder that notes which way the grain of every piece runs, boards between
 * four corners, and timbers swept along a curve (keel, stem, wales, rails) in one piece rather than in straight lengths. What the
 * builder notes is read by the timber surface (rendering/materials/timber-surface.js), which draws grain, seams and fastenings by it; any
 * other material leaves it unread. Plain arrays, for workers and the page alike.
 *
 * ```js
 * const timbers = new TimberBuilder();
 * sweepTimber(timbers, [[0, 0, -6], [0, -0.4, 0], [0, 0.6, 6]], { breadth: 0.24, depth: 0.3, colour: [0.3, 0.2, 0.12] });
 * ```
 *
 * @level matter
 * @need planks, beams and a keel whose grain runs along the wood
 * @module
 */
import { cross, unit } from '../../math/numbers/vectors.js';
import { GB } from '../builder/builder.js';

/**
 * The marks a piece of timber carries in the vertex attribute `aTag`: `along.z`, `along.y` and `along.x` the axis its grain runs
 * by, and `slant - a` a level one's that lies `a` radians from z toward x, 0 to pi; from `strake` on, a strake of a hull's side:
 * `strake + 2 k + v` for strake k, v from 0 at its lower edge to 1 at its upper; `painted` is added to a painted strake's, `athwart` to a
 * board's that runs across her, along x rather than z, `dry` to one's that no sea reaches (a deck's, an open boat's inside).
 */
export const TIMBER_MARKS = Object.freeze({
  along: Object.freeze({ z: 0, y: 1, x: 2 }),
  slant: -1,
  strake: 16,
  painted: 256,
  athwart: 512,
  dry: 1024,
});

const AXES = [TIMBER_MARKS.along.x, TIMBER_MARKS.along.y, TIMBER_MARKS.along.z];

// The mark of a piece by the way it lies: its longest side's, along the axis nearest to it.
function markOf(transform) {
  const e = transform.elements;
  let longest = 0,
    mark = 0;
  for (let column = 0; column < 3; column++) {
    const at = column * 4,
      length = Math.hypot(e[at], e[at + 1], e[at + 2]);
    if (length <= longest) continue;
    longest = length;
    const ways = [Math.abs(e[at]), Math.abs(e[at + 1]), Math.abs(e[at + 2])];
    mark = AXES[ways.indexOf(Math.max(...ways))];
  }
  return mark;
}

// A mark as it stands once a frame has turned the ship it belongs to (a building kit's boat, placed where it lies): a level timber is
// told by the angle it comes to lie at; a strake's grain by the nearer of the two level axes, and no longer by the water, which
// is not at height 0 there.
function turnedMark(mark, frame) {
  if (mark === TIMBER_MARKS.along.y) return mark;
  const e = frame.elements;
  if (mark >= TIMBER_MARKS.strake) {
    const { dry, athwart } = TIMBER_MARKS,
      kept = mark % athwart, // the strake, the place across it, and whether it is painted
      across = Math.floor(mark / athwart) % 2 === 1,
      column = across ? 0 : 8;
    return dry + (Math.abs(e[column]) > Math.abs(e[column + 2]) ? athwart : 0) + kept;
  }
  const column = mark === TIMBER_MARKS.along.x ? 0 : 8,
    angle = Math.atan2(e[column], e[column + 2]);
  return TIMBER_MARKS.slant - ((angle + 2 * Math.PI) % Math.PI);
}

/**
 * A geometry builder for timber: each shape added is marked with the way its grain runs, along its longest side. Given a frame of its
 * own (`M`), it marks what it is given as the frame has turned it.
 */
export class TimberBuilder extends GB {
  constructor() {
    super();
    this.tg = [];
  }
  /**
   * Adds a shape as `GB.add` does, its grain along its longest side.
   * @param {THREE.BufferGeometry} geometry - The unit shape; it is not changed.
   * @param {number[]} color - Linear [r, g, b].
   * @param {THREE.Matrix4} transform - Where it stands and how large it is.
   * @returns {TimberBuilder} The builder.
   */
  add(geometry, color, transform) {
    this.mark(markOf(transform));
    return super.add(geometry, color, transform);
  }
  /**
   * Marks what is put in next.
   * @param {number} mark - One of `TIMBER_MARKS`, or a strake's, in the ship's own frame.
   */
  mark(mark) {
    this.tv = this.M ? turnedMark(mark, this.M) : mark;
  }
}

/**
 * Marks what is put into a builder next, if it is one that keeps marks: any other's tags (a building kit's wall heights) are its own.
 * @param {GB} builder - The builder.
 * @param {number} mark - One of `TIMBER_MARKS`, or a strake's.
 */
export function markTimber(builder, mark) {
  if (builder instanceof TimberBuilder) builder.mark(mark);
}

// The way three corners turn, as a unit vector, or null where they lie on one line and have no face.
function facing(a, b, c) {
  const ux = b[0] - a[0],
    uy = b[1] - a[1],
    uz = b[2] - a[2],
    vx = c[0] - a[0],
    vy = c[1] - a[1],
    vz = c[2] - a[2],
    nx = uy * vz - uz * vy,
    ny = uz * vx - ux * vz,
    nz = ux * vy - uy * vx,
    length = Math.hypot(nx, ny, nz);
  return length < 1e-9 ? null : [nx / length, ny / length, nz / length];
}

/**
 * A board between four corners, facing as it turns with its whole outline, so that one bent a little across its diagonal keeps one
 * shade. Where the outline gives no turn one of its triangles' stands in, and a triangle without area is left out.
 *
 * @param {GB} builder - The builder it goes into.
 * @param {number[][]} corners - Four points, metres, counter-clockwise as it is seen.
 * @param {number[] | ((point: number[]) => number[])} colour - Linear [r, g, b], or a function that gives a corner's.
 * @param {number[]} [marks] - Each corner's mark (`TIMBER_MARKS`); the builder's own where none are given.
 */
export function board(builder, corners, colour, marks) {
  const [a, b, c, d] = corners,
    normal = facing(a, b, d) ?? facing(a, b, c) ?? facing(a, c, d),
    was = builder.tv;
  if (!normal) return;
  for (const [second, third] of [
    [1, 2],
    [2, 3],
  ]) {
    if (!facing(a, corners[second], corners[third])) continue;
    for (const k of [0, second, third]) {
      const point = corners[k],
        tone = typeof colour === 'function' ? colour(point) : colour;
      if (marks) markTimber(builder, marks[k]);
      builder.raw(point[0], point[1], point[2], normal[0], normal[1], normal[2], tone[0], tone[1], tone[2]);
    }
  }
  builder.tv = was;
}

const reach = (point, side, across, rise, up) => [
  point[0] + side[0] * across + rise[0] * up,
  point[1] + side[1] * across + rise[1] * up,
  point[2] + side[2] * across + rise[2] * up,
];

/**
 * A squared timber bent along a line of points, in one piece: its four faces run smooth round the bend and keep sharp edges.
 *
 * @param {GB} builder - The builder it goes into.
 * @param {number[][]} path - The points its middle runs through, two at least, metres.
 * @param {object} shape
 * @param {number | ((share: number) => number)} shape.breadth - Metres across, along `side`; a function of the share of the way from
 *   its first point (0) to its last (1) for one that tapers.
 * @param {number | ((share: number) => number)} shape.depth - Metres the other way across it, likewise.
 * @param {number[] | ((share: number) => number[])} [shape.side=[1, 0, 0]] - The way its breadth lies, about square to its run.
 * @param {number[]} shape.colour - Linear [r, g, b].
 */
export function sweepTimber(builder, path, { breadth, depth, side = [1, 0, 0], colour }) {
  const last = path.length - 1,
    at = (value, share) => (typeof value === 'function' ? value(share) : value),
    rings = path.map((point, i) => {
      const before = path[Math.max(0, i - 1)],
        after = path[Math.min(last, i + 1)],
        run = unit([after[0] - before[0], after[1] - before[1], after[2] - before[2]]),
        rise = unit(cross(run, at(side, i / last))),
        across = unit(cross(rise, run)),
        half = at(breadth, i / last) / 2,
        high = at(depth, i / last) / 2;
      return {
        run,
        corners: [
          reach(point, across, half, rise, -high),
          reach(point, across, half, rise, high),
          reach(point, across, -half, rise, high),
          reach(point, across, -half, rise, -high),
        ],
        faces: [across, rise, across.map(v => -v), rise.map(v => -v)],
      };
    }),
    along = [0, 1, 2].map(axis => Math.abs(path[last][axis] - path[0][axis])),
    was = builder.tv,
    put = (point, normal) => builder.raw(point[0], point[1], point[2], normal[0], normal[1], normal[2], colour[0], colour[1], colour[2]);
  markTimber(builder, AXES[along.indexOf(Math.max(...along))]);
  for (let i = 0; i < last; i++)
    for (let face = 0; face < 4; face++) {
      const next = (face + 1) % 4,
        [near, far] = [rings[i], rings[i + 1]];
      // each face's corners run along her and up it, so that it is seen from outside
      for (const [ring, corner] of [
        [near, face],
        [near, next],
        [far, next],
        [near, face],
        [far, next],
        [far, face],
      ])
        put(ring.corners[corner], ring.faces[face]);
    }
  for (const [ring, sign] of [
    [rings[0], -1],
    [rings[last], 1],
  ]) {
    const end = ring.run.map(v => v * sign);
    for (const corner of sign < 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) put(ring.corners[corner], end);
  }
  builder.tv = was;
}
