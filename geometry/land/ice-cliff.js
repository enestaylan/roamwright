/**
 * Fractured glacial ice cliff and shard geometry: shard-faceted leaning ice wall with clear break
 * windows, removable central ice plug with jagged rim teeth, hollow backing cavity with internal
 * crack veils and socket, fallen and burst ice blocks, brittle puddle sheets, and entombed silhouette
 * figures. Pure geometry assembly into `GB` builders; worker-safe.
 *
 * ```js
 * const field = createIceCliffField(),
 *   parts = { solid: new GB(), pane: new GB(), plug: new GB(), teeth: new GB() };
 * await buildIceCliffSheetPaced(field, { x: 0, z: 0 }, groundAt, { random: mulberry32(4), into: parts, breathe: async () => {} });
 * ```
 *
 * @level part
 * @need a wall of glacier ice, clear in places, with a hollow behind it
 * @module
 */

import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { defaultRockHash as defaultHash } from '../shapes/creased-sheet.js';
import { defaultValueNoise } from '../builder/defaults.js';
import { jointed } from './strata-rocks.js';

/** Default dimensions, shard cell size, clear-window patch, plug cavity and veil depths (metres). */
export const ICE_CLIFF_DEFAULTS = Object.freeze({
  half: 33,
  ends: 12,
  tall: 21,
  lean: 0.24,
  bury: 1.2,
  bow: 9,
  top: 6,
  back: 17,
  step: 0.5,
  shard: Object.freeze([3.6, 5]),
  clear: Object.freeze({ x: 1.5, y: 4.2, rx: 12.5, ry: 6.6 }),
  plug: Object.freeze({ x: 1, half: 2.6, top: 6.4 }),
  deep: 6.5,
  veils: Object.freeze([0.36, 0.68]),
  bodies: 13,
  fleshHex: 0x14161a,
  depthsHex: 0x1c4660,
  ups: Object.freeze([...Array.from({ length: 25 }, (_, i) => (i / 24) * 0.56), ...Array.from({ length: 11 }, (_, i) => 0.6 + i * 0.04)]),
  topRows: 3,
  backRows: 4,
});

const _n = [0, 0, 0];

/**
 * Emit one flat-shaded triangle `(first, second, third)` (in local coordinates offset by `origin`) with per-vertex
 * linear RGB / skin channels `(toneA, toneB, toneC)`.
 *
 * @param {Pick<import('../builder/builder.js').GB, 'raw'>} builder - Destination geometry builder.
 * @param {{ x: number, z: number }} origin - World origin offset `{ x, z }`.
 * @param {number[]} first - First vertex `[x, y, z]`.
 * @param {number[]} second - Second vertex `[x, y, z]`.
 * @param {number[]} third - Third vertex `[x, y, z]`.
 * @param {number[]} toneA - First vertex colour/channel triple.
 * @param {number[]} toneB - Second vertex colour/channel triple.
 * @param {number[]} toneC - Third vertex colour/channel triple.
 */
export function iceFacet(builder, origin, first, second, third, toneA, toneB, toneC) {
  const ux = second[0] - first[0];
  const uy = second[1] - first[1];
  const uz = second[2] - first[2];
  const vx = third[0] - first[0];
  const vy = third[1] - first[1];
  const vz = third[2] - first[2];
  _n[0] = uy * vz - uz * vy;
  _n[1] = uz * vx - ux * vz;
  _n[2] = ux * vy - uy * vx;
  const len = Math.hypot(_n[0], _n[1], _n[2]) || 1;
  builder.raw(origin.x + first[0], first[1], origin.z + first[2], _n[0] / len, _n[1] / len, _n[2] / len, toneA[0], toneA[1], toneA[2]);
  builder.raw(origin.x + second[0], second[1], origin.z + second[2], _n[0] / len, _n[1] / len, _n[2] / len, toneB[0], toneB[1], toneB[2]);
  builder.raw(origin.x + third[0], third[1], origin.z + third[2], _n[0] / len, _n[1] / len, _n[2] / len, toneC[0], toneC[1], toneC[2]);
}

/**
 * Compute finite-difference vertex normals across a column-major `[point, tone]` grid, storing each
 * unit normal as `entry[2]`.
 *
 * @param {Array<Array<[number[], number[], number[]?]>>} grid - Column-major surface grid.
 * @returns {Array<Array<[number[], number[], number[]]>>} The same grid with normals attached.
 */
