/**
 * A beard that has a form of its own, and a moustache: what person-hair.js grows for a beard whose row in hair-cuts.js says its `shape`, and for a look with
 * a `moustache`. A short beard is hair of one length and lies as it grows; a long one is combed, and is known by its outline. So here every lock
 * knows where in that outline it ends, and is drawn there from its root in one sweep: down the cheek, over the jaw, forward from the chin and
 * down. The locks lie in layers of all lengths, wind together a little, and dry out toward their ends.
 *
 * Millimetres of the sculpted head, as head-form.js. Plain numbers, so that a worker can grow it.
 *
 * ```js
 * import { beardOutline } from 'roamwright/geometry/people/facial-hair.js';
 * import { createHair } from 'roamwright/rendering/people/hair.js';
 *
 * createHair({ cut: 'short', beardCut: 'broad', moustacheCut: 'handlebar', beardLength: 0.8 }); // as broad as the jaw, its moustache turned up
 * createHair({ cut: 'none', beardCut: 'pointed', moustacheCut: 'thin' }); // drawn to a point under a line of a moustache
 * createHair({ cut: 'short', beardCut: 'none', moustacheCut: { long: 30, over: 12, full: 9, sweep: -8 } }); // a heavy moustache alone
 * // a spade of one's own: short at the cheeks, long on the chin, cut nearly straight below
 * const shape = { cheek: 6, jaw: 40, narrow: 0.8, round: 4 };
 * createHair({ beardCut: { parts: {}, long: 90, full: 10, bend: 0.75, lift: 0.7, shape } });
 * beardOutline(90, shape).low; // how far under the eyes it ends (millimetres), for a chain or a collar worn below it
 * ```
 *
 * @level part
 * @need a long beard with an outline, or a moustache
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { unitInPlace } from '../../math/numbers/vectors.js';
import { CHEST, HEAD_BONES } from '../bodies/figure-bones.js';
import { beard } from './hair-cuts.js';
import { moustacheOf } from './hair-choice.js';
import { LIE, SEEDS, STRAND, drawLock, hiddenIn, manyOf } from './hair-ribbon.js';
import { nextColour, rootsOver, withNeck } from './hair-roots.js';
import { headNear } from './head-near.js';
import { jawShare } from './person-head.js';

const CHIN = -118, // the underside of the chin,
  JAW = -92, //   the height the edge of the jaw runs at beside it,
  FRONT = 88, //   and how far forward the chin stands
  HALF = 58, // half the breadth between the angles of the jaw, over which a beard is as broad as the face
  BEHIND = [-4, 54], // from how far back on the jaw a lock belongs to the side of the beard, to where it belongs to its front
  BESIDE_EAR = [30, 2], // and to what hangs before the ear, where one sees it from behind (BeardShape, `behind`),
  LONG_AT = -94, // the height at which the hair has the length of the beard and no longer that of the cheek
  UNDER_LIP = 16, // and how much lower that is before the chin
  STEPS = 17, // millimetres of a lock to each of its points
  LOWER = [-125, -200], // below which heights a beard begins to stay behind when the head turns, for it lies on the chest
  TANGLE = [0.071, 0.053, 0.059], // how near each other (radians to a millimetre) locks spring that wind together
  CLOSER = 3, // how many times as many of the short fine hairs of the cheek there may be as locks of the beard,
  FINE = 0.22, //   and how broad each is, of a lock's breadth
  BURNS = 130, // and how many such hairs stand on a square centimetre before the ear, where they are drawn one by one,
  CLIPPED_WIDE = [0.07, 0.13], //   and half the breadth of each
  GLEAM = [0.075, 0.072, 0.08], // what a hair that catches the light has over its own colour (linear)
  BACK = 13, // how far back each piece of a moustache's hair may go at most: past the side of the face there is no skin to lie on
  UNDER = { deep: 0.55, reach: 13 }, // the shade a long moustache throws on the beard: how deep, and how far down (millimetres)
  THINLY = 1.9, // how much less deep a moustache is than a beard: fewer of its hairs are hidden by others,
  HIDDEN = 0.5, // how deep in a beard a ribbon lies that others hide, which bends at half as many points
  SHEET = 7, // the length from which on several locks may be drawn as one ribbon (millimetres): shorter ones thin out one by one
  FEW = 2, // for how many locks a ribbon of a moustache stands at most: seen from so near, broader ones lie on the lip like bands
  WITH_SKIN = 0.5, // how much of what the skin under it moves more than its neighbours a moustache moves along with it
  LONG = 45, // from this length on the hairs of a moustache bend at more points (millimetres)
  STRAY = { over: 1.2, wide: [0.03, 0.055], curl: 2.1 }; // how much further than a lock a single hair out of its place goes astray, and half its breadth

/**
 * The form of a long beard, in millimetres on a grown head.
 * @typedef {object} BeardShape
 * @property {number} [cheek=13] How long the hair is on the cheek.
 * @property {number} [cheeks=1] How closely it stands there, of the beard's own thickness: well under 1 the skin shows through.
 * @property {number} [begins=-34] The height, under the pupils, at which it begins to grow long: near -34 it is full from the cheek down, near -75 its mass begins at the jaw.
 * @property {number} [jaw=44] How far it hangs below the edge of the jaw at the sides.
 * @property {number} [swell=1.1] How broad it is below the jaw, of the breadth of the jaw.
 * @property {number} [narrow=0.62] How broad its end is, of the breadth of the jaw.
 * @property {number} [round=2.6] How broad and flat its end is: 1 a point, 2 round, 4 cut nearly straight.
 * @property {number} [forward=16] How far it goes forward of the chin before it falls.
 * @property {number} [tuck=0.35] How far its end goes back to the chest again, of `forward`.
 * @property {number[]} [behind] What grows before the ear, seen from behind: how broad it hangs, of the breadth it springs at, and how far below the edge of the jaw. Without it
 *   it goes with `swell` and `jaw`; near `[0.95, 25]` it closes on the neck.
 * @property {number} [soft=0] How unevenly long its hairs are, 0 to 1: at 0 most end at its outline, near 1 it thins out toward a soft round end.
 * @property {number} [deep=52] How thick it is from front to back.
 * @property {number} [dense=1] How closely its locks stand.
 * @property {number} [wave=1] How far they wind.
 * @property {number} [dry=1] How far their ends go astray from each other, and how many of them open: near 0 it is groomed, and its tips close to one line.
 * @property {number} [fluff=0] How far fine hairs stand out beside the corners of the jaw (millimetres).
 * @property {number} [strays=220] Single hairs that stand off its edge.
 * @property {number} [gleam=0.3] The share of its hairs and locks that catch the light, and part the dark of the rest.
 * @property {number} [bands=0] How much lighter than the rest the broad soft bands are that lie down a combed beard.
 * @property {{ colour: number[], share: number }} [cast] A second colour (linear) that shows where it is thin and light comes through, at the cheeks, and how much of it.
 */
