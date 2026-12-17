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
import { createCloakState, resetCloakState } from './action-dynamics.js';
import { createBipedStride } from './biped-stride.js';
import {
  createCurvedPath,
  createMomentumState,
  planCurvedPath,
  resetMomentumState,
  sampleCurvedPath,
  stepLocomotionMomentum,
} from './path-steering.js';
import { cycleDelta } from '../math/periodic.js';
import { TAU, clamp } from '../math/scalar.js';
import { ANKLE, BALL, HIPS as HIP, SHANK, THIGH } from './figure-bones.js';

const TURN_RATE = 4.6, // radians a second someone turns on the spot, at most
  TURN_EASE = 7, // how firmly a turn closes on its mark
  TURN_SPRING = 10, // and how fast it gathers
  TURN_FIRST = 0.58, // the share of a turn made on the spot before curving into the first step
  RAMP = 0.55, // seconds to reach a walk's pace, and to come out of it
  RAMP_SHARE = 0.35, // of a short walk, at most this share each
  TURN_SHARE = 0.22, // and at most this share spent turning before setting off
  PLAIN_MOVE = 0.6, // a move shorter than this in seconds is a shift, not a walk
  ROLLING = 0.5; // metres a second above which a new walk carries on from the old one without a halt
const TELEPORT = 1.6, // metres in one frame treated as a new placement
  SLOPE_SPAN = 0.45, // metres behind and ahead of a walker between which the ground's rise is measured
  BODY_RADIUS = 0.32, // metres a walker keeps from what it may not walk through
  HEEL = 0.055; // the heel behind the ankle, in figure units
/**
 * The pace and the feet of a person's walk and run, as biped-stride.js takes them (its `foot` and `pace`): the engine's own,
 * which a world may pass changed (createFigureLocomotion's `stride`).
 * @type {{foot: object, pace: object}}
 */
const FIGURE_STRIDE = {
  foot: {
    heelStrike: [0.3, 0.1],
    pushOff: [0.62, 0.8],
    flatAt: 0.16,
    riseAt: 0.5,
    reverseRoll: 0.5,
    response: 26,
    toeReleaseHeight: 0.05,
    sampleAhead: 0.17,
    edgeSlope: 0.6,
    maxSlopeAngle: 0.5,
    groundResponse: [30, 13],
    snapHeight: 1,
    stairSlope: 0.25,
    treadRange: [0.22, 0.5],
    stairMemory: 0.8,
    stairResponse: 3,
    stepClearance: [0.55, 0.16],
    settleSpeed: 1.5,
    settleLift: 0.05,
  },
  pace: {
    baseStep: 0.4,
    stepGain: 0.22,
    maxStep: 1.75,
    walkDuty: 0.54,
    runDuty: 0.27,
    runFrom: 2.7,
    runFull: 3.5,
    runDip: -0.012,
    runBob: 0.03,
    walkLift: 0.085,
    runLift: 0.4,
    runLanding: 0.3,
    runRetract: 0.35,
    hipResponse: 18,
    idleRate: 1.4,
    runLean: 0.2,
    hipTurn: [0.075, 0.13],
    hipDrop: 0.05,
    armLag: 0.04,
  },
};
/**
 * How a robe shortens a stride: its length, its lift and the hips' swing, as shares of an unrobed one.
 * @type {number[]}
 */
const ROBED_STRIDE = [0.62, 0.5, 0.6];
/**
 * Metres a second, taken over a whole move, that nobody is sent faster than: a person afoot, a rider, and any other kind by
 * name (a kind not named is not held back).
 * @type {Object<string, number>}
 */
const TOP_PACE = { afoot: 4.6, mounted: 9.5 };
const FLAT = () => 0,
  NOTHING_IN_THE_WAY = () => false,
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
 * @param {string[]} [options.leggedKinds] - The kinds that walk on legs, turn to face the way and step round people: people
 *   ('human') by default. Others glide where they are sent, facing the way.
 * @param {Object<string, {flier?: boolean}>} [options.creatures] - A world's creatures by kind: a flier killed in the air falls
 *   faster and faster.
 * @param {{foot: object, pace: object}} [options.stride] - The stride's tuning (FIGURE_STRIDE, or a world's own).
 * @param {number[]} [options.robed] - ROBED_STRIDE, or a world's own.
 * @returns {object} newMove(a, x, z, dur, y, how): a move for actor a to (x, z), to be there in dur seconds (at height y if
 *   given), to set as `a.move`; how.back: without turning to face the way (a step back, a sidestep); how.on: another walk
 *   follows at once, so this one does not slow to a halt; how.after: seconds before it begins; how.ride: carried there by
 *   something that moves (a boat, a wagon), keeping time with it and standing still. travel(a, dt): each frame, takes a along
 *   its move and through its turn, sets its height and measures the ground it covered. faceTo(a, yaw): turns it to face a
 *   heading, at the rate a person turns. setCarrier(a, position): attach a human to a planar translation, or detach with
 *   null, between moves. motionOf(a): steering, momentum and cloak state. stride(a, dt, size, lean, sink,
 *   hipZ, stanceL, stanceR, free, list): the stride solver for its legs (biped-stride.js).
 */
