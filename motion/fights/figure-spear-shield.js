/**
 * What a fighter's arms do with a spear and a shield: the shaft upright at rest and levelled in both hands in a fight, the board
 * brought up before the chest. Each step reads and writes the frame's work record (figure-pose.js), as figure-arms.js, which
 * calls them, does. Angles are radians, lengths figure units.
 *
 * ```js
 * const { length } = SPEAR_GUARD;
 * const bearer = { shield: new THREE.Object3D(), shieldUp: 0, foreL: actor.foreL, pose: 'idle' };
 * shieldArm(bearer, { blow: null, easeK: 0.2, armL: 0, outL: 0, foreL: 0 }); // each frame
 * ```
 *
 * @level part
 * @need a spearman who levels the spear in both hands and raises the shield
 * @module
 */
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { POSE_LIE } from '../bodies/figure-pose-table.js';
import { shieldHeld } from './shield-hold.js';

/** The furthest a wrist turns to keep a spear or a staff upright, radians. */
const FELT = 0.01, // a share of a guard smaller than this does nothing
  WRIST_REACH = 0.7; // the furthest a wrist turns to keep a thing upright
/**
 * A spear's fighting guard, as a row of a fight's blows: the right arm forward, out from the side (less is in toward the
 * body), its elbow; the shaft's pitch (0 level, more dips the point; here up, at the foe's chest); the trunk's twist (the left
 * shoulder towards the foe), its lean, the hips lowered and shifted; the left arm forward, out from the side and its elbow (the
 * rear hand then reaches the shaft itself: figure-blade-slide.js, supportSpear). The right fist is held in by the hip, and the
 * shaft runs from it up and across the body, under the left shoulder, so the left hand closes on it a forearm's length ahead.
 * Radians, and figure units for the hips.
 * @type {number[]}
 */
const SPEAR_GUARD = [0.1, -0.4, -0.75, -0.2, -0.3, 0.06, -0.06, 0, -0.4, -0.25, -0.45],
  SPEAR_ACROSS = -0.45, // how far a guard turns the shaft in the fist across the body, toward the left shoulder
  UPRIGHT = -Math.PI / 2; // the pitch of a shaft held upright

// How far one fights, 0 to 1: wholly in a guard, a strike or a blow of a fight. Who only shies from a blow beside them (blow.shy) brings the arms
// up and lets them down by the weight of the start itself: held up to its last frame, they would drop from rest in one.
const fighting = (a, blow) => (a.pose === 'guard' || a.pose === 'strike' ? 1 : !blow ? 0 : blow.shy ? blow.w : 1);

/**
 * ── The spear: carried upright, fought with in both hands ── A spear stands upright in the hand at rest; in a fight (a guard, a
 * strike, a blow) it comes down level into both hands, the point at the foe, and a blow's row (blow.wrist, blow.across) aims the
 * shaft. The wrist bends only as far as a wrist does; the rest of the aim, and the shaft turned across the body, is the shaft turning
 * in the fist about the grip (it is built on the bone of what the hand holds), so a butt stroke can swing the butt up through the full
 * turn and a parry lay the shaft across.
 *
 * @param {object} work What the figure's pose is worked out from this frame; changed.
 * @param {number} trunk How far the trunk leans, radians.
 */
function spearHeld(a, work, trunk) {
  const blow = work.blow,
    k = (a.couch += (fighting(a, blow) - a.couch) * work.easeK),
    guard = k * (blow ? 1 - blow.w : 1); // the guard, where no blow shapes the arms
  if (guard > FELT) {
    work.armR = lerp(work.armR, SPEAR_GUARD[0], guard);
    work.outR = lerp(work.outR, SPEAR_GUARD[1], guard);
    work.foreR = lerp(work.foreR, SPEAR_GUARD[2], guard);
    work.armL = lerp(work.armL, SPEAR_GUARD[8], guard);
    work.outL = lerp(work.outL, SPEAR_GUARD[9], guard);
    work.foreL = lerp(work.foreL, SPEAR_GUARD[10], guard);
    work.twist += SPEAR_GUARD[4] * guard;
    a.foreR.rotation.x = work.foreR;
    a.foreL.rotation.x = work.foreL;
  }
  let pitch = lerp(UPRIGHT * (1 - a.cur[POSE_LIE]), SPEAR_GUARD[3], k),
    across = SPEAR_ACROSS * guard;
  if (blow) {
    pitch = lerp(pitch, blow.wrist, blow.w * k);
    across += blow.across * blow.w * k;
  }
  const need = pitch - (trunk + work.armR + work.foreR),
    wrist = clamp(need, -WRIST_REACH, WRIST_REACH);
  a.handR.rotation.x = wrist;
  if (a.drop) return; // a dead man's spear lies where it fell
  a.itemR.rotation.x = need - wrist;
  a.itemR.rotation.y = across;
}
// ── The shield, on the left arm ──
// Its guard: the left upper arm forward, out from the side (less is across the body) and the elbow, which hold the board before
// the chest; and what a parry adds, the board brought up to meet the blow.
const SHIELD_GUARD = [-0.6, -0.25, -0.9],
  SHIELD_RAISE = [-0.55, 0.05, 0.3];
/**
 * The shield comes up from the side when its bearer fights and stays up through their own blows; a parry lifts it into the blow, and a
 * wound (blow.cover below 0) throws the arm as the blow does.
 *
 * @param {object} work What the figure's pose is worked out from this frame; changed.
 */
function shieldArm(a, work) {
  const blow = work.blow,
    k = (a.shieldUp += (fighting(a, blow) - a.shieldUp) * work.easeK),
    hold = k * (blow && blow.cover < 0 ? 1 - blow.w : 1),
    up = blow && blow.cover > 0 ? blow.w : 0;
  if (hold > FELT) {
    work.armL = lerp(work.armL, SHIELD_GUARD[0] + up * SHIELD_RAISE[0], hold);
    work.outL = lerp(work.outL, SHIELD_GUARD[1] + up * SHIELD_RAISE[1], hold);
    work.foreL = lerp(work.foreL, SHIELD_GUARD[2] + up * SHIELD_RAISE[2], hold);
    a.foreL.rotation.x = work.foreL;
  }
  shieldHeld(a, k);
}

export { SPEAR_GUARD, WRIST_REACH, shieldArm, spearHeld };
