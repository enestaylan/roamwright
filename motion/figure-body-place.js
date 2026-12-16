/**
 * Where a person's whole figure stands and how it leans, and the cloak that hangs from its shoulders: an upright figure on the
 * ground at its place (banking gently into fast turns), a falling body buckling through its knees before meeting the slope
 * under it, a creature as its own motion has it. Lengths are figure units unless named metres; angles radians.
 * @module
 */
import * as THREE from 'three';
import { lerp } from '../math/scalar.js';
import { solveCollapseBiomechanics, stepCloakBillow } from './action-dynamics.js';
import { fallSideWithRoom, solveRecumbentSlope } from './biped-lie-ground.js';
import { horseUnderRider } from './figure-mount.js';
import { LIE, TRUNK } from './figure-pose-table.js';

const FLAT = () => 0,
  OUTDOORS = () => false,
  STILL_AIR = { x: 0, z: 1, speed: 0, gust: 0 },
  NO_CLOCK = () => 0,
  NO_CREATURES = {};
/**
 * The placing of a world's people, and their cloaks.
 * @param {object} options
 * @param {function(object): {cloak: object, sideSigned: number, momentum: object}} options.motionOf - An actor's steering,
 *   momentum and cloak state (figure-locomotion.js).
 * @param {function(number, number): number} [options.ground] - The ground's height (metres) at (x, z); flat at 0 by default.
 * @param {function(): boolean} [options.indoors] - Whether the place shown is indoors, out of the wind; never, by default.
 * @param {{x: number, z: number, speed: number, gust: number}} [options.wind] - The wind (motion/wind.js), read each frame: its
 *   direction, metres a second and gustiness; still air by default.
 * @param {function(): number} [options.clock] - The page's time in seconds, which ripples a cloak.
 * @param {Object<string, {place?: function(object, object, THREE.Object3D): void}>} [options.creatures] - A world's creatures
 *   by kind: one with `place` turns its own figure's group, once it stands at its place and height.
 * @returns {{placeBody: function(object, object): void, swingCloak: function(object, object, number): void}}
 */
