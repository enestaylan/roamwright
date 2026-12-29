/**
 * A garment made on a body of middling build: cut out of the body's own forms (cloth-cut.js), given its room, and hung there until it
 * lies still (cloth-drape.js), first in a few hundred pieces, where it finds its folds, then in as many as are drawn. That is the
 * dear part of dressing anyone, so it is done once for each garment, and garment-fit.js puts it on whoever wears it.
 *
 * @level part
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { armShare, createBuild, downArm, shares } from './body-build.js';
import { hasLegs } from './body-form.js';
import { NEAR_NET, bodyNet } from './body-net.js';
import { cutMesh, meshNormals } from './cloth-cut.js';
import { drape, nearestOf, neighboursOf } from './cloth-drape.js';
import { evenEdges } from './cloth-edges.js';
import { divided } from '../meshes/mesh-divide.js';
import { dressedHull } from './dressed-hull.js';
import { garmentFromText } from './garment-data.js';

/**
 * Metres between the points of a garment: `FINE` of one drawn near, `COARSE` of the one that finds the folds before it, `FAR` of one
 * drawn far off.
 */
const FINE = NEAR_NET, // metres between the points of what is drawn near,
  COARSE = 0.042, //   of what finds the folds,
  FAR = 0.03, //   and of what is drawn far off: round enough at a wrist
  FALLING = 210, // steps the first takes to come to rest, and the second after it
  SETTLING = 36,
  OFF = 0.006, // how far off the body cloth starts
  WAVES = 5, // the folds it is started with: how many run across one another, and how deep
  WAVE_DEEP = 0.0035,
  FOLDS_ROUND = 11, // the folds a gathered cloth hangs in, all round, and how much narrower their ridges are than what lies between
  FOLD_SHARP = 1.4,
  SLEEVE_FROM = 0.14, // how far down the arm it is a limb of its own
  [TRUNK, ARM] = [1, 2], // and the limbs' numbers
  CUFF = { from: 0.545, side: 0.007 }; // from how far down an arm a sleeve drawn near is cut finer, and the longest side of its triangles there (metres): with
//   the common ones a slim wrist's is a ring of six points, whose sides go through the wrist

/**
 * @typedef {object} Cut
 * @property {'body'|'legs'|'gown'|'straight'|'bell'} form - What it is cut out of (body-form.js).
 * @property {function(number, number, number): number} keep - Where there is cloth (cutMesh), on the sculpted body.
 * @property {function(number, number, number): number[]} ease - How much more cloth there is than body there: across it, along it, and
 *   whether it runs along an arm (1) or down (0).
 * @property {function(number, number, number): number} [girt] - How firmly it is bound to the body there.
 * @property {function(number, number, number): number} [held] - How firmly it is held where it is.
 * @property {number} [stiff]
 * @property {number} [thick]
 * @property {number} [room=0.004] - How far clear of what the legs wear it hangs, metres.
 * @property {number} [stands=0.045] - How far off the body it can hold what is worn over it, metres.
 * @property {number} [neat=0] - How evenly its edges run, as a hem sewn double does: how many times they are gone over (cloth-edges.js).
 * @property {{ knees?: number, between?: number }} [strides] - How its skirts go with the legs (garment-finish.js, gownBones).
 * @property {number} [armhole=0.5] - Where its sleeves are sewn on: at how much of the arm's share, 0.5 at the joint and 0.8 two centimetres further out, on the shoulder's end.
 * @property {number} [folds=1] - How deep the folds it starts with are.
 * @property {function(number): number} [gathered] - How deep the folds run that it was sewn in, at a height: of what is thrown over someone.
 */

// Which limb a point of the sculpted body is of: an arm, the rest of it, or the shoulder between them.
function limbOf(x, y, fem) {
  const arm = armShare(x, y, fem);
  return arm === 0 ? TRUNK : arm > 0.95 && downArm(x, y, fem) > SLEEVE_FROM ? ARM : 0;
}
const limbsOf = (at, fem) => Uint8Array.from({ length: at.length / 3 }, (_, i) => limbOf(at[i * 3], at[i * 3 + 1], fem));

