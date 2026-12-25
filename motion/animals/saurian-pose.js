/**
 * How a saurian (geometry/animals/saurian-body.js) carries itself: a heavy animal on two legs. Its feet stay where they are set down; the trunk rides over the
 * leg that bears it, the tail swings against every step and drags behind every turn, the head is held still by the neck. It guards, strikes with either
 * arm in turn or with its jaws, seizes with one hand and hurls what it holds, fights to keep its feet, goes over on its side, and gets up.
 * No Three.js: only the bones' own turns are written.
 * @module
 */
import { clamp, lerp, sstep, stepTowards, TAU } from '../../math/numbers/scalar.js';
import { bindHockFoot, createPlantedGait } from './planted-limb.js';
import { advanceStance, createStance, settleStance, stanceFoot, stanceHips } from './saurian-stance.js';
import { bindWing, setWing } from './wing-beat.js';

/**
 * @typedef {object} SaurianManner How a build moves, angles in radians.
 * @property {number} stride Hip heights to two steps. @property {number} [lift] How high a foot swings, in hip heights. @property {number} [duty]
 * @property {'claws' | 'iron' | 'embrace' | 'wings'} arms What its forelimbs do: reach and rake, cut, hold before it, or fly.
 * @property {number} [spread] How far out from its sides its arms are sculpted: they are let down by as much.
 * @property {number} [balance] How far the tail answers a step: 1 for a long one.
 * @property {number} [crouch] How far its hips sink in a fight, in hip heights.
 * @property {{ high: number, roll: number, neck?: number, tail?: number, arm?: number }} lie On its side: its hips' height in hip heights, how far it
 *   is rolled, and how far neck and tail bend to the ground. `roll` 0 is a beast that only sinks down.
 * @property {number} [blow] Seconds to a blow.
 * @property {{ rate: number, reach: number }} [flight] Wingbeats a second, and how wide it beats.
 */

const FALL_RATE = 1.15,
  RISE_RATE = 0.72,
  REACH = 0.62, // seconds a hand takes to reach out and close
  HURL = 0.7; // and to fling what it holds

const LYING = [
    [-0.3, 0.45, -0.25, 0.42, 0.2], // the upper leg, from the hip to the toes
    [0.12, 0.18, -0.1, 0.35, 0.2], // the one beneath
  ],
  KICKS = [0.5, 0.45, -0.3, 0.2, 0.2],
  TRAILED = [0.95, 0.4, 0.5, 0.55, 0.5], // a leg in flight
  STOOPING = [-0.75, 0.25, -0.5, 0.6, -0.35]; // thrown forward to strike, the talons open

// what a side's limbs do in this frame, one object for every frame
const now = { t: 0, seed: 0, idle: 0, down: 0, up: 0, walk: 0, fight: 0, breath: 0, held: 0, kick: 0, hold: 0, stoop: 0, hurl: 0, grab: 0 };

/**
 * How far an arm is through one blow: drawn back first, then driven home, then let down again.
 *
 * @param {number} u The time through the blow, 0 to 1; outside that the arm is at rest.
 * @returns {number} 0 at rest, up to 1 drawn back, down to -1 driven home.
 */
const blowAt = u => sstep(0, 0.32, u) - 2 * sstep(0.39, 0.58, u) + sstep(0.6, 0.97, u);

/**
 * The state one saurian is moved from. Bind it to its bones as they stand at rest.
 * @param {object} figure `bones`. @param {Object<string, [number[], string | null]>} joints Its joints in metres (`saurianJoints`).
 * @param {SaurianManner} manner @param {number} hip Metres to its hip.
 * @param {Object<string, { open: number[], closed: number[] }>} [wings] Each wing bone's turn (a quaternion) spread and folded.
 * @returns {object} The state, which `saurianPose` moves on each frame: what it does now as shares from 0 to 1 (`fight`, `down`, `air` and the like), its
 *   gait, and the bones it turns. The caller sets `gape`, the angle in radians the jaw is sculpted open by.
 */
