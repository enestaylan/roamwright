/** Bodies, heads, hair, hands and clothes, and the crowds made of them: what `roamwright` gives of them. @module */

export { createFigureBuilder } from './figure-body.js';
export { weightFolds } from './figure-folds.js';
export { toolCarried } from './figure-gear.js';
export { severedHand } from './severed-hand.js';
export { SEVERED, severHead } from './severed-head.js';
export { wound } from './wound-part.js';
export { shackles } from './shackles.js';
export { boneHelm } from './figure-headwear.js';
export { addFaceMask } from './figure-mask.js';
export {
  PLAIN_SKIN_TAG,
  SKIN_PATTERN_MAX,
  SKIN_PATTERN_TAG,
  applySkinPattern,
  isSkinPattern,
  skinPatternTag,
} from './skin-pattern-tags.js';
export { hoodedCloak } from './loose-garment.js';
export { skullcap } from './skullcap.js';
export { CROWD_GEAR, crowdGearParts } from './crowd-dress.js';
export { bearerIn, createCrowdDresser } from './crowd-dresser.js';
export { farCrowdFigure } from './crowd-far.js';
export { buildCrowdLook, createCrowdLookBuilder } from './crowd-look.js';
export { DEFAULT_CROWD_HAIR, DEFAULT_CROWD_LOOKS, DEFAULT_CROWD_SKINS } from './crowd-looks.js';
export { giantBuild } from './giant-build.js';
export { giveKnownPeople } from './known-people.js';
export { crowdJobs } from './crowd-jobs.js';
export { chestStrap, pendant, slungAtChest } from './chest-gear.js';
export { eyeEmbers } from './eye-embers.js';
export { cheekTrim, helmWing, helmWings, raisedVisor } from './helm-crests.js';
export { lamedHelm } from './lamed-helm.js';
export { createRareGear } from './rare-gear.js';
export { barkTint, coilShare, dyeHands, frontShare, mixSkin, tintSkin } from './skin-paint.js';
export { tornBanner } from './torn-banner.js';
export { bandRound } from './worn-bands.js';
export { HEAD_PRESETS } from './head-presets.js';
export { loft } from './figure-sculpt.js';
export { LEFT_HANDED, builtLook, isRightHanded } from './handedness.js';
export {
  CROWD_BONES,
  CROWD_CHEST,
  CROWD_DYE,
  CROWD_PANTS,
  hairSwings,
  PAINTED_SKIN,
  crowdJoint,
  PAINT_AT,
  CROWD_BONE_OF,
  CROWD_MORE,
} from './crowd-weld.js';
export {
  CROWD_POSE_WIDTH,
  CROWD_TINT_FLOATS,
  OWN_AT,
  readOwn,
  MIDDLE,
  crowdShift,
  DEFAULT_CROWD_SECOND,
  createChooser,
  ownShape,
  packColour,
  writeOwn,
} from './crowd-own.js';
export { BOW, TIP_BACK, bowGrip } from './figure-bow.js';
export {
  HAND_JOINTS,
  THUMB,
  alongFingers,
  chainOf,
  chainsOf,
  newPose,
  setCurl,
  setFold,
  setThumb,
  setWay,
  chainCount,
  THUMB_AT,
  fleshAt,
  FINGERS,
} from './hand-bones.js';
export { handSizeOf } from './figure-limbs.js';
export { PART, SEWN } from './sewn-lines.js';
export { HAIR_NEAR, HAIR_FAR, HAIR_THIN, SHORT_FUR, STRANDS } from './hair-tags.js';
export { MARKS } from './face-marks.js';
export { COLOUR_KEPT } from './flesh-mesh.js';
export { RAW } from './person-skin-colour.js';
export { CHART_CODE } from './hand-skin.js';
export { crowdGeometry, arraysOf, crowdFigure } from './crowd-geometry.js';
export { HEAD_AT } from './head-form.js';
export { lookWith } from './crowd-either.js';
export { apartFromSkin } from './cloth-colour.js';
export { headSizeOf } from './head-traits.js';
export { headOffset, proportionsOf } from './body-proportions.js';
export { fitHead } from './head-fit.js';
export { headMesh } from './head-mesh.js';
export { lidShare } from './person-eyes.js';
export { growPersonHair } from './person-hair.js';
export { rootsOf } from './hair-shade.js';
export { hullOutline, hullCollar, hullCollarReach } from './hull-collar.js';
export { STUDENT_LOOKS } from './looks-students.js';
export { TODAY_TONES, wardrobeOf } from './peoples-today.js';
export { HAIR_TODAY } from './hair-today.js';
export { todaysGarments } from './wardrobe-today.js';
export { waitingLine } from './waiting-line.js';
export { TODAY_JOBS } from './crowd-today-jobs.js';
export { todaysCrowd } from './crowd-today.js';
export { breakBody, layPiece } from './broken-body.js';
