/**
 * The line of a rod or a tube that is bent, not mitred: straight runs with a round bend of one radius at each corner, as a bending machine or
 * a smith's horn leaves them.
 *
 * ```js
 * import { bentPath } from 'roamwright/geometry/shapes/bent-path.js';
 *
 * const hoop = bentPath([[0, 0, 0], [0, 0.9, 0], [0.6, 0.9, 0], [0.6, 0, 0]], { radius: 0.12 }); // a handrail's end, for `bentRod`
 * ```
 *
 * @level matter
 * @need a rod, a rail or a tube bent round its corners
 * @module
 */

const STRAIGHT = 0.02; // radians: a corner that turns less is no bend, nor one that folds back on itself

/**
 * Rounds the corners of a line.
 *
 * @param {number[][]} corners Its points, `[x, y, z]` metres, one after another.
 * @param {object} [options]
 * @param {number} [options.radius=0.05] Of each bend's middle line, metres; smaller where two corners stand too near each other for it.
 * @param {number} [options.steps=4] How many straight pieces a quarter turn is drawn with; a flatter bend has fewer.
 * @param {boolean} [options.closed=false] Its end meets its start.
 * @returns {number[][]} The points of the bent line, in the same order.
 */
export function bentPath(corners, { radius = 0.05, steps = 4, closed = false } = {}) {
  const many = corners.length,
    path = [];
  for (let i = 0; i < many; i++) {
    const at = corners[i],
      before = corners[closed ? (i + many - 1) % many : i - 1],
      after = corners[closed ? (i + 1) % many : i + 1];
    if (!before || !after) {
      path.push([...at]);
      continue;
    }
    const [back, on] = [before, after].map(other => other.map((v, axis) => v - at[axis])),
      [backLong, onLong] = [Math.hypot(...back), Math.hypot(...on)],
      cosine = back.reduce((sum, v, axis) => sum + v * on[axis], 0) / (backLong * onLong),
      turn = Math.PI - Math.acos(Math.max(-1, Math.min(1, cosine)));
    if (!(turn > STRAIGHT && turn < Math.PI - STRAIGHT)) {
      path.push([...at]);
      continue;
    }
    // the round touches both runs `reach` from the corner; `middle` is its own
    const reach = Math.min(radius * Math.tan(turn / 2), backLong * 0.49, onLong * 0.49),
      begins = back.map(v => (v / backLong) * reach),
      ends = on.map(v => (v / onLong) * reach),
      middle = begins.map((v, axis) => (v + ends[axis]) / (1 + cosine)),
      pieces = Math.max(1, Math.round((steps * turn) / (Math.PI / 2)));
    for (let step = 0; step <= pieces; step++) {
      const angle = (step / pieces) * turn,
        [first, last] = [Math.sin(turn - angle) / Math.sin(turn), Math.sin(angle) / Math.sin(turn)];
      path.push(at.map((v, axis) => v + middle[axis] + (begins[axis] - middle[axis]) * first + (ends[axis] - middle[axis]) * last));
    }
  }
  return path;
}
