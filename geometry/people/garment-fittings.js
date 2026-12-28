/**
 * What is fastened to a garment once it hangs (garment-sew.js): studs through its hide, the buttons down its edge, and the clasp
 * and chain that hold a cloak at the neck. Each follows the bones of the cloth under it, so that it never leaves it.
 *
 * @level part
 * @module
 */
import { cross, minus, unit } from '../../math/numbers/vectors.js';
import { ROOT } from '../bodies/figure-bones.js';
import { armShare } from './body-build.js';
import { KIND, garmentTag } from '../bodies/garment-tags.js';
import { C } from '../builder/primitives.js';

const STUDS = { apart: 0.052, radius: 0.0062, high: 0.0036, near: 0.02 }, // metres; `near`: how far off its place a stud may sit
  BUTTONS = { apart: 0.062, radius: 0.0085, high: 0.004, inside: 0.014 },
  CLASP = { from: 1.38, radius: 0.019, high: 0.006, rim: 0.78, link: 0.0034, sag: 0.022, links: 12, off: 0.018 },
  SIDES = { stud: 6, button: 8, clasp: 14 };

// The locks a pelt's hair falls in: how far apart they stand (metres), how long and broad, how far off the hide they lift, and how much
// darker their roots and lighter their tips are.
const LOCKS = { apart: 0.024, near: 0.012, long: 0.052, wide: 0.021, lift: 0.34, root: 0.72, tip: 1.3 };

/**
 * Where a point of a garment is in the pose the skeleton binds, the way out of it there, and the bones it follows.
 *
 * @param {object} o
 * @param {ArrayLike<number>} o.at The garment's points, three numbers each.
 * @param {ArrayLike<number>} o.base The same points on the body as it was cut.
 * @param {ArrayLike<number>} o.normal The unit ways out there.
 * @param {object} build The wearer's build (`createBuild`).
 * @param {Function} bones The bones a point of the garment follows.
 * @param {number} i Which point.
 * @returns {{ p: number[], n: number[], follows: number[][] }} The place, the way out and the bones.
 */
function seat({ at, base, normal }, build, bones, i) {
  const p = Array.from(at.subarray(i * 3, i * 3 + 3)),
    n = Array.from(normal.subarray(i * 3, i * 3 + 3)),
    follows = bones(Array.from(base.subarray(i * 3, i * 3 + 3)), p),
    [a, b] = [p, p.map((v, k) => v + n[k] * 0.01)].map(v => Array.from(build.hung(Float64Array.from(v), [follows])));
  return { p: a, n: unit(minus(b, a)), follows };
}

/**
 * A low dome on a seat, closed with a point.
 *
 * @param {import('../builder/builder.js').GB} body The figure's builder.
 * @param {{ p: number[], n: number[], follows: number[] }} at `seat`'s: the place, the way out and the bones.
 * @param {object} shape
 * @param {number} shape.radius Metres.
 * @param {number} shape.high Metres.
 * @param {number} shape.sides How many corners round.
 * @param {number[][]} shape.rings Each [share of the radius, share of the height, how far its face leans out, its shade (1)].
 * @param {number[]} shape.colour Linear.
 * @param {number} [shape.long=1] How many times as long as broad it is, up the seat: an oval stone.
 */
function knob(body, { p: place, n: normal, follows }, { radius, high, sides, rings, colour, long = 1 }) {
  const first = body.count / 3,
    across = unit(cross(Math.abs(normal[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0], normal)),
    up = cross(normal, across),
    corners = [],
    all = follows.reduce((sum, v, k) => sum + (k % 2 ? v : 0), 0),
    put = (q, m, shade) => {
      body.raw(...q, ...m, ...colour.map(c => Math.min(1, c * shade)), follows[0], follows[2] ?? follows[0], follows[1] / all);
      if (follows.length > 4) body.third(follows[4], follows[5] / all, follows[6], (follows[7] ?? 0) / all);
    };
  for (const [share, height, lean, shade = 1] of rings)
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * 2 * Math.PI,
        out = across.map((v, c) => v * Math.cos(a) + up[c] * Math.sin(a) * long);
      put(
        place.map((v, c) => v + out[c] * radius * share + normal[c] * high * height),
        unit(out.map((v, c) => v * lean + normal[c] * (1 - lean))),
        shade,
      );
    }
  put(
    place.map((v, c) => v + normal[c] * high),
    normal,
    1.1,
  );
  const top = rings.length * sides;
  for (let r = 0; r < rings.length; r++)
    for (let k = 0; k < sides; k++) {
      const [a, b] = [r * sides + k, r * sides + ((k + 1) % sides)];
      if (r === rings.length - 1) corners.push(a, b, top);
      else corners.push(a, b, a + sides, a + sides, b, b + sides);
    }
  body.triangles(first, corners);
}

const metal = (body, amount) => (body.tv = garmentTag(amount, KIND.plate));

