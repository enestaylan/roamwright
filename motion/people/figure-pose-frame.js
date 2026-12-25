/**
 * One person's frame, from the pose it eases to down to where its whole figure stands: the steps below run in this order, each
 * in the module of its concern, and hand what they work out to the next through one work record. Angles are radians, lengths
 * figure units (a figure of full size stands 1.8 m) unless named otherwise. createFigurePose (figure-pose.js) builds it from
 * those modules; what a figure does of itself in its pose before any gesture (a beast's walk, a caster's working hands,
 * the small sway of someone standing) is here, and a world's creatures do their own.
 * @module
 */
import { levelCups } from './cup-in-hand.js';
import { movingCrawl } from './figure-crawl.js';
import { pickCut, swingBody } from '../fights/melee-cuts.js';
import { fightFx } from '../fights/melee-state.js';
import { isFlier } from '../walking/figure-locomotion.js';
import { poseFolds } from './figure-folds.js';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import {
  DRIFT_MODE_SCALES,
  easePostureTransition,
  restingPostureDrift,
  solveGarmentDrape,
  solveListenerPosture,
  solvePostureTransition,
} from './biped-posture.js';
import {
  POSE_ARM_L,
  POSE_ARM_R,
  FIGURE_POSES,
  POSE_HIPS,
  LEGS_FREE,
  POSE_LIE,
  POSE_OUT_L,
  POSE_OUT_R,
  POSE_THIGH_L,
  POSE_THIGH_R,
  easePose,
  editable,
  stanceOf,
} from '../bodies/figure-pose-table.js';
import { LEFT, RIGHT } from './figure-arms.js';
import { HAS_LEFT, HAS_RIGHT } from './figure-acts.js';
import { bowInHands } from './figure-bow-draw.js';
import { RISEN_AFTER, changePosture, postureWork } from './posture-change.js';
import { mounting, placeMounting } from './figure-mount-up.js';
import { wander } from '../bodies/wander.js';
import { warpFigure } from './figure-warp.js';

const FEET_OUT = 0.3, // figure units the feet of someone getting up are before the hips when they may set off
  BEAST_STRIDE = 0.62, // how far a walking beast's legs swing, and how much it bobs
  BEAST_BOB = 0.045,
  CASTING_TREMOR = 0.08, // how far a caster's arms work,
  WORKS_IN = 4, // and how fast they begin and leave off, a share of the way a second: never in one frame
  STRIKE_EVERY = 1.6, // seconds from one free swing of a blade to the next: time to recover between cuts
  RECOVERS = 1.25, // how much quicker the last of them is recovered from, an estimate
  IDLE_SWAY = 0.035, // how far each of an idle figure's arms drifts, and in how many seconds or so, and an idle beast's body
  ARMS_DRIFT = 3.4,
  IDLE_BOB = 0.008;
// A backed chair leaves tunics, robes and cloaks inside the seat rather than protruding through the frame behind.
const TUCKED_ROBE_DRAPE = { skirtSeated: [-0.95, -1.16], cloakSeated: 0, cloakLowSeated: 0 };
/**
 * The frame of a world's people, from the steps of the modules it is made of.
 * @param {object} steps - What createFigurePose made: ground, motionOf, seat, arms, legs, head ({face, head}), gaze, mount ({rideMount}), body
 *   ({placeBody, swingCloak}), sway ({sway}), blade ({slideBlade}).
 * @param {object} options
 * @param {Object<string, object>} options.creatures - A world's creatures by kind (createFigurePose).
 * @param {function(object): boolean} options.still - Whether an actor never fidgets or breathes.
 * @returns {function(object, number, number, number): void} poseActor(a, i, dt, t).
 */
