/** Bodies, heads, hair, hands and clothes, and the crowds made of them: what `roamwright` gives of them. @module */

export { createFigureBuilder } from './figure-body.js';
export { weightFolds } from './figure-folds.js';
export { toolCarried } from './figure-gear.js';
export { severedHand } from './severed-hand.js';
export { SEVERED, severHead } from './severed-head.js';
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
