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
import { knob } from './garment-fittings.js';
import { KIND, garmentTag } from '../bodies/garment-tags.js';
import { AS_LAID, addSheet } from './laid-sheet.js';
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

// A pleat across the cloth: a broad back and a narrow hollow, -1 to 1.
const pleat = at => 1 - 2 * Math.abs(Math.sin(at * Math.PI)) ** 0.7;

const smoothed = rows =>
  rows.map((row, i) =>
    row.map((p, j) => {
      const [a, b] = [rows[(i + rows.length - 1) % rows.length][j], rows[(i + 1) % rows.length][j]];
      return p.map((v, k) => (a[k] + 2 * v + b[k]) / 4);
    }),
  );

/**
 * The part of a headscarf that lies on the head, from round the face to the nape: an ellipsoid about `middle` with the half axes `half`, `under` below it and
 * `close` at its edge (metres); before that edge the band under it is seen for `band` more (radians).
 */
export const VEIL = { middle: [0, 1.68, -0.002], half: [0.0905, 0.119, 0.107], close: [0.079, 0.119, 0.097], under: 0.126, band: 0.11 };

/**
 * Where a headscarf's edge is: at the hairline, before the ears, under the chin.
 * @param {number} upward How far upward from the middle of the face one looks, 1 to -1.
 * @returns {number} How far from straight ahead it is there, radians.
 */
export const veilEdge = upward => (upward > 0 ? lerp(1.2, 0.58, upward ** 1.2) : lerp(1.2, 1.24, -upward));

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
      edge = veilEdge(upward),
      row = [];
    for (let j = 0; j <= deep; j++) {
      const t = Math.max(0, j - 1) / (deep - 1),
        back = lerp(edge, Math.PI * 0.999, t ** 0.9),
        // wound round from under the chin: pleats that follow the face, close together by the jaw where it is pinned and running out
        // over the crown and the temples, and behind them the cloth is full over the hair that is gathered under it
        beside = sstep(0.75, -0.35, upward),
        fold = far
          ? 0
          : (pleat(back * 5.2 + 0.5 * Math.sin(angle * 2) + 1.1 * upward) * lerp(0.003, 0.009, beside) +
              0.0016 * Math.sin(angle * 9 - back * 6)) *
            sstep(0.06, 0.24, t) *
            sstep(0.98, 0.7, t),
        full = 0.013 * sstep(0.45, 0.72, t) * sstep(-0.75, 0.1, upward) * sstep(0.95, 0.35, upward),
        off = (j ? 0 : -0.008) + fold + full,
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
  addSheet(body, AS_LAID, {
    rows,
    round: true,
    follows: () => [HEAD, 1],
    colour: (_i, j) => dim(colour, j ? 1 : 0.6),
    tag: garmentTag(0.35, KIND.silk),
    lines: (_i, j) => [j < 2 ? 2 : j * 14, FREE, FREE, 0],
    cut: [0, PART.collar, 5, 0],
  });
}

// The band under it that keeps the hair in, a finger's breadth of which is seen over the forehead.
function underBand({ body, colour, far }) {
  if (far) return;
  const { middle, close, half } = VEIL,
    many = 20,
    rows = Array.from({ length: many + 1 }, (_, i) => {
      const angle = lerp(-1.25, 1.25, i / many),
        upward = Math.cos(angle),
        edge = veilEdge(upward);
      return [-VEIL.band, 0.015 - VEIL.band, 0.08].map((before, j) => {
        // (it runs in under the cloth at the temples, and ends there)
        const back = edge + before + (VEIL.band + 0.03) * (j < 2 ? Math.abs(angle / 1.25) ** 2.6 : 0),
          off = j ? 0.0015 : -0.006;
        return [
          middle[0] + Math.sin(angle) * Math.sin(back) * (close[0] + off),
          middle[1] + upward * Math.sin(back) * (half[1] + off),
          middle[2] + Math.cos(back) * (close[2] + off),
        ];
      });
    });
  addSheet(body, AS_LAID, {
    rows,
    follows: () => [HEAD, 1],
    colour: () => dim(colour, 0.42),
    tag: garmentTag(0.35, KIND.silk),
    lines: () => [FREE, FREE, FREE, 0],
    cut: [0, PART.collar, 5, 0],
  });
}

