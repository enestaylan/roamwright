/**
 * What the steps of one person's frame hand on to each other (figure-pose-frame.js): one record, filled anew for each person, and
 * whether a body is between two postures.
 *
 * @level matter
 * @module
 */

import { POSE_HIPS, POSE_LIE, POSE_THIGH_L, POSE_THIGH_R } from '../bodies/figure-pose-table.js';
import { postureWork } from './posture-change.js';

/** Whether a body is on its way from one posture to another: its legs, its lying, the height of its hips or its thighs. A stride plants the feet itself. */
const changesPosture = a => {
  if (a.striding) return false;
  const lie = a.cur[POSE_LIE],
    off = a.legsOff;
  return (
    (off > 0.02 && off < 0.98) ||
    (lie > 0.02 && lie < 0.98) ||
    Math.abs(a.poseSpeed[POSE_HIPS]) > 0.05 ||
    Math.abs(a.poseSpeed[POSE_THIGH_L]) + Math.abs(a.poseSpeed[POSE_THIGH_R]) > 0.1
  );
};

/** @returns {object} A new record of a frame's work, everything in it at rest. */
const poseWork = () => ({
  i: 0, // the actor's dense index in actorList
  size: 1, // the figure's scale
  dt: 0, // the frame's seconds
  easeK: 0, // the share of the way a gently eased value goes this frame
  walking: false,
  human: false, // a person with the parts of one (not a beast, nor a figure without forearms)
  sitting: false, // on a seat, a stool or a horse
  kneeling: false,
  legsFree: false, // climbing or crawling: the legs do not stand
  grounded: false, // standing on the ground under it, not at a height a scene fixed
  stance: null, // the pose's targets as its table has them (figure-pose-table.js)
  talking: false,
  swap: false, // someone speaking who leans on a planted staff gestures with the other hand
  held: null, // what a person holds (a figure's `hold`), and which arm carries it at rest (LEFT, RIGHT or -1), and whether it is
  restArm: -1,
  resting: false,
  onFeet: 0, // how far the legs are those of someone standing or walking
  armL: 0, // the upper arms forward (less is further forward and up), the arms out from the sides, the thighs forward
  armR: 0,
  outL: 0,
  outR: 0,
  thighL: 0,
  thighR: 0,
  foreL: 0, // the elbows' bend
  foreR: 0,
  twist: 0, // the trunk's turn and lean beyond its pose
  lean: 0,
  bob: 0, // metres the whole figure rides up and down
  horseHands: true, // reins are guided by either the pose or a horse cue
  rise: 0, // how far the figure's origin rides above the ground
  cloak: 0, // how far the cloak swings out behind
  gesture: null, // what the hands do in this pose (figure-gestures.js), what is done once (figure-acts.js), a blow taken (a fight's `fx_`)
  spent: null, // what the trunk alone has of a gesture: one made seated, or one nobody makes any more, while it dies away
  speaks: null, // or what the hands of someone seated do as they speak
  act: null,
  blow: null,
  legsOff: 0, // how far the legs are not standing, and how far the figure is seated
  seated: 0,
  gait: null, // the stride (figure-locomotion.js) and, as far as the figure is on its feet, its pace, run, leg swing and lean into it
  upright: 0, // how far he holds himself upright where he stands, 0 to 1 (gait-styles.js)
  style: null, // its own way of walking (gait-styles.js), which its arms and head take too
  stoop: 0, // how far its back is bent on its feet, radians
  lead: 0, // how far its head is ahead of its body into a turn (figure-locomotion.js), in radians
  go: 0,
  run: 0,
  swing: 0,
  elbowSwing: 0, // the forearms', a little behind that again
  armReach: 0, // radians the arms swing each way
  armSwing: 0, // the arms' swing against the legs, a little behind them: 1 with the left arm furthest back
  tip: 0,
  shift: 0, // the hips shifted forward
  armsFree: 1, // how much of their swing the arms keep
  holding: 0, // how far the arm that carries something holds it up
  idleL: 1, // and how far no gesture has its elbow or brings it across the body
  idleR: 1,
  hangsL: 0, // how far each arm is one that hangs by the side of someone standing
  hangsR: 0,
  tilt: 0, // how far the shoulders tip to one side (the hips' tilt over the bearing foot, less the chest's against their list), and their whole turn
  bodyTwist: 0,
  weight: 0, // which leg someone standing rests on: 1 the right, -1 the left, 0 both or not standing
  still: false, // true for skulls, withered husks, and empty suits of armour that do not fidget or breathe
  change: postureWork(), // what getting up or sitting down asks of the frame (posture-change.js)
  transition: null, // transient forward lean and hand brace while rising from or settling into a seat, kneel, or the ground
  drift: null, // subtle weight and gaze drift for seated, mounted, kneeling, or listening characters
  look: null, // current gaze bearing and scene handoff/threat timing
  listener: null, // partial chest/shoulder turn, handoff nods, and nearby threat recoil
  curl: 0, // how far someone lying is curled up on the side
  groundConform: null, // slope conformity for crawling and curved-ground recumbent figures
  cadence: null, // active syllable viseme envelope while speaking
  tuckRobe: false, // whether a backed chair tucks tunics, robes and cloaks inside the seat
  folds: 1, // how far a cloak folds back over a seat and calves: 0 over a trunk that leans
});

export { changesPosture, poseWork };
