/**
 * Lines and rings of a map given the wander of real ones, from a few points and a seed: a shore, a cliff's rim, the outline of a mesa with its buttresses
 * and bays; what fell from them, fanned out below; and a line cut into even steps or an oval
 * into slices. Plain arithmetic with no state, so that a world's data may hold the few
 * points and take the rest from here, the same in a page, a worker and Node.
 *
 * ```js
 * import { fannedSpots, steppedLine, wanderedLine, wanderedRing } from 'roamwright/math/plane/drawn-edges.js';
 *
 * const rim = wanderedLine([[0, 0], [60, 10], [90, 60]], { step: 2, reach: 4, seed: 41 });
 * const mesa = wanderedRing({ x: 40, y: 80, rx: 18, ry: 11, turn: 0.4, seed: 3 });
 * const scree = fannedSpots({ x: 60, y: 10, turn: 1.2, long: 20, head: 4, foot: 12, seed: 7 });
 * const posts = steppedLine(rim, 7);
 * ```
 *
 * @level part
 * @need the outline of a mesa, a cliff's edge or a shore that wanders, or a fan of scree, from a few points
 * @module
 */
const share = value => ((value % 1) + 1) % 1,
  hashOf = (seed, k, by) => share(Math.sin(seed * by + k) * 43758.5453);

/**
 * An ellipse whose edge wanders in buttresses and bays.
 * @param {object} ring
 * @param {number} ring.x Its middle; `y` likewise.
 * @param {number} ring.y
 * @param {number} ring.rx Half its breadth along its own first way; `ry` along the other.
 * @param {number} ring.ry
 * @param {number} [ring.turn=0] Radians.
 * @param {number} [ring.seed=1]
 * @param {number} [ring.points=16]
 * @param {number} [ring.least=0.82] The nearest its edge comes to the middle, as a share of the ellipse.
 * @param {number} [ring.wander=0.3] How much farther it may go.
 * @returns {number[][]} `[x, y]`, not closed.
 */
export const wanderedRing = ({ x, y, rx, ry, turn = 0, seed = 1, points = 16, least = 0.82, wander = 0.3 }) =>
  Array.from({ length: points }, (_, k) => {
    const angle = (k / points) * Math.PI * 2,
      out = least + wander * hashOf(seed, k * 78.233, 12.9898),
      u = Math.cos(angle) * rx * out,
      v = Math.sin(angle) * ry * out;
    return [x + u * Math.cos(turn) - v * Math.sin(turn), y + u * Math.sin(turn) + v * Math.cos(turn)];
  });

/** The three waves a line wanders in: the least length of each, how much longer it may be, and its share of the whole reach. */
export const LINE_WAVES = Object.freeze([Object.freeze([6.5, 3, 0.55]), Object.freeze([2.4, 1.2, 0.3]), Object.freeze([0.9, 0.5, 0.15])]);

/**
 * A line through the same corners that wanders to either side of the straight way, and keeps its last point.
 * @param {number[][]} line `[x, y]`, two points or more.
 * @param {object} how
 * @param {number} how.step From one point to the next, about.
 * @param {number} how.reach How far it goes to a side at most.
 * @param {number} [how.seed=1]
 * @param {ReadonlyArray<ReadonlyArray<number>>} [how.waves=LINE_WAVES] In the line's own unit.
 * @returns {number[][]}
 */
export function wanderedLine(line, { step, reach, seed = 1, waves = LINE_WAVES }) {
  const drawn = k => hashOf(seed, k * 12.9898, 7.13),
    swung = waves.map(([least, more, part], k) => [least + drawn(k + 1) * more, part, drawn(k + 4) * Math.PI * 2]),
    out = [];
  let along = 0;
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1],
      [bx, by] = line[i],
      long = Math.hypot(bx - ax, by - ay),
      pieces = Math.max(1, Math.round(long / step));
    for (let k = 0; k < pieces; k++) {
      const t = k / pieces,
        at = along + long * t,
        off = reach * swung.reduce((sum, [length, part, phase]) => sum + part * Math.sin((at / length) * Math.PI * 2 + phase), 0);
      out.push([ax + (bx - ax) * t + (-(by - ay) / long) * off, ay + (by - ay) * t + ((bx - ax) / long) * off]);
    }
    along += long;
  }
  out.push(line.at(-1));
  return out;
}

/**
 * Round spots fanned out from a point, wider toward the foot: a few down the middle, the rest scattered over it, broken and overlapping.
 * @param {object} fan
 * @param {number} fan.x Its head; `y` likewise.
 * @param {number} fan.y
 * @param {number} fan.turn Which way it runs, radians from +x towards +y.
 * @param {number} fan.long
 * @param {number} fan.head How broad it is there, and `foot` at its other end.
 * @param {number} fan.foot
 * @param {number} [fan.seed=1] A whole number over 0.
 * @param {number} [fan.count=12]
 * @param {number} [fan.middle=4] How many of them lie down its middle.
 * @returns {{ x: number, y: number, rx: number, ry: number }[]} In the fan's own unit; a spot is about a quarter of a unit across.
 */
export function fannedSpots({ x, y, turn, long, head, foot, seed = 1, count = 12, middle = 4 }) {
  const [dx, dy] = [Math.cos(turn), Math.sin(turn)];
  let state = seed;
  const drawn = () => (state = (state * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: count }, (_, i) => {
    const isMiddle = i < middle,
      t = isMiddle ? i / (middle - 1) : drawn(),
      across = isMiddle ? 0 : (drawn() - 0.5) * (head + (foot - head) * t),
      rx = isMiddle ? 0.28 + 0.12 * t : 0.24 + drawn() * 0.14;
    return { x: x + dx * long * t - dy * across, y: y + dy * long * t + dx * across, rx, ry: rx * (0.8 + drawn() * 0.4) };
  });
}

/**
 * A line cut into steps of no more than `most`, each leg by itself; its last point is left out.
 * @param {number[][]} line `[x, y]`.
 * @param {number} most
 * @param {(from: number[], to: number[]) => number} [longOf] A leg's length, by which it is cut; the straight way between them unless told.
 * @returns {number[][]}
 */
export const steppedLine = (line, most, longOf = ([ax, ay], [bx, by]) => Math.hypot(bx - ax, by - ay)) =>
  line.slice(1).flatMap((to, i) => {
    const from = line[i],
      pieces = Math.ceil(longOf(from, to) / most);
    return Array.from({ length: pieces }, (_, k) => from.map((value, axis) => value + ((to[axis] - value) * k) / pieces));
  });

/**
 * An oval as slices across its breadth, each a box as deep as the oval is there: what keeps a flyer or a walker out of an outcrop or a mound without an
 * outline to reckon with.
 * @param {object} oval
 * @param {number} [oval.x=0] Its middle; `y` likewise.
 * @param {number} [oval.y=0]
 * @param {number} oval.rx Half its breadth.
 * @param {number} oval.ry Half its depth.
 * @param {number} oval.slice Metres from one slice to the next.
 * @param {number} [oval.ends=0] Metres left out at either end, where an outcrop is low.
 * @param {number} [oval.lap=0] How far each reaches over the next.
 * @returns {number[][]} `[x, y, half its breadth, half its depth]` each.
 */
export const slicedOval = ({ x = 0, y = 0, rx, ry, slice, ends = 0, lap = 0 }) =>
  Array.from({ length: Math.floor((2 * (rx - ends)) / slice) + 1 }, (_, i) => {
    const out = -rx + ends + i * slice;
    return [x + out, y, slice / 2 + lap, ry * Math.sqrt(1 - (out / rx) ** 2)];
  });
