/**
 * What a scene keeps of one of its props (scene-props.js): where it is held, how it moves, and what its maker said of it.
 *
 * @level matter
 * @module
 */
const SMALL_GRIP = 0.012; // default finger grip radius in metres

/**
 * The record of a prop that nobody holds and nothing moves.
 *
 * @param {import('three').Object3D} obj The prop; its `userData` says how it is carried, what light it gives and what it holds.
 * @param {number} spin Radians a second it turns by itself.
 * @returns {object}
 */
export const propRecord = (obj, spin) => ({
  obj,
  made: obj.quaternion.clone(), // how it is turned as it is made: so it lies again whenever a scene begins
  spin,
  tw: null,
  s: 1,
  bone: null,
  hand: null,
  left: false,
  onForearm: false,
  taken: false,
  takenOther: false,
  warmed: false,
  warming: false,
  contact: null,
  guided: false,
  carrier: false,
  worn: null,
  replaces: null,
  tick: obj.userData.tick || null,
  roll: null,
  rollRest: 0,
  light: null,
  lightSpec: obj.userData.light || null,
  vessel: obj.userData.vessel || null,
  cup: obj.userData.cup || null,
  cupWith: null, // whose hand has been told that it holds this cup, and which
  cupLeft: false,
  twoHanded: !!obj.userData.twoHanded,
  carrySpan: obj.userData.carrySpan || 0,
  carryGrips: obj.userData.carryGrips || null,
  carryOffset: obj.userData.carryOffset || null,
  carryYaw: obj.userData.carryYaw || 0,
  grip: obj.userData.grip || obj.userData.vessel?.thin || SMALL_GRIP,
});
