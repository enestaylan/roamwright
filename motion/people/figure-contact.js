/**
 * Hand contact, anticipation and timed responses between figures.
 *
 * ```js
 * const touch = createFigureContact({ turnActor() {}, actorMoveTo() {}, startAct() {} });
 * ```
 *
 * @level part
 * @need a hand laid on a shoulder, a handshake, a push that the other answers
 * @module
 */
import { ANSWER, stepBackOf } from './figure-acts.js';

const STEP_BACK_TIME = 0.5; // seconds a step back takes
// Metres between two full-size people's middles at which one's hand reaches the other, [when the other faces them (or turns
// their back), when the other stands side-on]: a fist their face; a hand that stays them (figure-acts.js) their chest, or the near
// upper arm of one side-on, which is further off by half their shoulders.
const CONTACT = { punch: [0.74, 0.74], shieldDrive: [0.84, 0.84], leftPalm: [0.76, 0.76], stay: [0.72, 0.85] },
  STEP_IN_PACE = 1.6; // metres a second someone steps in to reach them

/**
 * Bind scene movement and act playback once. The target can be walking into reach.
 * @param {object} options - Actor commands.
 * @param {Function} options.turnActor - Face a yaw in radians.
 * @param {Function} options.actorMoveTo - Start a timed move.
 * @param {Function} options.startAct - Queue an action after a delay in seconds.
 * @returns {Function} (actor, name, target) starts the exchange and returns whether the action was accepted.
 */
export function createFigureContact({ turnActor, actorMoveTo, startAct }) {
  // An act that drives someone back takes them a step that way, without their turning round; one who sits or lies flinches in place.
  function stepBack(a, name, heading, after) {
    const far = stepBackOf(a, name);
    if (!far) return;
    // Keep the target's last step. Starting recoil now would cancel that move even with a delayed start.
    if (a.move && !a.move.ride && after >= a.move.dur - a.move.t) {
      a.move.recoil = {
        dx: Math.sin(heading) * far,
        dz: Math.cos(heading) * far,
        duration: STEP_BACK_TIME,
        delay: after - (a.move.dur - a.move.t),
      };
      return;
    }
    actorMoveTo(a, a.x + Math.sin(heading) * far, a.z + Math.cos(heading) * far, STEP_BACK_TIME + after, undefined, { back: true, after });
  }
  return function perform(a, name, other) {
    if (other) turnActor(a, Math.atan2(other.x - a.x, other.z - a.z));
    // What is done to somebody with a hand is done within a hand's reach of them: from further off, the one who does it steps in
    // first and the act waits for them, instead of a fist stopping in the air half a pace short of a face that reels all the same.
    // One still walking is reached where they are going, and as they will stand there: facing the way they walked, or turned.
    let steppingIn = 0;
    const reach = other && CONTACT[name];
    if (reach) {
      const going = other.move && !other.move.ride ? other.move : null,
        bx = going ? going.x1 : other.x,
        bz = going ? going.z1 : other.z,
        apart = Math.hypot(bx - a.x, bz - a.z),
        facing = !going ? other.yaw : going.customFace ? other.turn : Math.atan2(going.x1 - going.x0, going.z1 - going.z0),
        sideOn = Math.abs(Math.sin(facing - Math.atan2(a.x - bx, a.z - bz))),
        far = apart - (reach[0] + (reach[1] - reach[0]) * sideOn) * (0.75 * a.group.scale.y + 0.25 * other.group.scale.y);
      if (going) steppingIn = Math.max(0, going.dur - going.t);
      if (far > 0.06) {
        steppingIn = Math.max(0.35, far / STEP_IN_PACE, steppingIn);
        if (going) turnActor(a, Math.atan2(bx - a.x, bz - a.z));
        actorMoveTo(a, a.x + ((bx - a.x) / apart) * far, a.z + ((bz - a.z) / apart) * far, steppingIn);
      }
    }
    if (!startAct(a, name, steppingIn)) return false;
    if (other && a.act) a.act.on = other; // the one it is done to: a hand laid on them goes where they are, however they shift
    stepBack(a, name, a.yaw + Math.PI, 0);
    const answer = other && ANSWER[name];
    if (answer && startAct(other, answer[0], answer[1] + steppingIn)) {
      turnActor(other, Math.atan2(a.x - other.x, a.z - other.z));
      stepBack(other, answer[0], Math.atan2(other.x - a.x, other.z - a.z), answer[1] + steppingIn);
    }
    return true;
  };
}
