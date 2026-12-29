/**
 * A person's body as one skinned geometry from their look (createFigureBuilder): the trunk, the head, the arms and hands, the
 * legs and boots, with what they wear and carry, in a near version and a far one of about a sixth of the triangles.
 *
 * ```js
 * const people = createFigureBuilder();
 * const smith = people.buildBody({ person: {}, age: 0.5, garb: 'smith', c1: 0x884422 }, 5, 0);
 * ```
 *
 * @level whole
 * @need one person, of any build, face and dress, as a body on bones
 * @module
 */
import { weightFolds } from './figure-folds.js';
import { KIND, garmentTag } from '../bodies/garment-tags.js';
import { builtLook, isRightHanded } from './handedness.js';
import { C, TRS, plainUnitShapes } from '../builder/primitives.js';
import { GB } from '../builder/builder.js';
import { lerp } from '../../math/numbers/scalar.js';
import { createHash, mulberry32 } from '../../math/numbers/random.js';
import { bendingHands, handOf } from '../../motion/people/figure-fingers.js';
import { loft, setCoarseness } from './figure-sculpt.js';
import { SMOOTH } from './cloth-folds.js';
import { buildHead } from './figure-head.js';
import { buildPerson, faceOf } from './figure-person.js';
import { clothesOf } from './clothes-of.js';
import { buildOf, dressPerson } from './person-dress.js';
import { dressHead } from './figure-headwear.js';
import { HIPS, SHIN_L, SHIN_R } from '../bodies/figure-bones.js';
import { BELT_Y, trunkOf } from './figure-trunk.js';
import { arms, shoulderOf } from './figure-arms.js';
import { legs } from './figure-legs.js';
import { handSizeOf } from './figure-limbs.js';
import { dressBody } from './figure-clothes.js';
import { addCloak } from './figure-cloak.js';
import { SKIRTS, skirtClear } from './figure-skirts.js';
import { heldGear, toolCarried, wornItems } from './figure-gear.js';
import { shareSkin, tagBodyFur } from './figure-skin.js';
import { ofPeople } from './people-look.js';
import { neckNumbers } from './neck-form.js';
import { neckRound } from './neck-shape.js';
import { proportionsOf } from './body-proportions.js';

