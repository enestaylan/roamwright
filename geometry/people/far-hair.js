/**
 * The hair of a head seen from farther off (person-far.js): what hangs from it, and, for one seen in a crowd near by, the shell of
 * hair and beard over the skin.
 *
 * @level part
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { HAIR, HEAD } from '../bodies/figure-bones.js';
import { HAIR_FAR, thinHair } from './hair-tags.js';
import { outward } from './head-mesh-ease.js';
import { fromAfar } from './hair-single.js';
import { jawShare } from './person-head.js';

/** How light a head of hair is seen from farther off beside its single locks, which shade one another. */
const SHADOWED = 0.63,
  ROOTED = 0.6; // how much of the hair's colour the skin under its shell takes, near by

const UNDER = 2.4, // how far under the skin the shell of hair lies where none grows (millimetres): its edge is where the two cross
  EDGE = 0.4, // how thick hair must stand for the shell to be all of its height,
  BURIED = 0.75, //   and for the skin under it to be left out
  KEPT = 0.6, // how much of its own a point keeps in that: a beard goes up to the lips' red
  COVERS = [0.12, 0.7], // between which thicknesses the hair comes to cover the skin under it, near by
  ROOTS_OVER = 60, // how high over the brow a fringe has its roots (millimetres)
  ROUNDED = 2; // how often how thick hair stands is evened out among neighbours: what is finer than the net would tear its edge

// The points next to each of a net's, kept by the net.
const beside = new WeakMap();
function neighboursOf(mesh) {
  if (!beside.has(mesh)) {
    const next = Array.from({ length: mesh.at.length / 3 }, () => new Set()),
      { index } = mesh;
    for (let t = 0; t < index.length; t += 3)
      for (let k = 0; k < 3; k++) next[index[t + k]].add(index[t + ((k + 1) % 3)]).add(index[t + ((k + 2) % 3)]);
    beside.set(
      mesh,
      next.map(points => [...points]),
    );
  }
  return beside.get(mesh);
}

/**
 * How thick hair stands at each point of a net, evened out among neighbours.
 * @param {object} mesh - The head's net (head-mesh.js).
 * @param {Float64Array} thick - How thick at each point, 0 to 1.
 * @param {function(number): boolean} bare - Whether none may grow at a point: the lids and the lips.
 * @returns {Float64Array}
 */
function evened(mesh, thick, bare) {
  const next = neighboursOf(mesh);
  let now = thick;
  for (let pass = 0; pass < ROUNDED; pass++)
    now = Float64Array.from(now, (own, i) =>
      bare(i) ? 0 : Math.max(KEPT * thick[i], (own + next[i].reduce((sum, j) => sum + now[j], 0)) / (1 + next[i].length)),
    );
  return now;
}

/**
 * How far out of the skin the shell of hair lies.
 * @param {number} thick - How thick the hair stands there, 0 to 1.
 * @param {number} stands - How far it stands off where it is full (millimetres).
 * @returns {number} Millimetres; less than none where it lies under the skin.
 */
const shellAt = (thick, stands) => lerp(-UNDER, stands, clamp(thick / EDGE, 0, 1) ** 0.8 * lerp(0.75, 1, sstep(EDGE, 1, thick)));

/**
 * Which of a net's triangles hair grows over, and which of them show no skin.
 * @param {ArrayLike<number>} index
 * @param {Float64Array} thick
 * @returns {{ grown: number[], bare: number[] }} The corners of the shell's triangles, and those of the skin that is left.
 */
function parted(index, thick) {
  const grown = [],
    bare = [];
  for (let t = 0; t < index.length; t += 3) {
    const of = [thick[index[t]], thick[index[t + 1]], thick[index[t + 2]]];
    if (Math.max(...of) > 0.02) grown.push(index[t], index[t + 1], index[t + 2]);
    if (Math.min(...of) < BURIED) bare.push(index[t], index[t + 1], index[t + 2]);
  }
  return { grown, bare };
}

/**
 * Whether what grows at a point of a head's net is rather the beard than the hair of the head.
 *
 * @param {object} net farNet's.
 * @param {number} i Which point.
 * @returns {boolean} Whether it is.
 */
