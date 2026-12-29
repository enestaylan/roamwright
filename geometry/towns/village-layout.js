/**
 * A village strung along its roads: house plots both sides of each road, nearest the village's middle first, each house facing its
 * road with a fenced yard behind (`layVillageYards`), carts, goods and a bench at the crossroads, and shade trees beside some yards
 * and on the green. What a world's village has of its own (a landmark inn, boats drawn up on a shore) it lays through hooks.
 * Worker-safe: it fills a house kit's builders, a town's far parts and a quarter's specs, and makes no meshes.
 *
 * ```js
 * const kit = createHouseKit({ shapes: createUnitShapes() }),
 *   shapes = createUnitShapes(),
 *   road = { w: 6, fine: Array.from({ length: 61 }, (_, i) => [i * 3 - 90, 0]) };
 * const { homes } = layVillage({
 *   ...{ centre: { x: 0, z: 0, r: 60, houses: 12 }, roads: [road], ground: groundAt, roadDistance: (x, z) => Math.abs(z), riverDistance: () => 99, waterLevel: -5 },
 *   ...{ random: mulberry32(1), crossRandom: mulberry32(2), yardRandom: mulberry32(3), noise: () => 0.5 },
 *   ...{ town: { add: () => 0, gableRoof: () => [] }, quarter: { add() {} }, space: {}, addBox() {}, kit, builder: kit.kitNew(), shapes, transform: TRS, color: hex => new THREE.Color(hex).toArray() },
 *   ...{ dress: () => ({ style: 'any', col: [0.7, 0.6, 0.5], rc: [0.4, 0.2, 0.1], rise: 2 }), woodpile() {}, landmarks() {}, shore() {} },
 *   shade: { random: mulberry32(4), plant() {} },
 * });
 * ```
 *
 * @level place
 * @need a village strung along its road, with yards, carts and shade trees
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { TAU } from '../../math/numbers/scalar.js';
import { stander } from '../../motion/crowds/crowd-stander.js';
import { gatherCompanions } from '../../motion/crowds/crowd-companions.js';
import { gatherKnots, haltPacers, seedAt } from '../../motion/crowds/crowd-gather.js';
import { standHousesAlong } from './house-plots.js';
import { C as defaultColor, TRS as defaultTransform } from '../builder/primitives.js';
import { layVillageYards } from './village-yards.js';

/** The share of a village's houses with a shade tree beside the yard. */
export const SHADE_BY_YARD = 0.4;