function createFigurePoseFrame(steps, { creatures, still }) {
  const { conformGroundPosture, groundConformState, groundUnderKnee, kneelTarget, placedSeat, seatTarget } = steps.seat,
    { actArms, blowArms, forearms, gestureArms, heldItems, placeArms, recoilArms, swingArms } = steps.arms,
    { beastLegs, legs, startStride } = steps.legs,
    { face, head } = steps.head,
    { gaze, lookOf } = steps.gaze,
    { rideMount, actions: mountActions } = steps.mount,
    { placeBody, swingCloak } = steps.body,
    { sway } = steps.sway,
    { slideBlade, supportBlade, supportSpear } = steps.blade,
    { furniture } = steps;
  const flier = actor => isFlier(creatures, actor);
  const work = {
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
  };
  const _transition = {
      trunkLean: 0,
      trunkTwist: 0,
      hipShift: 0,
      armLeftPitch: 0,
      armRightPitch: 0,
      elbowLeftBend: 0,
      elbowRightBend: 0,
      weight: 0,
    },
    _drifts = { body: 0, hand: 0 },
    _drift = {
      trunkLean: 0,
      trunkTwist: 0,
      headNod: 0,
      headTurn: 0,
      headTilt: 0,
      handLeftUp: 0,
      handLeftForward: 0,
      handRightUp: 0,
      handRightForward: 0,
    },
    _listener = {
      trunkTwist: 0,
      trunkLean: 0,
      headNod: 0,
      headTurn: 0,
      headTilt: 0,
      shoulderShrug: 0,
      browRaise: 0,
    },
    _wearer = { seated: 0, kneeling: 0, lie: 0, fall: 1, go: 0, robe: false },
    _drape = {
      cloakPitch: 0,
      cloakLowPitch: 0,
      capeSpread: 0,
      capeFaceDown: 0,
      capeBackFloor: 0,
      skirtRearPitch: 0,
      seatedKneeSpread: 0,
    };
  const CHEST_FOLLOWS = 3.2, // a second, how quickly the chest goes round after the head
    DRIFT_COMES = 1.6, // a second, how quickly the small drift of a body at rest comes and goes
    KNEE_GROUND = 0.5, // a kneeling figure less far down than this kneels on the ground under its knee
    EASE_RATE = 7, // a second, for the values eased gently
    STEP_RATE = 7.5, // radians of the stride a second, walking, and more with the speed; and at rest, the slow phase of the breath
    STEP_PER_SPEED = 0.4,
    REST_RATE = 1.4,
    CLOAK_AT_REST = 0.05; // a cloak hangs a little out from the back, and swings a little with the breath
  // Sets the frame's work record for an actor: what it is, what it is doing and where its pose stands.
  function begin(a, i, dt, t) {
    const begun = work;
    begun.i = i;
    begun.walking = a.speed > 0.3 && !flier(a) && !a.mount;
    begun.human = a.kind === 'human' && !!a.foreL;
    begun.dt = dt;
    begun.easeK = Math.min(1, dt * EASE_RATE);
    begun.size = a.group.scale.y;
    begun.change.room = furniture.room(a);
    const asked = a.support || a.pose,
      base = begun.human && !mountActions.isCarriedBody(a) ? changePosture(a, asked, dt, placedSeat(a), begun.change) : asked;
    begun.stance = mountActions.isCarriedBody(a) ? FIGURE_POSES.idle : base === asked ? stanceOf(a) : FIGURE_POSES[base];
    begun.sitting = begun.human && (base === 'sit' || base === 'sittalk' || !!a.mount);
    begun.kneeling = begun.human && base === 'kneel';
    begun.legsFree = begun.human && !!LEGS_FREE[a.pose];
    begun.grounded = a.fixY === null;
    begun.held = begun.human && (!a.away || a.away.going === 'hand') ? a.hold : null; // slung, laid down or let fall, it leaves the arm free
    begun.restArm = begun.held && begun.held.rest ? (begun.held.left ? LEFT : RIGHT) : -1;
    begun.talking = a.pose === 'talk' || a.pose === 'sittalk';
    if (begun.talking && !a.wasTalking) a.talkOrigin = Math.fround(t);
    a.wasTalking = begun.talking ? 1 : 0;
    begun.swap = begun.talking && !begun.sitting && begun.held && begun.held.plant;
    begun.still = !!(a.def.look?.skull || still(a));
    begun.look = begun.listener = begun.groundConform = begun.cadence = null;
    begun.seatBlade = false; // a seat's drawn blade, point down by the knee (figure-seat.js), whether both fists hold it, and how far it leans from plumb
    begun.bladeBoth = false;
    begun.turnInL = begun.turnInR = 0;
    begun.idleL = begun.idleR = 1;
    begun.bladeLean = begun.hangsL = begun.hangsR = begun.tilt = 0;
    return begun;
  }
  // The pose's targets for this frame: on a seat or a knee, or with an arm that carries something held up instead of hanging
  // (someone with a planted staff gestures with the other hand), plus slope alignment for crawling and recumbent postures.
  function targetOf(a, work, t) {
    const stance = work.stance;
    let target = stance,
      footGround = a.y;
    if (work.kneeling && work.grounded && a.cur[POSE_LIE] < KNEE_GROUND) footGround = groundUnderKnee(a, work.size);
    if (work.sitting) target = seatTarget(a, work, t);
    else if (work.kneeling) target = kneelTarget(a, work, footGround);
    work.resting = false;
    const arm = work.restArm;
    if (arm >= 0 && !work.sitting && (stance[arm] === 0 || work.swap) && stance[POSE_LIE] === 0) {
      if (target === stance) target = editable(stance);
      if (work.swap) target[POSE_ARM_L] = stance[POSE_ARM_R];
      target[arm] = work.held.rest[0];
      work.resting = true;
    }
    if (work.human && work.grounded) {
      target = conformGroundPosture(a, work, target) || target;
      work.groundConform = groundConformState();
    }
    return target;
  }
  // Somebody lying curls up on the side, or lets go again, over a second and a bit; one who is laid down so lies so at once.
  function curlUp(a, work) {
    const down = sstep(0.25, 0.85, a.cur[POSE_LIE]),
      goal = a.curled ? 1 : 0;
    a.curl = down > 0.01 && a.curl >= 0 ? a.curl + clamp(goal - a.curl, -work.dt / CURLS_IN, work.dt / CURLS_IN) : goal;
    work.curl = sstep(0, 1, a.curl) * down;
  }
  const CURLS_IN = 1.4, // seconds
    OVER_SADDLE = 0.6,
    HANGS_PLUMB = 0.45, // radians of lean from which a cloak hangs from the back and no longer lies over a seat
    OVER_QUARTERS = 1.06; // how far back (radians) a cloak folds behind a saddle, to lie on the horse and not in it
  // Applies outward and backward seated, kneeling, and supine garment clearance across cloaks, capes, and belt-hung rear skirts.
  function applyGarmentDrape(a, work, dt, supine) {
    if (a.cloak && supine > 0.01) a.cloak.rotation.x = lerp(a.cloak.rotation.x, _drape.cloakPitch, supine);
    if (a.cloak && work.tuckRobe && work.seated > 0.01 && supine <= 0.01) {
      a.cloak.rotation.x = lerp(a.cloak.rotation.x, 0.02, work.seated);
    }
    if (a.cloakLow) {
      // folded back at least as far as a seat or a kneeling figure's calves need; with neither, it keeps its own swing, which
      // may be forward of the back it hangs from (a bow: the cape falls plumb below the seat). Inside a backed chair, fold the
      // lower cloak forward onto the seat instead of driving it backward through the chair slats.
      const back = a.mount ? Math.max(_drape.cloakLowPitch, OVER_QUARTERS * work.seated) : _drape.cloakLowPitch,
        folded = back > 0.01 ? Math.max(a.cloakLow.rotation.x, back) : a.cloakLow.rotation.x;
      const tucked = work.tuckRobe && work.seated > 0.01 ? lerp(folded, -0.68, work.seated) : folded;
      a.cloakLow.rotation.x = lerp(tucked, _drape.cloakLowPitch, supine);
    }
    if (a.capeL && !a.mounting) {
      if (_drape.capeBackFloor > 0.01) a.capeL.rotation.x = Math.max(a.capeL.rotation.x, _drape.capeBackFloor);
      if (_drape.capeFaceDown) a.capeL.rotation.x += _drape.capeFaceDown * supine;
      a.capeL.rotation.z -= _drape.capeSpread;
    }
    if (a.capeR && !a.mounting) {
      if (_drape.capeBackFloor > 0.01) a.capeR.rotation.x = Math.max(a.capeR.rotation.x, _drape.capeBackFloor);
      if (_drape.capeFaceDown) a.capeR.rotation.x += _drape.capeFaceDown * supine;
      a.capeR.rotation.z += _drape.capeSpread;
    }
    // over a saddle a skirt falls behind it, down the horse's back; a seat holds it level
    const rear = _drape.skirtRearPitch * (a.mount ? OVER_SADDLE : 1);
    a.skirtPitch = Math.fround(a.skirtPitch + (rear - a.skirtPitch) * Math.min(1, dt * 7.5));
    if (a.worn) {
      const seatKneel = Math.max(work.seated, work.kneeling ? Math.max(0, work.legsOff - work.seated) : 0);
      a.worn.rotation.x = a.gearSwings ? (seatKneel > 0.02 ? Math.max(a.gearX, a.skirtPitch) : a.gearX) * (1 - supine) : a.skirtPitch;
      // face down, what hangs at the belt (a scabbard at the hip) is laid toward the ground like the cape, not stood up off the back
      a.worn.rotation.x += _drape.capeFaceDown * supine;
    }
    if (_drape.seatedKneeSpread > 0.002 && a.legL && a.legR) {
      a.legL.rotation.z -= _drape.seatedKneeSpread;
      a.legR.rotation.z += _drape.seatedKneeSpread;
    }
  }
  // What a figure does of itself in its pose, before any gesture: a creature's own motion, a beast's walk, a caster's working
  // hands, the small sway of someone standing. Each writes into the frame's work record.
  function kindMotion(a, work, dt, t) {
    const creature = creatures[a.kind],
      works = (a.works = Math.fround(a.works + ((a.pose === 'cast' ? 1 : 0) - a.works) * Math.min(1, dt * WORKS_IN)));
    if (creature && creature.motion) creature.motion(a, work, dt, t);
    else if (work.walking && !work.human) {
      const swing = Math.sin(a.phase) * BEAST_STRIDE;
      work.thighL -= swing * 0.95;
      work.thighR += swing * 0.95;
      work.bob = Math.abs(Math.cos(a.phase)) * BEAST_BOB;
    } else if (a.pose !== 'strike' && !work.talking && !(work.human && work.walking)) {
      const sways = IDLE_SWAY * (1 - works);
      work.armL += wander(t, a.seed + 0.23, ARMS_DRIFT) * sways;
      work.armR += wander(t, a.seed + 0.57, ARMS_DRIFT) * sways;
      if (!work.human) work.bob = Math.sin(a.phase * 0.7) * IDLE_BOB * (1 - works);
    }
    if (works > 0.001 && !creature?.motion) {
      work.armL += Math.sin(t * 9 + a.phase) * CASTING_TREMOR * works;
      work.armR += Math.cos(t * 8 + a.phase) * CASTING_TREMOR * works;
    }
  }

  // A free strike starts at its cue, even on a replay. Use the same cut and recovery as a paired exchange,
  // without giving the combat coordinator a target or leaving a hit on the actor. Only this frame reads the row. A cut begun is
  // finished on the feet, though the pose has gone back to the guard: a body swung a step forward is not back in one frame.
  const freeCut = fightFx({});
  function strike(a, w, dt) {
    const strikes = a.pose === 'strike',
      cycle = a.strikeTime / STRIKE_EVERY,
      index = Math.floor(cycle),
      after = a.strikeTime + (strikes ? dt : dt * RECOVERS),
      left = index < cycle && after < (index + 1) * STRIKE_EVERY && (a.pose === 'guard' || a.pose === 'idle');
    if (!(strikes || left) || !w.human || w.act || a.fx_?.busy) {
      a.strikeTime = 0;
      return null;
    }
    a.strikeTime = after;
    swingBody(freeCut, pickCut(a, index), cycle - index, false, false, false);
    return freeCut;
  }

  // Whether someone is on their way up from a seat, a knee or the ground: until their legs carry them and their feet, which a
  // seat has far out before the hips, are gathered under them.
  function getsUp(a, w, target) {
    if (!w.human || a.mount || w.sitting || w.kneeling || w.legsFree || target[POSE_LIE] >= 0.3) return false;
    if (a.legsOff > 0.35 || a.cur[POSE_LIE] > 0.15 || (a.cur[POSE_HIPS] < -0.3 && target[POSE_HIPS] > -0.1)) return true;
    return a.rising && !!a.feet && Math.max(a.feet[0], a.feet[1]) - a.ahead > FEET_OUT && a.poseSpeed[POSE_HIPS] > 0.05;
  }
  // Whether a body is on its way from one posture to another: its legs, its lying, the height of its hips or its thighs. A stride plants the feet itself.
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
  // Moves, poses and animates one visible actor (the i-th of the cast) for a frame of dt seconds at the page's time t.
  function poseActor(a, i, dt, t) {
    const work = begin(a, i, dt, t),
      pose = a.cur;
    furniture.meet(a, work);
    const target = targetOf(a, work, t);
    const changes = work.human && work.change.on; // staged part by part (posture-change.js)
    work.transition = work.human
      ? solvePostureTransition(
          pose[POSE_HIPS],
          changes ? pose[POSE_HIPS] : target[POSE_HIPS],
          pose[POSE_LIE],
          target[POSE_LIE],
          a.seed,
          _transition,
        )
      : null;
    if (work.transition && a.brace) easePostureTransition(a.brace, work.transition, dt);
    work.look = work.human && !work.still ? lookOf(a, i, t) : null;
    if (work.look && a.inScene) steps.turnBody(a, i, work.look, dt);
    const freePosture =
        work.human &&
        !work.still &&
        pose[POSE_LIE] < 0.1 &&
        !work.walking &&
        !a.move &&
        !(a.fx_ && a.fx_.busy) &&
        a.pose !== 'guard' &&
        a.pose !== 'strike' &&
        a.pose !== 'cast' &&
        a.pose !== 'bound' &&
        a.pose !== 'crucified' &&
        a.pose !== 'suspended',
      listenerMode = freePosture
        ? work.sitting && !a.mount
          ? 'seated'
          : work.kneeling
            ? 'kneeling'
            : a.pose === 'idle' || a.pose === 'talk' || a.pose === 'lean' || a.pose === 'warm' || a.pose === 'fold'
              ? 'standing'
              : 'disabled'
        : 'disabled';
    work.listener = work.look ? solveListenerPosture(a, listenerMode, work.look, _listener) : null;
    const targetChestTwist = work.listener ? work.listener.trunkTwist * (work.talking ? 0.55 : 1) : 0;
    a.chestTwist = Math.fround(a.chestTwist + (targetChestTwist - a.chestTwist) * Math.min(1, dt * CHEST_FOLLOWS));

    const driftMode =
      work.human && !work.still && pose[POSE_LIE] < 0.1
        ? a.mount
          ? 'mounted'
          : work.sitting
            ? 'seated'
            : work.kneeling
              ? 'kneeling'
              : a.pose === 'idle' && !work.walking && !work.talking
                ? a.inScene
                  ? 'listening'
                  : 'standing'
                : null
        : null;
    // (the drift comes into a body that has just come to rest, and goes out of one that sets off, by degrees)
    a.drifts = Math.fround(a.drifts + ((driftMode ? DRIFT_MODE_SCALES[driftMode].body : 0) - a.drifts) * Math.min(1, dt * DRIFT_COMES));
    _drifts.body = a.drifts;
    work.drift = a.drifts > 0.001 ? restingPostureDrift(t, a.seed, _drifts, _drift) : null;
    easePose(a, target, dt, changes ? work.change.rate : undefined);
    work.onFeet = work.human && !a.mount ? (1 - a.legsOff) * (1 - sstep(0.02, 0.3, pose[POSE_LIE])) : 0;
    a.rising = (changes && work.change.up && a.changeT < RISEN_AFTER) || getsUp(a, work, target);
    if (work.onFeet < 0.01) a.phase += dt * (work.walking ? STEP_RATE + a.speed * STEP_PER_SPEED : REST_RATE); // otherwise the stride keeps it
    work.twist = (work.transition ? work.transition.trunkTwist : 0) + (work.drift ? work.drift.trunkTwist : 0) + a.chestTwist;
    work.lean =
      (work.transition ? work.transition.trunkLean : 0) +
      (work.human ? work.change.lean : 0) +
      (work.drift ? work.drift.trunkLean : 0) +
      (work.listener ? work.listener.trunkLean : 0) -
      (work.groundConform && work.groundConform.mode === 1 ? work.groundConform.crawlPitch : 0);
    work.bob = 0;
    work.armL = pose[POSE_ARM_L];
    work.armR = pose[POSE_ARM_R];
    work.outL = pose[POSE_OUT_L];
    work.outR = pose[POSE_OUT_R];
    work.thighL = pose[POSE_THIGH_L];
    work.thighR = pose[POSE_THIGH_R];
    work.cloak = CLOAK_AT_REST + Math.sin(t * 1.3 + a.phase) * 0.025;
    recoilArms(a, work, dt);
    kindMotion(a, work, dt, t);
    gestureArms(a, work, dt, t);
    a.gesturing = !!work.gesture;
    actArms(a, work, dt);
    blowArms(a, work, strike(a, work, dt));
    if (a.inScene && gaze.on) steps.takeFright(a, dt, t);
    rideMount(a, work, dt, t);
    const creature = creatures[a.kind];
    if (creature && creature.bearing) creature.bearing(a, work, dt, t, a.inScene && gaze.on ? gaze.at : a.lookAt); // a beast's body on its own legs
    work.rise = pose[POSE_HIPS];
    if (work.human) {
      startStride(a, work, dt, t);
      curlUp(a, work);
      swingArms(a, work);
      forearms(a, work);
      legs(a, work);
      if (work.groundConform) {
        if (work.groundConform.mode === 1) a.root.rotation.z += work.groundConform.crawlRoll;
        else if (work.groundConform.mode === 2) {
          const down = sstep(0.35, 0.9, pose[POSE_LIE]),
            relax = work.groundConform.kneeRelax * down,
            // the legs bend at the hips toward the ground the body lies on (behind it on the back, before it on the face)
            drop = work.groundConform.legDrop * down * a.fall * (1 - work.curl);
          a.legL.rotation.x += drop - relax * 0.55;
          a.shinL.rotation.x += relax;
          a.legR.rotation.x += drop - relax * 0.45;
          a.shinR.rotation.x += relax * 0.85;
        }
      }
      heldItems(a, work);
      if (a.bow) bowInHands(a, dt);
      face(a, work, dt, t);
      head(a, work, i, dt, t);
      sway(a, work, dt);
    } else beastLegs(a, work);
    placeArms(a, work);
    if (work.human) warpFigure(a, dt, t); // a body a power wrenches out of shape (figure-warp.js), over its pose
    if (a.mounting) mounting(a, work, dt);
    const supine = work.human ? sstep(0.25, 0.85, pose[POSE_LIE]) : 0;
    if (work.human) {
      const kneelShare = work.kneeling ? Math.max(0, work.legsOff - work.seated) : 0;
      const tuckRobe = !a.gearSwings && !a.mount && !!placedSeat(a)?.tuckRobe;
      work.tuckRobe = tuckRobe;
      _wearer.seated = work.seated;
      _wearer.kneeling = kneelShare;
      _wearer.lie = pose[POSE_LIE];
      _wearer.fall = a.fall;
      _wearer.go = work.go;
      _wearer.robe = a.robe;
      solveGarmentDrape(_wearer, _drape, tuckRobe ? TUCKED_ROBE_DRAPE : undefined);
      // over a trunk that leans to rise or to sit a cloak hangs plumb, and is not folded back from it as over a seat
      work.folds = 1 - clamp((work.change.lean + work.change.bend) / HANGS_PLUMB, 0, 1);
      _drape.cloakPitch *= work.folds;
      _drape.cloakLowPitch *= work.folds;
      _drape.capeBackFloor *= work.folds;
      work.cloak = lerp(work.cloak + _drape.cloakPitch * 0.35, _drape.cloakPitch, supine);
    } else work.tuckRobe = false;
    swingCloak(a, work, dt);
    if (work.human) applyGarmentDrape(a, work, dt, supine);
    placeBody(a, work);
    furniture.standOff(a, work);
    if (work.human && !work.still && !a.mount && !a.mounting && !work.legsFree && (work.change.on || changesPosture(a)))
      steps.keepLegsOverGround(a, work.change.keptL, work.change.keptR, work.change.levelL, work.change.levelR);
    if (work.human && work.grounded && !work.still) movingCrawl(a, steps.motionOf(a), steps.ground, dt);
    if (a.mounting) placeMounting(a, steps.ground, steps.keepLegsOverGround);
    if (a.inScene && (a.mount || a.beside)) mountActions.placeRider(a);
    if (work.act && a.act?.A.contact) a.act.A.contact(a, steps.reachArm, Math.max(work.act[HAS_LEFT], work.act[HAS_RIGHT]), a.act.t);
    if (work.held?.supportGrip) supportBlade(a, steps.arms.inHand, dt);
    else if (work.human && a.hold?.couched && a.itemR)
      supportSpear(
        a,
        a.drop || a.mount || a.carryingProp || (work.act && work.act[HAS_LEFT] > 0.01) ? 0 : a.couch * (work.blow ? 1 - work.blow.w : 1),
        steps.arms,
      );
    furniture.layArms(a, work);
    levelCups(a, dt);
    if (a.folds) poseFolds(a.folds);
    if (a.slide) slideBlade(a); // a blade coming out of its sheath or going back, along the hand as it now is
    if (a.falls) {
      steps.falling.pose(a, dt); // whoever falls has the bones the fall gives them, over all the rest
      if (a.falls) steps.arms.letFall(a);
    }
  }

  return poseActor;
}

export { createFigurePoseFrame };
