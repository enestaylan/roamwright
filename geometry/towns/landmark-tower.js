/**
 * A tower of the first age of tall houses for a town of today: it steps back as it rises, ribs of stone run up between its windows from
 * the street to each step, and a crown of smaller steps carries a mast. A maker for `planQuarter({ landmarks })`. Worker-safe.
 *
 * ```js
 * const { walls, glass } = buildSteppedTower({ x: 0, z: 0, size: [38, 34], height: 180 }); // or a maker for `planQuarter({ landmarks })`
 * ```
 *
 * @level whole
 * @need a stepped tower with a mast in a town of today
 * @module
 */

import { CityFaces, ROOM, SIDE, SURFACE } from '../builder/city-surface.js';
import { LEVEL, addPane } from './city-window.js';
import { C } from '../builder/primitives.js';

const STONE = C(0xb3a88f),
  PALE = C(0xc9c0aa),
  SPANDREL = [0.1, 0.095, 0.09],
  STEEL = C(0x8f979c);
const STOREY = 3.7; // metres
const BAY = 3.1;
const RIB = Object.freeze({ wide: 0.8, out: 0.4 });

/** The steps of the tower, from the street up: the share of its breadth it has there, and the share of its height at which that ends. */
export const TOWER_STEPS = Object.freeze([
  [1, 0.2],
  [0.84, 0.46],
  [0.68, 0.72],
  [0.52, 0.86],
]);

// One side of one step: between its ribs a pane and a dark panel to each storey.
function buildSide({ walls, glass, level }, half, foot, top, step, side) {
  const bays = Math.max(2, Math.round((half * 2 - RIB.wide) / BAY)),
    wide = (half * 2 - RIB.wide) / bays,
    storeys = Math.max(1, Math.round((top - foot) / STOREY)),
    storey = (top - foot) / storeys,
    fine = level !== LEVEL.far;
  walls.use(SURFACE.stone, STONE, 0.35);
  if (!fine) walls.panel(0, foot, half * 2, top);
  for (let i = 0; i <= bays; i++) {
    const u = i * wide,
      corner = i === 0 || i === bays;
    if (fine) walls.slab([u, u + RIB.wide], [foot, top + (corner ? 0.4 : 1.1)], [-0.2, corner ? 0 : RIB.out], SIDE.noBack - SIDE.bottom);
    else if (!corner) walls.panel(u, foot, u + RIB.wide, top, 0.05);
    if (i === bays) break;
    const across = [u + RIB.wide, u + wide],
      middle = (across[0] + across[1]) / 2;
    walls.use(SURFACE.metal, SPANDREL, 0.2);
    if (fine) walls.panel(across[0], foot, across[1], top, -0.14);
    for (let k = 0; k < storeys; k++) {
      const v = foot + k * storey,
        high = v + storey - 0.35,
        room = { kind: ROOM.office, u, v, width: wide, height: storey, seed: 90 + step * 8 + side, colour: STONE };
      for (const [a, b] of [
        [across[0] + 0.05, middle - 0.09],
        [middle + 0.09, across[1] - 0.05],
      ])
        addPane(glass, [a, b], [v + 1, high], fine ? -0.1 : 0.03, room);
    }
    walls.use(SURFACE.stone, STONE, 0.35);
    if (fine) walls.slab([middle - 0.08, middle + 0.08], [foot, top], [-0.14, 0.12], SIDE.front + SIDE.left + SIDE.right);
  }
  if (!fine) return;
  walls.use(SURFACE.stone, PALE, 0.3);
  walls.slab([0.2, half * 2 - 0.2], [top - 0.3, top + 0.4], [-0.3, 0.12]);
}

// The way in: a tall opening of glass with a stone surround.
function buildDoorway({ walls, glass }, half) {
  walls.use(SURFACE.stone, PALE, 0.3);
  walls.slab([half - 4.2, half + 4.2], [0, 8.6], [0, 0.9]);
  addPane(glass, [half - 2.9, half + 2.9], [0.1, 7.2], 0.94, {
    kind: ROOM.lobby,
    u: half - 2.9,
    v: 0.1,
    width: 5.8,
    height: 7.1,
    seed: 71,
    colour: STONE,
  });
  walls.use(SURFACE.metal, STEEL, 0.1);
  for (const u of [-2.9, -1.45, 0, 1.45, 2.9]) walls.slab([half + u - 0.06, half + u + 0.06], [0, 7.2], [0.9, 1.04]);
  walls.slab([half - 3.6, half + 3.6], [3, 3.3], [0.9, 3], SIDE.all - SIDE.back);
}

