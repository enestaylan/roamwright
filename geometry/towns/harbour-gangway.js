/**
 * Timber boarding ramps between a quay and a vessel.
 *
 * ```js
 * const frame = { world: (u, v) => [u, -v] },
 *   decks = []; // what one walks on, for the place's own
 * buildGangway(into, frame, decks, { x: 2, width: 2.1, profile: [[0, 2], [8, 4], [11, 3]], boards: [0.4, 0.3, 0.2], rail: [0.2, 0.2, 0.2] });
 * ```
 *
 * @level part
 * @need a gangway from a quay up to a ship, to walk over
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

/**
 * Lays one bare plank from a quay's edge down to the side of a craft moored along it: no rail, and no floor to walk on.
 *
 * ```js
 * layPlank(kit.wood, { along: 12, quay: 2.4, wide: 1.8, long: 7.6, colour: [0.1, 0.07, 0.05] });
 * ```
 *
 * @need a plank from a quay down to a ship's side
 * @param {object} wood - Timber builder in the harbour's local frame (+z seaward).
 * @param {{ along: number, quay: number, edge?: number, wide: number, long: number, colour: number[], thick?: number, drop?: number, pitch?: number }} plank -
 *   Its middle along the quay, the quay's height, how far seaward of the harbour's line the quay's edge stands (0), its width, length and
 *   thickness (0.14), all in metres; its linear colour; how far under the quay its middle lies (0.45 m) and how steeply it falls (0.18 rad).
 * @returns {void}
 */
export function layPlank(wood, { along, quay, edge = 0, wide, long, colour, thick = 0.14, drop = 0.45, pitch = 0.18 }) {
  wood.box(along, quay - drop, long / 2 + edge, wide, thick, long, colour, 0, pitch);
}
