/**
 * Walled courtyard gardens for planned towns: rendered perimeter wall with brick plinth, stone coping and pointed-arch
 * gate, four-quarter layout cut by paved walks and stone-lined water rills meeting at a central square pool, a pillared
 * pavilion closing the long walk (domed, or under a tiled pyramid), sunken raked flower and shrub beds bordered by clipped
 * hedges, shade trees along the walls, benches, water planes, and colliders. Worker-safe.
 * @module
 */

import { dim } from '../math/color.js';
import { mulberry32 as defaultRandom, pickR as defaultPick } from '../math/random.js';
import { TAU } from '../math/scalar.js';
import { createHouseKit } from './house-kit.js';
import { kitTilled as defaultKitTilled } from './house-kit-marks.js';
import { createPlantList as defaultCreatePlantList } from './plant-garden.js';
import { C as defaultColor, createUnitShapes, TRS as defaultTransform } from './primitives.js';
import { createTownWorks, DEFAULT_TOWN_PROPS, placeInTown, townFacing } from './town-works.js';

const WALL_H = 3.4; // perimeter wall height, metres
const WALK = 3; // main paved walk width, metres
const WALK_CLEAR = WALK / 2 + 1; // no perimeter tree within this of the gate walk's line: a trunk there would stand in its rill
const RILL = 0.6; // stone-lined water rill width down each walk, metres
const POOL = 8; // central square pool side length, metres
const GATE = 3.6; // clear gate opening width, metres

const HEDGE_STEP = 1.2; // metres of clipped border per hedge segment
const DRIFT_BAND = 1.4; // metres inside the hedge reserved for flower drifts
const SHRUB_ROOM = 0.45; // minimum clearance between shrub canopies, metres
const SHRUBS_PER_M2 = 0.55;
const TREE_CHANCE = 0.1; // share of bed shrubs grown as small ornamental trees on bare trunks
const RAKE = 1.2; // raked-earth strip pitch across sunken beds, metres

const DEFAULT_PALETTE = {
  dressed: [0xd9cfb4, 0xcfc4a8, 0xe2d9c2],
  fired: [0x9a6a4a, 0x8e5f42, 0xa5765a],
  domes: [0x2f6f80, 0x3a7a8a, 0xd8d0bc],
  timber: [0x5a4632, 0x4a3828, 0x6a5238],
  brass: 0xb08b46,
  earth: 0xa8916c,
  water: 0x2a6f78,
  leaf: [0x3d5c32, 0x4b6a3c, 0x2e4a28],
  bloom: [0xc44838, 0xd8963a, 0xd8c8a0, 0x8e4a7a],
};
const DEFAULT_RENDER = [0xebe3d0, 0xe4d9c0, 0xf0e9da];

/**
 * Returns a point `s` metres along the perimeter of rectangle `[x0, x1, z0, z1]`, starting at `(x0, z0)`.
 * @param {[number, number, number, number]} rect - Rectangle bounds `[x0, x1, z0, z1]` in metres.
 * @param {number} s - Distance along the perimeter in metres.
 * @returns {[number, number]} Coordinates `[x, z]` on the rectangle rim.
 */
export function alongRim([x0, x1, z0, z1], s) {
  const w = x1 - x0;
  const d = z1 - z0;
  if (s < w) return [x0 + s, z0];
  if ((s -= w) < d) return [x1, z0 + s];
  if ((s -= d) < w) return [x1 - s, z1];
  return [x0, z1 - (s - w)];
}