export function computeGridNormals(grid) {
  const last = grid.length - 1;
  const top = grid[0].length - 1;
  grid.forEach((column, i) =>
    column.forEach((entry, r) => {
      const a = grid[Math.min(last, i + 1)][r][0];
      const b = grid[Math.max(0, i - 1)][r][0];
      const c = column[Math.min(top, r + 1)][0];
      const d = column[Math.max(0, r - 1)][0];
      const ux = a[0] - b[0];
      const uy = a[1] - b[1];
      const uz = a[2] - b[2];
      const vx = c[0] - d[0];
      const vy = c[1] - d[1];
      const vz = c[2] - d[2];
      const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      const len = Math.hypot(n[0], n[1], n[2]) || 1;
      entry[2] = [n[0] / len, n[1] / len, n[2] / len];
    }),
  );
  return grid;
}

/**
 * Emit the two smooth-shaded triangles of cell `(i, r)` from a normal-populated column-major `grid`.
 *
 * @param {Pick<import('../builder/builder.js').GB, 'raw'>} builder - Destination geometry builder.
 * @param {{ x: number, z: number }} origin - World origin offset `{ x, z }`.
 * @param {Array<Array<[number[], number[], number[]]>>} grid - Normal-populated grid.
 * @param {number} i - Column index.
 * @param {number} r - Row index.
 */
export function emitGridCell(builder, origin, grid, i, r) {
  const a = grid[i][r];
  const b = grid[i + 1][r];
  const c = grid[i + 1][r + 1];
  const d = grid[i][r + 1];
  for (const [p, tone, n] of [a, b, c, a, c, d]) {
    builder.raw(origin.x + p[0], p[1], origin.z + p[2], n[0], n[1], n[2], tone[0], tone[1], tone[2]);
  }
}

/**
 * Create the deterministic surface field for a fractured ice cliff (height, plan taper, clear-ice
 * patch mask, crevasses, faceted Voronoi-like shard planes, leaning face depth, and skin channels).
 *
 * @param {Partial<typeof ICE_CLIFF_DEFAULTS> & {
 *   noise?: (x: number, z: number, salt: number) => number,
 *   hash?: (x: number, y: number, salt: number) => number,
 * }} [options]
 * @returns {{
 *   cfg: typeof ICE_CLIFF_DEFAULTS,
 *   plan: (x: number) => number,
 *   rise: (x: number) => number,
 *   heightAt: (x: number) => number,
 *   clearAt: (x: number, y: number) => number,
 *   crevasse: (x: number, y: number) => number,
 *   inPlug: (x: number, y: number) => boolean,
 *   depthAt: (x: number, y: number) => number,
 *   shardAt: (x: number, y: number) => number,
 *   faceZ: (x: number, y: number) => number,
 *   skinAt: (x: number, y: number, h: number) => [number, number, number],
 * }}
 */
