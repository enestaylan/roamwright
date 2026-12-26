/**
 * The arms and hands of a person's figure, and what they hold: a recoil, a gesture, an act done once and a blow taken shape
 * them in turn; then they swing against the stride, bend at the elbow, turn at the wrist, draw and sheathe a blade, keep an
 * upright thing upright, and drop what they held when their owner dies. Each step reads and writes the frame's work record
 * (figure-pose.js). Angles are radians, lengths figure units unless named metres.
 *
 * @level part
 * @module
 */
import { Quaternion, Vector3 } from 'three';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { slackElbow } from './at-ease.js';
import { FL, FR, HL, HR, LA, LEAN, LY, LZ, RA, RY, RZ, TL, TR, TWIST, WL, WR } from './gesture-parts.js';
import { GRASP, HAND_SHAPE, HAND_SHAPES, HAS_LEFT, HAS_RIGHT } from './figure-act-moments.js';
import { actOf } from './figure-acts.js';
import { POSE_LIE, POSE_TRUNK } from '../bodies/figure-pose-table.js';
import { ONE_HAND_DRAGS } from './figure-limb-drags.js';
import { handLies } from './figure-at-furniture.js';
import { easeGrip, gripOn, gripPlace, gripShape } from './figure-grip.js';
import { WRIST_REACH, shieldArm, spearHeld } from '../fights/figure-spear-shield.js';
import { liftToSpeak, sinks } from './speech-gesture.js';
import { STOWED_SCALE as STOWED, createFigureOwnGear } from './figure-own-gear.js';
import { sizeThing } from './figure-put-away.js';

/** Which arm carries something at rest (the work record's `restArm`), as the pose's places name them. */
const LEFT = 0,
  RIGHT = 1;
const SLACK_IN = { idle: true, talk: true, sit: true, sittalk: true }, // the poses in which empty hands hang slack
  SPEAKS = 0.25; // how far up from its rest a speaking hand is open
const BY_THE_GROUP = a => a.group.parent;
/**
 * The arms of a world's people.
 * @param {object} options
 * @param {function(object, number, number, boolean, boolean): Float32Array} options.gestureOf - figure-gestures.js.
 * @param {function(object, number): ?Float32Array} [options.letGo] - What is left of a gesture nobody makes any more (figure-gestures.js).
 * @param {{onTable: Function, seatedArms: Function}} options.seat - figure-seat.js.
 * @param {{endSlide: Function, followAct: Function}} options.blade - figure-blade-slide.js.
 * @param {function(object): boolean} [options.flier] - Whether an actor's forelimbs are wings its own motion poses (they are
 *   left alone here); none is, by default.
 * @param {function(object): THREE.Object3D} [options.dropInto] - What a dead hand's weapon falls into, to lie on the ground
 *   in the world: the figure's own parent by default.
 * @returns {object} recoilArms, gestureArms, actArms, blowArms, swingArms, forearms, heldItems and placeArms (the pipeline's
 *   steps, each (a, w, ...)); closeHand(a, r, atOnce, left): closes a hand whose fingers bend round a thing of radius r
 *   (metres) a scene has put in it, returning whether it could; openHand(a, left); inHand(a, r, out, left): the middle of a
 *   hand's grip in world metres, into `out`; takeGear(a) and giveGear(a): its own gear, in the hands, put away or let fall,
 *   taken from it and given back.
 */