function createFigureBodyPlace({
  motionOf,
  ground = FLAT,
  indoors = OUTDOORS,
  wind = STILL_AIR,
  clock = NO_CLOCK,
  creatures = NO_CREATURES,
}) {
  const _recumbent = { baseY: 0, pitch: 0, roll: 0, kneeRelax: 0, legDrop: 0, chestPitch: 0, headPitch: 0, headRoll: 0 },
    _collapse = {
      trunkPitchShare: 0,
      hipCollapseDrop: 0,
      leadThighPitch: 0,
      trailThighPitch: 0,
      leadKneeBend: 0,
      trailKneeBend: 0,
      pelvisTwist: 0,
      bodyRoll: 0,
      impactBounce: 0,
    },
    _cloakParams = {
      basePitch: 0.05,
      lie: 0,
      seated: 0,
      kneeling: 0,
      trunkLean: 0,
      waistBend: 0,
      yawRate: 0,
      sideVelocity: 0,
      forwardAccel: 0,
      lateralAccel: 0,
      headwind: 0,
      crosswind: 0,
      gust: 0,
      timeSeconds: 0,
      seed: 0.5,
    };

  const FORWARD_SHARE = 0.2;
  function followArm(cape, arm, clearFront, seated, lying) {
    if (!cape) return;
    const x = arm.rotation.x,
      free = 1 - lying; // a body on the ground lies on its cloak, or under it: the arms flung out no longer lift its sides
    // Sweep cape sides slightly back when carrying a load, prop, or person so cloth never cuts through carried items,
    // and damp inward forearm yaw while seated so a cloak keeps its shoulder breadth instead of pinching across the chest.
    cape.rotation.set(
      (clearFront ? Math.max(0.16, x) : x < 0 ? x * FORWARD_SHARE : x) * free,
      arm.rotation.y * (1 - seated * 0.85) * free,
      arm.rotation.z * (1 - seated * 0.5) * free,
    );
  }
  // A cloak has its own weight across three axes: it lags a start, swings past a stop, billows sideways in turns and crosswinds,
  // wraps slightly around spinning shoulders, and ripples at the lower hem.
  function swingCloak(a, w, dt) {
    const clearFront = a.pose === 'carry' || a.carryingProp || !!a.hosting;
    const lying = Math.min(1, Math.max(0, (a.cur[LIE] - 0.25) / 0.6));
    followArm(a.capeL, a.armL, clearFront, w.seated, lying);
    followArm(a.capeR, a.armR, clearFront, w.seated, lying);
    if (!a.cloak) return;

    const pose = a.cur,
      ms = motionOf(a),
      sheltered = indoors();
    let headwind = 0,
      crosswind = 0,
      gust = 0;
    if (!sheltered) {
      const sy = Math.sin(a.yaw),
        cy = Math.cos(a.yaw),
        wx = wind.x * wind.speed,
        wz = wind.z * wind.speed;
      headwind = -(wx * sy + wz * cy);
      crosswind = wx * cy - wz * sy;
      gust = wind.gust;
    }

    _cloakParams.basePitch = w.cloak;
    _cloakParams.lie = pose[LIE];
    _cloakParams.seated = w.tuckRobe ? 0 : a.seated;
    _cloakParams.kneeling = w.kneeling ? 1 : 0;
    _cloakParams.trunkLean = pose[TRUNK] + w.lean;
    _cloakParams.waistBend = w.bend || 0;
    _cloakParams.yawRate = a.spin;
    _cloakParams.sideVelocity = ms.sideSigned;
    _cloakParams.forwardAccel = ms.momentum.forwardAccel;
    _cloakParams.lateralAccel = ms.momentum.lateralAccel;
    _cloakParams.headwind = headwind;
    _cloakParams.crosswind = crosswind;
    _cloakParams.gust = gust;
    _cloakParams.timeSeconds = clock();
    _cloakParams.seed = a.seed;

    const billow = stepCloakBillow(ms.cloak, _cloakParams, dt);
    a.cloakAt = billow.pitchX;
    a.cloak.rotation.set(billow.pitchX, billow.yawY, billow.rollZ);
    if (a.cloakLow) {
      a.cloakLowAt = billow.lowPitchX;
      a.cloakLow.rotation.set(billow.lowPitchX, billow.yawY * 0.45, billow.lowRollZ);
    }
  }

  const yAxis = new THREE.Vector3(0, 1, 0),
    xAxis = new THREE.Vector3(1, 0, 0),
    turn = new THREE.Quaternion();
  const FALL_STARTS = 0.03, // a body further down than this has chosen which way it falls
    LYING = 0.01, // and one further down than this transitions onto the ground
    BODY_LENGTH = 1.7, // a body on the ground in figure units, head to heel and across the shoulders
    BODY_WIDTH = 0.35,
    DOWN_TURN = 1.555, // how far a lying body is turned from upright
    LYING_THICKNESS = 0.088, // how far the body's middle lies above the ground, in figure units
    LIE_TURN = 1.5, // how far a non-human upright figure tips as it goes down, and how far it rises meanwhile
    LIE_RISE = 0.22;

  // Places the whole figure: at its place and height, leaning and banking as its pose and motion have it, or collapsing onto the ground.
  function placeBody(a, w) {
    const g = a.group,
      pose = a.cur,
      lie = pose[LIE],
      size = w.size;
    if (lie < FALL_STARTS) {
      a.fall = a.forward || a.pose === 'prone' ? -1 : 1; // which way a body goes down is settled as it starts to
      a.fallSided = false;
    }
    if (w.human && lie > LYING) {
      if (w.grounded && !a.fallSided) {
        // once a body is going down it takes the side with room: read once a fall, never for a figure on its feet
        a.fall = fallSideWithRoom(ground, a.x, a.z, a.yaw, a.fall, BODY_LENGTH * size);
        a.fallSided = true;
      }
      const col = solveCollapseBiomechanics(lie, a.poseSpeed[LIE], a.fall, a.seed, _collapse),
        pitchShare = col.trunkPitchShare;
      let pitch = 0,
        roll = 0,
        y0 = a.y;
      if (w.grounded) {
        solveRecumbentSlope(ground, a.x, a.z, a.yaw, a.fall, BODY_LENGTH * size, BODY_WIDTH * size, _recumbent);
        pitch = _recumbent.pitch;
        roll = _recumbent.roll;
        y0 = lerp(a.y, _recumbent.baseY, Math.min(1, pitchShare * 1.6)) + (a.groundLift || 0) * pitchShare;
      }
      const hipHeightOffset = Math.min(w.rise, col.hipCollapseDrop);
      g.quaternion
        .setFromAxisAngle(yAxis, a.yaw)
        .multiply(turn.setFromAxisAngle(xAxis, pose[TRUNK] - a.fall * pitchShare * (DOWN_TURN - pitch)))
        .multiply(turn.setFromAxisAngle(yAxis, roll * pitchShare + col.bodyRoll * 0.45));
      g.position.set(a.x, y0 + w.bob + hipHeightOffset * size + pitchShare * LYING_THICKNESS * size * Math.cos(pitch), a.z);
      return;
    }
    g.position.set(a.x, a.y + w.bob + w.rise * size, a.z);
    const creature = creatures[a.kind];
    if (creature && creature.place) creature.place(a, w, g);
    else {
      const bankRoll = w.human && !a.mount ? motionOf(a).momentum.bankRoll * w.onFeet : 0;
      g.rotation.set(pose[TRUNK] - pose[LIE] * LIE_TURN + w.lean, a.yaw, bankRoll, 'YXZ');
      if (pose[LIE] > LYING) g.position.y += pose[LIE] * LIE_RISE * size;
    }
    horseUnderRider(a, w);
  }

  return { placeBody, swingCloak };
}

export { createFigureBodyPlace };