/**
 * Creates a walled town-garden builder bound to unit shapes, house-kit primitives, props, palettes and plant collection.
 * @param {object} [options] - Geometry, house-kit, prop, palette and plant-collector bindings.
 * @param {object} [options.shapes] - Unit shapes (`{ box, cyl6, cyl16, dome16, pyr, sph, taper }`).
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] - Linear RGB colour helper.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @param {(rng: () => number, list: Array<any>) => any} [options.pick] - Seeded array picker.
 * @param {(seed: number) => () => number} [options.random] - Seeded PRNG factory (`mulberry32`) for bed-local planting streams.
 * @param {Function} [options.archRing] - House-kit `archRing` builder.
 * @param {Function} [options.facePut] - House-kit `facePut` helper.
 * @param {Function} [options.kitPush] - House-kit `kitPush(x, y, z, ry)` helper.
 * @param {Function} [options.kitPop] - House-kit `kitPop()` helper.
 * @param {Function} [options.kitTilled] - House-kit raked-earth decal helper (`kitTilled`).
 * @param {Function} [options.kitAt] - House-kit `kitAt` prop placer.
 * @param {import('three').Matrix4} [options.kitFrame] - House-kit current frame matrix (used by the default plant collector).
 * @param {Function} [options.facing] - Direction-to-yaw helper (`townFacing`).
 * @param {Function} [options.levelFloor] - Flat deck levelling helper (`createTownWorks().levelFloor`).
 * @param {Function} [options.benchProp] - Bench prop builder `(kit, rng) => void`.
 * @param {object} [options.palette] - Material palettes `{ dressed, fired, domes, timber, brass, earth, water, leaf, bloom }`,
 *   and `pavilionRoof`: `'dome'` (default: a drum, a dome in `domes[0]` and a brass finial) or `'pyramid'` (a tiled pyramid
 *   over the eaves in `domes[0]`, for a land of pitched roofs).
 * @param {number[]} [options.renderPalette] - sRGB hex plaster palette for perimeter walls and pavilion.
 * @param {() => Function} [options.createPlantList] - Factory returning a `plant(shape, tone, matrix)` collector with `.orders()`.
 * @returns {{
 *   gardenWall: (kit: object, w: number, d: number, col: number[], stone: number[], brick: number[], drop: number) => void,
 *   pavilion: (kit: object, rng: () => number, z: number, col: number[], stone: number[], dome: number[], timber: number[]) => void,
 *   beds: (kit: object, plant: Function, xa: number, xb: number, z0: number, z1: number) => void,
 *   walledGarden: (K: object, rng: () => number, u: number, v: number, w: number, d: number, palms: Array<number[]>, plant: Function) => void,
 *   townGardens: (K: object, rng: () => number, plan: object, palms: Array<number[]>) => void,
 * }} Garden building helpers.
 */
