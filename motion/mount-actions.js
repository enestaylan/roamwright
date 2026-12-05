/** Scene-directed movement of an existing mount and transfers out of its saddle. @module */
import * as THREE from 'three';
import { cycleDelta } from '../math/periodic.js';
import { clamp, sstep, TAU } from '../math/scalar.js';
import { BONE } from './quadruped.js';
import { advanceHorsePath, HORSE_REAR_SECONDS, HORSE_STAMP_SECONDS, SCENE_HORSE_IDLE } from './horse-action.js';

const GALLOP = 11, // metres per second
  ACCELERATION = 3.1,
  WHEEL_RATE = 2.5,
  LEAD_PACE = 1.65,
  LEAD_TURN = 2, // radians per second
  LEAD_ACCELERATION = 2.4,
  GRAVITY = 9.81,
  HAND_FROM_BRIDLE = 0.38, // metres of slack between the bit and a hand leading the horse
  REIN_GRIP = 0.018;

/**
 * Creates the scene cue layer for figure mounts. The world's existing mount rig does the gait, ground contact and drawing.
 * @param {object} options
 * @param {function(number, number): number} options.ground Ground height in metres.
 * @param {Function} options.standHorse Detaches an existing mount from its rider.
 * @param {Function} options.reachArm Figure arm IK.
 * @param {object} options.hands Figure hand placement and grip helpers.
 * @returns {object} Cue, frame and reset hooks consumed by the figure pose pipeline.
 */
