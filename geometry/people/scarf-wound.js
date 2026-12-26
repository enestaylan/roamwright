/**
 * A scarf wound twice round the neck of someone who is dressed: one long roll of gathered wool, its pleats running along it, the lower
 * turn slack over the breast, and its ends falling from under the roll in pleats of their own to a fringe.
 *
 * @level part
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { HEAD, ROOT } from '../bodies/figure-bones.js';
import { armShare } from './body-build.js';
import { KIND, garmentTag } from '../bodies/garment-tags.js';
import { addSheet } from './laid-sheet.js';
import { PART } from './sewn-lines.js';

const TAU = Math.PI * 2,
  AXIS = -0.011, // the middle of the neck
  TURNS = 2.12,
  ROLL = { out: 0.019, up: 0.031, inner: 0.079, outer: 0.094 }, // half the breadth and the height of the roll, and how far from the neck's middle each turn runs
  COLLARED = new Set(['blazer', 'long coat', 'jacket']), // cuts whose collar stands at the nape: the lower turn lies on it, so much higher and farther out
  ON_COLLAR = { up: 0.03, out: 0.008 },
  OVER = 0.023, // metres an end lies off what is worn there: a lapel is under it
  END = { from: 1.452, to: 1.12, top: 0.026, foot: 0.066, fringe: 0.042 }; // where an end falls from and to, half its breadth there, and how long its fringe is

// How far a pleat stands out at a place round the roll or across an end, -1 to 1: broad ridges between narrow creases.
const pleat = v => 1 - 2 * Math.abs(Math.sin(v)) ** 0.7;

/** The roll itself, from where it begins behind the front to where it goes under. */
function roll(on, tag, slack) {
  const { body, build, colour, far, upon } = on,
    collared = upon.some(({ clothing }) => COLLARED.has(clothing.cut)) ? 1 : 0,
    steps = far ? 12 : 66,
    round = far ? 5 : 17,
    rows = [],
    deeps = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps,
      a = -0.5 + t * TURNS * TAU,
      [aside, ahead] = [Math.sin(a), Math.cos(a)],
      // it passes from the upper turn, close under the chin, to the lower one, which hangs slack before
      low = sstep(0.36, 0.6, t),
      front = Math.max(0, ahead),
      raised = collared * low * sstep(0.75, 0, ahead),
      ends = sstep(0, 0.03, t) * sstep(1, 0.97, t),
      far_ = lerp(ROLL.inner, ROLL.outer, low) + (0.012 + 0.02 * low) * front * slack + 0.01 * Math.max(0, -ahead) + ON_COLLAR.out * raised,
      high =
        ON_COLLAR.up * raised +
        1.515 +
        0.016 * Math.abs(aside) +
        0.03 * Math.max(0, -ahead) -
        0.026 * front -
        low * (0.024 + 0.034 * front * slack) +
        0.004 * Math.sin(a * 1.5 + 1),
      fat = 1 + 0.1 * Math.sin(a * 2.3 + 0.7) + 0.07 * Math.sin(a * 5.1),
      row = [],
      deep = [];
    for (let j = 0; j <= round; j++) {
      const v = (j / round) * TAU,
        // the pleats wind slowly round the roll on their way along it
        fold = far ? 0 : pleat(v * 2.5 + a * 0.55 + 0.35 * Math.sin(a * 1.7)) * sstep(-1.1, 0.1, Math.cos(v)),
        k = lerp(0.35, 1, ends) * fat * (1 + 0.13 * fold),
        out = far_ + Math.cos(v) * ROLL.out * k * (1 + 0.25 * low),
        up = Math.sin(v) * ROLL.up * k;
      row.push([aside * out * 1.03, high + up, AXIS + ahead * out + 0.25 * up * -front]);
      deep.push(lerp(0.4, 1, sstep(-0.7, 0.35, Math.cos(v))) * lerp(0.66, 1.04, 0.5 + 0.5 * fold));
    }
    // the section is closed: its last point is its first
    row[round] = row[0].slice();
    deep[round] = deep[0];
    rows.push(row);
    deeps.push(deep);
  }
  addSheet(body, build, {
    rows,
    follows: (i, j) => {
      const up = sstep(1.47, 1.55, rows[i][j][1]) * 0.45;
      return [ROOT, 1 - up, HEAD, up];
    },
    colour: (i, j) => dim(colour, deeps[i][j]),
    tag,
    cut: [0, PART.collar, 0, 0],
  });
}

