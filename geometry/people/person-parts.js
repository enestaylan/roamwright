/**
 * What a person is put together from: the trunk, and on its joints the head, the arms with their hands and the legs with their feet. A people's row
 * (motion/crowds/crowd-kinds.js) or a single look has `parts`: another part in the place of any of these, words for the engine's own (a hand with three
 * fingers), null for none, or parts beside them, each on the joint it names. The body is built as it always is, what stands in for one of its
 * parts takes that one's place on its bones, and everything else is the person's own: clothes, face, size, and the way they move.
 *
 * ```js
 * import { BONES } from 'roamwright/geometry/bodies/figure-bones.js';
 * import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
 * import { hand } from 'roamwright/geometry/people/hand-part.js';
 * import { putParts } from 'roamwright/geometry/people/person-parts.js';
 *
 * const parts = { feet: { toes: 3 }, leftHand: null, third: { part: hand, on: 'trunk.back' } };
 * const body = createFigureBuilder({ putParts }).buildBody({ garb: 'tunic', parts }, 7, 1); // for all it builds: the look has them
 * const other = createFigureBuilder().buildBody({ garb: 'tunic' }, 7, 1); // or on one body, by itself
 * const bends = { left: -1, right: -1, bones: BONES }; // no fingers of theirs bend
 * putParts(other, { parts }, { detail: 1, seed: 7, skin: [0.6, 0.4, 0.3], bends, hand: { count: 4 }, larger: 1 });
 * console.log(other.joints.head.crown);
 * ```
 *
 * A name in the plural stands for both sides (`arms`, `hands`, `legs`, `feet`), `leftHand` and its like for one. A part is told the `side` it is
 * on, and offered the person's own `skin`, `hairColour`, `age` in years, `build`, `fem`, `gaunt` and `seed`; it takes those it knows.
 *
 * @level part
 * @need another head, hand, arm, leg or foot for a person, or horns, a tail and wings beside them
 * @module
 */
import * as THREE from 'three';
import { clamp } from '../../math/numbers/scalar.js';
import { assemble, definePart } from '../builder/assemble.js';
import { GeometryBuilder } from '../builder/builder.js';
import * as BONE from '../bodies/figure-bones.js';
import { arm } from './arm-part.js';
import { foot } from './foot-part.js';
import { yearsOf, hand } from './hand-part.js';
import { isHair } from './hair-tags.js';
import { HEAD_PARTS, head as wholeHead } from './head-part.js';
import { leg } from './leg-part.js';
import { growArms } from './more-arms.js';
import { appended, cornersOf, shareOn } from './skinned-arrays.js';

const { ANKLE, FOREARM, HEAD, HIPS, SHOULDERS, UPPER_ARM } = BONE,
  FOOT_TOP = 0.133, // the height over the sole at which a foot takes over from the shin (metres)
  EYES_AT = [0.19, 0.092], // a head part's eyes over the foot of its neck and before it
  CROWN = 0.112, // the crown over the eyes,
  CROWN_BACK = 0.085, // and behind them
  SKIN = 1, // the tag of what is dyed with its wearer's skin
  APART = 0.12, // how far a colour's own hue may lie from the skin's and be skin still
  HALF = 0.5,
  HIP = 0.85; // how much of a point is the thigh's that goes with it: the fork between two legs is the trunk's
const frame = (x, y, z, turn = null) => {
  const at = new THREE.Matrix4().makeTranslation(x, y, z);
  return turn ? at.multiply(turn) : at;
};
const UP = new THREE.Matrix4().makeRotationX(-Math.PI / 2),
  BACK = new THREE.Matrix4().makeRotationY(Math.PI),
  // an arm goes out of its shoulder downwards, its elbow bending to the front, and a leg out of its hip, its knee to the front
  ARM_DOWN = [
    new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, -1, 0)),
    new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, -1, 0)),
  ],
  LEG_DOWN = new THREE.Matrix4().makeRotationX(Math.PI / 2);

