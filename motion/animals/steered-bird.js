/**
 * A bird that somebody else steers, as a visitor in flight does: it is told each frame where it is, how fast it goes and which way they look, and shows the flight that takes it there, by
 * its weight and the air it has under its wings. It beats them to rise, to gather speed and to hang on the spot; goes level on long glides with a few beats between; leans into
 * its turns; folds its wings and stoops where it goes down fast; throws them up to brake; springs off the ground and comes down on its feet. Left alone high up it circles on the wind. The
 * steering never waits for it: it only follows, without a jump between any two of these. Arithmetic only, with nothing allocated in a frame.
 *
 * ```js
 * import { birdKind } from 'roamwright/geometry/animals/bird-breeds.js';
 * import { birdFrame } from 'roamwright/geometry/animals/bird-frame.js';
 *
 * const bird = createSteeredBird(birdFrame(birdKind('eagle')));
 * // on a glide to the north, 60 metres over the ground, with nothing near
 * bird.update(1 / 60, { vx: 0, vy: 0, vz: -24, yaw: 0, pitch: 0 }, { isFast: false, isLeft: false, room: Infinity, over: 60 });
 * bird.pose; // for `poseBird`; `bird.yaw` the way its nose points, `bird.x`, `bird.y`, `bird.z` how far it is off the place it was steered to
 * ```
 *
 * @level part
 * @need a bird of prey, or any other, that flies where it is steered
 * @module
 */

import { angleDiff, clamp, lerp, sstep, TAU } from '../../math/numbers/scalar.js';
import { createSpring } from '../../math/numbers/spring.js';
import { wingbeat } from '../../geometry/animals/bird-kinds.js';
import { GRAVITY } from '../physics/free-fall.js';
import { brakePose, hoverPose, leanTrunk, narrowWings, stoopPose, trimForTurn } from './bird-air.js';
import { flapPose, glidePose, landPose, landSeconds, mixPoses, riseBeats, risePose, riseSeconds } from './bird-gaits.js';
import { POSE, WING } from './bird-pose.js';

/** How a steered bird flies unless told otherwise: metres, seconds and radians; a `rate` is how quickly it follows, a second. */
export const STEERED_FLIGHT = Object.freeze({
  turnRate: 6.5, // of its nose after the way it goes
  leanRate: 6,
  shareRate: 5, // from one way of flying to another
  bank: 1.12, // the most it leans over
  bankSpeed: 9, // metres a second it is reckoned to turn at, at the most: 25 to 45 degrees in an ordinary turn, more only in a hard one
  climb: 0.62, // the most its nose goes up,
  sink: 0.5, // and down on open wings,
  stoop: 1.18, // and as it stoops
  beatPace: 0.86, // of its kind's wingbeat, as it goes along
  hoverPace: 1.22, // and as it hangs on the spot
  glide: [5, 11], // seconds between two bouts of beats in level flight
  bout: [1.1, 1.9], // seconds of beating
  idle: 5, // seconds till one left alone begins to circle
  ring: 3, // metres from the middle of its round to it,
  ringAhead: 5, // and from the place it is steered to, the way they look, to that middle
  ringSpeed: 4.4,
  height: 1.7, // metres the place it is steered to is over its feet when it stands on the ground
});

const SLOW = [1.5, 7], // metres a second: under the first it hangs on the spot, over the second it is carried
  STEERS = 2, // metres a second from which it points the way it goes, and not the way they look
  MEMORY = 1.5, // how quickly it forgets how fast it went, a second: while it does it brakes, or beats to gather speed
  JOIN = 0.95, // seconds in which one who takes over in the air comes up into sight
  BELOW = 1.9, // metres it comes from beneath
  DOWNSTROKE = 0.25, // of a beat: there its wings come down fastest
  ROUNDS = 1.7, // radians a second it comes round at, at the most, as it finds its circle
  INTO = 0.3, // seconds of its turn its head looks ahead by
  WINDS = 1.7, // how many times its own speed it is borne at as it circles: on the wind, without a beat
  GLANCES = [2.4, 0.55], // seconds one that sits looks one way, and radians to the side at the most
  SHUFFLES = 1, // radians a visitor looks off the way it sits before it turns on its feet
  AHEAD = 0.9; // radians its nose is off its way at the most that it is told of, so that it comes round as fast from behind as from the side