export function createIceCliffField(options = {}) {
  const cfg = { ...ICE_CLIFF_DEFAULTS, ...options };
  const vnoise = options.noise ?? defaultValueNoise();
  const hash2 = options.hash ?? defaultHash();
  const { half: HALF, ends: ENDS, tall: TALL, lean: LEAN, bow: BOW, shard: SHARD, clear: CLEAR, plug: PLUG, deep: DEEP } = cfg;

  const blocky = (n, steps) => jointed(n, steps, 0.72);
  const plan = x => Math.sqrt(Math.max(0, 1 - (x / HALF) ** 2));
  const rise = x => blocky(sstep(HALF, HALF - ENDS, Math.abs(x)), 3);
  const heightAt = x => TALL * rise(x) * (0.86 + 0.22 * blocky(vnoise(x * 0.07, 4.4, 707), 3));
  const clearAt = (x, y) =>
    1 -
    Math.hypot((x - CLEAR.x) / CLEAR.rx, (y - CLEAR.y) / CLEAR.ry) +
    0.4 * (vnoise(x * 0.16, y * 0.2, 733) - 0.5) +
    0.18 * (vnoise(x * 0.5, y * 0.5, 734) - 0.5);
  const crevasse = (x, y) => sstep(0.12, 0.03, Math.abs(vnoise(x * 0.11, 9.1, 704) - 0.5)) * sstep(0.3, 2.5, y);
  const inPlug = (x, y) => y < PLUG.top && Math.abs(x - PLUG.x) < PLUG.half * (1 - 0.3 * (Math.max(0, y) / PLUG.top) ** 2);
  const depthAt = (x, y) => 0.35 + DEEP * sstep(-0.05, 0.55, clearAt(x, y));

  function shardAt(x, y) {
    const gx = x / SHARD[0];
    const gy = y / SHARD[1];
    const ix = Math.floor(gx);
    const iy = Math.floor(gy);
    let furthest = -1e9;
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++) {
        const jx = ix + dx;
        const jy = iy + dy;
        const ox = gx - jx - hash2(jx, jy, 741);
        const oy = gy - jy - hash2(jx, jy, 742);
        const tilted = 1.1 * (hash2(jx, jy, 744) - 0.5) * ox * SHARD[0] + 0.7 * (hash2(jx, jy, 745) - 0.5) * oy * SHARD[1];
        furthest = Math.max(furthest, 2.2 * hash2(jx, jy, 743) + tilted - 9 * Math.max(0, Math.hypot(ox, oy) - 0.85));
      }
    return furthest - 1.4;
  }

  function faceZ(x, y) {
    const broken = sstep(0.3, -0.25, clearAt(x, y));
    const tower = 3.4 * (blocky(vnoise(x * 0.075, 2.3, 701), 3) - 0.45);
    const ledge = 1.5 * blocky(clamp(y / TALL + 0.2 * (vnoise(x * 0.06, 6.6, 702) - 0.5), 0, 1), 4);
    const swell = 0.5 * (vnoise(x * 0.12, y * 0.12, 708) - 0.5);
    return -BOW * (1 - plan(x)) - LEAN * Math.max(0, y) + (tower - ledge + shardAt(x, y) - 3 * crevasse(x, y)) * broken + swell;
  }

  function skinAt(x, y, h) {
    const c = clearAt(x, y);
    const ring = c > 0 ? sstep(0.3, 0, c) : sstep(-0.22, 0, c);
    const rotten =
      (0.12 + 0.8 * sstep(0.3, 0.7, vnoise(x * 0.13, y * 0.13, 709)) + 0.3 * sstep(0.55, 1, y / h)) * (1 - 0.85 * crevasse(x, y));
    const quiet = c > 0.1 ? 0.28 : 1;
    return [
      clamp(Math.max(rotten * sstep(0.05, -0.2, c), ring * 0.9), 0, 1),
      0.9 * quiet * sstep(0.56, 0.74, vnoise(x * 0.045 + y * 0.03, y * 0.3, 705)),
      quiet * sstep(0.55, 0.8, vnoise(x * 0.19, y * 0.06, 706)) * sstep(0.75, 0.1, y / h),
    ];
  }

  return { cfg, vnoise, blocky, plan, rise, heightAt, clearAt, crevasse, inPlug, depthAt, shardAt, faceZ, skinAt };
}

/**
 * Populate the ice cliff's outer sheet builders (`into.solid`, `into.pane`, `into.plug`, `into.teeth`)
 * from an ice cliff field.
 *
 * @param {ReturnType<typeof createIceCliffField>} field - Ice cliff surface field.
 * @param {{ x: number, z: number }} origin - Cliff world origin.
 * @param {(x: number, z: number) => number} ground - Local ground elevation sampler `(x, z) => y` in metres.
 * @param {() => number} random - Deterministic PRNG in `[0, 1)`.
 * @param {{ solid: object, pane: object, plug: object, teeth: object }} into - Destination builders.
 */
export function buildIceCliffSheet(field, origin, ground, random, into) {
  for (const _ of iceCliffSheetStages(field, origin, ground, random, into)) {
    // Synchronous callers consume all columns in the current frame.
  }
}

/**
 * Build the same outer sheet while giving the renderer time between batches of columns.
 *
 * @param {ReturnType<typeof createIceCliffField>} field - Ice cliff surface field.
 * @param {{ x: number, z: number }} origin - Cliff world origin.
 * @param {(x: number, z: number) => number} ground - Local ground elevation sampler in metres.
 * @param {object} options
 * @param {() => number} options.random - Deterministic PRNG in `[0, 1)`.
 * @param {{ solid: object, pane: object, plug: object, teeth: object }} options.into - Destination builders.
 * @param {() => Promise<void>} options.breathe - Yield to the renderer when the frame budget is spent.
 */
