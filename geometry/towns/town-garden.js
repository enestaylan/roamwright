/**
 * Walled courtyard gardens for planned towns: rendered perimeter wall with brick plinth, stone coping and pointed-arch
 * gate, four-quarter layout cut by paved walks and stone-lined water rills meeting at a central square pool, a pillared
 * pavilion closing the long walk (domed, or under a tiled pyramid), sunken raked flower and shrub beds bordered by clipped
 * hedges, shade trees along the walls, benches, water planes, and colliders. A kept plot may ask for a raised garden (its beds
 * on stone terraces stepped up from the walks, the pavilion on a podium at the top terrace with a stair down to the walks)
 * and a dry one (withered hedges and shrubs, no flowers, the rills and pool silted and empty, bare trees). Worker-safe.
 *
 * @level place
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { mulberry32 as defaultRandom, pickR as defaultPick, seedFrom } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { createHouseKit } from './house-kit.js';
import { buildFrom } from '../props/barrel-kind.js';
import { standing } from '../props/craft.js';
import { GROWTH } from '../props/growth-kinds.js';
import { gardenBoundary } from '../plants/garden-boundary.js';
import { kitTilled as defaultKitTilled, kitWear } from './house-kit-marks.js';
import { fallenPalmFrond } from '../shapes/fallen-frond.js';
import { createPlantList as defaultCreatePlantList } from '../plants/plant-garden.js';
import { AS_GROWN, bedPlant, gardenTree, hangDown } from '../plants/plant-ways.js';
import { C as defaultColor, createUnitShapes, TRS as defaultTransform } from '../builder/primitives.js';
import { createGardenTerrace } from './town-garden-terrace.js';
import { createTownWorks, DEFAULT_TOWN_PROPS, placeInTown, townFacing } from './town-works.js';

const WALL_H = 3.4; // perimeter wall height, metres
const WALK = 3; // main paved walk width, metres
const WALK_CLEAR = WALK / 2 + 1; // no perimeter tree within this of the gate walk's line: a trunk there would stand in its rill
const RILL = 0.6; // stone-lined water rill width down each walk, metres
const POOL = 8; // central square pool side length, metres
const GATE = 3.6; // clear gate opening width, metres

const HEDGE_STEP = 1.2; // metres of clipped border per hedge segment
const HEDGE_WIDE = 0.66; // its breadth, metres: a segment is 2.3 times as long, so that neighbours grow into one
const DRIFT_BAND = 1.4; // metres inside the hedge reserved for flower drifts
const SHRUB_ROOM = 0.45; // minimum clearance between shrub canopies, metres
const SHRUBS_PER_M2 = 0.55;
const TREE_CHANCE = 0.1; // share of bed shrubs grown as small ornamental trees on bare trunks
const RAKE = 1.2; // raked-earth strip pitch across sunken beds, metres
const UNDER_PALMS = ['cabbage', 'onion', 'gourd']; // what is grown in the shade of a passage's palms
const LEAST_BED = 2; // a raised garden leaves out a bed narrower than this, metres: a terrace that thin is only a wall
const TREE_MARGIN = 0.8; // a raised garden's perimeter tree stands at least this far inside its bed's ends, metres
const WITHERED = 0.7; // a dry garden's hedges and shrubs stand this share of their living height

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
  dryFrond: [0xd6bd83, 0xc2a166, 0xb49664, 0xe0ca99],
  withered: [0x7a6a48, 0x6a5c40, 0x86744e],
  silt: 0xa89878,
  deadwood: 0x7a7064,
};
const DEFAULT_RENDER = [0xebe3d0, 0xe4d9c0, 0xf0e9da];

/**
 * Returns a point `s` metres along the perimeter of rectangle `[x0, x1, z0, z1]`, starting at `(x0, z0)`.
 * @param {[number, number, number, number]} rect - Rectangle bounds `[x0, x1, z0, z1]` in metres.
 * @param {number} s - Distance along the perimeter in metres.
 * @returns {[number, number]} Coordinates `[x, z]` on the rectangle rim.
 */
