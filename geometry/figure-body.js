/**
 * A person's body as one skinned geometry from their look (createFigureBuilder): the trunk, the head, the arms and hands, the
 * legs and boots, with what they wear and carry, in a near version and a far one of about a sixth of the triangles.
 * @module
 */
import { KIND, garmentTag } from './garment-tags.js';
import { C, TRS, plainUnitShapes } from './primitives.js';
import { GB } from './builder.js';
import { lerp } from '../math/scalar.js';
import { createHash, mulberry32 } from '../math/random.js';
import { HEAD_PRESETS } from './head-presets.js';
import { weightFolds } from '../motion/figure-folds.js';
import { bendingHands, HAND_JOINTS } from '../motion/figure-fingers.js';
import { loft, setLodLo } from './figure-sculpt.js';
import { SMOOTH } from './cloth-folds.js';
import { buildHead } from './figure-head.js';
import { dressHead } from './figure-headwear.js';
import { HIPS, SHIN_L, SHIN_R } from '../motion/figure-bones.js';
import { BELT_Y, trunkOf } from './figure-trunk.js';
import { arms, shoulderOf } from './figure-arms.js';
import { legs } from './figure-legs.js';
import { dressBody } from './figure-clothes.js';
import { addCloak } from './figure-cloak.js';
import { SKIRTS, skirtClear } from './figure-skirts.js';
import { FIGURE_BLADES, FIGURE_HOLDS, FIGURE_SLINGS, heldGear, looseBlade, wornItems } from './figure-gear.js';
import { shareSkin, tagBodyFur } from './figure-skin.js';

const U = plainUnitShapes();

const NECK_TOP = 1.665; // the height the head is built from
const UNDER = C(0x8c8372), // undyed linen, which the shirt under a jerkin is nearer to than the jerkin's own colour,
  SHIRT_PALER = 0.2, //      by this much
  JERKIN_HEM = SKIRTS.jerkin.rings[SKIRTS.jerkin.rings.length - 1][0]; // where a jerkin ends over the hips