/**
 * @param {object} frame The bird's measures (`birdFrame`), its `kind` among them.
 * @param {Partial<typeof STEERED_FLIGHT> & { random?: () => number }} [options] Changes to {@link STEERED_FLIGHT}, and the chance its bouts are drawn by.
 * @returns {object} The bird: `pose`, for `poseBird`, about the middle of its shoulders; `yaw`, the way its nose points, as a visitor's (0 is -z, growing to the left); `roll`, over 0
 *   its left side is up; `x`, `y`, `z`, metres it is off the place it is steered to; `speed`; the shares 0 to 1 `beating`, `hovering`, `stooping`, `braking`; `strokes`, how many times its wings have
 *   come down; `isCircling`; `standing`, 1 once it has landed. And
 *   - `update(seconds, way, about)`: `way` is `{ vx, vy, vz, yaw, pitch }`, `about` what is round it: `isFast` whether they hurry, `isLeft` whether nobody steers or looks about,
 *     `room` metres to the nearest thing, `over` metres of air under its feet;
 *   - `rise(drop)`: it springs off what is `drop` metres under the place it is steered to, where it sat, or off the ground; `join()`: it comes up into sight, in the air; `land(drop)`: it comes down
 *     to there, and stands once there is no more air under it, looking about; `settle()`: it is on the wing already.
 */