/** A head with its face, eyes, hair and beard as one part, with the joints of its face, and `horns`, a place on either side of its crown. */
const head = definePart(
  'head',
  Object.assign({}, ...Object.values(HEAD_PARTS).map(({ part }) => part.takes), {
    eyes: [undefined],
    hair: [undefined],
    beard: [undefined],
    face: [undefined],
  }),
  (into, { at, bone, detail, seed, fits: _, ...told }) => {
    const said = Object.fromEntries(Object.entries(told).filter(([name, value]) => value !== undefined && value !== TAKES[name])),
      { face } = wholeHead(into, { at, bone, detail, seed, ...said });
    return { ...face, horns: hornsOn(face.crown) };
  },
);
const TAKES = Object.fromEntries(Object.entries(head.takes).map(([name, [first]]) => [name, first]));
function hornsOn({ at, bone }) {
  return [-1, 1].map(side => ({
    at: at
      .clone()
      .multiply(new THREE.Matrix4().makeRotationY(side * 0.5))
      .multiply(frame(0, 0, -0.012)),
    wide: 0.03,
    deep: 0.03,
    bone,
  }));
}

/** The engine's own part for each of a person's, by what stands in its place where a row has words for it and no `part`. */
export const PERSON_PARTS = Object.freeze({ head, arms: arm, hands: hand, legs: leg, feet: foot });

const SIDES = ['left', 'right'],
  PAIRS = { arms: 'Arm', hands: 'Hand', legs: 'Leg', feet: 'Foot' },
  ENDS = { Arm: 'Hand', Leg: 'Foot' }, // what goes with a limb that is another's: a hand and a foot of the engine's fit any wrist and ankle
  LIMB = Object.fromEntries(Object.entries(PAIRS).map(([plural, one]) => [one, PERSON_PARTS[plural]]));

// The rows by the name of one part each: `hands` said for both sides, and `leftHand` for that one over it.
function rowsBySide(parts) {
  const rows = {};
  for (const [name, row] of Object.entries(parts)) if (PAIRS[name]) for (const side of SIDES) rows[side + PAIRS[name]] = row;
  for (const [name, row] of Object.entries(parts)) if (!PAIRS[name]) rows[name] = row && rows[name] ? { ...rows[name], ...row } : row;
  for (const side of SIDES)
    for (const [limb, end] of Object.entries(ENDS))
      if (rows[side + limb] !== undefined && rows[side + end] === undefined) rows[side + end] = rows[side + limb] && {};
  return rows;
}

// The bones of each part of the body that is modelled on the side of -x (0) or of +x (1).
const bonesOf = ({ bends, fingers }, side) => {
  const of = (...names) => names.map(name => BONE[`${name}_${side ? 'R' : 'L'}`]),
    first = side ? bends.right : bends.left;
  return {
    Arm: of('ARM', 'FORE'),
    Hand: [...of('HAND', 'OPEN'), ...(first < 0 ? [] : Array.from({ length: fingers }, (_, i) => first + i))],
    Leg: of('LEG', 'SHIN'),
    Foot: of('FOOT', 'TOE'),
  };
};
const HEAD_ALL = [HEAD, BONE.LIDS, BONE.JAW, BONE.BROW_L, BONE.BROW_R, BONE.MOUTH_L, BONE.MOUTH_R, BONE.EYE_L, BONE.EYE_R, BONE.HAIR],
  // clothes stay on an upper arm and a thigh that are another's, and a hat on a head
  LEAVES = new Set([BONE.ARM_L, BONE.ARM_R, BONE.LEG_L, BONE.LEG_R, HEAD]);

// Takes away the skin that follows the bones `gone`, and the clothes with it but where they stay.
function without(arrays, gone, onlySkin = false) {
  const bones = new Set(gone),
    lower = new Set(gone.filter(bone => !LEAVES.has(bone))),
    index = cornersOf(arrays),
    { aTag, skinIndex } = arrays,
    leaves = i => {
      const tag = aTag && !onlySkin ? aTag[i] : 0;
      if (isHair(tag) && bones.has(HEAD)) return bones.has(skinIndex[i * 4]) || shareOn(arrays, i, bones) >= HALF;
      return (
        shareOn(arrays, i, tag < 0 ? lower : bones) >= (skinIndex[i * 4] === BONE.LEG_L || skinIndex[i * 4] === BONE.LEG_R ? HIP : HALF)
      );
    },
    kept = [];
  for (let t = 0; t < index.length; t += 3)
    if (!(leaves(index[t]) && leaves(index[t + 1]) && leaves(index[t + 2]))) kept.push(index[t], index[t + 1], index[t + 2]);
  return { ...arrays, index: new index.constructor(kept) };
}