function createFigureLocomotion({
  ground = FLAT,
  collide = NOTHING_IN_THE_WAY,
  topPace = TOP_PACE,
  leggedKinds = ['human'],
  creatures = NO_CREATURES,
  stride: tuning = FIGURE_STRIDE,
  robed = ROBED_STRIDE,
} = {}) {
  const legged = new Set(leggedKinds);
  // Per-actor steering, momentum, and cloak state kept outside actor instances so V8 hidden classes remain monomorphic.
  const motionStates = new WeakMap(),
    knownActors = [],
    seenActors = new WeakSet();

  function registerActor(a) {
    if (!seenActors.has(a) && legged.has(a.kind)) {
      seenActors.add(a);
      knownActors.push(a);
    }
  }

  function motionOf(a) {
    let ms = motionStates.get(a);
    if (!ms) {
      ms = {
        path: createCurvedPath(),
        momentum: createMomentumState(),
        cloak: createCloakState(),
        sideSigned: 0,
        groundWas: NaN, // the height stood at a frame ago
        carrier: null,
        mountX: 0,
        mountZ: 0,
        carriedX: 0,
        carriedZ: 0,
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

  const flier = a => {
    const creature = creatures[a.kind];
    return !!(creature && creature.flier);
  };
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

  const solveStride = createBipedStride({
    ground,
    rig: { hipHeight: HIP, thigh: THIGH, shin: SHANK, ankleHeight: ANKLE, ballOffset: BALL, heelOffset: HEEL },
    foot: tuning.foot,
    pace: tuning.pace,
  });

  function stride(a, dt, h, lean, sink, hipZ, stanceL, stanceR, free, list) {
    return solveStride(
      a,
      dt,
      h,
      lean,
      sink,
      hipZ,
      stanceL,
      stanceR,
      free,
      list,
      a.robe ? robed[0] : 1,
      a.robe ? robed[1] : 1,
      a.robe ? robed[2] : 1,
    );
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
      most = ride ? Infinity : a.kind === 'human' ? (a.mount ? topPace.mounted : topPace.afoot) : (topPace[a.kind] ?? Infinity),
      span = Math.max(0.01, dur, metres / most),
      far = metres > 0.2,
      legs = legged.has(a.kind),
      back = !!(how && how.back),
      walk = legs && far && span >= PLAIN_MOVE && !ride,
      rolling = a.speed > ROLLING;
    let wait = (how && how.after) || 0;
    if (far && !ride && !back) {
      const to = Math.atan2(x - a.x, z - a.z);
      if (legs) {
        a.turn = to;
        if (walk && !rolling) wait += Math.min((Math.abs(turnBetween(a.yaw, to)) / TURN_RATE) * TURN_FIRST, span * TURN_SHARE);
      } else a.yaw = to;
    }
    _planOpts.backwards = back || !walk;
    _planOpts.carried = ride;
    _planOpts.rolling = rolling;
    _planOpts.mounted = !!a.mount;
    planCurvedPath(fromX, fromZ, targetX, targetZ, a.yaw, _planOpts, ms.path);

    const ramp = walk ? Math.min(RAMP / (span - wait), RAMP_SHARE) : 0;
    return {
      x0: fromX,
      z0: fromZ,
      y0: a.fixY,
      x1: targetX,
      z1: targetZ,
      y1: y === undefined ? a.fixY : y,
      t: 0,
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
    const m = a.move;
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
    if (m) {
      m.t += dt;
      const k = clamp((m.t - m.wait) / (m.dur - m.wait), 0, 1),
        e = m.walk ? paced(k, m.into, m.out) : flier(a) && a.pose === 'dead' ? k * k : k * k * (3 - 2 * k); // a flier killed in the air falls faster and faster
      if (m.walk && !m.ride && !m.back && ms) {
        _sampleOpts.seed = a.seed;
        const sample = sampleCurvedPath(ms.path, e, a.mount || carrier ? null : knownActors, a, dt, _sampleOpts);
        a.x = sample.x;
        a.z = sample.z;
        if (k > 0 && k < 0.97 && !m.customFace) a.turn = sample.heading;
      } else {
        a.x = m.x0 + (m.x1 - m.x0) * e;
        a.z = m.z0 + (m.z1 - m.z0) * e;
      }
      if (carrier) {
        a.x += ms.carriedX;
        a.z += ms.carriedZ;
      }
      if (m.y1 !== null && m.y1 !== undefined) {
        const from = m.y0 ?? ground(m.x0, m.z0);
        a.fixY = from + (m.y1 - from) * e;
      }
      pace = k < 1 && !m.ride ? Math.hypot(m.x1 - m.x0, m.z1 - m.z0) / m.dur : 0;
      if (m.ride) {
        // carried: no ground is covered on foot
        a.px = a.x;
        a.pz = a.z;
      }
      if (k >= 1) a.move = null;
    }
    if (!Number.isNaN(a.turn)) {
      const left = turnBetween(a.yaw, a.turn),
        rate = a.mount ? TURN_RATE * 0.5 : TURN_RATE;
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
        sideRaw = still ? 0 : (dx * cy - dz * sy) / dt;
      if (teleported && ms) {
        resetMomentumState(ms.momentum);
        resetCloakState(ms.cloak);
        ms.sideSigned = 0;
      }
      a.speed += ((still ? 0 : gone / dt) - a.speed) * k;
      a.fwd += ((still ? 0 : (dx * sy + dz * cy) / dt) - a.fwd) * k;
      a.side += (Math.abs(sideRaw) - a.side) * k;
      a.slope += (riseUnder(a, dx, dz, gone, y, teleported, ms) - a.slope) * Math.min(1, dt * 5);
      if (ms) {
        ms.sideSigned += (sideRaw - ms.sideSigned) * k;
        stepLocomotionMomentum(ms.momentum, a.fwd, ms.sideSigned, a.spin, dt);
      }
    }
    a.px = a.x;
    a.pz = a.z;
    a.y = y;
  }
  return { faceTo, motionOf, newMove, setCarrier, stride, travel };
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

export { FIGURE_STRIDE, ROBED_STRIDE, TOP_PACE, createFigureLocomotion, turnBetween };