const NAPE = [0.082, 1.628], // how far behind the neck's axis the cloth starts there, and how high
  CHIN = 0.04, // how much lower it runs under the chin than beside the jaw (metres)
  COLLAR = [
    [0.098, 1.512],
    [0.128, 1.478],
  ]; // a collar under it

// How far down the cloth goes with the head, and from where it lies with the trunk.
const withHead = t => {
  const share = sstep(0.45, 0.05, t);
  return share > 0.99 ? [HEAD, 1] : share < 0.01 ? [ROOT, 1] : [ROOT, 1 - share, HEAD, share];
};

// One layer of what falls from under the chin: over the angles `[from, to]` of a turn from the front by the side x > 0 (all of it, `round`), so `long` at each,
// `off` metres over what it lies on and more by its `folds` at an angle and a share of its length. Its rows of points as they are seen from outside.
function fallen({ body, build, wearer, colour, far }, { from = 0, to = TAU, long, off, folds }) {
  const round = to - from > TAU - 0.01,
    turn = far ? 16 : 56,
    count = round ? turn : Math.max(3, Math.round(((to - from) / TAU) * turn)),
    deep = far ? 5 : 17,
    lines = fallsFrom(
      wearer,
      turn,
      // behind it comes up under what lies on the head, and leaves no nape bare
      a => {
        const ahead = Math.cos(a),
          back = sstep(0.1, -0.7, ahead);
        return [lerp(0.066, NAPE[0], back), lerp(1.575, NAPE[1], back) - CHIN * sstep(0.62, 0.97, ahead)];
      },
      COLLAR,
    ),
    rowAt = i => {
      const a = from + (i / (round ? count : count - 1)) * (to - from),
        ahead = Math.cos(a),
        // the edge of a layer that does not go all round lies down on the one under it
        edge = round ? 1 : sstep(0, 1.5, Math.min(i, count - 1 - i)),
        line = lines[((Math.round((a / TAU) * turn) % turn) + turn) % turn];
      return Array.from({ length: deep + 1 }, (_, j) => {
        const t = Math.max(0, j - 1) / (deep - 1),
          { at, out } = along(line, long(a) * t),
          lifts = off + (far ? 0 : folds(a, t)) * lerp(0.2, 1, edge) + (j ? 0 : -0.014) - (1 - edge) * 0.006,
          r = at[0] + out[0] * lifts;
        return [
          Math.sin(a) * r,
          at[1] + out[1] * lifts + (j ? 0 : 0.012),
          AXIS + 0.004 + Math.cos(a) * r + 0.012 * Math.max(0, ahead) * (1 - t),
        ];
      });
    },
    made = Array.from({ length: count }, (_, i) => rowAt(i)),
    // (it is seen from outside with its points running down: the lines go the other way about)
    rows = (round ? smoothed(smoothed(made)) : made).reverse();
  addSheet(body, build, {
    rows,
    round,
    follows: (_i, j) => withHead(j / deep),
    colour: (i, j) => dim(colour, !j || (!round && (i === 0 || i === count - 1)) ? 0.5 : 1),
    tag: garmentTag(0.5, KIND.silk),
    lines: (_i, j) => [Math.round((1 - j / deep) * 240), FREE, FREE, 0],
    cut: [0, PART.collar, 6, 0],
  });
  return rows;
}

const PINNED = [-0.75, 0.2]; // where the end that is thrown over the shoulder is pinned: the angle from the front, and how far down it

