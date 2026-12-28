/**
 * Where people of a street turn their heads for a reason of their own: up and down the road before they step onto it, over the goods in a window,
 * to whoever walks beside them. Each keeps one record, `gaze`, which is led there without a jerk; the crowd lays it over what else they look at
 * (rendering/people/crowd-minding.js).
 *
 * @level place
 * @module
 */
import { drawOf } from '../bodies/wander.js';

/** Radians, seconds and shares. */
export const GAZE = Object.freeze({
  road: 1.15, // how far round one looks for what comes along the road,
  each: 0.55, //   for how long each way: first to where it comes from on the near side, then the other, and back
  crossing: 0.75, // how far as one goes over
  goods: [0.55, 2.2], // how far to either side of a window one looks, and for how long at one thing
  down: 0.16, // the most one looks down on what lies there
  friend: [0.95, 5.5, 0.3], // how far round to whoever goes beside, how often it is asked whether one does, and the share of times
  ease: 7, // how fast a head follows, a second
});

/** @returns {{ heed: number, yaw: number, pitch: number }} A record for one: how much they look so, 0 to 1, and which way from where they face. */
export const createGaze = () => ({ heed: 0, yaw: 0, pitch: 0 });

/**
 * Leads a head round to where it is to look, without a jerk.
 *
 * @param {object} gaze One's record.
 * @param {number} heed How much they look so, 0 to 1: at 0 the head comes back.
 * @param {number} yaw Radians round from where they face, to their left. @param {number} pitch And down; up is less than 0.
 * @param {number} dt Seconds since the last step.
 */
export function leadGaze(gaze, heed, yaw, pitch, dt) {
  const share = 1 - Math.exp(-GAZE.ease * dt);
  // a head that begins to turn turns from where it is
  if (gaze.heed < 0.02) gaze.yaw = gaze.pitch = 0;
  gaze.heed += (heed - gaze.heed) * share;
  if (!heed) return;
  gaze.yaw += (yaw - gaze.yaw) * share;
  gaze.pitch += (pitch - gaze.pitch) * share;
}

/** How long one looks up and down a road at least before stepping onto it, seconds. */
export const LOOKS_FOR = 3 * GAZE.each;

/**
 * Up and down the road, again and again as one waits at its edge.
 *
 * @param {object} gaze One's record.
 * @param {number} since Seconds they have stood there.
 * @param {number} dt Seconds since the last step.
 */
export function lookAlongRoad(gaze, since, dt) {
  const round = since % (10 * GAZE.each);
  // (what comes on the near side comes from the left where one drives on the right)
  const way = round < GAZE.each ? 1 : round < 2 * GAZE.each ? -1 : round < 3 * GAZE.each ? 1 : 0;
  leadGaze(gaze, way ? 1 : 0, way * GAZE.road, 0, dt);
}

/**
 * To the side cars come from as one goes over.
 *
 * @param {object} gaze One's record.
 * @param {number} over How far over they are, 0 to 1.
 * @param {number} dt Seconds since the last step.
 */
export const lookCrossing = (gaze, over, dt) => leadGaze(gaze, over < 0.85 ? 0.8 : 0, over < 0.42 ? GAZE.crossing : -GAZE.crossing, 0, dt);

/**
 * From one thing to another in a window.
 *
 * @param {object} gaze One's record.
 * @param {number} seconds The clock.
 * @param {number} own What tells them from others.
 * @param {number} dt Seconds since the last step.
 */
export function lookAtGoods(gaze, seconds, own, dt) {
  const [far, stay] = GAZE.goods,
    slot = Math.floor(seconds / (stay * (0.7 + 0.6 * drawOf(own, 1.3))) + own);
  leadGaze(gaze, 0.9, (drawOf(slot, own) * 2 - 1) * far, drawOf(slot, own + 4.1) * GAZE.down, dt);
}

/**
 * To whoever goes beside, now and then; else ahead.
 *
 * @param {object} gaze One's record.
 * @param {number} side 1 for one on their left, -1 on their right, 0 for nobody.
 * @param {number} seconds The clock.
 * @param {number} own What tells them from others.
 * @param {number} dt Seconds since the last step.
 */
export function lookBeside(gaze, side, seconds, own, dt) {
  const [far, every, often] = GAZE.friend,
    at = seconds / every + own * 0.37,
    looks = side && drawOf(Math.floor(at), own) < often && at % 1 < 0.5;
  leadGaze(gaze, looks ? 0.9 : 0, side * far, 0.03, dt);
}