/**
 * Lays out one village. Every random draw is taken from the streams given, in a fixed order, so a village is the same each time.
 * @param {object} options
 * @param {{ x: number, z: number, r: number, houses: number }} options.centre - The village's middle, its radius in metres and how
 * many houses it has at most; handed to the hooks as it is (a hook may note things on it).
 * @param {{ fine: number[][], w: number }[]} options.roads - The village's roads: each its fine line of `[x, z]` points and its width
 * in metres.
 * @param {() => number} options.random - The village's own stream: plots, sizes and turns of its houses.
 * @param {() => number} options.crossRandom - The stream of the crossroads' goods and the landmarks' hooks.
 * @param {() => number} options.yardRandom - The stream of the yards.
 * @param {(x: number, z: number) => number} options.ground - The ground's height in metres.
 * @param {(x: number, z: number) => number} options.roadDistance - Metres from the nearest road.
 * @param {(x: number, z: number) => number} options.riverDistance - Metres from the nearest river.
 * @param {(x: number, z: number) => number} [options.clear] - How clear a point is of what a village keeps off (a walled city: 1 on its
 * wall, rising beyond): houses stand where it is at least `clearAtLeast`, shade trees where it is more.
 * @param {number} [options.clearAtLeast] - The least `clear` a house stands at (1.08).
 * @param {number} options.waterLevel - The water's height in metres: houses stand 1.4 m above it, trees 1.5 m.
 * @param {object} options.town - The village's far parts (`createTowns`' `Town`: `add`, `gableRoof`).
 * @param {{ add: (spec: object, ids: Array) => void }} options.quarter - Where each house's spec goes, with the ids of its far parts.
 * @param {object} options.space - The space colliders are laid in.
 * @param {(space: object, x: number, z: number, halfX: number, halfZ: number, rotation: number) => void} options.addBox - Lays a box collider.
 * @param {object} options.kit - The house kit (`createHouseKit`): `kitAt`, `kitPush`, `kitPop`, `kitBarrel`, `facePut`, `propWashing`, `lump`,
 * and `farDress` (a home's far walls show the windows its near build lays).
 * @param {object} options.builder - A filled-as-it-goes kit of builders (`kitNew()`) the near detail is laid into.
 * @param {object} options.shapes - The world's unit shapes (`box`).
 * @param {Function} options.transform - Places a unit shape (`TRS`).
 * @param {Function} options.color - A colour from a hex with jitter (`C`).
 * @param {(x: number, y: number, seed: number) => number} options.noise - Value noise, 0 to 1 (the trodden mud and its puddles).
 * @param {(i: number, random: () => number) => { style: string, col: number[], rc: number[], rise: number, rubble?: boolean, wall?:
 * number|boolean }} options.dress - The `i`-th house's style, wall and roof colours, its roof's rise (metres) and whether it is of rubble,
 * drawing from the village's stream after its size and turn; `wall`, the town's wall material its far walls take.
 * @param {Array<[number, number, Function]>} [options.crossroads] - Things laid about the crossroads: metres from the middle and a
 * prop's builder `(kit, random)`, each where it is clear of road and houses.
 * @param {(kit: object, random: () => number, logs: number) => void} options.woodpile - Builds a yard's woodpile of `logs` logs.
 * @param {(village: object) => void} [options.landmarks] - Lays the village's own landmarks before its houses (keeping them clear
 * through `village.keepOut`).
 * @param {(village: object) => void} [options.shore] - Lays what the village has on its shore after the crossroads (`village.free`).
 * @param {{ random: () => number, plant: (x: number, z: number, size: number) => void }|null} [options.shade] - Shade trees: their
 * stream and how one is planted; none where not given.
 * @param {object} [options.palette] - The yards' colours (`YARD_PALETTE` of `village-yards.js`).
 * @param {number} [options.plotScale=1] - Scale of the house footprints.
 * @param {Function} [options.buildHome] - Receives the accepted plot to build its own house and collider in place of the gable.
 * @param {Function|null} [options.yards=layVillageYards] - Furnishes the accepted plots; null leaves them open.
 * @param {number} [options.salt] - Mixed into each house's seed (the village's x).
 * @returns {{ homes: object[], keepOut: number[][], hens: number[][] }} The houses laid (`{ x, y, z, w, d, rot, side, off, r }`),
 * the circles kept clear (`[x, z, r]`) and, for each yard with a coop, `[x, z, hens, metres they stray]`.
 */
