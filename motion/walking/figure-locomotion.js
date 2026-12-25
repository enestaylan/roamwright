/**
 * Locomotion: how a person (or a beast) goes over the ground. A walk is asked for as a place and a time to be there (newMove);
 * this module curves the path gently out of the actor's initial heading, skirts stationary people within personal space while
 * still arriving on exact mark and duration, turns them at the rate a person turns, measures the ground they really covered
 * (their speed along and across their facing, and the slope underfoot), and gives the stride solver (biped-stride.js) the
 * figure's rig, which banks into turns, dips on push-off and settles on halts, and plants feet across flat ground, stairs, and
 * slopes. Lengths in the stride are figure units (a figure of full size is 1.9 high; multiply by its scale for metres); places
 * and speeds are metres and metres a second.
 * @module
 */
import { createCastKinds } from '../bodies/cast-kinds.js';
import { FIGURE_STRIDE } from './figure-stride.js';
import { crawlAlongMove } from './crawl-contacts.js';
import { createCloakState, resetCloakState } from '../bodies/action-dynamics.js';
import { createBipedStride } from './biped-stride.js';
import { GAIT_STYLES, GAIT_VARIETY, ROBED_GAIT, createGait, resolveGait, ladenGait } from './gait-styles.js';
import { fromHorse, goRoundHorse, throughHorse } from './figure-round-horse.js';
import {
  createCurvedPath,
  createMomentumState,
  planCurvedPath,
  resetMomentumState,
  sampleCurvedPath,
  stepLocomotionMomentum,
} from './path-steering.js';
import { cycleDelta } from '../../math/numbers/periodic.js';
import { TAU, clamp } from '../../math/numbers/scalar.js';
import { ANKLE, BALL, HIPS as HIP, SHANK, THIGH } from '../../geometry/bodies/figure-bones.js';
import { acrossOf } from '../bodies/body-side.js';

/**
 * @param {Object<string, {flier?: boolean}>} creatures A world's creatures by kind.
 * @param {{ kind: string }} actor
 * @returns {boolean} Whether the actor is of a kind that flies.
 */
export const isFlier = (creatures, actor) => !!creatures[actor.kind]?.flier;

const TURN_RATE = 4.6, // radians a second someone turns on the move, at most
  TURN_STILL = 3.2, // and on the spot, a step at a time
  TURN_LEAD = 0.75, // radians the head goes ahead into a turn, at most: the chest follows it and the feet come last
  LEAD_RESPONSE = 9, // how fast the head goes ahead into a turn, and comes back as it closes
  TURN_EASE = 7, // how firmly a turn closes on its mark
  TURN_SPRING = 10, // and how fast it gathers
  TURN_FIRST = 0.58, // the share of a turn made on the spot before curving into the first step
  RAMP = 0.7, // seconds to reach a walk's pace, and to come out of it
  RAMP_SHARE = 0.3, // of a short walk, at most this share each
  TURN_SHARE = 0.22, // and at most this share spent turning before setting off
  SHIFTS_FIRST = 0.32, // seconds someone standing brings the weight over one leg before the other foot goes (biped-foot-weight.js)
  SHIFT_SHARE = 0.08, // of a short walk, at most this share
  PLAIN_MOVE = 0.6, // a move shorter than this in seconds is a shift, not a walk
  ANOTHER_WAY = 1.1, // radians from its course at which a new walk is no going on from the old one
  ROLLING = 0.5; // metres a second above which a new walk carries on from the old one without a halt
const TELEPORT = 1.6, // metres in one frame treated as a new placement
  PLACED_TURN = 1, // radians in one frame past which a figure was set to a heading rather than turned to it
  SETS_OFF = 0.1, // seconds into a walk within which it is found that its walker is not up yet
  HURRIED = 0.75, // the share of its time a walk is given at the least, that had to wait
  SLOPE_SPAN = 0.45, // metres behind and ahead of a walker between which the ground's rise is measured
  BODY_RADIUS = 0.32, // metres a walker keeps from what it may not walk through
  HEEL = 0.055, // the heel behind the ankle, in figure units,
  TOES = 0.075; // and what of the toes lies before the ball of the foot, to where they press last
