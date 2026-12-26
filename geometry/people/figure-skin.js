/**
 * A body's skin shared out between the bones its builders do not name, once it is built, so that it folds smoothly at the
 * joints.
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { ARM_L, CHEST, FOOT_L, FOOT_R, HAIR, PELVIS, ROOT, SHIN_L, SHIN_R, TOE_L, TOE_R } from '../bodies/figure-bones.js';
import { HAIR_FAR, SHORT_FUR, isHair } from './hair-tags.js';
import { PLAIN_SKIN_TAG } from './skin-pattern-tags.js';

// A body's skin shared out between the bones its builders do not name, once it is built (figure-body.js). Every
// builder of the trunk and of what is worn on it weights its points to the figure's root: here each point's share of the root
// goes by its height to the hips (PELVIS) and the chest (CHEST), blended through the waist, so that the shoulders can turn
// against the hips and the ribs rise with a breath; what hangs below the fork (a robe's skirts, a coat's tails) goes with the
// hips less and less down to its hem, which keeps to the figure's middle. A boot is built on its shin: its share below the
// ankle goes to the foot, and before the ball of the foot to the toes, so that a foot can lie flat, land on its heel and roll
// up onto its toes. Hair that hangs below the nape (a fall of long hair, a tail, a plait) is built on the body, so that a turn
// of the head does not drag it through the shoulders: its share of the body goes to a bone at the nape that swings, more the
// lower it hangs. Plain arithmetic on a geometry's arrays (GB.parts), for the pool's workers. Heights and depths are figure
// units (a figure of full size stands 1.8 m), a depth measured forward from the leg's line.
const WAIST = [1.0, 1.22], // from the belt, wholly the hips', up to the lowest ribs, wholly the chest's
  SKIRT = [0.3, 0.8], //     from a hem, which keeps this share of the hips' motion, up to the fork
  HEM_SHARE = 0.35,
  BOOT = [0.075, 0.14], //   heights between which a boot's leg gives way to its foot,
  INSTEP = [0.04, 0.1], //   depths before the leg from which a boot is its foot whatever the height,
  BALL = [0.105, 0.145], //  and between which the foot gives way to the toes
  HANGS = [1.47, 1.3], //    heights from which hair begins to swing, down to where it swings wholly
  SLOTS = 4; //              bones a point may have (a geometry's skinIndex and skinWeight)

/**
 * How much of the trunk at a height is the chest's: none up to the belt, all of it from the lowest ribs.
 *
 * @param {number} y The height, metres in the figure's own size.
 */
const chestShare = y => sstep(WAIST[0], WAIST[1], y);
// Splits the weight a point has in the slot `at` between the bones `first` (its `share`) and `second`: the larger part stays in
// the slot, the smaller goes into the point's free slot.
function split(bones, weights, at, free, first, second, share) {
  const whole = weights[at],
    one = Math.round(whole * share),
    other = whole - one,
    firstLarger = one >= other;
  bones[at] = firstLarger ? first : second;
  if (Math.min(one, other) && free >= 0) {
    weights[at] = Math.max(one, other);
    bones[free] = firstLarger ? second : first;
    weights[free] = Math.min(one, other);
  }
}
// The first slot of the point at `k` that holds no weight, or -1.
function freeSlot(weights, k) {
  for (let s = 0; s < SLOTS; s++) if (!weights[k + s]) return k + s;
  return -1;
}
const FEET = { [SHIN_L]: [FOOT_L, TOE_L], [SHIN_R]: [FOOT_R, TOE_R] };
// How much of a point under the shin goes with the toes, the rest of it with the foot; or, behind them, how much with the foot.
const footShares = (y, z) => [sstep(BALL[0], BALL[1], z), Math.max(sstep(BOOT[1], BOOT[0], y), sstep(INSTEP[0], INSTEP[1], z))];