function bindSaurian({ bones }, joints, manner, hip, wings = null) {
  const gait = createPlantedGait({
      stride: manner.stride * hip,
      radius: Math.abs(joints.footR[0][0]),
      duty: manner.duty ?? 0.56,
      minimum: 0.22,
      slopeLimit: 0.35,
    }),
    side = suffix => {
      const parts = ['thigh', 'shank', 'hock', 'foot'].map(name => name + suffix);
      return {
        sign: suffix === 'L' ? -1 : 1,
        arm: bones['arm' + suffix],
        fore: bones['fore' + suffix],
        hand: bones['hand' + suffix],
        grip: bones['grip' + suffix],
        leg: [...parts.map(name => bones[name]), bones['toes' + suffix]],
        wing: wings && bindWing(bones, wings, suffix),
        place: bindHockFoot(
          gait,
          bones.hips,
          parts.map(name => joints[name][0]),
          parts.map(name => bones[name]),
          { rock: -0.9 / hip, raise: 1.3 / hip, limit: 0.16 * hip },
        ),
      };
    };
  return {
    bones,
    manner,
    hip,
    rest: joints.hips[0][1],
    middle: joints.hips[0][0],
    gait,
    stance: createStance(),
    left: side('L'),
    right: side('R'),
    tail: ['tail1', 'tail2', 'tail3', 'tail4', 'tail5'].map(name => bones[name]),
    fight: 0,
    attack: 0,
    swing: 0,
    down: 0,
    fell: 1, // the side it goes over to
    thrash: 0,
    held: 0,
    roar: 0,
    reach: 0,
    hold: 0,
    hurl: 1,
    maimed: 0, // its left arm broken, hanging
    air: 0,
    beat: 0,
    power: 0,
    talons: 0,
    lookYaw: 0,
    lookPitch: 0,
    drag: 0, // how far the tail's end is behind the body's turning
    lean: 0,
  };
}

/**
 * @typedef {object} SaurianAct What it does now.
 * @property {boolean} [guard] @property {boolean} [strike] After `carry` its first blow flings what it held.
 * @property {boolean} [reach] A hand goes out and closes. @property {boolean} [carry] It holds up what it has seized.
 * @property {boolean} [held] Gripped and dragged at: it staggers and claws, on its feet. @property {boolean} [roar]
 * @property {boolean} [maimed] Its left arm is broken and hangs.
 * @property {boolean} [dead] @property {boolean} [floored] Thrown on its side and fighting to rise.
 * @property {number} [air] 0 on the ground to 1 flying. @property {number} [climb] Metres a second it rises, below 0 falls.
 * @property {{ x: number, y?: number, z: number } | null} [watch] What it looks at, in the world.
 */

/**
 * Moves one for a frame: eases it towards what it is to do, and turns its bones. The group itself is moved by the caller.
 *
 * @param {ReturnType<typeof bindSaurian>} state The reptile's own state, changed in place.
 * @param {{ x: number, y?: number, z: number, yaw?: number, seed?: number }} at Where it stands in the world, in metres, and which way it faces, in radians.
 *   `seed`, 0 to 1, sets it out of step with the others.
 * @param {SaurianAct} act What it does now.
 * @param {object} frame
 * @param {number} frame.dt Seconds since the last frame.
 * @param {number} frame.t Seconds on the world's clock.
 * @param {number} [frame.scale=1] The group's scale.
 * @param {((x: number, z: number) => number) | null} [frame.ground=null] The ground's height at a place, for the feet to follow; without it they
 *   stand level with the group.
 */
