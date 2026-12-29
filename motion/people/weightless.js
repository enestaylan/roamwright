/**
 * A person where nothing has weight (`createWeightless`): laid over the figure's pose each frame, after the pose has been set.
 * The whole body turns about its own middle instead of standing on its soles, wherever a driver takes it (motion/physics/drift-path.js).
 * Its limbs come away from its sides into the half-bent rest a body falls into when no muscle holds it, and each trails by its
 * own inertia: pushed on, turned or stopped, the trunk goes first and the arms, legs, head, hair and cloth come after and swing
 * past. Hands can hold on: to a rail, a ledge, another's foot. Units are metres, seconds and radians.
 *
 * ```js
 * const afloat = createWeightless({ reachArm() {} }); // `createFigurePose(...).reachArm` for whoever pushes off or holds on
 * afloat.float(actor, (t, out) => Object.assign(out, { x: 0, y: 2, z: t * 0.1, yaw: 0.2 * t, pitch: 0, roll: 0 }));
 * ```
 *
 * @level part
 * @need people who float where nothing has weight
 * @module
 */
import * as THREE from 'three';
import { cycleDelta } from '../../math/numbers/periodic.js';
import { TAU, clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { driftState } from '../physics/drift-path.js';
import { acrossOf } from '../bodies/body-side.js';

/**
 * How a weightless body holds itself, by name. For the arms and the legs: how far each swings forward of the trunk's line and out
 * from it, and the bend of its elbow, knee and ankle; then the head's nod, the chest's bend, and `stir`, how much of the slow
 * wandering of relaxed limbs is seen.
 *
 * `rest` is the posture of a body at ease with no weight on it. `trail` is one drawn along by its hands, the legs behind it.
 * `reach` has the arms put out ahead. `tuck` draws the knees in, for a turn. `stand` is upright and barely holding the floor.
 */
export const WEIGHTLESS_POSTURES = Object.freeze({
  rest: Object.freeze({
    arm: 0.72,
    out: 0.52,
    elbow: 1.05,
    thigh: 0.62,
    spread: 0.16,
    knee: 0.92,
    ankle: 0.42,
    nod: 0.12,
    bend: 0.1,
    stir: 1,
  }),
  trail: Object.freeze({
    arm: 1.5,
    out: 0.3,
    elbow: 0.9,
    thigh: 0.1,
    spread: 0.12,
    knee: 0.42,
    ankle: 0.7,
    nod: -0.62,
    bend: -0.06,
    stir: 0.8,
  }),
  reach: Object.freeze({
    arm: 1.75,
    out: 0.36,
    elbow: 0.42,
    thigh: 0.34,
    spread: 0.2,
    knee: 0.66,
    ankle: 0.5,
    nod: -0.24,
    bend: 0,
    stir: 0.6,
  }),
  tuck: Object.freeze({ arm: 0.9, out: 0.3, elbow: 1.7, thigh: 1.5, spread: 0.1, knee: 1.85, ankle: 0.3, nod: 0.4, bend: 0.36, stir: 0.4 }),
  stand: Object.freeze({
    arm: 0.24,
    out: 0.32,
    elbow: 0.5,
    thigh: 0.12,
    spread: 0.08,
    knee: 0.22,
    ankle: 0.06,
    nod: 0.05,
    bend: 0.03,
    stir: 0.4,
  }),
});

const MIDDLE = 0.98, // the body's own balance point over its soles, in figure units (a figure of full size stands 1.8 m)
  // How each part follows: its pull back to its rest (radians a second), how soon its swing dies (a share of the critical), and the
  // length of the pendulum it is, metres.
  LIMB = { rate: 2.5, damp: 0.5, length: 0.55 },
  SHANK = { rate: 3.1, damp: 0.55, length: 0.36 },
  HEAD = { rate: 4.2, damp: 0.85, length: 0.5 },
  CLOTH = { rate: 1.5, damp: 0.34, length: 0.7 },
  AIR = 1.6, // how the still air draws on moving cloth: a push of this many metres a second squared for each metre a second
  CLOTH_LIFT = 0.46, // a cloak stands off the back by this much, nothing drawing it down
  FLAIL_BEAT = 6.1, // radians a second an arm wheels at
  FLAIL_ARM = 1.25, // how far it wheels, forward and out
  FLAIL_LEG = 0.5,
  FLAIL_ROCK = 0.085, // and how far the trunk is thrown the other way by it
  LONGEST = 1 / 30, // seconds: a longer frame is stepped in parts, so a swing never runs away
  PUSH_LIMIT = 14, // metres a second squared, and radians: a cut or a jump of the driver is no blow
  TURN_LIMIT = 20;

const WRIST = new THREE.Vector3(),
  PALM = new THREE.Vector3(0, -0.055, 0),
  UP = new THREE.Vector3(0, 1, 0);

// One swinging part: an angle (or a pair of them) that comes after the trunk.
const swing = () => ({ at: 0, speed: 0 });
function step(s, rest, push, turn, { rate, damp, length }, dt) {
  s.speed += (rate * rate * (rest - s.at) - 2 * damp * rate * s.speed + push / length + turn) * dt;
  s.at += s.speed * dt;
}

/**
 * Makes the people of a scene weightless.
 * @param {object} options
 * @param {function(...*): void} options.reachArm - The figures' arm solver (`createFigurePose(...).reachArm`).
 * @param {(a: object, radius: number, atOnce: boolean, left: boolean) => *} [options.closeHand] - Closes a hand on a hold of this
 *   radius (`createFigurePose(...).closeHand`).
 * @param {(a: object, left: boolean) => *} [options.openHand] - Opens it.
 * @returns {{ float: Function, posture: Function, flail: Function, hold: Function, letGo: Function, settle: Function, state: Function, tick: Function, reset: Function }}
 *   `float(actor, driver, { posture, ease, clock })` hands an actor to a driver, `ease` seconds to come off its feet, `clock` the
 *   driver's time now; `posture(actor, name, seconds)`; `flail(actor, share, seconds)` sets its arms wheeling (0 stops them);
 *   `hold(actor, side, target, { seconds, radius })` puts its left (-1) or right (1) hand to a point, a function that writes the
 *   point into a vector, or a bone; `letGo(actor, side, seconds)`; `settle(actor, seconds, floor)` gives it back its weight and its own
 *   pose, standing on `floor` (world metres) when that is told; `state(actor)` where its driver has it now, or null; `tick(dt)`, after the figures are posed; `reset()` lets all go at once.
 */
export function createWeightless({ reachArm, closeHand = () => {}, openHand = () => {} }) {
  const bodies = new Map();
  const middle = new THREE.Vector3(),
    turned = new THREE.Quaternion(),
    target = new THREE.Quaternion(),
    heading = new THREE.Euler(0, 0, 0, 'YXZ'),
    bend = new THREE.Euler(),
    draught = new THREE.Vector3(),
    offset = new THREE.Vector3(),
    push = new THREE.Vector3(),
    spin = new THREE.Vector3(),
    point = new THREE.Vector3(),
    back = new THREE.Quaternion();

  function float(a, driver, { posture = 'rest', ease = 0.8, clock = 0 } = {}) {
    let body = bodies.get(a);
    if (!body) {
      body = {
        a,
        share: 0,
        parts: {
          armL: [swing(), swing(), swing()], // forward, out, and the elbow
          armR: [swing(), swing(), swing()],
          legL: [swing(), swing(), swing()],
          legR: [swing(), swing(), swing()],
          head: [swing(), swing()],
          cloth: [swing(), swing(), swing()],
        },
        holds: [-1, 1].map(side => ({
          side,
          target: null,
          share: 0,
          to: 0,
          rate: 1,
          at: new THREE.Vector3(),
          radius: 0.02,
          closed: false,
        })),
        now: driftState(),
        was: new THREE.Vector3(),
        speed: new THREE.Vector3(),
        facing: new THREE.Quaternion(),
        turning: new THREE.Vector3(),
        fresh: true,
        stance: { ...WEIGHTLESS_POSTURES[posture] },
        down: null,
        from: { x: 0, y: 0, z: 0, yaw: 0 }, // where it stood as it came off its feet
        flail: 0,
        flailTo: 0,
        flailRate: 1,
        phase: 0,
        time: 0,
      };
      bodies.set(a, body);
      for (const key of ['armL', 'armR']) {
        body.parts[key][0].at = 0.05;
        body.parts[key][1].at = 0.05;
      }
    }
    body.driver = driver;
    body.from.x = a.x;
    body.from.y = a.y;
    body.from.z = a.z;
    body.from.yaw = a.yaw;
    body.clock = clock;
    body.goal = WEIGHTLESS_POSTURES[posture];
    body.stanceRate = 1 / 0.9;
    body.shareRate = 1 / Math.max(0.001, ease);
    body.shareTo = 1;
    body.down = null;
    if (!(ease > 0)) {
      // begun already afloat: its limbs hang where they rest, and nothing jerks in its first frame
      body.share = 1;
      restAll(body);
    }
    return body;
  }
  function restAll({ parts, goal }) {
    for (const key of ['armL', 'armR']) [goal.arm, goal.out, goal.elbow].forEach((v, i) => (parts[key][i].at = v));
    for (const key of ['legL', 'legR']) [goal.thigh, goal.spread, goal.knee].forEach((v, i) => (parts[key][i].at = v));
    parts.head[0].at = goal.nod;
    parts.cloth[0].at = parts.cloth[2].at = CLOTH_LIFT;
  }

  function posture(a, name, seconds = 1.2) {
    const body = bodies.get(a);
    if (!body) return;
    body.goal = WEIGHTLESS_POSTURES[name];
    body.stanceRate = 1 / Math.max(0.05, seconds);
  }
  function flail(a, share, seconds = 0.4) {
    const body = bodies.get(a);
    if (!body) return;
    body.flailTo = share;
    body.flailRate = 1 / Math.max(0.05, seconds);
  }
  function hold(a, side, to, { seconds = 0.5, radius = 0.022 } = {}) {
    const hold = bodies.get(a)?.holds[side < 0 ? 0 : 1];
    if (!hold) return;
    hold.target = to;
    hold.to = 1;
    hold.rate = 1 / Math.max(0.05, seconds);
    hold.radius = radius;
  }
  function letGo(a, side, seconds = 0.5) {
    const hold = bodies.get(a)?.holds[side < 0 ? 0 : 1];
    if (!hold) return;
    hold.to = 0;
    hold.rate = 1 / Math.max(0.05, seconds);
  }
  function settle(a, seconds = 0.8, floor = null) {
    const body = bodies.get(a);
    if (!body) return;
    body.down = floor === null ? null : { from: a.y, floor, share: Math.max(body.share, 1e-3) };
    body.shareTo = 0;
    body.shareRate = 1 / Math.max(0.05, seconds);
  }

  // Where the driver has the body, and how hard that pushes and turns it, in the body's own frame.
  function follow(body, dt) {
    body.clock += dt;
    body.time += dt;
    const state = body.driver(body.clock, body.now),
      rock = body.flail * FLAIL_ROCK;
    body.phase += FLAIL_BEAT * dt * body.flail;
    turned.setFromEuler(
      heading.set(state.pitch - rock * Math.sin(body.phase), state.yaw, state.roll + acrossOf(body.a) * rock * Math.cos(body.phase * 0.5)),
    );
    middle.set(state.x, state.y, state.z);
    if (body.fresh || dt <= 0) {
      body.speed.set(0, 0, 0);
      body.turning.set(0, 0, 0);
      push.set(0, 0, 0);
      spin.set(0, 0, 0);
      draught.set(0, 0, 0);
    } else {
      offset.subVectors(middle, body.was).divideScalar(dt);
      push.subVectors(offset, body.speed).divideScalar(dt);
      body.speed.copy(offset);
      back.copy(body.facing).invert().multiply(turned);
      if (back.w < 0) back.set(-back.x, -back.y, -back.z, -back.w);
      offset.set(back.x, back.y, back.z).multiplyScalar(2 / dt);
      spin.subVectors(offset, body.turning).divideScalar(dt);
      body.turning.copy(offset);
      push.applyQuaternion(back.copy(turned).invert());
      draught.copy(body.speed).applyQuaternion(back).multiplyScalar(AIR);
      push.clampLength(0, PUSH_LIMIT);
      spin.clampLength(0, TURN_LIMIT);
      if (body.a.rightHanded) {
        // as its bones have it, which hang in a mirrored frame (body-side.js)
        push.x = -push.x;
        draught.x = -draught.x;
        spin.y = -spin.y;
        spin.z = -spin.z;
      }
    }
    body.fresh = false;
    body.was.copy(middle);
    body.facing.copy(turned);
  }

  // The parts swing after the trunk: a push throws them the other way, and a turn leaves them behind.
  function swingParts(body, dt) {
    const { parts, stance, goal, flail: wheel } = body,
      k = 1 - Math.exp(-3 * body.stanceRate * dt);
    for (const name in goal) stance[name] += (goal[name] - stance[name]) * k;
    const seed = (body.a.seed || 0) * 6.28,
      t = body.time;
    for (const side of [-1, 1]) {
      const arm = side < 0 ? parts.armL : parts.armR,
        leg = side < 0 ? parts.legL : parts.legR,
        own = seed + side * 1.7,
        wander = stance.stir * (1 - wheel),
        turnOfArm = body.phase + (side > 0 ? Math.PI * 0.8 : 0),
        free = 1 - 0.7 * wheel;
      step(
        arm[0],
        lerp(stance.arm + wander * 0.13 * Math.sin(t * 0.53 + own), 1.2 + FLAIL_ARM * Math.sin(turnOfArm), wheel),
        (-push.y * Math.sin(arm[0].at) - push.z * Math.cos(arm[0].at)) * free,
        spin.x * 0.8 * free,
        wheel > 0.3 ? { rate: 7, damp: 0.8, length: LIMB.length } : LIMB,
        dt,
      );
      step(
        arm[1],
        lerp(stance.out + wander * 0.1 * Math.sin(t * 0.41 + own * 2), 0.85 + 0.6 * Math.cos(turnOfArm), wheel),
        -push.x * side * 0.7 * free,
        -spin.z * side * 0.6 * free,
        wheel > 0.3 ? { rate: 7, damp: 0.8, length: LIMB.length } : LIMB,
        dt,
      );
      step(
        arm[2],
        lerp(stance.elbow + wander * 0.16 * Math.sin(t * 0.37 + own * 3), 0.45, wheel),
        -push.z * 0.4 * free,
        spin.x * 0.35,
        SHANK,
        dt,
      );
      const kick = wheel * FLAIL_LEG * Math.sin(body.phase * 0.8 + (side > 0 ? Math.PI : 0));
      step(
        leg[0],
        stance.thigh + kick + side * 0.07 + wander * 0.09 * Math.sin(t * 0.33 + own),
        -push.y * Math.sin(leg[0].at) - push.z * Math.cos(leg[0].at),
        spin.x * 0.8,
        LIMB,
        dt,
      );
      step(leg[1], stance.spread + wander * 0.04 * Math.sin(t * 0.29 + own * 2), -push.x * side * 0.5, -spin.z * side * 0.5, LIMB, dt);
      step(
        leg[2],
        stance.knee + Math.abs(kick) * 0.8 - side * 0.09 + wander * 0.13 * Math.sin(t * 0.43 + own * 3),
        push.z * 0.5,
        -spin.x * 0.45,
        SHANK,
        dt,
      );
    }
    step(parts.head[0], stance.nod, -push.z * 0.12, -spin.x * 0.12, HEAD, dt);
    step(parts.head[1], 0, -push.x * 0.1, -spin.y * 0.14, HEAD, dt);
    const [lift, side, hem] = parts.cloth;
    step(
      lift,
      CLOTH_LIFT + 0.12 * Math.sin(t * 0.7 + seed),
      push.z * 0.5 - push.y * 0.4 + draught.z - draught.y * 0.4,
      -spin.x * 0.6,
      CLOTH,
      dt,
    );
    step(side, 0.1 * Math.sin(t * 0.51 + seed * 2), -push.x * 0.5 - draught.x, -spin.z * 0.6, CLOTH, dt);
    step(
      hem,
      CLOTH_LIFT * 0.7 + 0.16 * Math.sin(t * 0.83 - 0.9 + seed),
      push.z * 0.7 - push.y * 0.6 + draught.z * 1.3 - draught.y * 0.6,
      -spin.x * 0.8,
      CLOTH,
      dt,
    );
  }

  // Turns a bone from where its pose has it to where the weightless body has it.
  function lay(bone, x, y, z, share) {
    if (!bone) return;
    if (share >= 1) bone.rotation.set(x, y, z);
    else bone.quaternion.slerp(target.setFromEuler(bend.set(x, y, z)), share);
  }
  function layParts(b) {
    const { a, parts, stance } = b,
      weight = sstep(0, 1, b.share);
    for (const side of [-1, 1]) {
      const left = side < 0,
        arm = left ? parts.armL : parts.armR,
        leg = left ? parts.legL : parts.legR,
        knee = clamp(leg[2].at, 0.04, 2.3);
      lay(left ? a.armL : a.armR, -clamp(arm[0].at, -0.9, 3), 0, side * clamp(arm[1].at, -0.1, 1.7), weight);
      lay(left ? a.foreL : a.foreR, -clamp(arm[2].at, 0.06, 2.3), 0, 0, weight);
      lay(left ? a.handL : a.handR, -0.16, 0, 0, weight * 0.6);
      lay(left ? a.legL : a.legR, -clamp(leg[0].at, -0.7, 2.1), 0, side * clamp(leg[1].at, -0.05, 0.7), weight);
      lay(left ? a.shinL : a.shinR, knee, 0, 0, weight);
      lay(left ? a.footL : a.footR, stance.ankle, 0, 0, weight);
      lay(left ? a.toesL : a.toesR, 0.12, 0, 0, weight);
      lay(left ? a.capeL : a.capeR, 0.3 + parts.cloth[2].at * 0.4, 0, side * (0.18 + 0.3 * Math.abs(parts.cloth[1].at)), weight);
    }
    lay(a.chest, stance.bend, 0, 0, weight * 0.8);
    lay(a.pelvis, 0, 0, 0, weight * 0.8);
    lay(a.head, clamp(parts.head[0].at - stance.bend, -1, 0.7), clamp(parts.head[1].at, -0.7, 0.7), 0, weight * 0.75);
    const [lift, across, hem] = parts.cloth;
    lay(a.cloak, clamp(lift.at, 0.04, 1.7), 0, clamp(across.at, -0.6, 0.6), weight);
    lay(a.cloakLow, clamp(hem.at, -0.2, 1.2), 0, clamp(across.at * 0.7, -0.5, 0.5), weight);
    lay(a.hairBone, clamp(lift.at * 0.9, 0.05, 1.4), 0, clamp(across.at * 1.2, -0.6, 0.6), weight);
    if (a.gearSwings) lay(a.worn, clamp(hem.at * 0.6, 0, 0.7), 0, clamp(across.at, -0.4, 0.4), weight);
  }
  function placeBody(body) {
    const { a } = body,
      group = a.group,
      weight = sstep(0, 1, body.share);
    offset
      .copy(UP)
      .multiplyScalar(-MIDDLE * group.scale.y)
      .applyQuaternion(body.facing)
      .add(body.was);
    if (weight >= 1) {
      group.quaternion.copy(body.facing);
      group.position.copy(offset);
    } else {
      group.quaternion.slerp(body.facing, weight);
      group.position.lerp(offset, weight);
    }
    if (body.shareTo > 0) {
      // where the rest of the world finds them: their labels, whoever looks at them, the pose they come back to
      const { x, y, z, yaw } = body.from;
      a.x = lerp(x, body.was.x, weight);
      a.z = lerp(z, body.was.z, weight);
      a.y = a.fixY = lerp(y, body.was.y - MIDDLE * group.scale.y, weight);
      a.yaw = yaw + cycleDelta(yaw, body.now.yaw, TAU) * weight;
    }
  }
  function pointOf(to, out) {
    if (typeof to === 'function') to(out);
    else if (to.isObject3D) to.getWorldPosition(out);
    else out.set(to.x, to.y, to.z);
    return out;
  }
  function holdOn(body, hold, dt) {
    const { a, now } = body,
      left = hold.side < 0,
      driven = left === !!a.rightHanded ? now.left : now.right; // a driver knows the body's own left from its right
    hold.share = hold.share < hold.to ? Math.min(hold.to, hold.share + hold.rate * dt) : Math.max(hold.to, hold.share - hold.rate * dt);
    if (hold.share <= 0 && hold.to <= 0) hold.target = null;
    let share = sstep(0, 1, hold.share),
      close = hold.share > 0.75;
    if (hold.target) pointOf(hold.target, hold.at);
    else if (driven.x || driven.y || driven.z) {
      hold.at.set(driven.x, driven.y, driven.z);
      share = sstep(0, 1, body.share);
      close = driven.grip > 0.5;
    }
    if (close !== hold.closed) {
      hold.closed = close;
      if (close) closeHand(a, hold.radius, false, left);
      else openHand(a, left);
    }
    const hand = left ? a.handL : a.handR;
    if (share <= 0 || !hand) return;
    reachArm(left ? a.armL : a.armR, left ? a.foreL : a.foreR, hand, WRIST, PALM, point.copy(hold.at), hold.side, share);
  }

  function tick(dt) {
    for (const body of bodies.values()) {
      const step_ = body.shareRate * dt;
      body.share = body.share < body.shareTo ? Math.min(body.shareTo, body.share + step_) : Math.max(body.shareTo, body.share - step_);
      if (body.share <= 0 && body.shareTo <= 0) {
        if (body.down) body.a.y = body.a.fixY = body.down.floor;
        release(body);
        continue;
      }
      // its feet are let down to the floor as its weight comes back
      if (body.down) body.a.y = body.a.fixY = body.down.floor + (body.down.from - body.down.floor) * (body.share / body.down.share);
      body.flail =
        body.flail < body.flailTo
          ? Math.min(body.flailTo, body.flail + body.flailRate * dt)
          : Math.max(body.flailTo, body.flail - body.flailRate * dt);
      follow(body, dt);
      for (let left = Math.min(dt, 0.25); left > 0; left -= LONGEST) swingParts(body, Math.min(left, LONGEST));
      layParts(body);
      placeBody(body);
    }
    // the hands last, when every body they may hold on to is where it is going
    for (const b of bodies.values()) {
      b.a.group.updateMatrixWorld(true);
      for (const h of b.holds) holdOn(b, h, dt);
    }
  }
  function release(body) {
    const { a } = body;
    for (const key of ['armL', 'armR', 'legL', 'legR', 'shinL', 'shinR', 'footL', 'footR', 'toesL', 'toesR', 'chest', 'pelvis'])
      a[key]?.rotation.set(0, 0, 0);
    for (const h of body.holds) if (h.closed) openHand(a, h.side < 0);
    bodies.delete(a);
  }
  function reset() {
    for (const b of bodies.values()) release(b);
  }
  const state = a => bodies.get(a)?.now ?? null;

  return { float, posture, flail, hold, letGo, settle, state, tick, reset };
}