const SHAPE = {
  cheek: 13,
  cheeks: 1,
  begins: -34,
  jaw: 44,
  swell: 1.1,
  narrow: 0.62,
  round: 2.6,
  forward: 16,
  tuck: 0.35,
  deep: 52,
  dense: 1,
  wave: 1,
  dry: 1,
  strays: 220,
  gleam: 0.3,
  bands: 0,
  soft: 0,
};

/**
 * The outline of a beard: where a lock ends that springs from a place of the sculpted head.
 *
 * @param {number} long How far it falls below the chin.
 * @param {BeardShape} [own]
 * @returns {{ endOf: (root: number[], deep: number, out: number[]) => number[], frontAt: (y: number) => number, halfAt: (y: number) => number, low: number }} `endOf`
 *   by the root and by how deep within the beard the lock lies (0 to 1); `frontAt` how far forward its front stands at a height, `halfAt` half its breadth there.
 */
function beardOutline(long, own = {}) {
  const { jaw, swell, narrow, round, forward, tuck, deep, behind = null } = { ...SHAPE, ...own },
    low = CHIN - long,
    halfAt = y => HALF * lerp(swell, narrow, sstep(lerp(JAW, low, 0.12), lerp(JAW, low, 0.92), y)),
    // it leaves the chin forward and then hangs; what hangs low goes back a little to the chest
    frontAt = y => {
      const fallen = clamp((JAW - y) / (JAW - low), 0, 1);
      return FRONT + 9 + forward * sstep(0, 0.42, fallen) - tuck * forward * sstep(0.5, 1, fallen);
    };
  return {
    low,
    halfAt,
    frontAt,
    endOf([x, y, z], within, out) {
      const side = x < 0 ? -1 : 1,
        across = Math.min(1, Math.abs(x) / HALF),
        front = sstep(BEHIND[0], BEHIND[1], z),
        back = behind ? sstep(BESIDE_EAR[0], BESIDE_EAR[1], z) : 0,
        up = clamp(Math.max(across ** round, (1 - front) ** 2.2), 0, 1),
        // its end is round from front to back as well: neither its face nor its back hangs as low as its middle
        rolled = 0.36 * long * Math.abs(2 * within - 0.9) ** 3;
      out[1] = lerp(low, JAW - (back ? lerp(jaw, behind[1], back) : jaw), up) + rolled * (1 - up);
      out[0] =
        side *
        lerp(
          across * halfAt(out[1]),
          Math.abs(x) * (back ? lerp(1 + 0.6 * (swell - 1), behind[0], back) : 1 + 0.6 * (swell - 1)) + 3,
          (1 - front) * 0.6,
        );
      const rounded = frontAt(out[1]) - 0.42 * HALF * (out[0] / HALF) ** 2 - within * deep;
      out[2] = lerp(Math.min(z + 12, rounded), rounded, front);
      return out;
    },
  };
}

