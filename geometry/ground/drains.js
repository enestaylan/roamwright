/**
 * What lies flush in paving: a drain with its slot along pale slabs, a round or a square cover of iron. Areas for `layGround`, laid over what is there.
 *
 * ```js
 * import { ironCover, kerbIron, slotDrain } from 'roamwright/geometry/ground/drains.js';
 * import { layGround } from 'roamwright/geometry/ground/laid-ground.js';
 *
 * const paving = { points: [[-20, 0], [-20, 12], [20, 12], [20, 0]], y: 0, surface: 'flags', colour: 0x9a948b };
 * const road = { line: [[-24, -2], [24, -2]], width: 6, surface: 'asphalt', colour: 0x55565a };
 * layGround({ areas: [paving, road, ...kerbIron(road), ...slotDrain([[-20, 4], [20, 4]], { y: 0 }), ...ironCover(3, 8, { y: 0 })], rect: { x0: -24, z0: -8, x1: 24, z1: 16 } });
 * ```
 *
 * @level part
 * @need a drain across a square, a gully by a kerb, a gully's cover or a manhole in paving or a road
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { roundOutline } from './basin.js';

const LAID = 0.003, // metres the slot lies over its slabs, so that it is seen and nobody stumbles
  DARK = { slot: 0x141516, joint: 0x151515 }; // what one sees down a slot, and round a plate

/**
 * @param {number[][]} line `[x, z]` points along it. @param {object} o As areas take them, and:
 * @param {number} [o.y] How high it lies; on the ground if not said. @param {number} [o.width=0.42] Its slabs. @param {number} [o.slot=0.035] The slot.
 * @param {number} [o.colour=0xc9c6bc] Of the slabs. @param {string} [o.surface='concrete'] @param {number} [o.wear=0.6]
 * @param {boolean} [o.transverse=false] Cast covers with short slots across them instead of a continuous slot. Width in metres, 0.01 to 2.55.
 * @returns {object[]} Areas, the slot after its slabs or one strip of slotted covers.
 */
export function slotDrain(
  line,
  { y, width = 0.42, slot = 0.035, colour = 0xc9c6bc, surface = 'concrete', wear = 0.6, transverse = false, ...more } = {},
) {
  if (transverse) {
    if (!(width >= 0.01 && width <= 2.55)) throw new RangeError('The width of a drain cover must fit in one byte of centimetres');
    return [{ ...more, line, width, y, surface: 'drain', colour, wear, follows: true, seed: Math.round(width * 100) }];
  }
  return [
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
}

/**
 * @param {number} x @param {number} z Its middle. @param {object} [o]
 * @param {number} [o.y] As a drain's. @param {number} [o.rise=0] How much higher than the land it lies where it has no `y`: a road's own. @param {number} [o.round=0.32] Its radius, or half its side. @param {boolean} [o.square=false] @param {number} [o.turn=0] Radians.
 * @param {number} [o.colour=0x4b4946] @param {number} [o.frame=0.05] The ring it lies in, metres; 0 for none. @param {number} [o.frameColour=0x7d7a72]
 * @returns {object[]} Areas: the frame, a dark joint and the plate.
 */
export function ironCover(
  x,
  z,
  { y, rise = 0, round = 0.32, square = false, turn = 0, colour = 0x4b4946, frame = 0.05, frameColour = 0x7d7a72, ...more } = {},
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
      ...(y === undefined ? { rise: rise + LAID * n } : { y: y + LAID * n }),
    });
  return [
    ...(frame ? [layer(round + frame, frameColour, 0, 'concrete')] : []),
    layer(round, DARK.joint, 1),
    layer(round - 0.012, colour, 1.6),
  ];
}

/**
 * The iron of a road: a gully's grating at the kerb every so many metres, by turns on one side and the other, and now and then a round cover in a lane.
 *
 * @param {object} road @param {number[][]} road.line @param {number} road.width Metres.
 * @param {object} [o]
 * @param {number} [o.every=24] Metres from one gully to the next. @param {number} [o.covers=0.45] How likely there is a round cover between two, 0 to 1.
 * @param {number} [o.rise=0] As an iron cover's. @param {number} [o.seed=0]
 * @param {(x: number, z: number) => boolean} [o.isOpen] Whether it may lie there: not in the middle of a crossing.
 * @returns {object[]} Areas, over the road's own.
 */
export function kerbIron({ line, width }, { every = 24, covers = 0.45, rise = 0, seed = 0, isOpen = () => true } = {}) {
  const random = mulberry32(seed + 4177),
    areas = [];
  let left = every * (0.3 + 0.5 * random()),
    side = 1;
  line.slice(1).forEach(([bx, bz], i) => {
    const [ax, az] = line[i],
      long = Math.hypot(bx - ax, bz - az),
      [ux, uz] = [(bx - ax) / long, (bz - az) / long],
      turn = Math.atan2(ux, uz),
      put = (along, aside, more) => {
        const [x, z] = [ax + ux * along - uz * aside, az + uz * along + ux * aside];
        if (isOpen(x, z)) areas.push(...ironCover(x, z, { rise, turn, ...more }));
      };
    for (; left < long; left += every) {
      put(left, side * (width / 2 - 0.36), { square: true, round: 0.21, frame: 0.04 });
      side = -side;
      const [here, on, off] = [random(), random(), random()];
      if (here < covers && left + every * on < long) put(left + every * on, (off - 0.5) * width * 0.5, { round: 0.3 });
    }
    left -= long;
  });
  return areas;
}
