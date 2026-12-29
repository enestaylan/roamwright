/**
 * A near head's neck fitted to the body it stands on: the near one is modelled as a neck is, broad where it goes over into the back, and the plainer
 * body of a crowd has it narrower there, with a collar as close as that. Whatever of the near neck stands out of the body goes in to it.
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';

const LOW = 1.26, // metres: the heights the body is measured between,
  HIGH = 1.6,
  STEP = 0.008,
  ROWS = Math.round((HIGH - LOW) / STEP),
  WAYS = 40, // ways round it
  TAU = Math.PI * 2,
  AXIS = -0.02, // the middle of the neck lies so far before the body's
  ALIKE = [1.545, 1.6], // between these heights the near neck goes over from the body's breadth to its own
  BEHIND = [0.035, -0.015], // and between these depths, before the middle of the neck and behind it: a throat is left as it is
  SPARE = 0.024, // metres it may stand out of the body at the most, where it has gone over to its own breadth
  UNDER = { neck: 0.004, back: 0.03, from: 1.545, to: 1.515 }; // metres it stays under what is worn: at the neck, and where nothing of it is seen, between which heights

/**
 * Measures a body about the neck.
 *
 * @param {{ position: ArrayLike<number>, index: ArrayLike<number> }} parts The body, bald, as figure-body.js makes it.
 * @returns {(flesh: { position: Float32Array }) => void} Fits a near head's flesh to it.
 */
export function neckWithin({ position, index }) {
  const far = new Float32Array(ROWS * WAYS);
  const note = (x, y, z) => {
    const row = Math.round((y - LOW) / STEP);
    if (row < 0 || row >= ROWS) return;
    const way = Math.round((Math.atan2(x, z - AXIS) / TAU + 1) * WAYS) % WAYS,
      place = row * WAYS + way;
    far[place] = Math.max(far[place], Math.hypot(x, z - AXIS));
  };
  const corners = [0, 0, 0];
  for (let i = 0; i < index.length; i += 3) {
    for (let k = 0; k < 3; k++) corners[k] = index[i + k] * 3;
    const highs = corners.map(at => position[at + 1]);
    if (Math.max(...highs) < LOW || Math.min(...highs) > HIGH) continue;
    // over the whole of it: a body's triangles are larger than the places it is measured at
    const long = Math.max(
        ...corners.map((at, k) => Math.hypot(...[0, 1, 2].map(c => position[at + c] - position[corners[(k + 1) % 3] + c]))),
      ),
      parts = Math.min(24, Math.ceil(long / STEP));
    for (let a = 0; a <= parts; a++)
      for (let b = 0; a + b <= parts; b++) {
        const shares = [a / parts, b / parts, 1 - (a + b) / parts];
        note(...[0, 1, 2].map(c => shares.reduce((sum, share, k) => sum + share * position[corners[k] + c], 0)));
      }
  }
  return ({ position: flesh }) => {
    for (let i = 0; i < flesh.length; i += 3) {
      const [x, y, z] = [flesh[i], flesh[i + 1], flesh[i + 2] - AXIS];
      if (y >= ALIKE[1] || y < LOW) continue;
      const share = sstep(ALIKE[1], ALIKE[0], y) * sstep(...BEHIND, z),
        most = far[Math.min(ROWS - 1, Math.round((y - LOW) / STEP)) * WAYS + (Math.round((Math.atan2(x, z) / TAU + 1) * WAYS) % WAYS)],
        own = Math.hypot(x, z),
        // a bound that opens upward, and not a share of the way in to one: what was fitted once stays when it is fitted again
        within = most - lerp(UNDER.neck, UNDER.back, sstep(UNDER.from, UNDER.to, y)) + SPARE * (1 - share);
      if (!share || !most || own <= within) continue;
      const by = within / own;
      flesh[i] = x * by;
      flesh[i + 2] = z * by + AXIS;
    }
  };
}
