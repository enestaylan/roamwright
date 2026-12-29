/**
 * What makes a draped garment (garment-sew.js) a worn one, and part of a figure: its edges turned in with a hem's thickness, the
 * shade in its hollows and the wear on its ridges and edges, the dust it gathers near the ground; the bones each of its points
 * follows; and what of it is hidden under what is worn over it left out.
 *
 * @level part
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { ARM_L, ARM_R, BELT, CAPE_L, CAPE_R, CLOAK, CLOAK_LOW, LEG_L, LEG_R, ROOT, SHIN_L, SHIN_R } from '../bodies/figure-bones.js';
import { armShare, shares } from './body-build.js';
import { openEdges } from './cloth-cut.js';
import { neighboursOf } from './cloth-drape.js';
import { thinMesh } from '../meshes/mesh-thin.js';

const HOLLOW = { from: 0.05, to: 0.42, shade: 0.5, ridge: 0.1 }, // how much of a fold's own breadth it is deep where it begins to darken, and is darkest
  EDGE_WORN = 0.14, // how much paler cloth is rubbed along its edges
  DUST = { from: 0.34, colour: [0.2, 0.165, 0.125], most: 0.3 },
  OUT = 0.01, // how far out of a cloth is looked, to carry the way it faces to another pose
  TURNED = 0.013, // how far up inside a hem is turned
  RIM_KEPT = [8, 1e6], // how much more an edge of a garment keeps its shape than the rest of it, thinned: one hidden under another, and a hem
  TUCKED = [0.035, 0.01], // how far in what lies under a garment is drawn on a body far off, where few triangles would let it through: on the trunk and the legs, and on an arm, which is thin
  ARM_KEPT = 6, // how much more a sleeve keeps its shape than a trunk's cloth
  SPARSE = 2, // rings of the body's points between two of a cloth's of few pieces
  FADED = 0.07, // how unevenly a cloth has faded
  // how much of a cloak goes with the arm it hangs over, by height
  WITH_ARM = [
    [1.35, 0.82],
    [1.17, 0.94],
    [0.95, 0.92],
    [0.7, 0.62],
    [0.32, 0.2],
  ],
  SIDE = 0.05, // half the breadth of the strip down a cloak's side that is neither its front nor its back
  FOLDS_AT = [1.03, 0.74], // where a cloak goes from the bone that hangs from the shoulders to the one that folds over a seat
  WAISTED = 1.03, // under which a garment is its skirts,
  BETWEEN = 0.42; //   and how broadly their two sides pass into one another, of their own half-breadth

function withArm(y) {
  let i = 1;
  while (i < WITH_ARM.length - 1 && WITH_ARM[i][0] > y) i++;
  const [y0, a] = WITH_ARM[i - 1],
    [y1, b] = WITH_ARM[i];
  return lerp(a, b, clamp((y0 - y) / (y0 - y1), 0, 1));
}

// The four bones a point follows most, bone then share: a skin holds no more.
const strongest = all =>
  all
    .filter(([, share]) => share > 0.002)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .flat();

/**
 * The bones a point of a cloak follows, bone then share: `x`, `y`, `z` where it hangs at ease, `sx` the shoulder's joint.
 *
 * @returns {number[][]} The bones and their shares.
 */
function cloakBones(x, y, z, sx) {
  const hangs = sstep(1.44, 1.33, y),
    // its front lies on the arm and its back on the bone that hangs behind the arm, the two passing into one another at the side
    front = sstep(-SIDE, SIDE, z),
    reach = Math.abs(x) - sx,
    arm = hangs * withArm(y) * lerp(sstep(-0.09, 0.01, reach), sstep(-0.03, 0.06, reach) * 0.85, front),
    low = sstep(FOLDS_AT[0], FOLDS_AT[1], y),
    left = x < 0,
    // before, it lies on the breast and goes with it, and only what hangs behind swings
    breast = (hangs - arm) * sstep(0, 0.06, z) * sstep(0.85, 1.1, y),
    rest = Math.max(0, hangs - arm - breast);
  return strongest([
    [ROOT, 1 - hangs + breast],
    [left ? ARM_L : ARM_R, arm * front],
    [left ? CAPE_L : CAPE_R, arm * (1 - front)],
    [CLOAK, rest * (1 - low)],
    [CLOAK_LOW, rest * low],
  ]);
}