// The joints of the body as it is, which other parts stand on.
function ownJoints(built, lefty) {
  const { sx, lx, eyeP, seats, parts } = built,
    nose = seats?.bridge ?? [0, eyeP[1] - 0.007, eyeP[2] + 0.024],
    fromNose = place => place.map((v, k) => v - nose[k]),
    // how far the trunk goes before the middle, or behind it, at a height
    seen = (y, way) => {
      let most = 0;
      for (const { position } of [parts, built.head?.flesh].filter(Boolean))
        for (let i = 0; i < position.length; i += 3)
          if (Math.abs(position[i + 1] - y) < 0.03 && Math.abs(position[i]) < 0.06) most = Math.max(most, way * position[i + 2]);
      return way * most;
    },
    sided = { left: lefty ? 1 : 0, right: lefty ? 0 : 1 }, // which side of the model each of theirs is
    way = side => (sided[side] ? 1 : -1),
    trunk = {
      neck: { at: frame(0, eyeP[1] - EYES_AT[0], eyeP[2] - EYES_AT[1]), wide: 0.115, deep: 0.12, bone: HEAD },
      chest: { at: frame(0, 1.3, seen(1.3, 1)), wide: 0.2, deep: 0.2, bone: BONE.CHEST },
      back: { at: frame(0, 1.32, seen(1.32, -1), BACK), wide: 0.2, deep: 0.2, bone: BONE.CHEST },
      wings: [-1, 1].map(s => ({
        at: frame(s * 0.075, 1.36, seen(1.36, -1) + 0.01, BACK.clone().multiply(new THREE.Matrix4().makeRotationY(-s * 0.7))),
        wide: 0.08,
        deep: 0.12,
        bone: BONE.CHEST,
      })),
      tail: { at: frame(0, 0.97, seen(0.97, -1) + 0.03, BACK), wide: 0.09, deep: 0.09, bone: BONE.PELVIS },
    },
    crown = { at: frame(0, eyeP[1] + CROWN, eyeP[2] - CROWN_BACK, UP), wide: 0.155, deep: 0.155, bone: HEAD },
    joints = {
      trunk,
      head: {
        neck: trunk.neck,
        crown,
        horns: hornsOn(crown),
        brow: { at: frame(0, eyeP[1] + 0.03, eyeP[2] + 0.02), wide: 0.05, deep: 0.05, bone: HEAD },
        bridge: {
          at: frame(...nose),
          wide: 0.02,
          deep: 0.02,
          bone: HEAD,
          // how far aside, up and forward of it the arms of glasses bend, and lie on the skull behind the ears
          ...(seats && { ears: fromNose(seats.ear), hook: [fromNose(seats.behind), fromNose(seats.tip)] }),
        },
        mouth: { at: frame(0, eyeP[1] - 0.067, eyeP[2] + 0.025), wide: 0.05, deep: 0.05, bone: HEAD },
        eyes: [-1, 1].map(s => ({ at: frame(s * eyeP[0], eyeP[1], eyeP[2]), wide: 0.0234, deep: 0.0234, bone: HEAD })),
        ears: [-1, 1].map(s => ({
          at: frame(s * 0.075, eyeP[1] - 0.008, eyeP[2] - 0.075, new THREE.Matrix4().makeRotationY((s * Math.PI) / 2)),
          wide: 0.06,
          deep: 0.06,
          bone: HEAD,
        })),
      },
    };
  for (const side of SIDES) {
    const own = sided[side],
      on = name => BONE[`${name}_${own ? 'R' : 'L'}`],
      shoulder = frame(way(side) * sx, SHOULDERS, 0, ARM_DOWN[own]),
      hip = frame(way(side) * lx, HIPS, 0, LEG_DOWN),
      down = far => shoulder.clone().multiply(frame(0, 0, far));
    trunk[`${side}Shoulder`] = { at: shoulder, wide: 0.12, deep: 0.12, bone: on('ARM') };
    trunk[`${side}Hip`] = { at: hip, wide: 0.17, deep: 0.17, bone: on('LEG') };
    joints[`${side}Arm`] = {
      shoulder: trunk[`${side}Shoulder`],
      elbow: { at: down(UPPER_ARM), bone: on('FORE') },
      wrist: { at: down(UPPER_ARM + FOREARM), wide: 0.0504, deep: 0.0356, bone: on('HAND') },
    };
    joints[`${side}Hand`] = { palm: { at: down(UPPER_ARM + FOREARM + BONE.PALM), wide: 0.07, deep: 0.07, bone: on('HAND') } };
    joints[`${side}Leg`] = {
      hip: trunk[`${side}Hip`],
      knee: { at: hip.clone().multiply(frame(0, 0, BONE.THIGH)), bone: on('SHIN') },
      ankle: { at: frame(way(side) * lx, FOOT_TOP, 0), bone: on('FOOT') },
    };
    joints[`${side}Foot`] = { instep: { at: frame(way(side) * lx, ANKLE, BONE.BALL / 2), wide: 0.06, deep: 0.06, bone: on('FOOT') } };
  }
  return { joints, sided };
}