export function layVillage(options) {
  const {
    centre,
    roads,
    random: rng,
    ground: groundAt,
    roadDistance,
    riverDistance,
    clear = () => Infinity,
    clearAtLeast = 1.08,
  } = options;
  const { waterLevel, town, quarter, space, addBox, salt = centre.x } = options;
  const homes = [],
    keepOut = [],
    hens = [];
  const free = (x, z, r) =>
    !homes.some(h => Math.hypot(h.x - x, h.z - z) < r + h.r) && !keepOut.some(k => Math.hypot(k[0] - x, k[1] - z) < r + k[2]);
  const village = { ...options, homes, keepOut, hens, free };
  options.landmarks?.(village);
  standHousesAlong({
    centre,
    roads,
    random: rng,
    ground: groundAt,
    roadDistance,
    riverDistance,
    clear,
    clearAtLeast,
    waterLevel,
    scale: options.plotScale,
    free,
    build(home, i, { height, lean }) {
      const { x, y, z, w: width, d: depth, rot } = home;
      homes.push(home);
      if (options.buildHome) return void options.buildHome(home, i);
      const { style, col, rc: roofColour, rise, rubble = false, wall = 0 } = options.dress(i, rng);
      const spec = {
        x,
        y,
        z,
        w: width,
        d: depth,
        h: height,
        rot,
        lean,
        style,
        form: 'gable',
        turn: false,
        rise,
        chim: i % 3 === 0,
        col,
        rc: roofColour,
        seed: i * 977 + 3 + salt,
        streetLit: 0,
        ruin: 1,
        rubble,
      };
      // far, its walls show the windows the kit's house lays near (farDress), its floor 0.8 m over the far wall's foot
      quarter.add(spec, [
        town.add('box', x, y - 0.8, z, width, height + 0.8, depth, rot, col, 0, lean, wall, options.kit.farDress(spec, 0, 0.8)),
        ...town.gableRoof(x, y + height - 0.1, z, width, rise, depth, rot, roofColour, col, 0.9, lean * 1.6),
      ]);
      addBox(space, x, z, width / 2, depth / 2, rot);
    },
  });
  if (options.shade) plantShade(village);
  // carts, goods and a bench at the crossroads
  for (const [dx, dz, fn] of options.crossroads ?? []) {
    const x = centre.x + dx,
      z = centre.z + dz;
    if (roadDistance(x, z) < 3.5 || !free(x, z, 1.5)) continue;
    options.kit.kitAt(options.builder, x, groundAt(x, z), z, options.crossRandom() * 6, 0, fn, options.crossRandom);
  }
  options.shore?.(village);
  const yards = options.yards === undefined ? layVillageYards : options.yards;
  yards?.(village);
  return { homes, keepOut, hens };
}

// A village's shade trees: one beside some yards, out of the way of its fence, and a few on the green round the crossroads; never
// on a road, in a river or the water, or against a house or a yard. Drawn from their own stream.
function plantShade(village) {
  const { centre, homes, keepOut, ground: Y, roadDistance, riverDistance, clear = () => Infinity, clearAtLeast = 1.08 } = village;
  const random = village.shade.random,
    trees = [],
    isClear = (x, z) =>
      roadDistance(x, z) > 5 &&
      riverDistance(x, z) > 7 &&
      clear(x, z) > clearAtLeast &&
      Y(x, z) > village.waterLevel + 1.5 &&
      !homes.some(h => Math.hypot(h.x - x, h.z - z) < Math.max(h.w, h.d) / 2 + 3.2) &&
      !keepOut.some(k => Math.hypot(k[0] - x, k[1] - z) < k[2] + 2) &&
      !trees.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < 6),
    plant = (x, z, size) => {
      if (!isClear(x, z)) return;
      trees.push([x, z]);
      village.shade.plant(x, z, size);
    };
  for (const h of homes) {
    if (random() > SHADE_BY_YARD) continue;
    const cs = Math.cos(h.rot),
      sn = Math.sin(h.rot),
      lx = (random() < 0.5 ? -1 : 1) * (h.w / 2 + 2.6 + random() * 1.5),
      lz = -h.side * (h.d / 2 + 1 + random() * 4); // beside the yard, which lies on the house's side away from the road
    plant(h.x + lx * cs + lz * sn, h.z - lx * sn + lz * cs, 0.6 + random() * 0.35);
  }
  for (let n = 0; n < 12 && trees.length < homes.length * SHADE_BY_YARD + 3; n++) {
    const a = random() * TAU,
      r = 7 + random() * 9;
    plant(centre.x + Math.cos(a) * r, centre.z + Math.sin(a) * r, 0.7 + random() * 0.35);
  }
}

