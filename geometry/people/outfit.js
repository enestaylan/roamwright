/**
 * What goes for everyone who wears the same clothes, whoever they are and in whatever colours: the pieces they are cut in, what each
 * hides of those under it, and each finished (garment-finish.js). Worked out on the middling body they are hung on, once, and kept,
 * so that dressing another person is only moving the cloth onto them.
 *
 * @level part
 * @module
 */
import { shares } from './body-build.js';
import { CLOAKED, cloakBones, coverOf, finished, gownBones, thinned, tucked, uncovered } from './garment-finish.js';
import { garment } from './garment-fit.js';
import { clothOf, garmentOf } from './garment-kinds.js';
import { middle } from './garment-sew.js';
import { HIP_AT } from './body-form.js';
import { lerp } from '../../math/numbers/scalar.js';
import { linesOf } from './sewn-lines.js';

const KEPT = 200, // outfits kept, the last asked for longest
  THINNED = [1, 0.29, 0.06, 0.26], // what share of the coarse cloth's triangles a body far off keeps, by its level of detail
  TUCKED_NEAR = 0.35, // how much of the way cloth far off is drawn in under what lies over it, it is near by: a knee would narrow over its boot
  HEMMED = 12, // the ways round an ankle a hem's height is kept in
  NONE = 9, //   and that height where none does, out of anybody's reach
  ALONG = 5, // and at how many places along a side of its cloth it is looked for
  LOW = 0.3, // metres over the ground under which a trouser's edge can lie round a bare foot
  ROUND = 2, // how many of a body's points along, the side of a triangle of such cloth
  COLOURS = new Set(['colour', 'hair', 'studs', 'buttons', 'clasp', 'kerchief', 'charms', 'button', 'neckline', 'throat', 'belt']);

const kept = new Map();

/**
 * Whether the clothes of a body are those seen near by: a body between the near and the far has them too.
 * @param {number} lod The body's level of detail: 0 near, 3 between, 1 and 2 far.
 * @returns {boolean}
 */
const dressedNear = lod => lod === 0 || lod === 3;

/** What each point of a garment follows, by how its pattern goes. */
const FOLLOWS = {
  limbs:
    ({ fem }) =>
    ([x, y]) =>
      shares(x, y, fem, true),
  gown:
    ({ fem }, trails, { strides }) =>
    (base, at) =>
      gownBones(base, at, fem, trails, strides),
  cloak:
    ({ sx }) =>
    (base, at) =>
      cloakBones(...at, sx),
};

/**
 * The cuts of cloth someone's clothes are made of, the innermost first: whose of the clothes each is (`worn`), its `cut`, and the
 * `name` that
 * tells it from every other (garment-fit.js), whatever its colours.
 *
 * @param {object[]} clothes
 * @param {0|1} fem
 * @param {boolean} far
 * @param {import('../../runtime/kinds/kinds.js').KindList} [kinds] - The world's own list of kinds, where a page has more than one world.
 * @returns {object[]} The cuts.
 */
function cutsOf(clothes, fem, far, kinds) {
  const pieces = [];
  for (const [worn, clothing] of clothes.entries()) {
    const { cut: name, cloth, shade, worn: wear, ...rest } = clothing,
      pattern = garmentOf(name, kinds);
    if (!pattern.cut) continue;
    const own = Object.fromEntries(Object.entries(rest).filter(([key]) => !COLOURS.has(key))),
      cuts = [pattern.cut({ fem, ...pattern.usual, ...own, ...(far ? { plates: 1 } : {}) })].flat();
    for (const [i, cut] of cuts.entries())
      pieces.push({
        worn,
        fem,
        cut,
        name: `${clothOf(name, pattern)} ${i} of ${cuts.length} ${fem} ${JSON.stringify(own)}`,
        goes: pattern.goes,
        hem: own.hem ?? pattern.usual.hem ?? 0.74,
        kind: cloth ?? pattern.cloth,
        shade,
        wear,
        sewn: pattern.sewn && pattern.sewn({ ...pattern.usual, ...own }),
      });
  }
  return pieces;
}

// The most of what is told of each point of a body and of those round it: cloth in few triangles goes straight from where it is drawn in
// to where it is not, and what is under it between the two has to be as far in as its deeper end.
function besideToo(told, { begin, next }) {
  let widest = told;
  for (let ring = 0; ring < ROUND; ring++)
    widest = widest.map((v, i, of) => {
      let most = v;
      for (let k = begin[i]; k < begin[i + 1]; k++) most = Math.max(most, of[next[k]]);
      return most;
    });
  return widest;
}

/**
 * How low the cloth hangs round each ankle, the left one's first: the height of its edge in each of `HEMMED` ways round from the leg's middle, `NONE`
 * where there is no cloth. A bare foot goes up inside it.
 */
