/**
 * Someone as they stand dressed, arms and all, as what is thrown over them touches them: at every height a line drawn taut round
 * them (taut-line.js), so that a cloak spans the hollow of a back and the gap between an arm and a side, as cloth does, and never
 * falls in among the clothes under it.
 *
 * @level part
 * @module
 */
import { hullOf, reachOut } from '../../math/plane/taut-line.js';

const TOP = 1.7, // metres: the heights it is measured between, the first from the ground,
  STEP = 0.014, //   how far apart,
  NEAR = 0.007, //   and how far from one a point still counts for it
  AROUND = 96, // and the ways round, where nothing says how many
  MIDDLE = -0.02, // the line it is measured from stands this far before the person's own middle
  SLOPES = 1.38, // from here up a shoulder falls away: a height there is not made even with those over and under it
  COMES_IN = 0.3, // metres nearer for each metre down
  EASED = 2, // how many times it is made even, never further in than it was
  LEAST = 0.03, // over the head's height there is only the line itself
  STEEPEST = 4; // how flat a shoulder it still slides off, as a breadth over a height

// Draws each way round straight from height to height over whatever lies further in between them, from the shoulders (row `top`) down.
function spanHollows(table, WAYS, top) {
  const held = new Int32Array(top + 1); // the heights the line down one way round turns at
  for (let k = 0; k < WAYS; k++) {
    const at = j => table[j * WAYS + k];
    let n = 0;
    for (let j = top; j >= 0; j--) {
      while (n > 1 && (at(held[n - 1]) - at(held[n - 2])) * (held[n - 2] - j) <= (at(j) - at(held[n - 2])) * (held[n - 2] - held[n - 1]))
        n--;
      held[n++] = j;
    }
    for (let i = 1; i < n; i++) {
      const [high, low] = [held[i - 1], held[i]],
        [from, to] = [at(high), at(low)];
      for (let j = high - 1; j > low; j--) table[j * WAYS + k] = from + ((to - from) * (high - j)) / (high - low);
    }
  }
}

/**
 * @param {Float64Array[]} skins - The points of all that is worn and of who wears it.
 * @param {number} [WAYS] - The ways round it is measured in.
 * @param {boolean} [hangs] - Whether it is for a cloth that hangs clear from the shoulders: from what stands out over a waist or a knee to
 *   what stands out under it a weight of cloth falls straight, and does not follow the body in.
 * @returns {{ reach: function(number, number): number, onto: function(number[]): number[], touch: function(number, number, number, Float64Array): number }}
 *   `reach`: how far from the middle line it is at a height and an angle (0 before, and round to the left hand of who looks at it);
 *   `onto`: a point moved straight in or out onto it; `off` and `laid`: a cloth measured from it and laid about it; `touch`: how far off it a point is (less than 0 within) and the way out there,
 *   written into the last.
 */
