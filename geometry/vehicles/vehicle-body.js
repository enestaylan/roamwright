/**
 * The bodies of vehicles of today as two forms that a grid can be laid on: the body itself, with its nose, its flanks and its tail, and
 * the cabin that stands on it. Each is a box with rounded edges bent by a few curves in numbers: how high, how broad, how far the ends
 * bulge, where a crease runs along a flank. A vehicle faces +z; places along it are metres behind its front. Worker-safe.
 *
 * @level part
 * @module
 */

import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { createCutShell, roundCube, roundedNodes } from '../meshes/cut-shell.js';

/**
 * A curve through points given by their distance behind the front, without overshooting any of them (monotone cubic).
 *
 * @param {number[][]} points `[distance, value]`, in order.
 * @returns {(s: number) => number} The value at a distance; the ends hold beyond them.
 */
export function profile(points) {
  const n = points.length,
    slopes = points.slice(1).map((p, i) => (p[1] - points[i][1]) / (p[0] - points[i][0])),
    tangent = points.map((_, i) => {
      if (i === 0) return slopes[0] ?? 0;
      if (i === n - 1) return slopes[n - 2];
      const [a, b] = [slopes[i - 1], slopes[i]];
      return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
    });
  return s => {
    if (s <= points[0][0]) return points[0][1];
    if (s >= points[n - 1][0]) return points[n - 1][1];
    let i = 0;
    while (s > points[i + 1][0]) i++;
    const h = points[i + 1][0] - points[i][0],
      t = (s - points[i][0]) / h,
      t2 = t * t,
      t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * points[i][1] +
      (t3 - 2 * t2 + t) * h * tangent[i] +
      (3 * t2 - 2 * t3) * points[i + 1][1] +
      (t3 - t2) * h * tangent[i + 1]
    );
  };
}

/**
 * An end of a body.
 * @typedef {object} BodyEnd
 * @property {number[][]} face How far it lies back, from its foot to its top: `[share of its height, metres]`.
 * @property {number} bow How much farther back its corners lie than its middle, metres.
 * @property {number} [power=2.6] How late the bow sets in: 2 is an arc, more is flatter in the middle.
 */

/**
 * A line pressed into a flank that catches the light.
 * @typedef {object} Crease
 * @property {number} at Where it runs, in shares of the flank's height.
 * @property {number} out How far it stands out, metres.
 * @property {number} up How far the flank takes to fall away above it, and `down` below it, in shares of its height.
 * @property {number} down See `up`.
 * @property {number[][]} [over] How strong it is along the vehicle: `[metres behind the front, 0 to 1]`.
 */

/**
 * The form of a vehicle's body, or of a box on it.
 * @typedef {object} BodyForm
 * @property {number} length Metres from its front to its rear.
 * @property {number} width Metres at its broadest, without mirrors.
 * @property {number[][]} foot The height of its lower edge, `[metres behind the front, metres]`.
 * @property {number[][]} deck The height of the upper edge of its flanks.
 * @property {number[][]} [crown] How much higher its middle line is than that edge.
 * @property {number[][]} [plan] Its breadth along it, in shares of the whole.
 * @property {BodyEnd} front Its nose.
 * @property {BodyEnd} rear Its tail.
 * @property {number} [tuck=0] How far its flanks draw in towards the foot, metres, and `lean` towards the top.
 * @property {number} [lean=0] See `tuck`.
 * @property {number} [waist=0.55] Where a flank is broadest, in shares of its height.
 * @property {Crease[]} [creases] The lines pressed into its flanks.
 * @property {{ x: number, out: number, narrow: number }} [ridge] Two folds along the bonnet: how far from the middle, how high, and how
 *   much nearer to each other they are at the nose, metres.
 * @property {number[]} [round] The roundings of its edges across, up and along, metres.
 * @property {number[]} axles Where its axles are, metres behind the front.
 * @property {number} radius Its wheels' radius, metres.
 * @property {number} [arch=0.05] How far a wheel arch stands off its wheel, metres; 0 or less for wheels hidden under the skin.
 * @property {number} [flare=0.012] How far the lip of an arch stands out, metres.
 * @property {number} [from=0] Where the body begins behind the vehicle's front, metres.
 */

/**
 * The form of a cabin: what stands on a body and carries the windows.
 * @typedef {object} CabinForm
 * @property {number[]} screen Where the windscreen's foot and its top are on the middle line, metres behind the front.
 * @property {number[]} back Where the rear end's foot and its top are.
 * @property {number[][]} roof The height of the roof's middle line, `[metres behind the front, metres]`.
 * @property {number} [crown=0.045] How much higher the middle of the roof is than its edges, metres.
 * @property {number} lean How far its sides draw in towards the roof, metres.
 * @property {number} [inset=0.05] How far its foot stands in from the edge of the body, metres.
 * @property {number[][]} [plan] Its breadth along it, in shares.
 * @property {number[]} [bow=[0.15, 0.1]] How much farther back, and at the rear farther forward, its corners are than its middle, metres.
 * @property {number[]} [round] The roundings of its edges across, up and along, metres.
 */