function saurianPose(state, at, act, { dt, t, scale = 1, ground = null }) {
  const ease = Math.min(1, dt * 9),
    slow = Math.min(1, dt * 4),
    felled = act.dead || act.floored,
    to = (name, on, by = ease) => (state[name] = lerp(state[name], on ? 1 : 0, by)),
    yaw = at.yaw ?? 0,
    before = state.gait.yaw,
    placed = state.gait.x !== null;
  state.gait.advance(at, dt, scale, act.air > 0.5 ? null : ground, !felled && !(act.air > 0.5));
  advanceStance(state.stance, state.gait.walk < 0.08 && !felled && !(act.air > 0.2), dt, t, at.seed ?? 0.5);
  // the tail is a weight on a long arm: it comes round after the body does
  let turned = placed ? yaw - before : 0;
  turned -= Math.round(turned / TAU) * TAU;
  state.drag = clamp((state.drag + turned) * Math.exp(-3.2 * dt), -0.9, 0.9);
  if (state.down < 0.02) state.fell = (at.seed ?? 0) > 0.5 ? -1 : 1;
  if (act.carry) state.hurl = 0;
  else if (act.strike && state.hurl < 1) state.hurl = Math.min(1, state.hurl + dt / HURL);
  else if (!act.strike) state.hurl = 1;
  const flinging = act.strike && state.hurl < 1;
  to('fight', !felled && (act.strike || act.guard || act.held));
  to('attack', !felled && act.strike && !flinging);
  to('held', act.held && !felled);
  to('roar', act.roar && !felled, slow);
  to('thrash', act.floored);
  to('maimed', act.maimed, slow);
  state.reach = stepTowards(state.reach, act.reach || act.carry ? 1 : 0, dt / REACH);
  state.hold = stepTowards(state.hold, act.carry ? 1 : flinging && state.hurl < 0.5 ? 1 : 0, dt / REACH);
  if (state.attack < 0.001) state.swing = (at.seed ?? 0) > 0.5 ? 1 : 0;
  else state.swing = (state.swing + dt / (state.manner.blow ?? 0.77)) % 2;
  state.down = clamp(state.down + (felled ? dt * FALL_RATE : -dt * RISE_RATE), 0, 1);
  state.air = lerp(state.air, act.air ?? 0, Math.min(1, dt * 5));
  const climb = act.climb ?? 0;
  state.power = lerp(state.power, act.dead ? 0 : clamp(0.75 + climb * 0.12, 0.12, 1.15), slow);
  state.beat = (state.beat + dt * TAU * (state.manner.flight?.rate ?? 1) * (0.7 + 0.4 * state.power)) % (TAU * 64);
  state.talons = lerp(state.talons, act.strike || act.reach || act.carry ? 1 : 0, Math.min(1, dt * 6));
  // it looks with its neck, and never past what the neck can do
  let lookYaw = 0,
    lookPitch = 0;
  if (act.watch && !act.dead) {
    const dx = act.watch.x - at.x,
      dz = act.watch.z - at.z,
      far = Math.hypot(dx, dz);
    let off = Math.atan2(dx, dz) - yaw;
    off -= Math.round(off / TAU) * TAU;
    lookYaw = Math.abs(off) < 2.4 ? clamp(off, -1.25, 1.25) : 0;
    lookPitch = clamp(Math.atan2((at.y ?? 0) + 1.5 * state.hip * scale - (act.watch.y ?? (at.y ?? 0) + 1), Math.max(1, far)), -0.5, 0.75);
  }
  state.lookYaw = lerp(state.lookYaw, lookYaw, slow);
  state.lookPitch = lerp(state.lookPitch, lookPitch, slow);
  set(state, t, at.seed ?? 0.5);
}