// How what is worn lies on the trunk (figure-trunk.js): how deep it folds over the belt (metres), and how much of the body's
// hollows it spans instead of lying in them. Cloth, a gown laced close, and what is stiffer; a cuirass hides it.
const WORN = {
  cloth: { gather: 0.011, span: 0.7 },
  robe: { gather: 0.012, span: 0.85 },
  gown: { gather: 0.007, span: 0.3 },
  leather: { gather: 0.004, span: 0.35 },
  fur: { gather: 0.005, span: 0.6 },
  armor: { gather: 0, span: 0 },
};
// A view of the body builder that puts what is added on one bone, offset by (ox, oy, oz) and transformed by M. What is added
// in the skin's colour is tagged as skin; anything else keeps the surface tag in force (hair's, set by whoever grows it).
function boneView(body, skin, bone, ox, oy, oz, M = null) {
  const v = {
    add(g, c, m) {
      const tag = body.tv;
      body.bone = bone;
      body.ox = ox;
      body.oy = oy;
      body.oz = oz;
      body.M = M;
      if (c === skin) body.tv = 1;
      body.add(g, c, m);
      body.bone = 0;
      body.ox = body.oy = body.oz = 0;
      body.M = null;
      body.tv = tag;
      return v;
    },
    box(x, y, z, sx, sy, sz, col, ry = 0, rx = 0, rz = 0) {
      return v.add(U.box, col, TRS(x, y, z, sx, sy, sz, ry, rx, rz));
    },
    sc(m, col, col2, cut, y = 0, k = 1, z = 0, x = 0) {
      const tag = body.tv;
      body.bone = bone;
      body.ox = ox + x;
      body.oy = oy + y;
      body.oz = oz + z;
      body.M = M;
      if (col === skin) body.tv = 1;
      body.sculpt(m, col, col2 || col, cut, k);
      body.bone = 0;
      body.ox = body.oy = body.oz = 0;
      body.M = null;
      body.tv = tag;
      return v;
    },
  };
  return v;
}
// The person's skin, its shadow tone and their lips: from the look; a skull face with no skin of its own is bare bone, and one
// with a skin is skin dried to leather over the bone. `tone`: the kit's skinTone, if it has one.
function skinOf(L, fem, tone) {
  const own = C(L.skin ?? (L.skull ? 0x8f7f62 : 0xc59a7a)),
    { skin, sheen } = tone ? tone(own) : { skin: own, sheen: false },
    shade = [skin[0] * 0.68, skin[1] * 0.6, skin[2] * 0.58],
    lips = L.skull
      ? L.skin
        ? [skin[0] * 0.78, skin[1] * 0.72, skin[2] * 0.7]
        : C(0xb8ac8c)
      : fem
        ? [skin[0] * 0.86, skin[1] * 0.5, skin[2] * 0.5]
        : [skin[0] * 0.86, skin[1] * 0.66, skin[2] * 0.64];
  return { skin, shade, lips, sheen };
}
// Grey hair on a person who is not given an age makes them old.
function ageOf(L, skin, hair) {
  return (
    L.age ??
    (!L.skull && skin[0] > 0.15 && hair[0] > 0.2 && Math.max(hair[0], hair[1], hair[2]) - Math.min(hair[0], hair[1], hair[2]) < 0.06
      ? 1
      : 0)
  );
}
function buildBody(kit, L, seed, lod) {
  setLodLo(lod);
  const body = new GB();
  body.sk = [];
  body.sk2 = [];
  body.skw = [];
  body.tg = [];
  const w = L.w || 1,
    gaunt = L.gaunt || 0, // starved: 0 to 1 (figure-trunk.js, figure-limbs.js)
    fem = L.fem ?? L.garb === 'gown',
    { skin, shade, lips, sheen } = skinOf(L, fem, kit.skinTone);
  body.tagCol = skin;
  body.tags = new Map(); // what the body's other colours are made of, where that is not cloth (filled once they are known)
  const view = (bone, ox, oy, oz, M = null) => boneView(body, skin, bone, ox, oy, oz, M);
  const hair = C(L.hair ?? 0x2b2118),
    c1 = C(L.c1 ?? 0x5a5a5a),
    c2 = C(L.c2 ?? 0x33302c),
    metal = C(L.metal ?? 0x7b7f86),
    metalEdge = lod ? metal : metal.slice(),
    mail = !lod && L.mail ? C(0x737478) : null;
  const cloth = KIND[L.cloth] ?? KIND.wool,
    robe = L.garb === 'robe' || L.garb === 'gown',
    jerkin = L.garb === 'leather' && !L.bare,
    upperTo = jerkin ? JERKIN_HEM : BELT_Y, // how far down the trunk what is worn above the belt reaches
    top = L.bare ? skin : c1,
    sw = (fem ? 0.9 : 1) * w, // the breadth of the shoulders, and where each arm and leg hangs from the middle
    sx = 0.172 * sw + 0.03,
    lx = 0.085 * w + 0.012,
    worn = L.bare ? null : (WORN[L.garb] ?? WORN.cloth),
    trunk = trunkOf({ w, fem, bare: L.bare, belly: L.belly, gaunt, seed, ...worn }, sx, shoulderOf({ w, fem, bare: L.bare, gaunt }), lod);
  const rand = mulberry32(seed), // this person's own run of chances: their face is drawn from it,
    styled = mulberry32(seed ^ 0x9e3779b9); //   and their hair from another, so that a change to one leaves the other be
  const fur = C(L.fur ?? 0x5a4632);
  const legViews = [view(SHIN_L, -lx, HIPS, 0), view(SHIN_R, lx, HIPS, 0)];
  const lower = robe ? c1 : L.legs === 'bare' ? skin : c2; // legs may be bare under furs
  const fig = {
    kit,
    body,
    L,
    lod,
    seed,
    view,
    rand,
    rv: (a, b) => a + (b - a) * rand(),
    hairPick: styled(),
    lengthPick: styled(),
    skin,
    skinD: shade,
    lipC: lips,
    hair,
    metal,
    metalEdge,
    mail,
    leather: C(0x2c2018),
    fem,
    w,
    gaunt,
    sw,
    sx,
    HY: NECK_TOP,
    age: ageOf(L, skin, hair),
    sheen,
    // for what is worn and carried
    c1,
    c2,
    // the sleeves' cloth: a jerkin is worn over a shirt, in the look's `shirt` or a paler cloth of the jerkin's own colour
    // what the look's cloth is (`cloth`: 'linen' or 'silk'; wool unless it says), and its shirt's under a jerkin
    cloth,
    shirtCloth: jerkin ? KIND.linen : cloth,
    shirt: mail ?? (!jerkin ? c1 : L.shirt !== undefined ? C(L.shirt) : [0, 1, 2].map(i => lerp(c1[i], UNDER[i], SHIRT_PALER))),
    fur,
    // the skin worn across the shoulders over furs: another beast's than the furs below when the look names one (`pelt`)
    pelt: L.pelt != null ? C(L.pelt) : fur,
    boot: C(L.boot ?? 0x2a221c), // what the feet are shod or wrapped in
    wood: C(0x5a4028),
    steel: C(0xc8ccd2),
    robe,
    lx,
    trunk,
    legView: legViews,
    hold: kit.holds[L.item] || null,
    joints: kit.fingerJoints?.(L) ?? HAND_JOINTS, // the bones of each finger (figure-fingers.js, handOf)
  };
  const stiff = garmentTag(0, KIND.leather),
    plate = garmentTag(0, KIND.plate);
  for (const hide of [fig.leather, fig.boot]) body.tags.set(hide, stiff);
  for (const iron of [fig.metal, fig.steel]) body.tags.set(iron, plate);
  if (!lod) body.tags.set(metalEdge, garmentTag(1, KIND.plate));
  if (mail) body.tags.set(mail, garmentTag(0, KIND.mail));
  if (jerkin) body.tags.set(c1, stiff); // a jerkin's leather does not fall in a cloth's folds
  if (L.garb === 'fur' && L.cloth) for (const hide of [fig.fur, fig.pelt]) body.tags.set(hide, garmentTag(0, cloth)); // furs of the stuff the look names: hides, not a weave
  // the trunk: one continuous surface from the fork to the neck and out over the shoulders, in what is worn above the belt and below it
  loft(
    body,
    0,
    0,
    0,
    trunk.rings(1, y => (y < upperTo ? lower : top)),
    trunk.sides,
    {
      joined: true,
      lay: trunk.lay(1),
      tint: trunk.shade,
      sk: trunk.bones,
      relief: trunk.relief,
      crease: trunk.crease ?? SMOOTH,
      kind: cloth,
    },
  );
  dressBody(fig);
  const head = buildHead(fig),
    cut = dressHead(fig, head);
  wornItems(fig);
  arms(fig);
  if (!robe) legs(fig);
  heldGear(fig);
  addCloak(fig);
  setLodLo(0);
  const parts = body.parts(true);
  kit.finish?.(parts, L); // the world's own last touch to the built arrays (createFigureBuilder, finish)
  shareSkin(parts);
  if (L.bodyFur) tagBodyFur(parts, lod);
  if (L.limbFolds) weightFolds(parts, bendingHands(L, fig.hold, fig.joints).bones, L.limbFolds);
  return {
    parts,
    sx,
    lx,
    robe,
    clear: robe
      ? skirtClear(fig, 'robe')
      : L.garb === 'tunic' || L.garb === 'armor'
        ? skirtClear(fig, 'tunic')
        : L.garb === 'fur'
          ? skirtClear(fig, 'fur')
          : 0,
    sheaths: fig.sheaths || null,
    lidA: head.lidA,
    eyeP: head.eyeP,
    browP: head.browP,
    hs: cut,
  };
}