// A fold: 1 on its line, falling to 0 on both sides, its top no sharper than sheet metal can be pressed.
const fold = (far, up, down, soft) => Math.max(0, 1 - (Math.sqrt(far * far + soft * soft) - soft) / (far > 0 ? up : down));
const even = value => () => value;
const spread = (from, to, step) => {
  const n = Math.max(1, Math.round((to - from) / step));
  return Array.from({ length: n + 1 }, (_, i) => lerp(from, to, i / n));
};

// A grid's lines with some that have to be there: its own make way for those.
const withLines = (lines, needed, room) =>
  [...lines.filter((v, i) => i === 0 || needed.every(n => Math.abs(n - v) > room)), ...needed].sort((a, b) => a - b);

/** How closely the grid of a body is laid, by level of detail: metres along it and across it, and pieces in half a rounding. */
const GRID = [
  { along: 0.17, across: 0.16, up: 0.12, round: 2, folds: true },
  { along: 0.36, across: 0.36, up: 0.17, round: 1, folds: true },
  { along: 0.9, across: 0.6, up: 0.5, round: 1, folds: false },
  { along: 0.9, across: 0.6, up: 0.5, round: 1, folds: false },
  { along: 0.9, across: 1.2, up: 0.8, round: 0, folds: false },
];

const LENGTHWISE = [30, 30, 30, 10, 4]; // pieces, by level of detail, that a long body is laid in at the most

/**
 * Reads the curves of a body.
 *
 * @param {BodyForm} form The form.
 * @returns {{ foot: Function, deck: Function, half: Function, place: Function, nodes: (level: number) => number[][], nominal: number[] }} The height
 *   of its lower edge, of its deck's edge and half its breadth, each asked with metres behind its front; `place` for
 *   {@link geometry/meshes/cut-shell!createCutShell createCutShell} and its grid; `nominal`: the heights between which its flanks are measured.
 */
export function bodyCurves(form) {
  const { length, width, front, rear, tuck = 0, lean = 0, waist = 0.55, creases = [], ridge, round = [0.055, 0.05, 0.08] } = form,
    { axles, radius, arch = 0.05, flare = 0.012 } = form,
    foot = profile(form.foot),
    deck = profile(form.deck),
    crown = profile(form.crown ?? [[0, 0.04]]),
    plan = profile(form.plan ?? [[0, 1]]),
    nose = profile(front.face),
    tail = profile(rear.face),
    folds = creases.map(crease => ({ ...crease, over: crease.over ? profile(crease.over) : even(1) })),
    middle = length / 2,
    nominal = [foot(middle), deck(middle)],
    tall = nominal[1] - nominal[0],
    halves = [width / 2, tall / 2, length / 2],
    lips = arch > 0 ? axles.map(axle => [axle, radius + arch]) : [],
    outmost = width / 2 - (lips.length ? flare : 0),
    half = s => outmost * plan(s),
    cube = [0, 0, 0];

  // How far a flank stands in from the body's breadth at a share of its height.
  const inset = (h, s) => {
    let by = tuck * Math.max(0, (waist - h) / waist) ** 2.2 + lean * Math.max(0, (h - waist) / (1 - waist)) ** 1.8;
    for (const { at, out, up, down, over } of folds) by -= out * fold(h - at, up, down, 0.012) * over(s);
    return by;
  };

  function place(at, out) {
    roundCube(at, halves, round, cube);
    const across = cube[0],
      up = (cube[1] + 1) / 2,
      t = (cube[2] + 1) / 2,
      first = nose(up) + front.bow * across ** (front.power ?? 2.6),
      last = length - tail(up) - rear.bow * across ** (rear.power ?? 2.6),
      back = lerp(first, last, t),
      low = foot(back),
      edge = deck(back);
    let high = edge + crown(back) * (1 - across * across);
    if (ridge) {
      const x = ridge.x - ridge.narrow * sstep(1.4, 0, back);
      high += ridge.out * fold(across * half(back) - x, 0.12, 0.3, 0.012) * sstep(0.1, 0.5, back);
    }
    const y = lerp(low, high, up);
    let x = across * (half(back) - inset(up, back));
    if (across > 0.8)
      for (const [axle, reach] of lips) {
        const off = Math.hypot(back - axle, y - radius) - reach;
        x += flare * sstep(0.12, 0.0, off) ** 1.6 * sstep(0.8, 0.97, across);
      }
    out.x = x;
    out.y = y;
    out.s = back;
  }

  function nodes(level) {
    const { along, across, up, round: pieces, folds: folded } = GRID[level],
      flank = folded ? creases.flatMap(({ at }) => (level ? [0] : [-0.022, 0, 0.022]).map(by => (at + by - 0.5) * tall)) : [],
      ups = withLines(spread(-tall / 2 + round[1] * 1.6, tall / 2 - round[1] * 1.6, up), flank, up * 0.34),
      wide = withLines(
        spread(0, width / 2 - round[0] * 1.6, across),
        ridge && !level ? [-0.035, 0, 0.035].map(by => ridge.x + by) : [],
        0.03,
      );
    return [
      roundedNodes(wide, width / 2, round[0], pieces),
      roundedNodes(ups, tall / 2, round[1], pieces),
      roundedNodes(
        spread(-length / 2 + round[2] * 1.6, length / 2 - round[2] * 1.6, Math.max(along, length / LENGTHWISE[level])),
        length / 2,
        round[2],
        pieces,
      ),
    ];
  }
  return { foot, deck, half, place, nodes, nominal, crown };
}

