/**
 * Clothes by themselves, cut and hung as those of the engine's people are: one garment, or all that somebody wears, one thing over another.
 * For a stand in a shop, a scarecrow, a doll, a statue, or a body of your own.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { clothes, garment } from 'roamwright/geometry/people/garment-part.js';
 *
 * const into = new GeometryBuilder();
 * garment(into, { cut: 'coat', colour: 0x3f6fae, hem: 0.3, buttons: 0xc9a13b });
 * clothes(into, { wears: [{ cut: 'hose', colour: 0x2a2622 }, { cut: 'tunic', colour: 0x7a4a2a }, { cut: 'belt', colour: 0x33261a }] });
 * ```
 *
 * The first of a cut takes a while, for its cloth is let fall and settles; after that it only has to be fitted. Build in a worker where a
 * page is running.
 *
 * @level part
 * @need clothes with nobody in them, or on a body of my own
 * @module
 */
import { Matrix4, Vector3 } from 'three';
import {
  ARM_L,
  ARM_R,
  BELT,
  CAPE_L,
  CAPE_R,
  CLOAK,
  CLOAK_LOW,
  FOREARM,
  FORE_L,
  FORE_R,
  HAND_L,
  HAND_R,
  LEG_L,
  LEG_R,
  ROOT,
  SHIN_L,
  SHIN_R,
  SHOULDERS,
  UPPER_ARM,
} from '../bodies/figure-bones.js';
import { definePart } from '../builder/assemble.js';
import { KIND, garmentTag } from '../bodies/garment-tags.js';
import { C } from '../builder/primitives.js';
import { createBuild } from './body-build.js';
import { headOffset, proportionsOf } from './body-proportions.js';
import { dress } from './dressing.js';
import { lineRound, piecesRound } from './figure-straps.js';
import { ankleHeight } from './foot-place.js';
import { finished, putOn } from './garment-finish.js';
import { createWearer } from './garment-sew.js';
import { wristOf } from './hand-skin.js';
import { AS_LAID } from './laid-sheet.js';
import { FOLLOWS, outfitOf } from './outfit.js';
import { BELT_AT } from './wardrobe.js';
import { boundTo } from './worn-bones.js';

const LODS = [0, 3, 1], // the engine's own levels of a person for a part's three
  LINING = { in: 0.004, light: 0.5 }, // how far within its cloth a garment's inner side lies, and how light that is
  NECK = [1.479, -0.023], // where the foot of a neck stands: its height, and how far forward
  UNDYED = 0x8a7a62, // what is worn, where nobody says its colour
  WOMANS_FOOT = [0.92, 0.95], // how long and how broad beside a man's
  NEAR = 0.02, // how near the ankle's height a leg is measured at
  WAIST = BELT_AT - 0.005,
  MOVED = ['arms', 'fores', 'hands', 'thighs', 'shins', 'skirt', 'cloak'];

// What both parts are told of whoever would wear it.
const WEARER = {
  fem: [false],
  build: [1, 0.6, 2, 'times'],
  belly: [0, 0, 0.3, 'm'],
  gaunt: [0, 0, 1],
  size: [1, 0.05, 60, 'times'],
  proportions: [null],
  lined: [true],
  bones: [null],
  kinds: [null],
};

// The caller's bone for each of the figure's: one not named goes with the one it grows out of. The wearer's own right is the side x < 0.
function bonesOf({ bone, bones }) {
  const {
      arms = [bone, bone],
      fores = arms,
      hands = fores,
      thighs = [bone, bone],
      shins = thighs,
      skirt = bone,
      cloak = bone,
      ...rest
    } = bones ?? {},
    [unknown] = Object.keys(rest);
  if (unknown) throw new Error(`clothes: bones has no "${unknown}". It takes ${MOVED.join(', ')}.`);
  return new Map([
    [ROOT, bone],
    [ARM_L, arms[0]],
    [ARM_R, arms[1]],
    [FORE_L, fores[0]],
    [FORE_R, fores[1]],
    [HAND_L, hands[0]],
    [HAND_R, hands[1]],
    [LEG_L, thighs[0]],
    [LEG_R, thighs[1]],
    [SHIN_L, shins[0]],
    [SHIN_R, shins[1]],
    [BELT, skirt],
    [CLOAK, cloak],
    [CLOAK_LOW, cloak],
    [CAPE_L, cloak],
    [CAPE_R, cloak],
  ]);
}

