/**
 * A way from one building to another over what lies between them: glazed, walled with windows, or open with rails. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { layBridge } from 'roamwright/geometry/premises/covered-bridge.js';
 *
 * const [faces, panes] = [new CityFaces(), new CityFaces({ panes: true })];
 * layBridge({ from: [0, 0], to: [0, 14], y: 4.2, wide: 2.4, high: 2.8, glazed: true }).build(faces, panes);
 * ```
 *
 * @level part
 * @need a covered bridge between two houses, storey to storey
 * @module
 */
import { OPEN_SKY, SIDE, SURFACE, wallFrame } from '../builder/city-surface.js';
import { stuffOver, stuffSeed } from '../builder/stuff-seeds.js';
import { C } from '../builder/primitives.js';
import { buildFront } from './front-faces.js';
import { planFront } from './front-plan.js';
import { buildBlock, buildRail } from './level-faces.js';
import { wallRound } from './wall-round.js';

const FLOOR = 0.35, // metres its floor is thick
  ROOF = 0.25,
  WALL = 0.14,
  UNDER = 0.01, // metres its floor lies lower than that of the rooms into which its two ends reach
  LOOK = Object.freeze({ surface: 'concrete', colour: 0xb9b4a8, wear: 0.35 }),
  OUTER = Object.freeze({ surface: 'render', colour: 0xcfc8ba }),
  INNER = Object.freeze({ surface: 'paint', colour: 0xdedad0, wear: 0.05 }),
  RAIL = Object.freeze({ high: 1.05, colour: 0x55585c, hand: 0x7a5534 });

/**
 * @param {object} o
 * @param {number[]} o.from `[x, z]`, the middle of one end. @param {number[]} o.to And of the other.
 * @param {number} o.y The height of its floor, metres. @param {number} [o.wide=2.4] @param {number} [o.high=2.8] From its floor to its ceiling, or how high its rails are where it is open.
 * @param {boolean} [o.glazed=false] Glass on both sides from floor to ceiling. @param {boolean} [o.open=false] No roof and no walls, but rails.
 * @param {object} [o.wall] Else the stuff of its walls, `{ surface, colour, wear }`, @param {object} [o.windows] and their windows, as a front has them.
 * @param {string} [o.surface='concrete'] Of its floor and its roof. @param {number} [o.colour] sRGB. @param {number} [o.wear]
 * @param {number} [o.frame=0x3a3d40] The colour of the bars of its glass.
 * @param {object} [o.vault] Glazed sides under a barrel skylight. Its `rise` is above `high`, the spring line. `every` spaces both ribs and uprights, `bars` divides the arc, `rib` sets rib depth.
 * @param {number} [o.dado=0] Height in metres of solid panels under the glass.
 * @returns {{ things: object[], solids: { points: number[][], y0: number, y1: number, floor?: boolean }[], build: (faces: import('../builder/city-surface.js').CityFaces, panes: import('../builder/city-surface.js').CityFaces) => void }}
 */