// How far forward the breast with all that is worn on it lies, by the place across and the height.
function breastOf({ wearer, build }) {
  const front = [],
    { at, normal, body, net } = wearer;
  for (let i = 0; i < body.off.length; i++) {
    const q = i * 3;
    if (armShare(net.at[q], net.at[q + 1], build.fem) > 0.5) continue;
    const z = at[q + 2] + normal[q + 2] * body.off[i];
    if (z > 0) front.push([at[q] + normal[q] * body.off[i], at[q + 1] + normal[q + 1] * body.off[i], z]);
  }
  return (x, y) => {
    let [sum, all] = [0, 0];
    for (const p of front) {
      const d = ((p[0] - x) / 0.03) ** 2 + ((p[1] - y) / 0.03) ** 2;
      if (d > 6) continue;
      const w = Math.exp(-d);
      sum += p[2] * w;
      all += w;
    }
    return all > 1e-4 ? sum / all : 0;
  };
}

/** One end, on the side `hand`, so much shorter than the longest. */
function end(on, tag, hand, shorter) {
  const { body, build, colour, far } = on,
    down = far ? 4 : 22,
    across = far ? 3 : 14,
    breast = breastOf(on),
    { from, top, foot, fringe } = END,
    to = END.to + shorter,
    rows = [],
    deeps = [];
  const middle = y => hand * (0.018 + 0.1 * (from - y) + 0.006 * Math.sin((from - y) * 13)),
    half = y => lerp(top, foot, sstep(from, from - 0.2, y));
  let held = 0;
  for (let i = 0; i <= down; i++) {
    const y = lerp(from, to, i / down),
      // cloth falls free from the fullest of the breast
      lies = Math.max(
        held - (0.25 * (from - to)) / down,
        breast(middle(y), y),
        0.5 * (breast(middle(y) - half(y), y) + breast(middle(y) + half(y), y)),
      );
    held = lies;
    const row = [],
      deep = [];
    for (let j = 0; j <= across; j++) {
      const u = (j / across) * 2 - 1,
        // gathered tight under the roll, its pleats open on their way down
        fold = far ? 0 : pleat(u * 3.6 + 0.9 + 0.7 * Math.sin((from - y) * 5 + hand)),
        edge = Math.abs(u) ** 6;
      row.push([
        middle(y) + u * half(y) + 0.003 * Math.sin(y * 31 + u * 2) * (i / down),
        y,
        lies + OVER + lerp(0.009, 0.0055, i / down) * fold - 0.011 * edge,
      ]);
      deep.push(lerp(0.62, 1.03, 0.5 + 0.5 * fold) * lerp(1, 0.8, edge));
    }
    rows.push(row);
    deeps.push(deep);
  }
  const lay = (sheet, shade) =>
    addSheet(body, build, { rows: sheet, follows: () => [ROOT, 1], colour: shade, tag, cut: [0, PART.collar, 0, 0] });
  lay(rows, (i, j) => dim(colour, deeps[i][j]));
  if (far) return;
  // the threads of its fringe, knotted in tufts, each hanging a little its own way
  const last = rows[down],
    tufts = 11;
  for (let k = 0; k < tufts; k++) {
    const u = ((k + 0.5) / tufts) * across,
      j = Math.min(across - 1, Math.floor(u)),
      p = last[j].map((v, c) => lerp(v, last[j + 1][c], u - j)),
      lean = 0.006 * Math.sin(k * 2.6 + hand),
      long = fringe * (1 + 0.12 * Math.sin(k * 4.1));
    lay(
      [0, 0.25, 1].map((t, i) =>
        [-1, 0, 1].map(side => [
          p[0] + side * [0.0042, 0.0026, 0.0036][i] + lean * t,
          p[1] + 0.002 - long * t,
          p[2] + (side ? -0.002 : 0.002),
        ]),
      ),
      i => dim(colour, [0.7, 0.85, 0.95][i]),
    );
  }
}

/**
 * Lays a scarf on someone, over all they wear already.
 *
 * @param {object} on What a pattern's `lay` is given (person-dress.js); `clothing.ends` is how many of its ends are seen, and
 *   `clothing.slack` how loosely it is wound: 0 close, 1 as most wear it.
 */
export function layScarf(on) {
  const { clothing } = on,
    tag = garmentTag(0.45, KIND[clothing.cloth] ?? KIND.wool);
  for (let i = 0; i < (clothing.ends ?? 1); i++) end(on, tag, i ? 1 : -1, 0.07 * i);
  roll(on, tag, clothing.slack ?? 1);
}