/** Default spacing, clearances and counts for clustered hamlets (`layHamlet`), in metres. */
export const HAMLET_DEFAULTS = Object.freeze({
  roadClear: 11,
  reach: 62,
  minRadius: 18,
  aspectZ: 0.8,
  midOffset: -14,
  houseGap: 15,
  maxTries: 400,
  fields: Object.freeze([78, 120]),
  plots: 5,
  plotTries: 60,
  slopeMax: 2,
  folkCount: 14,
  wellFolk: 4,
  walkEvery: 3,
  wellOffset: Object.freeze([15, -22]),
  troughOffset: Object.freeze([4.5, 2]),
  penOffset: Object.freeze([-30, -50]),
  wellTrees: 4,
  hutRadius: 3.1,
  hutStone: 0x6c665c,
  hutTimber: 0x624a34,
  hutMoss: 0x4f5f3b,
});

/**
 * Local corridor frame along a road or bearing through a village from `origin` (`{ x, z }`), rotated by `way` radians
 * (0 runs north-south, turning toward east). `off(p, dx, dz)` offsets across and along the way; `across(x, z)` gives
 * signed distance across the way; `mid` is the village centre offset along the way.
 * @param {{ x: number, z: number }} origin
 * @param {number} [way=0]
 * @param {number} [midOffset=HAMLET_DEFAULTS.midOffset]
 * @returns {{ o: number[], off: (p: number[], dx: number, dz: number) => number[], across: (x: number, z: number) => number, mid: number[], turn: number }}
 */
export function wayThrough(origin, way = 0, midOffset = HAMLET_DEFAULTS.midOffset) {
  const c = Math.cos(way),
    s = Math.sin(way),
    off = (p, dx, dz) => [p[0] + dx * c + dz * s, p[1] - dx * s + dz * c],
    o = [origin.x, origin.z];
  return { o, off, across: (x, z) => (x - origin.x) * c - (z - origin.z) * s, mid: off(o, 0, midOffset), turn: way };
}

/**
 * Whether the ground within `radius` metres of `(x, z)` drops more than `maxDrop` metres across four compass points.
 * @param {(x: number, z: number) => number} ground - Height sampler in metres.
 * @param {number} x
 * @param {number} z
 * @param {number} radius
 * @param {number} [maxDrop=HAMLET_DEFAULTS.slopeMax]
 * @returns {boolean}
 */
export function isRoughGround(ground, x, z, radius, maxDrop = HAMLET_DEFAULTS.slopeMax) {
  const y = [0, 1, 2, 3].map(k => ground(x + Math.cos(k * 1.57) * radius, z + Math.sin(k * 1.57) * radius));
  return Math.max(...y) - Math.min(...y) > maxDrop;
}

/**
 * Builds a generic round stone-footed timber hut with a humped mossy/turf roof into a house kit's builders (`stone`,
 * `wood`, `roof`, `cloth`), suitable for highland or woodland villages. Door faces +z in the kit's local frame.
 * @param {{ stone: object, wood: object, roof: object, cloth?: object }} builders - Kit builders.
 * @param {() => number} random - Deterministic PRNG in `[0, 1)`.
 * @param {object} options
 * @param {object} options.shapes - Unit shapes (`cyl`, `cyl16`, `dome`, `rock`, `box`, `cyl6`).
 * @param {number} [options.radius=HAMLET_DEFAULTS.hutRadius] - Outer radius in metres.
 * @param {number} [options.wallHeight=2.1] - Timber wall height above the stone footing, in metres.
 * @param {number} [options.stoneHex=HAMLET_DEFAULTS.hutStone] - Footing boulder sRGB hex.
 * @param {number} [options.timberHex=HAMLET_DEFAULTS.hutTimber] - Wall timber sRGB hex.
 * @param {number} [options.roofHex=HAMLET_DEFAULTS.hutMoss] - Humped roof sRGB hex.
 * @param {Function} [options.color] - Linear RGB colour helper (`C`).
 * @param {Function} [options.transform] - Transform helper (`TRS`).
 */
