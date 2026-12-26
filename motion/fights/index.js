/** Fights hand to hand: blows, parries, how far apart two stand, and what a blow does: what `roamwright` gives of them. @module */

export {
  DEFAULT_CUTS,
  DEFAULT_DODGE_STEP,
  MELEE_MEET,
  MELEE_THRU,
  SPEAR_ACROSS,
  SPEAR_PARRY,
  deathOf,
  dodgeBody,
  dodgeOf,
  parryBody,
  pickCut,
  swingBody,
  swingRow,
  woundBody,
  woundDrive,
} from './melee-cuts.js';
export { createStruckDown, isFalling } from './struck-down.js';
export { createMeleeDuels } from './melee-duels.js';
export { createMeleeReactions } from './melee-reactions.js';
export { createMeleeExchanges } from './melee-exchange.js';
export { flankOf, sideOn } from './melee-flank.js';
export {
  AT_HORSE_GAP,
  BODY_GAP,
  strikesHeavily,
  weaponReach,
  HORSES_GAP,
  RIDER_GAP,
  duelMeasure,
  horseGap,
  bodiesGap,
  strikeReach,
} from './melee-reach.js';
export { fightFx } from './melee-state.js';
export { addBattleWear, createSceneCombat, resetBattleWear } from './melee-combat.js';
export { WRIST_REACH, shieldArm, spearHeld } from './figure-spear-shield.js';
export { shieldHeld } from './shield-hold.js';