/**
 * The bones a point of what is cut on the closed form follows: the trunk's and the arms', and below the belt its skirts': before,
 * the thighs and the shins, the two sides passing into one another between the legs; behind, the bone that hangs from the seat.
 * `trails`: how much of that bone's turn they take: a scabbard on the same bone swings further than cloth does. `knees`: how much of the
 * shins' turn: a skirt that ends about the knee is not drawn back by the calf. `between`: how broadly the two sides pass into one another. `lies`: how firmly it lies on the seat
 * behind, 0 to 1: a shirt that ends on the hips is drawn in under who sits, where a coat spreads over the bench.
 *
 * @param {number[]} base The point on the closed form the garment was cut on, [x, y, z].
 * @param {number[]} at The same point as the garment hangs.
 * @param {0 | 1} fem 0 for a man's body, 1 for a woman's.
 * @returns {number[][]} The bones and their shares.
 */
function gownBones(base, at, fem, trails = 1, { knees = 1, between = BETWEEN, lies = 0 } = {}) {
  const [bx, by] = base;
  if (armShare(bx, by, fem) > 0 || by > WAISTED) return shares(bx, by, fem, false);
  const y = at[1],
    round = Math.hypot(at[0], at[2]) || 1,
    behind = sstep(0.05, -0.48, at[2] / round),
    // over a belly the front stays on the hips past the fold of a lap; behind it hangs from just under the seat's fullness
    free = lerp(sstep(0.95, 0.74, y), sstep(0.99, 0.85, y), behind),
    belt = free * behind * lerp(0.76, 1, sstep(0.02, 0.52, y)),
    // a short one is drawn in under the seat with the thighs
    drawn = belt * lies,
    legs = free - belt + drawn,
    trailing = (belt - drawn) * trails,
    left = sstep(between, -between, at[0] / round),
    shin = knees * sstep(0.58, 0.36, y);
  return strongest([
    [ROOT, 1 - free + belt - drawn - trailing],
    [BELT, trailing],
    [LEG_L, legs * left * (1 - shin)],
    [LEG_R, legs * (1 - left) * (1 - shin)],
    [SHIN_L, legs * left * shin],
    [SHIN_R, legs * (1 - left) * shin],
  ]);
}

// How far each point stands in from (more than 0) or out of (less) the middle of those about it, as a share of how far they are.
function hollows({ at, index }, normal) {
  const count = at.length / 3,
    { begin, next } = neighboursOf(index, count);
  let deep = new Float64Array(count);
  for (let i = 0; i < count; i++) {
    let [x, y, z, far] = [0, 0, 0, 0];
    const n = begin[i + 1] - begin[i];
    for (let k = begin[i]; k < begin[i + 1]; k++) {
      const q = next[k] * 3,
        [dx, dy, dz] = [at[q] - at[i * 3], at[q + 1] - at[i * 3 + 1], at[q + 2] - at[i * 3 + 2]];
      x += dx;
      y += dy;
      z += dz;
      far += Math.hypot(dx, dy, dz);
    }
    deep[i] = far ? (x * normal[i * 3] + y * normal[i * 3 + 1] + z * normal[i * 3 + 2]) / far : 0;
    if (!n) deep[i] = 0;
  }
  for (let round = 0; round < 2; round++) {
    const eased = new Float64Array(count);
    for (let i = 0; i < count; i++) {
      let sum = deep[i] * 2;
      for (let k = begin[i]; k < begin[i + 1]; k++) sum += deep[next[k]];
      eased[i] = sum / (2 + begin[i + 1] - begin[i]);
    }
    deep = eased;
  }
  return deep;
}

/**
 * Leaves out of a garment what is wholly under others: a triangle whose points all lie over parts of the body they cover.
 * @param {{ index: Uint32Array, homes: Uint32Array }} made - sew's.
 * @param {Uint8Array} covered - Of each of the body's points, whether what is worn over this hides it (coverOf).
 */
const uncovered = ({ index, homes }, covered) => {
  const out = [];
  for (let t = 0; t < index.length; t += 3)
    if (!(covered[homes[index[t]]] && covered[homes[index[t + 1]]] && covered[homes[index[t + 2]]]))
      out.push(index[t], index[t + 1], index[t + 2]);
  return Uint32Array.from(out);
};