export function buildRoundHut(
  builders,
  random,
  {
    shapes,
    radius = HAMLET_DEFAULTS.hutRadius,
    wallHeight = 2.1,
    stoneHex = HAMLET_DEFAULTS.hutStone,
    timberHex = HAMLET_DEFAULTS.hutTimber,
    roofHex = HAMLET_DEFAULTS.hutMoss,
    color = defaultColor,
    transform = defaultTransform,
  },
) {
  const rad = radius * (0.9 + random() * 0.22),
    foot = 0.72 + random() * 0.18,
    wall = wallHeight * (0.92 + random() * 0.16),
    roofRise = rad * (0.58 + random() * 0.14),
    stone = color(stoneHex, 0.08, random),
    timber = color(timberHex, 0.09, random),
    moss = color(roofHex, 0.1, random);
  // Boulder foundation tucked below grade so slopes show no floating seam.
  builders.stone.add(shapes.cyl16 ?? shapes.cyl, dim(stone, 0.92), transform(0, -0.55, 0, rad * 2.08, foot + 0.55, rad * 2.08));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + (random() - 0.5) * 0.18;
    builders.stone.add(
      shapes.rock ?? shapes.box,
      dim(stone, 0.85 + random() * 0.25),
      transform(Math.cos(a) * rad * 0.96, foot * 0.35 - 0.1, Math.sin(a) * rad * 0.96, 0.95 + random() * 0.3, foot * 0.9, 0.82, -a),
    );
  }
  // Rough-hewn timber drum and vertical corner posts.
  builders.wood.add(shapes.cyl16 ?? shapes.cyl, timber, transform(0, foot - 0.05, 0, rad * 1.94, wall, rad * 1.94));
  const darkWood = dim(timber, 0.72);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.2;
    builders.wood.add(
      shapes.cyl6 ?? shapes.box,
      darkWood,
      transform(Math.cos(a) * rad * 0.97, foot, Math.sin(a) * rad * 0.97, 0.18, wall + 0.15, 0.18),
    );
  }
  // Thick-matted humped mossy roof with deep eaves and a timber-rimmed smoke vent.
  const eave = foot + wall - 0.18;
  builders.roof.add(shapes.dome ?? shapes.sph, moss, transform(0, eave, 0, rad * 2.34, roofRise * 1.65, rad * 2.34));
  builders.roof.add(shapes.cyl16 ?? shapes.cyl, dim(moss, 0.86), transform(0, eave - 0.12, 0, rad * 2.36, 0.24, rad * 2.36));
  builders.wood.add(shapes.cyl6 ?? shapes.cyl, darkWood, transform(0, eave + roofRise * 0.78, 0, 0.56, 0.34, 0.56));
  // Recessed plank door and lintel facing +z.
  builders.wood.add(shapes.box, darkWood, transform(0, foot + 0.8, rad * 0.95, 1.18, 1.68, 0.24));
  (builders.cloth ?? builders.wood).add(shapes.box, [0.04, 0.035, 0.03], transform(0, foot + 0.76, rad * 0.99, 0.86, 1.48, 0.12));
  builders.stone.add(shapes.box, dim(stone, 0.95), transform(0, 0.02, rad * 1.16, 1.45, 0.22, 0.72));
}