// What a limb's part is told of the bones past its own, as far as it takes them.
function bonesFor(limb, own) {
  const on = name => BONE[`${name}_${own ? 'R' : 'L'}`];
  return {
    Arm: { fore: on('FORE'), palm: on('HAND'), chest: BONE.CHEST, size: 1 },
    Hand: { size: 1 },
    Leg: { shin: on('SHIN'), hips: BONE.PELVIS },
    Foot: { shin: on('SHIN'), ball: on('TOE'), size: 1 },
  }[limb];
}
const thatTake = ({ takes }, words) => Object.fromEntries(Object.entries(words).filter(([word]) => word in takes));

// A part whose points in the offered skin are dyed with their wearer's own in a crowd: `own`, whether the row says another skin.
function tagged(name, part, skin, own) {
  const most = Math.max(...skin, 1e-4),
    hue = skin.map(v => v / most);
  return definePart(name, part.takes, (into, told) => {
    const from = into.count / 3,
      made = part(into, told);
    if (own || !('skin' in part.takes)) return made;
    for (let i = from; i < into.count / 3; i++) {
      const colour = into.colours.subarray(i * 3, i * 3 + 3),
        light = Math.max(...colour, 1e-4);
      if (hue.every((v, k) => Math.abs(v - colour[k] / light) < APART * (k ? 1.5 : 1))) into.tg[i] = SKIN;
    }
    return made;
  });
}

/**
 * Puts the parts a look names in the place of a built body's own, and beside them, and gives it the further arms of its `shoulders` (more-arms.js).
 * @param {object} built What a figure builder gives (figure-body.js): changed, with its `joints` by the name of each part if there are `parts`, and
 *   where its further arms are (`moreArms`) if there are any.
 * @param {object} look The person's look, whose `parts` and `shoulders` are read.
 * @param {object} of
 * @param {number} of.detail 0 near, 1 in the middle, 2 far.
 * @param {boolean} [of.ofCrowd] Whether it is a crowd's body near by, whose hands are made for many.
 * @param {number} of.seed
 * @param {number[]} of.skin The person's skin, linear.
 * @param {boolean} of.fem
 * @param {{ right: number, left: number }} of.bends Which of their hands' fingers bend (figure-fingers.js, `bendingHands`).
 * @param {object} of.hand Which hands they have (`handOf`).
 * @param {number} of.larger How many times a common hand's size theirs are.
 * @param {boolean} of.lefty Whether they are drawn as they are modelled: whoever is right-handed is drawn turned over (motion/bodies/body-side.js).
 */
export function putParts(built, look, of) {
  if (look.parts) built.joints = jointsOfParts(built, look, of);
  if (look.shoulders) built.moreArms = growArms(built, look.shoulders, { bends: of.bends, fingers: of.hand.count });
}

