/**
 * Whole timbers that something great is nailed to, and what holds it there: a timber run through the points it has to pass, spikes driven into it, chains wound round a neck and drawn
 * to a beam. A cross in the shape of an X, a wrack for a whale, a gibbet for a giant.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
 * import { chainRound, chainTo, nailingTimber } from 'roamwright/geometry/props/nailed-cross.js';
 *
 * const into = new GeometryBuilder();
 * nailingTimber(into, [[0, 0, 0], [2, 9, 0.4]], { spikes: [[[1.2, 5, 1.4], [1.2, 5, -0.6]]] });
 * chainRound(into, [0, 6, 1], 0.6);
 * chainTo(into, [0.6, 6, 1], [2, 9, 0], { slack: 0.25 });
 * ```
 *
 * @level part
 * @need a cross or a rack that a giant or a dragon hangs on, with its spikes and chains
 * @module
 */
import { chainAlong, chainLinks, linkShape } from '../shapes/chain-links.js';
import { TAU } from '../../math/numbers/scalar.js';
import { C } from '../builder/primitives.js';
import { sweepTube } from '../shapes/swept-tube.js';
import { forgedSpike } from './bound-cross.js';

const WOOD = 0x655142,
  IRON = 0x8d877d,
  // worn bright and pitted, linear RGB
  GREAT_SPIKE = { radius: 0.13, head: 2.8, iron: [0.27, 0.24, 0.205], rust: [0.16, 0.085, 0.045], rusted: 0.3 };

/**
 * Lays one timber and drives its spikes.
 *
 * @param {object} builder A geometry builder.
 * @param {number[][]} points Where it runs, from its foot to its end, [x, y, z] metres.
 * @param {object} [options]
 * @param {number[]} [options.radii] How thick it is at each of the points, metres; 0.7 throughout if not given.
 * @param {number} [options.wood] Its colour, sRGB.
 * @param {Array<[number[], number[]]>} [options.spikes] Each spike: the middle of its head and where its point has gone in to.
 * @param {object} [options.spike] What a spike differs in from `FORGED_SPIKE` (geometry/props/bound-cross.js) besides the usual here: a broad head on a shank 0.26 m thick, bare iron with a little rust.
 */
export function nailingTimber(builder, points, { radii = points.map(() => 0.7), wood = WOOD, spikes = [], spike = {} } = {}) {
  sweepTube(builder, points, { sides: 8, color: C(wood), spline: { rings: 3, radii, tint: (_u, a) => 0.94 + 0.13 * Math.cos(a * 3) } });
  spikes.forEach(([head, point], i) => forgedSpike(builder, head, point, { ...GREAT_SPIKE, seed: 3 + i, ...spike }));
}

/**
 * Winds a chain once round something.
 *
 * @param {object} builder A geometry builder.
 * @param {number[]} middle The middle of its ring, metres.
 * @param {number} round How far its links are from there, metres.
 * @param {object} [options] `iron`, its colour, sRGB, and what else `chainAlong` of geometry/shapes/chain-links.js takes; a link is 0.31 m on from the last, as a dragon needs.
 */
export function chainRound(builder, middle, round, { iron = IRON, ...link } = {}) {
  const [x, y, z] = middle,
    ring = Array.from({ length: 25 }, (_, i) => [x + round * Math.cos((i * TAU) / 24), y + round * Math.sin((i * TAU) / 24), z]);
  hang(builder, chainAlong(ring, { ...GREAT_LINK, ...link }), iron);
}

/**
 * Draws a chain from one place to another.
 *
 * @param {object} builder A geometry builder.
 * @param {number[]} from Its one end, metres. @param {number[]} to Its other.
 * @param {object} [options] `iron`, its colour, sRGB, and what else `chainLinks` of geometry/shapes/chain-links.js takes, `slack` first of all.
 */
export function chainTo(builder, from, to, { iron = IRON, ...link } = {}) {
  hang(builder, chainLinks(from, to, { ...GREAT_LINK, ...link }), iron);
}

const GREAT_LINK = { pitch: 0.31, wide: 0.14, thick: 0.19 },
  LINK = linkShape(0.18);
function hang(builder, places, iron) {
  const colour = C(iron, 0.1); // bare iron: it catches the light
  for (const place of places) builder.add(LINK, colour, place);
}
