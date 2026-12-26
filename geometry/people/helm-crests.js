/**
 * What stands on a helmet or belongs to one: a pair of ribbed wings at the temples, a visor raised over the brow, trim down the cheeks. Each is built onto the head of a
 * figure that is being made, from `worn` of `createFigureBuilder` (figure-body.js).
 *
 * ```js
 * import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
 * import { helmWings, raisedVisor } from 'roamwright/geometry/people/helm-crests.js';
 *
 * const { buildBody } = createFigureBuilder({
 *   worn(figure) {
 *     raisedVisor(figure, { colour: 0x695339, bright: 0xb29263 });
 *     helmWings(figure, { bright: 0xb29263, web: [0x8f724d, 0x695339] });
 *   },
 * });
 * const herald = buildBody({ garb: 'armor', helm: 1 }, 4, 0);
 * ```
 *
 * Metres from the middle of the head of a person of size 1, facing +z; what is said of one side holds for the other, turned over.
 *
 * @level part
 * @need wings, a visor or trim on somebody's helmet
 * @module
 */
import { cross } from '../../math/numbers/vectors.js';
import { HEAD } from '../bodies/figure-bones.js';
import { paint } from '../builder/stuff.js';
import { aimedFrame } from '../builder/aimed-frame.js';
import { part } from './figure-gear.js';
import { triangle } from '../shapes/sculpt.js';

const FACETS = 6, // round a bar of metal
  BRONZE = 0x8f724d,
  BRIGHT = 0xb29263, // where it is rubbed
  DULL = 0x695339;

/**
 * A visor pushed up, which lies across the brow and turns on the temples.
 *
 * @param {object} figure The figure being made.
 * @param {object} [options]
 * @param {number | number[]} [options.colour] Of its ends,
 * @param {number | number[]} [options.bright] and of its middle.
 * @param {number} [options.up] How far over the middle of the head it lies,
 * @param {number} [options.ahead] and how far before it.
 * @param {number[][]} [options.rings] Its form from the middle outward: [how far aside, half its thickness, half its height] …
 */
export function raisedVisor(
  figure,
  {
    colour = DULL,
    bright = BRIGHT,
    up = 0.056,
    ahead = 0.112,
    rings = [
      [0, 0.018, 0.015],
      [0.052, 0.015, 0.013],
      [0.086, 0.011, 0.009],
    ],
  } = {},
) {
  const middle = paint(figure.body, bright),
    end = paint(figure.body, colour),
    half = rings.map(([aside, thick, high], i) => [aside, thick, high, i === rings.length - 1 ? end : middle]),
    other = half
      .slice(1)
      .reverse()
      .map(([aside, ...row]) => [-aside, ...row]);
  part(figure.body, HEAD, aimedFrame([0, figure.HY + up, ahead], [1, 0, 0], [0, 1, 0])).rod([...other, ...half], FACETS);
}

/**
 * A raised rim down the front edge of one cheek plate.
 *
 * @param {object} figure The figure being made.
 * @param {-1 | 1} side Which cheek: -1 the left.
 * @param {object} [options]
 * @param {number | number[]} [options.bright] Its colour above,
 * @param {number | number[]} [options.colour] and below.
 * @param {number[]} [options.from] Where it begins.
 * @param {number} [options.long] How far down it goes.
 * @param {[number, number]} [options.thick] Half its thickness and half its width.
 */
export function cheekTrim(
  figure,
  side,
  { bright = BRIGHT, colour = BRONZE, from = [0.084, -0.004, 0.052], long = 0.082, thick = [0.007, 0.009] } = {},
) {
  const [x, y, z] = from,
    narrower = 0.001;
  part(figure.body, HEAD, aimedFrame([side * x, figure.HY + y, z], [0, -1, 0], [side, 0, 0])).rod(
    [
      [0, ...thick, paint(figure.body, bright)],
      [long, thick[0] - narrower, thick[1] - narrower, paint(figure.body, colour)],
    ],
    FACETS,
  );
}

