/**
 * Gives the sculpted body and what is worn on it a person's own neck (neck-form.js): how much further out than the middling one's the skin of theirs lies, asked
 * for along lines that run out from the middle of the neck and rise to the sides, so that they cross the slopes to the shoulders and do not run along them.
 *
 * @level matter
 * @module
 */
import { clamp, sstep } from '../../math/numbers/scalar.js';
import { neckField } from './body-form.js';
import { AXIS, MIDDLING } from './neck-form.js';

/** How the lines a neck is measured along slant: metres up for each one out to the side, as the shoulders rise to it. */
const RISES = 0.42;
const LOW = 1.38, // the feet of the lines the neck is measured along: from here
  HIGH = 1.665, //   to there
  APART = 0.0095, // so far from one to the next,
  ROUND = 28, //    and so many from the throat round to the nape
  TOLD = [1.4, 1.44], // over which heights the neck begins to tell on the trunk
  ARMS = [0.06, 0.165], // and how far out it ends to, where the shoulder is the arm's
  FAR = 0.3,
  NEAR_ENOUGH = 1e-5,
  EVENED = 2, // times the table is evened: where a line grazes a hollow's edge, one skin is met a little sooner than the other
  KEPT = 60; // necks measured already

const ROWS = Math.round((HIGH - LOW) / APART) + 1,
  measured = new Map();

/**
 * How far out along a line the skin of a field is.
 *
 * @param {{ at: function(number, number, number): number }} field
 * @param {number} foot The height the line begins at, in the middle of the neck.
 * @param {number} across How much of a metre of it goes to the side, and how much forward.
 * @param {number} fore
 * @param {number} [rises] How far it rises for each metre across.
 * @returns {number} Metres, across and forward.
 */
function skinAlong(field, foot, across, fore, rises = RISES) {
  let t = 0.02;
  for (let i = 0; i < 40 && t < FAR; i++) {
    const d = field.at(across * t, foot + rises * across * t, AXIS + fore * t);
    t -= d * 0.93;
    if (Math.abs(d) < NEAR_ENOUGH) break;
  }
  return Math.min(t, FAR);
}

function measure(numbers, fem) {
  const { own, ...plain } = numbers,
    name = own ? null : fem + JSON.stringify(plain);
  if (measured.has(name)) return measured.get(name);
  const field = neckField(fem, numbers),
    out = new Float32Array(ROWS * (ROUND + 1));
  for (let i = 0; i < ROWS; i++)
    for (let j = 0; j <= ROUND; j++) {
      const a = (Math.PI * j) / ROUND;
      out[i * (ROUND + 1) + j] = skinAlong(field, LOW + i * APART, Math.sin(a), Math.cos(a));
    }
  if (name) {
    if (measured.size >= KEPT) measured.delete(measured.keys().next().value);
    measured.set(name, out);
  }
  return out;
}

// The shares four numbers in a row have at a place between the middle two, on a curve without a corner (a uniform cubic spline).
function curved(t, out) {
  const r = 1 - t;
  out[0] = (r * r * r) / 6;
  out[1] = (3 * t * t * t - 6 * t * t + 4) / 6;
  out[2] = (3 * r * r * r - 6 * r * r + 4) / 6;
  out[3] = (t * t * t) / 6;
}

// Each number of the table drawn toward its neighbours', across the lines and along them; round the throat and the nape it goes on as in a mirror.
function evened(table) {
  const wide = ROUND + 1;
  let [from, to] = [table, new Float32Array(table.length)];
  for (let round = 0; round < EVENED; round++) {
    for (let i = 0; i < ROWS; i++)
      for (let j = 0; j < wide; j++) {
        const [up, down] = [Math.max(0, i - 1), Math.min(ROWS - 1, i + 1)],
          [left, right] = [Math.abs(j - 1), j === ROUND ? ROUND - 1 : j + 1];
        to[i * wide + j] =
          from[i * wide + j] * 0.4 + (from[up * wide + j] + from[down * wide + j] + from[i * wide + left] + from[i * wide + right]) * 0.15;
      }
    [from, to] = [to, from];
  }
  return from;
}

