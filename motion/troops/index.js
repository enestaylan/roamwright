/** Companies on the march and in battle: their order, their steps, their volleys: what `roamwright` gives of them. @module */

export { musterHost } from './host-muster.js';
export { createFormationCrossing, formationSlot } from './formation.js';
export {
  TROOP_DUST_DEFAULTS,
  TROOP_EASE,
  TROOP_ENGAGE_MAX_GAP,
  TROOP_ENGAGE_TARGET_GAP,
  TROOP_FALL_TIME,
  TROOP_RANGED_NAME,
  TROOP_SADDLE,
  TROOP_SEEN_FROM,
  TROOP_UNSEEN,
  defaultTroopRole,
  marchPace,
  musterTroop,
  refreshTroopOpponents,
  sendTroopMember,
  standTroop,
  stepTroopMember,
  troopSlot,
} from './troop-director.js';
export { applyTroopCue } from './troop-cues.js';
export { holdsSort, shownMembers } from './troop-find.js';
export { troopMemberLift } from './troop-lift.js';
export { TROOP_SPACING, createTroopSpacing } from './troop-spacing.js';
export { TREAD, treadTroop } from './troop-steps.js';
export { TROOP_VOLLEY_DEFAULTS, createVolleyState } from './troop-volleys.js';
