/**
 * The fire stairs on the fronts of a town of today, built in the frame of its front, more plainly farther off. Worker-safe.
 *
 * @level part
 * @module
 */

import { SIDE } from '../builder/city-surface.js';
import { buildRailing } from './city-balconies.js';
import { LEVEL } from './city-window.js';

/**
 * Builds the iron stair on a front by which people leave a burning house: a landing at every storey, a steep flight between each two,
 * turned about from storey to storey, and a ladder that hangs over the pavement.
 *
 * @param {import('./city-window.js').HouseWork} work What it is added to.
 * @param {number[]} across Its left and right, metres along the front.
 * @param {number[]} floors The heights of its landings, from the lowest up.
 */
export function buildFireStair(work, across, floors) {
  const { walls, dress, level } = work,
    { iron, seed } = dress,
    [u0, u1] = across,
    depth = 1.15,
    wear = Math.min(1, dress.wear + 0.2),
    set = () => walls.use(iron.surface, iron.colour, wear, seed);
  floors.forEach((floor, k) => {
    set();
    walls.slab(across, [floor - 0.05, floor], [0.04, depth], level === LEVEL.far ? SIDE.front + SIDE.bottom : SIDE.all);
    if (level === LEVEL.far) return;
    buildRailing(work, across, floor, [0.02, depth]);
    set();
    if (level === LEVEL.near)
      for (const u of [u0 + 0.1, u1 - 0.1]) walls.bar([u, floor - 0.03, depth - 0.1], [u, floor - 0.75, 0.02], 0.022);
    if (k + 1 === floors.length) return;
    const up = floors[k + 1],
      flip = k % 2,
      from = flip ? u1 - 0.75 : u0 + 0.75,
      to = flip ? u0 + 0.95 : u1 - 0.95;
    for (const out of [0.45, 0.98]) walls.bar([from, floor, out], [to, up, out], level === LEVEL.near ? 0.03 : 0.045);
    if (level !== LEVEL.near) return;
    const steps = Math.max(6, Math.round((up - floor) / 0.24));
    for (let i = 1; i < steps; i++) {
      const u = from + ((to - from) * i) / steps,
        v = floor + ((up - floor) * i) / steps;
      walls.slab([u - 0.11, u + 0.11], [v - 0.02, v], [0.46, 0.97], SIDE.front + SIDE.top + SIDE.bottom);
    }
  });
  if (level === LEVEL.far || !floors.length) return;
  set();
  const [low] = floors,
    foot = Math.max(2.4, low - 2.4);
  for (const u of [u0 + 0.3, u0 + 0.72]) walls.bar([u, foot, depth + 0.05], [u, low + 1, depth + 0.05], 0.018);
  if (level === LEVEL.near)
    for (let v = foot + 0.15; v < low; v += 0.3) walls.bar([u0 + 0.3, v, depth + 0.05], [u0 + 0.72, v, depth + 0.05], 0.012);
}