/** Where the joints of a wing are, on the right side: swept back and out, so that it can be told from before and from the side. */
const SWEPT = {
    root: [0.082, 0.044, 0.012],
    elbow: [0.155, 0.132, -0.014],
    spur: [0.172, 0.168, 0.018],
    tips: [
      [0.268, 0.232, -0.068],
      [0.252, 0.152, -0.108],
      [0.204, 0.082, -0.104],
    ],
    back: [0.084, 0.02, -0.044],
  },
  /** Half the thickness of each of its bones, at its two ends. */
  BONES = {
    arm: [0.011, 0.009],
    edge: [0.009, 0.004],
    spur: [0.007, 0.0025],
    ribs: [
      [0.0065, 0.003],
      [0.006, 0.003],
    ],
    back: [0.008, 0.006],
  };

/** A flat web between three points, seen from both its faces. */
function web(body, points, colour) {
  const [a, b, c] = points,
    n = cross(
      b.map((v, k) => v - a[k]),
      c.map((v, k) => v - a[k]),
    ),
    long = Math.hypot(...n) || 1;
  for (const face of [-1, 1]) {
    const [first, second, third] = points.map(at => [...at, ...n.map(v => (v / long) * face)]);
    if (face > 0) triangle(body, first, second, third, colour, HEAD);
    else triangle(body, first, third, second, colour, HEAD);
  }
}

/**
 * One wing of metal at the temple: an arm, a leading edge with a claw at the elbow, ribs that fan out from there and webs between them.
 *
 * @param {object} figure The figure being made: its `body`, and `HY`, how high its head stands.
 * @param {-1 | 1} side Which temple: -1 the left.
 * @param {object} [options]
 * @param {{ root: number[], elbow: number[], spur?: number[] | null, tips: number[][], back: number[] }} [options.joints] Where its joints are; the first of the `tips` ends
 *   the leading edge, and there may be as many as you like.
 * @param {{ arm: number[], edge: number[], spur: number[], ribs: number[][], back: number[] }} [options.bones] Half the thickness of each bone at its two ends; the last of
 *   `ribs` holds for all after it.
 * @param {number | number[]} [options.bright] The colour of the arm, the edge and the claw,
 * @param {number | number[]} [options.rib] of the ribs,
 * @param {number | number[]} [options.dull] of the bone at its back,
 * @param {Array<number | number[]>} [options.web] and of the webs, one after the other.
 */
export function helmWing(
  figure,
  side,
  { joints = SWEPT, bones = BONES, bright = BRIGHT, rib = BRONZE, dull = DULL, web: webs = [BRONZE, DULL] } = {},
) {
  const { body, HY: headHeight } = figure,
    placed = ([x, y, z]) => [x * side, headHeight + y, z],
    root = placed(joints.root),
    elbow = placed(joints.elbow),
    back = placed(joints.back),
    [first, ...others] = joints.tips.map(placed),
    bone = (from, to, [thick, thin], colour) => {
      const way = to.map((v, k) => v - from[k]);
      part(body, HEAD, aimedFrame(from, way, [0, 0, 1])).rod(
        [
          [0, thick, thick, paint(figure.body, colour)],
          [Math.hypot(...way), thin, thin, paint(figure.body, colour)],
        ],
        FACETS,
      );
    };
  bone(root, elbow, bones.arm, bright);
  bone(elbow, first, bones.edge, bright);
  if (joints.spur) bone(elbow, placed(joints.spur), bones.spur, bright);
  others.forEach((tip, i) => bone(elbow, tip, bones.ribs[Math.min(i, bones.ribs.length - 1)], rib));
  bone(root, back, bones.back, dull);
  const rim = [elbow, first, ...others, back];
  for (let i = 1; i < rim.length; i++) web(body, [root, rim[i - 1], rim[i]], paint(figure.body, webs[(i - 1) % webs.length]));
}

/**
 * A pair of them.
 *
 * @param {object} figure The figure being made.
 * @param {object} [options] As `helmWing` takes them.
 */
export function helmWings(figure, options) {
  for (const side of [-1, 1]) helmWing(figure, side, options);
}