export function layBridge({
  from,
  to,
  y,
  wide = 2.4,
  high = 2.8,
  glazed = false,
  vault,
  dado = 0,
  open = false,
  wall,
  windows,
  surface,
  colour,
  wear,
  frame = 0x3a3d40,
}) {
  if (vault && open) throw new RangeError('An open bridge has no roof');
  if (dado < 0 || dado >= high) throw new RangeError('The solid panels must stop below the top of the glass');
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  if (!(length > 0.5)) throw new RangeError(`A bridge needs some length; it has ${length.toFixed(2)} m`);
  const [ax, az] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length],
    half = wide / 2,
    at = (u, v) => [from[0] + ax * u - az * v, from[1] + az * u + ax * v],
    // the ground of a stretch of it, counter-clockwise from above
    strip = (v0, v1) => [at(0, v0), at(0, v1), at(length, v1), at(length, v0)],
    // its two sides, each with the open to its right
    sides = [[at(0, half), at(length, half)], [at(length, -half), at(0, -half)]], // prettier-ignore
    [low, lid] = [y - FLOOR, y + high],
    look = { ...LOOK, ...(surface && { surface }), ...(colour !== undefined && { colour }), ...(wear !== undefined && { wear }) },
    thick = open ? 0.07 : WALL,
    { rise = half, every = 1.5, bars = 6, rib = 0.08 } = vault ?? {},
    count = vault ? Math.ceil(length / every) : Math.max(1, Math.round(length / 1.3));
  if (vault && !(every >= 0.2 && every <= 20 && rise >= 0.05 && rise <= 40 && wide >= 0.4 && wide <= 80 && length <= 400))
    throw new RangeError('The roof must fit the dimensions and rib spacing of a barrel skylight');
  // A flyer meets the curve from either side. Neighbouring strips share the full height at the joint.
  const roof = [];
  if (vault) {
    const pieces = 2 * Math.max(6, Math.ceil((Math.PI * Math.max(half, rise)) / 0.3));
    for (let i = 0; i < pieces; i++) {
      const start = (Math.PI * i) / pieces,
        end = (Math.PI * (i + 1)) / pieces,
        lowEnd = Math.min(Math.sin(start), Math.sin(end)),
        highEnd = Math.max(Math.sin(start), Math.sin(end));
      roof.push({
        points: strip(-half * Math.cos(start), -half * Math.cos(end)),
        y0: lid + rise * lowEnd - rib,
        y1: lid + rise * highEnd,
        floor: true,
      });
    }
  } else if (!open) roof.push({ points: strip(-half, half), y0: lid, y1: lid + ROOF, floor: true });
  return {
    things: vault
      ? [
          {
            thing: 'barrelSkylight',
            y: lid,
            wide,
            long: length,
            rise,
            every,
            bars,
            rib,
            color: frame,
            kerb: 0,
            ends: 'open',
            places: [[...at(length / 2, 0), Math.atan2(ax, az)]],
          },
        ]
      : [],
    solids: [
      { points: strip(-half, half), y0: low, y1: y, floor: true },
      ...roof,
      ...[[-half, -half + thick], [half - thick, half]].map(([v0, v1]) => ({ points: strip(v0, v1), y0: y, y1: open ? y + Math.max(1, high) : lid })), // prettier-ignore
    ],
    build(faces, panes) {
      faces.use(SURFACE[look.surface], C(look.colour), look.wear, stuffSeed(look, 23));
      buildBlock(faces, strip(-half, half), [low, y - UNDER]);
      if (open) {
        for (const line of sides) buildRail(faces, { line, y }, { ...RAIL, colour: frame, high: Math.max(1, high) });
        return;
      }
      if (!vault) buildBlock(faces, strip(-half - 0.08, half + 0.08), [lid, lid + ROOF]);
      for (const [begins, ends] of sides) {
        const { frame: outer } = wallFrame(begins, ends, 0);
        if (glazed || vault) {
          faces.place(outer, OPEN_SKY);
          faces.use(SURFACE.metal, C(frame), 0.15, 0);
          for (let i = 0; i <= count; i++) {
            const u = vault ? Math.max(0.03, Math.min(length - 0.03, (length * i) / count)) : 0.03 + ((length - 0.06) * i) / count;
            faces.slab([u - 0.03, u + 0.03], [y, lid], [-0.09, 0], SIDE.all - SIDE.top - SIDE.bottom);
          }
          if (dado) faces.slab([0, length], [y, y + dado], [-0.075, -0.015], SIDE.all);
          for (const v of [y, y + (dado || 1), lid - 0.06]) faces.slab([0, length], [v, v + 0.06], [-0.09, 0], SIDE.all);
          panes.place(outer, OPEN_SKY);
          panes.panel(0, y + dado, length, lid, -0.05);
          continue;
        }
        const words = {
            thick: WALL,
            ...(wall && { wall }),
            windows: windows === null ? null : { every: 2.4, width: 1.6, sill: 1, head: high - 0.4, sunk: 0.08, ...windows },
          },
          holes = planFront(words, { length, levels: [y, lid] });
        buildFront(
          faces,
          { from: begins, to: ends, levels: [y, lid], holes, words: { ...words, wall: stuffOver(OUTER, wall) } },
          { foot: y, crowned: false },
        );
        panes.place(outer, OPEN_SKY);
        for (const { u0, u1, v0, v1, sunk } of holes) panes.panel(u0, v0, u1, v1, -(sunk ?? 0.08));
        faces.place(wallFrame(ends, begins, 0).frame, OPEN_SKY);
        faces.use(SURFACE[INNER.surface], C(INNER.colour), INNER.wear, 0);
        wallRound(faces, {
          across: [0, length],
          up: [y, lid],
          holes: holes.map(hole => ({ ...hole, u0: length - hole.u1, u1: length - hole.u0 })),
          out: WALL,
        });
      }
    },
  };
}
