/**
 * What a bird is told to do, laid over how it bears itself (bird-bearing.js): it pecks about, settles on its belly, swims, strikes, turns its head to a point,
 * calls, flies, and falls dead on its side. It goes from one to another by itself.
 *
 * ```js
 * const raven = { ...createBirdFigure({ kind: 'raven', height: 0.6, material }), seed: 0.3, ...birdActsState() };
 * ```
 *
 * @level part
 * @need to tell a bird to fly, swim, peck, strike or look at somebody
 * @module
 */
import { cycleDelta } from '../../math/numbers/periodic.js';
import { TAU, clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { bearBird } from './bird-bearing.js';
import { landPose, mixPoses, peckPose, settlePose } from './bird-gaits.js';
import { LEG, POSE, WING, poseBird, standPose } from './bird-pose.js';

const EASE = { graze: 0.3, rest: 0.8, swim: 0.7, strike: 0.16, dead: 0.45 }, // seconds in which it has gone over to it
  PECKS = { round: 3.4, down: 0.68, rate: 10 }, // seconds of a round, the share of it with the head down, and its dabs, radians a second
  LUNGE = 1.3, // seconds from one blow to the next
  TURNS_HEAD = 2.3, // radians it turns its head at the most
  DRAUGHT = 0.42, // how deep a swimming one lies in the water, shares of its half breadth
  PADDLE = 2.4, // strokes of its feet, radians a second
  SPREAD = 0.05; // of a blow, from which on its wings are open

const _pose = new Float32Array(POSE.count);

/**
 * What a bird keeps of its acts from frame to frame.
 *
 * @returns {object} A new record: how far it has gone over to each act, 0 to 1.
 */
export const birdActsState = () => ({ graze: 0, rest: 0, swim: 0, strike: 0, dead: 0, struck: 0 });

// Afloat: its trunk level in the water, its feet beneath it in turn.
function floatPose(frame, pose, t) {
  const { r: radius, stands, neck, kind } = frame,
    y = radius * (1 - DRAUGHT),
    sunk = stands.y - y;
  standPose(frame, pose);
  pose[POSE.y] = y + 0.02 * radius * Math.sin(t * 1.7);
  pose[POSE.lean] = 0.06;
  pose[POSE.headY] -= sunk;
  pose[POSE.headZ] = frame.front + neck * (0.98 - 0.52 * kind.carry) + radius * 0.12;
  pose[POSE.tailPitch] = 0.12;
  for (let side = 0; side < 2; side++) {
    const leg = POSE.leg + side * LEG.count,
      stroke = Math.sin(t * PADDLE + side * Math.PI);
    pose[leg + LEG.x] = radius * 0.5;
    pose[leg + LEG.y] = y - radius * 0.9 - kind.tarsus * 0.6;
    pose[leg + LEG.z] = frame.knee[2] + kind.tarsus * 0.55 * stroke;
    pose[leg + LEG.pitch] = -0.7 - 0.5 * stroke;
    pose[leg + LEG.curl] = stroke < 0 ? 0.6 : 0;
  }
  return pose;
}

// Dead on its side: its feet drawn up, its neck slack along the ground.
function fallenPose(frame, pose) {
  const { r: radius, neck, kind, front, rear, shank } = frame;
  pose.fill(0);
  pose[POSE.y] = radius * 0.92;
  pose[POSE.roll] = 1.32;
  pose[POSE.headX] = radius * 0.35;
  pose[POSE.headY] = kind.head[1] * 1.1;
  pose[POSE.headZ] = front + neck * 0.86;
  pose[POSE.headRoll] = 1.35;
  pose[POSE.headYaw] = 0.35;
  pose[POSE.headPitch] = -0.2;
  pose[POSE.arrive] = 0.2;
  pose[POSE.jaw] = 0.1;
  pose[POSE.tailPitch] = -0.06;
  for (let side = 0; side < 2; side++) {
    const leg = POSE.leg + side * LEG.count,
      reach = radius * 0.6 + (shank + kind.tarsus) * (0.42 + 0.1 * side);
    pose[POSE.wing + side * WING.count + WING.shut] = 1;
    pose[POSE.wing + side * WING.count + WING.lift] = side ? 0 : 0.12;
    pose[leg + LEG.x] = side ? -reach : reach; // its legs lie out to the side its belly looks to
    pose[leg + LEG.y] = radius * (side ? 0.4 : 0.85);
    pose[leg + LEG.z] = lerp(rear, front, 0.3);
    pose[leg + LEG.pitch] = -1.9;
    pose[leg + LEG.curl] = 1;
  }
  return pose;
}

// A blow with its bill, its wings thrown up: `far` how far it is out.
function strikeOver(frame, out, far) {
  const { neck, stands, r } = frame;
  out[POSE.lean] -= 0.35 * far;
  out[POSE.headZ] += neck * 0.6 * far + r * 0.2 * far;
  out[POSE.headY] -= neck * 0.5 * far;
  out[POSE.headPitch] -= 0.1 * far;
  out[POSE.y] -= stands.y * 0.06 * far;
  out[POSE.jaw] = Math.max(out[POSE.jaw], 0.34 * far);
}
function wingsUp(out, share) {
  const open = share > SPREAD,
    k = sstep(SPREAD, 1, share);
  for (let side = 0; side < 2; side++) {
    const wing = POSE.wing + side * WING.count;
    if (out[wing + WING.shut] < 0.5) continue; // it is on the wing
    out[wing + WING.shut] = open ? 0 : 1;
    if (!open) continue;
    out[wing + WING.flex] = lerp(1, 0.42, k);
    out[wing + WING.flap] = 0.85 * k;
    out[wing + WING.hand] = 0.1 * k;
    out[wing + WING.twist] = -0.35 * k;
  }
  out[POSE.tailFan] = Math.max(out[POSE.tailFan], 0.7 * k);
}

function lookTo(a, state, point, t) {
  const { position, rotation } = a.group,
    { stands } = a.bird.frame,
    dx = point.x - position.x,
    dz = point.z - position.z,
    dy = point.y - position.y - stands.height * a.bird.size;
  state.to[0] = clamp(cycleDelta(rotation.y, Math.atan2(dx, dz), TAU), -TURNS_HEAD, TURNS_HEAD);
  state.to[1] = clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.7, 0.6);
  state.to[2] = 0;
  state.next = t + 0.5;
}