/**
 * Adds to what of a body is covered what one more garment hides of it, short of its edges, where one can look in under it.
 *
 * @param {Uint8Array} covered - Of each of the body's points.
 * @param {Uint8Array} beneath - The same, up to the garment's very edges.
 * @param {object} garment What the garment is: the body's point nearest to each of its own (`homes`), how near its edge each lies, and
 *   its triangles (`index`).
 * @param {object} body Each of the body's points' neighbours (`neighboursOf`): `next` lists them, and `begin` says where each point's
 *   begin.
 * @param {boolean} far - Whether it is the garment in few pieces.
 */
function coverOf(covered, beneath, { homes, edge, index }, { begin, next }, far) {
  const count = covered.length,
    under = new Uint8Array(count),
    rim = new Uint8Array(count);
  for (let i = 0; i < homes.length; i++) {
    under[homes[i]] = 1;
    if (edge[i]) rim[homes[i]] = 1;
  }
  for (let t = 0; t < index.length; t++) under[homes[index[t]]] = 1;
  // the points that lie in or, at least `needed` of their neighbours, beside those marked `as`
  const spread = (from, needed, as = 1) => {
    const out = Uint8Array.from(from);
    for (let i = 0; i < count; i++) {
      if (from[i] === as) continue;
      let n = 0;
      for (let k = begin[i]; k < begin[i + 1]; k++) if (from[next[k]] === as) n++;
      if (n >= needed) out[i] = as;
    }
    return out;
  };
  let filled = under,
    open = null;
  if (far) {
    for (let k = 0; k < SPARSE; k++) filled = spread(filled, 1);
    for (let k = 0; k < SPARSE; k++) filled = spread(filled, 1, 0);
    open = spread(spread(filled, 1, 0), 1, 0).map(v => 1 - v);
  } else {
    // the points between those cloth lies on are under it too; and its rim is broader than a line
    filled = spread(spread(under, 2), 3);
    open = spread(spread(spread(rim, 1), 1), 1);
  }
  for (let i = 0; i < count; i++) {
    if (!filled[i]) continue;
    beneath[i] = 1;
    if (!open[i]) covered[i] = 1;
  }
}

/** What a point of the body lies under when that is a cloak (`beneath`), where what is drawn in cannot be told by its outline. */
const CLOAKED = 2;

/**
 * How far in something at a point of the sculpted body is drawn under what is worn over it, on a body far off.
 *
 * @param {number} x Across, metres; `y` up and `z` forward likewise.
 * @param {number} y
 * @param {0 | 1} fem 0 for a man's body, 1 for a woman's.
 * @returns {number} Metres.
 */
const tuck = (x, y, fem) => lerp(TUCKED[0], TUCKED[1], armShare(x, y, fem));

/**
 * A garment's points with what of them lies beneath another drawn in under it, for one worn far off by somebody of a sex.
 *
 * @param {object} o
 * @param {ArrayLike<number>} o.at The garment's points, three numbers each.
 * @param {ArrayLike<number>} o.base The same points on the body as it was cut.
 * @param {ArrayLike<number>} o.normal The unit ways out there.
 * @param {ArrayLike<number>} o.homes The body's point nearest to each.
 * @param {Uint8Array} beneath Which of the body's points lie under the other garment.
 * @param {0 | 1} fem 0 for a man's body, 1 for a woman's.
 * @param {number} [share=1] How much of the way it is drawn in, but under a cloak, where it is all of it.
 */
const tucked = ({ at, base, normal, homes }, beneath, fem, share = 1) =>
  at.map((v, k) => {
    const i = Math.floor(k / 3) * 3;
    return beneath[homes[i / 3]] ? v - normal[k] * (beneath[homes[i / 3]] === CLOAKED ? 1 : share) * tuck(base[i], base[i + 1], fem) : v;
  });

/**
 * What of a garment is seen, in fewer triangles, for one worn far off: its folds go before its outline does.
 *
 * @param {{ at: Float64Array, index: Uint32Array, edge: Uint8Array, base?: ArrayLike<number> }} made - `index`: as much of it as is seen; `base`:
 *   the same points on the body as it was cut.
 * @param {number} share - How many of its triangles are left, of 1.
 * @param {0|1} fem - Whose: a sleeve is small and round beside a trunk, and keeps more of them.
 * @param {boolean} [near=false] - Whether it is seen near by, where an edge hidden under another garment may not draw back from it either.
 * @returns {{ at: Float64Array, index: Uint32Array, from: Uint32Array }} `from`: the garment's own point each of those left is nearest
 *   to.
 */