// Puts the parts, and gives the joints of all of them.
function jointsOfParts(built, look, { detail, ofCrowd = false, seed, skin, fem, bends, hand: fingers, larger, lefty }) {
  const rows = rowsBySide(look.parts),
    { joints, sided } = ownJoints(built, lefty),
    recipe = Object.fromEntries(Object.entries(joints).map(([name, own]) => [name, { part: definePart(name, {}, () => own) }])),
    gone = [];
  for (const [name, row] of Object.entries(rows)) {
    const side = SIDES.find(one => name.startsWith(one)),
      limb = side && LIMB[name.slice(side.length)] ? name.slice(side.length) : null,
      own = side ? sided[side] : 0;
    if (limb) gone.push(...bonesOf({ bends, fingers: fingers.count }, own)[limb]);
    else if (name === 'head') gone.push(...HEAD_ALL);
    if (row === null) {
      if (joints[name]) recipe[name] = null;
      continue;
    }
    const { part = limb ? LIMB[limb] : PERSON_PARTS[name], on, ...words } = row;
    if (!part) throw new Error(`parts: "${name}" is no part of a person, and says no \`part\` of its own`);
    recipe[name] = {
      part: tagged(name, part, skin, words.skin !== undefined),
      on: on ?? standsOn(name, side, limb),
      ...(limb &&
        thatTake(part, {
          side: own ? 'left' : 'right',
          bears: larger,
          ...(ofCrowd && limb === 'Hand' && { fineness: 'crowd' }),
          ...bonesFor(limb, own),
        })), // (as it is modelled: +x is a left limb's side)
      ...words,
    };
  }
  if (gone.length) {
    built.parts = without(built.parts, gone);
    if (built.head) {
      built.head.flesh = without(built.head.flesh, gone, true);
      built.head.shade = without({ ...built.head.flesh, index: built.head.shade }, gone, true).index;
      if (rows.head !== undefined) hairless(built.head);
    }
    if (gone.includes(HEAD)) built.hs = '';
  }
  // the limbs stand on the trunk's joints and their ends on theirs, whatever order they were said in
  const order = ['trunk', 'head', ...SIDES.flatMap(side => Object.entries(ENDS).flatMap(([limb, end]) => [side + limb, side + end]))],
    whole = {};
  for (const name of [...order, ...Object.keys(recipe).filter(name => !order.includes(name))]) if (recipe[name]) whole[name] = recipe[name];
  const into = Object.assign(new GeometryBuilder(), { sk: [], sk2: [], skw: [], tg: [] }),
    made = assemble(
      into,
      whole,
      { seed, detail },
      {
        skin: new THREE.Color().fromArray(skin.map(v => clamp(v, 0, 1))).getHex(),
        hairColour: look.hair ?? 0x2b2118,
        age: yearsOf(look.age ?? 0.2, look.child),
        build: clamp(look.w || 1, 0.6, 2),
        fem: !!fem,
        gaunt: look.gaunt || 0,
      },
    );
  if (into.count) {
    const from = built.parts.position.length / 3;
    built.parts = appended(built.parts, into.parts(true));
    built.made = { from, to: built.parts.position.length / 3 };
  }
  return made;
}

// The joint a part of a person stands on where its row does not say.
function standsOn(name, side, limb) {
  if (name === 'head') return 'trunk.neck';
  if (limb === 'Arm') return `trunk.${side}Shoulder`;
  if (limb === 'Leg') return `trunk.${side}Hip`;
  if (limb) return limb === 'Hand' ? `${side}Arm.wrist` : `${side}Leg.ankle`;
  throw new Error(`parts: "${name}" says no joint to stand on: \`on: 'head.crown'\`, 'trunk.back', 'trunk.tail'`);
}

// A near head without its hair: one triangle that is a point, since a skin that draws nothing is one that has not come yet.
function hairless(own) {
  own.hair = { ...own.hair, index: new own.hair.index.constructor(3) };
  own.hairShade = new own.hairShade.constructor(3);
  own.always = 3;
}
