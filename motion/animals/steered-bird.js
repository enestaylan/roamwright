/**
 * A bird that somebody else steers, as a visitor who flies: open wings that lie on the air, turned the way they look. It is there to show what one is and how fast one goes, not to be watched:
 * it keeps its place, leans a little into a turn, and beats softly now and then while it climbs or goes along. Nothing in it jumps, whatever is asked.
 *
 * ```js
 * import { birdFrame } from 'roamwright/geometry/animals/bird-frame.js';
 * import { birdKind } from 'roamwright/geometry/animals/bird-breeds.js';
 *
 * const bird = createSteeredBird(birdFrame(birdKind('eagle')));
 * // each frame: which way its visitor goes and looks, and how much room there is
 * bird.update(1 / 60, { vx: 0, vy: 0, vz: -20, yaw: 0, pitch: 0 }, { room: 40 });
 * bird.pose; // for `poseBird`
 * ```
 *
 * @level part
 * @need a bird that follows whoever steers it, as a visitor in flight
 * @module
 */
import { angleDiff, clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { createSpring } from '../../math/numbers/spring.js';
import { wingbeat } from '../../geometry/animals/bird-kinds.js';
import { leanTrunk, narrowWings, trimForTurn } from './bird-air.js';
import { flapPose, glidePose, mixPoses } from './bird-gaits.js';
import { POSE } from './bird-pose.js';

/** How a steered bird flies unless told otherwise: seconds and radians; a `rate` is how quickly it follows, a second. */
export const STEERED_FLIGHT = Object.freeze({
  bank: 0.24, // the most it leans over, in a turn
  banks: 0.11, // of how fast it turns, radians a second
  bankRate: 3,
  tilt: 0.3, // the most its nose goes up and down, half as far as they look
  tiltRate: 3,
  nods: 0.2, // how far its nose hangs under where it looks: one behind it sees its back and wings, not their edge
  spread: 0.62, // how far its wings are open, 0 to 1
  beatPace: 0.8, // of its kind's wingbeat
  beatRate: 1.6,
  climbing: 0.55, // how hard it beats where it climbs, 0 to 1,
  going: 0.4, // and in the bouts of a level flight
  glide: [9, 16], // seconds between two such bouts
  bout: [1.2, 2], // and how long one is
});

const STROLLS = 3, // metres a second under which it does not beat of itself
  CLIMBS = [1.5, 6], // metres a second upwards at which it begins to beat, and beats as hard as it does
  DOWNSTROKE = 0.25; // of a beat: there its wings come down fastest

/**
 * @param {object} frame The bird's measures (`birdFrame`), its `kind` among them.
 * @param {Partial<typeof STEERED_FLIGHT> & { random?: () => number }} [options] Changes to {@link STEERED_FLIGHT}, and the chance its bouts are drawn by.
 * @returns {object} The bird: `pose`, for `poseBird`, about the middle of its shoulders; `yaw`, the way its nose points, as a visitor's (0 is -z, growing to the left); `roll`, over 0 where its left
 *   side is up; `beating`, 0 to 1, how hard; `strokes`, how many there have been; `update(seconds, way, about)`: `way` is `{ vx, vy, vz, yaw, pitch }`, `about` what is round it: `room` metres to
 *   the nearest thing, before which it draws its wings in; and `settle()`: it has been put somewhere else.
 */
export function createSteeredBird(frame, { random = Math.random, ...changes } = {}) {
  const how = { ...STEERED_FLIGHT, ...changes },
    { kind } = frame,
    beat = wingbeat(kind),
    pose = new Float32Array(POSE.count),
    other = new Float32Array(POSE.count),
    roll = createSpring(),
    pitch = createSpring(),
    beating = createSpring(),
    narrow = createSpring(),
    between = ([least, most]) => lerp(least, most, random());
  let phase = 0,
    glides = between(how.glide), // seconds left of this glide, under 0 of this bout of beats
    bout = 0,
    lastYaw = NaN;

  const bird = { frame, pose, yaw: 0, roll: 0, beating: 0, strokes: 0, update, settle: () => (lastYaw = NaN) };

  function update(seconds, { vx, vy, vz, yaw, pitch: looks }, { room }) {
    const turned = lastYaw === lastYaw && seconds > 0 ? angleDiff(yaw, lastYaw) / seconds : 0;
    lastYaw = yaw;
    roll.towards(clamp(-turned * how.banks, -how.bank, how.bank), how.bankRate, seconds);
    pitch.towards(clamp(looks * 0.5, -how.tilt, how.tilt) + how.nods, how.tiltRate, seconds);

    const goes = Math.hypot(vx, vz) > STROLLS;
    if (goes) glides -= seconds;
    if (glides < 0 && bout <= 0) bout = between(how.bout);
    if (bout > 0 && (bout -= seconds) <= 0) glides = between(how.glide);
    beating.towards(Math.max(how.climbing * sstep(CLIMBS[0], CLIMBS[1], vy), bout > 0 && goes ? how.going : 0), how.beatRate, seconds);
    narrow.towards(1 - sstep(kind.span * 0.3, kind.span * 0.62, room), 7, seconds);
    const before = phase;
    phase += seconds * beat * how.beatPace * sstep(0, 0.1, beating.at);
    if (before < DOWNSTROKE && phase >= DOWNSTROKE && beating.at > 0.15) bird.strokes++;
    phase %= 1;

    glidePose(frame, pose, how.spread);
    if (beating.at > 0.002) mixPoses(pose, flapPose(frame, other, phase), beating.at, pose);
    trimForTurn(pose, roll.at);
    narrowWings(pose, narrow.at);
    leanTrunk(frame, pose, pitch.at, roll.at);
    bird.yaw = yaw;
    bird.roll = roll.at;
    bird.beating = beating.at;
    return pose;
  }
  return bird;
}