/**
 * Lays the grid of a body.
 *
 * @param {BodyForm} form The form.
 * @param {number} level The level of detail, 0 near to 2.
 * @returns {ReturnType<typeof createCutShell>} The shell, whole.
 */
export function bodyShell(form, level) {
  const { place, nodes } = bodyCurves(form);
  return createCutShell({ place, nodes: nodes(level), sides: ['side', 'top', 'front', 'rear', 'under'] });
}

/**
 * Lays the grid of a cabin. Its foot runs out over the body's deck in a small hollow, so that both are one skin.
 *
 * @param {CabinForm} cabin Its form.
 * @param {BodyForm} form The body it stands on.
 * @param {number} level The level of detail, 0 near to 2.
 * @returns {ReturnType<typeof createCutShell> & { covers: (p: import('../meshes/cut-shell.js').ShellPoint) => number }} The shell, open below; and
 *   `covers`: how far a place of the body's deck is from the cabin's foot, metres, below 0 under it.
 */
export function cabinShell(cabin, form, level) {
  const { screen, back, crown = 0.045, lean, inset = 0.05, bow = [0.15, 0.1], round = [0.075, 0.06, 0.1], hollow = 0.03 } = cabin,
    curves = bodyCurves(form),
    roof = profile(cabin.roof),
    plan = profile(cabin.plan ?? [[0, 1]]),
    top = form.lean ?? 0,
    long = back[0] - screen[0],
    tall = Math.max(...cabin.roof.map(([, y]) => y)) - curves.deck((screen[0] + back[0]) / 2),
    wide = form.width / 2 - top - inset,
    halves = [wide, tall / 2, long / 2],
    foot = hollow / tall,
    cube = [0, 0, 0],
    upper = [0, 0, 0];

  function place(at, out) {
    // the foot has no rounding of its own
    upper[0] = at[0];
    upper[1] = Math.max(0, at[1]);
    upper[2] = at[2];
    roundCube(upper, halves, round, cube);
    const across = cube[0],
      h = at[1] < 0 ? (at[1] + 1) / 2 : (cube[1] + 1) / 2,
      t = (cube[2] + 1) / 2,
      turn = h < foot ? (h / foot) * (Math.PI / 2) : Math.PI / 2,
      out0 = hollow * (1 - Math.sin(turn)),
      rise = h < foot ? 0 : (h - foot) / (1 - foot),
      first = lerp(screen[0], screen[1], rise) - 0.05 * 4 * rise * (1 - rise) * (screen[1] - screen[0]) + bow[0] * across ** 2.2,
      last = lerp(back[0], back[1], rise) + 0.05 * 4 * rise * (1 - rise) * (back[0] - back[1]) - bow[1] * across ** 2.4,
      s = lerp(first - out0, last + out0, t),
      halfFoot = (curves.half(s) - top - inset) * plan(s) + out0,
      x = across * (halfFoot - lean * rise ** 1.3),
      edge = clamp(x / curves.half(s), 0, 1),
      deck = curves.deck(s) + curves.crown(s) * (1 - edge * edge) - 0.002;
    out.x = x;
    out.s = s;
    const low = deck + hollow * (1 - Math.cos(turn));
    out.y = lerp(low, roof(s) - crown * across * across, rise);
  }
  const { along, across, up, round: pieces } = GRID[level],
    rows = [...(level ? [0, 1] : [0, 0.33, 0.66, 1]).map(v => v * hollow), ...spread(hollow, tall - round[1] * 1.6, up).slice(1)].map(
      v => (v * 2) / tall - 1,
    );
  const covers = ({ x, s }) => {
    const half = (curves.half(s) - top - inset) * plan(s),
      across = Math.min(1.2, x / half);
    return Math.max(x - half, screen[0] + bow[0] * across ** 2.2 - s, s - back[0] + bow[1] * across ** 2.4);
  };
  const shell = createCutShell({
    place,
    nodes: [
      roundedNodes(spread(0, wide - round[0] * 1.6, across), wide, round[0], pieces),
      [...rows, ...roundedNodes([0], tall / 2, round[1], pieces).slice(1)],
      roundedNodes(spread(-long / 2 + round[2] * 1.6, long / 2 - round[2] * 1.6, along), long / 2, round[2], pieces),
    ],
    sides: ['side', 'top', 'front', 'rear'],
  });
  return { ...shell, covers };
}
