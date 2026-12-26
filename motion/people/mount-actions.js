/**
 * Scene-directed movement of an existing mount and transfers out of its saddle.
 *
 * @level part
 * @module
 */
import * as THREE from 'three';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { BONE, rememberBoneRest, restoreBoneRest } from '../animals/quadruped-rig.js';
import { ACCELERATION, GALLOP, WHEEL_RATE } from '../animals/saddle-exit.js';
import {
  advanceHorsePath,
  HORSE_BUCK_SECONDS,
  HORSE_REAR_SECONDS,
  HORSE_SHY_SECONDS,
  HORSE_STAMP_SECONDS,
  HORSE_TOSS_SECONDS,
  SCENE_HORSE_IDLE,
} from '../animals/horse-action.js';
import { acrossOf } from '../bodies/body-side.js';
import { FALL_STARTS } from './fall-acting.js';
import { HorseFall } from '../animals/horse-fall.js';
import { followLeader, slowsFrom } from '../animals/loose-horse.js';

const LEAD_REACH = 0.35, // seconds in which an arm goes up to the bridle
  // metres a second a rider leaves the saddle with, to a side and up: a horse that goes over flings them clear of where it comes down, alive or dead
  FLUNG = { throw: [2.85, 1.2], founder: [3.2, 1.1] },
  AHEAD = 1.5, // metres before its middle at which something solid stops a horse that has lost its rider
  LYING = new Set(['lie', 'prone', 'dead']),
  HAND_FROM_BRIDLE = 0.38, // metres of slack between the bit and a hand leading the horse
  LEAD_AHEAD = 0.24, // metres the leading hand keeps before the shoulder, and under it: the rein gives, not the arm
  LEAD_UNDER = 0.24,
  LEAD_EASY = 0.36, // metres from the shoulder the hand goes freely; farther off it follows less and less, never to LEAD_FAR
  LEAD_FAR = 0.54,
  REIN_GRIP = 0.018;
// What a horse does once, in seconds. All but the rear are laid over the way it is going, ridden or not.
const PASSING = {
    rear: HORSE_REAR_SECONDS,
    buck: HORSE_BUCK_SECONDS,
    toss: HORSE_TOSS_SECONDS,
    stamp: HORSE_STAMP_SECONDS,
    shy: HORSE_SHY_SECONDS,
  },
  LASTING = ['bolt', 'lead', 'hold', 'founder', 'throw', 'body'];
const _placed = { aside: 0, up: 0 };
/** All a scene can have a horse do. */
export const MOUNT_ACTIONS = Object.freeze([...Object.keys(PASSING), ...LASTING]);

/**
 * Creates the scene cue layer for figure mounts. The world's existing mount rig does the gait, ground contact and drawing.
 * @param {object} options
 * @param {function(number, number): number} options.ground Ground height in metres.
 * @param {Function} options.standHorse Detaches an existing mount from its rider.
 * @param {Function} options.reachArm Figure arm IK.
 * @param {object} options.hands Figure hand placement and grip helpers.
 * @param {function(object, object): boolean} [options.fall] The figures' own fall (figure-fall.js), for a rider who leaves the saddle.
 * @param {function(number, number, number): boolean} [options.collide] Whether a circle at (x, z) meets something solid.
 * @returns {object} Cue, frame and reset hooks consumed by the figure pose pipeline.
 */