/**
 * Builds a stepped tower.
 *
 * @param {import('./city-quarter.js').Landmark} spec Where it stands: `x`, `y` and `z` of its middle, `yaw`, its `size` (the shorter side is
 *   its breadth) and its `height` to the mast's foot, metres.
 * @param {object} [options]
 * @param {number} [options.level=0] How finely, a number of `LEVEL` (city-window.js).
 * @param {readonly number[][]} [options.steps=TOWER_STEPS] Its steps.
 * @returns {{ walls: ReturnType<CityFaces['parts']>, glass: ReturnType<CityFaces['parts']> }} Its faces, the panes apart, as `buildHouse`
 *   gives a house's.
 */
export function buildSteppedTower({ x, y = 0, z, yaw = 0, size, height }, { level = LEVEL.near, steps = TOWER_STEPS } = {}) {
  const work = { walls: new CityFaces(), glass: new CityFaces({ panes: true }), level },
    { walls, glass } = work,
    breadth = Math.min(...size),
    middle = { x, y, z, ax: Math.cos(yaw), az: Math.sin(yaw), nx: -Math.sin(yaw), nz: Math.cos(yaw) };
  walls.seed = glass.seed = 90;
  let foot = 0;
  steps.forEach(([share, end], step) => {
    const half = (breadth * share) / 2,
      top = height * end;
    for (let side = 0; side < 4; side++) {
      const angle = yaw + (side * Math.PI) / 2,
        [ax, az] = [Math.cos(angle), Math.sin(angle)],
        frame = { x: x - ax * half - az * half, y, z: z - az * half + ax * half, ax, az, nx: -az, nz: ax };
      walls.place(frame);
      glass.place(frame);
      buildSide(work, half, foot, top, step, side);
      if (step === 0 && side === 0 && level !== LEVEL.far) buildDoorway(work, half);
    }
    walls.place(middle);
    walls.use(SURFACE.felt, C(0x8a857a), 0.4);
    walls.slab([-half, half], [top - 0.1, top], [-half, half], SIDE.top);
    foot = top;
  });
  // the crown: blocks one on another, ribbed as the tower is, then the mast
  let half = (breadth * steps.at(-1)[0] * 0.72) / 2;
  const blocks = 4,
    rise = (height - foot) / blocks;
  for (let i = 0; i < blocks; i++) {
    walls.use(SURFACE.stone, i % 2 ? PALE : STONE, 0.3);
    walls.slab([-half, half], [foot, foot + rise], [-half, half], SIDE.all - SIDE.bottom);
    if (level !== LEVEL.far)
      for (const share of [-0.6, 0, 0.6]) {
        walls.use(SURFACE.stone, PALE, 0.25);
        walls.slab(
          [half * share - 0.3, half * share + 0.3],
          [foot, foot + rise + 0.5],
          [-half - 0.25, half + 0.25],
          SIDE.all - SIDE.bottom,
        );
        walls.slab(
          [-half - 0.25, half + 0.25],
          [foot, foot + rise + 0.5],
          [half * share - 0.3, half * share + 0.3],
          SIDE.all - SIDE.bottom,
        );
      }
    foot += rise;
    half *= 0.74;
  }
  walls.use(SURFACE.metal, STEEL, 0.15);
  walls.turned(
    [0, foot, 0],
    [
      [half, 0],
      [half * 0.6, height * 0.02],
      [0.34, height * 0.05],
      [0.1, height * 0.16],
    ],
    { sides: 10 },
  );
  walls.use(SURFACE.lamp, [1, 0.09, 0.05], 0);
  walls.drum([0, foot + height * 0.16, 0], 0.4, [0.16, 0.16], { sides: 6 });
  return { walls: walls.parts(), glass: glass.parts() };
}
