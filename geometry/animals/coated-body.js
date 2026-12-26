/**
 * The skin of a creature in a coat of hair: the body every limbed beast is sculpted as (geometry/animals/limbed-body.js), painted and grown over with hair, and what is set in
 * it and on it: eyes, ears, teeth, claws, horns and locks. Its vertices carry the tags of the kit's furred beasts, so the material and the herds that draw those draw it.
 * Arithmetic only, in steps (runtime/frames/in-steps.js).
 *
 * @level whole
 * @module
 */
import { Matrix4 } from 'three';
import { BONE } from '../../motion/animals/quadruped-rig.js';
import { GB } from '../builder/builder.js';
import { beastFace } from './beast-face.js';
import { HORN, TOOTH, spike } from './canine-face.js';
import { hideAt, squareTo, withSkin } from './creature-body.js';
import { creatureLocks } from './creature-locks.js';
import { unit } from '../../math/numbers/vectors.js';
import { digitLines } from './limb-flesh.js';
import { limbedBody } from './limbed-body.js';
import { limbedBones } from './limbed-landmarks.js';
import { creatureCoat } from './creature-coat.js';

const UNDER_HAIR = [0, 1, 2, 4], // the skin of `limbedBody` for each level
  LOCKS = [0, 620, 2800], // the tufts of a full coat at each detail, far to near,
  LOCK_WIDTH = [1, 2.1, 1], // and how broad: fewer of them have to keep the outline of a mane
  LOCK_STEPS = [1, 1, 2],
  OF_HEAD = { [BONE.jaw]: 'jaw' }; // the bones of a clawed beast's head a limbed one has too; all else of its face goes with the head

// A builder whose frame is so many metres to one of its lengths.
function builderAt(scale) {
  const into = new GB();
  into.sk = [];
  into.sk2 = [];
  into.skw = [];
  into.tg = [];
  into.M = new Matrix4().makeScale(scale, scale, scale);
  return into;
}

// What was drawn by the bones of a clawed beast's face, put on this one's.
function onOwnBones(into, from, bones) {
  const own = number => bones.indexOf(OF_HEAD[number] ?? 'head');
  for (const list of [into.sk, into.sk2]) for (let i = from; i < list.length; i++) list[i] = own(list[i]);
}

function claws(into, build, bones) {
  into.tv = TOOTH;
  for (const limb of build.limbs) {
    const { digits } = limb;
    if (!digits?.claw) continue;
    for (const line of digitLines(limb))
      for (const side of limb.single ? (Math.abs(line[3][0]) > 1e-4 ? [-1, 1] : [1]) : [-1, 1]) {
        const tip = line.at(-1),
          before = line.at(-2),
          way = unit([side * (tip[0] - before[0]), limb.hangs ? tip[1] - before[1] : 0.1, tip[2] - before[2]]);
        spike(into, [side * tip[0], limb.hangs ? tip[1] : 1.1 * tip[3], tip[2]], way, {
          bend: squareTo([0, -1, 0], way),
          long: digits.claw,
          thick: 0.7 * tip[3],
          colour: HORN,
          bone: bones.indexOf(limb.name + 'Digits' + (limb.single ? '' : side < 0 ? 'L' : 'R')),
          rows: 4,
        });
      }
  }
}

/**
 * One skin of a creature in a coat, made in steps.
 *
 * @param {object} build What `buildOfShape` (creature-shape.js) gives; its `hip` is the metres a hip height stands for, its `head` tells which ears and eyes it has.
 * @param {object} [options]
 * @param {number} [options.level=3] 1 one of a host, 2 an actor's far skin or a herd's middle one, 3 the near one.
 * @param {number} [options.finer=level] The level of the finest skin it is worn beside.
 * @param {(draw: object, body: object) => void} [options.dress] Draws more on it with `draw.raw`, in metres.
 * @param {import('./animal-options.js').AnimalKitOptions} [options.animals] The world's noise.
 * @returns {Generator<undefined, object>} Gives at its end the skin's arrays for `geometryOf`, in metres.
 */
function* coatedWork(build, { level = 3, finer = level, dress, animals } = {}) {
  const { landmarks: at, field, skin } = limbedBody(build),
    sculpted = yield* skin(UNDER_HAIR[level], UNDER_HAIR[finer]),
    detail = Math.max(0, level - 1),
    { coat, hide, landmarks, shaggy } = creatureCoat(build, detail, animals),
    bones = limbedBones(build),
    { hip, head } = build,
    into = builderAt(hip);
  yield;
  if (head.ear || head.eye) {
    beastFace(into, {
      ...{ look: { eye: build.cover.hair.eye ?? undefined }, landmarks, headTable: head, coat, detail, field },
      ...{ clawsOf: () => [], skin: hideAt(hide) },
    });
    onOwnBones(into, 0, bones);
  }
  if (detail > 1) claws(into, build, bones);
  yield;
  const count = Math.round(LOCKS[detail] * Math.min(1.4, shaggy));
  if (count)
    yield* creatureLocks(into, sculpted, {
      count,
      steps: LOCK_STEPS[detail],
      seed: coat.seed,
      grow: raisedBy(hide.grow, LOCK_WIDTH[detail]),
      lay: hide.lay,
      colour: hide.colour,
      scale: hip,
    });
  into.M = null; // what it wears is told in metres
  const body = { build, detail, bones, landmarks: at };
  for (const draw of build.worn) draw(into, body);
  dress?.(into, body);
  yield;
  return yield* withSkin(sculpted, hide.at, hip, into.parts(true));
}

// The coat's growth with no hackles: no bone raises them here.
const raisedBy = (grow, width) => (at, n, out) => {
  grow(at, n, out);
  out.half *= width;
  out.raised = -1;
};

export { coatedWork };