/**
 * @param {import('./neck-form.js').NeckNumbers} numbers The neck.
 * @param {0 | 1} fem 1 for a woman's body.
 * @returns {?function(number, number, number, number[]): void} Adds to its last argument (metres across, up and forward) how far a point of the sculpted body, or of what lies on it,
 *   goes with this neck; nothing for a middling one, whose the sculpted body has.
 */
function neckMover(numbers, fem) {
  if (numbers === MIDDLING[fem]) return null;
  const [own, common] = [measure(numbers, fem), measure(MIDDLING[fem], fem)],
    more = evened(own.map((v, i) => v - common[i]));
  const [up, along] = [new Float64Array(4), new Float64Array(4)];
  return (x, y, z, out) => {
    const far = Math.abs(x);
    if (y < TOLD[0] || far > ARMS[1]) return;
    const fore = z - AXIS,
      away = Math.hypot(far, fore);
    if (away < 1e-6) return;
    const across = far / away,
      row = clamp((y - RISES * far - LOW) / APART, 0, ROWS - 1),
      round = (Math.atan2(far, fore) / Math.PI) * ROUND,
      i = Math.min(ROWS - 2, Math.floor(row)),
      j = Math.min(ROUND - 1, Math.floor(round));
    curved(row - i, up);
    curved(round - j, along);
    let by = 0;
    for (let a = 0; a < 4; a++) {
      const at = clamp(i + a - 1, 0, ROWS - 1) * (ROUND + 1);
      for (let b = 0; b < 4; b++) {
        const c = Math.abs(j + b - 1);
        by += up[a] * along[b] * more[at + (c > ROUND ? 2 * ROUND - c : c)];
      }
    }
    by *= sstep(TOLD[0], TOLD[1], y) * sstep(ARMS[1], ARMS[0], far);
    out[0] += Math.sign(x) * across * by;
    out[1] += RISES * across * by;
    out[2] += (fore / away) * by;
  };
}

/** How much further forward than the sculpted body's a plain body's neck stands, metres. */
const NECK_FORE = 0.017,
  STRAIGHT = 1.53; // the height below which it goes straight down into what is worn: a sculpted one opens into the shoulders there, which are the trunk's here
const rounds = new Map(); // of plain bodies, whose crowds share a few necks

/**
 * How far from its middle the skin of a neck is, for a plain body whose neck is lofted ring by ring (figure-head-features.js) and what is made to stand round it.
 *
 * @param {import('./neck-form.js').NeckNumbers} numbers The neck.
 * @param {0 | 1} fem 1 for a woman's body.
 * @param {boolean} [open] Whether it is seen to its foot, on bare shoulders, and so opens into them.
 * @returns {function(number, number): number} Of a height and an angle round from the front, radians: metres, level, from the middle at `AXIS`.
 */
function neckRound(numbers, fem, open = false) {
  const { own, ...plain } = numbers,
    name = own ? null : `${fem}${open ? 1 : 0}${JSON.stringify(plain)}`;
  if (rounds.has(name)) return rounds.get(name);
  const field = neckField(fem, numbers),
    found = new Map(),
    round = (y, angle) => {
      const a = Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))), // the two sides are one another's image
        high = open ? y : Math.max(y, STRAIGHT),
        key = `${Math.round(high * 1e4)} ${Math.round(a * 1e3)}`;
      if (!found.has(key)) found.set(key, skinAlong(field, high, Math.sin(a), Math.cos(a), 0));
      return found.get(key);
    };
  if (name) {
    if (rounds.size >= KEPT) rounds.delete(rounds.keys().next().value);
    rounds.set(name, round);
  }
  return round;
}

/**
 * Lays a point of a ring round a plain body's neck on its skin.
 *
 * @param {function(number, number): number} neckAt neckRound's.
 * @param {number[]} p The point, metres: its height is kept, its place across and forward written.
 * @param {number} angle How far round the ring it is, radians from the person's left.
 * @param {number} [off] How far off the skin.
 */
function onNeck(neckAt, p, angle, off = 0) {
  const r = neckAt(p[1], angle - Math.PI / 2) + off;
  p[0] = Math.cos(angle) * r;
  p[2] = AXIS + NECK_FORE + Math.sin(angle) * r;
}

export { NECK_FORE, RISES, neckMover, neckRound, onNeck, skinAlong };
