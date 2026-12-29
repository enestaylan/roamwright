/**
 * Bedding flowers: low plants set close over a piece of ground, each a tuft of leaves with its blossoms over it, for the foot of a tree, a bed or a tub.
 *
 * ```js
 * import { flowerBed } from 'roamwright/geometry/plants/flower-bed.js';
 *
 * // a ring of red ones round a trunk
 * const { position, normal, color, index } = flowerBed({ points: roundOutline(0, 0, 1), hollow: { x: 0, z: 0, r: 0.3 }, groundAt: () => 0, blossoms: [0xb3202a] });
 * ```
 *
 * @level part
 * @need a bed of flowers at a tree's foot, in a park, a square or a front garden
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { insidePolygon } from '../../math/plane/polygon.js';
import { C } from '../builder/primitives.js';

const PETALS = 6, // of an open flower
  FULL = 10; // of each ring of a full head

/**
 * @param {object} o
 * @param {number[][]} o.points The outline they stand in, `[x, z]` metres.
 * @param {(x: number, z: number) => number} o.groundAt
 * @param {{ x: number, z: number, r: number }} [o.hollow] Where none stand: a trunk.
 * @param {number} [o.apart=0.16] Metres from one plant to the next. @param {number} [o.high=0.16] To its blossoms. @param {number} [o.head=0.022] One blossom's radius, metres.
 * @param {number} [o.layers=1] Rings of petals one over another in a blossom, each within the last: three make a marigold's or a dahlia's full head.
 * @param {number} [o.leaves=7] On one plant. @param {number} [o.slim=0.3] Half a leaf's breadth, as a share of its length.
 * @param {number} [o.each=4] Blossoms on one plant. @param {number[]} [o.blossoms] Colours, sRGB. @param {number} [o.leaf=0x3d5a2a] @param {number} [o.seed=1]
 * @returns {{ position: Float32Array, normal: Float32Array, color: Float32Array, index: Uint32Array, count: number }} One mesh, seen from both sides, its colours linear; `count` plants.
 */
export function flowerBed({
  points,
  groundAt,
  hollow,
  apart = 0.16,
  high = 0.16,
  head = 0.022,
  each = 4,
  layers = 1,
  leaves = 7,
  slim = 0.3,
  blossoms = [0xb3202a, 0xc63a36],
  leaf = 0x3d5a2a,
  seed = 1,
}) {
  const random = mulberry32(seed * 71 + 5),
    [position, normal, color, index] = [[], [], [], []],
    { sin, cos, min, max, hypot, floor } = Math,
    put = ([x, y, z], [nx, ny, nz], tone) => {
      const long = hypot(nx, ny, nz) || 1;
      position.push(x, y, z);
      normal.push(nx / long, ny / long, nz / long);
      color.push(...tone);
      return position.length / 3 - 1;
    },
    [xs, zs] = [points.map(([x]) => x), points.map(([, z]) => z)],
    green = C(leaf);
  let count = 0;
  for (let gx = min(...xs); gx < max(...xs); gx += apart)
    for (let gz = min(...zs); gz < max(...zs); gz += apart) {
      const [x, z] = [gx + random() * apart, gz + random() * apart];
      if (!insidePolygon(points, x, z) || (hollow && hypot(x - hollow.x, z - hollow.z) < hollow.r)) continue;
      const y = groundAt(x, z),
        tall = high * (0.7 + 0.5 * random()),
        lit = 0.7 + 0.5 * random();
      count++;
      for (let i = 0; i < leaves; i++) {
        const turn = (i / leaves + random() * 0.1) * TAU,
          reach = apart * (0.55 + 0.35 * random()),
          up = tall * (0.35 + 0.4 * random()),
          [east, south] = [cos(turn), sin(turn)],
          wide = reach * slim,
          tone = green.map(value => value * lit * (0.8 + 0.4 * random())),
          foot = put(
            [x, y, z],
            [east * 0.3, 1, south * 0.3],
            tone.map(value => value * 0.35),
          ),
          left = put(
            [x + east * reach * 0.6 - south * wide, y + up, z + south * reach * 0.6 + east * wide],
            [east * 0.3, 1, south * 0.3],
            tone,
          ),
          right = put(
            [x + east * reach * 0.6 + south * wide, y + up, z + south * reach * 0.6 - east * wide],
            [east * 0.3, 1, south * 0.3],
            tone,
          ),
          tip = put([x + east * reach, y + up * 0.85, z + south * reach], [east * 0.6, 0.8, south * 0.6], tone);
        index.push(foot, left, right, right, left, tip);
      }
      const own = C(blossoms[floor(random() * blossoms.length)]);
      for (let i = 0; i < each; i++) {
        const turn = random() * TAU,
          off = apart * 0.42 * random(),
          [bx, by, bz] = [x + cos(turn) * off, y + tall * (0.85 + 0.3 * random()), z + sin(turn) * off],
          round = head * (0.75 + 0.5 * random()),
          tone = own.map(value => value * (0.75 + 0.5 * random())),
          petalsOf = layers > 1 ? FULL : PETALS,
          whole = 1 - (layers - 1) * 0.1; // the outer petals of a full head lie in the shade of the next
        for (let layer = 0; layer < layers; layer++) {
          const wide = round * (1 - layer / (layers + 0.5)),
            up = by + layer * round * 0.4,
            lit = whole + layer * 0.12,
            petals = tone.map(value => value * lit),
            lean = layers > 1 ? 1.5 - layer * 0.5 : 0.4, // a full head is lit as the ball it is
            middle = put(
              [bx, up - (layers > 1 ? -0.1 : 0.25) * round, bz],
              [0, 1, 0],
              petals.map(value => value * (layers > 1 ? 0.8 : 0.5)),
            ),
            ring = Array.from({ length: petalsOf }, (_, k) => {
              const way = ((k + layer / 2) / petalsOf) * TAU + turn,
                out = layers > 1 ? wide * (0.82 + 0.3 * random()) : wide,
                lift = layers > 1 ? (random() - 0.5) * 0.22 : (k % 2) * 0.25;
              return put([bx + cos(way) * out, up + lift * round, bz + sin(way) * out], [cos(way) * lean, 1, sin(way) * lean], petals);
            });
          for (let k = 0; k < petalsOf; k++) index.push(middle, ring[(k + 1) % petalsOf], ring[k]);
        }
      }
    }
  return {
    position: Float32Array.from(position),
    normal: Float32Array.from(normal),
    color: Float32Array.from(color),
    index: Uint32Array.from(index),
    count,
  };
}