// The inner side of a garment with nobody in it, which is looked into at the neck and the hem: near by all of it, for the parts of it that
// what is worn over it hides from without are what is seen from within.
function line(into, { made, finish, clothing, kind, goes, cut, seen }, build, far) {
  const whole =
      far || seen.length === made.index.length
        ? finish
        : finished(made, { seen: made.index, bones: FOLLOWS[goes](build, 1, cut), hems: false }),
    { kept, corners, follows } = whole,
    count = kept.length,
    turned = [];
  for (let t = 0; t < corners.length; t += 3) {
    const [a, b, c] = [corners[t], corners[t + 1], corners[t + 2]];
    if (a < count && b < count && c < count) turned.push(a, c, b);
  }
  putOn(
    into,
    { at: made.at.map((v, k) => v - made.normal[k] * LINING.in), normal: made.normal.map(v => -v) },
    build,
    { ...whole, corners: turned, rims: [], follows: follows.slice(0, count), light: whole.light.map(v => v * LINING.light), lines: null },
    { colour: C(clothing.colour), tag: garmentTag(0.2, KIND[kind]), thick: 0 },
  );
}

// Where a limb goes out of the clothes, in the figure's metres: a hand and an arm point along +z, the back of the hand out from the side.
function limbJoint(build, side, down, bone, eased) {
  const joint = new Matrix4()
    .makeBasis(new Vector3(0, 0, -side), new Vector3(side, 0, 0), new Vector3(0, -1, 0))
    .setPosition(side * build.sx, SHOULDERS - down, 0);
  return eased ? joint.premultiply(new Matrix4().set(...build.fromBind.get(bone), 0, 0, 0, 1)) : joint;
}

// Where a leg ends over its foot, and how broad and deep it is there.
function legEnd({ at, net }, side, height) {
  const [low, high] = [
    [Infinity, Infinity],
    [-Infinity, -Infinity],
  ];
  for (let i = 0; i < at.length; i += 3) {
    if (at[i] * side < 0 || Math.abs(net.at[i + 1] - height) > NEAR) continue;
    [at[i], at[i + 2]].forEach((v, k) => {
      low[k] = Math.min(low[k], v);
      high[k] = Math.max(high[k], v);
    });
  }
  return { x: (low[0] + high[0]) / 2, z: (low[1] + high[1]) / 2, wide: high[0] - low[0], deep: high[1] - low[1] };
}

// All the places where something may stand on the clothes, in the builder's space.
function jointsOf(wearer, { at, size, proportions, fem, build: broad, detail }, moves, eased) {
  const { build } = wearer,
    // as far out as they are large, and themselves of no size: what stands there is told its own
    onto = (own, bone, of = {}) => {
      const place = own.clone().setPosition(new Vector3().setFromMatrixPosition(own).multiplyScalar(size));
      return { at: at ? place.premultiply(at) : place, bone: moves.get(bone), ...of };
    },
    upright = (x, y, z) => new Matrix4().makeTranslation(x, y, z),
    [up, forward] = headOffset(proportions),
    bound = build.hung(wearer.at, wearer.bones),
    height = ankleHeight(fem ? WOMANS_FOOT[0] : 1, Math.sqrt(broad) * (fem ? WOMANS_FOOT[1] : 1)),
    round = lineRound(wearer, { at: [0, WAIST, 0], tilt: [0, 1, 0], wide: 0.045 }, piecesRound(detail > 0)),
    reach = k => round.reduce((most, { at }) => Math.max(most, Math.abs(at[k])), 0) * 2 * size,
    joints = {
      neck: onto(upright(0, NECK[0] + up, NECK[1] + forward), ROOT),
      waist: onto(upright(0, WAIST, 0), ROOT, {
        wide: reach(0),
        deep: reach(2),
        line: round.map(({ at, lean, ...rest }) => ({
          ...rest,
          at: [at[0] * size, (at[1] - WAIST) * size, at[2] * size],
          lean: lean * size,
        })),
      }),
    };
  for (const [name, side, arm, fore, hand, shin] of [
    ['right', -1, ARM_L, FORE_L, HAND_L, SHIN_L],
    ['left', 1, ARM_R, FORE_R, HAND_R, SHIN_R],
  ]) {
    const { x, z, wide, deep } = legEnd(wearer, side, height),
      form = wristOf({ at: bound, bones: wearer.bones }, side, build.sx);
    joints[`${name}Shoulder`] = onto(limbJoint(build, side, 0, arm, eased), arm);
    joints[`${name}Wrist`] = {
      ...onto(limbJoint(build, side, UPPER_ARM + FOREARM, fore, eased), hand),
      round: form?.map(far => far * size) ?? null,
    };
    joints[`${name}Ankle`] = onto(upright(x, height, z), shin, { wide: wide * size, deep: deep * size });
  }
  return joints;
}