const jawed = (net, i) => net.grows.jaw[i] > net.grows.head[i];

/**
 * The colour of the lock that stands at a point of the net.
 *
 * @param {object} net farNet's.
 * @param {number} i Which point.
 * @returns {number[]} Linear.
 */
const lockAt = (net, i) => (jawed(net, i) ? net.beardColour : net.hairColour).map(v => v * SHADOWED * (0.92 + 0.16 * Math.sin(i * 2.4)));

// How far hair stands off a point of the net where it is full, and how far a beard hangs down there (`low`: the share of it that a shell under
// locks of its own keeps).
function standsAt(net, i) {
  const { mesh, cut, kind, hair, low = 1 } = net,
    [y, z] = [mesh.at[i * 3 + 1], mesh.at[i * 3 + 2]];
  return jawed(net, i)
    ? [
        low * (3 + kind.full * 0.7),
        net.roots && kind.shape ? 0 : 0.3 * kind.long * (hair.beardLength ?? 1) * sstep(-60, -100, y) * sstep(20, 60, z),
      ]
    : [low * (5 + cut?.full * (hair.volume ?? 1) * 0.85 + (cut?.coil ?? 0) * 1.4), 0];
}

/**
 * Raises a point of the net itself with the hair on it, where that has no shell of its own.
 * @param {object} net - far-face.js, farNet's.
 * @param {number} i - Which point.
 * @param {number[]} point - Its place; changed.
 */
function raisedAt(net, i, point) {
  const [stands, sinks] = standsAt(net, i);
  for (let k = 0; k < 3; k++) point[k] += net.facing.close[i * 3 + k] * stands * net.grows.thick[i];
  point[1] -= sinks;
}

/**
 * Lays the shell of a head's hair and beard over its skin.
 * @param {object} net - far-face.js, farNet's: the head's own `count` of points, and which way they are `facing`.
 * @param {number[]} grown - The corners of the net's triangles it lies over (`parted`).
 * @param {object} o
 * @param {Function} o.add - Adds a point of the head: its place, the way out there, its colour, tag, two bones and the first one's share; it gives its number.
 * @param {number[]} o.corners - The triangles' corners, added to.
 * @param {function(number, number[], number): number[]} o.colourAt - The colour at a point of the net, of its lock's and how much of the skin that covers.
 * @param {function(number, number, number, number): number[]} o.bonesAt - The bones a point follows, by its share of the jaw and its place.
 * @param {?function(number): number[]} [o.skinWay] - The way out of the skin at a point of the net: as hair thins out it is lit as that is, or its edge would be a line across the brow.
 * @param {?function(number, number, number): number} [o.paintAt] - How strongly a place of the face is painted, where the paint is laid on by who draws it,
 * @param {function(number): void} [o.painted] - and what says so of the point added last.
 */
function shellOver(net, grown, { add, corners, colourAt, bonesAt, skinWay = null, paintAt = null, painted }) {
  const { mesh, facing, warp, grows, count } = net,
    shell = new Float64Array(mesh.at.length),
    placed = new Map();
  for (let i = 0; i < count; i++) {
    const thick = grows.thick[i];
    if (!thick) continue;
    const [stands, sinks] = standsAt(net, i),
      off = shellAt(thick, stands),
      q = [0, 1, 2].map(k => mesh.at[i * 3 + k] + facing.close[i * 3 + k] * off);
    q[1] -= sinks * thick;
    shell.set(warp(q, [0, 0, 0]), i * 3);
  }
  const way = outward(shell, grown);
  for (const i of grown) {
    if (!placed.has(i)) {
      const [x, y, z] = [mesh.at[i * 3], mesh.at[i * 3 + 1], mesh.at[i * 3 + 2]],
        paint = paintAt?.(x, y, z) ?? 0,
        stands = sstep(...COVERS, grows.thick[i]),
        // between hair and paint nothing of the bare skin is seen
        cover = stands && paint ? Math.max(stands, 0.75) : stands,
        out = way.subarray(i * 3, i * 3 + 3),
        skin = cover < 1 ? skinWay?.(i) : null;
      placed.set(
        i,
        add(
          shell.subarray(i * 3, i * 3 + 3),
          skin ? skin.map((v, k) => lerp(v, out[k], cover)) : out,
          colourAt(i, lockAt(net, i), cover),
          thinHair(cover),
          ...bonesAt(jawShare(Math.abs(x), y, z), x, y, z),
        ),
      );
      if (!cover && paint) painted(paint);
    }
    corners.push(placed.get(i));
  }
}

