/**
 * Where a biped's foot goes in a frame: planted it stays on its spot of the ground, in the air it swings as people's feet were
 * measured to (human-gait.js), turning on the spot it steps round, and standing it steps home once the weight is off it.
 * `actor.feet` is what an actor keeps of its feet (biped-stride.js).
 *
 * ```js
 * const foot = footNow(0); // what the left one goes by
 * ```
 *
 * @level matter
 * @need a foot that stays on its spot and turns only as it is lifted
 * @module
 */
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { TURN_DUTY } from './biped-foot-phase.js';

const STANCE_REACH = 0.75, // figure units a planted foot is left behind or ahead of the hips at most: past it the leg drags it
  SETTLE_RATE = 8, // a foot left far out steps home the quicker for it: the share of the way left that it goes in a second
  SETTLE_RISE = 0.2, // and the higher: metres for each metre it is out
  CLEAR = 0.014, // metres off the ground at which a foot stepping home goes as fast as it may
  LEAST_WAY = 0.7, // the least share of its height that a foot with a short way to go is lifted by
  LIFTS = 60; // a second, how closely a swinging foot keeps to the height its stride gives it
/** Figure units a standing foot is out of its place before it steps back there: less is a stander's shifting. */
export const SETTLE_FROM = 0.045;

/**
 * What a biped keeps of its feet (`actor.feet`), standing. By twos, the left one first: where each is forward of the middle
 * (0..1), where it left the ground (2..3), how high it is (4..5), its sole's pitch in the stride (6..7) and that of the ground it
 * stands on (8..9); the roll of both (10) and the ground each goes by, metres (11..12); a stair's blend, tread and memory
 * (13..15); a turn's phase and whether one is on (16..17); how far each is to the side, now (18..19) and as it left (20..21); how
 * far through its swing it is, 0 while it is planted (22..23); where the weight is and how fast it goes (24..25); how far each
 * sole is pitched beyond its stride (26..27); how far its toes have come up over their tips (28..29); and how far on it is set
 * down for a step's edge (30..31).
 * @param {number} left - Where the left foot stands, figure units forward of the middle.
 * @param {number} right - And the right.
 * @param {number} rests - The leg the weight is on: 1 the left, -1 the right.
 * @returns {number[]}
 */
export function newFeet(left, right, rests) {
  const feet = new Array(32).fill(0);
  feet[0] = feet[2] = left;
  feet[1] = feet[3] = right;
  feet[11] = feet[12] = NaN;
  feet[14] = 0.3;
  feet[24] = -rests;
  return feet;
}

/**
 * What both feet of a frame go by (biped-stride.js fills it).
 *
 * @returns {object} A new record.
 */
export const footWay = () => ({
  gone: 0, // the share of a stride gone in this frame, none for a stander
  back: false, // stepping backwards, the swing runs the other way round
  landing: 0, // where a foot will come down, forward of the middle
  onward: 0, // the way the body goes: 1 forward, -1 back, 0 neither
  whole: 0, // how far a foot swings in a whole stride of this length, from the body
  lift: 0, // how much of the measured swing's height the foot has
  over: 0, // and what is added to it: a side step's, a slope's
  turnGo: 0, // how far the body turns on the spot, and how high its feet step for it
  pivotLift: 0,
  settleSpeed: 1.5,
  settleLift: 0.05,
  dt: 0,
});

/**
 * What one foot of a frame goes by (biped-stride.js fills it).
 *
 * @param {0 | 1} i The left foot or the right.
 * @returns {object} A new record.
 */
export const footNow = i => ({
  i,
  share: 0, // its share of its stride: up to `duty` it stands, past it, it swings
  duty: 0.6,
  stance: 0, // where the pose wants it, forward of the middle
  maySettle: false, // whether it may step there, the body standing still
  turn: -1, // its share of the step it takes to turn in place, under 0 for no turn
  pivot: 0, // and where that step takes it
});

/**
 * The spots the feet stood on a frame ago, seen from the body as it has moved `ahead` and `aside` (to its left is more) and
 * turned since: what a planted foot keeps to. Forward (left, right), then to the side, into `held`.
 *
 * @param {object} actor The figure: its feet and its hips' breadth.
 */
export function holdFeet(held, actor, ahead, aside, turned) {
  const feet = actor.feet,
    cosTurned = Math.cos(turned),
    sinTurned = Math.sin(turned);
  for (let i = 0; i < 2; i++) {
    const hip = i ? actor.lx : -actor.lx,
      x = hip + feet[18 + i],
      z = feet[i];
    held[i] = clamp(x * sinTurned + z * cosTurned - ahead, -STANCE_REACH, STANCE_REACH);
    held[2 + i] = x * cosTurned - z * sinTurned - aside - hip;
  }
}

