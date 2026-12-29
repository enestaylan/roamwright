/**
 * A beard that has a form of its own: what person-hair.js grows for a beard whose row in hair-cuts.js says its `shape`.
 * A short beard is hair of one length and lies as it grows; a long one is combed, and is known by its outline (beard-outline.js). So here every lock
 * knows where in that outline it ends, and is drawn there from its root in one sweep: down the cheek, over the jaw, forward from the chin and
 * down. The locks lie in layers of all lengths, wind together a little, and dry out toward their ends.
 *
 * Millimetres of the sculpted head, as head-form.js. Plain numbers, so that a worker can grow it.
 *
 * ```js
 * import { createHair } from 'roamwright/rendering/people/hair.js';
 *
 * createHair({ cut: 'short', beardCut: 'broad', moustacheCut: 'handlebar', beardLength: 0.8 }); // as broad as the jaw, its moustache turned up
 * createHair({ cut: 'none', beardCut: 'pointed', moustacheCut: 'thin' }); // drawn to a point under a line of a moustache
 * // a spade of one's own: short at the cheeks, long on the chin, cut nearly straight below
 * const shape = { cheek: 6, jaw: 40, narrow: 0.8, round: 4 };
 * createHair({ beardCut: { parts: {}, long: 90, full: 10, bend: 0.75, lift: 0.7, shape } });
 * ```
 *
 * @level part
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { unitInPlace } from '../../math/numbers/vectors.js';
import { CHEST, HEAD_BONES } from '../bodies/figure-bones.js';
import { HALF, SHAPE, beardOutline } from './beard-outline.js';
import { beard } from './hair-cuts.js';
import { LIE, SEEDS, STRAND, drawLock, hiddenIn, manyOf } from './hair-ribbon.js';
import { nextColour, rootsOver, withNeck } from './hair-roots.js';
import { headNear } from './head-near.js';
import { shadeUnder } from './moustache.js';
import { jawShare } from './person-head.js';

const LONG_AT = -94, // the height at which the hair has the length of the beard and no longer that of the cheek
  UNDER_LIP = 16, // and how much lower that is before the chin
  STEPS = 17, // millimetres of a lock to each of its points
  LOWER = [-125, -200], // below which heights a beard begins to stay behind when the head turns, for it lies on the chest
  TANGLE = [0.071, 0.053, 0.059], // how near each other (radians to a millimetre) locks spring that wind together
  CLOSER = 3, // how many times as many of the short fine hairs of the cheek there may be as locks of the beard,
  FINE = 0.22, //   and how broad each is, of a lock's breadth
  BURNS = 130, // and how many such hairs stand on a square centimetre before the ear, where they are drawn one by one,
  CLIPPED_WIDE = [0.07, 0.13], //   and half the breadth of each
  GLEAM = [0.075, 0.072, 0.08], // what a hair that catches the light has over its own colour (linear)
  HIDDEN = 0.5, // how deep in a beard a ribbon lies that others hide, which bends at half as many points
  SHEET = 7, // the length from which on several locks may be drawn as one ribbon (millimetres): shorter ones thin out one by one
  UNEVEN = 0.14, // how much shorter than the longest the hairs of a trimmed beard are at most, of their length
  THROAT = [-84, -92, 12, 34], // below which heights nothing grows at the angle of the jaw where a beard closes on the neck, and how far back that is
  STRAY = { over: 1.2, wide: [0.03, 0.055], curl: 2.1 }; // how much further than a lock a single hair out of its place goes astray, and half its breadth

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
function layBeard(root, end, { reach, lift, off, flat, segments, wind, phases, stray, over, deep, close, frontAt }) {
  const first = headNear.gradient(root[0], root[1], root[2], [0, 0, 0]).slice(),
    far = Math.hypot(...end.map((v, k) => v - root[k])),
    // a short hair of the cheek lies down along it and back toward the ear
    leaves = [first[0] * lift + 0.1 * Math.sign(root[0]) * (1 - flat), first[1] * lift - 0.75, first[2] * lift + lerp(0.12, -0.42, flat)],
    arrives = [(-close * end[0]) / HALF, -1, -0.06],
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
    kept = shape.behind ? (y, z) => 1 - sstep(THROAT[0], THROAT[1], y) * sstep(THROAT[3], THROAT[2], z) : () => 1,
    zone = (x, y, z) =>
      look.moustache && z > 58 && Math.abs(x) < 46 && (y > -72 || grown.warp([x, y, z], _end)[1] > -64)
        ? 0
        : beard(x, y, z, parts) * kept(y, z),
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
          lerp(
            shape.cheek * lerp(0.75, 1.25, chance()),
            whole * (1 - lerp(0.5, UNEVEN, shape.trimmed) * chance() ** lerp(2.8, 1.1, shape.soft)),
            grownOut,
          ) * lerp(0.4, 1, Math.min(1, thick * 1.5)),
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
          close: shape.close,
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
        kind:
          single || clipped
            ? STRAND.single
            : grownOut > 0.6 && shape.trimmed && chance() < shape.trimmed
              ? STRAND.trimmed
              : reach * whole > 45 && chance() < 1 - 0.5 * shape.dry
                ? STRAND.heavy
                : STRAND.lock,
        bones: beardBones(root, jaw),
        shade: single
          ? () => 0.95
          : t => lerp(0.5, 1, layer) * lerp(0.6, 1, Math.min(1, t * 1.6)) * shaded(path.points[Math.round(t * (path.points.length - 1))]),
        taper: lerp(lerp(0.45, 0.72, Math.min(1, shape.dry + shape.soft)), 0.25, shape.trimmed),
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

export { growShapedBeard, stubbled };