// Which hairs lie in a band that catches the light, 0 to 1: they spring side by side, about a finger's breadth of them.
const bandAt = ([x, , z]) => (0.5 + 0.5 * Math.sin(x * 0.17 + z * 0.06 + 0.8)) * (0.6 + 0.4 * Math.sin(x * 0.53 - z * 0.11 + 2));

const _n = [0, 0, 0],
  _end = [0, 0, 0];
// Moves a point out of the skin, to at least so far off it.
function offSkin(p, least) {
  const deep = least - headNear.distance(p[0], p[1], p[2]);
  if (deep <= 0) return;
  headNear.gradient(p[0], p[1], p[2], _n);
  for (let k = 0; k < 3; k++) p[k] += _n[k] * deep;
}

// Which way a point of a beard faces: off the skin at its root, further down out from the beard's own middle.
function facingOf(p, t, first, deep, frontAt) {
  const out = unitInPlace([p[0] * 0.9, -4, p[2] - (frontAt(p[1]) - deep * 0.62)]),
    free = sstep(0.05, 0.5, t);
  return unitInPlace(out.map((v, k) => lerp(first[k], v, free)));
}

// The path of one lock: `reach` of the way from its root to its end, in one sweep.
function layBeard(root, end, { reach, lift, off, flat, segments, wind, phases, stray, over, deep, frontAt }) {
  const first = headNear.gradient(root[0], root[1], root[2], [0, 0, 0]).slice(),
    far = Math.hypot(...end.map((v, k) => v - root[k])),
    // a short hair of the cheek lies down along it and back toward the ear
    leaves = [first[0] * lift + 0.1 * Math.sign(root[0]) * (1 - flat), first[1] * lift - 0.75, first[2] * lift + lerp(0.12, -0.42, flat)],
    arrives = [0, -1, -0.06],
    points = [root.slice()],
    outs = [first];
  for (let i = 1; i <= segments; i++) {
    const t = (i / segments) * reach,
      [t2, t3] = [t * t, t * t * t],
      [a, b, c, d] = [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, -2 * t3 + 3 * t2, t3 - t2],
      p = [0, 1, 2].map(k => a * root[k] + b * far * 0.8 * leaves[k] + c * end[k] + d * far * 0.7 * arrives[k]),
      gone = (t * far) / 100,
      own = sstep(0, 0.35, t);
    for (let k = 0; k < 3; k++) p[k] += own * (wind * Math.sin(phases[k] + gone * (8.6 + 1.7 * k)) + stray[k] * t2);
    offSkin(p, LIE + off * Math.min(1, t * 2.4));
    over?.(p, 4 + off * 0.4);
    points.push(p);
  }
  // where it was moved out of the skin or off a shoulder it bends in one sweep, and does not break
  for (let i = 1; i < segments; i++)
    for (let k = 0; k < 3; k++) points[i][k] = lerp(points[i][k], (points[i - 1][k] + points[i + 1][k]) / 2, 0.55);
  for (let i = 1; i <= segments; i++) outs.push(facingOf(points[i], (i / segments) * reach, first, deep, frontAt));
  return { points, outs };
}