/**
 * Shares every point's weight on the root between the hips, the chest and the root, and on a shin between the shin, the foot and the
 * toes, in place. The larger share takes the old bone's place among the point's bones, so the first bone of a point of the trunk is
 * still one of the trunk's.
 *
 * @param {object} parts The skin's arrays; changed.
 */
function shareSkin(parts) {
  const { position, skinIndex: bones, skinWeight: weights, aTag: tags } = parts,
    points = bones.length / SLOTS;
  for (let v = 0; v < points; v++) {
    const k = v * SLOTS,
      y = position[v * 3 + 1],
      z = position[v * 3 + 2];
    let root = -1,
      shin = -1;
    for (let s = SLOTS - 1; s >= 0; s--) {
      if (!weights[k + s]) continue;
      const bone = bones[k + s];
      if (bone === ROOT) root = k + s;
      else if ((bone === SHIN_L || bone === SHIN_R) && y < BOOT[1]) shin = k + s;
    }
    if (root >= 0 && y < HANGS[0] && isHair(tags[v])) {
      // hanging hair: what does not swing stays with the root, to be shared out below
      const free = freeSlot(weights, k);
      split(bones, weights, root, free, HAIR, ROOT, sstep(HANGS[0], HANGS[1], y));
      if (bones[root] !== ROOT) root = free >= 0 && bones[free] === ROOT && weights[free] ? free : -1;
    }
    if (root >= 0) {
      if (y >= WAIST[0]) split(bones, weights, root, freeSlot(weights, k), CHEST, PELVIS, chestShare(y));
      else split(bones, weights, root, freeSlot(weights, k), PELVIS, ROOT, lerp(HEM_SHARE, 1, sstep(SKIRT[0], SKIRT[1], y)));
    }
    if (shin >= 0) {
      const [foot, toes] = FEET[bones[shin]],
        [onToes, onFoot] = footShares(y, z);
      if (onToes > 0) split(bones, weights, shin, freeSlot(weights, k), toes, foot, onToes);
      else split(bones, weights, shin, freeSlot(weights, k), foot, bones[shin], onFoot);
    }
  }
}

/**
 * The bones a point of a bare leg follows, its shin's share gone over to the foot and the toes where it is theirs.
 *
 * @param {number[]} bones Bone then share, by turns.
 * @param {number} y How high it is on the body as it is bound, metres.
 * @param {number} z How far forward.
 * @returns {number[]} The same way.
 */
function footed(bones, y, z) {
  if (y >= BOOT[1]) return bones;
  const out = [];
  for (let i = 0; i < bones.length; i += 2) {
    const [bone, share] = [bones[i], bones[i + 1]],
      [onToes, onFoot] = footShares(y, z);
    if (!FEET[bone]) out.push(bone, share);
    else if (onToes > 0) out.push(FEET[bone][1], share * onToes, FEET[bone][0], share * (1 - onToes));
    else out.push(FEET[bone][0], share * onFoot, bone, share * (1 - onFoot));
  }
  return out;
}

/**
 * Give exposed skin on the limbs and trunk the figure material's fine strands, laid along the body.
 *
 * @param {object} parts The skin's arrays; changed.
 * @param {number} lod The level of detail, 0 the finest.
 */
function tagBodyFur(parts, lod) {
  const { aTag, position, skinIndex } = parts;
  for (let i = 0; i < aTag.length; i++) {
    if (aTag[i] !== PLAIN_SKIN_TAG) continue;
    const bone = skinIndex[i * 4];
    if (bone !== ROOT && bone !== CHEST && bone !== PELVIS && (bone < ARM_L || bone > SHIN_R)) continue;
    const k = i * 3;
    aTag[i] = lod
      ? HAIR_FAR
      : SHORT_FUR + 0.25 + 0.23 * Math.tanh(2.3 * position[k] + 1.4 * position[k + 2] + 0.05 * Math.sin(7 * position[k + 1]));
  }
}

export { chestShare, footed, shareSkin, tagBodyFur };