/**
 * Lays out a clustered hamlet or village off a road or bearing: dwellings in an annular cluster facing the middle,
 * a central well and trough with shade trees, outer worked field plots and threshing floor on gentle ground, an animal
 * pen, villager walking/standing routines, and optional poultry yards. Every dwelling builder is caller-supplied (or
 * defaults to {@link buildRoundHut} when `kit` and `shapes` are given) and invoked inline so RNG streams stay stable.
 *
 * @param {object} options
 * @param {{ x: number, z: number }} options.origin - Hamlet anchor in world metres.
 * @param {number} [options.way=0] - Bearing of the road/way through the hamlet, in radians.
 * @param {number} options.houses - Target number of dwellings to place.
 * @param {() => number} options.random - Deterministic PRNG in `[0, 1)`.
 * @param {(x: number, z: number) => number} options.ground - Ground height sampler in metres.
 * @param {(random: () => number, x: number, z: number, face: number, index: number) => void} [options.buildHouse] - Places one
 *   dwelling at `(x, z)` facing `face` radians; defaults to `buildRoundHut` into `options.kit` when `options.shapes` is provided.
 * @param {object} [options.kit] - Optional house kit (`{ kitAt, builder }`) used by default `buildRoundHut`.
 * @param {object} [options.shapes] - Optional unit shapes used by default `buildRoundHut`.
 * @param {(random: () => number, x: number, z: number, yaw: number) => void} [options.onWell] - Places the village well.
 * @param {(random: () => number, x: number, z: number, yaw: number) => void} [options.onTrough] - Places the watering trough.
 * @param {(x: number, z: number, hx: number, hz: number, rot?: number) => void} [options.addBox] - Registers a box collider.
 * @param {(random: () => number, x: number, z: number, ry: number, w: number, d: number, trees: number[][]) => void} [options.onPlot] - Places one outer field plot.
 * @param {(random: () => number, x: number, z: number, ry: number) => void} [options.onThreshingFloor] - Places the threshing floor once.
 * @param {(random: () => number, x: number, z: number) => void} [options.onPen] - Places the animal pen.
 * @param {(random: () => number, trees: number[][]) => void} [options.onTrees] - Places collected `[x, z, scale?]` trees after the pen and before folk.
 * @param {() => number} [options.smallRandom] - Optional separate PRNG for poultry yard counts.
 * @param {Partial<typeof HAMLET_DEFAULTS>} [options.shape] - Overrides to {@link HAMLET_DEFAULTS}.
 * @returns {{ way: ReturnType<typeof wayThrough>, homes: Array<{ x: number, z: number }>, well: number[], pen: number[], trees: number[][], folk: object[], henYards: number[][] }}
 */