export function createTownGarden(options = {}) {
  const shapes = options.shapes ?? createUnitShapes();
  const color = options.color ?? defaultColor;
  const transform = options.transform ?? defaultTransform;
  const pick = options.pick ?? defaultPick;
  const random = options.random ?? defaultRandom;
  let kitFallback = null;
  const getKit = () => (kitFallback ??= createHouseKit({ shapes }));
  const archRing = options.archRing ?? getKit().archRing;
  const facePut = options.facePut ?? getKit().facePut;
  const kitPush = options.kitPush ?? getKit().kitPush;
  const kitPop = options.kitPop ?? getKit().kitPop;
  const kitTilled = options.kitTilled ?? defaultKitTilled;
  const kitAt = options.kitAt ?? getKit().kitAt;
  const kitFrame = options.kitFrame ?? null;
  const facing = options.facing ?? townFacing;
  let worksFallback = null;
  const getWorks = () => (worksFallback ??= createTownWorks({ shapes, color, transform, pick, kitAt }));
  const levelFloor = options.levelFloor ?? getWorks().levelFloor;
  const benchProp = options.benchProp ?? DEFAULT_TOWN_PROPS.bench;
  const palette = { ...DEFAULT_PALETTE, ...options.palette };
  const renderPalette = options.renderPalette ?? DEFAULT_RENDER;
  const createPlantList = options.createPlantList ?? (() => defaultCreatePlantList({ frame: kitFrame ?? getKit().kitFrame }));

  const setDown = (K, rng, u, v, ry, prop, y) => placeInTown(kitAt, K, rng, u, v, ry, prop, y);
  // A bed's own deterministic stream keyed by its corner so planting changes never perturb the rest of the town.
  const bedStream = (x0, z0) => random((Math.round(x0 * 37 + 1013) * 7919) ^ Math.round(z0 * 53 + 4099));

  function gardenWall(kit, w, d, col, stone, brick, drop) {
    const run = (len, x, z, ry) => {
      kit.stone.box(x, -drop - 0.6, z, len, drop + 1, 0.75, brick, ry);
      kit.wall.box(x, 0.4, z, len, WALL_H - 0.4, 0.6, col, ry);
      kit.stone.box(x, WALL_H, z, len + 0.1, 0.18, 0.8, stone, ry);
    };
    const side = (w - GATE) / 2;
    for (const s of [-1, 1]) {
      run(side, s * (GATE / 2 + side / 2), d / 2, 0);
      run(d, s * (w / 2), 0, Math.PI / 2);
      kit.stone.box(s * (GATE / 2 + 0.5), -drop - 0.6, d / 2, 1.1, drop + WALL_H + 3.5, 1, dim(col, 1.05));
    }
    run(w, 0, -d / 2, 0);
    archRing(kit.stone, facePut(0, 0, d / 2), stone, 0, WALL_H - 0.2, GATE / 2, 0, 0.3, 0.9, 0.3, shapes.box);
    kit.wall.box(0, WALL_H + 2, d / 2, GATE + 0.6, 0.9, 0.9, col);
  }

  function pavilion(kit, rng, z, col, stone, dome, timber) {
    const w = 11;
    const d = 6.5;
    const h = 4.2;
    kit.stone.box(0, -0.5, z, w + 1.4, 1.1, d + 1.4, dim(stone, 0.92));
    for (let k = 0; k < 3; k++) kit.stone.box(0, -0.5, z + d / 2 + 0.7 + 0.35 * (k + 0.5), 4, 0.6 - k * 0.2, 0.35, stone);
    for (let i = 0; i < 5; i++)
      for (const zz of [z + d / 2 - 0.4, z - d / 2 + 0.4]) {
        const x = -w / 2 + 0.5 + i * ((w - 1) / 4);
        kit.wood.add(shapes.cyl6, timber, transform(x, 0.6, zz, 0.32, h - 0.6, 0.32));
        kit.wood.add(shapes.taper, dim(timber, 1.2), transform(x, h - 0.55, zz, 0.75, 0.5, 0.75, 0, Math.PI));
      }
    kit.wood.box(0, h - 0.05, z, w + 0.4, 0.3, d + 0.4, timber);
    kit.wall.box(0, h + 0.25, z, w + 0.6, 0.35, d + 0.6, col);
    kit.wall.box(0, h + 0.6, z + d / 2 + 0.15, w + 0.6, 0.6, 0.3, col);
    if (palette.pavilionRoof === 'pyramid') {
      // A pavilion of a wet land: a pyramid of tile over its eaves in the roof colour, a fired finial at the peak.
      kit.roof.add(shapes.pyr, dome, transform(0, h + 0.5, z, w + 2, 3.4, d + 2));
      kit.stone.add(shapes.sph, dim(dome, 0.85), transform(0, h + 3.8, z, 0.35, 0.5, 0.35));
      return;
    }
    kit.stone.add(shapes.cyl16, col, transform(0, h + 0.6, z, 4.2, 1.4, 4.2));
    kit.roof.add(shapes.dome16, dome, transform(0, h + 1.95, z, 4.2, 3.6, 4.2));
    kit.stone.add(shapes.sph, color(palette.brass), transform(0, h + 3.7, z, 0.4, 0.6, 0.4));
  }

  function beds(kit, plant, xa, xb, z0, z1) {
    const x0 = Math.min(xa, xb);
    const x1 = Math.max(xa, xb);
    const rng = bedStream(x0, z0);
    const hedge = color(palette.leaf[1], 0.04, rng);
    kit.cloth.box((x0 + x1) / 2, -0.2, (z0 + z1) / 2, x1 - x0, 0.24, z1 - z0, [0.24, 0.18, 0.12]);
    for (let z = z0; z < z1 - 0.3; z += RAKE)
      kitTilled(kit, (x0 + x1) / 2, 0.05, z + Math.min(RAKE, z1 - z) / 2, x1 - x0, Math.min(RAKE, z1 - z));
    const border = (ax, az, bx, bz) => {
      const len = Math.hypot(bx - ax, bz - az);
      const n = Math.max(1, Math.round(len / HEDGE_STEP));
      const ry = Math.atan2(bx - ax, bz - az);
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        plant(
          'hedge',
          dim(hedge, 0.92 + rng() * 0.16),
          transform(ax + (bx - ax) * t, -0.06, az + (bz - az) * t, 0.66, 0.6 + rng() * 0.08, len / n + 0.3, ry),
        );
      }
    };
    const e = 0.35;
    border(x0 + e, z0 + e, x1 - e, z0 + e);
    border(x0 + e, z1 - e, x1 - e, z1 - e);
    border(x0 + e, z0 + e + 0.6, x0 + e, z1 - e - 0.6);
    border(x1 - e, z0 + e + 0.6, x1 - e, z1 - e - 0.6);

    const inner = [x0 + 0.9, x1 - 0.9, z0 + 0.9, z1 - 0.9];
    const perimeter = 2 * (inner[1] - inner[0] + inner[3] - inner[2]);
    for (let s = rng() * 1.5; s < perimeter; s += 1.1 + rng() * 1.1) {
      if (rng() < 0.15) continue;
      const [dx, dz] = alongRim(inner, s);
      const bloom = color(pick(rng, palette.bloom), 0.08, rng);
      const n = 2 + Math.floor(rng() * 3);
      for (let k = 0; k < n; k++) {
        const a = rng() * TAU;
        const r = rng() * 0.5;
        const sz = 0.45 + rng() * 0.3;
        const m = transform(dx + Math.cos(a) * r, -0.06, dz + Math.sin(a) * r, sz, sz * (0.9 + rng() * 0.5), sz, rng() * TAU);
        plant('shrub', color(pick(rng, palette.leaf), 0.1, rng), m);
        plant('bloom', dim(bloom, 0.9 + rng() * 0.2), m);
      }
    }

    const mx0 = x0 + DRIFT_BAND;
    const mx1 = x1 - DRIFT_BAND;
    const mz0 = z0 + DRIFT_BAND;
    const mz1 = z1 - DRIFT_BAND;
    if (mx1 <= mx0 || mz1 <= mz0) return;
    const want = Math.round((mx1 - mx0) * (mz1 - mz0) * SHRUBS_PER_M2);
    const placed = [];
    for (let tries = 0; placed.length < want && tries < want * 12; tries++) {
      const x = mx0 + rng() * (mx1 - mx0);
      const z = mz0 + rng() * (mz1 - mz0);
      const tree = rng() < TREE_CHANCE;
      const r = tree ? 0.9 + rng() * 0.4 : 0.35 + rng() * 0.4;
      let clear = true;
      for (let i = 0; i < placed.length && clear; i++) {
        const p = placed[i];
        clear = Math.hypot(p[0] - x, p[1] - z) > p[2] + r + SHRUB_ROOM * rng();
      }
      if (!clear) continue;
      placed.push([x, z, r]);
      const leaf = color(pick(rng, palette.leaf), 0.1, rng);
      if (tree) {
        const trunk = 0.9 + rng() * 0.5;
        kit.wood.add(
          shapes.taper,
          color(pick(rng, palette.timber), 0.08, rng),
          transform(x, 0, z, 0.12, trunk + 0.3, 0.12, 0, (rng() - 0.5) * 0.15),
        );
        plant('shrub', leaf, transform(x, trunk - r * 0.3, z, r * 2.1, r * 1.8, r * 2.1, rng() * TAU));
      } else {
        plant('shrub', leaf, transform(x, -0.06, z, r * 2, r * (1.25 + rng() * 0.5), r * 2, rng() * TAU));
      }
    }
  }

  function walledGarden(K, rng, u, v, w, d, palms, plant) {
    const col = color(pick(rng, renderPalette), 0.03, rng);
    const stone = color(pick(rng, palette.dressed), 0.03, rng);
    const brick = color(pick(rng, palette.fired), 0.04, rng);
    const dome = color(palette.domes[0], 0.05, rng);
    const timber = color(pick(rng, palette.timber), 0.05, rng);
    const ry = facing(0, 1);
    const { y, drop } = levelFloor(K, u, v, w, d);
    const frame = (x, z) => [u - x, v + z];
    const inW = w / 2 - 1;
    const inD = d / 2 - 1;
    const pavX = inW - 4.4;
    const bedEnd = pavX - 5;
    const quarter = w / 4;
    setDown(K, rng, u, v, ry, kit => {
      gardenWall(kit, w, d, col, stone, brick, drop);
      kit.wall.box(0, -drop - 0.5, 0, w - 0.6, drop + 0.48, d - 0.6, color(palette.earth, 0.04, rng));
      kit.stone.box(0, -0.1, 0, w - 1.2, 0.16, WALK, stone);
      kit.stone.box(0, -0.1, 0, WALK, 0.16, d - 1.2, stone);
      for (const x of [-quarter, quarter]) kit.stone.box(x, -0.1, 0, WALK * 0.8, 0.16, d - 1.2, dim(stone, 0.96));
      kit.stone.box(0, -0.2, 0, RILL + 0.3, 0.32, d - 2, dim(stone, 0.8));
      kit.stone.box(-1, -0.2, 0, w - 4, 0.32, RILL + 0.3, dim(stone, 0.8));
      kit.stone.box(0, -0.3, 0, POOL, 0.32, POOL, dim(stone, 0.7));
      for (const s of [-1, 1]) {
        kit.stone.box(0, -0.25, s * (POOL / 2 + 0.25), POOL + 1, 0.6, 0.5, dim(stone, 1.04));
        kit.stone.box(s * (POOL / 2 + 0.25), -0.25, 0, 0.5, 0.6, POOL, dim(stone, 1.04));
      }
      kitPush(pavX, 0, 0, -Math.PI / 2);
      pavilion(kit, rng, 0, col, stone, dome, timber);
      kitPop();
      for (const sz of [-1, 1]) {
        const za = sz < 0 ? -inD : WALK / 2 + 0.3;
        const zb = sz < 0 ? -WALK / 2 - 0.3 : inD;
        for (const sx of [-1, 1]) {
          const near = POOL / 2 + 1.2;
          const mid = quarter - WALK * 0.4 - 0.2;
          const far = sx > 0 ? bedEnd : inW;
          beds(kit, plant, sx * near, sx * mid, za, zb);
          beds(kit, plant, sx * (quarter + WALK * 0.4 + 0.2), sx * far, za, zb);
        }
      }
    });
    const water = (x, z, sx, sz, h = 0.14) => {
      const [fu, fv] = frame(x, z);
      const [wx, wz] = K.f.world(fu, fv);
      K.glow('plane', [sx, sz], palette.water, 0.45, [wx, y + h, wz], K.f.yaw + ry);
    };
    water(0, 0, RILL, d - 2.2);
    water(-1, 0, w - 4.2, RILL);
    water(0, 0, POOL, POOL, 0.22);
    for (let x = -inW + 2; x < bedEnd; x += 6.5)
      for (const z of [-inD + 1.6, inD - 1.6]) {
        const scale = 0.85 + rng() * 0.35; // drawn even for a tree left out, so the benches and every later garden keep their draws
        if (Math.abs(x) >= WALK_CLEAR) palms.push([...frame(x, z), scale]);
      }
    for (const s of [-1, 1]) {
      const [bu, bv] = frame(s * (POOL / 2 + 2.2), WALK / 2 + 0.7);
      setDown(K, rng, bu, bv, ry + Math.PI, benchProp, y);
    }
    const side = (w - GATE) / 2;
    for (const s of [-1, 1]) {
      K.solid(...frame(s * (GATE / 2 + side / 2), d / 2), side / 2, 0.4);
      K.solid(...frame(s * (w / 2), 0), 0.4, d / 2);
    }
    K.solid(...frame(0, -d / 2), w / 2, 0.4);
    K.solid(...frame(pavX, 0), 4, 6.2);
  }

  function townGardens(K, rng, plan, palms) {
    const plant = createPlantList();
    for (const k of plan.town.kept) if (k.garden) walledGarden(K, rng, k.u, k.v, k.w - 2, k.d - 2, palms, plant);
    K.orders.push(...plant.orders());
  }

  return { gardenWall, pavilion, beds, walledGarden, townGardens };
}
