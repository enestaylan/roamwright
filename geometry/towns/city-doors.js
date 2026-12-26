/**
 * The front doors of a town of today: a leaf with its panels in a frame, a light over it, and the steps up to it with their rails.
 * Worker-safe.
 * @module
 */

import { ROOM, SIDE, SURFACE } from '../builder/city-surface.js';
import { LEVEL, addPane } from './city-window.js';

/** The colours of what hangs behind the panes of a lowest storey, linear. */
export const HALL_SHADES = Object.freeze([
  [0.7, 0.66, 0.56],
  [0.5, 0.36, 0.22],
  [0.3, 0.42, 0.46],
  [0.55, 0.5, 0.3],
]);

const use = (work, part, wear = work.dress.wear) =>
  work.walls.use(work.dress[part].surface, work.dress[part].colour, wear, work.dress.seed);

/**
 * Builds a door with its panels, its frame and a light over it, filling a hole down to the ground.
 *
 * @param {import('./city-window.js').HouseWork} work The house.
 * @param {{ u0: number, u1: number, v0: number, v1: number }} hole The hole, metres.
 * @param {number} back How far out of the wall the leaf stands: below nought in a recess.
 */
export function buildDoorLeaf(work, { u0, u1, v0, v1 }, back) {
  const { walls, glass, dress, level } = work,
    light = v1 - 0.5,
    double = u1 - u0 > 1.5;
  use(work, 'frame');
  walls.slab([u0, u0 + 0.08], [v0, v1], [back - 0.02, back + 0.05], SIDE.front + SIDE.right);
  walls.slab([u1 - 0.08, u1], [v0, v1], [back - 0.02, back + 0.05], SIDE.front + SIDE.left);
  walls.slab([u0, u1], [light, light + 0.08], [back - 0.02, back + 0.05], SIDE.front + SIDE.top + SIDE.bottom);
  walls.slab([u0, u1], [v1 - 0.07, v1], [back - 0.02, back + 0.05], SIDE.front + SIDE.bottom);
  const hall = { kind: ROOM.stair, u: u0, v: v0, width: u1 - u0 + 0.6, height: v1 - v0 + 0.4, seed: dress.seed, colour: HALL_SHADES[0] };
  addPane(glass, [u0 + 0.08, u1 - 0.08], [light + 0.08, v1 - 0.07], back, hall);
  use(work, 'door', dress.wear * 0.7);
  walls.panel(u0 + 0.08, v0, u1 - 0.08, light, back);
  if (level !== LEVEL.near) return;
  const leaves = double ? 2 : 1,
    wide = (u1 - u0 - 0.16) / leaves;
  for (let leaf = 0; leaf < leaves; leaf++) {
    const left = u0 + 0.08 + wide * leaf;
    for (const [low, high] of [
      [0.18, 0.85],
      [1.05, light - v0 - 0.16],
    ]) {
      const [a, b] = [left + 0.14, left + wide - 0.14];
      walls.slab([a, b], [v0 + low, v0 + high], [back, back + 0.025], SIDE.noBack);
      walls.slab([a + 0.07, b - 0.07], [v0 + low + 0.07, v0 + high - 0.07], [back, back + 0.045], SIDE.noBack);
    }
    walls.use(SURFACE.metal, [0.5, 0.42, 0.24], 0.2, dress.seed);
    const knob = leaf ? left + 0.1 : left + wide - 0.12;
    walls.slab([knob - 0.02, knob + 0.02], [v0 + 0.95, v0 + 1.1], [back, back + 0.08], SIDE.noBack);
    use(work, 'door', dress.wear * 0.7);
  }
  if (double) walls.slab([(u0 + u1) / 2 - 0.02, (u0 + u1) / 2 + 0.02], [v0, light], [back, back + 0.03], SIDE.noBack);
}

/**
 * Builds steps up to a door from the pavement, with a rail each side.
 *
 * @param {import('./city-window.js').HouseWork} work The house.
 * @param {number[]} across Their left and right, metres along the front.
 * @param {number} high How high the door stands, metres.
 */
export function buildSteps(work, [u0, u1], high) {
  const { walls, level } = work,
    count = Math.max(1, Math.round(high / 0.17));
  use(work, 'trim');
  for (let i = 0; i < count; i++) {
    const depth = 0.3 * (count - i);
    walls.slab([u0, u1], [(high * i) / count, (high * (i + 1)) / count], [0, depth], SIDE.noBack);
  }
  if (count < 3 || level === LEVEL.far) return;
  use(work, 'iron');
  const run = 0.3 * count;
  for (const u of [u0 + 0.06, u1 - 0.06]) {
    walls.bar([u, 0.9, run - 0.12], [u, high + 0.9, 0.12], 0.02);
    const posts = level === LEVEL.near ? count + 1 : 2;
    for (let i = 0; i < posts; i++) {
      const t = i / (posts - 1),
        out = run - 0.12 - (run - 0.24) * t;
      walls.bar([u, Math.min(high, Math.floor(t * count) * (high / count)), out], [u, 0.9 + high * t, out], 0.012);
    }
  }
}