function thinned({ at, base = at, index, edge }, share, fem, near = false) {
  const { place, corners, kept } = compact(at, index),
    care = Float32Array.from(kept, i => lerp(1, ARM_KEPT, armShare(base[i * 3], base[i * 3 + 1], fem)));
  for (const loop of openEdges(corners)) for (const k of loop) care[k] = RIM_KEPT[near || edge[kept[k]] ? 1 : 0];
  const thin = atOnce(thinMesh(place, Uint32Array.from(corners), Math.max(12, Math.round((index.length / 3) * share)), { care }));
  return { at: thin.position, index: thin.index, from: thin.from.map(k => kept[k]) };
}

// The points a list of triangles uses, moved together: where they are, the triangles by their new numbers, and their old ones.
function compact(at, index) {
  const used = new Int32Array(at.length / 3).fill(-1),
    kept = [];
  for (const i of index)
    if (used[i] < 0) {
      used[i] = kept.length;
      kept.push(i);
    }
  const place = new Float64Array(kept.length * 3);
  kept.forEach((i, k) => place.set(at.subarray(i * 3, i * 3 + 3), k * 3));
  return { place, corners: Array.from(index, i => used[i]), kept };
}

// Which point of the cloth stands furthest in from a point of one of its edges, for the hem to be turned back along; itself where none does.
function inwardOf(place, corners) {
  const { begin, next } = neighboursOf(corners, place.length / 3),
    toward = (i, j) => [0, 1, 2].map(k => place[j * 3 + k] - place[i * 3 + k]);
  return (loop, j) => {
    const n = loop.length,
      i = loop[j],
      [before, after] = [loop[(j + n - 1) % n], loop[(j + 1) % n]],
      line = toward(before, after),
      l = Math.hypot(...line) || 1;
    let best = i,
      most = 0;
    for (let k = begin[i]; k < begin[i + 1]; k++) {
      const q = next[k];
      if (q === before || q === after) continue;
      const to = toward(i, q),
        way = (to[0] * line[0] + to[1] * line[1] + to[2] * line[2]) / l,
        off = Math.sqrt(Math.max(0, to[0] ** 2 + to[1] ** 2 + to[2] ** 2 - way * way));
      if (off > most) [best, most] = [q, off];
    }
    return best;
  };
}

/**
 * All of a garment that goes for whoever wears it: which of its points are drawn and in what triangles, its hems turned in, the bones
 * they follow, and the light and the dust on them.
 * @param {object} hung - The garment as it hangs on a middling body (garment-sew.js), with its `normal`.
 * @param {object} o
 * @param {Uint32Array} o.seen - The triangles of it that are seen (uncovered).
 * @param {?object} o.thin - Of one worn far off, thinned's.
 * @param {function(number[], number[]): number[]} o.bones - The bones a point follows, from where it is on the sculpted body and at ease.
 * @param {boolean} o.hems - Whether its edges have a thickness.
 * @param {function(number, number, number): number} [o.shade] - What its colour is multiplied by at a point of the sculpted body.
 * @param {number} [o.worn=1] - How worn its edges are.
 * @param {function(number, number, number): { lines: number[], part: number }} [o.lines] - Where its seams run (sewn-lines.js, linesOf).
 * @param {number[]} [o.sewn] - What is sewn on it, how broad a rib or hem is and how low it is fastened, as `aCut` has them.
 */
