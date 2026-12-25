/**
 * What is painted on something round and upright: a trunk, a post, a column. Strokes and dabs follow its girth, their edges as uneven as a brush
 * or a finger leaves them, and what is stuck in it (a nail, a peg) finds its places there.
 *
 * ```js
 * import { roundPaint } from 'roamwright/geometry/props/round-paint.js';
 *
 * // a face on a column 0.6 m across, 1.7 m up
 * roundPaint(into, {
 *   wide: 0.6,
 *   up: 1.7,
 *   dabs: [{ at: [0, 0], wide: 0.3, high: 0.4, color: 0xd8d0b8 }, { at: [-0.06, 0.05], wide: 0.04 }, { at: [0.06, 0.05], wide: 0.04 }],
 *   strokes: [{ line: [[-0.07, -0.08], [0, -0.11], [0.07, -0.08]], wide: 0.02 }],
 *   color: 0x2a2420,
 * });
 * ```
 *
 * @level part
 * @need a figure, a mark or a stain painted on a tree, a post or a column
 * @module
 */
import { Matrix4 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, clamp, lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { within } from './craft.js';
import { unround } from './limb.js';
import { writeShared } from './shared-corners.js';

const LAYER = 0.0015, // metres one coat of it lies over the last
  STEP = [0.07, 0.12, 0.24], // metres of a stroke between its edges' unevenness: near, middle, far
  ROUND = [14, 10, 7]; // sides of a dab

/**
 * Dabs and then strokes, each over what was painted before it. Across is measured round it from its front, up from its joint. Joint: `places`, one
 * for each of `holds`, its front straight out.
 */
export const roundPaint = definePart(
  'roundPaint',
  {
    wide: [null, 0.02, 80, 'm'], // across what it is painted on; as its joint says, if not said
    narrows: [0, -1, 1], // how much thinner that is for each metre up, a share
    up: [0, -40, 200, 'm'],
    size: [1, 0.01, 60, 'times'],
    dabs: [[]], // `{ at: [across, up], wide, high, color }`, in metres; as high as it is wide, if not said
    strokes: [[]], // `{ line: [[across, up], ...], wide, tip, color }`; `tip` is its breadth at the end, a share of the first
    holds: [[]], // `[across, up]` of what is to be stuck in it
    color: [0x3a2e28], // of those that name none
    ragged: [0.16, 0, 0.8],
    proud: [0.004, 0.0005, 1, 'm'], // how far it lies over what it is on: more over bark than over plaster
  },
  (into, own) => {
    const { dabs, strokes, holds, narrows, size, up, ragged, proud, detail, seed } = own,
      radius = (own.wide ?? own.fits?.wide ?? 0.4) / 2,
      chance = mulberry32(seed),
      // where a place on the flat lies on the round
      on = (across, high, off) => {
        const r = radius * (1 - narrows * high),
          a = across / r;
        return { a, place: [Math.sin(a) * (r + off), up + high, Math.cos(a) * (r + off)] };
      };
    let coats = 0;
    within(into, 'cloth', own, builder => {
      const lay = (spots, triangles, color) => {
        const off = proud + coats++ * LAYER;
        writeShared(
          builder,
          spots.map(([across, high, tone = 1]) => {
            const { a, place } = on(across * size, high * size, off);
            return [...place, Math.sin(a), 0, Math.cos(a), tone];
          }),
          triangles,
          C(color ?? own.color),
        );
      };
      for (const {
        at: [x, y],
        wide,
        high = wide,
        color,
      } of dabs) {
        const edge = unround(chance, ragged, 3),
          sides = ROUND[detail],
          rings = wide > 0.5 && radius < wide * 2 ? 3 : 1, // a broad one bends round what it is on
          spots = [[x, y]],
          triangles = [];
        for (let ring = 1; ring <= rings; ring++)
          for (let k = 0; k < sides; k++) {
            const a = (k / sides) * TAU,
              out = (ring / rings) * edge(a) * 0.5;
            spots.push([x + Math.sin(a) * wide * out, y + Math.cos(a) * high * out, ring === rings ? 0.9 : 1]);
            const [here, next] = [(ring - 1) * sides + 1 + k, (ring - 1) * sides + 1 + ((k + 1) % sides)];
            if (ring === 1) triangles.push(0, next, here);
            else triangles.push(here - sides, next, here, here - sides, next - sides, next);
          }
        lay(spots, triangles, color);
      }
      for (const { line, wide, tip = 1, color } of strokes) {
        const spots = [],
          triangles = [];
        line.forEach(([x, y], i) => {
          if (!i) return;
          const [px, py] = line[i - 1],
            long = Math.hypot(x - px, y - py),
            steps = clamp(Math.ceil((long * size) / STEP[detail]), 1, 60);
          for (let k = i === 1 ? 0 : 1; k <= steps; k++) {
            const share = k / steps,
              along = (i - 1 + share) / (line.length - 1),
              half = (wide * lerp(1, tip, along)) / 2,
              // square to its way, and between two ways where it turns
              next = k === steps && line[i + 1] ? [line[i + 1][0] - px, line[i + 1][1] - py] : [x - px, y - py],
              far = Math.hypot(...next) || 1,
              [nx, ny] = [-next[1] / far, next[0] / far],
              [left, right] = [0, 1].map(() => half * (1 + (chance() - 0.5) * 2 * ragged));
            const [cx, cy] = [lerp(px, x, share), lerp(py, y, share)],
              dry = 1 - 0.16 * along; // the brush runs dry
            spots.push([cx + nx * left, cy + ny * left, dry], [cx - nx * right, cy - ny * right, dry]);
            const n = spots.length;
            if (n > 2) triangles.push(n - 4, n - 3, n - 2, n - 3, n - 1, n - 2);
          }
        });
        lay(spots, triangles, color);
      }
    });
    return {
      places: holds.map(([across, high]) => {
        const { a, place } = on(across * size, high * size, 0),
          frame = new Matrix4().makeRotationY(a).setPosition(...place);
        return { at: own.at ? own.at.clone().multiply(frame) : frame, bone: own.bone };
      }),
    };
  },
);
