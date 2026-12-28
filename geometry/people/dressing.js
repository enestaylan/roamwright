/**
 * Clothes put on somebody, one over another, and written into a builder: each garment fitted to their build over what they wear already,
 * what is laid round them, collars, buttons, studs and clasps, and the measures of the dressed body. A person is dressed by it
 * (person-dress.js), and so are clothes that stand by themselves (garment-part.js).
 * @level part
 * @module
 */
import { lerp } from '../../math/numbers/scalar.js';
import { HANGS, KIND, garmentTag } from '../bodies/garment-tags.js';
import { C } from '../builder/primitives.js';
import { armShare } from './body-build.js';
import { addSoles } from './boot-soles.js';
import { addButtons, addClasp, addLocks, addStuds } from './garment-fittings.js';
import { putOn } from './garment-finish.js';
import { fit } from './garment-fit.js';
import { addLining } from './garment-lining.js';
import { garmentOf } from './garment-kinds.js';
import { FOLLOWS } from './outfit.js';
import { addKerchief, addNecklace } from './trinkets.js';

/** Skirts that end lower than this hide the soles, metres. */
const TO_GROUND = 0.15;
const SOLE_DARK = 0.55, // a sole's leather beside its boot's
  CLASP = 0x6a5a3c, // bronze gone dull
  NEAR_BY = [0.022, 0.03], // how near a height and a place across a point of the body is measured by
  FRONT = 0.03,
  ON_CLOAK = 0.006, // how far off the middle of a cloak's cloth what lies on it is
  LYING = { half: 0.05, steepest: 0.3 }, // half the breadth of what is slung on a back, and how far it leans off the upright
  STIFF = new Set(['leather', 'mail', 'plate', 'boiled']);

/**
 * The measures of a dressed body, as figure-trunk.js gives those of a plain one.
 * @param {object} wearer - garment-sew.js's.
 * @param {object[]} cloaks - What hangs from the shoulders over all that (sew's), which what is slung on the back lies on.
 */
function measures({ at, normal, body, net, build }, cloaks) {
  const trunk = [],
    behind = [];
  for (let i = 0; i < body.off.length; i++)
    if (armShare(net.at[i * 3], net.at[i * 3 + 1], build.fem) < 0.3 && net.at[i * 3 + 1] > 0.8)
      trunk.push([0, 1, 2].map(k => at[i * 3 + k] + normal[i * 3 + k] * body.off[i]));
  for (const p of trunk) if (p[2] < 0) behind.push(p);
  for (const { at: cloak } of cloaks)
    for (let i = 0; i < cloak.length; i += 3) if (cloak[i + 2] < 0) behind.push([cloak[i], cloak[i + 1], cloak[i + 2] - ON_CLOAK]);
  const girthAt = y => {
    let [rx, zf, zb] = [0, 0, 0];
    for (const p of trunk) {
      if (Math.abs(p[1] - y) > NEAR_BY[0]) continue;
      rx = Math.max(rx, Math.abs(p[0]));
      zf = Math.max(zf, p[2]);
      zb = Math.max(zb, -p[2]);
    }
    return { rx, zf, zb };
  };
  return {
    depth: 1,
    neckY: 1.5,
    hipX: girthAt(0.95).rx,
    at: girthAt,
    /** How far before the middle (side 1) or behind it (-1) the dressed body reaches at a height, `x` to one side. */
    reach(y, side, k = 1, x = 0) {
      let most = 0;
      for (const p of trunk) if (Math.abs(p[1] - y) < NEAR_BY[0] && Math.abs(p[0] - x) < NEAR_BY[1]) most = Math.max(most, p[2] * side);
      return most * k;
    },
    /** How far before the middle the dressed breast stands at a height and a place across. */
    front(y, x) {
      let [sum, all] = [0, 1e-9];
      for (const p of trunk) {
        const near = p[2] > 0 ? 1 - Math.hypot(p[0] - x, p[1] - y) / FRONT : 0;
        if (near > 0) [sum, all] = [sum + p[2] * near, all + near];
      }
      return sum / all;
    },
    cloaked: cloaks.length > 0,
    /**
     * How a straight thing lies against the back: how far behind the middle it is where it passes a point there, and by how much
     * more for each metre along it. head: what is thicker than the rest of it, a hammer's head: from and to how far along it, how much
     * further off the back it holds the thing, and half its breadth.
     */
    lies([x, y], [dx, dy], from, to, head) {
      const l = Math.hypot(dx, dy),
        held = [];
      for (const p of behind) {
        const along = ((p[0] - x) * dx + (p[1] - y) * dy) / l,
          aside = Math.abs((p[0] - x) * dy - (p[1] - y) * dx) / l;
        if (aside < LYING.half && along > from && along < to) held.push([along, -p[2]]);
        if (head && aside < head.half && along > head.from && along < head.to) held.push([along, -p[2] + head.off]);
      }
      let best = null,
        least = Infinity;
      for (let slope = -LYING.steepest; slope <= LYING.steepest; slope += 0.02) {
        const out = held.reduce((most, [along, deep]) => Math.max(most, deep - slope * along), 0),
          middle = out + (slope * (from + to)) / 2;
        if (middle < least) [best, least] = [{ out, slope }, middle];
      }
      return best;
    },
  };
}