// What a beard goes with: the jaw at its root, the head, and where it hangs low the chest it lies on.
const beardBones = (root, jaw) => (t, p, held) => {
  const lies = 0.55 * sstep(LOWER[0], LOWER[1], p[1]);
  if (lies > 0.01) held.push(CHEST, lies);
  if (jaw > 0.01) held.push(HEAD_BONES.jaw, jaw * (1 - lies));
  withNeck(root, held, (1 - jaw) * (1 - lies));
};

/**
 * How much of a beard's shade the skin has at a place: under sparse cheeks it is as light as they are.
 *
 * @param {{ shape?: BeardShape }} kind A row like those of `BEARDS`.
 * @param {number} x The place, millimetres; `y` and `z` likewise.
 * @param {number} y
 * @param {number} z
 * @returns {number} 0 to 1.
 */
const stubbled = ({ shape }, x, y, z) =>
  shape?.cheeks < 1 ? lerp(1, shape.cheeks, sstep(LONG_AT, shape.begins ?? SHAPE.begins, y) * besideMouth(x, y, z)) : 1;
// The cheeks, and not what grows about the mouth.
const besideMouth = (x, y, z) => 1 - 0.55 * sstep(44, 30, Math.abs(x)) * sstep(54, 68, z);

/**
 * Grows a beard with a form of its own.
 *
 * @param {object} grown What it goes into (person-hair.js, growPersonHair).
 * @param {() => number} grown.chance Its chances, 0 to 1 each.
 * @param {object} head The person's near head: its `mesh`.
 * @param {import('./person-hair.js').HairLook} look
 * @param {object} kind A row like those of `BEARDS`, with its `shape`.
 */