// Puts what is worn on somebody of the build told, writes it without them, and tells where a body goes on.
function stand(into, own, wears) {
  const { fem, detail, size, kinds, seed, bones } = own,
    lod = LODS[Math.round(detail)],
    proportions = proportionsOf(own),
    made = createBuild({ w: own.build, fem: fem ? 1 : 0, belly: own.belly, gaunt: own.gaunt, proportions }),
    // clothes with no skeleton in them stay as they hang; a skeleton takes them as it binds them, its arms straight down
    build = bones ? made : { ...made, ...AS_LAID },
    worn = wears.map(one => ({ colour: UNDYED, ...one })),
    wearer = createWearer(made),
    frame = (own.at ?? new Matrix4()).clone().scale(new Vector3(size, size, size)),
    moves = bonesOf(own);
  boundTo(into, { at: frame, moves }, () => {
    const { pieces } = dress(into, {
      build,
      wearer,
      clothes: worn,
      outfit: outfitOf(worn, made.fem, lod, 1, kinds ?? undefined),
      trails: 1,
      far: detail > 1,
      seed,
      kinds: kinds ?? undefined,
    });
    if (own.lined) for (const piece of pieces) line(into, piece, build, detail > 0);
  });
  return jointsOf(wearer, { ...own, proportions }, moves, !bones);
}

/**
 * All that somebody wears, the innermost first. It stands as they would: its feet at the origin, y up, facing +z, the arms at ease.
 *
 * `wears` is a list of `{ cut, colour }` with any of that garment's own numbers, as a look's (docs/garments.md): a `belt`, a `baldric` and a
 * cloak among them. `kinds` is the world's own list of garments (runtime/kinds/kinds.js) where it is not the page's, `todaysGarments()` for one.
 *
 * It is cut for somebody of that `build`, `belly`, `gaunt`, `proportions` and `size` (times a grown one's), `fem` a woman. `lined: false` leaves
 * out its inner side, which nobody sees with a body in it.
 *
 * On a skeleton: `bone` moves the trunk, and `bones` names the others, two by two, the wearer's own right first: `arms`, `fores`, `hands`,
 * `thighs`, `shins`; and `skirt` and `cloak`, one each. It is then as the engine's figure is bound, its arms straight down.
 *
 * Joints: `neck`, where a head stands; `rightShoulder` and `leftShoulder` for an arm in its sleeve, bent 0.24; `rightWrist` and `leftWrist` for a
 * hand alone; `rightAnkle` and `leftAnkle` for a foot; and `waist`, for a belt, which lies on all that is worn.
 */
export const clothes = definePart(
  'clothes',
  {
    wears: [
      [
        { cut: 'hose', colour: 0x3a342c },
        { cut: 'boots', colour: 0x33261a },
        { cut: 'tunic', colour: 0x7a5a3a },
        { cut: 'belt', colour: 0x33261a },
      ],
    ],
    ...WEARER,
  },
  (into, own) => stand(into, own, own.wears),
);

/**
 * One garment: `cut` is its name (garment-kinds.js, GARMENTS, or one a world told of), `colour` its colour, `cloth` what it is made of (a name
 * of `KIND`, garment-tags.js), and `aged` how worn it is, 0 to 1.
 *
 * Its numbers are the garment's own where nothing is said, in metres on a middling body 1.8 m tall: `hem` the height it ends at, `sleeve` how
 * far down the arm it goes (0 for none), `drop` how deep it is cut at the neck, `collar` how much higher it stands there, `wide`, `flare` and
 * `arms` how many times the body's girth it is round the trunk, at its hem and round the arms, `ragged` how torn its edges are, `belted` whether
 * it is drawn in at the waist and `cuffs` at the wrists; `buttons`, `studs` and `clasp` are the colours of those. `numbers` are any others it
 * knows (wardrobe.js). For whom it is cut, how it stands and its joints are as `clothes` has them.
 */
export const garment = definePart(
  'garment',
  {
    cut: ['tunic'],
    colour: [0x7a5a3a],
    cloth: [null],
    aged: [null, 0, 1],
    hem: [null, 0, 1.4, 'm'],
    sleeve: [null, 0, 0.7, 'm'],
    drop: [null, 0, 0.4, 'm'],
    collar: [null, 0, 0.12, 'm'],
    wide: [null, 1, 2, 'times'],
    flare: [null, 1, 2.5, 'times'],
    arms: [null, 1, 2, 'times'],
    ragged: [null, 0, 1],
    belted: [null],
    cuffs: [null],
    buttons: [null],
    studs: [null],
    clasp: [null],
    numbers: [{}],
    ...WEARER,
  },
  (into, own) => {
    const { cut, colour, aged, numbers } = own,
      said = Object.fromEntries(
        ['cloth', 'hem', 'sleeve', 'drop', 'collar', 'wide', 'flare', 'arms', 'ragged', 'belted', 'cuffs', 'buttons', 'studs', 'clasp']
          .filter(word => own[word] !== null)
          .map(word => [word, own[word]]),
      );
    return stand(into, own, [{ ...numbers, ...said, ...(aged === null ? {} : { worn: aged }), cut, colour }]);
  },
);