function set(state, t, seed) {
  const { bones, manner, gait } = state,
    { lie } = manner,
    // it goes over slowly, then all at once, and lies still
    down = state.down < 1 ? state.down * state.down * (2.2 - 1.2 * state.down) : 1,
    up = 1 - down,
    { air } = state,
    land = 1 - air,
    walk = gait.walk * up * land,
    fight = state.fight * up,
    phase = gait.phase * TAU,
    step = Math.sin(phase),
    calm = (1 - fight) * up * (1 - state.roar),
    kick = lie.roll ? state.thrash * down : 0,
    breath = Math.sin(t * lerp(1.35, 3.1, Math.max(fight, state.thrash)) + seed * 8) * (up + state.thrash * down),
    right = blowAt(state.swing) * state.attack * up,
    left = blowAt(state.swing - 1) * state.attack * up,
    cut = Math.max(0, -left, -right),
    hurl = state.hurl < 1 ? blowAt(Math.min(1, state.hurl)) : 0,
    held = state.held * up,
    totter = Math.sin(t * 5.3 + seed * 5) * held,
    climb = Math.max(0, gait.incline) * up,
    grab = sstep(0, 1, state.reach) * up,
    hold = sstep(0, 1, state.hold) * up,
    stoop = grab * (1 - hold), // bent over what it reaches for
    { hip } = state,
    long = manner.balance ?? 1,
    crouch = (manner.crouch ?? 0.045) * fight + 0.05 * stoop + 0.05 * held,
    fallSide = state.fell,
    { over, own } = state.stance,
    idle = state.stance.rest * calm, // at ease on its feet
    { aside, down: sunk } = stanceHips(state.stance, hip);
  // The hips ride highest over the straight leg and sink as the weight passes from one to the other. They turn only in a fall and in the air, so
  // that nothing above can lever a planted foot off the ground.
  bones.hips.position.x = state.middle + aside * up;
  bones.hips.position.y = lerp(
    state.rest - sunk - hip * (0.03 * walk * (1 - Math.cos(2 * phase)) * 0.5 + 0.02 * walk + crouch - 0.004 * breath),
    hip * lie.high,
    down,
  );
  bones.hips.rotation.set(-0.05 * down, 0.1 * totter * land, fallSide * lie.roll * down + 0.05 * kick * Math.sin(t * 6.1));
  const pitch =
      0.05 * walk +
      0.11 * fight +
      0.3 * stoop -
      0.12 * hold -
      0.1 * (left + right) -
      0.2 * hurl -
      0.16 * state.roar -
      climb +
      own.stoop * idle,
    weave = Math.sin(t * 0.42 + seed * 4) * calm;
  bones.spine.rotation.set(
    pitch + 0.02 * breath + 0.1 * air,
    -0.08 * walk * step + 0.13 * (left - right) - 0.22 * hurl + 0.12 * totter,
    // its breast hangs a little back over the hip that has gone out
    0.045 * walk * step + 0.1 * totter + 0.08 * kick * Math.sin(t * 5.2) - 0.12 * fallSide * lie.roll * down + 0.055 * over * idle,
  );
  bones.chest.rotation.set(
    0.4 * pitch + 0.014 * breath,
    -0.07 * walk * step + 0.12 * (left - right) - 0.25 * hurl + 0.16 * grab * (1 - hold) + 0.05 * over * idle,
    0.03 * walk * step - 0.08 * totter + 0.03 * over * idle,
  );
  const swell = 1 + 0.03 * breath;
  bones.ribs.scale.set(swell, swell, 1);
  // The neck undoes what the trunk does, so that the head stays level and goes where the eyes are
  const undo = -(1.4 * pitch) * 0.5,
    side = 0.5 * (0.15 * walk * step - 0.25 * (left - right)),
    turn =
      state.lookYaw * up * (1 - 0.5 * fight) +
      0.18 * weave +
      0.16 * gait.pivot * land +
      own.turn * idle * (1 - Math.min(1, 1.6 * Math.abs(state.lookYaw))),
    nod = state.lookPitch * up * (1 - stoop) + 0.45 * stoop + own.nod * idle,
    lunge = cut * (manner.arms === 'wings' ? 1 : 0.35),
    toFloor = (lie.neck ?? 0) * fallSide * down;
  bones.neck.rotation.set(
    undo * 0.9 + 0.3 * nod + 0.3 * lunge + 0.22 * air - 0.16 * state.roar,
    0.4 * turn + side * 0.5,
    toFloor + 0.06 * kick * Math.sin(t * 7.3),
  );
  bones.neck2.rotation.set(
    undo * 0.6 + 0.3 * nod + 0.18 * lunge + 0.12 * air - 0.08 * fight,
    0.35 * turn + side * 0.5 + 0.1 * Math.sin(t * 6 + 1) * held,
    toFloor * 0.6 + 0.08 * kick * Math.sin(t * 7.3 - 0.8),
  );
  bones.head.rotation.set(
    undo * 0.5 +
      0.4 * nod +
      0.035 * Math.sin(t * 0.8) * calm -
      0.3 * lunge -
      0.3 * air -
      0.12 * walk * 0.4 -
      0.22 * state.roar +
      0.08 * fight,
    0.25 * turn + 0.05 * Math.sin(t * 0.37 + 1.4) * calm,
    // now and then it puts its head on one side
    0.24 * sstep(0.55, 0.9, Math.sin(t * 0.23 + seed * 9)) * calm +
      0.05 * state.roar * Math.sin(t * 29) +
      0.3 * kick * Math.sin(t * 7.3 - 1.4),
  );
  // As sculpted the jaw hangs open by `gape`; at rest it is shut
  const open =
    0.035 +
    0.02 * breath +
    0.12 * fight +
    0.42 * cut +
    0.55 * state.roar +
    0.3 * held +
    0.3 * kick * (0.6 + 0.4 * Math.sin(t * 9)) +
    0.16 * down * (1 - state.thrash);
  bones.jaw.rotation.x = Math.min(0.62, open) - state.gape;

  now.t = t;
  now.seed = seed;
  now.down = down;
  now.up = up;
  now.walk = walk;
  now.fight = fight;
  now.breath = breath;
  now.idle = idle;
  now.held = held;
  now.kick = kick;
  now.hold = now.stoop = now.hurl = now.grab = 0;
  limbs(state, state.left, phase, left, now);
  if (state.maimed > 0.001 && !state.left.wing) dangle(state, state.maimed * up, t, phase, walk, pitch);
  // it seizes and hurls with its right
  now.hold = hold;
  now.stoop = stoop;
  now.hurl = hurl;
  now.grab = grab;
  limbs(state, state.right, phase + Math.PI, right, now);

  // The tail: swung against the step from its root, the swing running out to its end late, as a weight on a string of joints does
  for (let i = 0; i < 5; i++) {
    const late = i * 0.55,
      share = 0.55 + 0.16 * i;
    state.tail[i].rotation.set(
      // raised as the trunk dips before it; on its side it sweeps the ground with it
      0.32 * pitch * (i === 0 ? 1 : 0.18) * long +
        0.02 * walk * Math.cos(2 * phase - late) +
        0.03 * fight -
        0.02 * air +
        (i < 2 ? 0.07 * hold + (lie.roll ? 0 : 0.1 * down) : 0) +
        0.24 * kick * Math.sin(t * 4.4 - late),
      long * share * (0.15 * walk * Math.sin(phase - late) + 0.075 * Math.sin(t * (0.9 + 1.9 * fight) + seed * 7 - late) * up) +
        0.24 * state.drag * share * up * long -
        0.12 * (left - right),
      (lie.tail ?? 0) * fallSide * down,
    );
  }
}

