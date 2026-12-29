/**
 * The face of one of a crowd seen from near by: the blink, the eyes that go to what is looked at before the head does and rest on
 * one point of it after another, and the mouth of whoever's turn it is to speak (crowd-idle.js). All from the clock and the
 * figure's own phase `ph`, so that nothing is kept between frames. Plain numbers.
 *
 * ```js
 * const shut = blinkOf({ ph: 0.7 }, seconds);
 * ```
 *
 * @level part
 * @need people of a crowd who blink and look at who talks to them
 * @module
 */

import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { beatAt } from '../people/crowd-idle.js';
import { sampleSpeechCadence } from '../people/speech-cadence.js';
import { drawOf } from '../bodies/wander.js';

const BLINK = { every: 4.3, at: 3.8, half: 0.12, kept: 0.05 }, // seconds; `kept`: how long before and after its middle the eyes stay shut in one that was asked for
  EYES = { aside: 0.42, up: 0.3, hold: [0.7, 1.5], jump: 0.05, wander: 0.14, dip: 0.05 }, // radians, seconds
  DOWN = { phone: 0.3, cycle: 0.04 }, // how far down the eyes go to what the hands are at
  LIDS_FOLLOW = 0.45, // of how far the eyes go down
  JAW = 0.1, // radians at a full vowel
  LIPS = { wide: 0.0034, round: 0.0026, purse: 0.003 }, // metres
  BROWS = 0.0035,
  // A face at rest: how high a mouth's corners stand, by person and with whom they talk, how uneven both sides are, metres, and a brow that
  // goes up for a moment now and then.
  REST = { corners: [-0.0002, 0.0018], friendly: 0.0012, uneven: 0.0009, flick: 0.0022, every: 7, within: 0.3 };

/** @returns {CrowdFace} A record for `crowdFaceAt` to fill. */
export const crowdFace = () => ({ lids: 0, eyeYaw: 0, eyePitch: 0, jaw: 0, wide: 0, purse: 0, brows: 0, corners: 0, uneven: 0 });

/**
 * How far somebody's lids are shut in a blink: now and then by their own clock, and in one that was asked for (`blinkNow`).
 * @param {{ ph: number, blinks?: number }} figure Of a crowd. `ph` is the figure’s own phase in seconds.
 * @param {number} t Clock seconds.
 * @returns {number} 0 to 1.
 */
export function blinkOf({ ph, blinks = -1 }, t) {
  const own = 1 - Math.abs(((t + ph) % BLINK.every) - BLINK.at) / BLINK.half,
    asked = 1 - (Math.abs(t - blinks) - BLINK.kept) / BLINK.half;
  return Math.min(1, Math.max(0, own, blinks < 0 ? 0 : asked));
}

/**
 * Has somebody blink now.
 * @param {{ blinks?: number }} figure Of a crowd: gets `blinks`, the clock's time at the middle of it.
 * @param {number} t Clock seconds.
 * @returns {number} That time, from which on the eyes are shut for a moment.
 */
export const blinkNow = (figure, t) => (figure.blinks = t + BLINK.half + BLINK.kept / 2);

const _cadence = { jawOpen: 0, lipWidth: 0, lipRound: 0, browStress: 0, headNod: 0, speaking: 0 };

// Where the eyes rest: at one point, then in a jump at the next.
function resting(t, ph, salt) {
  const long = EYES.hold[0] + EYES.hold[1] * drawOf(ph, 1.7),
    u = t / long + ph * 1.31,
    n = Math.floor(u),
    now = drawOf(n, ph + salt) - 0.5,
    was = drawOf(n - 1, ph + salt) - 0.5;
  return was + (now - was) * sstep(0, EYES.jump, (u - n) * long);
}

/**
 * @typedef {object} CrowdFace
 * @property {number} lids How far the lids are shut, 0 to 1.
 * @property {number} eyeYaw How far the eyes are turned in the head, radians: positive is to the figure's left as the world has it,
 * @property {number} eyePitch and positive is down.
 * @property {number} jaw How far it is open, radians.
 * @property {number} wide How far the mouth's corners go out, and how far they are pursed forward, metres.
 * @property {number} purse
 * @property {number} brows How far they are raised, metres.
 * @property {number} corners How far the mouth's corners are lifted, metres,
 * @property {number} uneven and how much more on the right, where the brow stands so much lower.
 */

/**
 * The face of a figure at clock t.
 * @param {{ ph: number, blinks?: number, talk?: object, heed?: number, heedYaw?: number, gaze?: object }} figure
 * @param {number} t Clock seconds.
 * @param {object} seen How they are seen.
 * @param {string} [seen.focus] What they are at: `calls` for one who speaks into a telephone.
 * @param {number} [seen.yaw=0] How far the head is turned from where the body faces, in the sense of `heedYaw`.
 * @param {number} [seen.rest=0] The share the lids are drawn down at rest.
 * @param {CrowdFace} out Filled and returned.
 * @returns {CrowdFace}
 */
export function crowdFaceAt(figure, t, { focus, yaw = 0, rest = 0 }, out) {
  const own = figure.ph,
    // what somebody looks at for a reason of their own comes before who goes by (street-gaze.js)
    looks = figure.gaze?.heed > (figure.heed ?? 0) ? figure.gaze : null,
    heed = looks ? looks.heed : figure.heed > 0 ? figure.heed : 0,
    down = DOWN[focus] ?? 0,
    kept = down > 0.1 ? 0.35 : 1; // eyes that read do not wander about
  out.eyeYaw = clamp(
    EYES.wander * 2 * resting(t, own, 3.1) * (1 - heed) * kept + heed * ((looks ? looks.yaw : (figure.heedYaw ?? 0)) - yaw),
    -EYES.aside,
    EYES.aside,
  );
  out.eyePitch = clamp(down + EYES.dip * (1 + resting(t, own, 7.7)) * (1 - heed), -EYES.up, EYES.up);
  out.lids = Math.max(blinkOf(figure, t), clamp(rest + LIDS_FOLLOW * out.eyePitch, 0, 1));
  out.jaw = out.wide = out.purse = 0;
  out.uneven = REST.uneven * 2 * (drawOf(own, 11.3) - 0.5);
  out.corners = lerp(...REST.corners, drawOf(own, 9.1)) + (focus === 'talk' ? REST.friendly : 0);
  const u = t / REST.every + own * 0.77,
    raised = (u - Math.floor(u)) * REST.every;
  out.brows = drawOf(Math.floor(u), own + 2.9) < REST.within ? REST.flick * sstep(0, 0.18, raised) * sstep(1.3, 0.7, raised) : 0;
  if (focus !== 'talk' && focus !== 'calls') return out;
  const { spoken, since, share } = beatAt(figure, t);
  if (!spoken) return out;
  const speech = sstep(0, 0.2, since) * sstep(1, 0.86, share);
  sampleSpeechCadence(t, drawOf(own, 5.3), null, _cadence);
  out.jaw = speech * JAW * _cadence.jawOpen;
  out.wide = speech * (LIPS.wide * _cadence.lipWidth - LIPS.round * _cadence.lipRound);
  out.purse = speech * LIPS.purse * _cadence.lipRound;
  out.brows += speech * BROWS * _cadence.browStress;
  return out;
}
