/**
 * A panel house with grouped windows, stair lights, grilles and service towers.
 *
 * ```js
 * import { panelHouse } from 'roamwright/geometry/premises/panel-house.js';
 * const outline = [[0,0],[0,10],[25,10],[25,0]];
 * const flats = panelHouse({name:'Flats',at:[0,0],outline,parts:[outline],doors:[[12,10]],wall:{surface:'render'},levels:[3,3],cellar:2.5,window:{width:1,gap:0.1},stair:{width:1,room:'stair'}});
 * ```
 *
 * @level whole
 * @need a panel house with grouped windows, stair lights, grilles and service towers
 * @module
 */
import { shellPlan, wallOf, wallsOf } from './shell-plan.js';
const BASE = { high: 0.4, out: 0.05, surface: 'concrete', colour: 0xa49d8e },
  CROWN = { kind: 'eave', high: 0.3, out: 0.12, surface: 'render', colour: 0xe4dfd2 },
  PIPE = 0xe9e8e3,
  ROOF = {
    kind: 'pitched',
    slope: 0.24,
    eave: 1,
    surface: 'tiles',
    colour: 0xa64f36,
    wear: 0.35,
    gutter: { surface: 'metal', colour: PIPE },
  },
  HOUSING = { high: 3.3, surface: 'metal', colour: 0x74787c };
/**
 * Fit pairs and triples to long walls, a stair to the end wall and a single pair to a short return.
 * @param {number} long Wall length in metres. @param {boolean} isLeft Mirror the end window order.
 * @param {object} stair Stair glazing. @param {number} [spacing] Metres to a group on a long wall.
 * @returns {object[] | null} Window centres and overrides, or a blind wall.
 */
export function groupedWindows(long, isLeft, stair, spacing = 4.5) {
  if (long < 2.4) return null;
  if (long < 3.4) return [{ at: long / 2, ...stair }];
  if (long < 6.5) return [{ at: long / 2, group: 2 }];
  if (long < 9.5) return [0.26, 0.74].map(share => ({ at: long * share, group: 2 }));
  if (long < 20) {
    const from = [
      { at: long * 0.24, group: 3 },
      { at: long * 0.58, group: 2 },
      { at: long * 0.84, ...stair },
    ];
    return isLeft ? from.map(({ at: u, ...row }) => ({ ...row, at: long - u })) : from;
  }
  const many = Math.round(long / spacing);
  return Array.from({ length: many }, (_, i) => ({ at: ((i + 0.5) * long) / many, group: i % 4 === 1 ? 3 : 2 }));
}

/**
 * Lay out a multi-wing block. Each rectangular roof part carries two service houses astride its ridge.
 * @param {object} o A shell plan with rectangular roof parts, levels in metres and a cellar height.
 * @param {number[][]} o.outline Wall corners. @param {object[]} o.doors Entrances. @param {object} [o.around] Fittings and approaches.
 * @param {object} o.wall Panel finish. @param {object} o.window Ordinary window. @param {object} o.stair Stair window.
 * @param {number[]} o.levels Floor heights. @param {number} o.cellar Cellar height.
 * @param {number[][][]} o.parts Roof outlines. @param {number[][]} [o.blind] Wall centres with buried cellar windows.
 * @param {object[]} [o.own] Window groups by wall centre. @param {number} [o.pipes] Pipe count.
 * @param {object} [o.finishes] Base, crown, roof, service house and pipe finishes.
 * @param {Function} [o.groups] Replaces groupedWindows.
 * @returns {object} Closed plan.
 */
export function panelHouse({
  outline,
  parts,
  doors,
  wall,
  window,
  stair,
  levels,
  cellar,
  blind = [],
  pipes = 14,
  own = [],
  around,
  groups = groupedWindows,
  finishes = {},
  ...told
}) {
  const isAt = (place, near) => Math.hypot(place[0] - near[0], place[1] - near[1]) < 1,
    walls = wallsOf(outline).map((wall, i) => ({
      ...wall,
      at: own.find(({ near }) => isAt(near, wall.near))?.at ?? groups(wall.long, i % 2 === 1, stair),
    }));
  return shellPlan({
    ...told,
    outline,
    cellars: 1,
    storeys: [{ height: cellar }, ...levels.map(height => ({ height }))],
    doors,
    front: {
      wall,
      windows: null,
      base: finishes.base ?? BASE,
      crown: finishes.crown ?? CROWN,
    },
    fronts: walls.flatMap(({ near, long, at }) =>
      !at
        ? []
        : [
            { near, windows: { ...window, at } },
            // of the cellar only small panes under the ceiling are over the grass
            { near, storeys: [-1], windows: blind.some(place => Math.hypot(place[0] - near[0], place[1] - near[1]) < 4) || long < 4 ? null : { ...window, every: 4.5, group: 2, width: 0.8, sill: 1.5, head: 2.05, panes: [1, 1], stain: 0.2 } }, // prettier-ignore
          ],
    ),
    roof: {
      ...ROOF,
      ...finishes.roof,
      parts,
      // two grey boxes astride the ridge of every bar
      houses: parts.flatMap(([[x0, z0], , [x1, z1]]) => {
        const isAlong = x1 - x0 > z1 - z0,
          [middle, half] = [[(x0 + x1) / 2, (z0 + z1) / 2], Math.max(x1 - x0, z1 - z0) / 7];
        return [-half, half].map(off => ({ at: [middle[0] + (isAlong ? off : 0), middle[1] + (isAlong ? 0 : off)], wide: isAlong ? 2 : 3.2, deep: isAlong ? 3.2 : 2, ...HOUSING, ...finishes.housing })); // prettier-ignore
      }),
    },
    around: { services: { pipes, boxes: 0.03, colour: finishes.pipe ?? PIPE, seed: outline.length }, ...around },
  });
}
/**
 * Bars before ordinary ground floor windows with space left clear around a door.
 * @param {number[][]} outline @param {object} o @param {number[]} o.door Door centre.
 * @param {object} o.window Ordinary window. @param {object} o.stair Stair window.
 * @param {number} [o.clear] Unbarred radius. @param {Function} [o.groups] Replaces groupedWindows.
 * @returns {object[]} Rows of things.
 */
export const windowGrilles = (outline, { door, window, stair, clear = 5.4, groups = groupedWindows }) =>
  wallsOf(outline).flatMap(({ long }, i) => {
    const wall = wallOf(outline[i], outline[(i + 1) % outline.length]);
    return (groups(long, i % 2 === 1, stair) ?? []).flatMap(({ at: u, group = 1, width }) => {
      if (width) return [];
      const place = wall.place(u);
      return Math.hypot(place[0] - door[0], place[1] - door[1]) < clear ? [] : [{ thing: 'windowGrille', wide: group * (window.width + window.gap) + 0.12, high: 1.6, y: window.sill - 0.1, places: [place] }]; // prettier-ignore
    });
  });
