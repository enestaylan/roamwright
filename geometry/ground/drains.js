/**
 * What lies flush in paving: a drain with its slot along pale slabs, a round or a square cover of iron. Areas for `layGround`, laid over what is there.
 *
 * ```js
 * import { ironCover, slotDrain } from 'roamwright/geometry/ground/drains.js';
 * import { layGround } from 'roamwright/geometry/ground/laid-ground.js';
 *
 * const paving = { points: [[-20, 0], [-20, 12], [20, 12], [20, 0]], y: 0, surface: 'flags', colour: 0x9a948b };
 * layGround({ areas: [paving, ...slotDrain([[-20, 4], [20, 4]], { y: 0 }), ...ironCover(3, 8, { y: 0 })], rect: { x0: -24, z0: -4, x1: 24, z1: 16 } });
 * ```
 *
 * @level part
 * @need a drain across a square, a gully's cover or a manhole in paving
 * @module
 */
import { roundOutline } from './basin.js';

const LAID = 0.003, // metres the slot lies over its slabs, so that it is seen and nobody stumbles
  DARK = { slot: 0x141516, joint: 0x151515 }; // what one sees down a slot, and round a plate

/**
 * @param {number[][]} line `[x, z]` points along it. @param {object} o As areas take them, and:
 * @param {number} [o.y] How high it lies; on the ground if not said. @param {number} [o.width=0.42] Its slabs. @param {number} [o.slot=0.035] The slot.
 * @param {number} [o.colour=0xc9c6bc] Of the slabs. @param {string} [o.surface='concrete'] @param {number} [o.wear=0.6]
 * @returns {object[]} Areas, the slot after its slabs.
 */
export const slotDrain = (line, { y, width = 0.42, slot = 0.035, colour = 0xc9c6bc, surface = 'concrete', wear = 0.6, ...more } = {}) => [
  { ...more, line, width, y, surface, colour, wear },
  {
    ...more,
    line,
    width: slot,
    y: y === undefined ? undefined : y + LAID,
    ...(y === undefined && { rise: LAID }),
    surface: 'metal',
    colour: DARK.slot,
    wear: 0.9,
  },
];

/**
 * @param {number} x @param {number} z Its middle. @param {object} [o]
 * @param {number} [o.y] As a drain's. @param {number} [o.round=0.32] Its radius, or half its side. @param {boolean} [o.square=false] @param {number} [o.turn=0] Radians.
 * @param {number} [o.colour=0x4b4946] @param {number} [o.frame=0.05] The ring it lies in, metres; 0 for none. @param {number} [o.frameColour=0x7d7a72]
 * @returns {object[]} Areas: the frame, a dark joint and the plate.
 */
export function ironCover(
  x,
  z,
  { y, round = 0.32, square = false, turn = 0, colour = 0x4b4946, frame = 0.05, frameColour = 0x7d7a72, ...more } = {},
) {
  const outline = r =>
      square
        ? [0, 1, 2, 3].map(k => {
            const way = turn + (k + 0.5) * (Math.PI / 2);
            return [x + Math.sin(way) * r * Math.SQRT2, z + Math.cos(way) * r * Math.SQRT2];
          })
        : roundOutline(x, z, r, r, 24),
    layer = (r, tone, n, surface = 'metal') => ({
      ...more,
      ...{ points: outline(r), surface, colour: tone, wear: 0.8 },
      ...(y === undefined ? { rise: LAID * n } : { y: y + LAID * n }),
    });
  return [
    ...(frame ? [layer(round + frame, frameColour, 0, 'concrete')] : []),
    layer(round, DARK.joint, 1),
    layer(round - 0.012, colour, 1.6),
  ];
}
