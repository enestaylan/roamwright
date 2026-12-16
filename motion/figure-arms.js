/**
 * The arms and hands of a person's figure, and what they hold: a recoil, a gesture, an act done once and a blow taken shape
 * them in turn; then they swing against the stride, bend at the elbow, turn at the wrist, draw and sheathe a blade, keep an
 * upright thing upright, and drop what they held when their owner dies. Each step reads and writes the frame's work record
 * (figure-pose.js). Angles are radians, lengths figure units unless named metres.
 * @module
 */
import { clamp, lerp, sstep } from '../math/scalar.js';
import { FL, FR, LA, LEAN, LY, LZ, RA, RY, RZ, TWIST } from './figure-gestures.js';
import { GRASP, HAND_SHAPE, HAND_SHAPES, HAS_LEFT, HAS_RIGHT, actOf } from './figure-acts.js';
import { LIE, TRUNK } from './figure-pose-table.js';
import { shieldHeld } from '../rendering/figure-shield.js';
import { easeGrip, gripOn, gripPlace, gripShape } from './figure-grip.js';

/** Which arm carries something at rest (the work record's `restArm`), as the pose's places name them. */
const LEFT = 0,
  RIGHT = 1;
/**
 * A spear's fighting guard, as a row of a fight's blows: the right arm forward, out from the side, its elbow; the shaft's
 * pitch (0 level, more dips the point; here a little up, at the foe's chest); the trunk's twist (the left shoulder towards
 * the foe), its lean, the hips lowered and shifted; the left arm forward, out from the side and its elbow, the hand well up
 * the shaft. The right hand is held back by the hip, the left a forearm's length ahead of it on the shaft. Radians, and figure
 * units for the hips.
 * @type {number[]}
 */
const SPEAR_GUARD = [0.1, -0.1, -0.75, -0.1, -0.3, 0.06, -0.06, 0, -0.4, -0.25, -0.45],
  UPRIGHT = -Math.PI / 2; // the pitch of a shaft held upright