function growShapedBeard(grown, head, look, kind) {
  const { chance, share = 1 } = grown,
    shape = { ...SHAPE, ...kind.shape },
    long = kind.long * (look.beardLength ?? 1),
    outline = beardOutline(long, shape),
    parts = look.moustache ? { ...kind.parts, lip: 0 } : kind.parts,
    // (what springs beside the mouth just under a moustache is hidden by it, and a smile would carry it up beside the nose)
    zone = (x, y, z) =>
      look.moustache && z > 58 && Math.abs(x) < 46 && (y > -72 || grown.warp([x, y, z], _end)[1] > -64) ? 0 : beard(x, y, z, parts),
    colour = look.beardColour ?? look.colour,
    ribbon = grown.solid ? 1 : (look.ribbon ?? 1),
    more = grown.solid ? {} : { over: look.over },
    shaded = shadeUnder(look),
    one = (root, thick, single) => {
      const ax = Math.abs(root[0]),
        // what springs from under the jaw is the beard's back, what springs from the cheek its front
        within = clamp(0.62 * sstep(-88, -128, root[1]) + 0.35 * chance() + (single ? -0.18 : 0), single ? -0.2 : 0, 1),
        layer = 1 - within,
        end = outline.endOf(root, within, _end).slice(),
        whole = Math.hypot(...end.map((v, k) => v - root[k])),
        // under the lip it is short too, and the mass comes from beneath the chin
        grownOut = sstep(shape.begins, LONG_AT - UNDER_LIP * sstep(50, 74, root[2]), root[1] - 0.25 * Math.max(0, 40 - root[2])),
        full =
          lerp(shape.cheek * lerp(0.75, 1.25, chance()), whole * (1 - 0.5 * chance() ** lerp(2.8, 1.1, shape.soft)), grownOut) *
          lerp(0.4, 1, Math.min(1, thick * 1.5)),
        reach = clamp(full / Math.max(1, whole), 0.03, single ? 1.03 : 1.02),
        clipped = grownOut < 0.02 && ribbon > 1 && root[1] > -62, // the short hair before the ear, seen hair by hair
        many = !single && !clipped && reach * whole > SHEET ? manyOf(ribbon, thick * lerp(1.6, 1, grownOut)) : 1;
      if ((many > 1 && chance() > 1 / many) || (!single && !clipped && hiddenIn(ribbon, layer, chance))) return;
      const astray = shape.dry * (single ? STRAY.over : 1) * lerp(2, 13, reach),
        fluffed = single && shape.fluff ? Math.sign(root[0]) * shape.fluff * chance() ** 1.6 * sstep(34, 52, ax) : 0,
        together = (Math.sin(root[0] * TANGLE[0] + root[2] * TANGLE[1]) + Math.sin(root[1] * TANGLE[2] * 1.7 + root[0] * 0.13)) * 1.7,
        path = layBeard(root, end, {
          ...more,
          reach,
          lift: kind.lift * lerp(0.6, 1.2, chance()) * lerp(0.7, 1, grownOut),
          flat: 0.35 * (1 - grownOut),
          off: kind.full * lerp(0.1, 1, grownOut) * lerp(0.12, 1, layer) * lerp(0.25, 1, thick) * (single ? 1.25 : 1),
          segments: clipped
            ? 2
            : clamp(
                Math.ceil((reach * whole) / (STEPS * (many > 1 ? (layer < HIDDEN ? 2.4 : 1.6) : 1))) + 2,
                ribbon > 1 ? 2 : 3,
                single ? 13 : 9,
              ),
          wind: (single ? STRAY.curl : 1) * shape.wave * lerp(0.4, 2.6, reach) * lerp(0.6, 1.4, chance()),
          phases: [0, 1, 2].map(k => together + k * 2.1 + (chance() - 0.5) * 2.2),
          stray: [0, 1, 2].map(k => (chance() - 0.5) * 2 * astray * (k === 1 ? 0.3 : 1) + (k ? 0 : fluffed)),
          deep: shape.deep,
          frontAt: outline.frontAt,
        }),
        jaw = jawShare(ax, root[1], root[2]),
        thin = shape.cast ? shape.cast.share * (1 - 0.75 * grownOut) * lerp(1, 0.4, thick) : 0,
        own = thin
          ? colour.map((v, k) => lerp(v, shape.cast.colour[k], thin * lerp(0.4, 1.3, chance())))
          : single && chance() < shape.gleam
            ? colour.map((v, k) => v + GLEAM[k])
            : colour;
      grown.before.add(grown.mesh.corners.length);
      drawLock(grown, path, {
        wide: clipped
          ? lerp(...CLIPPED_WIDE, chance())
          : single
            ? lerp(...STRAY.wide, chance())
            : lerp(0.55, 1.25, chance()) * lerp(FINE, 1, grownOut) * lerp(0.2, 1, Math.min(1, thick * 1.3)),
        colour: single || typeof look.grey === 'object' ? own : nextColour(own, look.grey, chance),
        // a few locks turn to the light, or the whole would be one dark cloth
        tone:
          (1 + (lerp(0.8, 1.2, chance()) - 1) / many) * (1 + shape.bands * bandAt(root)) +
          (chance() < shape.gleam ? 4.5 * chance() ** 2 * layer : 0),
        turn: (chance() - 0.5) * 1.1,
        seed: Math.floor(chance() * SEEDS),
        many,
        kind: single || clipped ? STRAND.single : reach * whole > 45 && chance() < 1 - 0.5 * shape.dry ? STRAND.heavy : STRAND.lock,
        bones: beardBones(root, jaw),
        shade: single
          ? () => 0.95
          : t => lerp(0.5, 1, layer) * lerp(0.6, 1, Math.min(1, t * 1.6)) * shaded(path.points[Math.round(t * (path.points.length - 1))]),
        taper: lerp(0.45, 0.72, Math.min(1, shape.dry + shape.soft)),
      });
    };
  if (ribbon > 1) {
    const before = (x, y, z) => (y > -62 ? zone(x, y, z) : 0);
    for (const { root, thick } of rootsOver(head, before, BURNS * share, chance)) if (chance() < thick) one(root, thick, false);
  }
  for (const { root, thick } of rootsOver(head, zone, 22 * CLOSER * shape.dense * share, chance)) {
    if (ribbon > 1 && root[1] > -62) continue;
    const cheek = sstep(LONG_AT, shape.begins, root[1]) * besideMouth(...root);
    if (chance() < thick * lerp(2.2 / CLOSER, 1.6, cheek) * lerp(1, shape.cheeks, cheek)) one(root, thick, false);
  }
  if (grown.solid) return;
  let left = shape.strays;
  for (const { root, thick } of rootsOver(head, zone, shape.strays / 110, chance, 1)) {
    if (!left--) break;
    if (root[1] < -30) one(root, Math.max(thick, 0.5), true);
  }
}

