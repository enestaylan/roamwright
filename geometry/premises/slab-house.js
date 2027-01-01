/**
 * A slab house with offset windows, slit panels and glass stair towers.
 *
 * ```js
 * import { slabHouse } from 'roamwright/geometry/premises/slab-house.js';
 * const tower = slabHouse({name:'Tower',at:[0,0],outline:[[0,0],[0,15],[20,15],[20,0]],doors:[[8,15]],storeys:8,first:4,each:3,cellar:3,wall:{surface:'render'},window:{head:2.5},stair:{windows:{band:true}}});
 * ```
 *
 * @level whole
 * @need a slab house with offset windows, slit panels and glass stair towers
 * @module
 */
import { createHash } from '../../math/numbers/random.js';
import { shellPlan, wallsOf } from './shell-plan.js';
const SLIT = 0x5d6061;
/**
 * Vary the width and offset by room and floor, with narrow slits on the wider side.
 * @param {object} face Wall with near and long. @param {number} storeys Floor count.
 * @param {Function} hash Stable sampler. @param {number} wall Wall index.
 * @param {object} o Window, spacing, firstHead and slit colour.
 * @param {object} o.window Optional fixed width and pane pattern. Otherwise wider windows have two lights, narrower ones a single pane. @param {number} [o.spacing=3.95] Mean pitch in metres.
 * @param {number} [o.firstHead=3.4] Ground floor window head in metres. @param {number} [o.slit] Slit colour.
 * @returns {object[]} Front rows.
 */
export function offsetWindows({ near, long }, storeys, hash, wall, { window, spacing = 3.95, firstHead = 3.4, slit = SLIT }) {
  if (long < 3) return [];
  const many = Math.min(Math.floor(long / 0.6), Math.max(1, Math.round(long / spacing))),
    bay = long / many;
  return Array.from({ length: storeys }, (_, k) => {
    const at = Array.from({ length: many }, (_, i) => {
      const [a, b, c] = [1, 2, 3].map(n => hash(wall * 97 + i, k * 7 + n)),
        width = Math.min(window.width ?? (a < 0.42 ? 1.75 : 1.2), bay - 0.3),
        off = (b - 0.5) * Math.min(0.9, bay - width - 0.3),
        side = off > 0 ? -1 : 1,
        // The neighbouring bay can face its own slits this way. End each strip inside its bay.
        strips = (c < 0.45 ? [0.5, 1.02] : [0.5]).map(gap => side * (width / 2 + gap)).filter(x => Math.abs(x + off) + 0.1 <= bay / 2);
      return {
        at: (i + 0.5) * bay + off,
        width,
        panes: window.panes ?? [width > 1.5 ? 2 : 1, 1],
        slits: { at: strips, width: 0.2, colour: slit },
      };
    });
    return { near, storeys: [k], windows: { ...window, head: k ? window.head : firstHead, at } };
  });
}

/**
 * An upright block with a recessed stair strip and a partly exposed basement.
 * @param {object} o A shell plan with storeys given as a count.
 * @param {number[][]} o.outline Wall corners. @param {number} o.storeys Above-ground floor count.
 * @param {number} o.first Ground storey height. @param {number} o.each Upper storey height. @param {number} o.cellar Basement height.
 * @param {object} o.wall Wall finish. @param {object} o.window Ordinary window. @param {object} o.stair Stair front.
 * @param {number[][]} [o.strips] Centres of stair faces. @param {object[]} [o.own] Special fronts, including fins.
 * @param {Function} [o.cellarOpen] Whether a given wall centre has basement windows.
 * @param {number} [o.seed] Window seed. @param {number} [o.spacing] Approximate metres between windows.
 * @param {Function} [o.windows] Replaces offsetWindows.
 * @returns {object} Closed plan.
 */
export function slabHouse({
  outline,
  storeys,
  strips = [],
  own = [],
  cellarOpen = () => false,
  seed = 1,
  first,
  each,
  cellar,
  wall: finish,
  window,
  stair,
  spacing = 3.95,
  windows = offsetWindows,
  ...told
}) {
  const hash = createHash(seed),
    walls = wallsOf(outline).map((wall, i) => ({ ...wall, i })),
    isStrip = ({ near }) => strips.some(place => Math.hypot(place[0] - near[0], place[1] - near[1]) < 0.6);
  return shellPlan({
    ...told,
    outline,
    cellars: 1,
    storeys: [{ height: cellar }, ...Array.from({ length: storeys }, (_, i) => ({ height: i ? each : first }))],
    front: {
      wall: finish,
      windows: null,
      margin: 0.7,
      thick: 0.5,
      base: null,
      crown: { kind: 'parapet', high: 1, out: 0.02, ...finish },
    },
    fronts: [
      ...walls.filter(wall => !isStrip(wall)).flatMap(wall => windows(wall, storeys, hash, wall.i, { window, spacing })),
      // where the hill falls away the cellar has its windows too
      ...walls.filter(({ near, long }) => long > 9 && cellarOpen(near)).map(({ near }) => ({ near, storeys: [-1], windows: { ...window, every: spacing, width: 1.5, sill: 0.9, head: 2.5 } })), // prettier-ignore
      // the stairs behind dark glass from the ground to the roof
      ...strips.map(near => ({ near, ...stair })), // prettier-ignore
      ...own,
    ],
  });
}

/**
 * Solar collectors on a rectangular grid, at roof height.
 * @param {number} y Above the ground storey.
 * @param {number[]} xs Column centres.
 * @param {number[]} zs Row centres.
 * @param {object} [more] Panel options including across and rows.
 * @returns {object} A row of roof fittings.
 */
export const panelsAt = (y, xs, zs, more) => ({
  thing: 'sunPanels',
  across: 4,
  rows: 3,
  y,
  ...more,
  places: xs.flatMap(x => zs.map(z => [x, z, 0])),
});
