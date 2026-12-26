/**
 * Timber boarding ramps between a quay and a vessel.
 *
 * @level part
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { addRampDeck } from '../ground/ramp-deck.js';

/**
 * Lay a railed gangway across a berth, with a walkable floor following the boards over each change of slope.
 * @param {object} wood - Timber builder in the harbour's local frame (+z seaward).
 * @param {object} frame - Port frame with world(along, inland).
 * @param {object[]} decks - World floor records to append to.
 * @param {{ x: number, width: number, profile: [number,number][], boards: number[], rail: number[], railHeight?: number, railSize?: number }} spec - Alongshore
 * centre and width in metres, [seaward distance, top elevation] stations in increasing distance, and linear timber colours.
 */
export function buildGangway(wood, frame, decks, { x, width, profile, boards, rail, railHeight = 0.78, railSize = 0.08 }) {
  const planks = Math.max(1, Math.round(width / 0.3));
  for (let i = 1; i < profile.length; i++) {
    const [from, low] = profile[i - 1];
    const [to, end] = profile[i];
    const rise = end - low;
    const run = to - from;
    const span = Math.hypot(run, rise);
    const pitch = -Math.atan2(rise, run);
    const mid = (from + to) / 2;
    const y = (low + end) / 2;
    const thick = 0.12;
    for (let j = 0; j < planks; j++) {
      const along = x + width * ((j + 0.5) / planks - 0.5);
      wood.box(
        along,
        y - thick * Math.cos(pitch),
        mid - thick * Math.sin(pitch),
        width / planks - 0.006,
        thick,
        span,
        dim(boards, 0.91 + 0.04 * ((j * 3) % 5)),
        0,
        pitch,
      );
    }
    // World-to-deck projection can round a shared board end just outside both ramps.
    addRampDeck(decks, frame.world, { u0: x, v0: -from, u1: x, v1: -to, y0: low, y1: end, width, endOverlap: 1e-9 });
    const bays = Math.max(1, Math.ceil(run / 2.8));
    for (const side of [-1, 1]) {
      const edge = x + side * (width / 2 - 0.05);
      wood.box(edge, y + (railHeight - railSize / 2), mid, railSize, railSize, span, rail, 0, pitch);
      for (let post = i === 1 ? 0 : 1; post <= bays; post++) {
        const t = post / bays;
        wood.box(edge, low + rise * t, from + run * t, 0.09, railHeight, 0.09, rail);
      }
    }
  }
}