/** What goes with every body of one sex: the mesh of its form, what each point follows, its limbs and its neighbours. */
const frames = [null, null];
function frameOf(fem) {
  if (frames[fem]) return frames[fem];
  const net = bodyNet('body', fem, FINE),
    bones = [];
  for (let i = 0; i < net.at.length; i += 3) bones.push(shares(net.at[i], net.at[i + 1], fem, true));
  return (frames[fem] = { net, bones, limb: limbsOf(net.at, fem), ...neighboursOf(net.index, net.at.length / 3) });
}

/** A person to be dressed: their build standing at ease, and their body for cloth to lie on. */
function createWearer(build) {
  const { net, bones, limb, begin, next } = frameOf(build.fem),
    at = build.stood(build.shaped(net.at, true), bones),
    normal = meshNormals(at, net.index);
  return { build, net, bones, at, normal, body: { at, normal, index: net.index, begin, next, limb, off: new Float64Array(at.length / 3) } };
}

// The one of each sex that clothes are hung on: of a middling build.
const middling = [null, null];
/**
 * The body of the middling person of a sex, which a garment is hung on when it is made ahead of time.
 *
 * @param {0 | 1} fem 0 for a man's body, 1 for a woman's.
 * @returns {object} The wearer.
 */
const middle = fem => (middling[fem] ??= createWearer(createBuild({ fem })));

// What is cut out of a body's net, finer toward the ends of long sleeves.
function finerCuffs(cut, fem) {
  const onCuff = i => armShare(cut.at[i], cut.at[i + 1], fem) > 0.95 && downArm(cut.at[i], cut.at[i + 1], fem) > CUFF.from,
    long = (a, b) => Math.hypot(cut.at[a] - cut.at[b], cut.at[a + 1] - cut.at[b + 1], cut.at[a + 2] - cut.at[b + 2]) > CUFF.side,
    edges = Array.from(cut.at, (_, k) => cut.edge[Math.floor(k / 3)]),
    { at, index, more } = divided(cut, [edges], (a, b) => onCuff(a * 3) && onCuff(b * 3) && long(a * 3, b * 3));
  return {
    at: Float64Array.from(at),
    index: Uint32Array.from(index),
    edge: Uint8Array.from({ length: at.length / 3 }, (_, i) => (more[0][i * 3] === 1 ? 1 : 0)), // (between two points of an edge, it is on it)
  };
}

// A garment's pieces at a spacing, where they start: cut, given the person's build and stood at ease; or, of what is thrown over
// them, laid round them as they stand.
function pieces(wearer, cut, spacing, hull, gather) {
  const { build } = wearer,
    whole = cutMesh(bodyNet(cut.form, build.fem, spacing), cut.keep),
    { at: base, index, edge } = spacing === FINE && !hull ? finerCuffs(whole, build.fem) : whole,
    count = base.length / 3,
    sewn = new Float64Array(base.length), // the cloth laid out as it was sewn
    bones = [];
  if (hull) {
    for (let i = 0; i < base.length; i += 3)
      sewn.set(hull.onto([base[i], base[i + 1], base[i + 2]], gather?.(base[i], base[i + 1], base[i + 2])), i);
    return { base, index, edge, sewn, start: Float64Array.from(sewn) };
  }
  sewn.set(build.shaped(base, hasLegs(cut.form)));
  for (let i = 0; i < count; i++) bones.push(shares(base[i * 3], base[i * 3 + 1], build.fem, hasLegs(cut.form)));
  return { base, index, edge, sewn, start: build.stood(sewn, bones) };
}

// How long the thread between two points is: as they lie on the body, and as much longer as the cut has room there.
function threads({ base, sewn }, cut) {
  const count = base.length / 3,
    room = new Float64Array(count * 5);
  for (let i = 0; i < count; i++) {
    const [across, along, arm] = cut.ease(base[i * 3], base[i * 3 + 1], base[i * 3 + 2]),
      s = base[i * 3] < 0 ? -1 : 1;
    room.set([across, along, arm ? s * 0.644 : 0, arm ? -0.765 : 1], i * 5);
  }
  return (a, b) => {
    const [i, j, p, q] = [a * 3, b * 3, a * 5, b * 5],
      dx = sewn[j] - sewn[i],
      dy = sewn[j + 1] - sewn[i + 1],
      dz = sewn[j + 2] - sewn[i + 2],
      down = dx * room[p + 2] + dy * room[p + 3],
      across = Math.max(0, dx * dx + dy * dy + dz * dz - down * down),
      [x, y] = [(room[p] + room[q]) / 2, (room[p + 1] + room[q + 1]) / 2];
    return Math.sqrt(across * x * x + down * down * y * y);
  };
}

