import { dim } from '../math/color.js';
import { CITY_WALL } from './fort-parts.js';

/** Build a low enclosure with coping that follows the ground and towers flanking its gate. */
export function enclosureSide(K, a, b, col, gate, wallSolid, doorLeaves, tower) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const ux = (b[0] - a[0]) / length,
    uv = (b[1] - a[1]) / length;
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
      const u = a[0] + ux * along,
        v = a[1] + uv * along;
      const foot = K.Y(u, v) - 0.65,
        top = foot + 0.65 + K.p.lowWall;
      K.stone.box(u, foot, -v, width + 0.03, top - foot, 1.05, dim(col, 0.93 + (i % 4) * 0.024), turn);
      K.stone.box(u, top - 0.12, -v, width + 0.02, 0.12, 1.17, dim(col, 1.04), turn);
      wallSolid(K, u, v, width / 2, 0.53, turn);
    }
  }
  if (!hasGate) return;
  const gu = a[0] + gate.at * ux,
    gv = a[1] + gate.at * uv;
  doorLeaves(K, gu, gv, K.Y(gu, gv), [ux, uv], turn, gate.ajar, K.p.lowWall);
  for (const side of [-1, 1]) {
    const along = gate.at + side * (opening + 2.2);
    const u = a[0] + along * ux,
      v = a[1] + along * uv;
    const top = tower(K, u, v, col, K.p.lowWall + 2.1, 4.4);
    if (K.p.towerFires) K.doors.push({ lamps: [], fires: [[u, v, top]] });
  }
}
