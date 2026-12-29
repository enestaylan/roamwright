/**
 * A low wall round a yard, a burial ground or a small town, with its gate and towers.
 *
 * @level place
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { CITY_WALL, COURSE_LAP, LAP, SUNK } from './fort-parts.js';

/**
 * Build a low enclosure with coping that follows the ground and towers flanking its gate. A town may build a gate's leaves and
 * its two towers into builders of their own (`kit.gatePart(gate, part)`, `part` 'leaves', or -1 or 1 for the tower before or
 * after the gate along the side, giving any of `stone`, `wood` and `grey` in place of the kit's): a scene can then bring them
 * down apart from the rest of the wall.
 *
 * @param {object} kit The town's builders and ground.
 * @param {object} options
 * @param {number[]} options.start Where the side begins, [u, v].
 * @param {number[]} options.end Where it ends.
 * @param {number[]} options.color Linear colour.
 * @param {object | null} options.gate Its gate, if it has one.
 * @param {Function} options.wallSolid Told of each length a walker cannot pass.
 * @param {boolean} options.doorLeaves Whether the gate has its leaves.
 * @param {object} options.tower The measures of the towers either side of the gate.
 */
export function enclosureSide(kit, { start, end, color, gate, wallSolid, doorLeaves, tower }) {
  const length = Math.hypot(end[0] - start[0], end[1] - start[1]);
  const ux = (end[0] - start[0]) / length,
    uv = (end[1] - start[1]) / length;
  const turn = Math.atan2(uv, ux);
  const opening = CITY_WALL.gate / 2;
  const hasGate = Number.isFinite(gate?.at);
  const runs = hasGate
    ? [
        [0, gate.at - opening],
        [gate.at + opening, length],
      ]
    : [[0, length]];
  for (const [from, to] of runs) {
    const bays = Math.ceil((to - from) / 3);
    for (let i = 0; i < bays; i++) {
      const width = (to - from) / bays,
        along = from + (i + 0.5) * width;
      const u = start[0] + ux * along,
        v = start[1] + uv * along;
      const foot = kit.Y(u, v) - 0.65,
        top = foot + 0.65 + kit.p.lowWall;
      kit.stone.box(u, foot, -v, width + LAP, top - foot - SUNK, 1.05, dim(color, 0.93 + (i % 4) * 0.024), turn);
      kit.stone.box(u, top - 0.12, -v, width + COURSE_LAP, 0.12, 1.17, dim(color, 1.04), turn);
      wallSolid(kit, u, v, width / 2, 0.53, turn);
    }
  }
  if (!hasGate) return;
  const gu = start[0] + gate.at * ux,
    gv = start[1] + gate.at * uv,
    kitOf = part => {
      const own = kit.gatePart?.(gate, part);
      return own ? Object.assign(Object.create(kit), own) : kit;
    };
  doorLeaves(kitOf('leaves'), gu, gv, kit.Y(gu, gv), [ux, uv], turn, gate.ajar, kit.p.lowWall);
  for (const side of [-1, 1]) {
    const along = gate.at + side * (opening + 2.2);
    const u = start[0] + along * ux,
      v = start[1] + along * uv;
    const top = tower(kitOf(side), u, v, color, kit.p.lowWall + 2.1, 4.4);
    if (kit.p.towerFires) kit.doors.push({ lamps: [], fires: [[u, v, top]] });
  }
}