function hemsOf(pieces, fem) {
  const hems = [0, 1].map(() => new Float64Array(HEMMED).fill(NONE));
  for (const { goes, hung } of pieces) {
    if (goes !== 'limbs' || !hung.legs) continue;
    const { at, index } = hung;
    for (let t = 0; t < index.length; t++) {
      const [a, b] = [index[t] * 3, index[t % 3 === 2 ? t - 2 : t + 1] * 3];
      if (Math.min(at[a + 1], at[b + 1]) > LOW) continue;
      // along each side of its triangles, which far off are longer than a way is wide
      for (let step = 0; step < ALONG; step++) {
        const [x, y, z] = [0, 1, 2].map(k => lerp(at[a + k], at[b + k], step / ALONG)),
          hem = hems[x < 0 ? 0 : 1],
          way = hemWay(Math.abs(x) - HIP_AT[fem], z);
        hem[way] = Math.min(hem[way], y);
      }
    }
  }
  // each way has the highest edge of those beside it too
  return hems.map(hem =>
    hem.map((_, i) => {
      const beside = [hem.at(i - 1), hem[i], hem[(i + 1) % HEMMED]].filter(y => y < NONE);
      return beside.length ? Math.max(...beside) : NONE;
    }),
  );
}

/**
 * Which of the ways round an ankle a place lies.
 *
 * @param {number} out How far out from the leg's middle, away from the other leg, metres.
 * @param {number} z How far before it.
 * @returns {number} Its number, 0 to `HEMMED`.
 */
const hemWay = (out, z) => Math.floor((Math.atan2(out, z) / (2 * Math.PI) + 1) * HEMMED) % HEMMED;

function made(clothes, fem, lod, trails, kinds) {
  const far = !dressedNear(lod),
    { build, body } = middle(fem),
    covered = new Uint8Array(body.off.length),
    beneath = new Uint8Array(covered.length),
    hidden = new Uint8Array(covered.length),
    sunk = new Float32Array(covered.length),
    share = far ? 1 : TUCKED_NEAR,
    pieces = cutsOf(clothes, fem, far, kinds);
  // from the outermost in, so that what is under another thing is left out where it cannot be seen
  for (const piece of pieces.toReversed()) {
    const cloak = piece.goes === 'cloak',
      hung = garment(piece.cut, fem, piece.name, far),
      seen = uncovered(hung, covered),
      lies = new Uint8Array(covered.length),
      hides = new Uint8Array(covered.length);
    coverOf(hides, lies, hung, body, far);
    // near by, the edge of a thing stays where it is wherever it can be looked at past the edge of what lies over it
    const under = far ? beneath : beneath.map((over, i) => (lies[i] && !hides[i] && !hidden[i] ? 0 : over)),
      thin =
        THINNED[lod] < 1
          ? thinned({ at: tucked(hung, under, fem, share), base: hung.base, index: seen, edge: hung.edge }, THINNED[lod], fem, !far)
          : null;
    piece.seen = seen;
    piece.hung = hung;
    piece.finish = finished(hung, {
      lines: piece.sewn && linesOf(piece.cut, fem, hung.legs),
      sewn: piece.sewn,
      seen,
      thin,
      bones: FOLLOWS[piece.goes](build, trails, piece.cut),
      hems: !far && piece.cut.thick !== 0,
      shade: piece.shade,
      worn: piece.wear,
    });
    for (let i = 0; i < lies.length; i++) {
      if (!lies[i]) continue;
      if (under[i] && !far) sunk[i] = Math.max(sunk[i], under[i] === CLOAKED ? 1 : share);
      beneath[i] = cloak ? CLOAKED : beneath[i] || 1;
      if (!hides[i]) continue;
      hidden[i] = 1;
      if (!cloak) covered[i] = 1; // a cloak swings, and what is under it is seen
    }
  }
  const hems = hemsOf(pieces, fem);
  for (const piece of pieces) delete piece.hung;
  return { pieces, hems, covered, beneath, sunk: far ? sunk : besideToo(sunk, body), thin: THINNED[lod] < 1, skins: new Map() };
}

/**
 * @param {object[]} clothes - What someone wears, one thing over another (person-dress.js).
 * @param {0|1} fem
 * @param {number} lod
 * @param {number} trails - How much of the swing of what hangs at the belt their skirts take (gownBones).
 * @param {import('../../runtime/kinds/kinds.js').KindList} [kinds] - As cutsOf's.
 * @returns {{ pieces: object[], covered: Uint8Array, beneath: Uint8Array, sunk: Float32Array, thin: boolean, skins: Map }} `pieces`: each cut of cloth, the innermost first: whose of
 *   the clothes it is (`worn`), its `cut` and `name` (garment-fit.js), the triangles of it that are `seen` and its `finish`;
 *   `hems`: how low they hang round each ankle (hemsOf);
 *   `covered`: which points of the body they hide, and `beneath`: which they lie over at all;
 *   `sunk`: how much of the way (`tuck`) the cloth itself is drawn in there, near by, and `thin`: whether it is in fewer triangles than
 *   it was sewn in, so that what is under it has to go in as well;
 *   `skins`: the skin they leave bare, once asked for (person-flesh.js).
 */
function outfitOf(clothes, fem, lod, trails, kinds) {
  const cloths = clothes.map(({ cut }) => clothOf(cut, garmentOf(cut, kinds))),
    key = `${fem} ${lod} ${trails} ${cloths} ${JSON.stringify(clothes, (name, value) => (COLOURS.has(name) ? undefined : value))}`,
    found = kept.get(key) ?? made(clothes, fem, lod, trails, kinds);
  kept.delete(key);
  kept.set(key, found);
  if (kept.size > KEPT) kept.delete(kept.keys().next().value);
  return found;
}

export { FOLLOWS, cutsOf, dressedNear, hemWay, outfitOf };