function createFigureArms({ gestureOf, letGo = () => null, seat, blade, flier = () => false, dropInto = BY_THE_GROUP, ground = () => 0 }) {
  const { onTable, seatedArms } = seat,
    { carried, dropItem, gearGone, giveGear, ownGrip, takeGear, wornBlade } = createFigureOwnGear({ blade, dropInto, ground });
  const RECOIL_FADE = 1.6, // how fast a recoil passes, a second; how far it throws the trunk back and the arms up
    RECOIL_LEAN = 0.2,
    RECOIL_ARMS = 0.5;
  // Thrown back by one's own sorcery, arms flung up.
  function recoilArms(a, w, dt) {
    if (!(a.recoil > 0)) return;
    a.recoil = Math.max(0, a.recoil - dt * RECOIL_FADE);
    if (w.human) {
      const r = a.recoil;
      w.lean -= RECOIL_LEAN * sstep(1, 0.85, r) * r;
      w.armL -= RECOIL_ARMS * r;
      w.armR -= RECOIL_ARMS * r;
    }
  }
  const GESTURES_UNTIL_LIE = 0.3; // a figure further down on the ground than this makes no gestures
  // What the hands, the trunk and the head do in this pose; an arm that carries something keeps to that.
  function gestureArms(a, work, dt, t) {
    const upright = work.human && a.cur[POSE_LIE] < GESTURES_UNTIL_LIE;
    work.speaks =
      upright && work.sitting && !work.seatBlade && (work.talking || sinks(a, dt)) ? gestureOf(a, t, dt, work.swap, work.walking) : null;
    const gesture = (work.gesture =
      upright && !work.speaks && (!work.sitting || (a.support === 'sit' && !work.talking))
        ? gestureOf(a, t, dt, work.swap, work.walking)
        : null);
    // a seat has the arms, and gives them up as far as they are lifted to speak (forearms): only the trunk has its share
    const trunk = (work.spent = upright && !gesture ? (work.speaks ?? letGo(a, dt)) : null);
    if (trunk) {
      work.lean += trunk[LEAN];
      work.twist += trunk[TWIST];
    }
    if (!gesture) return;
    if (work.restArm !== LEFT) work.armL += gesture[LA];
    if (work.restArm !== RIGHT || work.swap) work.armR += gesture[RA];
    work.outL += gesture[LZ];
    work.outR += gesture[RZ];
    work.lean += gesture[LEAN];
    work.twist += gesture[TWIST];
  }
  // Something done once has the arms it names while it lasts, and adds to the trunk; the hand of the act closes on what the act
  // has it take hold of (another's wrist, another's arm): the left hand for an act of the left arm alone, else the right; and
  // lets go when the act does.
  function actArms(a, work, dt) {
    const left = !!a.act && a.act.A.left === 1 && a.act.A.right === 0,
      act = (work.act = work.human && a.act ? actOf(a, dt) : null),
      grasp = act ? act[GRASP] : 0;
    if (grasp !== a.grasp) {
      if (a.grasp) openHand(a, a.graspLeft);
      a.grasp = grasp;
      a.graspLeft = left;
      if (grasp) closeHand(a, grasp, false, left);
    }
    if (!act) return;
    work.armL = lerp(work.armL, act[LA], act[HAS_LEFT]);
    work.outL = lerp(work.outL, act[LZ], act[HAS_LEFT]);
    work.armR = lerp(work.armR, act[RA], act[HAS_RIGHT]);
    work.outR = lerp(work.outR, act[RZ], act[HAS_RIGHT]);
    work.lean += act[LEAN];
    work.twist += act[TWIST];
  }
  const BLOW_FELT = 0.002; // a blow weighing less than this is over
  // A blow, a parry or a stagger from the combat layer (a fight's, as the actor's `fx_`) shapes the body while it lasts, out of
  // the turn, the lean and the reach the body has already: a light one takes little of them, or the hands would start in one frame.
  function blowArms(a, work, strike) {
    const blow = (work.blow = a.fx_ && a.fx_.w > BLOW_FELT ? a.fx_ : strike);
    work.thrownL = work.thrownR = 0;
    if (!blow) return;
    const left = blow.w * blow.lw;
    work.thrownR = (blow.ra - work.armR) * blow.w;
    work.thrownL = (blow.la - work.armL) * left;
    work.armR += work.thrownR;
    work.armL += work.thrownL;
    work.outR = lerp(work.outR, blow.outR, blow.w);
    work.outL = lerp(work.outL, blow.outL, left);
    work.twist = lerp(work.twist, blow.tw, blow.w);
    work.lean = lerp(work.lean, blow.lean, blow.w);
  }
  const CARRYING_SWING = 0.12, // how much of their swing arms keep that carry a load and that hold something at rest
    RESTING_SWING = 0.12,
    RUN_ELBOWS_BACK = 0.2, // radians a runner's upper arms hang behind the upright as they swing
    WALK_ELBOW = 0.06, // radians a walker's elbows are bent beyond a stander's with the arms back
    RUN_ELBOW = 1.12, // how far a runner's elbows stay bent (a little under a right angle)
    FORWARD_FOLD = [0.28, 0.3], // how much more an elbow bends as its arm comes forward, walking and running: 16 degrees at a walk (Applied Sciences 15, 6593, 2025, table 1)
    // one arm always goes further than the other, by this share more or less and by so much more or less again: about a tenth to a
    // quarter between the two (Kuhtz-Buschbeck and others 2008, Gait and Posture 27, 447)
    UNEVEN = [0.05, 0.08],
    HANGS_BACK = 0.05; // radians a walker's arms swing further behind the upright than before it: an estimate
  // The arms swing against the legs' stride (figure-legs.js has set the stride's swing and the walker's own gait), wider at a run.
  function swingArms(a, w) {
    const blow = w.blow;
    w.armsFree = (blow ? 1 - blow.w : 1) * (a.pose === 'carry' || a.pose === 'guard' ? CARRYING_SWING : 1) * w.style.arms; // a load and a guard are held, not swung
    const reach = w.armReach * w.armsFree, // at a run the hands swing between the hip and the breast, not up beside the face
      drawnBack = lerp(HANGS_BACK, RUN_ELBOWS_BACK, w.run) * w.go * w.armsFree; // a runner's elbows work behind the body more than before it
    const uneven = (a.seed > 0.5 ? 1 : -1) * (UNEVEN[0] + UNEVEN[1] * ((a.seed * 7.3) % 1)) * (1 - w.run);
    const plumb = w.stoop * w.go; // the arms hang from a bent back
    w.armL += drawnBack - plumb + reach * (1 + uneven) * w.armSwing * (w.restArm === LEFT ? RESTING_SWING : 1);
    w.armR += drawnBack - plumb - reach * (1 - uneven) * w.armSwing * (w.restArm === RIGHT ? RESTING_SWING : 1);
  }
  const CURLED_ARMS = [-0.75, -2.05, 0.55], // the arms of one curled up on the side: the upper arms before the breast, the elbows folded, the forearms turned in
    DEAD_ARM = 0.07, // how far behind the trunk a dead body's upper arms lie: on the ground under a body on its back, and over the back of one on its face
    FELT = 0.01, // a share of being seated or of holding something at rest smaller than this does nothing
    HANGS = [0.1, 0.24], // radians the upper arm hangs forward and the elbow bends in someone at ease, by their own measure
    // radians of a gesture's elbow, of its arm inward and of that arm's turn, from which an arm begins to be busy, and at which it hangs no more
    BUSY = { elbow: [0.1, 0.6], across: [0.06, 0.2], turned: [0.1, 0.4] },
    idles = (elbow, inward, turn) =>
      sstep(BUSY.elbow[1], BUSY.elbow[0], Math.abs(elbow)) *
      sstep(BUSY.across[1], BUSY.across[0], inward) *
      sstep(BUSY.turned[1], BUSY.turned[0], Math.abs(turn)),
    SETTLED = 0.6, // how much of that one who holds himself upright has not: his arms are down by his sides
    PALMS_BACK = [0.3, 0.35], // radians a hanging hand turns its back to the front: from the first, up to both together
    PLUMB = 0.85, // the share of the shoulders' tilt that an arm which hangs does not follow
    WRIST_IN = 1.45; // how far seated hands turn palm down
  // The elbows and the turn of each arm and hand: bent by the stride and the pose, by a gesture, an act or a blow, by what is
  // held at rest, and by the seat; seated hands turn palm down onto the table or the thighs, and forearms on a table turn in
  // towards each other from the shoulder.
  function forearms(a, work) {
    const { gesture, act, blow, held, seated, go, transition } = work;
    if (transition) {
      const freeL = act ? 1 - act[HAS_LEFT] : 1,
        freeR = act ? 1 - act[HAS_RIGHT] : 1;
      work.armL += transition.armLeftPitch * freeL;
      work.armR += transition.armRightPitch * freeR;
    }
    // walking, the elbow is loose: nearly straight as the arm swings back, bending as it comes forward; running, bent hard
    // (a walker's own gait bends a walking elbow more or less: a marcher's arm swings nearly straight)
    const elbow = lerp(work.style.elbow, 1, work.run),
      fold = lerp(FORWARD_FOLD[0], FORWARD_FOLD[1], work.run) * elbow,
      bent = lerp(WALK_ELBOW * elbow, RUN_ELBOW, work.run),
      half = 0.5 * work.elbowSwing; // the forearm comes after the arm: it is still folding as the arm turns back
    let foreL = slackElbow(work.armL) - go * work.armsFree * (bent + fold * (0.5 * go - half)),
      foreR = slackElbow(work.armR) - go * work.armsFree * (bent + fold * (0.5 * go + half));
    if (transition) {
      foreL += transition.elbowLeftBend;
      foreR += transition.elbowRightBend;
    }
    if (gesture) {
      foreL += gesture[FL];
      foreR += gesture[FR];
    }
    if (act) {
      foreL = lerp(foreL, act[FL], act[HAS_LEFT]);
      foreR = lerp(foreR, act[FR], act[HAS_RIGHT]);
    }
    if (blow) {
      foreR = lerp(foreR, blow.foreR, blow.w);
      foreL = lerp(foreL, blow.foreL, blow.w * blow.lw);
    }
    const holding = (work.holding = a.holding += ((work.resting ? 1 : 0) - a.holding) * work.easeK);
    if (holding > FELT) {
      // an act that has the carrying arm bends its elbow itself (the cup to the mouth)
      const { rest } = held ?? a.hold;
      if (work.restArm === LEFT) foreL = lerp(foreL, rest[1], holding * (act ? 1 - act[HAS_LEFT] : 1));
      else foreR = lerp(foreR, rest[1], holding * (act ? 1 - act[HAS_RIGHT] : 1));
    }
    const recumbent = sstep(0.25, 0.85, a.cur[POSE_LIE]);
    let recTurnL = 0,
      recTurnR = 0;
    if (recumbent > 0.01) {
      if ((a.support || a.pose) === 'lie' && !work.grounded) {
        // laid out peacefully on a bier or bed: upper arms rolled inward so bent forearms lie flat across the waist
        work.armL = lerp(work.armL, -0.14, recumbent);
        work.armR = lerp(work.armR, -0.16, recumbent);
        foreL = lerp(foreL, -1.28, recumbent);
        foreR = lerp(foreR, -1.34, recumbent);
        recTurnL = 1.42 * recumbent;
        recTurnR = -1.42 * recumbent;
      } else if ((a.support || a.pose) === 'lie') {
        // spent or resting on the ground: one hand resting flat across the stomach, the other slack on the ground beside the hip
        // (the upper arm along the side, the elbow barely bent: not raised off the ground toward the sky)
        work.armL = lerp(work.armL, -0.12, recumbent);
        foreL = lerp(foreL, -1.18, recumbent);
        recTurnL = 1.38 * recumbent;
        work.armR = lerp(work.armR, DEAD_ARM, recumbent);
        foreR = lerp(foreR, -0.18, recumbent);
        recTurnR = 0.35 * recumbent;
      } else if (a.pose === 'dead') {
        // fallen in death: the arms lie on the ground the body lies on, a little out from the sides, the elbows barely bent.
        // (Held forward of the trunk with the elbows bent, a body on its back lay with both hands up in the air.)
        work.armL = lerp(work.armL, DEAD_ARM * (a.fall || 1), recumbent);
        work.armR = lerp(work.armR, DEAD_ARM * 1.3 * (a.fall || 1), recumbent);
        foreL = lerp(foreL, -0.16 - 0.14 * a.seed, recumbent);
        foreR = lerp(foreR, -0.28 + 0.12 * a.seed, recumbent);
        recTurnL = -0.22 * recumbent;
        recTurnR = 0.26 * recumbent;
      } else if ((a.support || a.pose) === 'prone') {
        // face down, the arms flung out ahead over the head and lying along the ground, not driven down into it
        const ahead = -Math.PI - 1.5 * DEAD_ARM * (a.fall || -1); // down from the shoulder, which the chest holds off the ground
        work.armL = lerp(work.armL, ahead, recumbent);
        work.armR = lerp(work.armR, ahead, recumbent);
        foreL = lerp(foreL, -0.03 - 0.05 * a.seed, recumbent); // an elbow bent over the head lifts the hand off the ground
        foreR = lerp(foreR, -0.07 + 0.04 * a.seed, recumbent);
      }
    }
    if (work.curl > 0) {
      // curled up: both hands drawn in under the chin
      work.armL = lerp(work.armL, CURLED_ARMS[0], work.curl);
      work.armR = lerp(work.armR, CURLED_ARMS[0], work.curl);
      foreL = lerp(foreL, CURLED_ARMS[1], work.curl);
      foreR = lerp(foreR, CURLED_ARMS[1], work.curl);
      recTurnL = lerp(recTurnL, CURLED_ARMS[2], work.curl);
      recTurnR = lerp(recTurnR, -CURLED_ARMS[2], work.curl);
    }
    // no two arms hang alike: each elbow of someone who stands at ease is bent by its own measure, and the more on the side of the
    // leg that is free, whose shoulder is the higher
    const idleL = gesture ? idles(gesture[FL], gesture[LZ], gesture[LY]) : 1,
      idleR = gesture ? idles(gesture[FR], -gesture[RZ], gesture[RY]) : 1,
      // a blow takes an arm out of its ease by its own weight: judged by where the blow has thrown the arm, all of it would go in a few frames
      easeL =
        idleL *
        a.standing *
        sstep(0.35, 0.05, Math.abs(work.armL - work.thrownL)) *
        (1 - work.holding * (work.restArm === LEFT)) *
        (blow ? 1 - blow.w * blow.lw : 1),
      easeR =
        idleR *
        a.standing *
        sstep(0.35, 0.05, Math.abs(work.armR - work.thrownR)) *
        (1 - work.holding * (work.restArm !== LEFT)) *
        (blow ? 1 - blow.w : 1),
      own = (a.seed * 7.9) % 1,
      loose = 1 - SETTLED * work.upright;
    work.armL -= easeL * loose * HANGS[0] * (own - 0.4 + Math.max(0, work.weight)) + easeL * work.stoop * (1 - work.go);
    work.armR -= easeR * loose * HANGS[0] * (0.6 - own + Math.max(0, -work.weight)) + easeR * work.stoop * (1 - work.go);
    foreL -= easeL * loose * HANGS[1] * (0.3 + own + 0.7 * Math.max(0, work.weight));
    foreR -= easeR * loose * HANGS[1] * (1.3 - own + 0.7 * Math.max(0, -work.weight));
    work.idleL = idleL;
    work.idleR = idleR;
    work.hangsL = easeL;
    work.hangsR = easeR;
    work.foreL = foreL;
    work.foreR = foreR;
    // an act has the arms it names even in the saddle or on a seat: the seat keeps only the rest, and a fist on a seated blade's
    // hilt stays on it (a flinch or a shake moves the body and the free hand, never the blade across the face)
    const keepL = work.bladeBoth,
      keepR = work.seatBlade;
    if (seated > FELT && !gesture)
      seatedArms(a, work, a.cur[POSE_TRUNK], act && !keepL ? 1 - act[HAS_LEFT] : 1, act && !keepR ? 1 - act[HAS_RIGHT] : 1);
    const said = work.speaks,
      upL = said ? a.gesDraw.speech.upL * (act ? 1 - act[HAS_LEFT] : 1) : 0,
      upR = said ? a.gesDraw.speech.upR * (act ? 1 - act[HAS_RIGHT] : 1) : 0;
    if (said) liftToSpeak(work, a.cur[POSE_TRUNK], upL, upR);
    const look = a.def?.look,
      girthBulk = look ? Math.max(0, (look.w || 1) - 1) * 0.14 + Math.max(0, (look.belly || 0) - 0.03) * 1.1 : 0,
      tableTurnScale = 1 - clamp(girthBulk * 1.5, 0, 0.42),
      flatL = (held && held.r && !held.stow && (held.both || held.left)) || (held && held.flat),
      flatR = held && held.r && !held.stow && !held.left;
    let turnL = seated * onTable(a, true) * (0.42 + a.seed * 0.2) * tableTurnScale + (gesture ? gesture[LY] : 0) + recTurnL,
      turnR = -seated * onTable(a, false) * (0.5 - a.seed * 0.2) * tableTurnScale + (gesture ? gesture[RY] : 0) + recTurnR;
    if (act) {
      if (!keepL) turnL = lerp(turnL, act[LY], act[HAS_LEFT]);
      if (!keepR) turnR = lerp(turnR, act[RY], act[HAS_RIGHT]);
    }
    if (said) {
      turnL = lerp(turnL, said[LY], upL);
      turnR = lerp(turnR, said[RY], upR);
    }
    const freeHandL = act ? 1 - act[HAS_LEFT] : 1,
      freeHandR = act ? 1 - act[HAS_RIGHT] : 1;
    if (!held && !a.shield) a.handL.rotation.x = (gesture ? gesture[WL] * freeHandL : 0) + (act ? act[WL] : 0);
    if (!held) a.handR.rotation.x = (gesture ? gesture[WR] * freeHandR : 0) + (act ? act[WR] : 0);
    // both fists on a seated blade's hilt: each upper arm turns in to bring its fist to the middle (figure-seat.js)
    a.armL.rotation.y = work.bladeBoth ? work.turnInL : turnL;
    a.armR.rotation.y = work.bladeBoth ? -work.turnInR : turnR;
    a.handL.rotation.y =
      flatL || keepL
        ? 0
        : lerp(seated * WRIST_IN, said ? said[HL] : 0, upL) +
          easeL * (PALMS_BACK[0] + PALMS_BACK[1] * own) +
          (gesture ? gesture[HL] * freeHandL : 0) +
          (act ? act[HL] : 0);
    a.handR.rotation.y =
      flatR || work.seatBlade
        ? 0
        : lerp(-seated * WRIST_IN, said ? said[HR] : 0, upR) -
          easeR * (PALMS_BACK[0] + PALMS_BACK[1] * (1 - own)) +
          (gesture ? gesture[HR] * freeHandR : 0) +
          (act ? act[HR] : 0); // a fist on a hilt stands thumb up
    a.foreL.rotation.x = work.foreL;
    a.foreR.rotation.x = work.foreR;
    a.foreL.rotation.y = flatL || keepL ? 0 : (gesture ? gesture[TL] * freeHandL : 0) + (act ? act[TL] : 0);
    a.foreR.rotation.y = flatR || work.seatBlade ? 0 : (gesture ? gesture[TR] * freeHandR : 0) + (act ? act[TR] : 0);
  }
  const BODY_DOWN = 1.555, // how far the trunk turns as the body goes down on the ground
    GUARD_WRIST = 0.32, // how far a guard turns a blade's point up,
    LOWERED_WRIST = 0.72, // and how far a blade held at the side, out of any fight, hangs point down
    HANDS_BUSY_POSE = {
      carry: true,
      climb: true,
      crawl: true,
      cower: true,
      bound: true,
      crucified: true,
      embrace: true,
      read: true,
      write: true,
    };
  // Both fists on a seated blade's hilt, the arms turned in to the middle: the hilt turns in the fists as far as it needs for the
  // blade to stand point down before the body, leaning forward as the seat has it (figure-seat.js), whatever the arms' turn.
  const _fist = new Quaternion(),
    _down = new Vector3(),
    ALONG = new Vector3(0, 0, 1); // a held blade runs out of the fist along its bone's z
  function plumbInFists(a, w) {
    _fist.identity();
    for (let bone = a.itemR.parent; bone && bone !== a.group; bone = bone.parent) _fist.premultiply(bone.quaternion);
    _down.set(0, -Math.cos(w.bladeLean), Math.sin(w.bladeLean)).applyQuaternion(_fist.invert());
    a.itemR.quaternion.setFromUnitVectors(ALONG, _down.lerp(ALONG, 1 - w.seated).normalize());
  }
  // The wrist keeps an upright thing upright; weapons come out for a fight and go back afterwards; carried equipment clears out of
  // the way when both hands carry a prop or person; what a hand held falls when its owner dies; and the fingers close on what the hand holds.
  function heldItems(a, work) {
    const held = work.held,
      pose = a.cur,
      // One-handed trailing drags leave the carrier's other hand free to keep its drawn or held weapon.
      twoHandTask = a.carryingProp || (!!a.hosting && !ONE_HAND_DRAGS[a.hosting.kind]) || !!HANDS_BUSY_POSE[a.pose];
    if (held) {
      const trunk = pose[POSE_TRUNK] - pose[POSE_LIE] * BODY_DOWN;
      if (held.bow) {
        // an archer's bow is its own affair (figure-bow-draw.js)
      } else if (held.stow) {
        wornBlade(a, work, held, twoHandTask);
        const atRest = a.armed && !work.blow && a.pose !== 'guard' && a.pose !== 'strike';
        a.wrist += ((a.pose === 'guard' ? GUARD_WRIST : atRest ? LOWERED_WRIST : 0) - a.wrist) * work.easeK;
        const trails = work.gesture && !a.armed ? work.gesture[WR] * (work.act ? 1 - work.act[HAS_RIGHT] : 1) : 0;
        let wrist = work.blow ? lerp(a.wrist, work.blow.wrist, work.blow.w) : a.wrist + trails; // a blow cocks the blade back and snaps it through
        // seated, the blade points down at the floor by the knee: the wrist turns what it can, the hilt turns in the fist for the rest
        let turn = 0;
        if (work.seatBlade) {
          // a held blade runs out of the fist along its bone's z, so it points plumb down when the hand's whole pitch (trunk, arm,
          // elbow, wrist and the turn in the fist) is a quarter turn
          const need = Math.PI / 2 - work.bladeLean - (trunk + work.armR + work.foreR);
          wrist = lerp(wrist, clamp(need, -WRIST_REACH, WRIST_REACH), work.seated);
          turn = (need - wrist) * work.seated;
        }
        // who points with a drawn blade aims it: level, by the wrist and then by the hilt in the fist, as over a seat
        a.aims = (a.aims ?? 0) + ((a.armed && a.pose === 'point' && !work.blow && !work.act ? 1 : 0) - (a.aims ?? 0)) * work.easeK;
        if (a.aims > 0.001 && !work.seatBlade) {
          const need = -(trunk + work.armR + work.foreR),
            bends = clamp(need, -WRIST_REACH, WRIST_REACH);
          wrist = lerp(wrist, bends, a.aims);
          turn = (need - bends) * a.aims;
        }
        a.handR.rotation.x = wrist;
        a.handR.rotation.z = work.seatBlade ? -work.outR * work.seated : 0; // and stands plumb across the body, the arm being out
        if (held.both || work.bladeBoth) a.handL.rotation.x = wrist;
        if (work.bladeBoth && !a.slide?.on) plumbInFists(a, work);
        else if ((turn !== a.itemR.rotation.x || a.itemR.rotation.y || a.itemR.rotation.z) && !a.slide?.on)
          a.itemR.rotation.set(turn, 0, 0);
        if (a.sheath && a.sheaths?.kind === 'hip') a.sheath.rotation.x = work.kneeling ? -0.32 : 0; // tilt hip scabbard clear of kneeling floor
      } else {
        // Clear permanently held crossbows, staffs, mugs, or books while the hands carry a scene prop or another character.
        const clearOwn = a.sceneItemStored || (twoHandTask && a.pose !== 'dead') ? STOWED : a.itemSize;
        if (a.itemR && !a.drop) sizeThing(a, a.itemR, clearOwn);
        if (a.itemL) a.itemL.scale.setScalar(clearOwn);
        if (held.up && held.couched) spearHeld(a, work, trunk);
        else if (held.up)
          a.handR.rotation.x = clamp(
            (-Math.PI / 2) * (1 - pose[POSE_LIE]) + (work.kneeling ? 0.22 : 0) - (trunk + work.armR + work.foreR),
            -WRIST_REACH,
            WRIST_REACH,
          );
        else if (held.level) {
          a.handL.rotation.x = clamp(-Math.PI / 2 - (trunk + work.armL + work.foreL), -WRIST_REACH, WRIST_REACH);
          a.handL.rotation.y = -Math.PI / 2;
        }
      }
      if (work.restArm === LEFT && held.rest[2]) a.armL.rotation.y = held.rest[2] * work.holding;
    }
    // a blade still in its sheath stays there on a dead body: only what is in the hand falls
    if (a.itemR && !a.away && (a.pose === 'dead' ? !a.drop && !a.falls && (!held || !held.stow || a.armed) : !!a.drop)) dropItem(a);
    if (a.away || a.drop) carried(a, work.dt);
    if (a.gearTaken) gearGone(a);
    if (a.shield) shieldArm(a, work);
    // Empty bending hands take gesture shapes: flat palm for stay/behold, index out with flat thumb for point, fingers spread for cast.
    const onHands = a.pose === 'crawl' && a.move?.crawl && work.grounded && !work.still && !a.link && !work.act;
    const actShape = work.act ? HAND_SHAPES[work.act[HAND_SHAPE]] : onHands ? 'flat' : 'open';
    // a hand at rest is slack, each its own way and another after every gesture; one that speaks opens
    const rests = SLACK_IN[a.pose] && !work.act && !work.blow,
      said = work.talking ? a.gesDraw?.speech : null,
      slackR = handLies(a, false) ? 'laid' : rests && !(said?.upR > SPEAKS) ? 'slack' : 'open',
      slackL = handLies(a, true) ? 'laid' : rests && !(said?.upL > SPEAKS) ? 'slack' : 'open',
      draw = a.seed + (said?.count ?? 0) * 0.13;
    if (a.gripR && !a.gripR.r && !a.carryingProp) {
      const shapeR = actShape !== 'open' ? actShape : a.pose === 'point' ? 'point' : a.pose === 'cast' ? 'spread' : slackR;
      gripShape(a.gripR, shapeR, draw);
    }
    if (a.gripL && !a.gripL.r && !a.carryingProp) gripShape(a.gripL, a.pose === 'cast' ? 'spread' : onHands ? 'flat' : slackL, draw + 0.5);
    if (a.gripR) easeGrip(a.gripR, work.dt); // hands that are closing on something, or opening, go on
    if (a.gripL) easeGrip(a.gripL, work.dt);
  }
  const HANGING = [0.9, 0.4]; // radians an upper arm is forward or back of hanging: from the first it begins to hang by the side, from the second it does
  // The upper arms take what the frame has made of them (a flier's wings are carried by its own motion). An
  // arm that hangs by the side of someone on their feet in a robe stands out from it at least as far as the robe needs for the
  // hand to hang clear of the skirt (figure-skirts.js, skirtClear); an arm an act, a blow or a spear's guard has taken goes where
  // they send it, across the body if need be. An arm turned about z comes in toward the body by plus for the left arm and minus for the right.
  function placeArms(a, work) {
    if (!a.armL || flier(a)) return;
    let outL = work.outL - work.hangsL * PLUMB * work.tilt,
      outR = work.outR - work.hangsR * PLUMB * work.tilt;
    if (a.armClear && work.onFeet > FELT) {
      const { act, blow } = work,
        hitL = blow ? blow.w * blow.lw : 0,
        held = 1 - a.couch, // a spear's guard holds both arms where it puts them
        freeL = (act ? 1 - act[HAS_LEFT] : 1) * (1 - hitL) * held * work.idleL,
        freeR = (act ? 1 - act[HAS_RIGHT] : 1) * (blow ? 1 - blow.w : 1) * held * work.idleR;
      outL = lerp(outL, Math.min(outL, -a.armClear * work.onFeet * sstep(HANGING[0], HANGING[1], Math.abs(work.armL))), freeL);
      outR = lerp(outR, Math.max(outR, a.armClear * work.onFeet * sstep(HANGING[0], HANGING[1], Math.abs(work.armR))), freeR);
    }
    // Seated broad or rotund builds clear their torso and belly instead of letting the sit pose's inward arm angle pinch them slim.
    if (work.seated > FELT && !work.act && a.kind === 'human') {
      const look = a.def?.look,
        wide = look ? clamp(Math.max(0, (look.w || 1) - 1) * 0.16 + Math.max(0, (look.belly || 0) - 0.03) * 0.8, 0, 0.16) : 0;
      if (wide > 0) {
        outL -= wide * work.seated;
        outR += wide * work.seated;
      }
    }
    a.armL.rotation.x = a.kind === 'human' ? work.armL : 0;
    a.armL.rotation.z = outL;
    a.armR.rotation.x = a.kind === 'human' ? work.armR : 0;
    a.armR.rotation.z = outR;
  }

  // Closes the right hand of actor a round a thing of radius r (metres) that a scene has put in it, if the hand has fingers that
  // bend and holds nothing of its own; `atOnce` for a figure built with the thing already in its hand. Returns whether the hand
  // could take it yet (a figure not yet built has no hand).
  function closeHand(a, r, atOnce, left = false) {
    const grip = left ? a.gripL : a.gripR;
    if (!grip) return false;
    if (!ownGrip(a, left)) gripOn(grip, r / a.group.scale.y, atOnce);
    return true;
  }
  // Opens the hand unless it still holds its own equipment.
  function openHand(a, left = false) {
    const grip = left ? a.gripL : a.gripR;
    if (grip && !ownGrip(a, left)) gripOn(grip, 0);
  }
  // The grip centre in world metres, or the wrist for a creature with rigid fingers.
  function inHand(a, r, out, left = false) {
    const grip = left ? a.gripL : a.gripR,
      wrist = left ? a.handL : a.handR;
    if (grip) return gripPlace(grip, wrist, r / a.group.scale.y, out);
    return wrist ? wrist.getWorldPosition(out) : out.copy(a.group.position);
  }

  // One who fell to their death lets go as their body lies there, once their bones are the fall's (figure-pose-frame.js); one who
  // dies on the way down to lie (figure-ground-change.js) at once, for that way is long and a dead hand holds nothing.
  function letFall(a) {
    if ((a.falls.down || a.falls.phase === 'lowers') && a.pose === 'dead' && a.itemR && !a.away && !a.drop && (!a.hold?.stow || a.armed))
      dropItem(a);
  }
  return {
    actArms,
    blowArms,
    closeHand,
    forearms,
    gestureArms,
    giveGear,
    heldItems,
    inHand,
    letFall,
    openHand,
    placeArms,
    recoilArms,
    swingArms,
    takeGear,
  };
}

export { LEFT, RIGHT, createFigureArms };