export function createMountActions({ ground, standHorse, reachArm, hands }) {
  const states = new WeakMap(),
    leads = [],
    grip = new THREE.Vector3(),
    target = new THREE.Vector3(),
    zero = new THREE.Vector3();

  function restReins(horse) {
    const ends = horse.H.rig.bones[BONE.crest];
    if (ends.userData.rest) ends.position.copy(ends.userData.rest);
    else ends.userData.rest = ends.position.clone();
  }

  function reset(actor) {
    const state = states.get(actor);
    if (!state) return;
    if (state.leader) {
      hands.openHand(state.leader, true);
      leads.splice(leads.indexOf(state), 1);
    }
    restReins(state.horse);
    states.delete(actor);
  }

  function detach(actor, horse) {
    standHorse(actor, horse);
    actor.steed ??= horse;
    actor.mounting = actor.mount = null;
    actor.beside = horse;
    horse.x = actor.x;
    horse.z = actor.z;
    horse.yaw = actor.yaw;
    restReins(horse);
  }

  function exitSaddle(actor, state) {
    const horse = state.horse,
      sin = Math.sin(actor.yaw),
      cos = Math.cos(actor.yaw),
      forward = clamp(actor.fwd, -2, GALLOP),
      side = state.side;
    state.flight = {
      x: actor.x,
      z: actor.z,
      y: actor.group.position.y,
      vx: forward * sin + 2.85 * side * cos,
      vz: forward * cos - 2.85 * side * sin,
      time: 0,
    };
    if (state.outcome !== 'dead') actor.pose = 'prone';
    actor.forward = state.outcome !== 'dead';
    actor.move = null;
    actor.turn = NaN;
    actor.spin = 0;
    detach(actor, horse);
    state.x = horse.x;
    state.z = horse.z;
    state.yaw = horse.yaw;
  }

  // `throw` and `body` wait for the next lethal strike unless the script supplies a recovery pose.
  function cue(
    actor,
    kind,
    {
      x,
      z,
      speed = GALLOP,
      side = -1,
      leader = null,
      across = 0.62,
      outcome = kind === 'founder' ? 'crouch' : 'dead',
      headless = false,
    } = {},
  ) {
    if (!actor || !['rear', 'bolt', 'lead', 'hold', 'founder', 'throw', 'body', 'stamp'].includes(kind)) return false;
    const horse = actor.mount || actor.beside;
    if (!horse || (kind === 'lead' && (actor.mount || !leader || !hands)) || ((kind === 'throw' || kind === 'body') && !actor.mount))
      return false;
    const carried = states.get(actor)?.headless && actor.pose === 'dead';
    reset(actor);
    if (kind === 'hold') return true;
    const riding = actor.mount === horse,
      vx = riding ? actor.x : horse.x,
      vz = riding ? actor.z : horse.z,
      yaw = riding ? actor.yaw : horse.yaw,
      state = {
        kind,
        horse,
        leader: kind === 'lead' ? leader : null,
        across,
        leadYaw: leader?.yaw ?? 0,
        time: 0,
        x: vx,
        z: vz,
        yaw,
        toX: x ?? vx,
        toZ: z ?? vz,
        speed: riding ? Math.max(0, actor.fwd) : 0,
        pace: clamp(speed, 0.1, GALLOP),
        side: side < 0 ? -1 : 1,
        pending: (kind === 'throw' || kind === 'body') && outcome === 'dead' && actor.pose !== 'dead',
        outcome,
        headless: headless || carried,
        flight: null,
      };
    states.set(actor, state);
    restReins(horse);
    if (kind === 'lead') {
      leads.push(state);
      hands.closeHand(leader, REIN_GRIP, false, true);
    }
    if ((kind === 'rear' || kind === 'bolt') && riding) {
      actor.move = null;
      actor.turn = NaN;
      actor.spin = 0;
    }
    if (riding && (kind === 'founder' || (kind === 'throw' && !state.pending))) exitSaddle(actor, state);
    return true;
  }

  function advanceRelease(actor, state, dt) {
    const flight = state.flight;
    if (!flight) return;
    flight.time += dt;
    const t = flight.time,
      nextX = flight.x + flight.vx * t,
      nextZ = flight.z + flight.vz * t;
    actor.x = nextX;
    actor.z = nextZ;
    const height = flight.y + 0.55 * t - GRAVITY * t * t * 0.5;
    if (height > ground(nextX, nextZ) + 0.09) return;
    actor.pose = state.outcome;
    state.flight = null;
  }

  function advanceLead(state, dt) {
    const leader = state.leader,
      move = leader.move;
    if (move) {
      const dx = move.x1 - leader.x,
        dz = move.z1 - leader.z;
      if (Math.hypot(dx, dz) > 0.3) state.leadYaw = Math.atan2(dx, dz);
    }
    // Keep the line of travel while the leader pauses or looks back.
    const sin = Math.sin(state.leadYaw),
      cos = Math.cos(state.leadYaw);
    // The horse's muzzle follows the leader's left hand. Keep the shoulders a step behind and clear of the leader's feet.
    state.toX = leader.x - 1.45 * sin - state.across * cos;
    state.toZ = leader.z - 1.45 * cos + state.across * sin;
    state.pace = LEAD_PACE;
    const room = (state.toX - state.x) * sin + (state.toZ - state.z) * cos;
    if (room <= 0.05) {
      // When the route doubles back, pivot while the handler steps clear of the shoulder.
      state.yaw += clamp(cycleDelta(state.yaw, state.leadYaw, TAU), -LEAD_TURN * dt, LEAD_TURN * dt);
      state.speed = Math.max(0, state.speed - LEAD_ACCELERATION * dt);
      state.x += Math.sin(state.yaw) * state.speed * dt;
      state.z += Math.cos(state.yaw) * state.speed * dt;
      return;
    }
    advanceHorsePath(state, dt, LEAD_ACCELERATION, LEAD_TURN);
  }

  function travel(actor, dt) {
    const state = states.get(actor);
    if (!state) return;
    if (state.pending) {
      if (actor.pose !== 'dead') return;
      state.pending = false;
      state.speed = Math.max(0, actor.fwd);
      state.x = actor.x;
      state.z = actor.z;
      state.yaw = actor.yaw;
      if (state.kind === 'throw') exitSaddle(actor, state);
    }
    state.time += dt;
    const riding = actor.mount === state.horse;
    if (riding && actor.move && state.kind === 'bolt') {
      reset(actor); // a later explicit ride takes over the path
      return;
    }
    advanceRelease(actor, state, dt);
    if (state.kind === 'lead') advanceLead(state, dt);
    else if (state.kind === 'bolt' || state.kind === 'body' || state.kind === 'throw')
      advanceHorsePath(state, dt, ACCELERATION, WHEEL_RATE);
    else if (state.kind === 'founder' && state.speed > 0) {
      state.speed = Math.max(0, state.speed - 12 * dt);
      state.x += Math.sin(state.yaw) * state.speed * dt;
      state.z += Math.cos(state.yaw) * state.speed * dt;
    }
    if (state.kind === 'rear' || state.kind === 'stamp') {
      if (state.time >= (state.kind === 'rear' ? HORSE_REAR_SECONDS : HORSE_STAMP_SECONDS)) reset(actor);
      return;
    }
    if (riding) {
      actor.x = state.x;
      actor.z = state.z;
      actor.yaw = state.yaw;
      actor.turn = NaN;
      actor.spin = 0;
    } else {
      const mesh = state.horse.H.mesh,
        down = state.kind === 'founder' ? sstep(0.72, 1.6, state.time) : 0,
        roll = state.side * 1.43 * down,
        barrel = state.horse.H.rig.leg * 0.24 * mesh.scale.x;
      state.horse.x = state.x;
      state.horse.z = state.z;
      state.horse.yaw = state.yaw;
      mesh.rotation.set(0, state.yaw, roll, 'YXZ');
      mesh.position.set(
        state.x + barrel * Math.sin(roll) * Math.cos(state.yaw),
        ground(state.x, state.z) + barrel * (1 - Math.cos(roll)),
        state.z - barrel * Math.sin(roll) * Math.sin(state.yaw),
      );
      mesh.updateMatrixWorld(true);
    }
    if (state.kind === 'bolt' && state.speed === 0 && Math.hypot(state.toX - state.x, state.toZ - state.z) < 0.035) reset(actor);
  }

  function actionOf(actor, horse) {
    if (!actor.inScene) return null;
    const state = states.get(actor);
    return state?.horse === horse && !state.pending ? state : SCENE_HORSE_IDLE;
  }

  function isCarriedBody(actor) {
    if (!actor.inScene || !actor.mount) return false;
    const state = states.get(actor);
    return state?.kind === 'body' && !state.pending;
  }

  function placeRider(actor) {
    const state = states.get(actor);
    if (!state || state.pending) return;
    if (state.flight) {
      const { y, time } = state.flight;
      actor.group.position.y = y + 0.55 * time - GRAVITY * time * time * 0.5;
      actor.group.rotateZ(-state.side * sstep(0, 0.44, time) * 0.65);
    }
    if (state.kind === 'body') {
      const slump = sstep(0, 0.6, state.time);
      actor.chest.rotation.x += slump * (0.68 + 0.22 * Math.sin(state.time * 5));
      actor.chest.rotation.z += slump * Math.sin(state.time * 4.2) * 0.32;
      if (actor.head) actor.head.rotation.x += slump * 0.38;
      actor.armL.rotation.x = actor.armR.rotation.x = 0.12;
      actor.foreL.rotation.x = actor.foreR.rotation.x = -0.1;
    }
    if (state.headless && actor.head) actor.head.scale.multiplyScalar(0.001);
  }

  function poseLeads() {
    for (let i = 0; i < leads.length; i++) {
      const { leader, horse } = leads[i];
      if (!leader.active || !leader.handL || !horse.H.mesh.visible) continue;
      const bones = horse.H.rig.bones,
        ends = bones[BONE.crest];
      bones[BONE.lip].getWorldPosition(target);
      target.x += Math.sin(horse.yaw) * HAND_FROM_BRIDLE + Math.cos(horse.yaw) * 0.24;
      target.z += Math.cos(horse.yaw) * HAND_FROM_BRIDLE - Math.sin(horse.yaw) * 0.24;
      target.y -= 0.23;
      hands.inHand(leader, REIN_GRIP, grip, true);
      leader.handL.worldToLocal(grip);
      reachArm(leader.armL, leader.foreL, leader.handL, zero, grip, target, -1, 1);
      hands.inHand(leader, REIN_GRIP, grip, true);
      ends.position.copy(bones[BONE.chest].worldToLocal(grip));
    }
  }

  return { actionOf, cue, isCarriedBody, placeRider, poseLeads, reset, travel };
}