/**
 * Rows of studs through the trunk of a garment, each row set between those over and under it.
 *
 * @param {import('../builder/builder.js').GB} body The figure's builder.
 * @param {object} made The garment as it lies on its wearer.
 * @param {object} build The wearer's build (`createBuild`).
 * @param {Function} bones The bones a point of the garment follows.
 * @param {object} o
 * @param {number[]} o.colour Linear colour.
 */
function addStuds(body, made, build, bones, { colour }) {
  const { base, index } = made,
    seen = [...new Set(index)].filter(i => armShare(base[i * 3], base[i * 3 + 1], build.fem) < 0.5 && !made.edge[i]),
    best = new Map(); // of each place in the rows, the point of the garment nearest to it
  for (const i of seen) {
    const [x, y, z] = base.subarray(i * 3, i * 3 + 3),
      row = Math.round(y / STUDS.apart),
      shift = row % 2 ? 0.5 : 0,
      column = Math.round(x / STUDS.apart - shift),
      off = Math.hypot(x - (column + shift) * STUDS.apart, y - row * STUDS.apart),
      key = `${row} ${column} ${z > 0}`;
    if (off < STUDS.near && !(best.get(key)?.off <= off)) best.set(key, { off, i });
  }
  metal(body, 1);
  for (const { i } of best.values())
    knob(body, seat(made, build, bones, i), { ...STUDS, sides: SIDES.stud, rings: [[1, 0, 0.7, 0.8]], colour: C(colour) });
  body.tv = 0;
}

// One lock of a pelt at a point of it, as the hide hangs: its two roots and its tip, the way out there, and how light it is; `own` is its
// chance, 0 to 1.
function lockAt({ base, at, normal }, i, long, own) {
  const [root, out, cutFrom] = [at, normal, base].map(list => Array.from(list.subarray(i * 3, i * 3 + 3))),
    // it falls as the hide lies there, a little to one side, and stands off it
    falls = [(own - 0.5) * 0.7, -1, (own - 0.5) * 0.3],
    along = falls.reduce((sum, v, k) => sum + v * out[k], 0),
    down = unit(falls.map((v, k) => v - out[k] * along)),
    across = unit(cross(out, down)),
    reach = LOCKS.long * long * (0.65 + 0.7 * own),
    half = (LOCKS.wide / 2) * (0.7 + 0.6 * own);
  return {
    root,
    out,
    cutFrom,
    corners: [
      root.map((v, k) => v + across[k] * half), // (in this order it faces out)
      root.map((v, k) => v - across[k] * half),
      root.map((v, k) => v + reach * (down[k] + out[k] * LOCKS.lift)),
    ],
    light: 0.85 + 0.3 * own,
  };
}

// Puts a lock into the body, on the bones the hide under it follows.
function addLock(body, { root, out, cutFrom, corners, light }, { build, bones }, colour) {
  const follows = bones(cutFrom, root),
    all = follows.reduce((sum, v, k) => sum + (k % 2 ? v : 0), 0),
    hung = point => Array.from(build.hung(Float64Array.from(point), [follows])),
    facing = unit(minus(hung(root.map((v, k) => v + out[k] * 0.01)), hung(root)));
  for (const [k, corner] of corners.entries()) {
    const shade = light * (k === 2 ? LOCKS.tip : LOCKS.root);
    body.raw(
      ...hung(corner),
      ...facing,
      ...colour.map(v => Math.min(1, v * shade)),
      follows[0],
      follows[2] ?? follows[0],
      follows[1] / all,
    );
    if (follows.length > 4) body.third(follows[4], follows[5] / all, follows[6], (follows[7] ?? 0) / all);
  }
}

/**
 * The hair of a worn pelt, where it can be seen to stand: locks all over it and thickest along its edges, so that its outline is hair and not
 * a hem.
 *
 * @param {import('../builder/builder.js').GB} body The figure's builder.
 * @param {object} made The garment as it lies on its wearer.
 * @param {object} build The wearer's build (`createBuild`).
 * @param {Function} bones The bones a point of the garment follows.
 * @param {object} o
 * @param {number[]} o.colour Linear colour of the pelt.
 * @param {number} [o.long=1] How long its hair is, of a wolf's.
 */
function addLocks(body, made, build, bones, { colour, long = 1 }) {
  const { base, index, edge } = made,
    best = new Map(); // of each place in a net over the garment, the point nearest to it
  for (const i of new Set(index)) {
    const [x, y, z] = base.subarray(i * 3, i * 3 + 3),
      cell = LOCKS.apart * (edge[i] ? 0.5 : 1),
      places = [x, y, z].map(v => Math.round(v / cell)),
      off = Math.hypot(...[x, y, z].map((v, k) => v - places[k] * cell)),
      key = `${edge[i]} ${places}`;
    if (off < LOCKS.near && !(best.get(key)?.off <= off)) best.set(key, { off, i });
  }
  const first = body.count / 3;
  body.tv = garmentTag(0.5, KIND.fur);
  for (const { i } of best.values()) {
    const chance = Math.sin(i * 12.9898) * 43758.5453;
    addLock(body, lockAt(made, i, long, chance - Math.floor(chance)), { build, bones }, colour);
  }
  body.triangles(
    first,
    Array.from({ length: body.count / 3 - first }, (_, k) => k),
  );
  body.tv = 0;
}