/**
 * Poses a bird for a frame, by what it is told.
 *
 * @param {object} a The figure, as `birdBearing` takes it: `bird`, `seed`, `group`; with `acts`, its `birdActsState`, and `bearing`, given how far its body rises
 *   (`bob`, metres).
 * @param {{ fly?: boolean, graze?: boolean, rest?: boolean, swim?: boolean, strike?: boolean, call?: boolean, dead?: boolean, floored?: boolean, watch?: { x: number, y: number, z: number } }} act
 *   What it does now: `graze`, it pecks about; `rest`, it settles on its belly; `call`, it opens its bill to call; `watch`, a point in the space of its group's parent.
 * @param {number} dt Seconds since the last frame.
 * @param {number} t Its clock, seconds.
 */
export function poseBirdDoing(a, act, dt, t) {
  const { bird, acts, bearing } = a,
    { frame, skeleton, state } = bird,
    dead = !!(act.dead || act.floored);
  a.pose = act.fly && !dead ? 'fly' : dead ? 'dead' : 'idle';
  bearing.talking = !!act.call && !dead;
  if (act.watch && !dead) lookTo(a, state, act.watch, t);
  const out = bearBird(a, bearing, dt, t),
    aloft = a.pose === 'fly',
    ground = aloft ? 0 : 1;
  for (const name in EASE) {
    const goal = name === 'dead' ? +dead : name === 'strike' ? +!!act.strike : ground * !!act[name];
    acts[name] = clamp(acts[name] + (Math.sign(goal - acts[name]) * dt) / EASE[name], 0, 1);
  }
  if (acts.swim > 0) mixPoses(out, floatPose(frame, _pose, t), sstep(0, 1, acts.swim), out);
  if (acts.rest > 0) mixPoses(out, settlePose(frame, _pose, 1), sstep(0, 1, acts.rest), out);
  if (acts.graze > 0) {
    const round = (t / PECKS.round + 7 * (a.seed ?? 0.5)) % 1,
      down = sstep(0, 0.1, round) * (1 - sstep(PECKS.down - 0.1, PECKS.down, round)),
      side = 0.5 * Math.sin(a.seed * 50 + 1.7 * Math.floor(t / PECKS.round));
    mixPoses(out, peckPose(frame, _pose, 0.5 - 0.5 * Math.cos(t * PECKS.rate), side), acts.graze * down, out);
  }
  if (acts.strike > 0) {
    acts.struck = (acts.struck + dt / LUNGE) % 1;
    const far = acts.strike * sstep(0.12, 0.3, acts.struck) * (1 - sstep(0.34, 0.75, acts.struck));
    if (aloft) {
      // its feet thrown forward
      landPose(frame, _pose, 0.5);
      for (const y of [POSE.y, POSE.headY, POSE.leg + LEG.y, POSE.leg + LEG.count + LEG.y]) _pose[y] += frame.stands.y;
      mixPoses(out, _pose, 0.8 * acts.strike, out);
    } else {
      strikeOver(frame, out, far);
      wingsUp(out, acts.strike);
    }
  } else acts.struck = 0;
  if (acts.dead > 0) {
    for (let side = 0; side < 2; side++) out[POSE.wing + side * WING.count + WING.shut] = 1;
    mixPoses(out, fallenPose(frame, _pose), acts.dead ** 1.6, out);
  }
  poseBird(frame, out, skeleton.matrices);
  skeleton.sent();
}
