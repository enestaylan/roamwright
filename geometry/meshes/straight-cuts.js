/**
 * Cuts for a coarse shell (`cut-shell.js`): outlines of straight pieces as lines, each cut from corner to corner and no farther. The grid may
 * be as coarse as the outlines are broad and still every edge is straight, for a few triangles each; what is lost is the rounding of their
 * corners. Worker-safe.
 *
 * ```js
 * const cuts = straightCuts([[[0, 0.4], [1.1, 0.4], [1.1, 1.2], [0, 1.2]]], { along: node => node.z, on: node => node.x > 0 });
 * ```
 *
 * @level matter
 * @need doors and windows with sharp straight edges in a body of few triangles
 * @module
 */

import { outlineDistance } from './panel-outlines.js';

const ONE_LINE = 0.06; // metres: edges no farther apart than that are cut in one line

const PAST_CORNER = 0.12; // metres a level cut runs on past an outline: an edge that leaves it there slants over the corner

/**
 * A stretch of a line to cut along, as {@link geometry/meshes/cut-shell!createCutShell cut} takes it.
 * @typedef {object} StraightCut
 * @property {(p: import('./cut-shell.js').ShellPoint) => number} far Metres from a place to the line, below 0 on one side of it.
 * @property {(p: import('./cut-shell.js').ShellPoint) => boolean} ends Whether a place of the line lies on its stretch.
 */

// Lots of things whose numbers lie close together, in order.
function lotsOf(things, numberOf) {
  const lots = [];
  for (const thing of things.toSorted((a, b) => numberOf(a) - numberOf(b))) {
    const lot = lots.at(-1);
    if (lot && numberOf(thing) - numberOf(lot[0]) < ONE_LINE) lot.push(thing);
    else lots.push([thing]);
  }
  return lots;
}
const middleOf = numbers => numbers.reduce((sum, n) => sum + n) / numbers.length;
const reachOf = (numbers, over = ONE_LINE) => [Math.min(...numbers) - over, Math.max(...numbers) + over];
const inReach = (n, [from, to]) => n > from && n < to;

/**
 * The cuts along outlines on one side of a shell: first level ones at the height of every corner, so that each other edge runs from one
 * of them to the next, then those edges.
 *
 * @param {number[][][]} outlines Closed outlines, their corners `[along, up]` in order, metres.
 * @param {object} side Where they lie.
 * @param {(p: import('./cut-shell.js').ShellPoint) => number} side.along How far along that side a place is, as the outlines count it.
 * @param {(p: import('./cut-shell.js').ShellPoint) => boolean} side.on Whether a place lies on that side.
 * @returns {StraightCut[]} The cuts, in the order they are to be made.
 */
export function straightCuts(outlines, { along, on }) {
  const corners = outlines.flatMap(points => {
      const reach = reachOf(
        points.map(([x]) => x),
        PAST_CORNER,
      );
      return points.map(([, y]) => ({ y, reach }));
    }),
    edges = outlines.flatMap(points => points.map((from, i) => [from, points[(i + 1) % points.length]])),
    rising = edges.filter(([[, a], [, b]]) => Math.abs(a - b) >= ONE_LINE),
    isUpright = ([[a], [b]]) => Math.abs(a - b) < ONE_LINE / 2;
  const levels = lotsOf(corners, ({ y }) => y).map(lot => {
    const at = middleOf(lot.map(({ y }) => y)),
      reach = [Math.min(...lot.map(corner => corner.reach[0])), Math.max(...lot.map(corner => corner.reach[1]))];
    return { far: p => p.y - at, ends: p => on(p) && inReach(along(p), reach) };
  });
  const uprights = lotsOf(rising.filter(isUpright), ([[a], [b]]) => (a + b) / 2).map(lot => {
    const at = middleOf(lot.flat().map(([x]) => x)),
      reach = reachOf(lot.flat().map(([, y]) => y));
    return { far: p => along(p) - at, ends: p => on(p) && inReach(p.y, reach) };
  });
  const slants = rising
    .filter(edge => !isUpright(edge))
    .map(([[ax, ay], [bx, by]]) => {
      const long = Math.hypot(bx - ax, by - ay),
        reach = reachOf([ay, by]);
      return {
        far: p => ((along(p) - ax) * (by - ay) - (p.y - ay) * (bx - ax)) / long,
        ends: p => on(p) && inReach(p.y, reach),
      };
    });
  return [...levels, ...uprights, ...slants];
}

/**
 * What of some outlines reaches out of others under them: a door's window, whose foot lies under the strip its upper half is in.
 *
 * @param {number[][][]} outlines The outlines.
 * @param {number[][][]} strips Those that may hold them.
 * @returns {number[][][]} Those outlines that no strip holds; an upright one whose head a strip holds ends at that strip's foot.
 */
export function beyondStrips(outlines, strips) {
  const holds = (strip, [x, y]) => outlineDistance(x, y, strip) < ONE_LINE;
  return outlines.flatMap(points => {
    if (strips.some(strip => points.every(corner => holds(strip, corner)))) return [];
    const top = Math.max(...points.map(([, y]) => y)),
      strip = strips.find(own => points.filter(([, y]) => y > top - ONE_LINE).every(corner => holds(own, corner)));
    if (!strip) return [points];
    const foot = Math.min(...strip.map(([, y]) => y));
    return [points.map(([x, y]) => [x, Math.min(y, foot)])];
  });
}