/**
 * Metres a second, taken over a whole move, that nobody is sent faster than: a person afoot, a rider, and any other kind by
 * name (a kind not named is not held back).
 * @type {Object<string, number>}
 */
const TOP_PACE = { afoot: 4.6, mounted: 9.5 };
const FLAT = () => 0,
  NOTHING_IN_THE_WAY = () => false,
  PLAIN = () => 'plain',
  NO_CREATURES = {};
/**
 * The locomotion of a world's people and beasts. An actor's `x`, `z`, `yaw`, `fixY` (a height a scene holds it at, or
 * null to stand on the ground), `sinkIn` (metres it treads down into soft ground), `move`, `turn`, `spin`, `speed`, `fwd`, `side`, `slope`, `px`, `pz`, `y` and its stride's
 * `feet`, `hip` and `footGround` are read and written; `kind`, `mount`, `pose`, `seed`, `robe`, `active`, `space`,
 * `primary`, `link` and `hosting` are read.
 * @param {object} [options]
 * @param {function(number, number): number} [options.ground] - The ground's height (metres) at (x, z); flat at 0 by default.
 * @param {function(number, number, number): boolean} [options.collide] - Whether a circle of a radius (metres) at (x, z) meets
 *   what may not be walked through (a wall, a stall); nothing, by default.
 * @param {Object<string, number>} [options.topPace] - TOP_PACE, or a world's own.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.kinds] - The world's own list of kinds, where a page has more than one world: a
 *   creature's row says whether it is `legged` (turns to face the way and steps round people; others glide where they are sent, facing
 *   the way) and its greatest `pace` (cast-kinds.js).
 * @param {Object<string, {flier?: boolean}>} [options.creatures] - A world's creatures by kind: a flier killed in the air falls
 *   faster and faster.
 * @param {{foot: object, pace: object}} [options.stride] - The stride's tuning (FIGURE_STRIDE, or a world's own).
 * @param {Object<string, object>} [options.gaits] - The gait styles by name (gait-styles.js GAIT_STYLES, or a world's own).
 * @param {function(object): string} [options.gaitOf] - The name of the style an actor walks in: 'plain' for all by default.
 *   Read once for each actor, when it first walks (and again only if gaitChanged(a) is called).
 * @param {object} [options.gaitVariety] - How far each person's walk strays from its style (gait-styles.js GAIT_VARIETY).
 * @param {object} [options.robed] - How a robe holds a stride in (gait-styles.js ROBED_GAIT, or a world's own).
 * @returns {object} newMove(a, x, z, dur, y, how): a move for actor a to (x, z), to be there in dur seconds (at height y if
 *   given), to set as `a.move`; how.back: without turning to face the way (a step back, a sidestep); how.on: another walk
 *   follows at once, so this one does not slow to a halt; how.after: seconds before it begins; how.ride: carried there by
 *   something that moves (a boat, a wagon), keeping time with it and standing still. travel(a, dt): each frame, takes a along
 *   its move and through its turn, sets its height and measures the ground it covered. faceTo(a, yaw): turns it to face a
 *   heading, at the rate a person turns. setCarrier(a, position): attach a human to a planar translation, or detach with
 *   null, between moves. motionOf(a): steering, momentum and cloak state. stride(a, dt, size, lean, sink,
 *   hipZ, stanceL, stanceR, free, list): the stride solver for its legs (biped-stride.js). gaitOf(a): its gait
 *   (gait-styles.js), resolved once. gaitChanged(a): read its style again from options.gaitOf.
 */