const BY_THE_GROUP = a => a.group.parent;
/**
 * The arms of a world's people.
 * @param {object} options
 * @param {function(object, number, number, boolean, boolean): Float32Array} options.gestureOf - figure-gestures.js.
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
function createFigureArms({ gestureOf, seat, blade, flier = () => false, dropInto = BY_THE_GROUP }) {
  const { onTable, seatedArms } = seat,
    { endSlide, followAct } = blade;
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
  function gestureArms(a, w, dt, t) {
    const gesture = (w.gesture = w.human && !w.sitting && a.cur[LIE] < GESTURES_UNTIL_LIE ? gestureOf(a, t, dt, w.swap, w.walking) : null);
    if (!gesture) return;
    if (w.restArm !== LEFT) w.armL += gesture[LA];
    if (w.restArm !== RIGHT || w.swap) w.armR += gesture[RA];
    w.outL += gesture[LZ];
    w.outR += gesture[RZ];
    w.lean += gesture[LEAN];
    w.twist += gesture[TWIST];
  }
  // Something done once has the arms it names while it lasts, and adds to the trunk; the hand of the act closes on what the act
  // has it take hold of (another's wrist, another's arm): the left hand for an act of the left arm alone, else the right; and
  // lets go when the act does.
  function actArms(a, w, dt) {
    const left = !!a.act && a.act.A.left === 1 && a.act.A.right === 0,
      act = (w.act = w.human && a.act ? actOf(a, dt) : null),
      grasp = act ? act[GRASP] : 0;
    if (grasp !== a.grasp) {
      if (a.grasp) openHand(a, a.graspLeft);
      a.grasp = grasp;
      a.graspLeft = left;
      if (grasp) closeHand(a, grasp, false, left);
    }
    if (!act) return;
    w.armL = lerp(w.armL, act[LA], act[HAS_LEFT]);
    w.outL = lerp(w.outL, act[LZ], act[HAS_LEFT]);
    w.armR = lerp(w.armR, act[RA], act[HAS_RIGHT]);
    w.outR = lerp(w.outR, act[RZ], act[HAS_RIGHT]);
    w.lean += act[LEAN];
    w.twist += act[TWIST];
  }
  const BLOW_FELT = 0.002; // a blow weighing less than this is over
  // A blow, a parry or a stagger from the combat layer (a fight's, as the actor's `fx_`) shapes the body while it lasts.
  function blowArms(a, w) {
    const blow = (w.blow = a.fx_ && a.fx_.w > BLOW_FELT ? a.fx_ : null);
    if (!blow) return;
    const left = blow.w * blow.lw;
    w.armR = lerp(w.armR, blow.ra, blow.w);
    w.armL = lerp(w.armL, blow.la, left);
    w.outR = lerp(w.outR, blow.outR, blow.w);
    w.outL = lerp(w.outL, blow.outL, left);
    w.twist = blow.tw * blow.w;
    w.lean = blow.lean * blow.w;
  }
  const CARRYING_SWING = 0.12, // how much of their swing arms keep that carry a load, that wear a robe, and that hold something at rest
    ROBED_SWING = 0.75,
    RESTING_SWING = 0.12,
    RUN_ELBOWS_BACK = 0.2, // radians a runner's upper arms hang behind the upright as they swing
    RUN_ELBOW = 1.12, // how far a runner's elbows stay bent (a little under a right angle)
    FORWARD_FOLD = [0.42, 0.22]; // how much more an elbow bends as its arm comes forward, walking and running: a runner's hand comes up to the breast, not the chin
  // The arms swing against the legs' stride (figure-legs.js has set the stride's swing), wider at a run.
  function swingArms(a, w) {
    const blow = w.blow;
    w.armsFree = (blow ? 1 - blow.w : 1) * (a.pose === 'carry' || a.pose === 'guard' ? CARRYING_SWING : 1) * (a.robe ? ROBED_SWING : 1); // a load and a guard are held, not swung
    const reach = lerp(0.36, 0.56, w.run) * w.armsFree, // at a run the hands swing between the hip and the breast, not up beside the face
      drawnBack = RUN_ELBOWS_BACK * w.run * w.go * w.armsFree; // a runner's elbows work behind the body more than before it
    w.armL += drawnBack + reach * w.armSwing * (w.restArm === LEFT ? RESTING_SWING : 1);
    w.armR += drawnBack - reach * w.armSwing * (w.restArm === RIGHT ? RESTING_SWING : 1);
  }
  const DEAD_ARM = 0.07, // how far behind the trunk a dead body's upper arms lie: on the ground under a body on its back, and over the back of one on its face
    FELT = 0.01, // a share of being seated or of holding something at rest smaller than this does nothing
    WRIST_IN = 1.45; // how far seated hands turn palm down
  // The elbows and the turn of each arm and hand: bent by the stride and the pose, by a gesture, an act or a blow, by what is
  // held at rest, and by the seat; seated hands turn palm down onto the table or the thighs, and forearms on a table turn in
  // towards each other from the shoulder.
  function forearms(a, w) {
    const { gesture, act, blow, held, seated, go, armSwing, transition } = w;
    if (transition && transition.weight > 0.01) {
      const freeL = act ? 1 - act[HAS_LEFT] : 1,
        freeR = act ? 1 - act[HAS_RIGHT] : 1;
      w.armL += transition.armLeftPitch * freeL;
      w.armR += transition.armRightPitch * freeR;
    }
    // walking, the elbow is loose: nearly straight as the arm swings back, bending as it comes forward; running, bent hard
    const fold = lerp(FORWARD_FOLD[0], FORWARD_FOLD[1], w.run);
    let foreL = -0.14 - clamp(-w.armL, 0, 2.4) * 0.2 - go * w.armsFree * (lerp(0.04, RUN_ELBOW, w.run) + fold * Math.max(0, -armSwing)),
      foreR = -0.14 - clamp(-w.armR, 0, 2.4) * 0.2 - go * w.armsFree * (lerp(0.04, RUN_ELBOW, w.run) + fold * Math.max(0, armSwing));
    if (transition && transition.weight > 0.01) {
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
    const holding = (w.holding = a.holding += ((w.resting ? 1 : 0) - a.holding) * w.easeK);
    if (holding > FELT) {
      // an act that has the carrying arm bends its elbow itself (the cup to the mouth)
      if (w.restArm === LEFT) foreL = lerp(foreL, held.rest[1], holding * (act ? 1 - act[HAS_LEFT] : 1));
      else foreR = lerp(foreR, held.rest[1], holding * (act ? 1 - act[HAS_RIGHT] : 1));
    }
    const recumbent = sstep(0.25, 0.85, a.cur[LIE]);
    let recTurnL = 0,
      recTurnR = 0;
    if (recumbent > 0.01) {
      if (a.pose === 'lie' && !w.grounded) {
        // laid out peacefully on a bier or bed: upper arms rolled inward so bent forearms lie flat across the waist
        w.armL = lerp(w.armL, -0.14, recumbent);
        w.armR = lerp(w.armR, -0.16, recumbent);
        foreL = lerp(foreL, -1.28, recumbent);
        foreR = lerp(foreR, -1.34, recumbent);
        recTurnL = 1.42 * recumbent;
        recTurnR = -1.42 * recumbent;
      } else if (a.pose === 'lie') {
        // spent or resting on the ground: one hand resting flat across the stomach, the other slack beside the hip
        w.armL = lerp(w.armL, -0.12, recumbent);
        foreL = lerp(foreL, -1.18, recumbent);
        recTurnL = 1.38 * recumbent;
        foreR = lerp(foreR, -0.45, recumbent);
        recTurnR = 0.35 * recumbent;
      } else if (a.pose === 'dead') {
        // fallen in death: the arms lie on the ground the body lies on, a little out from the sides, the elbows barely bent.
        // (Held forward of the trunk with the elbows bent, a body on its back lay with both hands up in the air.)
        w.armL = lerp(w.armL, DEAD_ARM * (a.fall || 1), recumbent);
        w.armR = lerp(w.armR, DEAD_ARM * 1.3 * (a.fall || 1), recumbent);
        foreL = lerp(foreL, -0.16 - 0.14 * a.seed, recumbent);
        foreR = lerp(foreR, -0.28 + 0.12 * a.seed, recumbent);
        recTurnL = -0.22 * recumbent;
        recTurnR = 0.26 * recumbent;
      } else if (a.pose === 'prone') {
        // face down, the arms flung out ahead over the head and lying along the ground, not driven down into it
        const ahead = -Math.PI - 1.5 * DEAD_ARM * (a.fall || -1); // down from the shoulder, which the chest holds off the ground
        w.armL = lerp(w.armL, ahead, recumbent);
        w.armR = lerp(w.armR, ahead, recumbent);
        foreL = lerp(foreL, -0.03 - 0.05 * a.seed, recumbent); // an elbow bent over the head lifts the hand off the ground
        foreR = lerp(foreR, -0.07 + 0.04 * a.seed, recumbent);
      }
    }
    w.foreL = foreL;
    w.foreR = foreR;
    // an act has the arms it names even in the saddle or on a seat: the seat keeps only the rest
    if (seated > FELT) seatedArms(a, w, a.cur[TRUNK], act ? 1 - act[HAS_LEFT] : 1, act ? 1 - act[HAS_RIGHT] : 1);
    const look = a.def?.look,
      girthBulk = look ? Math.max(0, (look.w || 1) - 1) * 0.14 + Math.max(0, (look.belly || 0) - 0.03) * 1.1 : 0,
      tableTurnScale = 1 - clamp(girthBulk * 1.5, 0, 0.42),
      flatL = (held && held.r && !held.stow && (held.both || held.left)) || (held && held.flat),
      flatR = held && held.r && !held.stow && !held.left;
    let turnL = seated * onTable(a, true) * (0.42 + a.seed * 0.2) * tableTurnScale + (gesture ? gesture[LY] : 0) + recTurnL,
      turnR = -seated * onTable(a, false) * (0.5 - a.seed * 0.2) * tableTurnScale + (gesture ? gesture[RY] : 0) + recTurnR;
    if (act) {
      turnL = lerp(turnL, act[LY], act[HAS_LEFT]);
      turnR = lerp(turnR, act[RY], act[HAS_RIGHT]);
    }
    a.armL.rotation.y = turnL;
    a.armR.rotation.y = turnR;
    a.handL.rotation.y = flatL ? 0 : seated * WRIST_IN;
    a.handR.rotation.y = flatR || w.seatBlade ? 0 : -seated * WRIST_IN * (1 - 0.75 * a.speech); // a fist on a hilt stands thumb up
    a.foreL.rotation.x = w.foreL;
    a.foreR.rotation.x = w.foreR;
  }
  const BODY_DOWN = 1.555, // how far the trunk turns as the body goes down on the ground
    WRIST_REACH = 0.7, // the furthest a wrist turns to keep a thing upright
    GUARD_WRIST = 0.32, // how far a guard turns a blade's point up,
    LOWERED_WRIST = 0.72, // and how far a blade held at the side, out of any fight, hangs point down
    STOWED = 0.001, // the scale of what is put away: too small to see, never zero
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
    },
    // the poses a fighter is struck down into, blade in hand: wounded on the feet, on a knee, on the ground, dead
    STRUCK_DOWN = { slump: true, wounded: true, kneel: true, lie: true, prone: true, dead: true };
  // The wrist keeps an upright thing upright; weapons come out for a fight and go back afterwards; carried equipment clears out of
  // the way when both hands carry a prop or person; what a hand held falls when its owner dies; and the fingers close on what the hand holds.
  function heldItems(a, w) {
    const held = w.held,
      pose = a.cur,
      // One-handed trailing drags leave the carrier's other hand free to keep its drawn or held weapon.
      twoHandTask = a.carryingProp || (!!a.hosting && a.hosting.kind !== 'ankleDrag') || !!HANDS_BUSY_POSE[a.pose];
    if (held) {
      const trunk = pose[TRUNK] - pose[LIE] * BODY_DOWN;
      if (held.bow) {
        // an archer's bow is its own affair (figure-bow-draw.js)
      } else if (held.stow) {
        wornBlade(a, w, held, twoHandTask);
        const atRest = a.armed && !w.blow && a.pose !== 'guard' && a.pose !== 'strike';
        a.wrist += ((a.pose === 'guard' ? GUARD_WRIST : atRest ? LOWERED_WRIST : 0) - a.wrist) * w.easeK;
        let wrist = w.blow ? lerp(a.wrist, w.blow.wrist, w.blow.w) : a.wrist; // a blow cocks the blade back and snaps it through
        // seated, the blade points down at the floor by the knee: the wrist turns what it can, the hilt turns in the fist for the rest
        let turn = 0;
        if (w.seatBlade) {
          // a held blade runs out of the fist along its bone's z, so it points plumb down when the hand's whole pitch (trunk, arm,
          // elbow, wrist and the turn in the fist) is a quarter turn
          const need = Math.PI / 2 - w.bladeLean - (trunk + w.armR + w.foreR);
          wrist = lerp(wrist, clamp(need, -WRIST_REACH, WRIST_REACH), w.seated);
          turn = (need - wrist) * w.seated;
        }
        if (turn !== a.itemR.rotation.x && !a.slide?.on) a.itemR.rotation.x = turn;
        a.handR.rotation.x = wrist;
        a.handR.rotation.z = w.seatBlade ? -w.outR * w.seated : 0; // and stands plumb across the body, the arm being out
        if (held.both) a.handL.rotation.x = wrist;
        if (a.sheath && a.sheaths?.kind === 'hip') a.sheath.rotation.x = w.kneeling ? -0.32 : 0; // tilt hip scabbard clear of kneeling floor
      } else {
        // Clear permanently held crossbows, staffs, mugs, or books while the hands carry a scene prop or another character.
        const clearOwn = a.sceneItemStored || (twoHandTask && a.pose !== 'dead') ? STOWED : a.itemSize;
        if (a.itemR && !a.drop) a.itemR.scale.setScalar(clearOwn);
        if (a.itemL) a.itemL.scale.setScalar(clearOwn);
        if (held.up && a.def.look.item === 'spear') spearHeld(a, w, trunk);
        else if (held.up)
          a.handR.rotation.x = clamp(
            (-Math.PI / 2) * (1 - pose[LIE]) + (w.kneeling ? 0.22 : 0) - (trunk + w.armR + w.foreR),
            -WRIST_REACH,
            WRIST_REACH,
          );
        else if (held.level) {
          a.handL.rotation.x = clamp(-Math.PI / 2 - (trunk + w.armL + w.foreL), -WRIST_REACH, WRIST_REACH);
          a.handL.rotation.y = -Math.PI / 2;
        }
      }
      if (w.restArm === LEFT && held.rest[2]) a.armL.rotation.y = held.rest[2] * w.holding;
    }
    // a blade still in its sheath stays there on a dead body: only what is in the hand falls
    if (a.itemR && (a.pose === 'dead' ? !a.drop && (!held || !held.stow || a.armed) : !!a.drop)) dropItem(a);
    if (a.gearTaken) {
      // what was taken from them (takeGear) is gone: from the hands, from the sheath, from the ground where a dead hand let it fall
      if (a.itemR) a.itemR.scale.setScalar(STOWED);
      if (a.itemL) a.itemL.scale.setScalar(STOWED);
      if (a.sheath) a.sheath.scale.setScalar(STOWED);
    }
    if (a.shield) shieldArm(a, w);
    // Empty bending hands take gesture shapes: flat palm for stay/behold, index out with flat thumb for point, fingers spread for cast.
    const actShape = w.act ? HAND_SHAPES[w.act[HAND_SHAPE]] : 'open';
    if (a.gripR && !a.gripR.r && !a.carryingProp) {
      const shapeR = actShape !== 'open' ? actShape : a.pose === 'point' ? 'point' : a.pose === 'cast' ? 'spread' : 'open';
      gripShape(a.gripR, shapeR);
    }
    if (a.gripL && !a.gripL.r && !a.carryingProp) gripShape(a.gripL, a.pose === 'cast' ? 'spread' : 'open');
    if (a.gripR) easeGrip(a.gripR, w.dt); // hands that are closing on something, or opening, go on
    if (a.gripL) easeGrip(a.gripL, w.dt);
  }
  // A blade comes out for a fight and goes back after it, in the hand or put away at once; drawn or put away by an act, it comes
  // out of its sheath along its length, or goes back in, as the hand takes it (figure-blade-slide.js).
  function wornBlade(a, w, held, handsBusy = false) {
    // a fighter struck down keeps the blade that was out in the fist, on a knee, on the ground and dead (dropItem lays it down
    // and gives it back on rising); only one who leaves the fight on their feet puts it away
    const kept = a.armed && STRUCK_DOWN[a.pose],
      armed = !handsBusy && !a.gearTaken && (a.drawn || a.pose === 'guard' || a.pose === 'strike' || !!w.blow || !!kept || w.seatBlade);
    if (armed !== a.armed) showBlade(a, held, armed);
    followAct(a);
  }
  // The blade in the hand, and the weapon worn put away, shown or hidden by size; the hand closes on the hilt as the blade comes
  // out, and opens as it goes back.
  function showBlade(a, held, out) {
    a.armed = out;
    const on = (out ? 1 : STOWED) * a.itemSize;
    a.itemR.scale.setScalar(on);
    a.sheath.scale.setScalar(out ? STOWED : 1);
    showOpenFingers(a.openR, !out);
    if (held.both) {
      a.itemL.scale.setScalar(on);
      showOpenFingers(a.openL, !out);
    }
    gripOwn(a);
  }
  // The open fingers of a hand whose weapon is put away show while it is, or while the hand has let it fall.
  function showOpenFingers(bone, open) {
    if (bone) bone.scale.setScalar(open ? 1 : STOWED);
  }
  // ── The hands' grip (roamwright/motion/figure-grip.js) ──
  // The radius of what a hand of actor a holds of its own just now: the hilt of a blade that is out, the bow that is up, the
  // staff, spear or cane it keeps; 0 for an empty hand, a weapon put away, and what a dead hand has let fall.
  function ownGrip(a, left) {
    const held = a.hold;
    if (!held || !held.r || a.drop || a.gearTaken) return 0;
    if (!held.both && !!held.left !== left && !(left && held.supportGrip && !a.mount && !a.def?.look.onearm)) return 0;
    return held.stow && !a.armed ? 0 : held.r;
  }
  // The hands of actor a close on what they hold of their own, or open: called when that changes (a blade drawn or put away, a
  // bow raised, a thing dropped).
  function gripOwn(a) {
    if (a.gripR) gripOn(a.gripR, ownGrip(a, false));
    if (a.gripL) gripOn(a.gripL, ownGrip(a, true));
  }
  // ── The spear: carried upright, fought with in both hands ──
  // A spear stands upright in the hand at rest; in a fight (a guard, a strike, a blow) it comes down level into both hands, the
  // point at the foe, and a blow's row (blow.wrist, blow.across) aims the shaft. The wrist bends only as far as a wrist does; the
  // rest of the aim, and the shaft turned across the body, is the shaft turning in the fist about the grip (it is built on the
  // bone of what the hand holds), so a butt stroke can swing the butt up through the full turn and a parry lay the shaft across.
  function spearHeld(a, w, trunk) {
    const blow = w.blow,
      fighting = a.pose === 'guard' || a.pose === 'strike' || !!blow,
      k = (a.couch += ((fighting ? 1 : 0) - a.couch) * w.easeK),
      g = k * (blow ? 1 - blow.w : 1); // the guard, where no blow shapes the arms
    if (g > FELT) {
      w.armR = lerp(w.armR, SPEAR_GUARD[0], g);
      w.outR = lerp(w.outR, SPEAR_GUARD[1], g);
      w.foreR = lerp(w.foreR, SPEAR_GUARD[2], g);
      w.armL = lerp(w.armL, SPEAR_GUARD[8], g);
      w.outL = lerp(w.outL, SPEAR_GUARD[9], g);
      w.foreL = lerp(w.foreL, SPEAR_GUARD[10], g);
      w.twist += SPEAR_GUARD[4] * g;
      a.foreR.rotation.x = w.foreR;
      a.foreL.rotation.x = w.foreL;
    }
    let pitch = lerp(UPRIGHT * (1 - a.cur[LIE]), SPEAR_GUARD[3], k),
      across = 0;
    if (blow) {
      pitch = lerp(pitch, blow.wrist, blow.w * k);
      across = blow.across * blow.w * k;
    }
    const need = pitch - (trunk + w.armR + w.foreR),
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
  // The shield comes up from the side when its bearer fights and stays up through their own blows; a parry lifts it into the blow,
  // and a wound (blow.cover below 0) throws the arm as the blow does.
  function shieldArm(a, w) {
    const blow = w.blow,
      fighting = a.pose === 'guard' || a.pose === 'strike' || !!blow,
      k = (a.shieldUp += ((fighting ? 1 : 0) - a.shieldUp) * w.easeK),
      hold = k * (blow && blow.cover < 0 ? 1 - blow.w : 1),
      up = blow && blow.cover > 0 ? blow.w : 0;
    if (hold > FELT) {
      w.armL = lerp(w.armL, SHIELD_GUARD[0] + up * SHIELD_RAISE[0], hold);
      w.outL = lerp(w.outL, SHIELD_GUARD[1] + up * SHIELD_RAISE[1], hold);
      w.foreL = lerp(w.foreL, SHIELD_GUARD[2] + up * SHIELD_RAISE[2], hold);
      a.foreL.rotation.x = w.foreL;
    }
    shieldHeld(a, k);
  }
  // What a hand held falls when its owner dies and lies on the ground beside the body; when the figure rises again (on a knee, to
  // its feet, or a scene starts over), it is back in the hand as it was: a blade that was out is out again, the fingers round it.
  const DROPPED_AT = 0.75; // metres from the body
  function dropItem(a) {
    const it = a.itemR;
    endSlide(a);
    if (!a.drop) {
      a.drop = {
        parent: it.parent,
        p: it.position.clone(),
        q: it.quaternion.clone(),
        s: it.scale.clone(),
        open: a.openR ? a.openR.scale.x : 1,
      };
      dropInto(a).attach(it);
      gripOwn(a); // the dead hand opens
      showOpenFingers(a.openR, true);
      it.scale.setScalar(1);
      const side = a.seed > 0.5 ? 1 : -1,
        r = a.yaw + side * (1.1 + 0.6 * a.seed);
      it.position.set(
        a.group.position.x + Math.sin(r) * DROPPED_AT,
        a.group.position.y + 0.06,
        a.group.position.z + Math.cos(r) * DROPPED_AT,
      );
      it.rotation.set(0, a.yaw + 2.4 * a.seed, 0, 'YXZ'); // flat on the ground: what is held runs along its bone's z
    } else {
      const d = a.drop;
      it.visible = true; // taken up by another in a scene, it is its owner's again
      d.parent.add(it);
      it.position.copy(d.p);
      it.quaternion.copy(d.q);
      it.scale.copy(d.s);
      showOpenFingers(a.openR, d.open > STOWED);
      a.drop = null;
      gripOwn(a);
    }
  }
  // A figure's own gear (what its hands hold, what it wears put away, what its dead hand let fall) taken from it, and given back.
  function takeGear(a) {
    a.gearTaken = true;
    gripOwn(a);
  }
  function giveGear(a) {
    if (!a.gearTaken) return;
    a.gearTaken = false;
    if (a.sheath) a.sheath.scale.setScalar(1);
    if (a.drop && a.itemR) a.itemR.scale.setScalar(1);
    a.armed = undefined; // the blade's place, hand or sheath, is found again on the next frame
    gripOwn(a);
  }
  const HANGING = [0.9, 0.4]; // radians an upper arm is forward or back of hanging: from the first it begins to hang by the side, from the second it does
  // The upper arms take what the frame has made of them (a flier's wings are carried by its own motion). An
  // arm that hangs by the side of someone on their feet in a robe stands out from it at least as far as the robe needs for the
  // hand to hang clear of the skirt (figure-clothes.js, robeClear). An arm turned about z comes in toward the body by plus for the
  // left arm and minus for the right.
  function placeArms(a, w) {
    if (!a.armL || flier(a)) return;
    let outL = w.outL,
      outR = w.outR;
    if (a.armClear && w.onFeet > FELT) {
      outL = Math.min(outL, -a.armClear * w.onFeet * sstep(HANGING[0], HANGING[1], Math.abs(w.armL)));
      outR = Math.max(outR, a.armClear * w.onFeet * sstep(HANGING[0], HANGING[1], Math.abs(w.armR)));
    }
    // Seated broad or rotund builds clear their torso and belly instead of letting the sit pose's inward arm angle pinch them slim.
    if (w.seated > FELT && !w.act && a.kind === 'human') {
      const look = a.def?.look,
        wide = look ? clamp(Math.max(0, (look.w || 1) - 1) * 0.16 + Math.max(0, (look.belly || 0) - 0.03) * 0.8, 0, 0.16) : 0;
      if (wide > 0) {
        outL -= wide * w.seated;
        outR += wide * w.seated;
      }
    }
    a.armL.rotation.x = a.kind === 'human' ? w.armL : 0;
    a.armL.rotation.z = outL;
    a.armR.rotation.x = a.kind === 'human' ? w.armR : 0;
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

  return {
    actArms,
    blowArms,
    closeHand,
    forearms,
    gestureArms,
    giveGear,
    heldItems,
    inHand,
    openHand,
    placeArms,
    recoilArms,
    swingArms,
    takeGear,
  };
}

export { LEFT, RIGHT, SPEAR_GUARD, createFigureArms };
