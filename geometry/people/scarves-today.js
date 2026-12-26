/**
 * Cloth tied about the neck and the head of someone who is dressed: a scarf wound round, a headscarf pinned under the chin, a tie.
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
import { layScarf } from './scarf-wound.js';
import { PART } from './sewn-lines.js';
import { hullOf } from '../../math/plane/taut-line.js';

const TAU = Math.PI * 2,
  FREE = 32000,
  AXIS = -0.015; // the middle of the neck lies so far before the body's

/** Where the body with all it wears lies: a point of it, held off by what is worn there. */
function placeOf({ at, normal, body }, i) {
  const q = i * 3;
  return [0, 1, 2].map(k => at[q + k] + normal[q + k] * body.off[i]);
}

/**
 * How cloth falls from the neck over the shoulders: in the upright plane at each angle from the front, the line drawn taut from the neck
 * over what is worn there.
 *
 * @param {object} wearer garment-sew.js's.
 * @param {number} count How many angles, evenly round from the front by the side x > 0.
 * @param {function(number): number[]} topAt At an angle: how far from the neck's axis the cloth starts, and at what height.
 * @param {number[][]} [clear] Points [out, height] it passes outside of all round: what stands there that is sewn on later, as a collar.
 * @returns {number[][][]} For each angle the line's points [out, height], from the neck down.
 */
function fallsFrom(wearer, count, topAt, clear = []) {
  const { body, net, build } = wearer,
    wedges = Array.from({ length: count }, () => [...clear]),
    tops = wedges.map((_, i) => topAt((i / count) * TAU)),
    lowest = 1.12;
  for (let i = 0; i < body.off.length; i++) {
    if (net.at[i * 3 + 1] < lowest || armShare(net.at[i * 3], net.at[i * 3 + 1], build.fem) > 0.75) continue;
    const [x, y, z] = placeOf(wearer, i),
      far = Math.hypot(x, z - AXIS);
    const place = (Math.atan2(x, z - AXIS) / TAU) * count;
    // what is near the axis is seen from more angles
    for (const near of [Math.floor(place), Math.ceil(place)]) {
      const j = (near + count) % count;
      if (y < tops[j][1] - 0.01 && far > tops[j][0] * 0.8) wedges[j].push([far, y]);
    }
  }
  return wedges.map((flat, i) => {
    const top = tops[i],
      line = hullOf([...flat, top, [0, top[1]], [0, lowest]]),
      first = line.findIndex(p => p[0] === top[0] && p[1] === top[1]),
      round = [...line.slice(first), ...line.slice(0, first)];
    // the hull runs one way or the other round: take the way that goes out and down
    const way = round[1] && round[1][0] >= round[0][0] ? round : [round[0], ...round.slice(1).reverse()],
      end = way.findIndex((p, i) => i && p[0] < way[i - 1][0] - 0.02);
    return end > 0 ? way.slice(0, end) : way;
  });
}

// A line's point so many metres along it, and the way out of it there.
function along(line, far) {
  let left = far;
  for (let i = 1; i < line.length; i++) {
    const [dx, dy] = [line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]],
      long = Math.hypot(dx, dy);
    if (left <= long || i === line.length - 1) {
      const t = long ? Math.min(1, left / long) : 0;
      return { at: [line[i - 1][0] + dx * t, line[i - 1][1] + dy * t], out: [-dy / (long || 1), dx / (long || 1)] };
    }
    left -= long;
  }
  return { at: line[0], out: [1, 0] };
}

const smoothed = rows =>
  rows.map((row, i) =>
    row.map((p, j) => {
      const [a, b] = [rows[(i + rows.length - 1) % rows.length][j], rows[(i + 1) % rows.length][j]];
      return p.map((v, k) => (a[k] + 2 * v + b[k]) / 4);
    }),
  );

/** The part of a headscarf that lies on the head, from round the face to the nape. */
export const VEIL = { middle: [0, 1.68, -0.002], half: [0.0905, 0.119, 0.107], close: [0.079, 0.119, 0.097], under: 0.126 };

