/**
 * Lines of a plan that are no plain rectangle: the corners of a round end that is an arc of bays, and a front that steps out at its piers. The rooms behind
 * take their share of the same line, so walls and rooms meet. Worker-safe.
 *
 * ```js
 * const end = roundEnd({ x: 0, z: 0, radius: 10, first: 0, bay: 30, bays: 6 });
 * end.corner(3); // [10, 0]: the fourth of its seven corners
 * steppedLine({ face: 0, out: 1, piers: [[4, 2]], from: 6, to: 0 }).length; // 6: its two ends and the four corners of the pier
 * ```
 *
 * @level part
 * @need a house's round end in bays, or a front stepped by its piers, as corners for its plan and its rooms
 * @module
 */
const RADIANS = Math.PI / 180;

/**
 * An arc of straight bays about one middle.
 *
 * @param {object} arc
 * @param {number} arc.x Its middle. @param {number} arc.z @param {number} arc.radius Metres.
 * @param {number} arc.first Where its first corner lies: degrees from the way of −z towards +x. @param {number} arc.bay Degrees from one corner to the next, back towards −z for the numbers that grow.
 * @param {number} arc.bays How many.
 * @returns {{ corner: (i: number) => number[], corners: (list?: number[], from?: number, to?: number) => number[][], middle: (i: number, j?: number) => number[], all: number[], every: (step: number) => number[] }}
 *   `corner` by its number from 0 to `bays`; `corners` those of `list` from one number to another; `middle` halfway between two of them, the next if none is told; `all` their numbers, `every` the first and each
 *   `step`th that ends with the last.
 */
export function roundEnd({ x, z, radius, first, bay, bays }) {
  const all = Array.from({ length: bays + 1 }, (_, i) => i),
    corner = i => {
      const turn = (first - bay * i) * RADIANS;
      return [x + Math.sin(turn) * radius, z - Math.cos(turn) * radius].map(v => Number(v.toFixed(3)) + 0);
    };
  return {
    ...{ all, corner },
    corners: (list = all, from = 0, to = bays) => list.filter(i => i >= from && i <= to).map(corner),
    middle(i, j = i + 1) {
      const [a, b] = [corner(i), corner(j)];
      return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    },
    every: step => all.filter(i => i === 0 || (bays - i) % step === 0),
  };
}

/**
 * A front along x that steps out round its piers.
 *
 * @param {object} o
 * @param {number} o.face The z of the wall. @param {number} o.out That of the piers' faces.
 * @param {number[][]} o.piers Each `[from, to]` along x, from the greater to the lesser, one after another.
 * @param {number} o.from Where the line begins, the greater x. @param {number} o.to Where it ends.
 * @returns {number[][]} Its corners; an end that falls in a pier lies on that pier's face.
 */
export function steppedLine({ face, out, piers, from, to }) {
  const at = x => [x, piers.some(([a, b]) => x <= a && x >= b) ? out : face],
    steps = piers.flatMap(([a, b]) => [[a, face], [a, out], [b, out], [b, face]]); // prettier-ignore
  return [at(from), ...steps.filter(([x]) => x < from && x > to), at(to)];
}