/** A broken arm hangs plumb from its shoulder, and swings after the body. */
function dangle(state, share, t, phase, walk, pitch) {
  const { arm, fore, hand, grip } = state.left,
    swing = 0.16 * walk * Math.sin(phase + 2.2) + 0.03 * Math.sin(t * 1.7) - 0.3 * state.drag;
  arm.rotation.set(lerp(arm.rotation.x, swing - pitch, share), lerp(arm.rotation.y, 0.25, share), lerp(arm.rotation.z, 0.04, share));
  fore.rotation.x = lerp(fore.rotation.x, 0.8 * swing - 0.04, share);
  hand.rotation.x = lerp(hand.rotation.x, 0.25 + swing, share);
  grip.rotation.x = lerp(grip.rotation.x, 0.4, share);
}

function limbs(state, side, phase, blow, frame) {
  const { manner, gait } = state,
    { sign, arm, fore, hand, grip, leg } = side,
    { t, seed, idle, down, up, walk, fight, breath, held, hold, stoop, hurl, grab, kick } = frame,
    under = sign === -state.fell, // the side it lies on
    { air } = state;
  const { forward, lift, lateral } = stanceFoot(state.stance, sign, seed, state.hip);
  gait.step(
    (ahead, high, aside) => side.place(ahead + forward * up, high + lift * up, aside + lateral * up),
    sign,
    (manner.lift ?? 0.12) * state.hip,
    up * (1 - air),
  );
  if (air > 0.001) {
    const swing = 0.06 * Math.sin(state.beat - 1.3);
    for (let i = 0; i < 5; i++)
      leg[i].rotation.x = lerp(leg[i].rotation.x, lerp(TRAILED[i], STOOPING[i], state.talons) + (i ? 0 : swing), air);
  } else {
    // the toes bend as the foot leaves the ground, and spread flat when it bears
    const lifting = gait.walk * Math.max(0, Math.sin(phase - 0.2)) * up;
    leg[4].rotation.x = 0.42 * lifting;
  }
  if (down > 0 && manner.lie.roll) {
    const beat = kick * Math.sin(t * 7.7 + sign * 1.7),
      settled = sstep(0.1, 0.9, down);
    for (let i = 0; i < 5; i++) leg[i].rotation.x = lerp(leg[i].rotation.x, LYING[+under][i] + beat * KICKS[i], settled);
    // the leg beneath lies flat; the upper one comes down across it
    leg[0].rotation.z = lerp(leg[0].rotation.z, (under ? 0.2 : -0.2) * state.fell, down);
  }
  if (side.wing) return wing(state, side, frame);
  const swing = Math.sin(phase + Math.PI) * walk;
  if (manner.arms === 'embrace') {
    arm.rotation.set(-0.06 + 0.1 * swing - 0.14 * down + 0.012 * breath, 0, 0);
    fore.rotation.set(0.05 * swing, 0, 0);
    hand.rotation.set(0.08, 0, 0);
    return undefined;
  }
  const guard = fight * (1 - held),
    iron = manner.arms === 'iron',
    raised = blow + hurl * hold,
    claw = held * (0.5 + 0.5 * Math.sin(t * 6.4 + sign * 1.9)), // raking at what has hold of it
    loose = 0.02 * Math.sin(t * 0.9 + seed * 6 + sign) * up,
    // at ease each arm hangs its own way; one that is a blade as long as the leg is only carried further ahead or back
    own = state.stance.own.arms[sign < 0 ? 0 : 1],
    ease = idle * (1 - grab),
    bent = iron ? 0 : ease * (own.bend + 0.05 * Math.sin(t * 0.31 + sign + seed * 9));
  arm.rotation.set(
    0.17 * swing +
      loose +
      0.35 * bent -
      (iron ? 0.35 : 1) * own.ahead * ease -
      (iron ? 0.78 : 0.52) * guard -
      (iron ? 0.73 : 0.86) * raised * (1 - hold) -
      0.95 * stoop -
      1.25 * hold -
      1.1 * hurl * hold -
      0.5 * claw +
      (under ? -0.55 : 0.1) * down,
    -sign * (0.28 * Math.max(0, -blow) - 0.1 * guard),
    sign *
      (0.09 * guard -
        (manner.spread ?? 0) +
        (iron ? 0 : 0.34) * Math.max(0, blow) -
        0.26 * Math.max(0, -blow) +
        0.3 * held -
        0.05 * hold +
        (iron ? 0 : own.off) * ease) +
      (under ? 0.32 : -0.12) * state.fell * down * (manner.lie.arm ?? 1),
  );
  fore.rotation.set(
    -0.1 * walk -
      bent -
      (iron ? 0.37 : 0.55) * guard -
      0.31 * raised * (1 - hold) -
      0.12 * grab -
      0.5 * hold - // bent as it draws back, straight as it lets go
      0.7 * hurl * hold -
      0.7 * claw -
      (under ? 0.6 : 0.25) * down,
    0,
    0,
  );
  hand.rotation.set(iron ? 0 : 0.12 * swing - 0.25 * guard + 0.5 * Math.max(0, blow) + 0.3 * down + 0.25 * claw, 0, 0);
  // the fingers hang half curled, open as an arm goes out, and shut on what they meet
  const shut = sstep(0.75, 1, state.reach) * grab;
  grip.rotation.set(
    iron
      ? 0
      : 0.22 +
          own.curl * ease +
          0.05 * breath -
          0.5 * Math.max(0, blow) -
          0.45 * grab * (1 - shut) +
          0.75 * shut +
          0.3 * claw +
          0.25 * down,
    0,
    0,
  );
  return undefined;
}

