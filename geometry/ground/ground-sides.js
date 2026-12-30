/**
 * The upright sides of laid ground, where it ends or is dug: the walls of pits and of flights cut into a slope, up to whatever lies beside them, and the hem that hangs down from its border, so that
 * nobody sees under the land. `layGround` builds them for each of its tiles. Worker-safe.
 *
 * ```js
 * const { digSides, hang } = groundSides({
 *   ...{ rect: { x0: 0, z0: 0, x1: 48, z1: 48 }, cell: 2, base: { surface: 'grass', colour: 0x7a8052 }, skirt: 1 },
 *   heightAt: () => 0,
 *   pits: [{ points: [[10, 10], [14, 10], [14, 14], [10, 14]], floorAt: () => -2 }],
 * });
 * const faces = new CityFaces();
 * digSides(faces, { x0: 0, z0: 0, x1: 48, z1: 48 });
 * hang(faces, { x0: 0, z0: 0, x1: 48, z1: 48 });
 * ```
 *
 * @level part
 * @need the walls of a pit dug in the ground, or a hem round the border of a piece of land
 * @module
 */
import { insidePolygon } from '../../math/plane/polygon.js';
import { cleanOutline } from '../../math/plane/polygon-cut.js';
import { OPEN_SKY, SURFACE, wallFrame } from '../builder/city-surface.js';
import { paint } from '../builder/stuff.js';
import { STANDS } from './area-edges.js';

const BESIDE = 0.01; // metres off a pit at which the ground beside it is asked for

/**
 * @param {object} o
 * @param {{ x0: number, z0: number, x1: number, z1: number }} o.rect The whole ground, metres. @param {number} o.cell The side of its squares.
 * @param {{ surface: string, colour: number, wear?: number }} o.base What the hem is of. @param {number} [o.skirt=0] How far it hangs down, metres.
 * @param {?(x: number, z: number) => boolean} [o.isElsewhere=null] Whether a place is laid by another ground: a hem hangs along that seam too.
 * @param {(x: number, z: number) => number} o.heightAt How high the ground lies.
 * @param {(from: number[], to: number[]) => number[]} [o.crossings] Metres along a line at which the ground may bend; none unless told.
 * @param {{ points: number[][], floorAt: (x: number, z: number) => number, walls?: object[], surface?: string, colour?: number, wear?: number }[]} [o.pits=[]] What is dug: its outline and how deep its floor lies; `walls`, those with an
 *   `outline` that stand along it already; of one that tells its `topAt` too, the bank that stands over it is still closed.
 * @returns {{ digSides: (faces: object, box: object) => void, hang: (faces: object, box: object) => void }} Each adds to `faces` what lies in a box `{ x0, z0, x1, z1 }`.
 */
export function groundSides({ rect, cell, base, skirt = 0, isElsewhere = null, heightAt, crossings = () => [], pits = [] }) {
  // Seen from within: up to the ground beside, wherever that steps or falls.
  function digSides(faces, box) {
    for (const { points, floorAt, walls = [], surface = 'gravel', colour = 0x75614a, wear = 0.6 } of pits) {
      cleanOutline(points).forEach((to, i, outline) => {
        const from = outline[(i + 1) % outline.length], // the other way round: it looks into the pit
          { frame, length } = wallFrame(from, to, 0),
          beside = (height, u, off) => height(from[0] + frame.ax * u + frame.nx * off, from[1] + frame.az * u + frame.nz * off),
          beyond = [(from[0] + to[0]) / 2 - frame.nx * BESIDE, (from[1] + to[1]) / 2 - frame.nz * BESIDE],
          wall = walls.find(({ outline: own }) => insidePolygon(own, ...beyond)),
          topAt = u => beside(heightAt, u, -BESIDE),
          footAt = u => beside(wall?.topAt ?? floorAt, u, BESIDE),
          stops = [0, ...crossings(from, to).filter(u => u > 0.01 && u < length - 0.01), length];
        if (wall && !wall.topAt) return;
        faces.place(frame, OPEN_SKY);
        faces.use(SURFACE[surface], paint(faces, colour), wear);
        const dig = (u0, u1) => {
          const [top0, top1] = [topAt(u0 + 1e-3), topAt(u1 - 1e-3)],
            [foot0, foot1] = [footAt(u0 + 1e-3), footAt(u1 - 1e-3)];
          let isBroken = Math.max(Math.abs(top0 - top1), Math.abs(foot0 - foot1)) > STANDS;
          if (wall) {
            // the cheek of a flight slopes evenly: divided at bends or where the bank breaks through, not at each change in height
            const mid = (u0 + u1) / 2,
              top = topAt(mid),
              foot = footAt(mid);
            if (Math.max(top0 - foot0, top1 - foot1, top - foot) < 1e-6) return;
            isBroken = Math.max(Math.abs(top - (top0 + top1) / 2), Math.abs(foot - (foot0 + foot1) / 2)) > 0.005;
          }
          if (isBroken && u1 - u0 > 0.02) {
            // it may step between them: found by halves
            dig(u0, (u0 + u1) / 2);
            dig((u0 + u1) / 2, u1);
          } else if (top0 > foot0 || top1 > foot1) faces.face([[u0, foot0, 0], [u1, foot1, 0], [u0, Math.max(foot0, top0), 0], [u1, Math.max(foot1, top1), 0]]); // prettier-ignore
        };
        for (let k = 0; k + 1 < stops.length; k++) {
          const u = (stops[k] + stops[k + 1]) / 2,
            [x, z] = [from[0] + frame.ax * u, from[1] + frame.az * u];
          if (x >= box.x0 && x < box.x1 && z >= box.z0 && z < box.z1 && !isElsewhere?.(x, z)) dig(stops[k], stops[k + 1]);
        }
      });
    }
  }
  // a hem down from the border, seen from outside
  function hang(faces, box) {
    const row = (from, to, isBorder) => {
      if (!isBorder) return;
      const [a, b] = [heightAt(...from), heightAt(...to)],
        { frame, length } = wallFrame(from, to, 0);
      faces.place(frame, OPEN_SKY);
      faces.use(SURFACE[base.surface], paint(faces, base.colour), base.wear ?? 0.4);
      faces.face([[0, a - skirt, 0], [length, b - skirt, 0], [0, a, 0], [length, b, 0]]); // prettier-ignore
    };
    if (isElsewhere)
      for (let z = box.z0; z < box.z1 - 1e-6; z += cell)
        for (let x = box.x0; x < box.x1 - 1e-6; x += cell) {
          if (isElsewhere(x, z)) continue;
          row([x, z + cell], [x + cell, z + cell], isElsewhere(x, z + cell));
          row([x + cell, z], [x, z], isElsewhere(x, z - cell));
          row([x + cell, z + cell], [x + cell, z], isElsewhere(x + cell, z));
          row([x, z], [x, z + cell], isElsewhere(x - cell, z));
        }
    for (let x = box.x0; x < box.x1 - 1e-6; x += cell) {
      row([x, rect.z1], [x + cell, rect.z1], box.z1 === rect.z1);
      row([x + cell, rect.z0], [x, rect.z0], box.z0 === rect.z0);
    }
    for (let z = box.z0; z < box.z1 - 1e-6; z += cell) {
      row([rect.x1, z + cell], [rect.x1, z], box.x1 === rect.x1);
      row([rect.x0, z], [rect.x0, z + cell], box.x0 === rect.x0);
    }
  }
  return { digSides, hang };
}