/**
 * A figure builder: builds a person's body as one skinned geometry from their `look`, the trunk (figure-trunk.js), the head
 * (figure-head.js, figure-headwear.js), the arms and hands, the legs and boots (figure-arms.js, figure-legs.js), with what they
 * wear (figure-clothes.js) and carry (figure-gear.js). Everything a world adds of its own (its peoples' heads, the paint on
 * their faces, the things they carry, how their skin and hands differ) comes in the kit; with none it builds plain people.
 *
 * The bodies it builds are plain numbers, names and typed arrays, so that a worker can build them and hand them to the page;
 * a world gives its workers and its page the same kit, and the same `hash`, or the two build different bodies.
 *
 * A look with bodyFur grows a fine coat over its exposed trunk and limbs, leaving the face, hands and soles bare.
 * Optional anatomy on a look: `limbFolds` gives the signed forward bend, in figure metres,
 * halfway down each forearm and shin (left, right). Endpoints keep their solved hand and foot placements.
 * `legEnd` ends both legs at the knee or ankle; `onearm: 'shoulder'` ends the left arm at the shoulder.
 * `barefoot` builds bare feet and `legs: 'bare'` also exposes the legs. A long cut with `helmHair`
 * hangs below a helmet; with `laid` the fall of long hair is laid out on the ground past the crown, for a figure that lies on its
 * back (figure-hair-far.js LAID). A head preset can omit its lower jaw with `jawless`. A look's `child` gives the face a child's
 * (head-presets.js `child`), and its skeleton a head larger for the body (rendering/figure-skeleton.js CHILD_HEAD).
 * @param {object} [kit] - What the world adds.
 * @param {function(number, number): number} [kit.hash] - A seeded 2D hash in [0, 1) (math/random.js createHash): ragged hems,
 *   locks of hair. Default createHash(0).
 * @param {Object<string, object>} [kit.heads] - The kinds of head by name, head-presets.js's and the world's peoples': a look's
 *   `people` picks `heads[people + 'Woman']` for a woman where there is one, else `heads[people]`. Default HEAD_PRESETS.
 * @param {Object<string, import('./figure-mask.js').FaceMaskLook>} [kit.masks] - Fitted masks by name for a look's `mask`;
 *   a look may instead carry one of these rows directly. No masks by default.
 * @param {Object<string, {colour: number[], at: function(number, number, number): number}>} [kit.paints] - What is drawn on a
 *   face, by a look's `tattoo`: its colour and how strongly at a point of the face (millimetres from the head's middle: across,
 *   up, forward). Default none.
 * @param {Object<string, object>} [kit.holds] - How each kind of thing is carried, by a look's `item` (FIGURE_HOLDS's rows).
 *   Default FIGURE_HOLDS.
 * @param {Object<string, Array>} [kit.blades] - The blades, by a look's `item` (FIGURE_BLADES's rows). Default FIGURE_BLADES.
 * @param {Object<string, number[]>} [kit.slings] - Where a thing stowed on the back lies, by a look's `item`, where it is not
 *   slung as a sword is (FIGURE_SLINGS's rows). Default FIGURE_SLINGS.
 * @param {function(object): void} [kit.worn] - Builds what a look wears of the world's own before the arms, from the figure
 *   being built (`fig.body`, `fig.L`, `fig.lod`; figure-gear.js's part and aimedFrame help).
 * @param {function(number[]): {skin: number[], sheen: boolean}} [kit.skinTone] - The skin a look's own colour is drawn in, and
 *   whether it is so dark that it shows its form by its sheen (its hair then hangs evenly, and its face throws back more light).
 * @param {function(object): boolean} [kit.evenHair] - Whether a figure's long hair hangs evenly, not varied at the front.
 * @param {function(object, object): void} [kit.finish] - A last touch to the built arrays (GB.parts) of a look, before its
 *   skin is shared between its bones: colours along a grain, say.
 * @param {function(object, number): ?{heights: number[], width: number, colour: number[]}} [kit.armBands] - Bands round an arm
 *   (side -1 the left, +1 the right) on a near body: at these heights down the arm (figure units from the shoulder), this wide.
 * @param {function(object, number, number): ?number[]} [kit.fingerBand] - The colour of a ring on a finger's first bone (side,
 *   then the finger, 0 the first), or nothing.
 * @param {function(object, object): void} [kit.bareSkull] - Builds what a skull look (`skull`) with no hair wears on its head,
 *   from the figure and its head (figure-headwear.js's boneHelm, say).
 * @param {function(object): number} [kit.tuskScale] - How much longer or shorter than the look says its tusks are.
 * @param {function(object): boolean} [kit.filedTeeth] - Whether a look's teeth are filed to points.
 * @param {function(object): ?number[]} [kit.fingerJoints] - The lengths of a look's finger bones (figure-fingers.js
 *   HAND_JOINTS), if not a person's.
 * @returns {{kit: object, buildBody: Function, looseBlade: Function}} buildBody(look, seed, lod): lod 1 is the far version, of
 *   about a sixth of the triangles; it returns the geometry's arrays (`parts`, GB.parts) and what the skeleton needs of them
 *   (rendering/figure-skeleton.js). looseBlade(body, item, radius, fittings): a blade of the kit's lying on its own.
 */
function createFigureBuilder(kit = {}) {
  const resolved = {
    hash: createHash(0),
    heads: HEAD_PRESETS,
    paints: {},
    holds: FIGURE_HOLDS,
    blades: FIGURE_BLADES,
    slings: FIGURE_SLINGS,
    ...kit,
  };
  return {
    kit: resolved,
    buildBody: (L, seed, lod) => buildBody(resolved, L, seed, lod),
    looseBlade: (body, item, radius, fittings) => looseBlade(body, item, radius, fittings, resolved.blades),
  };
}

export { createFigureBuilder };
