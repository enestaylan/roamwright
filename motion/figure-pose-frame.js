/**
 * One person's frame, from the pose it eases to down to where its whole figure stands: the steps below run in this order, each
 * in the module of its concern, and hand what they work out to the next through one work record. Angles are radians, lengths
 * figure units (a figure of full size stands 1.8 m) unless named otherwise. createFigurePose (figure-pose.js) builds it from
 * those modules; what a figure does of itself in its pose before any gesture (a beast's walk, a caster's working hands, a free
 * swing of a blade, the small sway of someone standing) is here, and a world's creatures do their own.
 * @module
 */
import { poseFolds } from './figure-folds.js';
import { lerp, sstep } from '../math/scalar.js';
import { restingPostureDrift, solveGarmentDrape, solveListenerPosture, solvePostureTransition } from './biped-posture.js';
import {
  ARM_L,
  ARM_R,
  FIGURE_POSES,
  HIPS,
  LEGS_FREE,
  LIE,
  OUT_L,
  OUT_R,
  THIGH_L,
  THIGH_R,
  easePose,
  editable,
  stanceOf,
} from './figure-pose-table.js';
import { LEFT, RIGHT } from './figure-arms.js';
import { HAS_LEFT } from './figure-acts.js';
import { bowInHands } from './figure-bow-draw.js';
import { mounting, placeMounting } from './figure-mount-up.js';
import { warpFigure } from './figure-warp.js';

const BEAST_STRIDE = 0.62, // how far a walking beast's legs swing, and how much it bobs
  BEAST_BOB = 0.045,
  CASTING_TREMOR = 0.08, // how far a caster's arms work
  STRIKE_EVERY = 1.6, // seconds from one free swing of a blade to the next: time to recover between cuts
  GUARD_ARM = -0.42, // the sword arm's place on guard, which a free swing starts from and comes back to
  IDLE_SWAY = 0.035, // how far an idle figure's arms drift with its breathing, and an idle beast's body
  IDLE_BOB = 0.008;