// The line a moustache is combed along, on one side: across and up, from under the nose to its end.
const COMBED = [
  [1, -56.5],
  [10, -64],
  [25, -69.5],
  [37, -74],
  [48, -72.5],
];
/**
 * A moustache, in millimetres on a grown head.
 * @typedef {object} Moustache
 * @property {number} [long=26] How long its hairs are.
 * @property {number} [wide=1] How far out its ends reach, of the common one's 47 mm.
 * @property {number} [sweep=0] How far its ends rise (less than 0: hang).
 * @property {number} [tips=0] How far their last part turns up again.
 * @property {number} [over=7] How far it hangs over the lip.
 * @property {number} [full=8] How far it stands off the lip.
 * @property {number} [out=6] How far its ends stand off the cheek.
 * @property {number} [parted=1] How bare it is in the middle under the nose, 0 to 1.
 * @property {number} [gathers=0.55] How closely it draws together to its ends, 0 to 1.
 * @property {number} [falls=0] The share of its hairs that turn down beside the mouth and go over into the beard.
 * @property {number} [wisps=0] The share of the hairs of its ends that stand out loose past the corners of the mouth.
 * @property {number} [dense=1] How closely its hairs stand.
 */
const WORN = { long: 26, wide: 1, sweep: 0, tips: 0, over: 7, full: 8, out: 6, parted: 1, gathers: 0.55, falls: 0, wisps: 0, dense: 1 };

// The place on that line at a share of the way out, past its end straight on.
function combedAt(line, s, out) {
  const at = clamp(s, 0, 1) * (line.length - 1),
    i = Math.min(line.length - 2, Math.floor(at)),
    f = at - i,
    p = k => line[clamp(k, 0, line.length - 1)];
  for (let k = 0; k < 2; k++) {
    const [a, b, c, d] = [p(i - 1)[k], p(i)[k], p(i + 1)[k], p(i + 2)[k]];
    out[k] = b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
    if (s > 1) out[k] += (s - 1) * (line.length - 1) * (line[line.length - 1][k] - line[line.length - 2][k]);
  }
  return out;
}

// How far forward the face of a beard with a form of its own stands at a place, which a long moustache lies on; none for another.
function faceOf(look, kind) {
  if (!kind?.shape) return () => -Infinity;
  const { frontAt } = beardOutline(kind.long * (look.beardLength ?? 1), kind.shape);
  return (x, y) => (y > -84 ? -Infinity : frontAt(y) - 0.42 * HALF * (x / HALF) ** 2);
}

// Before the face, where a place across and up lies so far off its skin.
function before(x, y, off) {
  let z = 128;
  for (let k = 0; k < 24; k++) z -= Math.max(-6, headNear.distance(x, y, z) - off) * 0.85;
  return z;
}