export async function buildIceCliffSheetPaced(field, origin, ground, { random, into, breathe }) {
  for (const _ of iceCliffSheetStages(field, origin, ground, random, into)) await breathe();
}

function* iceCliffSheetStages(field, origin, ground, random, into) {
  const { cfg, vnoise, blocky, plan, rise, heightAt, clearAt, inPlug, faceZ, skinAt } = field;
  const { half: HALF, bury: BURY, bow: BOW, top: TOP, back: BACK, step: STEP, ups: UPS, topRows: TOP_ROWS, backRows: BACK_ROWS } = cfg;
  const columns = [];
  for (let x = -HALF; x <= HALF + 1e-6; x += STEP) columns.push(x);
  const rows = UPS.length + TOP_ROWS + BACK_ROWS;
  const footAt = x => ground(x, -BOW * (1 - plan(x)));
  const columnsPerBatch = 16;
  const grid = [];
  for (const x of columns) {
    const foot = footAt(x);
    const height = heightAt(x);
    const top = foot + height;
    const brow = faceZ(x, height);
    const far = brow - TOP * plan(x) - 1;
    const end = far - BACK * plan(x) - 2;
    const crust = [0.95, 0.15, 0];
    grid.push(
      Array.from({ length: rows }, (_, r) => {
        if (r < UPS.length) {
          const y = -BURY + (height + BURY) * UPS[r];
          return [[x, foot + y, faceZ(x, y)], skinAt(x, y, Math.max(height, 1))];
        }
        if (r < UPS.length + TOP_ROWS) {
          const z = lerp(brow, far, (r - UPS.length + 1) / TOP_ROWS);
          return [[x, top + 1.3 * (vnoise(x * 0.23, z * 0.23, 710) - 0.5) * rise(x), z], crust];
        }
        const t = (r - UPS.length - TOP_ROWS + 1) / BACK_ROWS;
        return [[x, lerp(top, ground(x, end) - BURY, 0.45 * t + 0.55 * blocky(t, 3)), lerp(far, end, t)], crust];
      }),
    );
    if (grid.length % columnsPerBatch === 0) yield;
  }
  computeGridNormals(grid);
  yield;
  const NEAR = 0.06;
  for (let i = 0; i < grid.length; i++) {
    const column = grid[i];
    const x = columns[i];
    const h = heightAt(x);
    for (let r = 1; r < UPS.length - 1; r++) {
      const y = -BURY + (h + BURY) * UPS[r];
      const n = [-(faceZ(x + NEAR, y) - faceZ(x - NEAR, y)), -(faceZ(x, y + NEAR) - faceZ(x, y - NEAR)), 2 * NEAR];
      const len = Math.hypot(n[0], n[1], n[2]);
      column[r][2] = [n[0] / len, n[1] / len, n[2] / len];
    }
    if ((i + 1) % columnsPerBatch === 0) yield;
  }
  const plugged = new Set();
  for (let i = 0; i < columns.length - 1; i++) {
    for (let r = 0; r < rows - 1; r++) {
      const x = columns[i] + STEP / 2;
      const y = r < UPS.length - 1 ? -BURY + (heightAt(x) + BURY) * (UPS[r] + UPS[r + 1]) * 0.5 : 1e3;
      const clear = clearAt(x, y) > 0;
      if (clear && inPlug(x, y)) plugged.add(i + ',' + r);
      emitGridCell(clear ? (inPlug(x, y) ? into.plug : into.pane) : into.solid, origin, grid, i, r);
    }
    if ((i + 1) % columnsPerBatch === 0) yield;
  }
  const sharp = [0.3, 0.1, 0.5];
  for (const key of plugged) {
    const [i, r] = key.split(',').map(Number);
    const corners = [grid[i][r], grid[i + 1][r], grid[i + 1][r + 1], grid[i][r + 1]];
    const mid = [0, 1, 2].map(k => (corners[0][0][k] + corners[2][0][k]) / 2);
    [
      [i, r - 1],
      [i + 1, r],
      [i, r + 1],
      [i - 1, r],
    ].forEach(([ni, nr], side) => {
      if (plugged.has(ni + ',' + nr) || nr < 0) return;
      const a = corners[side];
      const b = corners[(side + 1) % 4];
      const reach = 0.5 + random() * 1.1;
      const tip = [0, 1, 2].map(
        k => lerp((a[0][k] + b[0][k]) / 2, mid[k], reach) + (k === 2 ? (random() - 0.5) * 0.5 : (random() - 0.5) * 0.3),
      );
      iceFacet(into.teeth, origin, a[0], b[0], tip, a[1], b[1], sharp);
    });
  }
}

