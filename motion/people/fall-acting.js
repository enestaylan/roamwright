/**
 * What a body tries to do as it falls: catch its balance, reach for what it lost, tread the air, put its arms out before the
 * ground. Fills the aims of motion/people/body-fall.js from the moment of the fall, by rules and not by clips, so a short fall and a
 * long one each act as long as they last. No Three.js; angles in radians, times in seconds.
 *
 * ```js
 * const starts = Object.keys(FALL_STARTS);
 * ```
 *
 * @level part
 * @need a falling person who throws the arms out and tries to catch the balance
 * @module
 */
import { clamp, sstep } from '../../math/numbers/scalar.js';

/**
 * How a fall begins, by name.
 *
 * - `holds`: what keeps the body until it is past saving: `'feet'` at an edge, `'hands'` on a ledge, `'seat'` in a saddle, or nothing;
 * - `totter`: seconds from the cause to the feet letting go (from the loss of balance to the ground people take 0.7 to 1.2 s from
 *   standing: Hsiao and Robinovitch 1998); of a hold by the hands, seconds to the first hand's slipping;
 * - `life`: how much strength the body has left, 0 to 1, once the cause has struck;
 * - `turn`: radians a second it goes over by as it leaves, forward along its way;
 * - `most`: metres a second across at which it can leave (a pushed or stepping body leaves under about 2 m/s, a jumping one under
 *   2.7: Shaw and Hsu 1998, as Cross cites them; a throw is another's strength, and an estimate);
 * - `arcs`: sent to a place without a speed upward, it goes up as the least throw to there does.
 */
export const FALL_STARTS = Object.freeze({
  push: { holds: 'feet', totter: 0.5, life: 1, turn: 0, most: 2.2 },
  step: { holds: 'feet', totter: 0.75, life: 1, turn: 0, most: 1.4 },
  struck: { holds: 'feet', totter: 0.6, life: 0.22, turn: 0, most: 2.2 },
  faint: { holds: 'feet', totter: 0.8, life: 0.06, turn: 0, most: 1 },
  slip: { holds: 'hands', totter: 0.6, life: 1, turn: 0.4, most: 1 },
  saddle: { holds: 'seat', totter: 0.55, life: 0.1, turn: 0, most: 14 },
  crumble: { holds: null, totter: 0, life: 1, turn: 0.9, most: 1.6 },
  thrown: { holds: null, totter: 0, life: 1, turn: 2.2, most: 14, arcs: true },
  dropped: { holds: null, totter: 0, life: 0.8, turn: 0.7, most: 9 },
});

const WHEEL = 8.5, // radians a second the arms wheel to save a balance; quicker than that nobody turns them
  TREAD = 7.5, // and the legs tread the air
  SEEKS = 0.45, // seconds a hand goes on reaching for what it lost
  TIRES = 1.4, // seconds after which arms and legs are left to the air
  FOLDS = 0.45, // seconds in which knees that give way fold
  GIVES_WAY = 0.6, // and how much of the body's strength lets them down
  BRACES = 0.34; // seconds before the ground in which the arms come out to meet it

const mix = (a, b, k) => a + (b - a) * k;
function point(out, x, y, z, k) {
  out[0] = mix(out[0], x, k);
  out[1] = mix(out[1], y, k);
  out[2] = mix(out[2], z, k);
}