export function createMountActions({ ground, standHorse, reachArm, hands, fall = () => false, collide = () => false }) {
  const states = new WeakMap(),
    leads = [],
    grip = new THREE.Vector3(),
    target = new THREE.Vector3(),
    shoulder = new THREE.Vector3(),
    zero = new THREE.Vector3();

  function restReins(horse) {
    const ends = horse.H.rig.bones[BONE.crest];
    if (!restoreBoneRest(ends)) rememberBoneRest(ends);
  }

  function reset(actor) {
    const state = states.get(actor);
    if (!state) return;
    if (state.leader) {
      hands.openHand(state.leader, state.left);
      leads.splice(leads.indexOf(state), 1);
    }
    restReins(state.horse);
    state.horse.H.down = 0;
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

  // A horse's own way down, with the speed it has and to the side its rider goes.
  function fallOf(horse, speed, side, killed) {
    const rig = horse.H.rig,
      own = new HorseFall();
    own.begin({
      leg: rig.leg * horse.H.mesh.scale.x,
      depth: rig.o?.lieDepth,
      speed,
      side,
      killed,
      seed: ((rig.seed ?? 50) / 100) % 1,
    });
    return own;
  }

  // Out of the saddle by the rider's own weight and speed: sideways, up a little, and on with the horse's pace.
  function exitSaddle(actor, state) {
    const horse = state.horse,
      sin = Math.sin(actor.yaw),
      cos = Math.cos(actor.yaw),
      forward = clamp(actor.fwd, -2, GALLOP),
      { side, outcome } = state,
      [across, up] = FLUNG[state.kind],
      speed = [forward * sin + across * side * cos, up, forward * cos - across * side * sin],
      lies = LYING.has(outcome);
    actor.move = null;
    actor.turn = NaN;
    actor.spin = 0;
    detach(actor, horse);
    state.x = horse.x;
    state.z = horse.z;
    state.yaw = horse.yaw;
    actor.pose = lies ? outcome : 'prone';
    const how = {
      start: 'thrown',
      speed,
      way: [speed[0], speed[2]],
      outcome: actor.pose,
      then: lies ? undefined : outcome,
      landed: state.landed,
    };
    if (!fall(actor, how)) actor.pose = outcome;
  }

  // A rider falls off by themselves: the horse goes on under nobody and comes to a stand. Null for one who is not theirs to take: a dead
  // rider their horse carries, or one a cue throws once a blow has struck.
  function leaveSaddle(actor, how) {
    const horse = actor.mount,
      busy = states.get(actor);
    if (!horse || !actor.group.parent || (busy && (busy.kind === 'body' || busy.kind === 'throw'))) return null;
    const speed = Math.max(0, actor.fwd || 0),
      sin = Math.sin(actor.yaw),
      cos = Math.cos(actor.yaw),
      to = how.way ? how.way[0] * cos - how.way[1] * sin : actor.seed - 0.5,
      side = to < 0 ? -1 : 1,
      dies = how.outcome === 'dead';
    reset(actor);
    const state = {
      kind: 'runsOut',
      horse,
      time: 0,
      held: 0,
      x: actor.x,
      z: actor.z,
      yaw: actor.yaw,
      speed,
      slows: slowsFrom(speed),
    };
    detach(actor, horse);
    if (dies) {
      // the dead one's horse is theirs again as they rise after the scene (figure-mount.js)
      actor.beside = null;
      actor.loose = horse;
    }
    states.set(actor, state);
    return {
      start: 'saddle',
      life: (FALL_STARTS[how.start] ?? FALL_STARTS.saddle).life,
      way: [side * cos, -side * sin],
      to: undefined,
      speed: [speed * sin, 0, speed * cos],
      carry(out) {
        const goes = states.get(actor) === state ? state.speed : 0;
        out[0] = goes * sin;
        out[1] = 0;
        out[2] = goes * cos;
      },
    };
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
      toward = 0, // of a shy: how far off its facing the noise is, radians, and how hard it starts, 0 to 1
      hard = 1,
      killed = outcome === 'dead',
      fallen = false,
      landed = null,
    } = {},
  ) {
    if (!actor || !MOUNT_ACTIONS.includes(kind)) return false;
    const horse = actor.mount || actor.beside;
    if (!horse || (kind === 'lead' && (actor.mount || !leader || !hands)) || ((kind === 'throw' || kind === 'body') && !actor.mount))
      return false;
    // a body the horse already carries goes on as it hangs
    const borne = actor.pose === 'dead' ? states.get(actor) : null,
      carried = borne?.headless;
    const led = states.get(actor),
      held = led && led.leader === leader ? led.held : 0; // a leader sent another way keeps the bridle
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
        left: !!leader && across * acrossOf(leader) > 0, // the leader's hand on the horse's side, as it is named
        leadYaw: leader?.yaw ?? 0,
        held,
        time: kind === 'body' && borne?.kind === 'body' ? borne.time : 0,
        x: vx,
        z: vz,
        yaw,
        toX: x ?? vx,
        toZ: z ?? vz,
        speed: riding ? Math.max(0, actor.fwd) : 0,
        pace: clamp(speed, 0.1, GALLOP),
        side: side < 0 ? -1 : 1,
        toward,
        hard,
        pending: (kind === 'throw' || kind === 'body') && outcome === 'dead' && actor.pose !== 'dead',
        outcome,
        headless: headless || carried,
        landed, // told of the rider's landing, and of the horse's
        fall: kind === 'founder' ? fallOf(horse, riding ? Math.max(0, actor.fwd) : 0, side, killed) : null,
      };
    states.set(actor, state);
    restReins(horse);
    if (kind === 'lead') {
      leads.push(state);
      hands.closeHand(leader, REIN_GRIP, false, state.left);
    }
    if ((kind === 'rear' || kind === 'bolt') && riding) {
      actor.move = null;
      actor.turn = NaN;
      actor.spin = 0;
    }
    if (fallen) state.fall?.lieDown();
    if (riding && (kind === 'founder' || (kind === 'throw' && !state.pending))) exitSaddle(actor, state);
    return true;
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
    state.held += dt;
    const riding = actor.mount === state.horse;
    if (riding && actor.move && state.kind === 'bolt') {
      reset(actor); // a later explicit ride takes over the path
      return;
    }
    if (state.kind === 'lead') followLeader(state, state.leader, dt);
    else if (state.kind === 'bolt' || state.kind === 'body' || state.kind === 'throw')
      advanceHorsePath(state, dt, ACCELERATION, WHEEL_RATE);
    else if (state.fall) {
      const { fall: own } = state,
        stood = !(own.struck >= 0),
        went = own.step(dt);
      if (stood && own.struck >= 0)
        state.landed?.(actor, { x: state.x, y: ground(state.x, state.z), z: state.z, speed: own.hit, wet: false });
      state.x += Math.sin(state.yaw) * went;
      state.z += Math.cos(state.yaw) * went;
      if (own.slack > 0) state.horse.H.down = 1;
    } else if (state.kind === 'runsOut') runOut(actor, state, dt);
    if (Object.hasOwn(PASSING, state.kind)) {
      if (state.time >= PASSING[state.kind]) reset(actor);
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
        { fall: goes } = state,
        aside = goes ? goes.side * goes.place(_placed).aside : 0;
      state.horse.x = state.x;
      state.horse.z = state.z;
      state.horse.yaw = state.yaw;
      mesh.rotation.set(0, state.yaw, goes ? -goes.side * goes.over : 0, 'YXZ');
      mesh.position.set(
        state.x + aside * Math.cos(state.yaw),
        ground(state.x, state.z) + (goes ? _placed.up : 0),
        state.z - aside * Math.sin(state.yaw),
      );
      mesh.updateMatrixWorld(true);
    }
    if (state.kind === 'bolt' && state.speed === 0 && Math.hypot(state.toX - state.x, state.toZ - state.z) < 0.035) reset(actor);
  }

  // Nobody in the saddle: straight on, slower and slower, and not into a wall.
  function runOut(actor, state, dt) {
    const sin = Math.sin(state.yaw),
      cos = Math.cos(state.yaw);
    state.speed = Math.max(0, state.speed - state.slows * dt);
    if (state.speed > 0 && collide(state.x + AHEAD * sin, state.z + AHEAD * cos, 0.4)) state.speed = 0;
    state.x += sin * state.speed * dt;
    state.z += cos * state.speed * dt;
    if (state.speed === 0) states.delete(actor);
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
    if (state.kind === 'body') {
      const slump = sstep(0, 0.6, state.time);
      actor.chest.rotation.x += slump * (0.68 + 0.22 * Math.sin(state.time * 5));
      actor.chest.rotation.z += slump * Math.sin(state.time * 4.2) * 0.32;
      if (actor.head) actor.head.rotation.x += slump * 0.38;
      const drop = sstep(0, 0.3, state.time); // the hands fall from the reins
      for (const arm of [actor.armL, actor.armR]) arm.rotation.x = lerp(arm.rotation.x, 0.12, drop);
      for (const fore of [actor.foreL, actor.foreR]) fore.rotation.x = lerp(fore.rotation.x, -0.1, drop);
    }
    if (state.headless && actor.head) actor.head.scale.multiplyScalar(0.001);
  }

  function poseLeads(dt) {
    for (let i = 0; i < leads.length; i++) {
      const { leader, left, horse, held } = leads[i],
        arm = left ? leader.armL : leader.armR,
        hand = left ? leader.handL : leader.handR;
      if (!leader.active || !hand || !horse.H.mesh.visible) continue;
      const bones = horse.H.rig.bones,
        ends = bones[BONE.crest];
      bones[BONE.lip].getWorldPosition(target);
      target.x += Math.sin(horse.yaw) * HAND_FROM_BRIDLE + Math.cos(horse.yaw) * 0.24;
      target.z += Math.cos(horse.yaw) * HAND_FROM_BRIDLE - Math.sin(horse.yaw) * 0.24;
      target.y -= 0.23;
      // a horse that comes up close, or falls behind, does not take the hand past the elbow: there the arm would snap over
      arm.getWorldPosition(shoulder);
      const sin = Math.sin(leader.yaw),
        cos = Math.cos(leader.yaw),
        short = LEAD_AHEAD - (target.x - shoulder.x) * sin - (target.z - shoulder.z) * cos;
      if (short > 0) {
        target.x += short * sin;
        target.z += short * cos;
      }
      target.y = Math.min(target.y, shoulder.y - LEAD_UNDER);
      const far = target.distanceTo(shoulder),
        give = LEAD_FAR - LEAD_EASY;
      if (far > LEAD_EASY) target.sub(shoulder).setLength(LEAD_EASY + give * (1 - Math.exp((LEAD_EASY - far) / give))).add(shoulder); // prettier-ignore
      hands.inHand(leader, REIN_GRIP, grip, left);
      hand.worldToLocal(grip);
      reachArm(arm, left ? leader.foreL : leader.foreR, hand, zero, grip, target, left ? -1 : 1, sstep(0, LEAD_REACH, held));
      hands.inHand(leader, REIN_GRIP, grip, left);
      ends.position.copy(bones[BONE.chest].worldToLocal(grip));
    }
  }

  const idle = actor => !states.has(actor); // whether nothing is asked of its horse
  return { actionOf, cue, idle, isCarriedBody, leaveSaddle, placeRider, poseLeads, reset, travel };
}