function finished(hung, { seen, thin, bones, hems, shade, worn = 1, lines, sewn }) {
  const { at, base, edge, normal, index } = hung,
    of = thin ? { place: thin.at, corners: Array.from(thin.index), kept: Array.from(thin.from) } : compact(at, seen),
    { place, corners, kept } = of,
    deep = hollows({ at, index }, normal),
    rims = [], // of each point of a hem: itself, those before and after it, and the one further in its cloth is turned back along
    from = kept.map((_, k) => k),
    dimmed = kept.map(() => 1);
  // the hems: the edge, turned round its own thickness and a little way back up inside
  const inward = hems ? inwardOf(place, corners) : null;
  if (hems)
    for (const loop of openEdges(corners)) {
      if (!edge[kept[loop[0]]] || !edge[kept[loop[loop.length >> 1]]]) continue; // where it was only left out, not cut
      const start = from.length,
        n = loop.length;
      for (let j = 0; j < n; j++) {
        rims.push(loop[j], loop[(j + n - 1) % n], loop[(j + 1) % n], inward(loop, j));
        from.push(loop[j], loop[j]);
        dimmed.push(0.8, 0.5);
        const q = (j + 1) % n,
          [a, b] = [loop[j], loop[q]],
          [c, d] = [start + j * 2, start + q * 2];
        corners.push(a, c, b, b, c, d, c, c + 1, d, d, c + 1, d + 1);
      }
    }
  const follows = kept.map(i => {
      const own = bones([base[i * 3], base[i * 3 + 1], base[i * 3 + 2]], [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]]),
        all = own[1] + (own[3] ?? 0) + (own[5] ?? 0) + (own[7] ?? 0);
      return own.map((v, n) => (n % 2 ? v / all : v));
    }),
    light = kept.map(i => {
      const y = at[i * 3 + 1],
        hollow = sstep(HOLLOW.from, HOLLOW.to, deep[i]) * HOLLOW.shade - sstep(HOLLOW.from, HOLLOW.to, -deep[i]) * HOLLOW.ridge * worn,
        fade = 1 + FADED * Math.sin(7 * at[i * 3] + 5 * y + 2) * Math.sin(6 * at[i * 3 + 2] - 4 * y);
      return (
        fade * (1 - hollow) * (edge[i] ? 1 + EDGE_WORN * worn : 1) * (shade ? shade(base[i * 3], base[i * 3 + 1], base[i * 3 + 2]) : 1)
      );
    }),
    dust = kept.map(i => {
      const [x, y, z] = [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]];
      return DUST.most * worn * sstep(DUST.from, 0, y) * (0.7 + 0.3 * Math.sin(31 * x + 23 * y) * Math.sin(27 * z));
    });
  const stitched = lines ? kept.map(i => lines(base[i * 3], base[i * 3 + 1], base[i * 3 + 2])) : null;
  return {
    kept: Uint32Array.from(kept),
    lines: stitched && Int16Array.from(from.flatMap(k => stitched[k].lines)),
    cuts: stitched && Uint8Array.from(from.flatMap(k => [sewn[0], stitched[k].part, sewn[1], sewn[2]])),
    corners: Uint32Array.from(corners),
    // how far from the garment's own point each of those left is
    moved: thin && Float32Array.from(place, (v, k) => v - at[kept[Math.floor(k / 3)] * 3 + (k % 3)]),
    rims: Uint32Array.from(rims),
    follows: from.map(k => follows[k]),
    light: Float32Array.from(from, (k, n) => light[k] * dimmed[n]),
    dust: Float32Array.from(from, k => dust[k]),
  };
}

/**
 * Puts a garment into a figure's body.
 *
 * @param {object} body - The builder (builder.js, GB) of a skinned body.
 * @param {{ at: Float64Array, normal: Float64Array }} made - The garment on whoever wears it (garment-fit.js).
 * @param {object} build - createBuild's.
 * @param {object} finish - finished's.
 * @param {Uint8Array} finish.kept Which of the garment's points are drawn.
 * @param {Float32Array} finish.moved How far each point is from the garment's own; the rest of `finish` as {@link finished} gives it.
 * @param {object} o
 * @param {number[]} o.colour
 * @param {number} o.tag - What it is made of (garment-tags.js).
 * @param {number} o.thick - How thick its edges look.
 * @param {ArrayLike<number>} o.corners The triangles.
 * @param {ArrayLike<number>} o.rims The garment's open edges.
 * @param {ArrayLike<number>} o.follows The bones of each point.
 * @param {ArrayLike<number>} o.light How light each point is.
 * @param {ArrayLike<number>} o.dust How dusty.
 * @param {Int16Array} [o.lines] Where its seams run, and `cuts` what is sewn on it (sewn-lines.js).
 */
