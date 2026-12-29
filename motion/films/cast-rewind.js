/**
 * Puts the players of a scene back as they were when it began, for a scene that is started again or wound back.
 *
 * ```js
 * const rewind = rememberCastMotion(actor);
 * actor.x += 4; // the scene is played
 * rewind(); // and wound back
 * ```
 *
 * @level whole
 * @need a scene that can be started again with everybody as at first
 * @module
 */

import { forgetPlacement } from '../bodies/world-matrices.js';

const figureRecords = new WeakMap();

/**
 * Associate a custom figure's integrated pose records with its group before
 * staging. Each record is restored shallowly, so include nested states as
 * separate records. The bindings live only as long as the group.
 */
export function bindCastMotion(group, ...records) {
  figureRecords.set(group, records);
}

// Only integrated motion belongs here. Placement, costume, links and actions come from the opening script.
const MOTION_KEYS = [
  'x',
  'y',
  'z',
  'yaw',
  'px',
  'pz',
  'speed',
  'spin',
  'side',
  'slope',
  'fwd',
  'turn',
  'fall',
  'fallSided',
  'poseOwed',
  'phase',
  'breath',
  'strikeTime',
  'works',
  'chestTwist',
  'heedLean',
  'drifts',
  'skirtPitch',
  'wasTalking',
  'talkOrigin',
  'hears',
  'recoil',
  'blinkIn',
  'legsOff',
  'low',
  'wasLow',
  'changeT',
  'ahead',
  'footing',
  'rising',
  'falls',
  'gesturing',
  'stood',
  'atRest',
  'curl',
  'onHands',
  'settled',
  'seated',
  'standing',
  'armed',
  'holding',
  'speech',
  'wrist',
  'couch',
  'spearSupport',
  'shieldUp',
  'striding',
  'afoot',
  'swings',
  'runs',
  'cloakAt',
  'cloakV',
  'cloakLowAt',
  'cloakLowV',
  'grasp',
  'graspLeft',
  'headYaw',
  'headPitch',
  'headYawV',
  'headPitchV',
  'headWait',
  'lookYaw',
  'lookPitch',
  'eyeYaw',
  'eyePitch',
  'hairX',
  'hairXV',
  'hairZ',
  'hairZV',
  'gearX',
  'gearXV',
  'fwdWas',
  'bowPull',
  'loosed',
  'hooked',
  'bowHum',
  'shoulders',
  'hip',
  'groundLift',
  'unconscious',
];

// A body out of shot may keep its last pose for several frames. Its hands may still be carrying a prop,
// so put even those bones back before the first step. Keep only local transforms, never geometry.
function rememberBody(group) {
  const parts = [];
  group?.traverse(node => parts.push(node));
  const values = new Float64Array(11 * parts.length);
  for (let i = 0; i < parts.length; i++) {
    const node = parts[i],
      at = 11 * i;
    node.position.toArray(values, at);
    node.quaternion.toArray(values, at + 3);
    node.scale.toArray(values, at + 7);
    values[at + 10] = +node.visible;
  }
  return () => {
    for (let i = 0; i < parts.length; i++) {
      const node = parts[i],
        at = 11 * i;
      node.position.fromArray(values, at);
      node.quaternion.fromArray(values, at + 3);
      node.scale.fromArray(values, at + 7);
      node.visible = !!values[at + 10];
      // The walk below writes opening matrices. An unseen replay can end at exactly the last drawn pose.
      forgetPlacement(node);
    }
    group?.updateWorldMatrix(true, true);
  };
}

/**
 * Remember the motion at the first playable frame. Call the returned function after restaging the script.
 * @param {object} actor A staged cast actor.
 * @param {object} [motion] The actor's locomotion state from the figure kit's motionOf.
 * @returns {() => void}
 */
export function rememberCastMotion(actor, motion) {
  const start = {};
  for (const key of MOTION_KEYS) start[key] = actor[key];
  const body = rememberBody(actor.group);
  const weaponParent = actor.itemR?.parent;
  start.drop = actor.drop;
  start.away = actor.away;
  const records = figureRecords.get(actor.group)?.slice() ?? [];
  const arrays = [actor.joints, actor.expression, actor.cur, actor.poseSpeed, actor.brace];
  for (const key of ['feet', 'footGround', 'ges', 'gesDraw']) start[key] = actor[key];
  arrays.push(actor.feet, actor.footGround, actor.ges, actor.gesDraw?.vel, actor.gesDraw?.speech?.from);
  if (actor.gesDraw) records.push(actor.gesDraw);
  if (actor.gesDraw?.speech) records.push(actor.gesDraw.speech);
  start.fx_ = actor.fx_;
  if (actor.fx_) records.push(actor.fx_);
  for (const grip of [actor.gripL, actor.gripR]) {
    if (!grip) continue;
    records.push(grip);
    arrays.push(grip.from, grip.to);
  }
  if (motion) records.push(motion, motion.path, motion.momentum, motion.cloak);
  const horse = (actor.steed ?? actor.mount)?.H;
  if (horse?.rig) {
    const rig = horse.rig;
    records.push(rig);
    if (rig.legs) records.push(...rig.legs);
    if (rig.gait) records.push(rig.gait);
    arrays.push(horse.s, rig.rise, rig.ground, rig.gait?.phase);
  }
  const saved = arrays.map(a => a?.slice());
  const states = records.map(record => ({ ...record }));
  return () => {
    // A death detaches the weapon. Picking it up on the first pose would put the last fight's grip back.
    if (weaponParent && actor.itemR.parent !== weaponParent) weaponParent.add(actor.itemR);
    Object.assign(actor, start);
    for (let i = 0; i < records.length; i++) Object.assign(records[i], states[i]);
    for (let i = 0; i < arrays.length; i++) {
      if (!saved[i]) continue;
      for (let j = 0; j < saved[i].length; j++) arrays[i][j] = saved[i][j];
    }
    body();
  };
}