export function createSteeredBird(frame, { random = Math.random, ...changes } = {}) {
  const how = { ...STEERED_FLIGHT, ...changes },
    { kind } = frame,
    beat = wingbeat(kind),
    pose = new Float32Array(POSE.count),
    other = new Float32Array(POSE.count),
    yaw = createSpring(),
    roll = createSpring(),
    pitch = createSpring(),
    beating = createSpring(),
    hovering = createSpring(1),
    stooping = createSpring(),
    braking = createSpring(),
    spreading = createSpring(0.6),
    narrow = createSpring(),
    headYaw = createSpring(),
    headPitch = createSpring(),
    [offX, offY, offZ] = [createSpring(), createSpring(), createSpring()],
    rising = riseSeconds(kind),
    landing = landSeconds(kind),
    between = ([least, most]) => lerp(least, most, random());
  let phase = 0,
    recent = 0, // the speed it had of late
    glides = between(how.glide), // seconds left of this glide, under 0 of this bout of beats
    bout = 0,
    alone = 0, // seconds nobody has steered it
    clock = random() * 100,
    ringYaw = 0,
    ringSpeed = 0,
    ringX = 0, // the middle of it
    ringY = 0,
    ringZ = 0,
    side = 1, // which way it circles
    stage = 'flying', // or 'rising', 'joining', 'landing'
    gone = 0, // of that stage, 0 to 1
    from = 0, // metres beneath, as it began,
    under = how.height, // and what it lands on
    isPlaced = false, // whether its nose points somewhere already
    turnedLast = 0; // the way it last came round by

  const bird = {
    frame,
    pose,
    yaw: 0,
    roll: 0,
    pitch: 0,
    x: 0,
    y: 0,
    z: 0,
    speed: 0,
    beating: 0,
    hovering: 1,
    stooping: 0,
    braking: 0,
    strokes: 0,
    isCircling: false,
    standing: 0,
    update,
    rise: drop => begin('rising', (drop ?? how.height) - frame.stands.y, drop !== undefined),
    join: () => begin('joining', BELOW),
    land(drop = how.height) {
      stage = 'landing';
      under = drop;
      gone = 0;
      from = offY.at;
    },
    settle() {
      stage = 'flying';
      bird.standing = 0;
      for (const each of [offX, offY, offZ]) each.set(0);
      ringSpeed = alone = 0;
      bird.isCircling = false;
      isPlaced = false;
    },
  };
  function begin(next, beneath, sat = false) {
    bird.settle();
    isPlaced = sat; // it goes off the way it sat
    stage = next;
    gone = 0;
    from = beneath;
    phase = 0;
    recent = 0;
  }

  // Circles while it is left alone where there is room for it, and comes back to its place when it is not.
  function wander(seconds, way, about) {
    const still = Math.hypot(way.vx, way.vy, way.vz) < 0.5;
    alone = about.isLeft && still && stage === 'flying' ? alone + seconds : 0;
    const mayCircle = alone > how.idle && about.room > how.ring + how.ringAhead + kind.span && about.over > how.ring;
    if (!mayCircle) {
      const rate = still ? 1.9 : 3.6;
      bird.isCircling = false;
      ringSpeed = 0;
      offX.towards(0, rate, seconds);
      offY.towards(0, rate, seconds);
      offZ.towards(0, rate, seconds);
      return 0;
    }
    if (!bird.isCircling) {
      bird.isCircling = true;
      ringYaw = yaw.at;
      side = random() < 0.5 ? -1 : 1;
      ringSpeed = Math.hypot(offX.speed, offZ.speed);
      const ahead = Math.cos(way.pitch) * how.ringAhead;
      ringX = -Math.sin(way.yaw) * ahead;
      ringY = Math.max(Math.sin(way.pitch) * how.ringAhead, how.ring - about.over);
      ringZ = -Math.cos(way.yaw) * ahead;
    }
    ringSpeed += (how.ringSpeed - ringSpeed) * (1 - Math.exp(-0.9 * seconds));
    // round the middle, and towards it by as much as it is too far out
    const inX = ringX - offX.at,
      inZ = ringZ - offZ.at,
      apart = Math.hypot(inX, inZ),
      goes = Math.atan2(-inX, -inZ) - side * lerp(0, Math.PI / 2, clamp(1 - (apart - how.ring) / how.ring, 0, 1.4)),
      turn = clamp(angleDiff(goes, ringYaw) * 2.2, -ROUNDS, ROUNDS),
      vx = -Math.sin(ringYaw) * ringSpeed,
      vz = -Math.cos(ringYaw) * ringSpeed;
    ringYaw += turn * seconds;
    offX.set(offX.at + vx * seconds, vx);
    offZ.set(offZ.at + vz * seconds, vz);
    offY.towards(ringY + 0.6 * Math.sin(alone * 0.4), 0.8, seconds); // the air lifts it on one side of its round
    return turn;
  }

  // Which way its nose goes round to a bearing: by the shorter way, but on by the way it has begun where both are as long.
  function roundTo(goal) {
    let off = angleDiff(goal, yaw.at);
    if (Math.abs(off) > 2.4 && off * turnedLast < 0) off += off < 0 ? TAU : -TAU;
    turnedLast = off;
    return clamp(off, -AHEAD, AHEAD);
  }

  function update(seconds, way, about) {
    clock += seconds;
    if (!isPlaced) {
      yaw.set(way.yaw);
      headYaw.set(0);
      isPlaced = true;
    }
    const turning = wander(seconds, way, about),
      vx = way.vx + offX.speed,
      vy = way.vy + (stage === 'flying' ? offY.speed : 0),
      vz = way.vz + offZ.speed,
      level = Math.hypot(vx, vz),
      speed = Math.hypot(level, vy),
      slope = speed > 0.5 ? vy / speed : 0,
      borne = bird.isCircling ? WINDS : 1,
      carried = sstep(SLOW[0], SLOW[1], speed * borne),
      forward = sstep(SLOW[0], SLOW[1], level * borne),
      sits = bird.standing > 0.5;
    bird.speed = speed;
    recent += (speed - recent) * (1 - Math.exp(-MEMORY * (1 + 2.5 * (1 - carried)) * seconds)); // what stands has soon forgotten it
    const change = (speed - recent) / (4 + 0.4 * Math.max(speed, recent));

    // ── where its nose points, and how it leans ──
    if (bird.isCircling) {
      yaw.towards(yaw.at + angleDiff(ringYaw, yaw.at), how.turnRate, seconds, turning);
      turnedLast = turning;
    } else {
      const keeps = sits && Math.abs(angleDiff(way.yaw, yaw.at)) < SHUFFLES;
      yaw.towards(yaw.at + roundTo(level > STEERS ? Math.atan2(-vx, -vz) : keeps ? yaw.at : way.yaw), how.turnRate, seconds);
    }
    const sway = carried * (1 - stooping.at),
      gust = 0.028 * Math.sin(clock * 1.27) + 0.017 * Math.sin(clock * 2.9 + 1);
    roll.towards(
      clamp(Math.atan((yaw.speed * Math.min(level, how.bankSpeed)) / GRAVITY), -how.bank, how.bank) * -1 + gust * sway,
      how.leanRate,
      seconds,
    );
    const falls = about.isFast ? sstep(0.22, 0.6, -slope) : 0.45 * sstep(0.6, 0.95, -slope),
      stoops = stage === 'landing' ? falls * (1 - gone) * 0.6 : falls;
    stooping.towards(stoops * sstep(6, 14, speed), stoops > stooping.at ? 5.5 : 3.5, seconds);
    pitch.towards(
      (slope > 0 ? how.climb * slope : lerp(how.sink, how.stoop, stooping.at) * slope) * carried + 0.012 * Math.sin(clock * 1.9) * sway,
      how.leanRate,
      seconds,
    );

    // ── how hard it works ──
    const climbs = sstep(0.05, 0.3, slope) * carried,
      gathers = sstep(0.12, 0.5, change) * (1 - falls); // what goes down gathers it without a beat
    glides -= seconds * forward;
    if (glides < 0 && bout <= 0) bout = between(how.bout);
    if (bout > 0 && (bout -= seconds) <= 0) glides = between(how.glide);
    const strolls = bout > 0 && !bird.isCircling && slope > -0.12 ? 0.8 : 0,
      begins = stage === 'rising' || stage === 'joining' ? 1 : 0;
    hovering.towards(1 - carried, how.shareRate, seconds);
    beating.towards(
      Math.max(begins, hovering.at, climbs, gathers, strolls) * (1 - stooping.at),
      Math.max(begins, climbs, gathers, hovering.at) > beating.at ? how.shareRate * 1.6 : how.shareRate * lerp(0.7, 1.7, falls),
      seconds,
    );
    braking.towards(sstep(0.16, 0.6, -change) * (1 - stooping.at), 7, seconds);
    spreading.towards(clamp(1 - 0.75 * sstep(14, 60, speed) - 0.4 * sstep(0.1, 0.5, -slope), 0, 1), 2.5, seconds);
    narrow.towards(1 - sstep(kind.span * 0.3, kind.span * 0.62, about.room), 7, seconds);
    const before = phase;
    phase += seconds * beat * lerp(how.beatPace * lerp(0.92, 1.12, climbs), how.hoverPace, hovering.at) * sstep(0, 0.12, beating.at);
    if (stage === 'rising') phase = riseBeats(kind, gone) % 1;
    if (before < DOWNSTROKE && phase >= DOWNSTROKE && beating.at > 0.35 && !sits) bird.strokes++;
    phase %= 1;

    // ── its body ──
    glidePose(frame, pose, spreading.at);
    for (let i = 0; i < 2; i++) pose[POSE.wing + i * WING.count + WING.load] += 0.035 * Math.sin(clock * (7.3 + i * 0.9)) * sway; // the fingers feel the air
    pose[POSE.tailPitch] += (0.045 * Math.sin(clock * 1.7) - 0.12 * clamp(pitch.speed, -1, 1)) * sway; // and the tail works
    pose[POSE.tailRoll] += 0.07 * Math.sin(clock * 2.3 + 2) * sway;
    if (beating.at > 0.002) mixPoses(pose, flapPose(frame, other, phase), beating.at * (1 - hovering.at), pose);
    if (hovering.at > 0.002) mixPoses(pose, hoverPose(frame, other, phase), hovering.at, pose);
    if (braking.at > 0.002) mixPoses(pose, brakePose(frame, other), braking.at * (1 - 0.8 * hovering.at) * (1 - 0.45 * forward), pose);
    if (stooping.at > 0.002) mixPoses(pose, stoopPose(frame, other), stooping.at, pose);
    goOn(seconds, about, way);
    const share = stage === 'landing' ? 1 - sstep(0.2, 0.7, gone) : 1;
    trimForTurn(pose, roll.at * share);
    narrowWings(pose, narrow.at * (1 - stooping.at) * share);
    leanTrunk(frame, pose, pitch.at * share, roll.at * share);

    // ── its head, level where the body leans, looks where they look; one that sits looks about of itself ──
    const glance = sits && about.isLeft ? GLANCES[1] * Math.sin(Math.floor(clock / GLANCES[0]) * 2.4) : 0;
    headYaw.towards(clamp(angleDiff(way.yaw, yaw.at) * 0.8 + INTO * yaw.speed * forward + glance, -1.2, 1.2), 7, seconds);
    headPitch.towards(clamp(way.pitch * 0.55, -0.7, 0.45), 7, seconds);
    pose[POSE.headYaw] += headYaw.at;
    pose[POSE.headPitch] += (headPitch.at * (1 - 0.6 * stooping.at) + 0.5 * pitch.at) * share;
    pose[POSE.headRoll] += 0.22 * roll.at * share;

    bird.yaw = yaw.at;
    bird.roll = roll.at;
    bird.pitch = pitch.at;
    bird.x = offX.at;
    bird.y = offY.at;
    bird.z = offZ.at;
    bird.beating = beating.at;
    bird.hovering = hovering.at;
    bird.stooping = stooping.at;
    bird.braking = braking.at;
    return pose;
  }

  // Goes on with a rise, a coming into sight or a landing, over the pose of the flight.
  function goOn(seconds, about, way) {
    if (stage === 'flying') return;
    if (stage === 'landing') {
      const left = about.over / Math.max(2.5, -way.vy); // seconds till the ground
      if (left < (1 - gone) * landing) gone = Math.min(1, gone + seconds / landing);
      offY.set(lerp(from, frame.stands.y - under, sstep(0, 0.82, gone)));
      if (gone > 0) mixPoses(pose, landPose(frame, other, gone), sstep(0, 0.22, gone), pose);
      bird.standing = gone;
      return;
    }
    gone = Math.min(1, gone + seconds / (stage === 'rising' ? rising : JOIN));
    if (stage === 'rising') {
      const share = sstep(0.55, 1, gone);
      risePose(frame, other, gone);
      if (share < 1) mixPoses(other, pose, share, pose);
    }
    offY.set(-from * (1 - sstep(stage === 'rising' ? 0.1 : 0, 1, gone)));
    if (gone >= 1) stage = 'flying';
  }

  return bird;
}