function veil({ body, colour, far }) {
  const around = far ? 16 : 56,
    deep = far ? 5 : 14,
    { middle, half, close, under } = VEIL,
    rows = [];
  for (let i = 0; i < around; i++) {
    // round the face from its top by the side x > 0: seen from before, lines follow one another to the right of the way back over the head
    const angle = (i / around) * TAU,
      aside = Math.sin(angle),
      upward = Math.cos(angle),
      tall = upward > 0 ? half[1] : under,
      // how far from straight ahead its edge is: at the hairline, before the ears, under the chin
      edge = upward > 0 ? lerp(1.2, 0.58, upward ** 1.2) : lerp(1.2, 1.24, -upward),
      row = [];
    for (let j = 0; j <= deep; j++) {
      const t = Math.max(0, j - 1) / (deep - 1),
        back = lerp(edge, Math.PI * 0.999, t ** 0.9),
        // drawn into soft folds that run back from the temples and gather under the chin
        fold = far
          ? 0
          : (0.0032 * Math.sin(angle * 8 + back * 3.4 + Math.sin(angle * 2) * 2) + 0.0018 * Math.sin(angle * 15 - back * 5)) *
            sstep(0, 0.2, t) *
            sstep(0.95, 0.6, t) *
            sstep(1.05, 0.5, upward),
        off = (j ? 0 : -0.008) + fold,
        wide = Math.sin(back),
        // it lies close to the skin at its edge
        [x, z] = [0, 2].map(k => lerp(close[k], half[k], sstep(0, 0.7, back - edge)));
      row.push([
        middle[0] + aside * wide * (x + off),
        middle[1] + upward * wide * (tall + off),
        middle[2] + Math.cos(back) * (z + off) - (j ? 0 : 0.006),
      ]);
    }
    rows.push(row);
  }
  addSheet(
    body,
    { hung: at => at },
    {
      rows,
      round: true,
      follows: () => [HEAD, 1],
      colour: (_i, j) => dim(colour, j ? 1 : 0.6),
      tag: garmentTag(0.35, KIND.silk),
      lines: (_i, j) => [j < 2 ? 2 : j * 14, FREE, FREE, 0],
      cut: [0, PART.collar, 5, 0],
    },
  );
}

const NAPE = [0.082, 1.628], // how far behind the neck's axis the cloth starts there, and how high
  COLLAR = [
    [0.098, 1.512],
    [0.128, 1.478],
  ]; // a collar under it

// The rest of it, wound close under the chin and falling over the shoulders and the breast.
function drape({ body, build, wearer, colour, far }, { before = 0.27, behind = 0.24, beside = 0.15 }) {
  const count = far ? 16 : 56,
    deep = far ? 5 : 14,
    // behind it comes up under what lies on the head, and leaves no nape bare
    lines = fallsFrom(
      wearer,
      count,
      a => {
        const back = sstep(0.1, -0.7, Math.cos(a));
        return [lerp(0.066, NAPE[0], back), lerp(1.575, NAPE[1], back)];
      },
      COLLAR,
    ),
    rows = smoothed(
      smoothed(
        lines.map((line, i) => {
          const a = (i / count) * TAU,
            ahead = Math.cos(a),
            long =
              (ahead > 0 ? lerp(beside, before, ahead ** 1.5) : lerp(beside, behind, (-ahead) ** 1.2)) *
              (1 + 0.14 * Math.sin(a + 0.4) + 0.05 * Math.sin(a * 5)),
            row = [];
          for (let j = 0; j <= deep; j++) {
            const t = Math.max(0, j - 1) / (deep - 1),
              { at, out } = along(line, long * t),
              // folds run down and across from where it is pinned
              // and stand out from what it lies on, never into it
              fold = far
                ? 0
                : (0.004 + 0.009 * t) * (1 + Math.sin(a * 6 + t * 6 * Math.cos(a / 2))) + 0.003 * (1 + Math.sin(a * 15 - t * 9 + 1)),
              off = 0.011 + fold + (j ? 0 : -0.014);
            const r = at[0] + out[0] * off,
              y = at[1] + out[1] * off + (j ? 0 : 0.012);
            row.push([Math.sin(a) * r, y, AXIS + 0.004 + Math.cos(a) * r + 0.012 * Math.max(0, ahead) * (1 - t)]);
          }
          return row;
        }),
      ),
    );
  // it is seen from outside with its points running down: the lines go the other way about
  rows.reverse();
  addSheet(body, build, {
    rows,
    round: true,
    follows: (_i, j) => {
      const share = sstep(0.45, 0.05, j / deep);
      return share > 0.99 ? [HEAD, 1] : share < 0.01 ? [ROOT, 1] : [ROOT, 1 - share, HEAD, share];
    },
    colour: (_i, j) => dim(colour, j ? 1 : 0.5),
    tag: garmentTag(0.5, KIND.silk),
    lines: (_i, j) => [Math.round((1 - j / deep) * 240), FREE, FREE, 0],
    cut: [0, PART.collar, 6, 0],
  });
}