function dressedHull(skins, WAYS = AROUND, hangs = false) {
  const count = Math.round(TOP / STEP) + 1,
    rows = Array.from({ length: count }, () => []);
  for (const at of skins)
    for (let i = 0; i < at.length; i += 3) {
      const y = at[i + 1];
      for (let j = Math.max(0, Math.ceil((y - NEAR) / STEP)); j < count && j * STEP <= y + NEAR; j++) rows[j].push([at[i], at[i + 2]]);
    }
  const ways = Array.from({ length: WAYS }, (_, k) => [Math.sin((k / WAYS) * 2 * Math.PI), Math.cos((k / WAYS) * 2 * Math.PI)]);
  let table = new Float64Array(count * WAYS).fill(LEAST);
  rows.forEach((points, j) => {
    if (points.length < 3) return;
    const line = hullOf(points);
    ways.forEach((way, k) => (table[j * WAYS + k] = Math.max(LEAST, reachOut(line, [0, MIDDLE], way))));
  });
  // down from the shoulders what is thrown over them hangs, and comes in under an arm or a hand only slowly
  for (let j = Math.floor(SLOPES / STEP); j >= 0; j--)
    for (let k = 0; k < WAYS; k++) table[j * WAYS + k] = Math.max(table[j * WAYS + k], table[(j + 1) * WAYS + k] - STEP * COMES_IN);
  if (hangs) spanHollows(table, WAYS, Math.floor(SLOPES / STEP));
  for (let round = 0; round < EASED; round++) {
    const even = Float64Array.from(table);
    for (let j = 0; j < count; j++)
      for (let k = 0; k < WAYS; k++) {
        const level = j * STEP > SLOPES && table[j * WAYS + k] > LEAST,
          [up, down] = level ? [j, j] : [Math.min(count - 1, j + 1), Math.max(0, j - 1)],
          about =
            table[up * WAYS + k] + table[down * WAYS + k] + table[j * WAYS + ((k + 1) % WAYS)] + table[j * WAYS + ((k + WAYS - 1) % WAYS)];
        even[j * WAYS + k] = Math.max(table[j * WAYS + k], about / 4);
      }
    table = even;
  }
  const reach = (y, turn) => {
    const v = Math.min(count - 1.001, Math.max(0, y / STEP)),
      a = ((turn / (2 * Math.PI)) * WAYS + WAYS) % WAYS,
      j = Math.floor(v),
      k = Math.floor(a) % WAYS,
      l = (k + 1) % WAYS,
      [f, g] = [v - j, a - Math.floor(a)],
      low = table[j * WAYS + k] * (1 - g) + table[j * WAYS + l] * g,
      high = table[(j + 1) * WAYS + k] * (1 - g) + table[(j + 1) * WAYS + l] * g;
    return low * (1 - f) + high * f;
  };
  return {
    reach,
    /** How far off it each of a cloth's points is, straight out. */
    off(at) {
      const out = new Float32Array(at.length / 3);
      for (let i = 0; i < out.length; i++) {
        const [x, z] = [at[i * 3], at[i * 3 + 2] - MIDDLE];
        out[i] = Math.hypot(x, z) - reach(at[i * 3 + 1], Math.atan2(x, z));
      }
      return out;
    },
    /** A cloth that hung about another, so far out of that, laid about this one no nearer than `least` has it at a height. */
    laid(at, off, least) {
      const out = new Float64Array(at.length);
      for (let i = 0; i < off.length; i++) {
        const [x, y, z] = [at[i * 3], at[i * 3 + 1], at[i * 3 + 2] - MIDDLE],
          r = (reach(y, Math.atan2(x, z)) + Math.max(off[i], least(y))) / (Math.hypot(x, z) || 1);
        out[i * 3] = x * r;
        out[i * 3 + 1] = y;
        out[i * 3 + 2] = MIDDLE + z * r;
      }
      return out;
    },
    /** How far from the middle line a point is, how far this is that way, and the way: across and forward. */
    from(x, y, z) {
      const r = Math.hypot(x, z - MIDDLE) || 1e-6;
      return [r, reach(y, Math.atan2(x, z - MIDDLE)), x / r, (z - MIDDLE) / r];
    },
    /** A point moved straight in or out onto it, or `out` metres off it. */
    onto([x, y, z], out = 0) {
      const turn = Math.atan2(x, z - MIDDLE),
        r = reach(y, turn) + out;
      return [Math.sin(turn) * r, y, MIDDLE + Math.cos(turn) * r];
    },
    touch(x, y, z, out) {
      const turn = Math.atan2(x, z - MIDDLE),
        far = Math.hypot(x, z - MIDDLE) || 1e-6,
        r = reach(y, turn);
      if (far > r * 1.6 + 0.1) return 1; // nowhere near it
      const rise = Math.max(-STEEPEST, Math.min(STEEPEST, (reach(y + STEP / 2, turn) - reach(y - STEP / 2, turn)) / STEP)),
        round = (reach(y, turn + 0.05) - reach(y, turn - 0.05)) / (0.1 * far),
        [sx, cz] = [x / far, (z - MIDDLE) / far],
        l = 1 / Math.sqrt(1 + rise * rise + round * round);
      out[0] = (sx - round * cz) * l;
      out[1] = -rise * l;
      out[2] = (cz + round * sx) * l;
      return (far - r) * l;
    },
  };
}

export { dressedHull };