// The rest of it: wound close under the chin and falling over the shoulders and the breast, and its end laid over that from a pin beside the chin, across the breast
// and over the other shoulder.
function drape(on, { before = 0.24, behind = 0.24, beside = 0.15 }) {
  const { body, far } = on;
  fallen(on, {
    long: a => {
      const ahead = Math.cos(a);
      return (
        (ahead > 0 ? lerp(beside, before, ahead ** 1.5) : lerp(beside, behind, (-ahead) ** 1.2)) *
        (1 + 0.14 * Math.sin(a + 0.4) + 0.05 * Math.sin(a * 5))
      );
    },
    off: 0.009,
    // folds run down and across from where it is pinned, and stand out from what it lies on, never into it
    folds: (a, t) => (0.004 + 0.011 * t) * (1 + pleat(a * 1.1 + t * Math.cos(a / 2))),
  });
  const rows = fallen(on, {
    from: PINNED[0],
    to: 2.7,
    long: a => lerp(0.13, 0.31, sstep(PINNED[0], 0.5, a)) - 0.1 * sstep(0.7, 1.5, a) + 0.13 * sstep(1.7, 2.5, a),
    off: 0.024,
    // it hangs in swags between the pin and the shoulder
    folds: (a, t) =>
      (0.0035 + 0.006 * sstep(0, 0.4, t)) * (1 + pleat(t * 2.6 - a * 0.35)) * sstep(1.05, 0.85, t) * lerp(1, 0.4, sstep(0.2, 1.1, a)),
  });
  if (far) return;
  const line = rows[rows.length - 2],
    [p, next] = [line[Math.round(PINNED[1] * line.length)], line[Math.round(PINNED[1] * line.length) + 1]],
    n = [Math.sin(PINNED[0]), 0.25, Math.cos(PINNED[0])],
    size = Math.hypot(...n);
  knob(
    body,
    { p: p.map((v, k) => (v + next[k]) / 2 + (n[k] / size) * 0.002), n: n.map(v => v / size), follows: withHead(PINNED[1]) },
    { radius: 0.0055, high: 0.005, sides: 8, rings: [[1, 0, 0.9, 0.6], [0.8, 0.8, 0.6, 1], [0.3, 1, 0.2, 1.1]], colour: PIN }, // prettier-ignore
  );
}
const PIN = [0.72, 0.66, 0.55]; // a pearl's

const HANGS_OUT = 0.05, // metres below its knot at which a tie lies on the breast
  BESIDE = 0.03; // and beside a place within which the cloth's points say how far before the body it is