/**
 * Buttons down the left edge of a garment open before.
 *
 * @param {import('../builder/builder.js').GB} body The figure's builder.
 * @param {object} made The garment as it lies on its wearer.
 * @param {object} build The wearer's build (`createBuild`).
 * @param {Function} bones The bones a point of the garment follows.
 * @param {object} o
 * @param {number[]} o.colour Linear colour.
 */
function addButtons(body, made, build, bones, { colour }) {
  const { base, edge, at } = made,
    line = [];
  for (let i = 0; i < edge.length; i++) if (edge[i] && base[i * 3] < 0 && base[i * 3 + 2] > 0.02 && -base[i * 3] < 0.09) line.push(i);
  line.sort((a, b) => at[b * 3 + 1] - at[a * 3 + 1]);
  let last = Infinity;
  metal(body, 1);
  for (const i of line) {
    if (last - at[i * 3 + 1] < BUTTONS.apart) continue;
    last = at[i * 3 + 1];
    const on = seat(made, build, bones, i);
    // in from the edge, along the cloth
    const aside = unit([-on.n[2], 0, on.n[0]]);
    on.p = on.p.map((v, k) => v + aside[k] * BUTTONS.inside);
    knob(body, on, {
      ...BUTTONS,
      sides: SIDES.button,
      rings: [
        [1, 0, 0.9, 0.7],
        [0.9, 0.9, 0.3, 1],
      ],
      colour: C(colour),
    });
  }
  body.tv = 0;
}

/**
 * The clasp of a cloak: a boss on each of its corners at the neck, and the chain between them.
 *
 * @param {import('../builder/builder.js').GB} body The figure's builder.
 * @param {object} made The garment as it lies on its wearer.
 * @param {object} build The wearer's build (`createBuild`).
 * @param {Function} bones The bones a point of the garment follows.
 * @param {function(number, number): number} breast - How far before the middle the chest under it reaches, at a height and place
 *   across.
 * @param {object} o
 * @param {number[]} o.colour Linear colour.
 */
function addClasp(body, made, build, bones, breast, { colour }) {
  const { base, edge, at } = made,
    pair = [-1, 1].map(side => {
      let best = -1,
        most = -Infinity;
      for (let i = 0; i < edge.length; i++) {
        const [x, y, z] = [at[i * 3] * side, at[i * 3 + 1], at[i * 3 + 2]],
          worth = y + z - x;
        if (edge[i] && base[i * 3 + 1] > CLASP.from && x > 0 && z > 0 && worth > most) [best, most] = [i, worth];
      }
      return best;
    });
  if (pair.some(i => i < 0)) return;
  const tint = C(colour),
    seats = pair.map((i, k) => {
      const on = seat(made, build, bones, i),
        side = k ? 1 : -1;
      on.p = [on.p[0] + side * CLASP.radius * 0.7, on.p[1] - CLASP.radius * 0.7, on.p[2]];
      on.p[2] = Math.max(on.p[2], breast(on.p[1], on.p[0]) + CLASP.off);
      return on;
    });
  metal(body, 0.9);
  for (const on of seats)
    knob(body, on, {
      ...CLASP,
      sides: SIDES.clasp,
      rings: [
        [1, -0.3, 0.9, 0.7],
        [0.97, 0.6, 0.6, 1.15],
        [CLASP.rim, 0.65, 0.2, 1.1],
        [CLASP.rim * 0.92, 0.25, 0.3, 0.55],
        [0.35, 0.5, 0.35, 0.9],
      ],
      colour: tint,
    });
  const [a, b] = seats.map(on => on.p);
  body.bone = ROOT;
  for (let k = 0; k <= CLASP.links; k++) {
    const t = k / CLASP.links,
      y = a[1] + (b[1] - a[1]) * t - CLASP.sag * 4 * t * (1 - t),
      x = a[0] + (b[0] - a[0]) * t,
      flat = k % 2;
    knob(
      body,
      { p: [x, y, Math.max(a[2] + (b[2] - a[2]) * t, breast(y, x)) + 0.003], n: unit([0, flat ? 0.4 : -0.2, 1]), follows: [ROOT, 1] },
      { radius: CLASP.link * (flat ? 1.25 : 0.9), high: CLASP.link, sides: SIDES.stud, rings: [[1, 0, 0.7, 0.75]], colour: tint },
    );
  }
  body.tv = 0;
}

export { addButtons, addClasp, addLocks, addStuds, knob, seat };