/**
 * Populate the hollow cavity behind the clear ice pane (`into.deep`, `into.veils`, `into.socket`):
 * back wall, ice floor, internal hanging crack veils, and recessed cavity socket behind the plug.
 *
 * @param {ReturnType<typeof createIceCliffField>} field - Ice cliff surface field.
 * @param {{ x: number, z: number }} origin - Cliff world origin.
 * @param {(x: number, z: number) => number} ground - Local ground elevation sampler `(x, z) => y` in metres.
 * @param {{ deep: object, socket: object, veils: object[] }} into - Destination builders.
 */
export function buildIceHollow(field, origin, ground, into) {
  const { cfg, vnoise, clearAt, depthAt, faceZ } = field;
  const { bury: BURY, step: STEP, clear: CLEAR, plug: PLUG, veils: VEILS } = cfg;
  const x0 = CLEAR.x - CLEAR.rx * 1.25;
  const x1 = CLEAR.x + CLEAR.rx * 1.25;
  const y1 = CLEAR.y + CLEAR.ry * 1.25;
  const columns = [];
  const heights = [];
  for (let x = x0; x <= x1; x += STEP) columns.push(x);
  for (let y = -BURY; y <= y1; y += 0.7) heights.push(y);
  const sheet = (share, tone) =>
    computeGridNormals(columns.map(x => heights.map(y => [[x, ground(x, 0) + y, faceZ(x, y) - depthAt(x, y) * share], tone(x, y)])));
  const wall = sheet(1, (x, y) => [0.1 + 0.25 * vnoise(x * 0.4, y * 0.4, 721), 0.25 * sstep(0.6, 0.8, vnoise(x * 0.07, y * 0.4, 722)), 0]);
  for (let i = 0; i < columns.length - 1; i++)
    for (let r = 0; r < heights.length - 1; r++)
      if (clearAt(columns[i] + STEP / 2, heights[r] + 0.35) > -0.14) emitGridCell(into.deep, origin, wall, i, r);
  VEILS.forEach((share, k) => {
    const veil = sheet(share, (x, y) => [
      0.06 * vnoise(x * 0.5, y * 0.5, 723 + k),
      0,
      0.2 * sstep(0.6, 0.85, vnoise(x * 0.2, y * 0.1, 725 + k)),
    ]);
    for (let i = 0; i < columns.length - 1; i++)
      for (let r = 0; r < heights.length - 1; r++) {
        const x = columns[i] + STEP / 2;
        const y = heights[r] + 0.35;
        if (clearAt(x, y) > 0.14 && !(Math.abs(x - PLUG.x) < PLUG.half + 1.4 && y < PLUG.top + 1.2))
          emitGridCell(into.veils[k], origin, veil, i, r);
      }
  });
  const socket = sheet(0, (x, y) => [0.04, 0.1, 0.5 + 0.4 * vnoise(x * 0.6, y * 0.6, 727)]);
  const within = (x, y) => 1 - Math.max(Math.abs(x - PLUG.x) / (PLUG.half * (1 - 0.3 * (Math.max(0, y) / PLUG.top) ** 2)), y / PLUG.top);
  socket.forEach((column, i) => column.forEach(([point], r) => (point[2] -= 0.02 + 3.2 * sstep(0, 0.4, within(columns[i], heights[r])))));
  computeGridNormals(socket);
  for (let i = 0; i < columns.length - 1; i++)
    for (let r = 0; r < heights.length - 1; r++)
      if (within(columns[i] + STEP / 2, heights[r] + 0.35) > 0.02) emitGridCell(into.socket, origin, socket, i, r);
  const floor = computeGridNormals(
    columns.map(x =>
      [0, 0.5, 1].map(t => [
        [x, ground(x, 0) + 0.05, faceZ(x, 0) - depthAt(x, 0) * t],
        [0.35, 0.2, 0.3],
      ]),
    ),
  );
  for (let i = 0; i < columns.length - 1; i++)
    if (clearAt(columns[i] + STEP / 2, 0) > -0.14) for (const r of [0, 1]) emitGridCell(into.deep, origin, floor, i, r);
}