const read = (cut, name, { base }) =>
  cut[name] && Float64Array.from({ length: base.length / 3 }, (_, i) => cut[name](base[i * 3], base[i * 3 + 1], base[i * 3 + 2]));

// The slight unevenness it falls into folds from: waves that run round the body, each its own way, drawn from the person's seed.
function unevenness(chance) {
  const waves = Array.from({ length: WAVES }, (_, i) => [5 + i * 3 + 3 * chance(), 9 * (chance() - 0.5), 6.28 * chance()]);
  return (x, y, z) => {
    const round = Math.atan2(z, x);
    let sum = 0;
    for (const [n, lean, phase] of waves) sum += Math.sin(n * round + lean * y + phase);
    return sum;
  };
}

// How far out of what it is thrown over a cloth stands where it was gathered into folds that run down it: from nothing at the lying
// of the shoulders to `cut.gathered` metres at its hem, each fold of its own breadth.
function gathers({ gathered }, seed) {
  if (!gathered) return null;
  const chance = mulberry32(seed ^ 0x51a7),
    [a, b, c] = [chance(), chance(), chance()].map(v => 6.28 * v);
  return (x, y, z) => {
    const turn = Math.atan2(x, z),
      uneven = 0.9 * Math.sin(3 * turn + a) + 0.5 * Math.sin(5 * turn + 2 * y + b);
    return gathered(y) * (0.5 + 0.5 * Math.sin(FOLDS_ROUND * turn + uneven + c)) ** FOLD_SHARP;
  };
}

// Lets a cloth fall against the middling body.
function fall(wearer, cut, made, at, hull, steps) {
  drape({
    at,
    index: made.index,
    rest: threads(made, cut),
    bodies: hull ? [] : [wearer.body],
    hull,
    stiff: cut.stiff,
    thick: cut.thick,
    limbs: hull ? null : limbsOf(made.base, wearer.build.fem),
    girt: read(cut, 'girt', made),
    held: read(cut, 'held', made),
    steps,
  });
}

// A garment that has come to rest, with the point of the body each of its points lies over.
const rested = (wearer, made, at, hull) => ({
  ...made,
  at,
  homes: nearestOf(wearer.body, at, hull ? null : limbsOf(made.base, wearer.build.fem)),
});
/**
 * Someone as what is thrown over them hangs about them.
 * @param {Cut} cut
 * @param {{ at: Float64Array }} wearer Their body, its points standing at ease.
 * @returns {object | null} `dressedHull`'s (dressed-hull.js); null for a cut that is worn on the body itself.
 */
const hullOver = (cut, wearer) => (cut.form === 'bell' ? dressedHull([wearer.at], undefined, true) : null);

/**
 * Hangs a garment on a body of middling build.
 * @param {Cut} cut
 * @param {0|1} fem
 * @param {number} seed - What its folds are drawn from.
 * @returns {{ far: function(): Hung, near: function(): Hung }} In the few hundred pieces of one seen far off, and in as many as are
 *   drawn near.
 * @typedef {object} Hung
 * @property {Float64Array} at - Its points, on that body standing at ease.
 * @property {Float64Array} start - Where they were before it fell.
 * @property {Float64Array} base - The same points on the sculpted body.
 * @property {Uint32Array} index
 * @property {Uint8Array} edge - Which lie along its cut.
 * @property {Uint32Array} homes - The point of the body each lies over.
 */
function hang(cut, fem, seed) {
  const wearer = middle(fem),
    uneven = unevenness(mulberry32(seed)),
    hull = hullOver(cut, wearer),
    gather = gathers(cut, seed),
    coarse = pieces(wearer, cut, COARSE, hull, gather),
    out = meshNormals(coarse.start, coarse.index),
    at = Float64Array.from(coarse.start);
  for (let i = 0; i < at.length; i += 3) {
    const k = OFF + (cut.folds ?? 1) * WAVE_DEEP * uneven(at[i], at[i + 1], at[i + 2]);
    for (let c = 0; c < 3; c++) at[i + c] += out[i + c] * k;
  }
  fall(wearer, cut, coarse, at, hull, FALLING);
  return {
    far() {
      if (hull) return rested(wearer, coarse, at, hull);
      const made = pieces(wearer, cut, FAR, hull, gather),
        settled = carried(coarse, at, made, limbsOf(made.base, fem));
      if (cut.neat) evenEdges(settled, made, cut.neat);
      return rested(wearer, made, settled, hull);
    },
    near() {
      const made = pieces(wearer, cut, FINE, hull, gather),
        settled = carried(coarse, at, made, limbsOf(made.base, fem));
      fall(wearer, cut, made, settled, hull, SETTLING);
      if (cut.neat) evenEdges(settled, made, cut.neat);
      return rested(wearer, made, settled, hull);
    },
  };
}