// Going down on the spot: thighs and shins fold under the weight, the trunk bows over them, the arms come out towards the ground
// it goes to and the head is kept from it, as far as there is strength for it.
function sink(aim, { t, ahead, side, seed }) {
  const folds = sstep(0, FOLDS, t),
    uneven = 0.25 * (seed - 0.5),
    back = Math.max(0, -ahead);
  aim.legs = GIVES_WAY;
  const lift = mix(0.4, 1.3, back) * folds, // forward it comes down on its knees, back it sits
    bends = mix(1.75, 2.1, back) * folds;
  point(aim.thighL, -0.12, -Math.cos(lift + uneven), Math.sin(lift + uneven), 1);
  point(aim.thighR, 0.12, -Math.cos(lift - uneven), Math.sin(lift - uneven), 1);
  aim.kneeL = 0.12 + bends * (1 + uneven);
  aim.kneeR = 0.12 + bends * (1 - uneven);
  aim.bow = 0.12 + 0.6 * back; // over its knees while it sinks: bowed, its seat would go back and its legs straighten
  aim.nod = back > 0.3 ? 0.5 : -0.35;
  const reach = sstep(0.1, 0.35, t);
  point(aim.armL, -0.35 - 0.4 * Math.max(0, -side), -0.75, 0.75 - 1.3 * back, reach);
  point(aim.armR, 0.35 + 0.4 * Math.max(0, side), -0.75, 0.75 - 1.3 * back, reach);
  aim.elbowL = aim.elbowR = 0.5;
}

// Astride and past holding on: the trunk sinks over the withers and to a side, the arms hang, the legs keep about the horse.
function slump(aim, { t }) {
  const gone = sstep(0, 0.3, t);
  point(aim.thighL, -0.62, -0.5, 0.6, 1);
  point(aim.thighR, 0.62, -0.5, 0.6, 1);
  aim.kneeL = aim.kneeR = 1.15;
  aim.legs = 0.6;
  aim.bow = 0.2 * gone;
  aim.nod = 0.5 * gone;
  point(aim.armL, -0.25, -0.9, 0.35, gone);
  point(aim.armR, 0.25, -0.9, 0.35, gone);
  aim.elbowL = aim.elbowR = 0.35;
}

/**
 * Fills a body's aims for this moment.
 * @param {object} aim - `newAim()`'s record of motion/people/body-fall.js.
 * @param {object} now
 * @param {'held'|'air'|'down'} now.phase - Still held at the edge, in the air, or on the ground.
 * @param {number} now.t - Seconds of that phase.
 * @param {number} now.seed - The figure's own draw, 0 to 1.
 * @param {number} now.ahead - The way it goes against its chest: 1 it falls forward, -1 back, 0 to a side.
 * @param {number} now.side - And how far to its right.
 * @param {number} now.left - Seconds before it meets the ground.
 * @param {number} now.face - How far its chest is turned to the ground: 1 face down, -1 on its back.
 * @param {number[]} now.lost - The way to what it held or stood on, in the world.
 * @param {boolean} now.hangs - Whether its hands hold it.
 * @param {number} now.sits - 1 for one who sits astride and slides off, 0 for everyone else.
 * @param {number} now.sinks - 1 for one who goes down on the spot, 0 at an edge.
 */