const NAPE = 15; // how much further out it hangs beside the neck, whose back would come through it (millimetres)
const FALL = { round: 9, rows: 5, from: 98, wide: 80, deep: 98, top: 26 },
  FORE = { rows: 5, top: 20, wide: 27, at: [79, 14], to: [74, 52], share: 0.72 }; // what of it lies before each shoulder: from where to where (across, forward)
/**
 * Whether hair falls loose round the head to below the ears.
 * @param {object} cut - A row of hair-cuts.js.
 * @param {{ length?: number }} hair
 * @returns {boolean}
 */
const falls = (cut, { length = 1 }) => !(cut.hang && cut.hang !== 'bun') && !cut.held && cut.long(60, 40, -40) * length >= 100;

const CURTAIN = { columns: 15, opens: [0.05, 0.4], out: 12, narrows: 0.04, rises: 0.12, tucked: 3, nape: 2 }; // a sheet that goes on round to the cheeks: its upright rows, between which shares of its
//   length it opens from the ears to there, how much nearer the head it lies before the ears (millimetres), by how much of the way round it closes
//   again below, and by how much of its length it is shorter in front, where no `level` cuts it; its upper
//   edge is tucked in by `tucked` alone, and it falls straight but for `nape` (millimetres), as combed hair of today does
const TAIL_SPREAD = 1.35; // how many times as broad a tail is seen from farther off as the cord of it, where the cut says how stout it is
const BUN = { rows: 6, round: 9, across: 21, deep: 15, back: 12 }; // how a bun is parted, and half its breadth, half its depth and how far behind its tie it sits (millimetres)

/**
 * How thick the hair of a fringe lies over the bare brow, where a cut has one that is cut to a line there (`also`, with a `level`).
 * @param {object} cut - A row of hair-cuts.js.
 * @param {number} x - A place of the head; `y` and `z` likewise (millimetres).
 * @param {number} y
 * @param {number} z
 * @returns {number} 0 to 1.
 */
function overBrow(cut, x, y, z) {
  if (z < 0) return 0;
  let thick = 0;
  // it hangs from the roots over it
  for (const { level, within } of cut.also ?? [])
    if (level !== undefined) thick = Math.max(thick, sstep(level - 5, level + 5, y) * (within?.(x, Math.max(y, ROOTS_OVER), z) ?? 1));
  return thick;
}

/**
 * What hangs from a head: long hair as one sheet round the back of the head from ear to ear, a tail or a plait as a narrow fall.
 * @param {object} cut - A row of hair-cuts.js; its `curtain` is how far round from behind the sheet hangs (degrees).
 * @param {object} hair - Whose hair it is (person-hair.js, HairLook).
 * @param {object} o
 * @param {function(number[], number[], number[], number, number, number, number): number} o.add Adds a point of the head: its place, the way out there, its colour, tag, two bones and the first one's share.
 * @param {function(number[], number[]): number[]} o.warp The person's own shape of face.
 * @param {number[]} o.corners The triangles' corners, added to.
 */