/**
 * A garment hung ahead of time (garment-data.js) and written down as `text`: hang's `far` or `near`, or null if it is of another cut.
 *
 * @param {0 | 1} fem 0 for a man's body, 1 for a woman's.
 * @param {number} seed What it was hung from (`hang`), which its folds are drawn from.
 */
function hungFrom(text, cut, fem, far, seed) {
  const wearer = middle(fem),
    hull = hullOver(cut, wearer),
    made = pieces(wearer, cut, far ? (hull ? COARSE : FAR) : FINE, hull, gathers(cut, seed)),
    at = garmentFromText(text, made);
  return at && rested(wearer, made, at, hull);
}

// The finer pieces moved as the coarse ones about them were. On an arm (`limbs`) none goes further in than it began: round a wrist the coarse
// cloth is a few points that fall flat through it, and what lay behind the arm would come to rest before it, a cuff open to the wrist.
function carried(coarse, at, fine, limbs) {
  const { base, start, index } = coarse,
    near = nearestOf({ at: base }, fine.base),
    about = Array.from({ length: base.length / 3 }, () => []),
    outward = meshNormals(fine.start, fine.index),
    went = [0, 0, 0],
    out = Float64Array.from(fine.start);
  for (let t = 0; t < index.length; t++) about[index[t]].push(t - (t % 3));
  for (let i = 0; i < near.length; i++) {
    const [x, y, z] = [fine.base[i * 3], fine.base[i * 3 + 1], fine.base[i * 3 + 2]];
    let best = Infinity,
      corners = 0,
      [shareA, shareB, shareC] = [1, 0, 0];
    for (const t of about[near[i]]) {
      const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3],
        sideB = [base[b] - base[a], base[b + 1] - base[a + 1], base[b + 2] - base[a + 2]],
        sideC = [base[c] - base[a], base[c + 1] - base[a + 1], base[c + 2] - base[a + 2]],
        fromA = [x - base[a], y - base[a + 1], z - base[a + 2]],
        dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2],
        [ee, ef, ff, ge, gf] = [dot(sideB, sideB), dot(sideB, sideC), dot(sideC, sideC), dot(fromA, sideB), dot(fromA, sideC)],
        det = ee * ff - ef * ef || 1;
      let alongB = (ge * ff - gf * ef) / det,
        alongC = (gf * ee - ge * ef) / det;
      alongB = Math.min(1.2, Math.max(-0.2, alongB));
      alongC = Math.min(1.2 - alongB, Math.max(-0.2, alongC));
      const d = Math.hypot(
        fromA[0] - alongB * sideB[0] - alongC * sideC[0],
        fromA[1] - alongB * sideB[1] - alongC * sideC[1],
        fromA[2] - alongB * sideB[2] - alongC * sideC[2],
      );
      if (d < best) {
        best = d;
        corners = t;
        [shareA, shareB, shareC] = [1 - alongB - alongC, alongB, alongC];
      }
    }
    const [a, b, c] = [index[corners] * 3, index[corners + 1] * 3, index[corners + 2] * 3];
    for (let k = 0; k < 3; k++)
      went[k] = shareA * (at[a + k] - start[a + k]) + shareB * (at[b + k] - start[b + k]) + shareC * (at[c + k] - start[c + k]);
    const inward =
      limbs[i] === ARM ? Math.min(0, went[0] * outward[i * 3] + went[1] * outward[i * 3 + 1] + went[2] * outward[i * 3 + 2]) : 0;
    for (let k = 0; k < 3; k++) out[i * 3 + k] += went[k] - inward * outward[i * 3 + k];
  }
  return out;
}

export { COARSE, FAR, FINE, createWearer, hang, hullOver, hungFrom, middle };
