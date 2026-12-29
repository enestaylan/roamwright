/**
 * A preset that a page suggests and never takes by itself: which one, on what device, and what its frames must have shown.
 *
 * ```js
 * const offer = offerFor({ kind: 'desktop', handheld: false }); // its `level`; null on a phone, which is offered nothing
 * ```
 *
 * @level part
 * @need to suggest a finer picture to a visitor whose device could draw it, and not take it unasked
 * @module
 */
import { BY_HAND } from './quality-store.js';

const OFFER_SHARE = 0.6, // of a frame, that the highest preset may take where one that holds nothing back is suggested
  OFFER_FRAMES = 40, // timed frames of the highest preset, none of a second that missed the target, before one taken by hand only is suggested
  QUICKEST = 0.1; // the share of them that tells what a frame costs a card at its full clock

/**
 * What a page may suggest and never take by itself, for `createQualityFit`'s `offers`: on a desktop the level that holds nothing back, on
 * a phone or a tablet nothing, whatever its frames show.
 *
 * @param {import('./device.js').Device} device What the page is on.
 * @param {{ level?: string, share?: number }} [options] The level, and the share of a frame the highest preset of Automatic may take, by
 *   both the card and the script, in the quickest tenth of the frames timed.
 * @returns {{ level: string, share: number } | null}
 */
export const offerFor = (device, { level = BY_HAND.at(-1), share = OFFER_SHARE } = {}) =>
  device.kind === 'desktop' && !device.handheld ? { level, share } : null;

/**
 * Weighs, at each verdict on the highest preset drawn whole, whether the device has room for the one that is only suggested.
 *
 * @param {object} options
 * @param {object} options.fit What the fit keeps (`createQualityFit`): `ample` and `offered` are written.
 * @param {{ level: string, share: number } | null} options.offers What may be suggested ({@link offerFor}).
 * @param {object} options.store Where the offer is kept.
 * @param {number} options.frameMs Milliseconds a frame may take.
 * @param {number} options.slowFps Fewer frames than this shown in a second miss the target.
 * @param {() => void} options.tell Called when the suggestion changes.
 * @returns {(costs: number[], isLate: boolean, fps: number) => void} Given what the timed frames cost in milliseconds, whether they were too
 *   slow, and how many were shown a second.
 */
export function createOfferScale({ fit, offers, store, frameMs, slowFps, tell }) {
  // Whether the device has room for the preset that is only suggested: seen on the highest preset alone, drawn whole. Frames that miss
  // the target there take the word back.
  return function weighOffer(costs, isLate, fps) {
    if (!offers) return;
    if (isLate) fit.ample = [];
    else if (fps >= slowFps) fit.ample = [...fit.ample, ...costs].slice(-OFFER_FRAMES);
    const quickest = fit.ample.length < OFFER_FRAMES ? Infinity : [...fit.ample].sort((a, b) => a - b)[OFFER_FRAMES * QUICKEST],
      has = !isLate && (fit.offered || quickest < frameMs * offers.share);
    if (has === fit.offered) return;
    store.keepOffer?.(has ? offers.level : null);
    if (has && store.keptOffer?.() === null) return; // a page was lost with it lately
    fit.offered = has;
    tell(); // only the suggestion shown beside it changes
  };
}