export function alongRim([x0, x1, z0, z1], s) {
  const width = x1 - x0;
  const depth = z1 - z0;
  if (s < width) return [x0 + s, z0];
  if ((s -= width) < depth) return [x1, z0 + s];
  if ((s -= depth) < width) return [x1 - s, z1];
  return [x0, z1 - (s - width)];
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
 * @param {object} [options.palette] - Material palettes `{ dressed, fired, domes, timber, brass, earth, water, leaf, bloom }`;
 *   for a dry garden `withered` (hedge and shrub tones), `silt` (the dry beds, rills and pool) and `deadwood` (bare trees);
 *   and `pavilionRoof`: `'dome'` (default: a drum, a dome in `domes[0]` and a brass finial) or `'pyramid'` (a tiled pyramid
 *   over the eaves in `domes[0]`, for a land of pitched roofs).
 * @param {number[]} [options.renderPalette] - sRGB hex plaster palette for perimeter walls and pavilion.
 * @param {() => Function} [options.createPlantList] - Factory returning a `plant(shape, tone, matrix)` collector with `.orders()`.
 * @returns {{
 *   gardenWall: (kit: object, width: number, depth: number, col: number[], stone: number[], brick: number[], drop: number) => void,
 *   pavilion: (kit: object, rng: () => number, z: number, col: number[], stone: number[], dome: number[], timber: number[]) => void,
 *   beds: (kit: object, plant: Function, xa: number, xb: number, z0: number, z1: number, dry?: boolean) => void,
 *   walledGarden: (kits: object, rng: () => number, u: number, v: number, width: number, depth: number, palms: Array<number[]>, plant: Function, look?: object) => void,
 *   townGardens: (kits: object, rng: () => number, plan: object, palms: Array<number[]>, passage?: object, near?: boolean) => void,
 * }} Garden building helpers. `walledGarden`'s `look` and each kept plot of `townGardens` may carry `raised` (`true` or
 * `{ rise = 1.1, steps = 2 }`: the gate row of beds one `rise` above the walks, the far row and the pavilion `steps` rises)
 * and `dry: true`. A raised garden's living trees go into `palms` with a fourth number, their height; a dry garden's trees are
 * built bare by the garden and none goes into `palms`. The far pass (`near:false`) skips its surface dressing. An optional `passage` has its mouth at `u,v` and runs along
 * +v for `length` metres, with clear `width` between two plots of `gardenWidth`. The optional `wallHeight` measures to the underside of the coping.
 * Each plot has `palmsPerSide` palms with a vertical `crownScale` relative to the palm model and a turn for the town works' palm grove.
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
  const { terraceBed, podiumStair, stairFoot } = createGardenTerrace({ shapes, transform });

  const setDown = (K, rng, u, v, ry, prop, y) => placeInTown(kitAt, K, rng, { u, v, ry, prop, y });
  // A bed's own deterministic stream keyed by its corner so planting changes never perturb the rest of the town.
  const bedStream = (x0, z0) => random((Math.round(x0 * 37 + 1013) * 7919) ^ Math.round(z0 * 53 + 4099));

  function wallRun(kit, len, x, z, ry, drop, col, stone, brick, height) {
    kit.stone.box(x, -drop - 0.6, z, len, drop + 1, 0.75, brick, ry);
    kit.wall.box(x, 0.4, z, len, height - 0.4, 0.6, col, ry);
    kit.stone.box(x, height, z, len + 0.1, 0.18, 0.8, stone, ry);
  }

  function gardenWall(kit, width, depth, col, stone, brick, drop, postern = false, streetSide = 0, height = WALL_H) {
    const run = (len, x, z, ry) => wallRun(kit, len, x, z, ry, drop, col, stone, brick, height);
    const gate = postern ? 1.2 : GATE;
    const side = (width - gate) / 2;
    for (const s of [-1, 1]) {
      run(side, s * (gate / 2 + side / 2), depth / 2, 0);
      if (s !== streetSide) run(depth, s * (width / 2), 0, Math.PI / 2);
      if (!postern) kit.stone.box(s * (GATE / 2 + 0.5), -drop - 0.6, depth / 2, 1.1, drop + height + 3.5, 1, dim(col, 1.05));
    }
    run(width, 0, -depth / 2, 0);
    if (postern) {
      // A small working garden has a boarded wicket under a stone lintel.
      for (let i = 0; i < 5; i++)
        kit.wood.box(((i - 2) * gate) / 5, -0.15, depth / 2, gate / 5 - 0.012, 2.24, 0.12, dim(brick, 0.55 + (i % 3) * 0.07));
      kit.stone.box(0, 2.09, depth / 2, gate + 0.22, 0.24, 0.68, stone);
      kit.wall.box(0, 2.33, depth / 2, gate, height - 2.33, 0.6, col);
      kit.stone.box(0, height, depth / 2, gate, 0.18, 0.8, stone);
      return;
    }
    archRing(kit.stone, facePut(0, 0, depth / 2), stone, 0, height - 0.2, GATE / 2, 0, 0.3, 0.9, 0.3, shapes.box);
    kit.wall.box(0, height + 2, depth / 2, GATE + 0.6, 0.9, 0.9, col);
  }

  function pavilion(kit, rng, z, col, stone, dome, timber) {
    const width = 11;
    const depth = 6.5;
    const height = 4.2;
    kit.stone.box(0, -0.5, z, width + 1.4, 1.1, depth + 1.4, dim(stone, 0.92));
    for (let k = 0; k < 3; k++) kit.stone.box(0, -0.5, z + depth / 2 + 0.7 + 0.35 * (k + 0.5), 4, 0.6 - k * 0.2, 0.35, stone);
    for (let i = 0; i < 5; i++)
      for (const zz of [z + depth / 2 - 0.4, z - depth / 2 + 0.4]) {
        const x = -width / 2 + 0.5 + i * ((width - 1) / 4);
        kit.wood.add(shapes.cyl6, timber, transform(x, 0.6, zz, 0.32, height - 0.6, 0.32));
        kit.wood.add(shapes.taper, dim(timber, 1.2), transform(x, height - 0.55, zz, 0.75, 0.5, 0.75, 0, Math.PI));
      }
    kit.wood.box(0, height - 0.05, z, width + 0.4, 0.3, depth + 0.4, timber);
    kit.wall.box(0, height + 0.25, z, width + 0.6, 0.35, depth + 0.6, col);
    kit.wall.box(0, height + 0.6, z + depth / 2 + 0.15, width + 0.6, 0.6, 0.3, col);
    if (palette.pavilionRoof === 'pyramid') {
      // A pavilion of a wet land: a pyramid of tile over its eaves in the roof colour, a fired finial at the peak.
      kit.roof.add(shapes.pyr, dome, transform(0, height + 0.5, z, width + 2, 3.4, depth + 2));
      kit.stone.add(shapes.sph, dim(dome, 0.85), transform(0, height + 3.8, z, 0.35, 0.5, 0.35));
      return;
    }
    kit.stone.add(shapes.cyl16, col, transform(0, height + 0.6, z, 4.2, 1.4, 4.2));
    kit.roof.add(shapes.dome16, dome, transform(0, height + 1.95, z, 4.2, 3.6, 4.2));
    kit.stone.add(shapes.sph, color(palette.brass), transform(0, height + 3.7, z, 0.4, 0.6, 0.4));
  }

  // A small tree in a bed (`gardenTree`), its limbs of the kit's wood; it draws on a stream of its own place.
  const smallTree = (kit, plant, x, y, z, { trunk, crown, leaf, bark }) =>
    gardenTree(plant, (matrix, shade) => kit.wood.add(shapes.taper, dim(bark, shade), matrix), [x, y, z], {
      trunk,
      crown,
      leaf,
      rng: bedStream(x + 0.37, z + y),
      transform,
    });

  // A dry bed draws every number a living one does (its blooms', its crowns') and leaves them unplanted, so a garden's
  // other beds and the town's stream are the same either way.
  function beds(kit, plant, xa, xb, z0, z1, dry = false) {
    const x0 = Math.min(xa, xb);
    const x1 = Math.max(xa, xb);
    const rng = bedStream(x0, z0);
    const leaves = dry ? palette.withered : palette.leaf;
    const stand = dry ? WITHERED : 1;
    const hedge = color(leaves[1], 0.04, rng);
    const earth = dry ? dim(color(palette.silt), 0.8) : [0.24, 0.18, 0.12];
    kit.cloth.box((x0 + x1) / 2, -0.2, (z0 + z1) / 2, x1 - x0, 0.24, z1 - z0, earth);
    // Nobody rakes a dead garden's beds.
    if (!dry)
      for (let z = z0; z < z1 - 0.3; z += RAKE)
        kitTilled(kit, (x0 + x1) / 2, 0.05, z + Math.min(RAKE, z1 - z) / 2, x1 - x0, Math.min(RAKE, z1 - z));
    const border = (ax, az, bx, bz) => {
      const len = Math.hypot(bx - ax, bz - az);
      const n = Math.max(1, Math.round(len / HEDGE_STEP));
      const ry = Math.atan2(bx - ax, bz - az) - Math.PI / 2; // a clipped length runs along its own x
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        const tone = 0.92 + rng() * 0.16;
        const height = (0.6 + rng() * 0.08) * stand;
        // A dead hedge has gaps where its paler quarter of segments died back to nothing.
        if (dry && tone < 0.96) continue;
        plant('clipped', dim(hedge, tone), transform(ax + (bx - ax) * t, -0.06, az + (bz - az) * t, HEDGE_WIDE, height, HEDGE_WIDE, ry));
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
        const m = transform(dx + Math.cos(a) * r, -0.06, dz + Math.sin(a) * r, sz, sz * (0.9 + rng() * 0.5) * stand, sz, rng() * TAU);
        plant('bush', color(pick(rng, leaves), 0.1, rng), m);
        const flower = dim(bloom, 0.9 + rng() * 0.2);
        if (!dry) plant('blossom', flower, m);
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
      const radius = tree ? 0.9 + rng() * 0.4 : 0.35 + rng() * 0.4;
      let clear = true;
      for (let i = 0; i < placed.length && clear; i++) {
        const p = placed[i];
        clear = Math.hypot(p[0] - x, p[1] - z) > p[2] + radius + SHRUB_ROOM * rng();
      }
      if (!clear) continue;
      placed.push([x, z, radius]);
      const leaf = color(pick(rng, leaves), 0.1, rng);
      if (tree) {
        const trunk = 0.9 + rng() * 0.5;
        const bark = color(pick(rng, palette.timber), 0.08, rng);
        const tilt = (rng() - 0.5) * 0.15;
        const turn = rng() * TAU;
        if (!dry) smallTree(kit, plant, x, 0, z, { trunk, crown: radius * 1.25, leaf, bark });
        else {
          kit.wood.add(shapes.taper, bark, transform(x, 0, z, 0.12, trunk + 0.3, 0.12, 0, tilt));
          for (let i = 0; i < 3; i++)
            kit.wood.add(
              shapes.taper,
              color(palette.deadwood),
              transform(x, trunk * 0.85, z, 0.07, radius * 1.3, 0.07, turn + (i * TAU) / 3, 0.6),
            );
        }
      } else {
        plant('bush', leaf, transform(x, -0.06, z, radius * 2, radius * (1.25 + rng() * 0.5) * stand, radius * 2, rng() * TAU));
      }
    }
  }

  function walledGarden(kits, rng, u, v, width, depth, palms, plant, look = {}) {
    const col = color(pick(rng, renderPalette), 0.03, rng);
    const stone = color(pick(rng, palette.dressed), 0.03, rng);
    const brick = color(pick(rng, palette.fired), 0.04, rng);
    const dome = color(palette.domes[0], 0.05, rng);
    const timber = color(pick(rng, palette.timber), 0.05, rng);
    const ry = facing(0, 1);
    const { y, drop } = levelFloor(kits, u, v, width, depth);
    const frame = (x, z) => [u - x, v + z];
    const inW = width / 2 - 1;
    const inD = depth / 2 - 1;
    const pavX = inW - 4.4;
    const bedEnd = pavX - 5;
    const quarter = width / 4;
    const raised = look.raised ? { rise: 1.1, steps: 2, ...look.raised } : null;
    const dry = look.dry === true;
    const top = raised ? raised.rise * raised.steps : 0;
    // The gate row (+z) of beds stands one rise up, the far row and the pavilion the full height.
    const liftAt = z => (!raised ? 0 : z > 0 ? raised.rise : top);
    // Each side's two bed spans along x (near the pool, then beyond the quarter walk), as distances from the gate walk.
    const spans = sx => [
      [POOL / 2 + 1.2, quarter - WALK * 0.4 - 0.2],
      [quarter + WALK * 0.4 + 0.2, sx > 0 ? bedEnd : inW],
    ];
    const kept = ([a, b]) => !raised || b - a >= LEAST_BED;
    const inBed = x =>
      spans(Math.sign(x)).some(([a, b]) => kept([a, b]) && Math.abs(x) >= a + TREE_MARGIN && Math.abs(x) <= b - TREE_MARGIN);
    const podium = pavX - 5.2; // the podium's front, just clear of the pavilion's own steps
    // The stair keeps its foot clear of the pool's kerb and of the benches beside the walk before it.
    const foot = raised ? stairFoot(podium, top, POOL / 2 + 3.5) : 0;
    const rillEnd = raised ? foot : width / 2 - 3;
    const silt = color(palette.silt);
    setDown(kits, rng, u, v, ry, kit => {
      gardenWall(kit, width, depth, col, stone, brick, drop);
      kit.wall.box(0, -drop - 0.5, 0, width - 0.6, drop + 0.48, depth - 0.6, color(palette.earth, 0.04, rng));
      kit.stone.box(0, -0.1, 0, width - 1.2, 0.16, WALK, stone);
      kit.stone.box(0, -0.1, 0, WALK, 0.16, depth - 1.2, stone);
      for (const x of [-quarter, quarter]) kit.stone.box(x, -0.1, 0, WALK * 0.8, 0.16, depth - 1.2, dim(stone, 0.96));
      kit.stone.box(0, -0.2, 0, RILL + 0.3, 0.32, depth - 2, dim(stone, 0.8));
      if (raised) kit.stone.box((rillEnd - width / 2 + 1) / 2, -0.2, 0, rillEnd + width / 2 - 1, 0.32, RILL + 0.3, dim(stone, 0.8));
      else kit.stone.box(-1, -0.2, 0, width - 4, 0.32, RILL + 0.3, dim(stone, 0.8));
      kit.stone.box(0, -0.3, 0, POOL, 0.32, POOL, dim(stone, 0.7));
      for (const s of [-1, 1]) {
        kit.stone.box(0, -0.25, s * (POOL / 2 + 0.25), POOL + 1, 0.6, 0.5, dim(stone, 1.04));
        kit.stone.box(s * (POOL / 2 + 0.25), -0.25, 0, 0.5, 0.6, POOL, dim(stone, 1.04));
      }
      if (dry) {
        // Silt dried in the basin and along the rills where the water stood.
        kit.stone.box(0, -0.3, 0, POOL - 0.2, 0.36, POOL - 0.2, silt);
        kit.stone.box(0, -0.2, 0, RILL, 0.35, depth - 2.4, silt);
        kit.stone.box((rillEnd - width / 2 + 1) / 2, -0.2, 0, rillEnd + width / 2 - 1.4, 0.35, RILL, silt);
      }
      if (raised) podiumStair(kit, podium, pavX + 4, 6.2, foot, WALK, top, dim(stone, 0.9));
      kitPush(pavX, top, 0, -Math.PI / 2);
      pavilion(kit, rng, 0, col, stone, dome, timber);
      kitPop();
      for (const sz of [-1, 1]) {
        const fromZ = sz < 0 ? -inD : WALK / 2 + 0.3;
        const toZ = sz < 0 ? -WALK / 2 - 0.3 : inD;
        const lift = liftAt(sz);
        for (const sx of [-1, 1])
          for (const [near, far] of spans(sx)) {
            if (!raised) {
              beds(kit, plant, sx * near, sx * far, fromZ, toZ, dry);
              continue;
            }
            if (!kept([near, far])) continue;
            const x0 = Math.min(sx * near, sx * far);
            const x1 = Math.max(sx * near, sx * far);
            terraceBed(kit, x0, x1, fromZ, toZ, lift, dim(stone, 0.9));
            kits.solid(...frame((x0 + x1) / 2, (fromZ + toZ) / 2), (x1 - x0) / 2 + 0.2, (toZ - fromZ) / 2 + 0.2);
            kitPush(0, lift, 0, 0);
            beds(kit, plant, sx * near, sx * far, fromZ, toZ, dry);
            kitPop();
          }
      }
    });
    const water = (x, z, sx, sz, height = 0.14) => {
      const [fu, fv] = frame(x, z);
      const [wx, wz] = kits.f.world(fu, fv);
      kits.glow('plane', [sx, sz], palette.water, 0.45, [wx, y + height, wz], kits.f.yaw + ry);
    };
    if (!dry) {
      water(0, 0, RILL, depth - 2.2);
      if (raised) water((rillEnd - width / 2 + 1) / 2, 0, rillEnd + width / 2 - 1.2, RILL);
      else water(-1, 0, width - 4.2, RILL);
      water(0, 0, POOL, POOL, 0.22);
    }
    const bare = [];
    for (let x = -inW + 2; x < bedEnd; x += 6.5)
      for (const z of [-inD + 1.6, inD - 1.6]) {
        const scale = 0.85 + rng() * 0.35; // drawn even for a tree left out, so the benches and every later garden keep their draws
        if (Math.abs(x) < WALK_CLEAR || (raised && !inBed(x))) continue;
        if (dry) bare.push([x, z, scale]);
        else if (raised) palms.push([...frame(x, z), scale, y + liftAt(z)]);
        else palms.push([...frame(x, z), scale]);
      }
    // A dead garden's trees are its own, each from its own stream: the caller's trees are living.
    if (bare.length)
      setDown(kits, rng, u, v, ry, kit => {
        for (const [x, z, scale] of bare)
          buildFrom(GROWTH, kit, 'deadTree', {
            at: standing(x, liftAt(z), z),
            seed: seedFrom(bedStream(x, z)),
            detail: 1,
            high: 4.6 * scale,
            thick: 0.36 * scale,
            boughs: 5,
            roots: 0,
            bark: color(palette.deadwood),
          });
      });
    for (const s of [-1, 1]) {
      // A raised garden's benches stand on the walk with their backs to the gate row's terrace.
      const [bu, bv] = frame(s * (POOL / 2 + 2.2), raised ? WALK / 2 - 0.35 : WALK / 2 + 0.7);
      setDown(kits, rng, bu, bv, ry + Math.PI, benchProp, y);
    }
    const side = (width - GATE) / 2;
    for (const s of [-1, 1]) {
      kits.solid(...frame(s * (GATE / 2 + side / 2), depth / 2), side / 2, 0.4);
      kits.solid(...frame(s * (width / 2), 0), 0.4, depth / 2);
    }
    kits.solid(...frame(0, -depth / 2), width / 2, 0.4);
    kits.solid(...frame(pavX, 0), 4, 6.2);
    if (raised) kits.solid(...frame((foot + pavX) / 2, 0), (pavX - foot) / 2, WALK / 2);
  }

  // The entrance is at (u,v); the track and its two flanking plots run inland along +v.
  function palmPassage(kits, { u, v, length, width, gardenWidth, palmsPerSide, crownScale, wallHeight = WALL_H }, palms, near, plant) {
    const rng = bedStream(u, v);
    const mid = v + length / 2;
    const inside = width / 2 + 0.4; // centre of the wall with its 0.8 m coping
    const stone = color(pick(rng, palette.dressed));
    const brick = color(pick(rng, palette.fired));
    for (const side of [-1, 1]) {
      const cx = u + side * (inside + gardenWidth / 2);
      const { y, drop } = levelFloor(kits, cx, mid, gardenWidth, length);
      const col = color(pick(rng, renderPalette), 0.03, rng);
      const detail = bedStream(cx, mid);
      if (near)
        setDown(
          kits,
          rng,
          cx,
          mid,
          0,
          kit => {
            gardenWall(kit, gardenWidth, length, col, stone, brick, drop, true, -side, wallHeight);
            const edge = (-side * gardenWidth) / 2;
            kitPush(edge, 0, 0, (-side * Math.PI) / 2);
            gardenBoundary(kit, { length, height: wallHeight, drop, plaster: col, stone, rng: detail });
            // What grows in the sheltered beds: small trees whose crowns lean over the cap, creepers that come over it and hang
            // down the passage's face, and bushes and herbs at their feet; no two lengths of the wall alike.
            for (let x = -length / 2 + 1, i = Math.floor(detail() * 3); x < length / 2 - 1; x += 1.1 + detail() * 1.5, i++) {
              const leaf = color(pick(detail, palette.leaf), 0.12, detail);
              if (i % 3 === 0)
                smallTree(kit, plant, x, 0, -0.65 - detail() * 0.4, {
                  trunk: wallHeight * (0.86 + detail() * 0.24),
                  crown: 0.95 + detail() * 0.5,
                  leaf,
                  bark: color(pick(detail, palette.timber), 0.08, detail),
                });
              if (i % 3 !== 1 || detail() < 0.4)
                hangDown(plant, [x + 0.4, wallHeight + 0.16, 0.44], 0, 0.7 + detail() * wallHeight * 0.45, {
                  wide: 0.8 + detail() * 0.6,
                  tone: dim(AS_GROWN, 0.85 + detail() * 0.25),
                });
              const wide = 0.7 + detail() * 0.9;
              bedPlant(plant, [x + detail() - 0.5, -0.05, -0.85 - detail() * 0.6], {
                leaf: dim(leaf, 0.9 + detail() * 0.25),
                flower: detail() < 0.3 ? color(pick(detail, palette.bloom), 0.08, detail) : null,
                wide,
                tall: wide * (0.8 + detail() * 0.8),
                turn: detail() * TAU,
              });
            }
            // under the palms the ground is not left idle: rows of kitchen herbs and gourds, a row to a kind, with gaps
            for (let row = 0; row * 0.85 < gardenWidth - 3.2; row++) {
              const kind = pick(detail, UNDER_PALMS);
              const z = -2.1 - row * 0.85;
              for (let x = -length / 2 + 1.1; x < length / 2 - 1; x += 0.55 + detail() * 0.35) {
                const size = 0.75 + detail() * 0.45;
                const turn = detail() * TAU;
                if (detail() < 0.3) continue;
                plant(kind, dim(AS_GROWN, 0.85 + detail() * 0.2), transform(x, 0, z + (detail() - 0.5) * 0.22, size, size, size, turn));
              }
            }
            kitPop();
            kit.wall.box(0, -drop - 0.5, 0, gardenWidth - 0.6, drop + 0.5, length - 0.6, color(palette.earth));
            // raked across in strips, as the beds are
            for (let z = -length / 2 + 0.35; z < length / 2 - 0.65; z += RAKE) {
              const deep = Math.min(RAKE, length / 2 - 0.35 - z);
              kitTilled(kit, 0, 0.025, z + deep / 2, gardenWidth - 0.7, deep);
            }
          },
          y,
        );
      for (const edge of [-1, 1]) {
        kits.solid(cx + (edge * gardenWidth) / 2, mid, 0.375, length / 2);
        kits.solid(cx, mid + (edge * length) / 2, gardenWidth / 2, 0.375);
      }
      for (let i = 0; i < palmsPerSide; i++) {
        const treeU = u + side * (inside + 1.05 + 0.4 * rng());
        const treeV = v + (length * (i + (side < 0 ? 0.3 : 0.65) + 0.15 * rng())) / palmsPerSide;
        palms.push([treeU, treeV, 0.96 + 0.16 * rng(), y, crownScale * (0.97 + 0.06 * rng()), rng() * TAU]);
      }
    }
    const end = v + length;
    if (near)
      setDown(kits, rng, u, end, 0, kit =>
        gardenBoundary(kit, {
          length: 2 * inside,
          height: wallHeight,
          drop: 0.7,
          plaster: color(renderPalette[0]),
          stone,
          rng: bedStream(u, end),
        }),
      );
    kits.solid(u, end, inside, 0.375);
    if (!near) return;
    for (const side of [-1, 1]) {
      for (let along = 1; along < length; along += 1.9)
        setDown(kits, rng, u + side * width * 0.46, v + along, 0, kit => kitWear(kit, 0.7, 2.6));
    }
    // Each leaf follows the slope at its foot. A few cross the worn middle; most catch along the two walls.
    for (let i = 0; i < length * 2.35; i++) {
      const across = (rng() < 0.5 ? -1 : 1) * width * 0.37 * Math.sqrt(rng());
      const along = v + 1 + rng() * (length - 2);
      const yaw = (rng() < 0.5 ? Math.PI : 0) + (rng() - 0.5) * 1.15;
      setDown(kits, rng, u + across, along, yaw, kit => {
        fallenPalmFrond(kit.wood, 1 + rng() * 0.9, 0.13 + rng() * 0.11, color(pick(rng, palette.dryFrond), 0.12, rng));
      });
    }
  }

  function townGardens(kits, rng, plan, palms, passage, near = true) {
    const plant = createPlantList();
    for (const k of plan.town.kept) if (k.garden) walledGarden(kits, rng, k.u, k.v, k.w - 2, k.d - 2, palms, plant, k);
    if (passage) {
      const shadeTrees = [];
      palmPassage(kits, passage, shadeTrees, near, plant);
      getWorks().palmGrove(kits, rng, shadeTrees).pinnate = true;
    }
    kits.orders.push(...plant.orders());
  }

  return { gardenWall, pavilion, beds, walledGarden, townGardens };
}