// A backed chair leaves tunics, robes and cloaks inside the seat rather than protruding through the frame behind.
const TUCKED_ROBE_DRAPE = { skirtSeated: [-0.95, -1.16], cloakSeated: 0, cloakLowSeated: 0 };
/**
 * The frame of a world's people, from the steps of the modules it is made of.
 * @param {object} steps - What createFigurePose made: seat, arms, legs, head ({face, head}), gaze, mount ({rideMount}), body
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
    { slideBlade, supportBlade, supportSpear } = steps.blade;
  const flier = a => {
    const creature = creatures[a.kind];
    return !!(creature && creature.flier);
  };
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
    act: null,
    blow: null,
    legsOff: 0, // how far the legs are not standing, and how far the figure is seated
    seated: 0,
    gait: null, // the stride (figure-locomotion.js) and, as far as the figure is on its feet, its pace, run, leg swing and lean into it
    go: 0,
    run: 0,
    swing: 0,
    armSwing: 0, // the arms' swing against the legs, a little behind them: 1 with the left arm furthest back
    tip: 0,
    shift: 0, // the hips shifted forward
    armsFree: 1, // how much of their swing the arms keep
    holding: 0, // how far the arm that carries something holds it up
    tilt: 0, // how far the shoulders tip to one side (the hips' tilt over the bearing foot, less the chest's against their list), and their whole turn
    bodyTwist: 0,
    weight: 0, // which leg someone standing rests on: 1 the right, -1 the left, 0 both or not standing
    still: false, // true for skulls, withered husks, and empty suits of armour that do not fidget or breathe
    transition: null, // transient forward lean and hand brace while rising from or settling into a seat, kneel, or the ground
    drift: null, // subtle weight and gaze drift for seated, mounted, kneeling, or listening characters
    look: null, // current gaze bearing and scene handoff/threat timing
    listener: null, // partial chest/shoulder turn, handoff nods, and nearby threat recoil
    groundConform: null, // slope conformity for crawling and curved-ground recumbent figures
    cadence: null, // active syllable viseme envelope while speaking
    tuckRobe: false, // whether a backed chair tucks tunics, robes and cloaks inside the seat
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
      glancePrev: 0,
    },
    _drape = {
      cloakPitch: 0,
      cloakLowPitch: 0,
      capeSpread: 0,
      capeFaceDown: 0,
      capeBackFloor: 0,
      skirtRearPitch: 0,
      seatedKneeSpread: 0,
    };
  let _chestTwist = new Float32Array(512),
    _skirtPitch = new Float32Array(512);
  function ensurePoseCapacity(index) {
    if (index < _chestTwist.length) return;
    let nextLen = _chestTwist.length;
    while (nextLen <= index) nextLen *= 2;
    const nextTwist = new Float32Array(nextLen),
      nextSkirt = new Float32Array(nextLen);
    nextTwist.set(_chestTwist);
    nextSkirt.set(_skirtPitch);
    _chestTwist = nextTwist;
    _skirtPitch = nextSkirt;
  }
  const KNEE_GROUND = 0.5, // a kneeling figure less far down than this kneels on the ground under its knee
    EASE_RATE = 7, // a second, for the values eased gently
    STEP_RATE = 7.5, // radians of the stride a second, walking, and more with the speed; and at rest, the slow phase of the breath
    STEP_PER_SPEED = 0.4,
    REST_RATE = 1.4,
    CLOAK_AT_REST = 0.05; // a cloak hangs a little out from the back, and swings a little with the breath
  // Sets the frame's work record for an actor: what it is, what it is doing and where its pose stands.
  function begin(a, i, dt) {
    const w = work;
    w.i = i;
    w.walking = a.speed > 0.3 && !flier(a) && !a.mount;
    w.human = a.kind === 'human' && !!a.foreL;
    w.stance = mountActions.isCarriedBody(a) ? FIGURE_POSES.idle : stanceOf(a);
    w.dt = dt;
    w.easeK = Math.min(1, dt * EASE_RATE);
    w.size = a.group.scale.y;
    w.sitting = w.human && (a.pose === 'sit' || a.pose === 'sittalk' || !!a.mount);
    w.kneeling = w.human && a.pose === 'kneel';
    w.legsFree = w.human && !!LEGS_FREE[a.pose];
    w.grounded = a.fixY === null;
    w.held = w.human ? a.hold : null;
    w.restArm = w.held && w.held.rest ? (w.held.left ? LEFT : RIGHT) : -1;
    w.talking = a.pose === 'talk' || a.pose === 'sittalk';
    w.swap = w.talking && !w.sitting && w.held && w.held.plant;
    w.still = !!(a.def.look?.skull || still(a));
    w.look = w.listener = w.groundConform = w.cadence = null;
    w.seatBlade = false; // a seat's drawn blade, point down by the knee (figure-seat.js), whether both fists hold it, and how far it leans from plumb
    w.bladeBoth = false;
    w.turnInL = w.turnInR = 0;
    w.bladeLean = 0;
    return w;
  }
  // The pose's targets for this frame: on a seat or a knee, or with an arm that carries something held up instead of hanging
  // (someone with a planted staff gestures with the other hand), plus slope alignment for crawling and recumbent postures.
  function targetOf(a, w, t) {
    const stance = w.stance;
    let target = stance,
      footGround = a.y;
    if (w.kneeling && w.grounded && a.cur[LIE] < KNEE_GROUND) footGround = groundUnderKnee(a, w.size);
    if (w.sitting) target = seatTarget(a, w, t);
    else if (w.kneeling) target = kneelTarget(a, w, footGround);
    w.resting = false;
    const arm = w.restArm;
    if (arm >= 0 && !w.sitting && (stance[arm] === 0 || w.swap) && stance[LIE] === 0) {
      if (target === stance) target = editable(stance);
      if (w.swap) target[ARM_L] = stance[ARM_R];
      target[arm] = w.held.rest[0];
      w.resting = true;
    }
    if (w.human && w.grounded) {
      target = conformGroundPosture(a, w, target) || target;
      w.groundConform = groundConformState();
    }
    return target;
  }
  // Applies outward and backward seated, kneeling, and supine garment clearance across cloaks, capes, and belt-hung rear skirts.
  function applyGarmentDrape(a, w, i, dt, supine) {
    if (a.cloak && supine > 0.01) a.cloak.rotation.x = lerp(a.cloak.rotation.x, _drape.cloakPitch, supine);
    if (a.cloak && w.tuckRobe && w.seated > 0.01 && supine <= 0.01) {
      a.cloak.rotation.x = lerp(a.cloak.rotation.x, 0.02, w.seated);
    }
    if (a.cloakLow) {
      // folded back at least as far as a seat or a kneeling figure's calves need; with neither, it keeps its own swing, which
      // may be forward of the back it hangs from (a bow: the cape falls plumb below the seat). Inside a backed chair, fold the
      // lower cloak forward onto the seat instead of driving it backward through the chair slats.
      const folded = _drape.cloakLowPitch > 0.01 ? Math.max(a.cloakLow.rotation.x, _drape.cloakLowPitch) : a.cloakLow.rotation.x;
      const tucked = w.tuckRobe && w.seated > 0.01 ? lerp(folded, -0.68, w.seated) : folded;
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
    _skirtPitch[i] += (_drape.skirtRearPitch - _skirtPitch[i]) * Math.min(1, dt * 7.5);
    if (a.worn) {
      const seatKneel = Math.max(w.seated, w.kneeling ? Math.max(0, w.legsOff - w.seated) : 0);
      a.worn.rotation.x = a.gearSwings ? (seatKneel > 0.02 ? Math.max(a.gearX, _skirtPitch[i]) : a.gearX) * (1 - supine) : _skirtPitch[i];
      // face down, what hangs at the belt (a scabbard at the hip) is laid toward the ground like the cape, not stood up off the back
      a.worn.rotation.x += _drape.capeFaceDown * supine;
    }
    if (_drape.seatedKneeSpread > 0.002 && a.legL && a.legR) {
      a.legL.rotation.z -= _drape.seatedKneeSpread;
      a.legR.rotation.z += _drape.seatedKneeSpread;
    }
  }
  // What a figure does of itself in its pose, before any gesture: a creature's own motion, a beast's walk, a caster's working
  // hands, a free swing of a blade, the small sway of someone standing. Each writes into the frame's work record.
  function kindMotion(a, w, dt, t) {
    const creature = creatures[a.kind];
    if (creature && creature.motion) creature.motion(a, w, dt, t);
    else if (w.walking && !w.human) {
      const swing = Math.sin(a.phase) * BEAST_STRIDE;
      w.thighL -= swing * 0.95;
      w.thighR += swing * 0.95;
      w.bob = Math.abs(Math.cos(a.phase)) * BEAST_BOB;
    } else if (a.pose === 'cast') {
      w.armL += Math.sin(t * 9 + a.phase) * CASTING_TREMOR;
      w.armR += Math.cos(t * 8 + a.phase) * CASTING_TREMOR;
    } else if (a.pose === 'strike') {
      // a free swing: wind up, cut, recover
      const u = ((t + a.seed * 3) / STRIKE_EVERY) % 1,
        windUp = sstep(0, 0.36, u),
        cut = sstep(0.36, 0.5, u),
        recover = sstep(0.6, 1, u);
      w.armR = lerp(lerp(lerp(GUARD_ARM, -2.4, windUp), -0.95, cut), GUARD_ARM, recover); // from the guard and back to it (figure-pose-table.js)
      w.twist = lerp(lerp(0, -0.5, windUp), 0.45, cut) * (1 - recover);
      w.lean = lerp(lerp(0, -0.1, windUp), 0.26, cut) * (1 - recover);
    } else if (!w.talking && !(w.human && w.walking)) {
      w.armL += Math.sin(a.phase) * IDLE_SWAY;
      w.armR -= Math.sin(a.phase) * IDLE_SWAY;
      if (!w.human) w.bob = Math.sin(a.phase * 0.7) * IDLE_BOB;
    }
  }

  // Moves, poses and animates one visible actor (the i-th of the cast) for a frame of dt seconds at the page's time t.
  function poseActor(a, i, dt, t) {
    ensurePoseCapacity(i);
    const w = begin(a, i, dt),
      pose = a.cur,
      target = targetOf(a, w, t);
    w.transition = w.human ? solvePostureTransition(pose[HIPS], target[HIPS], pose[LIE], target[LIE], a.seed, _transition) : null;
    w.look = w.human && !w.still ? lookOf(a, i, t) : null;
    const freePosture =
        w.human &&
        !w.still &&
        pose[LIE] < 0.1 &&
        !w.walking &&
        !a.move &&
        !(a.fx_ && a.fx_.busy) &&
        a.pose !== 'guard' &&
        a.pose !== 'strike' &&
        a.pose !== 'cast' &&
        a.pose !== 'bound' &&
        a.pose !== 'crucified' &&
        a.pose !== 'suspended',
      listenerMode = freePosture
        ? w.sitting && !a.mount
          ? 'seated'
          : w.kneeling
            ? 'kneeling'
            : a.pose === 'idle' || a.pose === 'talk' || a.pose === 'lean' || a.pose === 'warm' || a.pose === 'fold'
              ? 'standing'
              : 'disabled'
        : 'disabled';
    w.listener = w.look
      ? solveListenerPosture(w.look.yaw, a.seed, listenerMode, w.look.handoffAge, w.look.threatAge, w.look.threatYaw, _listener)
      : null;
    const targetChestTwist = w.listener ? w.listener.trunkTwist * (w.talking ? 0.55 : 1) : 0;
    _chestTwist[i] += (targetChestTwist - _chestTwist[i]) * Math.min(1, dt * 5.5);

    const driftMode =
      w.human && !w.still && pose[LIE] < 0.1
        ? a.mount
          ? 'mounted'
          : w.sitting
            ? 'seated'
            : w.kneeling
              ? 'kneeling'
              : a.inScene && !w.walking && !w.talking && a.pose === 'idle'
                ? 'listening'
                : null
        : null;
    w.drift = driftMode ? restingPostureDrift(t, a.seed, driftMode, _drift) : null;
    easePose(a, target, dt);
    w.onFeet = w.human && !a.mount ? (1 - a.legsOff) * (1 - sstep(0.02, 0.3, pose[LIE])) : 0;
    if (w.onFeet < 0.01) a.phase += dt * (w.walking ? STEP_RATE + a.speed * STEP_PER_SPEED : REST_RATE); // otherwise the stride keeps it
    w.twist = (w.transition ? w.transition.trunkTwist : 0) + (w.drift ? w.drift.trunkTwist : 0) + _chestTwist[i];
    w.lean =
      (w.transition ? w.transition.trunkLean : 0) +
      (w.drift ? w.drift.trunkLean : 0) +
      (w.listener ? w.listener.trunkLean : 0) -
      (w.groundConform && w.groundConform.mode === 1 ? w.groundConform.crawlPitch : 0);
    w.bob = 0;
    w.armL = pose[ARM_L];
    w.armR = pose[ARM_R];
    w.outL = pose[OUT_L];
    w.outR = pose[OUT_R];
    w.thighL = pose[THIGH_L];
    w.thighR = pose[THIGH_R];
    w.cloak = CLOAK_AT_REST + Math.sin(t * 1.3 + a.phase) * 0.025;
    recoilArms(a, w, dt);
    kindMotion(a, w, dt, t);
    gestureArms(a, w, dt, t);
    actArms(a, w, dt);
    blowArms(a, w);
    rideMount(a, w, dt, t);
    const creature = creatures[a.kind];
    if (creature && creature.bearing) creature.bearing(a, w, dt, t, a.inScene && gaze.on ? gaze.at : a.lookAt); // a beast's body on its own legs
    w.rise = pose[HIPS];
    if (w.human) {
      startStride(a, w, dt, t);
      swingArms(a, w);
      forearms(a, w);
      legs(a, w);
      if (w.groundConform) {
        if (w.groundConform.mode === 1) a.root.rotation.z += w.groundConform.crawlRoll;
        else if (w.groundConform.mode === 2) {
          const down = sstep(0.35, 0.9, pose[LIE]),
            relax = w.groundConform.kneeRelax * down,
            // the legs bend at the hips toward the ground the body lies on (behind it on the back, before it on the face)
            drop = w.groundConform.legDrop * down * a.fall;
          a.legL.rotation.x += drop - relax * 0.55;
          a.shinL.rotation.x += relax;
          a.legR.rotation.x += drop - relax * 0.45;
          a.shinR.rotation.x += relax * 0.85;
        }
      }
      heldItems(a, w);
      if (a.bow) bowInHands(a, dt);
      face(a, w, dt, t);
      head(a, w, i, dt, t);
      sway(a, w, dt);
    } else beastLegs(a, w);
    placeArms(a, w);
    if (w.human) warpFigure(a, dt, t); // a body a power wrenches out of shape (figure-warp.js), over its pose
    if (a.mounting) mounting(a, w, dt);
    const supine = w.human ? sstep(0.25, 0.85, pose[LIE]) : 0;
    if (w.human) {
      const kneelShare = w.kneeling ? Math.max(0, w.legsOff - w.seated) : 0;
      const tuckRobe = !a.gearSwings && !a.mount && !!placedSeat(a)?.tuckRobe;
      w.tuckRobe = tuckRobe;
      solveGarmentDrape(w.seated, kneelShare, pose[LIE], a.fall, w.go, a.robe, _drape, tuckRobe ? TUCKED_ROBE_DRAPE : undefined);
      w.cloak = lerp(w.cloak + _drape.cloakPitch * 0.35, _drape.cloakPitch, supine);
    } else w.tuckRobe = false;
    swingCloak(a, w, dt);
    if (w.human) applyGarmentDrape(a, w, i, dt, supine);
    placeBody(a, w);
    if (a.mounting) placeMounting(a);
    if (a.inScene && (a.mount || a.beside)) mountActions.placeRider(a);
    if (w.act && a.act?.A.contact) a.act.A.contact(a, steps.reachArm, w.act[HAS_LEFT], a.act.t);
    if (w.held?.supportGrip) supportBlade(a, steps.arms.inHand, dt);
    else if (w.human && a.def?.look?.item === 'spear' && a.itemR)
      supportSpear(
        a,
        a.drop || a.mount || a.carryingProp || (w.act && w.act[HAS_LEFT] > 0.01) ? 0 : a.couch * (w.blow ? 1 - w.blow.w : 1),
        steps.arms,
      );
    if (a.folds) poseFolds(a.folds);
    if (a.slide) slideBlade(a); // a blade coming out of its sheath or going back, along the hand as it now is
  }

  return poseActor;
}

export { createFigurePoseFrame };