// A strip of cloth down the breast: `x` its middle at a height, `half` its breadth there, from the height `from` to `to`; `off` how far it lies off
// what is worn there, of a height; `lean` how far it comes in again under the fullest of the breast, metres to a metre; `before` how far before the body it begins, of one that hangs from something.
function strip({ body, build, upon, colour, far }, { x, half, from, to, tag, off, thick = 0.004, fold = 0, lean = 0.35, before }) {
  const steps = far ? 4 : 18,
    front = [];
  // (the cloth of the garments themselves, and not how far off them the next is to go)
  for (const { made } of upon)
    for (let i = 0; i < made.at.length; i += 3)
      if (made.at[i + 2] > 0 && Math.abs(made.at[i]) < 0.1 && armShare(made.base[i], made.base[i + 1], build.fem) < 0.5)
        front.push([made.at[i], made.at[i + 1], made.at[i + 2]]);
  const depth = (px, y) => {
    let best = 0;
    for (const p of front) if (Math.abs(p[0] - px) < BESIDE && Math.abs(p[1] - y) < BESIDE) best = Math.max(best, p[2]);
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
    lies = heights.map((y, s) => {
      const there = hung[s] + off(y);
      return before === undefined ? there : lerp(before, there, sstep(from, from - HANGS_OUT, y));
    }),
    rows = heights.map((y, s) =>
      [-1, -0.97, -0.4, 0.4, 0.97, 1].map((u, k) => [
        x(y) + u * half(y),
        y,
        lies[s] + (k === 0 || k === 5 ? -0.001 : thick) + fold * Math.sin(u * 4 + y * 14),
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

// A tie's knot: how high and how thick it is, half its breadth above and below, how far it goes in under the fold of the collar and how far
// it stands off the collar's own ends, metres; and where across it its points lie, a share of half its breadth.
const KNOT = {
    ...{ high: 0.037, thick: 0.0125, broad: [0.0185, 0.0115], under: 0.012, off: 0.003, steps: 7 },
    across: [-1, -0.92, -0.6, 0, 0.6, 0.92, 1],
    ends: 0.024, // where the ends of a collar are, to either side of the middle,
    evened: 0.012, // and over how much of their height they are evened
    bare: { top: 1.483, face: 0.075 }, // for a neck without one
  },
  KNOTTED = 0.18; // how much a knot's middle stands out farther than its upper and its lower edge

// The place of a tie's knot, up between the ends of the collar and against its fold: how high that is, and how far before the body at a height.
function knotSeat({ laid = [] }) {
  const ends = laid.filter(({ at: [x, , z] }) => Math.abs(x) < KNOT.ends && z > 0).map(({ at }) => at);
  if (!ends.length) return { top: KNOT.bare.top, face: () => KNOT.bare.face };
  const top = Math.max(...ends.map(p => p[1])),
    folds = ends.filter(p => p[1] > top - KNOT.high);
  return {
    top,
    // (evenly, and not from point to point of the collar)
    face: y => {
      let [all, sum] = [1e-12, 0];
      for (const p of folds) {
        const w = Math.exp(-(((p[1] - y) / KNOT.evened) ** 2));
        all += w;
        sum += p[2] * w;
      }
      return sum / all;
    },
  };
}

// The knot itself, which closes the collar: broad above and narrow below, and round.
function knotted({ body, build, colour, clothing }, seat, tag) {
  const { high, thick, broad, under, off, steps, across } = KNOT,
    { up, within = 0 } = clothing,
    top = up === undefined ? seat.top : KNOT.bare.top + up,
    face = y => seat.face(y - (top - seat.top)) - within,
    half = t => lerp(...broad, sstep(0, 1, t)),
    shares = [0, 0, ...Array.from({ length: steps }, (_, i) => (i + 1) / steps), 1];
  const rows = shares.map((t, i) =>
    across.map(u => {
      const y = top - high * t,
        // over its upper edge and its lower one it goes back in, so that nothing is seen behind it
        back = i === 0 || i === shares.length - 1 ? under : 0,
        swell = Math.sqrt(Math.max(0, 1 - u * u)) * (1 - KNOTTED + KNOTTED * Math.sin(Math.PI * t));
      return [u * half(t), y - (i === 0 ? 0.003 : 0), face(y) + off + thick * swell - back];
    }),
  );
  addSheet(body, build, {
    rows,
    follows: () => [ROOT, 1],
    colour: i => (i === 0 || i === shares.length - 1 ? colour.map(c => c * 0.5) : colour),
    tag,
    lines: (i, k) => [Math.round(half(shares[i]) * (1 - Math.abs(across[k])) * 1000), FREE, FREE, 0],
    cut: [0, PART.collar, 0, 0],
  });
  return { from: top - high, before: face(top - high) };
}

/** Scarves and ties as patterns' `lay` (dressing.js). */
export const SCARVES_TODAY = Object.freeze({
  /** A scarf wound round the neck, its ends down before; `ends` how many of them are seen. */
  scarf: layScarf,
  /** A headscarf over the hair and round the neck, over whatever is worn. */
  headscarf: on => {
    drape(on, on.clothing);
    veil(on);
    underBand(on);
  },
  /** A tie fitted to the collar. `up` sets the rise above the bare neck and `within` the inset into the fold, metres. */
  tie: on => {
    const tag = garmentTag(0, KIND.silk),
      knot = knotted(on, knotSeat(on.wearer), tag),
      from = knot.from + 0.008; // (it comes out from within the knot)
    strip(on, {
      before: knot.before,
      x: () => 0,
      // what is seen of it narrows with the opening of the jacket over it
      half: y => Math.min(lerp(0.0105, 0.032, sstep(from, 1.2, y)), lerp(0.007, 0.032, sstep(1.1, 1.22, y))),
      from,
      to: 1.07,
      tag,
      // the closed jacket holds it to the shirt
      lean: 0.6,
      off: y => lerp(-0.014, 0.006, sstep(1.1, 1.2, y)),
    });
  },
});