// The line a moustache is worn along, on one side.
const lineOf = ({ wide, sweep, tips, over }) =>
  COMBED.map(([x, y], i) => [
    x <= 13 ? x : 13 + (x - 13) * wide,
    y + sweep * [0, 0, 0.1, 0.45, 1][i] + (i === COMBED.length - 1 ? tips : 0) - (i === 0 ? 0 : 0.18 * over),
  ]);

// How open to the light a place of a beard is that a long moustache lies over: less in a narrow band close below it, 0 to 1.
function shadeUnder(look) {
  const worn = look.moustache && moustacheOf(look);
  if (!((worn?.long ?? 0) > LONG)) return () => 1;
  const line = lineOf({ ...WORN, ...worn });
  return ([x, y, z]) => {
    const ax = Math.abs(x),
      i = line.findIndex(([far]) => far > ax);
    if (i < 1 || z < 20) return 1;
    const [a, b] = [line[i - 1], line[i]],
      below = lerp(a[1], b[1], (ax - a[0]) / (b[0] - a[0])) - y;
    return 1 - UNDER.deep * sstep(-2, 3, below) * sstep(UNDER.reach, 4, below);
  };
}

/*
 * How a moustache goes with the face it is worn on. A smile draws the skin up steeply at the corners of the mouth and hardly beside them; hair that is combed out over them does not
 * fold with it, but rises in one sweep from under the nose to its ends.
 */
function sweptWarp(warp, line) {
  const moved = line.map(([x, y]) => {
      const skin = [x, y, before(x, y, LIE)];
      return warp(skin, [0, 0, 0]).map((v, k) => v - skin[k]);
    }),
    [first, last] = [moved[0], moved[moved.length - 1]],
    far = line[line.length - 1][0];
  return (place, out) => {
    warp(place, out);
    const ax = Math.abs(place[0]),
      side = place[0] < 0 ? -1 : 1,
      s = clamp((ax - line[0][0]) / (far - line[0][0]), 0, 1),
      i = clamp(line.findIndex(([x]) => x > ax) - 1, 0, line.length - 2),
      f = clamp((ax - line[i][0]) / (line[i + 1][0] - line[i][0]), 0, 1),
      even = k => lerp(first[k], last[k], s) + WITH_SKIN * (lerp(moved[i][k], moved[i + 1][k], f) - lerp(first[k], last[k], s));
    out[0] = place[0] + side * even(0) * sstep(0, 12, ax);
    out[1] = place[1] + even(1);
    out[2] = Math.max(out[2], place[2] + even(2));
    return out;
  };
}

/**
 * Grows a moustache.
 *
 * @param {object} grown What it goes into.
 * @param {() => number} grown.chance Its chances, 0 to 1 each.
 * @param {object} head The person's near head.
 * @param {import('./person-hair.js').HairLook} look
 * @param {Moustache} kind A row like those of `MOUSTACHES` (hair-cuts.js).
 * @param {object | null} [over=null] The row of the beard it is worn over.
 */
