/**
 * What hangs on the fronts of a town of today: balconies of iron, glass or concrete, loggias, fire stairs and bay windows'
 * floors. Each is built in the frame of its front, more plainly farther off. Worker-safe.
 *
 * @level part
 * @module
 */

import { ROOM, SIDE } from '../builder/city-surface.js';
import { LEVEL, addPane } from './city-window.js';

const RAIL_HEIGHT = 1.02; // metres

// A railing of upright bars along the front of something and round its two ends.
function railing({ walls, dress, level }, [u0, u1], floor, [back, front]) {
  const top = floor + RAIL_HEIGHT,
    thin = 0.011,
    { iron, wear, seed } = dress;
  walls.use(iron.surface, iron.colour, wear, seed);
  const rail = v => {
    walls.slab([u0, u1], [v, v + 0.035], [front - 0.035, front], SIDE.all);
    walls.slab([u0, u0 + 0.035], [v, v + 0.035], [back, front], SIDE.all - SIDE.back);
    walls.slab([u1 - 0.035, u1], [v, v + 0.035], [back, front], SIDE.all - SIDE.back);
  };
  rail(top);
  rail(floor + 0.08);
  const apart = level === LEVEL.near ? 0.12 : 0.36,
    half = level === LEVEL.near ? thin : 0.02,
    count = Math.max(1, Math.round((u1 - u0) / apart)),
    ends = Math.round((front - back) / apart),
    both = SIDE.front + SIDE.back,
    across = SIDE.left + SIDE.right;
  for (let i = 0; i <= count; i++) {
    const u = u0 + 0.017 + ((u1 - u0 - 0.034) * i) / count;
    walls.slab([u - half, u + half], [floor + 0.1, top], [front - 0.022, front - 0.012], both);
  }
  for (let i = 1; i < ends; i++) {
    const out = back + ((front - back) * i) / ends;
    for (const u of [u0 + 0.017, u1 - 0.017]) walls.slab([u - 0.004, u + 0.004], [floor + 0.1, top], [out - half, out + half], across);
  }
}

/**
 * Builds a balcony.
 *
 * @param {import('./city-window.js').HouseWork} work What it is added to, the front's frame set.
 * @param {number[]} across Its left and right, metres along the front.
 * @param {number} floor The height of its floor.
 * @param {object} [options]
 * @param {'iron' | 'glass' | 'solid'} [options.kind='iron'] Its rail.
 * @param {number} [options.depth=1] How far it stands out, metres.
 */
export function buildBalcony(work, across, floor, { kind = 'iron', depth = 1 } = {}) {
  const { walls, glass, dress, level } = work,
    [u0, u1] = across,
    { trim, wear, seed } = dress;
  walls.use(trim.surface, trim.colour, wear, seed);
  walls.slab(across, [floor - 0.16, floor], [0, depth], SIDE.noBack);
  if (level === LEVEL.far) {
    if (kind !== 'iron') walls.slab(across, [floor, floor + RAIL_HEIGHT], [depth - 0.08, depth], SIDE.front + SIDE.left + SIDE.right);
    return;
  }
  if (kind === 'iron') {
    if (level === LEVEL.near) {
      for (const u of [u0 + 0.15, u1 - 0.33]) walls.slab([u, u + 0.18], [floor - 0.55, floor - 0.16], [0, depth * 0.45], SIDE.noBack);
    }
    railing(work, across, floor, [0, depth]);
    return;
  }
  if (kind === 'solid') {
    walls.slab(across, [floor, floor + RAIL_HEIGHT], [depth - 0.1, depth], SIDE.all);
    walls.slab([u0, u0 + 0.1], [floor, floor + RAIL_HEIGHT], [0, depth - 0.1], SIDE.all);
    walls.slab([u1 - 0.1, u1], [floor, floor + RAIL_HEIGHT], [0, depth - 0.1], SIDE.all);
    return;
  }
  const room = { kind: ROOM.rail, u: u0, v: floor, width: u1 - u0, height: 1, seed, colour: [0.32, 0.4, 0.4] };
  addPane(glass, across, [floor + 0.04, floor + RAIL_HEIGHT], depth, room);
  walls.use(dress.frame.surface, dress.frame.colour, wear, seed);
  walls.slab(across, [floor + RAIL_HEIGHT, floor + RAIL_HEIGHT + 0.04], [depth - 0.05, depth + 0.01], SIDE.all);
  for (const u of [u0, u1 - 0.04]) {
    walls.slab([u, u + 0.04], [floor, floor + RAIL_HEIGHT], [0, depth - 0.02], SIDE.left + SIDE.right);
  }
}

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
    railing(work, across, floor, [0.02, depth]);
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
