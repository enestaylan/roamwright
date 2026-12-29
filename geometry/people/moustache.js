/**
 * A moustache, combed out from under the nose along a line of its own: what person-hair.js grows for a look with a `moustache`, alone or over a beard
 * (facial-hair.js). Every hair springs from the lip and is laid along that line, or over the lip and down into the beard.
 *
 * Millimetres of the sculpted head, as head-form.js. Plain numbers, so that a worker can grow it.
 *
 * ```js
 * import { createHair } from 'roamwright/rendering/people/hair.js';
 *
 * createHair({ cut: 'short', beardCut: 'none', moustacheCut: { long: 30, over: 12, full: 9, sweep: -8 } }); // a heavy moustache alone
 * createHair({ beardCut: 'broad', moustacheCut: { long: 66, wide: 1.4, sweep: -14, tips: 11, covers: 14, dense: 4 } }); // a tall one down to the mouth, over a beard
 * ```
 *
 * @level part
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { unitInPlace } from '../../math/numbers/vectors.js';
import { HEAD_BONES } from '../bodies/figure-bones.js';
import { HALF, beardOutline } from './beard-outline.js';
import { beard } from './hair-cuts.js';
import { moustacheOf } from './hair-choice.js';
import { LIE, SEEDS, STRAND, drawLock, hiddenIn, manyOf } from './hair-ribbon.js';
import { nextColour, rootsOver, withNeck } from './hair-roots.js';
import { headNear } from './head-near.js';

const HIDDEN = 0.5, // how deep in a moustache a ribbon lies that others hide, which bends at half as many points
  BACK = 13, // how far back each piece of a moustache's hair may go at most: past the side of the face there is no skin to lie on
  UNDER = { deep: 0.55, reach: 13 }, // the shade a long moustache throws on the beard: how deep, and how far down (millimetres)
  THINLY = 1.9, // how much less deep a moustache is than a beard: fewer of its hairs are hidden by others,
  FEW = 2, // for how many locks a ribbon of a moustache stands at most: seen from so near, broader ones lie on the lip like bands
  SPREAD = [0.5, 1.02], // from where on the way out to its ends one that is spread over the lip draws together again, to where it has
  WITH_SKIN = 0.5, // how much of what the skin under it moves more than its neighbours a moustache moves along with it
  LONG = 45; // from this length on the hairs of a moustache bend at more points (millimetres)

const _n = [0, 0, 0];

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
 * @property {number} [covers=0] How far down it is spread over the red of the upper lip, all across the mouth: a tall one reaches the opening of the mouth near 12.
 * @property {number} [full=8] How far it stands off the lip.
 * @property {number} [out=6] How far its ends stand off the cheek.
 * @property {number} [parted=1] How bare it is in the middle under the nose, 0 to 1.
 * @property {number} [gathers=0.55] How closely it draws together to its ends, 0 to 1.
 * @property {number} [falls=0] The share of its hairs that turn down beside the mouth and go over into the beard.
 * @property {number} [wisps=0] The share of the hairs of its ends that stand out loose past the corners of the mouth.
 * @property {number} [dense=1] How closely its hairs stand.
 */
const WORN = {
  long: 26,
  wide: 1,
  sweep: 0,
  tips: 0,
  over: 7,
  covers: 0,
  full: 8,
  out: 6,
  parted: 1,
  gathers: 0.55,
  falls: 0,
  wisps: 0,
  dense: 1,
};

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

/**
 * How open to the light a place of a beard is that a long moustache lies over: less in a narrow band close below it.
 *
 * @param {import('./person-hair.js').HairLook} look Whose hair it is.
 * @returns {(place: number[]) => number} Of a place of the sculpted head, 0 to 1.
 */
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
      goes =
        (length *
          lerp(1, own.covers ? 0.5 : 0.2, middle) *
          lerp(0.65, 1.1, chance()) *
          lerp(0.55, 1, thick) *
          lerp(0.6, 1, sstep(0, 0.2, from))) /
        run,
      far = Math.min(from + goes, 1 + 0.1 * chance()),
      segments = length > LONG && (ribbon === 1 || layer > HIDDEN) ? 8 : 5,
      hangs = own.over * lerp(lerp(0.2, 0.75, middle * (1 - own.parted)), 1, chance()) * sstep(-52, -60, root[1]);
    if (!(own.covers && many === 1) && hiddenIn(ribbon, layer * THINLY, chance)) continue; // (a tall one is dense in its middle as well)
    const points = [root.slice()],
      outs = [headNear.gradient(...root, [0, 0, 0]).slice()],
      [x0, y0] = combedAt(line, from, _c),
      beside = [ax - x0, root[1] - y0],
      astray = (chance() - 0.5) * (single ? 9 : 3) * lerp(1, 0.2, sstep(0.7, 0.95, own.gathers)),
      wisp = own.wisps && from > 0.42 && chance() < own.wisps ? lerp(0.12, 0.42, chance()) : 0,
      spread = own.covers * lerp(0.05, 1, chance() ** 0.8), // each lies on a track of its own between the nose and the mouth
      crossing = own.covers ? (chance() - 0.5) * 11 * middle : 0, // and those of the middle fall over it from both sides, or the skin would show in a parting
      down = own.falls && !wisp && chance() < own.falls ? lerp(12, 46, chance()) : 0;
    for (let i = 1; i <= segments; i++) {
      const t = i / segments,
        gone = lerp(from, far + wisp, t),
        [x, y] = combedAt(line, gone, _c),
        stays = 1 - own.gathers * sstep(0, 1, t) * lerp(0.5, 1, gone),
        px = side * (x + beside[0] * stays) + crossing * t,
        py =
          y +
          beside[1] * stays -
          hangs * Math.sin(Math.min(1, t * 1.3) * Math.PI * 0.62) * (1 - 0.85 * sstep(0.12, 0.5, gone)) +
          astray * t * t -
          spread * sstep(0, 0.55, t) * sstep(SPREAD[1], SPREAD[0], gone) -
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

export { growMoustache, shadeUnder };
