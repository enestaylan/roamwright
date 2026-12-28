/**
 * Asks ahead for the near bodies of the people about a place the eye is coming to, so that nobody there is drawn plain at first.
 *
 * @level place
 * @module
 */
import { headAtHalt } from '../../motion/herds/crowd-herd.js';
import { followRoutine } from '../../motion/crowds/crowd-routine.js';
import { LOOK_AHEAD, PRESS_FRONT } from './crowd-tiers.js';

/**
 * Makes the asking for a crowd updater (crowd-update.js), of whose options these are.
 * @param {object} options
 * @param {object[]} options.crowds - The crowds.
 * @param {object} options.batches - What draws them.
 * @param {object} options.here - The record a routine writes where its member is into.
 * @param {(crowd: object) => number} options.rangeOf - Metres to which a crowd is drawn now.
 * @param {(crowd: object) => boolean} options.isGateOpen - Whether a crowd is out at all.
 * @param {() => number} options.getTime - The clock, seconds.
 * @param {() => number} options.getCrowdQuality - The share of the people shown.
 * @param {() => boolean} options.getPressed - Whether who stands deep in a press is drawn in its packed forms.
 * @param {() => number} options.getDetailScale - How far out the finer bodies reach, as a share.
 * @returns {(land: string, x: number, z: number) => void} Orders the bodies of a land's people who are within `LOOK_AHEAD` of a point now.
 */
export function createLooksAhead({ crowds, batches, here, rangeOf, isGateOpen, getTime, getCrowdQuality, getPressed, getDetailScale }) {
  return function orderLooksAround(land, x, z) {
    const active = batches.batches,
      variants = active?.variants;
    if (!variants) return;
    const now = getTime(),
      crowdShare = getCrowdQuality();
    for (let group = 0; group < active.groupCount; group++) {
      const crowd = crowds[group];
      if (crowd.space !== land || crowd.beasts || Math.hypot(x - crowd.cx, z - crowd.cz) >= rangeOf(crowd) || !isGateOpen(crowd)) continue;
      const count = Math.ceil(crowd.list.length * crowdShare);
      for (let i = 0; i < count; i++) {
        const member = crowd.list[i],
          press = getPressed() ? member.press || crowd.press || 0 : 0,
          variant = variants[member.look];
        if (press >= 2) continue;
        const reach = press === 1 ? PRESS_FRONT : LOOK_AHEAD * Math.max(1, getDetailScale());
        if (
          variant &&
          !variant.lod &&
          followRoutine(member, now, here, headAtHalt) &&
          (here.x - x) ** 2 + (here.z - z) ** 2 < reach * reach
        )
          batches.orderLook(variant);
      }
    }
  };
}