function growMoustache(grown, head, look, kind, over = null) {
  const { chance, share = 1 } = grown,
    own = { ...WORN, ...kind },
    line = lineOf(own),
    laid = { ...grown, warp: sweptWarp(grown.warp, line) },
    zone = (x, y, z) => beard(x, y, z, { cheek: 0, lip: 1, chin: 0 }) * lerp(1, sstep(0.4, 3.2, Math.abs(x)), own.parted),
    length = own.long * (look.beardLength && !look.beard ? look.beardLength : 1),
    run = line.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) : 0), 0),
    colour = look.moustacheColour ?? look.beardColour ?? look.colour,
    ribbon = grown.solid ? 1 : Math.min(FEW, look.ribbon ?? 1),
    face = faceOf(look, over),
    _c = [0, 0];
  for (const { root, thick } of rootsOver(head, zone, 105 * own.dense * share, chance)) {
    if (chance() > thick * 2.2) continue;
    const many = manyOf(ribbon, thick * sstep(2, 11, Math.abs(root[0])));
    if (many > 1 && chance() > 1 / many) continue;
    const side = root[0] < 0 ? -1 : 1,
      ax = Math.abs(root[0]),
      from = clamp((ax - line[0][0]) / (line[line.length - 1][0] - line[0][0]), 0, 1),
      layer = chance(),
      single = !grown.solid && chance() < 0.1,
      middle = sstep(9, 2, ax), // right under the nose they fall straight over the lip
      goes = (length * lerp(1, 0.2, middle) * lerp(0.65, 1.1, chance()) * lerp(0.55, 1, thick) * lerp(0.6, 1, sstep(0, 0.2, from))) / run,
      far = Math.min(from + goes, 1 + 0.1 * chance()),
      segments = length > LONG && (ribbon === 1 || layer > HIDDEN) ? 8 : 5,
      hangs = own.over * lerp(lerp(0.2, 0.75, middle * (1 - own.parted)), 1, chance()) * sstep(-52, -60, root[1]);
    if (hiddenIn(ribbon, layer * THINLY, chance)) continue;
    const points = [root.slice()],
      outs = [headNear.gradient(...root, [0, 0, 0]).slice()],
      [x0, y0] = combedAt(line, from, _c),
      beside = [ax - x0, root[1] - y0],
      astray = (chance() - 0.5) * (single ? 9 : 3) * lerp(1, 0.2, sstep(0.7, 0.95, own.gathers)),
      wisp = own.wisps && from > 0.42 && chance() < own.wisps ? lerp(0.12, 0.42, chance()) : 0,
      down = own.falls && !wisp && chance() < own.falls ? lerp(12, 46, chance()) : 0;
    for (let i = 1; i <= segments; i++) {
      const t = i / segments,
        gone = lerp(from, far + wisp, t),
        [x, y] = combedAt(line, gone, _c),
        stays = 1 - own.gathers * sstep(0, 1, t) * lerp(0.5, 1, gone),
        px = side * (x + beside[0] * stays),
        py =
          y +
          beside[1] * stays -
          hangs * Math.sin(Math.min(1, t * 1.3) * Math.PI * 0.62) * (1 - 0.85 * sstep(0.12, 0.5, gone)) +
          astray * t * t -
          down * sstep(0.45, 1.15, gone) * t,
        off =
          LIE +
          Math.min(1, t * 2.2) *
            (own.full * lerp(0.15, 1, layer) * lerp(1, 0.6, gone) + own.out * sstep(0.62, 1, gone) * lerp(0.7, 1.2, layer)),
        pz = Math.max(before(px, py, off), face(px, py) + off * sstep(-84, -96, py), points[i - 1][2] - BACK);
      points.push([px, py, pz]);
      headNear.gradient(px, py, pz, _n);
      outs.push(unitInPlace([_n[0], _n[1] + 0.35 * (layer - 0.3), _n[2]]));
    }
    grown.before.add(grown.mesh.corners.length);
    const jaw = 0.12 * sstep(24, 46, Math.abs(points[segments][0]));
    drawLock(
      laid,
      { points, outs },
      {
        many: single ? 1 : many,
        wide: single ? 0.06 : lerp(0.45, 0.95, chance()) * lerp(0.3, 1, Math.min(1, thick * 1.4)),
        colour: single || typeof look.grey === 'object' ? colour : nextColour(colour, look.grey, chance),
        tone: 1 + (lerp(0.82, 1.25, chance()) - 1) / (single ? 1 : many), // (a broad ribbon of one tone would be seen as one)
        turn: (chance() - 0.5) * 0.9,
        seed: Math.floor(chance() * SEEDS),
        kind: single ? STRAND.single : STRAND.lock,
        bones: (t, p, held) => {
          const corner = 0.5 * sstep(14, 26, ax);
          if (corner > 0.02) held.push(HEAD_BONES.corner[side < 0 ? 0 : 1], corner);
          if (jaw * t > 0.01) held.push(HEAD_BONES.jaw, jaw * t);
          withNeck(root, held, 1 - corner);
        },
        shade: t => lerp(0.45, 1, layer) * lerp(0.55, 1, Math.min(1, t * 1.8)),
        taper: 0.7,
      },
    );
  }
}

export { beardOutline, growMoustache, growShapedBeard, stubbled };
