/**
 * The market’s north return on 1598. The closed bays in the side view are modelled as a pair opening into the store.
 *
 * @module
 */
import { street } from './meteksan-front.js';

const north = Math.PI,
  sheet = street.bands[0].colour,
  base = { high: 0.14, out: 0.036, surface: 'metal', colour: 0x414551 },
  end = { base, margin: 0.32, wall: street.wall, bands: street.bands },
  ribbed = { thing: 'slatPanel', y: 0.14, high: 2.91, broad: 0.18, gap: 0.008, deep: 0.012, metal: street.wall.colour, board: 0x949494 };

/** One crossing, two braced steel leaves. The stock trolleys stand clear of the opening arc. */
export const yardDoor = {
  at: [-8.45, -19],
  wide: 5.5,
  high: 2.82,
  leaves: 2,
  name: 'yard',
  look: {
    of: 'iron',
    color: 0xd9dcd9,
    panes: [1, 1],
    fill: 'panel',
    thick: 0.084,
    bracing: { broad: 0.105, pitch: 0.105, color: 0xf9f9ef },
    stile: 0.075,
    foot: 0.075,
    handle: 'bow',
  },
};

/** The display turns the corner. The stockroom has a narrow recessed light at the far end. */
export const yardFronts = [
  { ...end, near: [-1, -16.7], windows: { ...street.windows, at: [1.32], width: 1.91 } },
  { ...end, near: [-2.65, -18] },
  { ...end, near: [-7, -19], louvres: { low: 3.08, high: 4.4, out: 0.202, deep: 0.052, thick: 0.064, every: 0.103, colour: sheet } },
  { ...end, near: [-11.8, -18], windows: { ...street.windows, at: [0.74], width: 0.46, sunk: 0.2 } },
  { ...end, near: [-14, -16.7] },
];

/** The corner pipe turns out over the paving under the flashing. */
export const yardFittings = [
  { ...ribbed, wide: 3.79, places: [[-13.7, -16.702, north]] },
  { ...ribbed, wide: 2.42, places: [[-3.89, -19.002, north]] },
  { ...ribbed, wide: 2.29, places: [[-2.648, -17.85, Math.PI / 2]] },
  { thing: 'drainpipe', high: 3.06, off: 0.06, reach: 0.04, color: 0xf3f3ea, places: [[-11.54, -19, north]] },
];