function putOn(body, { at, normal }, build, { kept, corners, moved, rims, follows, light, dust, lines, cuts }, { colour, tag, thick }) {
  if (!kept.length) return;
  // its points as it hangs and the way out of the cloth at each: all worked out as it hangs and only then carried to where the
  // skeleton binds it, for there a broad cloak folds over itself and would face inward
  const points = new Float64Array(follows.length * 3),
    out = new Float64Array(points.length);
  for (let k = 0; k < kept.length; k++)
    for (let c = 0; c < 3; c++) {
      points[k * 3 + c] = at[kept[k] * 3 + c] + (moved ? moved[k * 3 + c] : 0);
      out[k * 3 + c] = normal[kept[k] * 3 + c];
    }
  for (let r = 0, under = kept.length * 3; r < rims.length; r += 4, under += 6) {
    const [rim, before, after, inward] = [rims[r] * 3, rims[r + 1] * 3, rims[r + 2] * 3, rims[r + 3] * 3],
      // turned back along the cloth itself: straight in, where it bends over a shoulder, the hem would come out through it
      deep = Math.min(
        1,
        TURNED /
          (Math.hypot(points[inward] - points[rim], points[inward + 1] - points[rim + 1], points[inward + 2] - points[rim + 2]) || 1),
      ),
      [ax, ay, az] = [points[after] - points[before], points[after + 1] - points[before + 1], points[after + 2] - points[before + 2]],
      [nx, ny, nz] = [out[rim], out[rim + 1], out[rim + 2]],
      back = [ny * az - nz * ay, nz * ax - nx * az, nx * ay - ny * ax],
      l = Math.hypot(back[0], back[1], back[2]) || 1;
    for (let c = 0; c < 3; c++) {
      points[under + c] = points[rim + c] - out[rim + c] * thick;
      points[under + 3 + c] = lerp(points[rim + c], points[inward + c], deep) - lerp(out[rim + c], out[inward + c], deep) * thick;
      out[under + c] = (-out[rim + c] - back[c] / l) / 1.42;
      out[under + 3 + c] = -out[rim + c];
    }
  }
  const hung = build.hung(points, follows),
    beyond = build.hung(
      points.map((v, c) => v + out[c] * OUT),
      follows,
    ),
    first = body.count / 3;
  body.tv = tag;
  for (let n = 0; n < follows.length; n++) {
    const p = n * 3,
      own = follows[n],
      [x, y, z] = [beyond[p] - hung[p], beyond[p + 1] - hung[p + 1], beyond[p + 2] - hung[p + 2]],
      l = Math.hypot(x, y, z) || 1,
      lit = c => lerp(Math.min(1, colour[c] * light[n]), DUST.colour[c], dust[n]);
    body.raw(hung[p], hung[p + 1], hung[p + 2], x / l, y / l, z / l, lit(0), lit(1), lit(2), own[0], own[2] ?? own[0], own[1]);
    if (own[5] > 0.004) body.third(own[4], own[5], own[6], own[7] ?? 0);
  }
  body.triangles(first, corners);
  if (lines) body.stitch(first, lines, cuts);
  body.tv = 0;
}

/**
 * A piece of cloth as `putOn` draws it, for whatever goes round it (worn-bands.js): only its points that are seen, where the skeleton binds them.
 *
 * @param {object} made The piece as it hangs: `at`, and `base`, where each point is on the sculpted body.
 * @param {object} build body-build.js's.
 * @param {object} finish What `finished` made of it:
 * @param {ArrayLike<number>} finish.kept the points that are seen,
 * @param {?ArrayLike<number>} finish.moved how far each is moved, if any is,
 * @param {number[][]} finish.follows what each follows,
 * @param {ArrayLike<number>} finish.corners and the triangles between them.
 * @returns {{ at: ArrayLike<number>, base: ArrayLike<number>, bones: number[][], index: ArrayLike<number> }} `bones`: what each point follows; `index`: its triangles, where a number past the
 *   points is one of a turned hem's.
 */
function drawnCloth({ at, base }, build, { kept, moved, follows, corners }) {
  const bones = follows.slice(0, kept.length),
    points = new Float64Array(kept.length * 3),
    home = new Float64Array(points.length);
  for (let i = 0; i < points.length; i++) {
    const from = kept[Math.floor(i / 3)] * 3 + (i % 3);
    points[i] = at[from] + (moved ? moved[i] : 0);
    home[i] = base[from];
  }
  return { at: build.hung(points, bones), base: home, bones, index: corners };
}

export { CLOAKED, cloakBones, coverOf, drawnCloth, finished, gownBones, putOn, thinned, tuck, tucked, uncovered };