/**
 * How far a standing foot is out of its place.
 *
 * @param {ArrayLike<number>} feet What the figure keeps of its feet.
 * @param {0 | 1} i The left foot or the right.
 * @param {number} stance How far forward it would stand, metres.
 */
export const outOfPlace = (feet, i, stance) => Math.max(Math.abs(stance - feet[i]), Math.abs(feet[18 + i]));

/**
 * One foot at its share of its stride, kept in actor.feet as how far forward of the middle it is and how
 * high. Striding, a foot on the ground stays where it was set down, so it is carried back as the body goes forward, and a foot in
 * the air swings from where it left the ground to where it will land. Turning in place, the feet take turns to step (`turn` of
 * the turn's own stride, to `pivot`). Standing still, a foot that is not where the pose wants it (`stance`) steps there, when
 * it `maySettle`.
 *
 * @param {ArrayLike<number>} held Where the planted spots are now, seen from the body ({@link holdFeet}).
 * @param {object} human The figure's gait (`createHumanStride`).
 * @param {object} way What both feet go by ({@link footWay}).
 * @param {object} foot The foot ({@link footNow}).
 */
export function moveFoot(feet, held, human, way, foot) {
  const { gone, dt } = way,
    { i, share: u, duty, turn } = foot;
  let air = 0;
  if (gone > 0) {
    if (u < duty) {
      feet[i] = held[i];
      feet[i + 2] = feet[i];
    } else {
      if (feet[i + 2] === feet[i]) feet[i + 2] = lerp(held[i], feet[i], Math.min(1, (u - duty) / gone)); // it lifts from where the body has left it
      const s = (u - duty) / (1 - duty),
        swung = lerp(feet[i + 2], way.landing, way.back ? 1 - human.way(1 - s) : human.way(s));
      // as the body slows the step it was taking grows shorter: the foot comes down where it has got to, never dragged back
      feet[i] = way.onward > 0 ? Math.max(swung, held[i]) : way.onward < 0 ? Math.min(swung, held[i]) : swung;
      // a foot that has less far to go than in a whole stride, as in the first steps from a stand, is not lifted as high: the knee would fold
      // under a body that is not over it yet
      const goes = way.whole > 0 ? clamp(Math.abs(way.landing - feet[i + 2]) / way.whole, LEAST_WAY, 1) : 1;
      air = human.air(way.back ? 1 - s : s) * way.lift * goes + way.over * Math.sin(Math.PI * s);
    }
  } else if (way.turnGo > 0.02) {
    if (turn < TURN_DUTY) {
      feet[i] = held[i];
      feet[i + 2] = feet[i];
    } else {
      const s = (turn - TURN_DUTY) / (1 - TURN_DUTY);
      feet[i] = lerp(feet[i + 2], foot.pivot, s * s * (3 - 2 * s));
      air = way.pivotLift * Math.sin(Math.PI * Math.pow(s, 0.82));
    }
  } else {
    feet[i] = held[i];
    feet[18 + i] = held[2 + i];
    const off = foot.stance - feet[i],
      side = feet[18 + i],
      far = Math.max(Math.abs(off), Math.abs(side));
    if (foot.maySettle && (feet[i + 4] > 1e-4 || far > SETTLE_FROM)) {
      // it goes no faster over the ground than it is off it: a foot that set off before it had left the ground would slide
      const limit =
        Math.max(way.settleSpeed, far * SETTLE_RATE) * dt * (far > SETTLE_FROM / 2 ? Math.min(1, (feet[i + 4] / CLEAR) ** 2) : 1);
      feet[i] += clamp(off, -limit, limit);
      feet[18 + i] -= clamp(side, -limit, limit);
      air = Math.min(Math.max(way.settleLift, far * SETTLE_RISE), far * 0.45);
    }
    feet[20 + i] = feet[18 + i];
    feet[i + 2] = feet[i];
  }
  feet[i + 4] += (air - feet[i + 4]) * Math.min(1, dt * (gone > 0 ? LIFTS : 22));
  // striding, a foot comes down on time: eased, it would land a tenth of a step late and slide that far over the ground
  if ((gone > 0 && air < feet[i + 4]) || (way.turnGo > 0.02 && air > feet[i + 4])) feet[i + 4] = air;
}