function createFigureLocomotion({
  ground = FLAT,
  collide = NOTHING_IN_THE_WAY,
  topPace = TOP_PACE,
  kinds,
  creatures = NO_CREATURES,
  stride: tuning = FIGURE_STRIDE,
  gaits = GAIT_STYLES,
  gaitOf: styleOf = PLAIN,
  gaitVariety = GAIT_VARIETY,
  robed = ROBED_GAIT,
} = {}) {
  const castKind = createCastKinds(kinds);
  // Per-actor steering, momentum, and cloak state kept outside actor instances so V8 hidden classes remain monomorphic.
  const motionStates = new WeakMap(),
    knownActors = [],
    seenActors = new WeakSet();

  function registerActor(a) {
    if (!seenActors.has(a) && castKind(a.kind).legged) {
      seenActors.add(a);
      knownActors.push(a);
    }
  }

  function motionOf(a) {
    let ms = motionStates.get(a);
    if (!ms) {
      ms = {
        path: createCurvedPath(),
        crawling: false,
        crawl: 0, // how far a crawl on the move has the body, and by what hands and knees
        crawlOn: null,
        momentum: createMomentumState(),
        cloak: createCloakState(),
        sideSigned: 0,
        groundWas: NaN, // the height stood at a frame ago
        carrier: null,
        mountX: 0,
        mountZ: 0,
        carriedX: 0,
        carriedZ: 0,
        gait: null, // its gait (gait-styles.js), resolved when first asked for, and what its scene had it walk in then
        walks: null,
        lame: null,
        load: 0, // how heavy what it carries is, as its legs have taken it up (loadOf), and its gait under that
        laden: null,
        // what it has covered since its legs last stepped (stride), and over how long: metres in the world, the heading then
        goneX: 0,
        goneZ: 0,
        goneFor: 0,
        steppedYaw: NaN,
        pace: 0, // what it covered in the last frame, metres a second, and the heading it went in
        course: 0,
        intends: false, // about to set off: the weight goes over one leg first
        lead: 0, // how far its head is ahead of its body into a turn, in radians (to the left is more)
      };
      motionStates.set(a, ms);
    }
    return ms;
  }

  // A translating platform contributes no pace. Keep the walk in the frame
  // where the actor boarded, and compensate its previous position for drift.
  function setCarrier(actor, position) {
    const motion = motionOf(actor);
    motion.carrier = position;
    motion.mountX = position?.x ?? 0;
    motion.mountZ = position?.z ?? 0;
    motion.carriedX = motion.carriedZ = 0;
  }

  // How far the actor's platform has moved since the actor last travelled: what it will be carried on by this frame. A camera
  // that rides with an actor is placed before the actors travel, and stands a frame behind the platform without it.
  const STILL = { x: 0, z: 0 },
    _ahead = { x: 0, z: 0 };
  function carriedAhead(actor) {
    const motion = actor.kind === 'human' ? motionOf(actor) : null,
      carrier = motion?.carrier;
    if (!carrier) return STILL;
    _ahead.x = carrier.x - motion.mountX - motion.carriedX;
    _ahead.z = carrier.z - motion.mountZ - motion.carriedZ;
    return _ahead;
  }

  const flier = actor => isFlier(creatures, actor);
  function isStationaryObstacle(other, self) {
    return (
      other !== self &&
      other.active &&
      other.space === self.space &&
      !(other.primary && other.primary.inScene) &&
      other.speed < 0.25 &&
      !other.move &&
      other.pose !== 'dead' &&
      other.pose !== 'lie' &&
      other.pose !== 'prone' &&
      !other.link &&
      (!self.hosting || self.hosting.subject !== other)
    );
  }

  function canPassHere(x, z) {
    return !collide(x, z, BODY_RADIUS);
  }

  const _planOpts = {
      backwards: false,
      carried: false,
      rolling: false,
      mounted: false,
      canPass: canPassHere,
    },
    _sampleOpts = {
      personalRadius: 0.75,
      seed: 0.5,
      isObstacle: isStationaryObstacle,
      canPass: canPassHere,
    };

  const [falls, climbs] = tuning.foot.edgePace;
  const solveStride = createBipedStride({
    ground,
    rig: { hipHeight: HIP, thigh: THIGH, shin: SHANK, ankleHeight: ANKLE, ballOffset: BALL, heelOffset: HEEL, toes: TOES },
    foot: tuning.foot,
    pace: tuning.pace,
  });

  // How heavy what an actor carries is, of a grown body's weight: another in its arms or on its shoulder, or whatever a pose has it
  // carry before it, which may be a stool or a chest.
  const HAULS = { carry: 1, shoulderCarry: 1, drag: 0.7, travois: 0.6, acrossBack: 1 },
    ARMFUL = 0.4,
    LIGHT = 0.01,
    TAKES_LOAD = 4; // a second, how soon the legs go under a load
  const loadOf = a => (a.hosting ? (HAULS[a.hosting.kind] ?? 0) : a.pose === 'carry' ? ARMFUL : 0);

  // An actor's own gait: the style its scene gives it (`walks`, `lame`) or its world's own, varied by its own draw, held in by a
  // robe; resolved when that changes, not each frame.
  function gaitOf(a) {
    const ms = motionOf(a);
    if (!ms.gait || ms.walks !== a.walks || ms.lame !== a.lame) {
      ms.walks = a.walks;
      ms.lame = a.lame;
      const name = a.walks ?? styleOf(a),
        style = gaits[name];
      if (!style) throw new Error(`no gait style '${name}'`);
      ms.gait = resolveGait(createGait(), style, a.seed, a.robe ? robed : null, gaitVariety);
      if (a.lame) ms.gait.lame = a.lame === 'left' ? -1 : 1;
      a.uneven = style.spared > 0 || style.stiff > 0 || style.stoop > 0;
    }
    return ms.load > LIGHT ? ladenGait((ms.laden ??= createGait()), ms.gait, ms.load) : ms.gait;
  }
  function gaitChanged(a) {
    motionOf(a).gait = null;
  }

  // What the body covered since its legs last stepped, as its bones have it (body-side.js): nothing where they have not for a while (a seat, a saddle).
  const _moved = { ahead: 0, aside: 0, turned: 0 };
  function movedSince(a, ms, dt) {
    const sy = Math.sin(a.yaw),
      cy = Math.cos(a.yaw),
      kept = ms.goneFor <= dt * 1.5 + 1e-4,
      turned = turnBetween(ms.steppedYaw, a.yaw);
    _moved.ahead = kept ? ms.goneX * sy + ms.goneZ * cy : 0;
    _moved.aside = kept ? acrossOf(a) * (ms.goneX * cy - ms.goneZ * sy) : 0;
    _moved.turned = kept && Math.abs(turned) < PLACED_TURN ? acrossOf(a) * turned : 0;
    ms.goneX = ms.goneZ = ms.goneFor = 0;
    ms.steppedYaw = a.yaw;
    return _moved;
  }
  function stride(a, dt, legLength, lean, sink, hipZ, stanceL, stanceR, free, list) {
    const ms = motionOf(a),
      moved = movedSince(a, ms, dt);
    ms.load += (loadOf(a) - ms.load) * Math.min(1, dt * TAKES_LOAD);
    return solveStride(a, dt, legLength, lean, sink, hipZ, stanceL, stanceR, free, list, gaitOf(a), ms.sideSigned, moved, ms.intends);
  }

  // The share of the way covered at share k of the time, with a ramp up over the first `into` and down over the last `out` of it.
  function paced(k, into, out) {
    const top = 1 / (1 - into / 2 - out / 2);
    if (k < into) return (top * k * k) / (2 * into);
    if (k > 1 - out) return 1 - (top * (1 - k) * (1 - k)) / (2 * out);
    return top * (k - into / 2);
  }
  // A walk for actor a to (x, z), to be there in dur seconds, at height y if given. how.back: without turning to face the way
  // (a step back, a sidestep); how.on: another walk follows at once, so this one does not slow to a halt; how.after: seconds
  // before it begins; how.ride: carried there by something that moves (a boat, a wagon), keeping time with it and standing still.
  function newMove(a, x, z, dur, y, how) {
    registerActor(a);
    const ms = motionOf(a),
      fromX = a.x - ms.carriedX,
      fromZ = a.z - ms.carriedZ,
      targetX = x - ms.carriedX,
      targetZ = z - ms.carriedZ,
      metres = Math.hypot(x - a.x, z - a.z),
      ride = !!(how && how.ride),
      // Nobody is carried over the ground faster than their legs, or their horse's, could take them: a script that allows too
      // little time for the way is given the time the way takes at a hard run or a gallop, and its mover arrives late. (Asked for
      // 150 m in 4 s, a rider crossed the picture at 40 m/s.)
      most = ride ? Infinity : a.kind === 'human' ? (a.mount ? topPace.mounted : topPace.afoot) : (castKind(a.kind).pace ?? Infinity),
      span = Math.max(0.01, dur, metres / most),
      far = metres > 0.2,
      legs = castKind(a.kind).legged,
      back = !!(how && how.back),
      walk = legs && far && span >= PLAIN_MOVE && !ride,
      // by what it covered a moment ago, since its eased speed still tells of a walk that has come to its halt; one who has to go
      // off to a side or back stops first
      rolling =
        (a.kind === 'human' ? ms.pace : a.speed) > ROLLING &&
        (a.kind !== 'human' || a.mount || Math.abs(turnBetween(ms.course, Math.atan2(x - a.x, z - a.z))) < ANOTHER_WAY);
    if (walk && !back && a.kind === 'human' && !a.mount) {
      a.support = null;
      if (a.pose === 'kneel' || a.pose === 'crouch' || a.pose === 'sit' || a.pose === 'sittalk') a.pose = 'idle';
    }
    let wait = (how && how.after) || 0;
    if (far && !ride && !back) {
      const to = Math.atan2(x - a.x, z - a.z);
      if (legs) {
        a.turn = to;
        if (walk && !rolling && a.kind === 'human' && !a.mount && a.pose !== 'crawl') wait += Math.min(SHIFTS_FIRST, span * SHIFT_SHARE);
        if (walk && !rolling) wait += Math.min((Math.abs(turnBetween(a.yaw, to)) / TURN_STILL) * TURN_FIRST, span * TURN_SHARE);
      } else a.yaw = to;
    }
    _planOpts.backwards = back || !walk;
    _planOpts.carried = ride;
    _planOpts.rolling = rolling;
    _planOpts.mounted = !!a.mount;
    planCurvedPath(fromX, fromZ, targetX, targetZ, a.yaw, _planOpts, ms.path);

    const ramp = walk ? Math.min(RAMP / (span - wait), RAMP_SHARE) : 0;
    return {
      crawl:
        walk && a.kind === 'human' && a.pose === 'crawl' && a.fixY === null && !a.mount && a.group
          ? crawlAlongMove(ms.path, a.group.scale.y, back, a.yaw, acrossOf(a))
          : null,
      x0: fromX,
      z0: fromZ,
      y0: a.fixY,
      x1: targetX,
      z1: targetZ,
      y1: y === undefined ? a.fixY : y,
      t: 0,
      held: 0, // seconds it has waited for its walker to be on their feet
      dur: span,
      wait,
      walk,
      ride,
      back,
      customFace: false,
      into: rolling ? 0 : ramp,
      out: how && how.on ? 0 : ramp,
    };
  }
  // Turns actor a to face yaw, at the rate a person turns.
  function faceTo(a, yaw) {
    a.turn = yaw;
    if (a.move) a.move.customFace = true;
  }
  // The rise of the ground actor a is crossing, per metre gone, this frame. On open ground it is read over a body's length,
  // from a pace behind to a pace ahead, so that a stone or a rut underfoot is not taken for a hill: read from one frame's two
  // centimetres instead, uneven ground gave slopes of a half and more, and everyone crossing a plain walked in a crouch with
  // short high steps. Held at a height (a deck, a roof, a stair a script climbs), it is how far that height has changed.
  function riseUnder(a, dx, dz, gone, y, teleported, ms) {
    const was = ms ? ms.groundWas : y;
    if (ms) ms.groundWas = y;
    if (gone <= 0.004 || teleported) return 0;
    if (a.fixY !== null) return Number.isNaN(was) ? 0 : clamp((y - was) / gone, -1, 1);
    const ux = (dx / gone) * SLOPE_SPAN,
      uz = (dz / gone) * SLOPE_SPAN;
    return clamp((ground(a.x + ux, a.z + uz) - ground(a.x - ux, a.z - uz)) / (2 * SLOPE_SPAN), -1, 1);
  }
  // The walk an actor is on. One given while it mounts, dismounts, goes round its horse or gets up waits until that is done, sets off from there and
  // makes up some of the time.
  function moveNow(a, dt) {
    const move = a.move;
    if (!move || move.ride || a.kind !== 'human') return move;
    if (
      a.beside &&
      !a.mounting &&
      !a.rounding &&
      move.walk &&
      !move.back &&
      move.t <= move.wait &&
      throughHorse(a.beside, a.x, a.z, move.x1, move.z1)
    ) {
      const [across, ahead] = fromHorse(a.beside, move.x1, move.z1);
      goRoundHorse(a, a.beside, Math.sign(across) * 0.9, clamp(ahead, -1.2, 1.4), false, move.dur);
    }
    if (a.mounting || a.rounding || (a.rising && move.walk && move.t < SETS_OFF)) {
      move.held += dt;
      return null;
    }
    if (!move.held) return move;
    const { carriedX, carriedZ } = motionOf(a);
    return (a.move = newMove(
      a,
      move.x1 + carriedX,
      move.z1 + carriedZ,
      Math.max(move.dur * HURRIED, move.dur - move.held),
      move.y1 ?? undefined,
      {
        back: move.back,
        on: move.out === 0,
      },
    ));
  }
  // The height of someone whose ground lies at y: over an edge they fall to what is under it, or come up it, in some frames.
  function heightAt(a, y, gone, dt) {
    const goesOn = a.settled && a.fixY === null && !a.link && gone < TELEPORT && !flier(a) && !a.move?.ride,
      slope = 1.5 * gone,
      ms = motionStates.get(a);
    if (ms && (!a.settled || gone > TELEPORT)) ms.crawl = 0; // set down elsewhere, it is off the hands and knees it had
    a.settled = true;
    return goesOn ? clamp(y, a.y - Math.max(slope, falls * dt), a.y + Math.max(slope, climbs * dt)) : y;
  }
  // Each frame: takes actor a along its walk and through its turn, sets its height, and measures the ground it really covered
  // (a.speed, and for people a.fwd along their facing and a.side across it, which the legs step to).
  function travel(a, dt) {
    registerActor(a);
    const ms = a.kind === 'human' ? motionOf(a) : null;
    if (ms && a.feet === null && Number.isNaN(a.hip)) {
      resetMomentumState(ms.momentum);
      resetCloakState(ms.cloak);
      ms.sideSigned = 0;
    }
    const move = moveNow(a, dt);
    const carrier = ms?.carrier;
    if (carrier) {
      const x = carrier.x - ms.mountX,
        z = carrier.z - ms.mountZ,
        dx = x - ms.carriedX,
        dz = z - ms.carriedZ;
      a.x += dx;
      a.z += dz;
      a.px += dx;
      a.pz += dz;
      ms.carriedX = x;
      ms.carriedZ = z;
    }
    let pace = 0;
    if (ms) ms.intends = !!move && move.walk && !move.ride && !move.crawl && move.t < move.wait + 0.3;
    if (move) {
      move.t += dt;
      const k = clamp((move.t - move.wait) / (move.dur - move.wait), 0, 1),
        eased = move.walk ? paced(k, move.into, move.out) : flier(a) && a.pose === 'dead' ? k * k : k * k * (3 - 2 * k); // a flier killed in the air falls faster and faster
      if (move.walk && !move.ride && !move.back && ms) {
        _sampleOpts.seed = a.seed;
        const sample = sampleCurvedPath(ms.path, eased, a.mount || carrier ? null : knownActors, a, dt, _sampleOpts);
        a.x = sample.x;
        a.z = sample.z;
        if (k > 0 && k < 0.97 && !move.customFace) a.turn = sample.heading;
      } else {
        a.x = move.x0 + (move.x1 - move.x0) * eased;
        a.z = move.z0 + (move.z1 - move.z0) * eased;
      }
      if (carrier) {
        a.x += ms.carriedX;
        a.z += ms.carriedZ;
      }
      if (move.y1 !== null && move.y1 !== undefined) {
        const from = move.y0 ?? ground(move.x0, move.z0);
        a.fixY = from + (move.y1 - from) * eased;
      }
      pace = k < 1 && !move.ride ? Math.hypot(move.x1 - move.x0, move.z1 - move.z0) / move.dur : 0;
      if (move.ride) {
        // carried: no ground is covered on foot
        a.px = a.x;
        a.pz = a.z;
      }
      if (k >= 1) {
        const r = move.recoil;
        a.move = r ? newMove(a, a.x + r.dx, a.z + r.dz, r.duration + r.delay, undefined, { back: true, after: r.delay }) : null;
      }
    }
    const turning = !Number.isNaN(a.turn) ? turnBetween(a.yaw, a.turn) : 0;
    if (ms) ms.lead += (clamp(acrossOf(a) * turning, -TURN_LEAD, TURN_LEAD) - ms.lead) * Math.min(1, dt * LEAD_RESPONSE);
    if (!Number.isNaN(a.turn) && !a.rising) {
      const left = turning,
        rate = a.mount ? TURN_RATE * 0.5 : TURN_STILL + (TURN_RATE - TURN_STILL) * clamp(a.speed / ROLLING, 0, 1);
      a.spin += (clamp(left * TURN_EASE, -rate, rate) - a.spin) * Math.min(1, dt * TURN_SPRING);
      a.yaw += Math.abs(a.spin * dt) > Math.abs(left) ? left : a.spin * dt;
      if (Math.abs(left) < 0.004 && Math.abs(a.spin) < 0.08) {
        a.yaw = a.turn;
        a.turn = NaN;
        a.spin = 0;
      }
    }
    const y = a.fixY !== null ? a.fixY : ground(a.x, a.z) - (a.sinkIn || 0),
      dx = a.x - a.px,
      dz = a.z - a.pz,
      gone = Math.sqrt(dx * dx + dz * dz);
    if (a.kind !== 'human') a.speed = pace;
    else if (dt > 1e-4) {
      // people are measured, so that whatever moves them (a walk, a blow that drives them back, a duel's circling) moves their feet
      const k = Math.min(1, dt * 14),
        teleported = gone > TELEPORT,
        still = teleported || gone < 1e-5,
        sy = Math.sin(a.yaw),
        cy = Math.cos(a.yaw),
        across = acrossOf(a),
        sideRaw = still ? 0 : (across * (dx * cy - dz * sy)) / dt;
      if (teleported && ms) {
        resetMomentumState(ms.momentum);
        resetCloakState(ms.cloak);
        ms.sideSigned = 0;
        if (a.feet) a.feet[11] = a.feet[12] = NaN;
      }
      a.speed += ((still ? 0 : gone / dt) - a.speed) * k;
      a.fwd += ((still ? 0 : (dx * sy + dz * cy) / dt) - a.fwd) * k;
      a.side += (Math.abs(sideRaw) - a.side) * k;
      a.slope += (riseUnder(a, dx, dz, gone, y, teleported, ms) - a.slope) * Math.min(1, dt * 5);
      if (ms) {
        if (!teleported) {
          ms.goneX += dx;
          ms.goneZ += dz;
        }
        ms.goneFor += dt;
        ms.pace = still ? 0 : gone / dt;
        if (gone > 0.004 && !teleported) ms.course = Math.atan2(dx, dz);
        ms.sideSigned += (sideRaw - ms.sideSigned) * k;
        stepLocomotionMomentum(ms.momentum, a.fwd, ms.sideSigned, across * a.spin, dt);
      }
    }
    a.px = a.x;
    a.pz = a.z;
    a.y = heightAt(a, y, gone, dt);
  }
  return { carriedAhead, faceTo, gaitChanged, gaitOf, motionOf, newMove, setCarrier, stride, travel };
}
/**
 * The smallest turn from one heading to another, in radians (to the left is more).
 * @param {number} from - Radians.
 * @param {number} to - Radians.
 * @returns {number} Radians, between -π and π.
 */
function turnBetween(from, to) {
  return cycleDelta(from, to, TAU);
}

export { TOP_PACE, createFigureLocomotion, turnBetween };
