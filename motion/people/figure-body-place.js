/**
 * Where a person's whole figure stands and how it leans, and the cloak that hangs from its shoulders: an upright figure on the
 * ground at its place (banking gently into fast turns), a falling body buckling through its knees before meeting the slope
 * under it, a creature as its own motion has it. Lengths are figure units unless named metres; angles radians.
 *
 * @level part
 * @module
 */
import * as THREE from 'three';
import { lerp } from '../../math/numbers/scalar.js';
import { solveCollapseBiomechanics, stepCloakBillow } from '../bodies/action-dynamics.js';
import { solveRecumbentSlope } from './biped-lie-ground.js';
import { horseUnderRider } from './figure-mount.js';
import { POSE_LIE, POSE_TRUNK } from '../bodies/figure-pose-table.js';
import { sideWithRoom } from './lying-room.js';
import { acrossOf } from '../bodies/body-side.js';
import { SHANK, THIGH } from '../../geometry/bodies/figure-bones.js';

const FLAT = () => 0,
  OUTDOORS = () => false,
  STILL_AIR = { x: 0, z: 1, speed: 0, gust: 0 },
  NO_CLOCK = () => 0,
  NO_TOPS = () => null,
  NO_CREATURES = {};
/**
 * The placing of a world's people, and their cloaks.
 * @param {object} options
 * @param {function(object): {cloak: object, sideSigned: number, momentum: object}} options.motionOf - An actor's steering,
 *   momentum and cloak state (figure-locomotion.js).
 * @param {function(number, number): number} [options.ground] - The ground's height (metres) at (x, z); flat at 0 by default.
 * @param {function(): boolean} [options.indoors] - Whether the place shown is indoors, out of the wind; never, by default.
 * @param {{x: number, z: number, speed: number, gust: number}} [options.wind] - The wind (motion/weather/wind.js), read each frame: its
 *   direction, metres a second and gustiness; still air by default.
 * @param {function(): number} [options.clock] - The page's time in seconds, which ripples a cloak.
 * @param {function(): ?import('../../geometry/props/furniture-tops.js').FurnitureTop[]} [options.tops] - The tops of the place shown: who
 *   goes down beside a wall goes down where there is room (lying-room.js).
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
  tops = NO_TOPS,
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
      heels: 0,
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
      slung: false,
    };

  const HEM_BEHIND = 0.08, // how far behind the hips a foot may stand and still be within a hanging hem, and how far under the seat that hem is (figure units)
    HEM_UNDER = 0.62,
    FORWARD_SHARE = 0.2,
    SLUNG_SHARE = 0.4; // how much of an arm's swing back its side of a cloak takes that a slung sword holds down
  function followArm(cape, arm, out, clearFront, seated, lying, slung) {
    if (!cape) return;
    const x = arm.rotation.x,
      free = 1 - lying; // a body on the ground lies on its cloak, or under it: the arms flung out no longer lift its sides
    // Sweep cape sides slightly back when carrying a load, prop, or person so cloth never cuts through carried items,
    // never let them in nearer than they hang over arms at ease (`out`), which would draw them through the hips,
    // and damp inward forearm yaw while seated so a cloak keeps its shoulder breadth instead of pinching across the chest.
    cape.rotation.set(
      (clearFront ? Math.max(0.16, x) : x < 0 ? x * FORWARD_SHARE : slung ? x * SLUNG_SHARE : x) * free,
      arm.rotation.y * (1 - seated * 0.85) * free,
      (out < 0 ? Math.min(out, arm.rotation.z) : Math.max(out, arm.rotation.z)) * (1 - seated * 0.5) * free,
    );
  }
  // How far back (radians, from the seat's height) a foot stands beyond where a hem hangs.
  const footBehind = (leg, shin) => {
    if (!leg || !shin) return 0;
    const thigh = leg.rotation.x,
      behind = THIGH * Math.sin(thigh) + SHANK * Math.sin(thigh + shin.rotation.x);
    return Math.max(0, behind - HEM_BEHIND) / HEM_UNDER;
  };
  // A cloak has its own weight across three axes: it lags a start, swings past a stop, billows sideways in turns and crosswinds,
  // wraps slightly around spinning shoulders, and ripples at the lower hem.
  function swingCloak(a, work, dt) {
    const clearFront = a.pose === 'carry' || a.carryingProp || !!a.hosting;
    const slung = a.sheaths?.kind === 'back' && a.sheath.scale.x === 1; // not while it is drawn
    const lying = Math.min(1, Math.max(0, (a.cur[POSE_LIE] - 0.25) / 0.6));
    followArm(a.capeL, a.armL, -a.capeOut, clearFront, work.seated, lying, slung);
    followArm(a.capeR, a.armR, a.capeOut, clearFront, work.seated, lying, slung);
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
        wx = wind.x * wind.speed * a.blown,
        wz = wind.z * wind.speed * a.blown;
      headwind = -(wx * sy + wz * cy);
      crosswind = acrossOf(a) * (wx * cy - wz * sy);
      gust = wind.gust * a.blown;
    }

    _cloakParams.basePitch = work.cloak;
    _cloakParams.lie = pose[POSE_LIE];
    _cloakParams.seated = work.tuckRobe ? 0 : a.seated * work.folds;
    _cloakParams.kneeling = work.kneeling ? work.folds : 0;
    _cloakParams.heels = work.human ? Math.max(footBehind(a.legL, a.shinL), footBehind(a.legR, a.shinR)) : 0;
    _cloakParams.trunkLean = pose[POSE_TRUNK] + work.lean;
    _cloakParams.waistBend = work.bend || 0;
    _cloakParams.yawRate = acrossOf(a) * a.spin;
    _cloakParams.sideVelocity = ms.sideSigned;
    _cloakParams.forwardAccel = ms.momentum.forwardAccel;
    _cloakParams.lateralAccel = ms.momentum.lateralAccel;
    _cloakParams.headwind = headwind;
    _cloakParams.crosswind = crosswind;
    _cloakParams.gust = gust;
    _cloakParams.timeSeconds = clock();
    _cloakParams.seed = a.seed;
    _cloakParams.slung = slung;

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
    ON_THE_SIDE = 1.3, // how far one who is curled up is rolled onto the side, and how much higher the middle then lies
    SIDE_RISE = 0.105,
    LIE_TURN = 1.5, // how far a non-human upright figure tips as it goes down, and how far it rises meanwhile
    LIE_RISE = 0.22;

  const onItsFace = a => a.forward || a.pose === 'prone';

  // Places the whole figure: at its place and height, leaning and banking as its pose and motion have it, or collapsing onto the ground.
  function placeBody(a, work) {
    const group = a.group,
      pose = a.cur,
      lie = pose[POSE_LIE],
      size = work.size;
    if (lie < FALL_STARTS) {
      a.fall = onItsFace(a) ? -1 : 1; // which way a body goes down is settled as it starts to
      a.fallSided = false;
    }
    if (work.human && lie > LYING) {
      if (!a.fallSided) {
        // Once a body is going down it takes the side with room: read once a fall, never for a figure on its feet. Asked anew here,
        // for in one long frame the pose may have gone further than FALL_STARTS already.
        if (onItsFace(a)) a.fall = -1;
        // One who is laid on their back is where a scene has them, between the posts of a bed too: only the ground turns them.
        if (work.grounded) a.fall = sideWithRoom(a, BODY_LENGTH * size, a.pose === 'lie' ? null : tops(), ground);
        a.fallSided = true;
      }
      const col = solveCollapseBiomechanics(lie, a.poseSpeed[POSE_LIE], a.fall, a.seed, _collapse),
        pitchShare = col.trunkPitchShare;
      let pitch = 0,
        roll = 0,
        y0 = a.y;
      if (work.grounded) {
        solveRecumbentSlope(ground, a, BODY_LENGTH * size, BODY_WIDTH * size, _recumbent);
        pitch = _recumbent.pitch;
        roll = _recumbent.roll;
        // over the ground it lies as it falls: let go from a hold, or over an edge
        const over = Math.max(0, a.y - ground(a.x, a.z));
        y0 = lerp(a.y, _recumbent.baseY + over, Math.min(1, pitchShare * 1.6)) + (a.groundLift || 0) * pitchShare;
      }
      const sided = work.curl * ON_THE_SIDE * (a.seed >= 0.5 ? 1 : -1);
      const hipHeightOffset = Math.min(work.rise, col.hipCollapseDrop);
      group.quaternion
        .setFromAxisAngle(yAxis, a.yaw)
        .multiply(turn.setFromAxisAngle(xAxis, pose[POSE_TRUNK] - a.fall * pitchShare * (DOWN_TURN - pitch)))
        .multiply(turn.setFromAxisAngle(yAxis, roll * pitchShare + acrossOf(a) * (col.bodyRoll * 0.45 + sided)));
      const thickness = pitchShare * (LYING_THICKNESS + SIDE_RISE * Math.sin(Math.abs(sided))) * size * Math.cos(pitch);
      group.position.set(a.x, y0 + work.bob + hipHeightOffset * size + thickness, a.z);
      return;
    }
    group.position.set(a.x, a.y + work.bob + work.rise * size, a.z);
    const creature = creatures[a.kind];
    if (creature && creature.place) creature.place(a, work, group);
    else {
      const bankRoll = work.human && !a.mount ? acrossOf(a) * motionOf(a).momentum.bankRoll * work.onFeet : 0; // the group's own turn is the world's
      group.rotation.set(pose[POSE_TRUNK] - pose[POSE_LIE] * LIE_TURN + work.lean, a.yaw, bankRoll, 'YXZ');
      if (pose[POSE_LIE] > LYING) group.position.y += pose[POSE_LIE] * LIE_RISE * size;
    }
    horseUnderRider(a, work);
  }

  return { placeBody, swingCloak };
}

export { createFigureBodyPlace };