export function layHamlet(options) {
  const settings = { ...HAMLET_DEFAULTS, ...options.shape },
    random = options.random,
    way = wayThrough(options.origin, options.way ?? 0, settings.midOffset),
    homes = [],
    trees = [],
    folk = [],
    buildHouse =
      options.buildHouse ??
      ((rng, x, z, face) => {
        if (!options.kit || !options.shapes) return;
        options.kit.kitAt(
          options.kit.builder,
          x,
          options.ground(x, z),
          z,
          face,
          false,
          (B, rr) => buildRoundHut(B, rr, { shapes: options.shapes }),
          rng,
        );
        options.addBox?.(x, z, settings.hutRadius, settings.hutRadius, face);
      });
  for (let tries = 0; homes.length < options.houses && tries < settings.maxTries; tries++) {
    const a = random() * TAU,
      r = settings.minRadius + random() * (settings.reach - settings.minRadius),
      [x, z] = way.off(way.off(way.o, Math.cos(a) * r, Math.sin(a) * r * settings.aspectZ), 0, settings.midOffset);
    if (Math.abs(way.across(x, z)) < settings.roadClear || homes.some(h => Math.hypot(h.x - x, h.z - z) < settings.houseGap)) continue;
    const index = homes.length;
    homes.push({ x, z });
    buildHouse(random, x, z, Math.atan2(way.mid[0] - x, way.mid[1] - z) + (random() - 0.5) * 0.7, index);
  }
  const [wx, wz] = way.off(way.o, settings.wellOffset[0], settings.wellOffset[1]);
  options.onWell?.(random, wx, wz, 0.4 + way.turn);
  const [tx, tz] = way.off([wx, wz], settings.troughOffset[0], settings.troughOffset[1]);
  options.onTrough?.(random, tx, tz, 1.2 + way.turn);
  if (options.onWell) options.addBox?.(wx, wz, 1.3, 1.3);
  for (let i = 0; i < settings.wellTrees; i++)
    trees.push([
      wx + Math.cos(i * 1.7 + 0.6) * (6 + random() * 3),
      wz + Math.sin(i * 1.7 + 0.6) * (6 + random() * 3),
      0.8 + random() * 0.4,
    ]);
  if (options.onPlot) {
    let floor = false;
    for (let k = 0, tries = 0; k < settings.plots && tries < settings.plotTries; tries++) {
      const a = random() * TAU,
        r = settings.fields[0] + random() * (settings.fields[1] - settings.fields[0]),
        [x, z] = way.off(way.mid, Math.cos(a) * r, Math.sin(a) * r),
        w = 18 + random() * 10,
        d = 15 + random() * 8;
      if (
        Math.abs(way.across(x, z)) < settings.roadClear + w / 2 + 4 ||
        isRoughGround(options.ground, x, z, Math.max(w, d) / 2, settings.slopeMax)
      )
        continue;
      const ry = Math.atan2(way.mid[0] - x, way.mid[1] - z) + (random() - 0.5) * 0.4;
      options.onPlot(random, x, z, ry, w, d, trees);
      k++;
      if (!floor && options.onThreshingFloor) {
        const [fx, fz] = way.off(way.mid, Math.cos(a) * (settings.fields[0] - 16), Math.sin(a) * (settings.fields[0] - 16));
        if (Math.abs(way.across(fx, fz)) > settings.roadClear + 10 && !isRoughGround(options.ground, fx, fz, 8, settings.slopeMax)) {
          options.onThreshingFloor(random, fx, fz, 0);
          floor = true;
        }
      }
    }
  }
  const pen = way.off(way.o, settings.penOffset[0], settings.penOffset[1]);
  options.onPen?.(random, pen[0], pen[1]);
  options.onTrees?.(random, trees);
  for (let i = 0; i < settings.folkCount && homes.length; i++) {
    const h = homes[i % homes.length],
      ax = i < settings.wellFolk ? wx + (random() - 0.5) * 7 : h.x + (random() - 0.5) * 9,
      az = i < settings.wellFolk ? wz + 2 + random() * 4 : h.z + 5 + random() * 3,
      walks = i % settings.walkEvery === 0;
    const one = stander(ax, az, undefined, random, { phase: 100, size: { min: 0.9, spread: 0.14 }, steady: false });
    one.home = random() * 0.8;
    if (walks) Object.assign(one, { bx: wx + (random() - 0.5) * 6, bz: wz + 3, sp: 0.7 + random() * 0.4 });
    else Object.assign(one, { yaw: random() * TAU, role: random() < 0.5 ? 'talk' : 'wait' });
    folk.push(one);
  }
  const henYards = options.smallRandom
    ? homes.filter((_h, i) => i % 2 === 0).map(h => [h.x, h.z + 6.5, 3 + Math.floor(options.smallRandom() * 3), 2.2])
    : [];
  // neighbours meet in knots before their doors and at the well, one alone faces the well or their own door; those going to
  // the well stand there a while before going home
  gatherKnots(folk, seedAt(wx, wz, 2), {
    businessAt: (x, z) => {
      if (Math.hypot(x - wx, z - wz) < 10) return { x: wx, z: wz };
      let best = null,
        bd = 12;
      for (const h of homes) {
        const d = Math.hypot(h.x - x, h.z - z);
        if (d < bd) [best, bd] = [h, d];
      }
      return best;
    },
  });
  haltPacers(folk, seedAt(wx, wz, 3));
  gatherCompanions(folk, seedAt(wx, wz, 6)); // and neighbours go to it together
  return { way, homes, well: [wx, wz], pen, trees, folk, henYards };
}