export function actFall(aim, now) {
  const { phase, t, seed, ahead, side, left, face } = now;
  const own = seed * 6.28,
    late = seed - 0.5;
  aim.hands = null;
  aim.arms = aim.legs = 1;
  if (phase === 'held' && now.hangs) {
    point(aim.thighL, -0.08, -1, 0.15 + 0.35 * Math.sin(TREAD * 0.6 * t + own), 1);
    point(aim.thighR, 0.08, -1, 0.15 - 0.35 * Math.sin(TREAD * 0.6 * t + own), 1);
    aim.kneeL = 0.5 + 0.3 * Math.sin(TREAD * 0.6 * t + own);
    aim.kneeR = 0.5 - 0.3 * Math.sin(TREAD * 0.6 * t + own);
    point(aim.armL, -0.15, 1, 0.25, 1);
    point(aim.armR, 0.15, 1, 0.25, 1);
    aim.elbowL = aim.elbowR = 0.35;
    aim.bow = 0.05;
    aim.nod = -0.3;
    return;
  }
  if (phase === 'held' && now.sinks) return sink(aim, now);
  if (phase === 'held' && now.sits) return slump(aim, now);
  if (phase === 'held') {
    // the arms wheel the way it falls, which turns the trunk back; the waist bends against it; a knee gives
    const on = sstep(0.05, 0.22, t),
      way = ahead < -0.2 ? -1 : 1,
      a = way * WHEEL * t + (way > 0 ? 1.2 : 2.2);
    point(aim.armL, -0.55 - 0.5 * Math.max(0, side), Math.cos(a + late), Math.sin(a + late) * 0.9, on);
    point(aim.armR, 0.55 - 0.5 * Math.min(0, side), Math.cos(a - 0.9), Math.sin(a - 0.9) * 0.9, on);
    aim.elbowL = 0.45 + 0.2 * Math.sin(a);
    aim.elbowR = 0.5 - 0.2 * Math.sin(a);
    aim.bow = -0.35 * ahead * sstep(0.1, 0.35, t) + 0.75 * Math.max(0, -ahead) * sstep(0.2, 0.5, t);
    aim.nod = 0.25 * ahead;
    point(aim.thighL, -0.06, -1, 0.05, 1);
    point(aim.thighR, 0.06, -1, 0.05, 1);
    aim.kneeL = aim.kneeR = 0.12;
    return;
  }
  if (phase === 'air') {
    const seeks = 1 - sstep(SEEKS * 0.6, SEEKS, t),
      works = 1 - 0.65 * sstep(TIRES * 0.6, TIRES * 1.4, t), // then they trail
      meets = 1 - sstep(BRACES * 0.4, BRACES, left),
      beat = TREAD * t + own;
    aim.arms = 0.75 * works;
    aim.legs = 0.7 * works;
    if (seeks > 0.3 && now.lost && left > BRACES) aim.hands = now.lost;
    point(aim.armL, -0.8, 0.35 * Math.sin(beat * 0.9) - 0.05, 0.55 + 0.35 * Math.cos(beat * 0.9), 1);
    point(aim.armR, 0.8, 0.35 * Math.sin(beat * 0.9 + 2.4) - 0.05, 0.55 + 0.35 * Math.cos(beat * 0.9 + 2.4), 1);
    aim.elbowL = 0.6 + 0.3 * Math.sin(beat * 0.8);
    aim.elbowR = 0.6 + 0.3 * Math.cos(beat * 0.8);
    point(aim.thighL, -0.2, -0.9, 0.3 + 0.45 * Math.sin(beat), 1);
    point(aim.thighR, 0.2, -0.9, 0.3 - 0.45 * Math.sin(beat), 1);
    aim.kneeL = 0.75 + 0.45 * Math.cos(beat);
    aim.kneeR = 0.75 - 0.45 * Math.cos(beat);
    aim.bow = 0.25;
    aim.nod = clamp(-0.35 * face, -0.35, 0.5); // it looks where it is going, or keeps its head from the ground
    if (meets > 0) {
      // arms before the face, or back and out; knees drawn up a little
      const front = face > -0.1 ? 1 : 0;
      point(aim.armL, -0.45, front ? 0.35 : -0.75, front ? 0.9 : 0.15, meets);
      point(aim.armR, 0.45, front ? 0.35 : -0.75, front ? 0.9 : 0.15, meets);
      aim.elbowL = aim.elbowR = mix(aim.elbowL, front ? 0.55 : 0.4, meets);
      aim.arms = aim.legs = mix(aim.arms, 1, meets);
      aim.bow = mix(aim.bow, front ? 0.05 : 0.45, meets);
      aim.nod = mix(aim.nod, front ? -0.4 : 0.5, meets);
    }
    return;
  }
  // down: what strength is left draws the body in a little on the side it lies on; legs lie as they fell
  aim.legs = 0.3;
  point(aim.armL, -0.5, -0.35, 0.65, 1);
  point(aim.armR, 0.5, -0.35, 0.65, 1);
  aim.elbowL = 1.1;
  aim.elbowR = 0.8;
  point(aim.thighL, -0.12, -0.9, 0.35 + 0.2 * late, 1);
  point(aim.thighR, 0.12, -0.9, 0.35 - 0.2 * late, 1);
  aim.kneeL = 0.8 + 0.5 * late;
  aim.kneeR = 0.6 - 0.5 * late;
  aim.bow = 0.25;
  aim.nod = 0.1;
}