const shapes = plainUnitShapes();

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
// A view of the body builder that puts what is added on one bone, offset by (ox, oy, oz) and transformed by `placing`. What is added
// in the skin's colour is tagged as skin; anything else keeps the surface tag in force (hair's, set by whoever grows it).
function boneView(body, skin, bone, ox, oy, oz, placing = null) {
  const v = {
    add(g, c, m) {
      const tag = body.tv;
      body.bone = bone;
      body.ox = ox;
      body.oy = oy;
      body.oz = oz;
      body.M = placing;
      if (c === skin) body.tv = 1;
      body.add(g, c, m);
      body.bone = 0;
      body.ox = body.oy = body.oz = 0;
      body.M = null;
      body.tv = tag;
      return v;
    },
    box(x, y, z, sx, sy, sz, col, ry = 0, rx = 0, rz = 0) {
      return v.add(shapes.box, col, TRS(x, y, z, sx, sy, sz, ry, rx, rz));
    },
    sc(m, col, col2, cut, y = 0, k = 1, z = 0, x = 0) {
      const tag = body.tv;
      body.bone = bone;
      body.ox = ox + x;
      body.oy = oy + y;
      body.oz = oz + z;
      body.M = placing;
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
// Skin darker than this (its channels summed, linear) is drawn lighter by so much, or its form would not show in any light
const DARK = { under: 0.06, times: 1.6, more: [0.03, 0.032, 0.046] };
// The person's skin, its shadow tone and their lips: from the look; a skull face with no skin of its own is bare bone, and one
// with a skin is skin dried to leather over the bone. `known`: a skin worked out with a known person's face. `sheen`: whether it is so dark
// that it shows its form by its sheen (its hair then hangs evenly, and its face throws back more light).
function skinOf(look, fem, known) {
  const own = C(look.skin ?? (look.skull ? 0x8f7f62 : 0xc59a7a)),
    sheen = !known && own[0] + own[1] + own[2] < DARK.under,
    skin = sheen ? own.map((c, k) => c * DARK.times + DARK.more[k]) : own,
    shade = [skin[0] * 0.68, skin[1] * 0.6, skin[2] * 0.58],
    lips = look.skull
      ? look.skin
        ? [skin[0] * 0.78, skin[1] * 0.72, skin[2] * 0.7]
        : C(0xb8ac8c)
      : fem
        ? [skin[0] * 0.86, skin[1] * 0.5, skin[2] * 0.5]
        : [skin[0] * 0.86, skin[1] * 0.66, skin[2] * 0.64];
  return { skin, shade, lips, sheen };
}
// Grey hair on a person who is not given an age makes them old.
function ageOf(look, skin, hair) {
  return (
    look.age ??
    (!look.skull && skin[0] > 0.15 && hair[0] > 0.2 && Math.max(hair[0], hair[1], hair[2]) - Math.min(hair[0], hair[1], hair[2]) < 0.06
      ? 1
      : 0)
  );
}
// The trunk: one continuous surface from the fork to the neck and out over the shoulders, in what is worn at each height.
function plainTrunk(fig, colourAt) {
  const { body, trunk, cloth } = fig,
    first = body.count;
  loft(body, 0, 0, 0, trunk.rings(1, colourAt), trunk.sides, {
    joined: true,
    lay: trunk.lay(1),
    tint: trunk.shade,
    sk: trunk.bones,
    relief: trunk.relief,
    crease: trunk.crease ?? SMOOTH,
    kind: cloth,
  });
  fig.trunkAt = [first, body.count]; // which of the body's numbers it is: a bare neck is shaded as it is where the two meet (neck-plain.js)
}
const PART_DETAIL = [0, 1, 2, 1]; // how finely a part is made, by the body's own level of detail
function partsBy({ putParts }) {
  if (putParts) return putParts;
  throw new Error('a look has `parts` or `shoulders`: hand the figure builder `putParts` of geometry/people/person-parts.js');
}
function buildBody(kit, look, seed, lod) {
  setCoarseness(lod);
  const body = new GB();
  body.sk = [];
  body.sk2 = [];
  body.skw = [];
  body.tg = [];
  const breadth = look.w || 1,
    gaunt = look.gaunt || 0, // starved: 0 to 1 (figure-trunk.js, figure-limbs.js)
    fem = look.fem ?? look.garb === 'gown',
    face = faceOf(kit, look, seed), // a known person's own (figure-person.js), whose skin is the body's too
    { skin, shade, lips, sheen } = skinOf(face ? { ...look, skin: face.skin } : look, fem, !!face);
  body.tagCol = skin;
  body.tags = new Map(); // what the body's other colours are made of, where that is not cloth (filled once they are known)
  const view = (bone, ox, oy, oz, M = null) => boneView(body, skin, bone, ox, oy, oz, M);
  const hair = C(look.hair ?? 0x2b2118),
    mainColour = C(look.c1 ?? 0x5a5a5a),
    secondColour = C(look.c2 ?? 0x33302c),
    metal = C(look.metal ?? 0x7b7f86),
    metalEdge = lod ? metal : metal.slice(),
    mail = !lod && look.mail ? C(0x737478) : null;
  const cloth = KIND[look.cloth] ?? KIND.wool,
    robe = face
      ? clothesOf(look, look.dressSeed ?? look.faceSeed ?? seed, kit.kinds).some(worn => worn.cut === 'robe')
      : look.garb === 'robe' || look.garb === 'gown',
    jerkin = look.garb === 'leather' && !look.bare,
    upperTo = jerkin ? JERKIN_HEM : BELT_Y, // how far down the trunk what is worn above the belt reaches
    top = look.bare ? skin : mainColour,
    shoulderBreadth = (fem ? 0.9 : 1) * breadth, // the breadth of the shoulders, and where each arm and leg hangs from the middle
    build = face ? buildOf(look, fem, face) : null, // a known person's own body, dressed in what their look `wears`
    sx = build ? build.sx : 0.172 * shoulderBreadth + 0.03,
    lx = build ? build.lx : 0.085 * breadth + 0.012,
    worn = look.bare ? null : (WORN[look.garb] ?? WORN.cloth),
    trunk = build
      ? null
      : trunkOf(
          { w: breadth, fem, bare: look.bare, belly: look.belly, gaunt, seed, ...worn },
          sx,
          shoulderOf({ w: breadth, fem, bare: look.bare, gaunt }),
          lod,
        );
  const faceSeed = look.faceSeed ?? seed,
    rand = mulberry32(faceSeed), // this person's own run of chances: their face is drawn from it,
    styled = mulberry32(faceSeed ^ 0x9e3779b9); //   and their hair from another, so that a change to one leaves the other be
  const fur = C(look.fur ?? 0x5a4632);
  const legViews = [view(SHIN_L, -lx, HIPS, 0), view(SHIN_R, lx, HIPS, 0)];
  const lower = robe ? mainColour : look.legs === 'bare' ? skin : secondColour; // legs may be bare under furs
  const fig = {
    kit,
    body,
    L: look,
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
    w: breadth,
    gaunt,
    sw: shoulderBreadth,
    sx,
    HY: NECK_TOP,
    age: ageOf(look, skin, hair),
    /** How far out the skin of a plain head's neck is (neck-shape.js). */
    neckAt: face
      ? null
      : neckRound(
          neckNumbers({ ...look, age: ageOf(look, skin, hair), proportions: proportionsOf(look) }, fem ? 1 : 0),
          fem ? 1 : 0,
          !!look.bare,
        ),
    sheen,
    // for what is worn and carried
    c1: mainColour,
    c2: secondColour,
    // the sleeves' cloth: a jerkin is worn over a shirt, in the look's `shirt` or a paler cloth of the jerkin's own colour
    // what the look's cloth is (`cloth`: 'linen' or 'silk'; wool unless it says), and its shirt's under a jerkin
    cloth,
    shirtCloth: jerkin ? KIND.linen : cloth,
    shirt:
      mail ??
      (!jerkin ? mainColour : look.shirt !== undefined ? C(look.shirt) : [0, 1, 2].map(i => lerp(mainColour[i], UNDER[i], SHIRT_PALER))),
    fur,
    // the skin worn across the shoulders over furs: another beast's than the furs below when the look names one (`pelt`)
    pelt: look.pelt != null ? C(look.pelt) : fur,
    boot: C(look.boot ?? 0x2a221c), // what the feet are shod or wrapped in
    wood: C(0x5a4028),
    steel: C(0xc8ccd2),
    robe,
    lx,
    trunk,
    legView: legViews,
    tool: toolCarried(look, kit.kinds),
    hand: handOf(look.hands?.joints, look.hands?.fingers), // which hands it has: the bones of each finger, and how many fingers
  };
  const stiff = garmentTag(0, KIND.leather),
    plate = garmentTag(0, KIND.plate);
  for (const hide of [fig.leather, fig.boot]) body.tags.set(hide, stiff);
  for (const iron of [fig.metal, fig.steel]) body.tags.set(iron, plate);
  if (!lod) body.tags.set(metalEdge, garmentTag(1, KIND.plate));
  if (mail) body.tags.set(mail, garmentTag(0, KIND.mail));
  if (jerkin) body.tags.set(mainColour, stiff); // a jerkin's leather does not fall in a cloth's folds
  if (look.garb === 'fur' && look.cloth) for (const hide of [fig.fur, fig.pelt]) body.tags.set(hide, garmentTag(0, cloth)); // furs of the stuff the look names: hides, not a weave
  let head, cut;
  if (build) {
    const dressed = dressPerson(fig, build);
    fig.trunk = dressed.trunk;
    fig.clear = dressed.clear;
    head = buildPerson(fig, face, build, dressed);
    cut = dressHead(fig, head);
    wornItems(fig);
    heldGear(fig);
  } else {
    plainTrunk(fig, y => (y < upperTo ? lower : top));
    dressBody(fig);
    head = buildHead(fig);
    cut = dressHead(fig, head);
    wornItems(fig);
    arms(fig);
    if (!robe) legs(fig);
    heldGear(fig);
    addCloak(fig);
  }
  setCoarseness(0);
  const parts = body.parts(true);
  kit.finish?.(parts, look); // the world's own last touch to the built arrays (createFigureBuilder, finish)
  shareSkin(parts);
  if (look.bodyFur) tagBodyFur(parts, lod);
  if (look.limbFolds) weightFolds(parts, bendingHands(look, fig.tool?.hold ?? null, fig.hand).bones, look.limbFolds);
  const built = {
    parts,
    sx,
    lx,
    robe,
    capeOut: build ? build.eased : 0,
    clear: build
      ? Math.max(build.clear, fig.clear)
      : robe
        ? skirtClear(fig, 'robe')
        : look.garb === 'tunic' || look.garb === 'armor'
          ? skirtClear(fig, 'tunic')
          : look.garb === 'fur'
            ? skirtClear(fig, 'fur')
            : 0,
    sheaths: fig.sheaths || null,
    lidA: head.lidA,
    lidRest: head.lidRest,
    eyeP: head.eyeP,
    browP: head.browP,
    seats: head.seats ?? null, // where glasses lie on a known person's nose and ears (head-seats.js)
    hs: cut,
    hands: fig.hands ?? null, // how a known person's hands are set on their arms (person-flesh.js)
    ...(fig.handSkin && { handSkin: fig.handSkin }), // the hands' own colour in a crowd, and which points are theirs (hand-poses.js)
    short: head.short ?? 0, // how short a known person's hair is, 0 to 1: a crowd's locks are drawn by it (crowd-weld.js)
    known: !!face, // the head is a known person's, whichever body this is
    paint: (look.dyed && kit.paints[look.tattoo]?.colour) || null, // the colour `parts.aPaint` says the strength of
    head: head.own ?? null, // a known person's near head, in skins of its own beside the body's
  };
  if (!look.parts && !look.shoulders) return built;
  partsBy(kit)(built, look, {
    ofCrowd: lod === 3 || (!!look.ofCrowd && !lod),
    ...{ detail: PART_DETAIL[lod], seed, skin, fem, hand: fig.hand, larger: handSizeOf(look) },
    bends: bendingHands(look, fig.tool?.hold ?? null, fig.hand),
    lefty: !look.dyed && !look.ofCrowd && !isRightHanded(look, seed), // (a crowd's people are all right-handed)
  });
  return built;
}

/**
 * A figure builder: builds a person's body as one skinned geometry from their `look`, the trunk (figure-trunk.js), the head
 * (figure-head.js, figure-headwear.js), the arms and hands, the legs and boots (figure-arms.js, figure-legs.js), with what they
 * wear (figure-clothes.js) and carry (figure-gear.js). A look that names its `people` has what the row of that people says of all of them
 * (people-look.js). What single people wear or are painted with comes in the kit; with none it builds plain people.
 *
 * The bodies it builds are plain numbers, names and typed arrays, so that a worker can build them and hand them to the page;
 * a world gives its workers and its page the same kit, and the same `hash`, or the two build different bodies.
 *
 * A look's `hands` say their `skin`, how many `fingers` they have beside the thumb, and the lengths of a finger's bones (`joints`,
 * figure-fingers.js HAND_JOINTS). `filedTeeth` are filed to points.
 * `parts` stand in the place of its head, arms, hands, legs and feet, and beside them (person-parts.js), and `shoulders` are the heights of its
 * shoulders, a pair of arms at each (more-arms.js).
 * A look's `proportions` are those its body has of its own: heads tall, breadth of shoulders, depth of chest, girth of waist, neck and
 * limbs, size of hands (body-proportions.js), of anyone with a face or a `person`; a plain body takes the head and hands of them.
 * A man who is `bare` to the waist shows the muscles of his chest, belly, back and arms (body-muscles.js): a middling man's, or as
 * much of them as his `proportions` name by `muscle`.
 * A look's `scar`, `wound` and its person's `scars` lie where they are seen on the person, +x their left, whichever their hand is.
 * `armBands` are bands of metal or hide round the arms of a near body, `{ left, right }`, each `{ heights, width, colour }`: their heights (figure units from the
 * shoulder, so below 0) and how wide each is, on the wrist itself, under the end of a sleeve, where it is `bare`, and with a `dial` a watch: `{ colour, rim }`, `radius` and `high` in metres; `fingerRings` the rings on the first bones of the fingers, `{ left: { 1: 0xc8c4b8 } }`, by hand and finger, 0 the first; one may be told whole: `{ colour, wide, thick, stone: { colour, radius, long } }`, the sizes in metres and `long` how many times as long as broad the stone is.
 * `pendant` hangs one on a chain round the neck of a near body (neck-chain.js, pendant-part.js): its `form` or own `strokes`, `high`, `metal`, how far it `falls`, its `chain`.
 * A look with bodyFur grows a fine coat over its exposed trunk and limbs, leaving the face, hands and soles bare.
 * Optional anatomy on a look: `limbFolds` gives the signed forward bend, in figure metres,
 * halfway down each forearm and shin (left, right). Endpoints keep their solved hand and foot placements.
 * `legEnd` ends both legs at the knee or ankle; `onearm: 'shoulder'` ends the left arm at the shoulder.
 * A numeric `faceSeed` keeps bone structure, eye colour and default cut across outfits with different body seeds, and a `dressSeed` one set of clothes
 * across faces: what is left to chance in how they are cut and sewn goes by the face where nothing is said. `handAge` is how old their hands are, 0 to 1,
 * where those do not go by the face.
 * `barefoot` builds bare feet and `legs: 'bare'` also exposes the legs. A long cut with `helmHair`
 * hangs below a helmet; with `laid` the fall of long hair is laid out on the ground past the crown, for a figure that lies on its
 * back (figure-hair-far.js LAID). A head preset can omit its lower jaw with `jawless`. A look's `child` gives the face a child's
 * (head-presets.js `child`), and its skeleton a head larger for the body (head-traits.js, headSizeOf).
 * @param {object} [kit] - What the world adds.
 * @param {function(number, number): number} [kit.hash] - A seeded 2D hash in [0, 1) (math/numbers/random.js createHash): ragged hems,
 *   locks of hair. Default createHash(0).
 * @param {Object<string, import('./figure-mask.js').FaceMaskLook>} [kit.masks] - Fitted masks by name for a look's `mask`;
 *   a look may instead carry one of these rows directly. No masks by default.
 * @param {Object<string, object>} [kit.faces] - The faces of known people, by a look's `face`: each as person-head.js's
 *   PersonLook, its colours as 0xrrggbb, with its `hair` as person-hair.js's HairLook (figure-person.js). Default none.
 *   Someone with a face of their own has a body and clothes of their own too: a look's `wears` lists what they put on, the
 *   innermost first, each as `{ cut, colour }` with a garment's name (garment-kinds.js, GARMENTS, or one told of) and any of its own numbers,
 *   `cloth` (another stuff than it is usually of), `worn` (0 new, 1 rubbed and dusty), and `studs`, `buttons` or a cloak's `clasp`,
 *   each the colour of its metal. Default: a tunic, hose and boots.
 * @param {boolean | object} [kit.profile] - Whether every face has a natural profile, each its own (face-profile.js): `true`, or some of its measures. A look's `profile`
 *   says it for one. Without it a face is as the kit's own people have it.
 * @param {boolean} [kit.softHairline] - Whether the brows of one of a crowd thin out into the skin point by point, for a crowd that is drawn so
 *   (`createCrowdSystem`, `softHairline`); else a point near the brow is all of it or none.
 * @param {Object<string, object>} [kit.hairCuts] - Cuts of hair of the world's own, by a look's `hairStyle` or a face's `hair.cut`: rows like
 *   hair-cuts.js's CUTS, and `like`, the engine's cut that stands for it on a figure with no face or `person` of its own. Default none.
 * @param {Object<string, object>} [kit.beards] - Beards of the world's own, by a look's `beard` or a face's `hair.beard`: rows like
 *   hair-cuts.js's BEARDS, and `like`, as a cut's. Default none.
 * @param {Object<string, {colour: number[], at: function(number, number, number): number, around?: boolean}>} [kit.paints] - What is drawn on a
 *   face, by a look's `tattoo`: its colour and how strongly at a point of the face (millimetres from the head's middle: across,
 *   up, forward); it ends at the ears unless it goes `around` the head. Default none.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [kit.kinds] - The world's own list of kinds, where a page has more than one world: what a
 *   look's `item` names is one of the engine's tools (props/tool-kinds.js) or one this world has told of, what its `wears` names a garment
 *   (garment-kinds.js), and its `garb` a kind of clothes (clothes-of.js). Default the page's list.
 * @param {function(object): void} [kit.worn] - Builds what a look wears of the world's own before the arms, from the figure
 *   being built (`fig.body`, `fig.L`, `fig.lod`; gear-part.js's part and builder/aimed-frame.js's aimedFrame help).
 * @param {function(object, object): void} [kit.finish] - A last touch to the built arrays (GB.parts) of a look, before its
 *   skin is shared between its bones: colours along a grain, say.
 * @param {function(object, object): void} [kit.bareSkull] - Builds what a skull look (`skull`) with no hair wears on its head,
 *   from the figure and its head (figure-headwear.js's boneHelm, say).
 * @param {Function} [kit.putParts] - `putParts` of person-parts.js, for a world whose looks or peoples have `parts` or `shoulders` of their own: the makers of persons,
 *   crowds and streets hand it in, and a builder without it brings none of those parts into the page.
 * @returns {{kit: object, buildBody: Function}} buildBody(look, seed, lod): lod 1 is the far version, of
 *   about a sixth of the triangles, 2 one lighter yet, and for a look with a `person` 3 one between the near and the far; it returns the geometry's arrays (`parts`, GB.parts) and what the skeleton needs of them
 *   (rendering/people/figure-skeleton.js).
 */
function createFigureBuilder(kit = {}) {
  const resolved = {
    hash: createHash(0),
    paints: {},
    faces: {},
    hairCuts: {},
    beards: {},
    ...kit,
  };
  return {
    kit: resolved,
    buildBody: (look, seed, lod) => buildBody(resolved, builtLook(ofPeople(look, resolved.kinds), seed), seed, lod),
  };
}

export { createFigureBuilder };