// A wing: folded against the flank on the ground, half raised in a fight, spread and beating in the air; snapped and trailing in a fall.
function wing(state, { sign, wing: bones }, { t, down, up, fight, held, kick, breath }) {
  const { air, power, beat, talons } = state,
    { reach = 0.62 } = state.manner.flight ?? {},
    under = sign === -state.fell,
    mantle = 0.34 * fight * up * (1 - air) + 0.14 * held * up, // spread in threat, as a hawk does over its kill
    sprawl = (under ? 0 : 0.4) * down,
    fold = clamp(1 - Math.max(air, mantle, sprawl), 0, 1),
    stroke = Math.sin(beat),
    // the wing folds a little on the way up, and is flared wide to strike
    gather = air * 0.2 * power * Math.max(0, Math.cos(beat)) ** 1.5 * (1 - talons) + 0.12 * air * (1 - Math.min(1, power)),
    share = clamp(fold + gather, 0, 1),
    lift =
      (under ? -0.55 : -0.5) * down +
      air * (0.14 + reach * power * stroke + 0.3 * talons) +
      0.3 * mantle +
      0.25 * kick * Math.sin(t * 8 + sign) +
      0.012 * breath * (1 - air),
    late = air * power * 0.42 * reach * Math.sin(beat - 0.95) + 0.1 * kick * Math.sin(t * 8 - 0.8);
  setWing(bones, sign, { shut: share, lift, late });
}

/**
 * Sets one in a still moment, alive and at peace: what a host's instances are baked from.
 *
 * @param {ReturnType<typeof bindSaurian>} state The reptile's own state, changed in place.
 * @param {number} phase How far round one stride of its walk, 0 to 1.
 * @param {boolean} moving Whether it walks; if not, it stands and `phase` counts for nothing.
 */
function saurianMoment(state, phase, moving) {
  state.gait.sample(phase, moving);
  state.fight =
    state.attack =
    state.maimed =
    state.down =
    state.held =
    state.roar =
    state.reach =
    state.hold =
    state.thrash =
    state.air =
    state.drag =
    state.lookYaw =
    state.lookPitch =
      0;
  state.hurl = 1;
  if (moving) Object.assign(state.stance, createStance());
  else settleStance(state.stance, 0.5);
  set(state, 0, 0.5);
}

export { bindSaurian, blowAt, saurianMoment, saurianPose };