function hang(cut, hair, { add, warp, corners }) {
  const length = hair.length ?? 1,
    volume = hair.volume ?? 1,
    colour = fromAfar(hair.colour, hair.grey),
    net = (rows, columns, place) => {
      const grid = [];
      for (let row = 0; row < rows; row++)
        for (let column = 0; column < columns; column++) {
          const { p, n, shade } = place(row / (rows - 1), column / (columns - 1)),
            swings = sstep(-52, -150, p[1]);
          grid.push(
            add(
              warp(p, [0, 0, 0]),
              n,
              colour.map(v => v * SHADOWED * shade),
              HAIR_FAR,
              HAIR,
              HEAD,
              swings,
            ),
          );
          if (row && column)
            corners.push(grid[(row - 1) * columns + column - 1], grid[row * columns + column], grid[row * columns + column - 1]);
          if (row && column)
            corners.push(grid[(row - 1) * columns + column - 1], grid[(row - 1) * columns + column], grid[row * columns + column]);
        }
    };
  const stout = cut.stout ?? 1;
  if (cut.hang === 'bun' && cut.stout) {
    const [tx, ty, tz] = cut.tie;
    net(BUN.rows, BUN.round, (t, u) => {
      const [up, round] = [Math.cos(t * Math.PI), u * Math.PI * 2],
        r = Math.sin(t * Math.PI),
        n = [r * Math.sin(round), up, -r * Math.cos(round)];
      return {
        p: [tx + n[0] * BUN.across * stout, ty + n[1] * BUN.across * stout, tz - (BUN.back - n[2] * BUN.deep) * stout],
        n,
        shade: 0.94 + 0.08 * Math.sin(t * 17 + u * 9),
      };
    });
    return;
  }
  if (cut.hang && cut.hang !== 'bun') {
    const long = (cut.tail ?? 270) * length,
      [tx, ty, tz] = cut.tie;
    net(5, 6, (t, u) => {
      const a = u * Math.PI * 2,
        r = lerp(11, 7, t) * stout * (cut.stout ? TAIL_SPREAD : 1);
      return {
        p: [tx + Math.sin(a) * r, ty - long * t, tz - 9 - 14 * Math.sin(Math.min(1, t * 2.2) * 1.57) - Math.cos(a) * r],
        n: [Math.sin(a), 0, -Math.cos(a)],
        shade: 1,
      };
    });
    return;
  }
  if (!falls(cut, hair)) return;
  const long = cut.long(60, 40, -40) * length;
  const { curtain } = cut,
    rises = !curtain ? 0.5 : cut.level === undefined ? CURTAIN.rises : 0;
  net(FALL.rows + (curtain ? 1 : 0), curtain ? CURTAIN.columns : FALL.round, (t, u) => {
    const from = curtain ? lerp(Math.min(FALL.from, curtain), curtain, sstep(...CURTAIN.opens, t)) * (1 - CURTAIN.narrows * t) : FALL.from,
      a = lerp(-from, from, u) * (Math.PI / 180) * 1.05,
      fore = curtain ? Math.max(0, -Math.cos(a)) : 0, // how far before the ears it lies
      off = cut.full * volume * 0.7,
      edge = Math.abs(u - 0.5) * 2,
      y = Math.max(cut.level ?? -Infinity, FALL.top - (long - 60) * t * (1 - rises * edge ** 3)), // shortest before the ears
      out = off + (t ? 4 : curtain ? -CURTAIN.tucked : -14) + (curtain ? CURTAIN.nape : NAPE) * sstep(-30, -100, y) - CURTAIN.out * fore, // its upper edge is tucked under the hair of the head
      p = [Math.sin(a) * (FALL.wide + out), y, -Math.cos(a) * (FALL.deep + out) + 12 * edge];
    for (let k = 0; k < 12 && hair.over?.(p, off + 6); k++);
    return {
      p,
      n: [Math.sin(a), 0.1, -Math.cos(a)],
      shade: lerp(1, 0.82, t) * (0.9 + 0.12 * Math.sin(u * 40)),
    };
  });
  if (cut.fore && !curtain)
    for (const side of [-1, 1])
      net(FORE.rows, 3, (t, u) => {
        const fore = (u - 0.5) * side * (t < 0.3 ? lerp(0.35, 1.5, t / 0.3) : lerp(1.5, 0.6, (t - 0.3) / 0.7)), // from its hinder edge to the one toward the face
          down = sstep(0.1, 0.6, t),
          p = [
            side * (lerp(FORE.at[0], FORE.to[0], down) - fore * FORE.wide * 0.75),
            FORE.top - (long * FORE.share - FORE.top) * t,
            lerp(FORE.at[1], FORE.to[1], down) + fore * FORE.wide,
          ];
        for (let k = 0; k < 12 && hair.over?.(p, 8); k++);
        return { p, n: [side * 0.75, 0.1, 0.65], shade: lerp(1, 0.82, t) };
      });
}

export { ROOTED, SHADOWED, evened, falls, hang, jawed, lockAt, overBrow, parted, raisedAt, shellOver };