// Fits and lays all of it, the innermost first; what lies over the collars too is given back, to be put on when everything is worn.
function layAll(body, { build, wearer, clothes, drawn, outfit, far, kinds }) {
  const pieces = [],
    last = [];
  for (const [i, worn] of drawn.entries()) {
    const laid = { body, wearer, build, clothing: worn, over: clothes.slice(i + 1), upon: pieces, far, colour: C(worn.colour ?? 0) };
    for (const piece of outfit.pieces) {
      if (piece.worn !== i) continue;
      const before = pieces.map(({ made }) => made);
      pieces.push({ ...piece, clothing: worn, made: fit(wearer, piece.cut, piece.name, far, before) });
    }
    const { lay, overAll } = garmentOf(worn.cut, kinds);
    if (overAll) last.push(() => lay(laid));
    else lay?.(laid);
  }
  return { pieces, last };
}

// Writes one piece with what is sewn and fastened to it.
function write(body, piece, { build, clothes, trails, far, seed, kinds, trunk, lowest }) {
  const { made, goes, cut, kind, clothing, seen, finish } = piece,
    colour = C(clothing.colour),
    thick = cut.thick ?? 0.003,
    row = garmentOf(clothing.cut, kinds);
  // a sole that skirts to the ground hide would only show through them
  if (row.booted && !far && lowest > TO_GROUND)
    addSoles(body, made, build, { colour: colour.map(c => c * SOLE_DARK), tag: garmentTag(0.2, KIND.leather), thick: clothing.sole });
  putOn(body, made, build, finish, {
    colour,
    tag: garmentTag(kind === 'plate' ? 0.6 : STIFF.has(kind) ? 0.35 : HANGS * 0.6, KIND[kind]),
    thick: lerp(0.0015, thick, 0.8),
  });
  const bones = FOLLOWS[goes](build, trails, cut),
    shown = { ...made, index: seen };
  row.trims?.({
    body,
    wearer: piece.wearer,
    piece,
    made: shown,
    build,
    bones,
    clothing,
    over: clothes.slice(piece.worn + 1),
    far,
    colour,
    kind,
    trunk,
    seed,
  });
  if (far) return;
  if (clothing.lined) addLining(body, made, finish, build, { colour, kind, below: piece.hem + clothing.lined });
  if (kind === 'fur') addLocks(body, shown, build, bones, { colour, long: clothing.hair });
  if (clothing.studs) addStuds(body, shown, build, bones, { colour: clothing.studs });
  if (clothing.kerchief) addKerchief(body, shown, build, bones, { colour: clothing.kerchief });
  if (clothing.buttons) addButtons(body, shown, build, bones, { colour: clothing.buttons });
  if (row.clasped) addClasp(body, shown, build, bones, trunk.front, { colour: clothing.clasp ?? CLASP });
}

/**
 * Puts clothes on a wearer and writes them.
 *
 * @param {object} body The builder of the figure, or of the clothes alone.
 * @param {object} o
 * @param {object} o.build body-build.js's.
 * @param {object} o.wearer Whom they are put on (garment-sew.js, createWearer); it is told what stands off the body where.
 * @param {object[]} o.clothes What is worn, the innermost first, each `{ cut, colour }` and its own numbers.
 * @param {object[]} [o.drawn] Those of them that are written here; all, if not said.
 * @param {object} o.outfit What goes for everyone who wears them (outfit.js, outfitOf).
 * @param {number} o.trails How much of the swing of what hangs at the belt their skirts take.
 * @param {boolean} o.far In few triangles.
 * @param {number} o.seed
 * @param {import('../../runtime/kinds/kinds.js').KindList} [o.kinds] The world's own list of kinds, where a page has more than one world.
 * @returns {{ pieces: object[], trunk: object, lowest: number, gloves: ?number[] }} `pieces`: each piece of cloth as it lies on them (`made`);
 *   `trunk`: the dressed body's measures; `lowest`: the height of the hem that hangs lowest; `gloves`: their colour, for whoever makes the hands.
 */
function dress(body, { build, wearer, clothes, drawn = clothes, outfit, trails, far, seed, kinds }) {
  const { pieces, last } = layAll(body, { build, wearer, clothes, drawn, outfit, far, kinds }),
    lowest = Math.min(...pieces.filter(({ goes }) => goes === 'gown').map(({ hem }) => hem)),
    trunk = measures(
      wearer,
      pieces.filter(({ goes }) => goes === 'cloak').map(({ made }) => made),
    ),
    gloves = drawn.findLast(({ cut }) => garmentOf(cut, kinds).hands);
  for (const piece of pieces) write(body, { ...piece, wearer }, { build, clothes, trails, far, seed, kinds, trunk, lowest });
  for (const lay of last) lay();
  if (!far && clothes.some(worn => worn.charms)) addNecklace(body, trunk.front);
  return { pieces, trunk, lowest, gloves: gloves ? C(gloves.colour) : null };
}

export { TO_GROUND, dress };