// A strip of cloth down the breast: `x` its middle at a height, `half` its breadth there, from the height `from` to `to`; `off` how far it lies off
// what is worn there, or of a height; `lean` how far it comes in again under the fullest of the breast, metres to a metre.
function strip({ body, build, wearer, colour, far }, { x, half, from, to, tag, off, thick = 0.004, fold = 0, lean = 0.35 }) {
  const steps = far ? 4 : 18,
    front = [];
  for (let i = 0; i < wearer.body.off.length; i++) {
    if (armShare(wearer.net.at[i * 3], wearer.net.at[i * 3 + 1], build.fem) > 0.5) continue;
    const p = placeOf(wearer, i);
    if (p[2] > 0) front.push(p);
  }
  const depth = (px, y) => {
    let best = 0;
    for (const p of front) if (Math.abs(p[0] - px) < 0.022 && Math.abs(p[1] - y) < 0.022) best = Math.max(best, p[2]);
    return best;
  };
  const heights = Array.from({ length: steps + 1 }, (_, s) => lerp(from, to, s / steps)),
    lie = heights.map(y => depth(x(y), y)),
    // it hangs free under the fullest of the breast
    taut = lie.map((v, s) => Math.max(v, ...lie.slice(0, s).map((w, k) => w - lean * (heights[k] - heights[s])))),
    // in one line, and not from point to point of what is under it
    hung = taut.map((_, s) => {
      const near = taut.slice(Math.max(0, s - 2), s + 3);
      return Math.max(taut[s] - 0.003, near.reduce((sum, v) => sum + v, 0) / near.length);
    }),
    rows = heights.map((y, s) =>
      [-1, -0.97, -0.4, 0.4, 0.97, 1].map((u, k) => [
        x(y) + u * half(y),
        y,
        hung[s] + (typeof off === 'function' ? off(y) : off) + (k === 0 || k === 5 ? -0.001 : thick) + fold * Math.sin(u * 4 + y * 14),
      ]),
    );
  addSheet(body, build, {
    rows,
    follows: () => [ROOT, 1],
    colour: () => colour,
    tag,
    lines: (i, k) => [Math.round(half(heights[i]) * (1 - Math.abs([-1, -0.97, -0.4, 0.4, 0.97, 1][k])) * 1000), FREE, FREE, 0],
    cut: [0, PART.collar, 0, 0],
  });
}

/** Scarves and ties as patterns' `lay` (dressing.js). */
export const SCARVES_TODAY = Object.freeze({
  /** A scarf wound round the neck, its ends down before; `ends` how many of them are seen. */
  scarf: layScarf,
  /** A headscarf over the hair and round the neck, over whatever is worn. */
  headscarf: on => {
    drape(on, on.clothing);
    veil(on);
  },
  /** A tie. */
  tie: on => {
    const tag = garmentTag(0, KIND.silk);
    strip(on, {
      x: () => 0,
      // what is seen of it narrows with the opening of the jacket over it
      half: y => Math.min(lerp(0.013, 0.032, sstep(1.44, 1.2, y)), lerp(0.007, 0.032, sstep(1.1, 1.22, y))),
      from: 1.462,
      to: 1.07,
      tag,
      // the closed jacket holds it to the shirt
      lean: 0.6,
      off: y => lerp(-0.014, 0.004, sstep(1.1, 1.2, y)),
    });
    // its knot fills the collar
    strip(on, { x: () => 0, half: y => lerp(0.012, 0.022, sstep(1.434, 1.472, y)), from: 1.483, to: 1.43, tag, off: 0.015, thick: 0.011 });
  },
});
