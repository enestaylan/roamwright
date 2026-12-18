// A village strung along its roads: house plots both sides of each road, nearest the village's middle first, each house facing
// its road with a fenced yard behind (`layVillageYards`), carts, goods and a bench at the crossroads, and shade trees beside some
// yards and on the green. What a world's village has of its own (a landmark inn, boats drawn up on a shore) it lays through hooks.
// Worker-safe: it fills a house kit's builders, a town's far parts and a quarter's specs, and makes no meshes.
import { dim } from '../math/color.js';
import { TAU } from '../math/scalar.js';
import { stander } from '../motion/crowd-stander.js';
import { gatherKnots, haltPacers, seedAt } from '../motion/crowd-gather.js';
import { C as defaultColor, TRS as defaultTransform } from './primitives.js';
import { layVillageYards } from './village-yards.js';

/** The share of a village's houses with a shade tree beside the yard. */
export const SHADE_BY_YARD = 0.4;

/**
 * Lays out one village. Every random draw is taken from the streams given, in a fixed order, so a village is the same each time.
 * @param {object} o
 * @param {{ x: number, z: number, r: number, houses: number }} o.centre - The village's middle, its radius in metres and how
 * many houses it has at most; handed to the hooks as it is (a hook may note things on it).
 * @param {{ fine: number[][], w: number }[]} o.roads - The village's roads: each its fine line of `[x, z]` points and its width
 * in metres.
 * @param {() => number} o.random - The village's own stream: plots, sizes and turns of its houses.
 * @param {() => number} o.crossRandom - The stream of the crossroads' goods and the landmarks' hooks.
 * @param {() => number} o.yardRandom - The stream of the yards.
 * @param {(x: number, z: number) => number} o.ground - The ground's height in metres.
 * @param {(x: number, z: number) => number} o.roadDistance - Metres from the nearest road.
 * @param {(x: number, z: number) => number} o.riverDistance - Metres from the nearest river.
 * @param {(x: number, z: number) => number} [o.clear] - How clear a point is of what a village keeps off (a walled city: 1 on its
 * wall, rising beyond): houses stand where it is at least `clearAtLeast`, shade trees where it is more.
 * @param {number} [o.clearAtLeast] - The least `clear` a house stands at (1.08).
 * @param {number} o.waterLevel - The water's height in metres: houses stand 1.4 m above it, trees 1.5 m.
 * @param {object} o.town - The village's far parts (`createTowns`' `Town`: `add`, `gableRoof`).
 * @param {{ add: (spec: object, ids: Array) => void }} o.quarter - Where each house's spec goes, with the ids of its far parts.
 * @param {object} o.space - The space colliders are laid in.
 * @param {(space: object, x: number, z: number, halfX: number, halfZ: number, rotation: number) => void} o.addBox - Lays a box collider.
 * @param {object} o.kit - The house kit (`createHouseKit`): `kitAt`, `kitPush`, `kitPop`, `kitBarrel`, `facePut`, `propWashing`, `lump`,
 * and `farDress` (a home's far walls show the windows its near build lays).
 * @param {object} o.builder - A filled-as-it-goes kit of builders (`kitNew()`) the near detail is laid into.
 * @param {object} o.shapes - The world's unit shapes (`box`).
 * @param {Function} o.transform - Places a unit shape (`TRS`).
 * @param {Function} o.color - A colour from a hex with jitter (`C`).
 * @param {(x: number, y: number, seed: number) => number} o.noise - Value noise, 0 to 1 (the trodden mud and its puddles).
 * @param {(i: number, random: () => number) => { style: string, col: number[], rc: number[], rise: number, rubble?: boolean, wall?:
 * number|boolean }} o.dress - The `i`-th house's style, wall and roof colours, its roof's rise (metres) and whether it is of rubble,
 * drawing from the village's stream after its size and turn; `wall`, the town's wall material its far walls take.
 * @param {Array<[number, number, Function]>} [o.crossroads] - Things laid about the crossroads: metres from the middle and a
 * prop's builder `(kit, random)`, each where it is clear of road and houses.
 * @param {(kit: object, random: () => number, logs: number) => void} o.woodpile - Builds a yard's woodpile of `logs` logs.
 * @param {(village: object) => void} [o.landmarks] - Lays the village's own landmarks before its houses (keeping them clear
 * through `village.keepOut`).
 * @param {(village: object) => void} [o.shore] - Lays what the village has on its shore after the crossroads (`village.free`).
 * @param {{ random: () => number, plant: (x: number, z: number, size: number) => void }|null} [o.shade] - Shade trees: their
 * stream and how one is planted; none where not given.
 * @param {object} [o.palette] - The yards' colours (`YARD_PALETTE` of `village-yards.js`).
 * @param {number} [o.plotScale=1] - Scale of the house footprints.
 * @param {Function} [o.buildHome] - Receives the accepted plot to build its own house and collider in place of the gable.
 * @param {Function|null} [o.yards=layVillageYards] - Furnishes the accepted plots; null leaves them open.
 * @param {number} [o.salt] - Mixed into each house's seed (the village's x).
 * @returns {{ homes: object[], keepOut: number[][], hens: number[][] }} The houses laid (`{ x, y, z, w, d, rot, side, off, r }`),
 * the circles kept clear (`[x, z, r]`) and, for each yard with a coop, `[x, z, hens, metres they stray]`.
 */
export function layVillage(o) {
  const { centre: c, roads, random: rng, ground: Y, roadDistance, riverDistance, clear = () => Infinity, clearAtLeast = 1.08 } = o;
  const { waterLevel, town, quarter: Q, space: sp, addBox, salt = c.x } = o;
  const homes = [],
    keepOut = [],
    hens = [];
  const free = (x, z, r) =>
    !homes.some(h => Math.hypot(h.x - x, h.z - z) < r + h.r) && !keepOut.some(k => Math.hypot(k[0] - x, k[1] - z) < r + k[2]);
  const village = { ...o, homes, keepOut, hens, free };
  o.landmarks?.(village);
  // the house plots: both sides of each of the village's roads, nearest the village's middle first
  const plots = [];
  for (const road of roads) {
    const f = road.fine,
      hw = road.w / 2;
    for (let i = 2, next = 0, run = 0; i < f.length - 2; i++) {
      run += Math.hypot(f[i][0] - f[i - 1][0], f[i][1] - f[i - 1][1]);
      if (run < next) continue;
      next = run + 6.5 + rng() * 3;
      const [px, pz] = f[i];
      if (Math.hypot(px - c.x, pz - c.z) > c.r + 14) continue;
      const tx = f[i + 2][0] - f[i - 2][0],
        tz = f[i + 2][1] - f[i - 2][1],
        tl = Math.hypot(tx, tz),
        ux = tx / tl,
        uz = tz / tl;
      for (const side of [-1, 1]) plots.push({ px, pz, ux, uz, side, hw, d: Math.hypot(px - c.x, pz - c.z) + rng() * 10 });
    }
  }
  plots.sort((a, b) => a.d - b.d);
  for (const q of plots) {
    if (homes.length >= c.houses) break;
    const w = (4.8 + rng() * 2.6) * (o.plotScale ?? 1),
      d = (4.4 + rng() * 2) * (o.plotScale ?? 1),
      off = q.hw + 2.6 + d / 2 + rng() * 2.5,
      x = q.px - q.uz * q.side * off,
      z = q.pz + q.ux * q.side * off;
    if (
      roadDistance(x, z) < q.hw + d / 2 + 1.2 ||
      riverDistance(x, z) < 10 ||
      clear(x, z) < clearAtLeast ||
      Y(x, z) < waterLevel + 1.4 ||
      !free(x, z, Math.hypot(w, d) / 2 + 0.8)
    )
      continue;
    const s = -q.side,
      i = homes.length; // s: the side of the house its yard is on, away from the road
    const y = Y(x, z),
      h = 2.8 + rng() * 1.8,
      rot = Math.atan2(-q.uz, q.ux) + (rng() - 0.5) * 0.24,
      lean = (rng() - 0.5) * 0.14;
    const home = { x, y, z, w, d, rot, side: -s, off, r: Math.hypot(w, d) / 2 + 3 };
    if (o.buildHome) o.buildHome(home, i);
    else {
      const { style, col, rc, rise, rubble = false, wall = 0 } = o.dress(i, rng);
      const spec = {
        x,
        y,
        z,
        w,
        d,
        h,
        rot,
        lean,
        style,
        form: 'gable',
        turn: false,
        rise,
        chim: i % 3 === 0,
        col,
        rc,
        seed: i * 977 + 3 + salt,
        streetLit: 0,
        ruin: 1,
        rubble,
      };
      // far, its walls show the windows the kit's house lays near (farDress), its floor 0.8 m over the far wall's foot
      Q.add(spec, [
        town.add('box', x, y - 0.8, z, w, h + 0.8, d, rot, col, 0, lean, wall, o.kit.farDress(spec, 0, 0.8)),
        ...town.gableRoof(x, y + h - 0.1, z, w, rise, d, rot, rc, col, 0.9, lean * 1.6),
      ]);
      addBox(sp, x, z, w / 2, d / 2, rot);
    }
    homes.push(home);
  }
  if (o.shade) plantShade(village);
  // carts, goods and a bench at the crossroads
  for (const [dx, dz, fn] of o.crossroads ?? []) {
    const x = c.x + dx,
      z = c.z + dz;
    if (roadDistance(x, z) < 3.5 || !free(x, z, 1.5)) continue;
    o.kit.kitAt(o.builder, x, Y(x, z), z, o.crossRandom() * 6, 0, fn, o.crossRandom);
  }
  o.shore?.(village);
  const yards = o.yards === undefined ? layVillageYards : o.yards;
  yards?.(village);
  return { homes, keepOut, hens };
}

// A village's shade trees: one beside some yards, out of the way of its fence, and a few on the green round the crossroads; never
// on a road, in a river or the water, or against a house or a yard. Drawn from their own stream.
function plantShade(village) {
  const { centre: c, homes, keepOut, ground: Y, roadDistance, riverDistance, clear = () => Infinity, clearAtLeast = 1.08 } = village;
  const R = village.shade.random,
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
    if (R() > SHADE_BY_YARD) continue;
    const cs = Math.cos(h.rot),
      sn = Math.sin(h.rot),
      lx = (R() < 0.5 ? -1 : 1) * (h.w / 2 + 2.6 + R() * 1.5),
      lz = -h.side * (h.d / 2 + 1 + R() * 4); // beside the yard, which lies on the house's side away from the road
    plant(h.x + lx * cs + lz * sn, h.z - lx * sn + lz * cs, 0.6 + R() * 0.35);
  }
  for (let n = 0; n < 12 && trees.length < homes.length * SHADE_BY_YARD + 3; n++) {
    const a = R() * TAU,
      r = 7 + R() * 9;
    plant(c.x + Math.cos(a) * r, c.z + Math.sin(a) * r, 0.7 + R() * 0.35);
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
 * @param {{ stone: object, wood: object, roof: object, cloth?: object }} B - Kit builders.
 * @param {() => number} R - Deterministic PRNG in `[0, 1)`.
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
  B,
  R,
  {
    shapes: U,
    radius = HAMLET_DEFAULTS.hutRadius,
    wallHeight = 2.1,
    stoneHex = HAMLET_DEFAULTS.hutStone,
    timberHex = HAMLET_DEFAULTS.hutTimber,
    roofHex = HAMLET_DEFAULTS.hutMoss,
    color = defaultColor,
    transform = defaultTransform,
  },
) {
  const rad = radius * (0.9 + R() * 0.22),
    foot = 0.72 + R() * 0.18,
    wall = wallHeight * (0.92 + R() * 0.16),
    roofRise = rad * (0.58 + R() * 0.14),
    stone = color(stoneHex, 0.08, R),
    timber = color(timberHex, 0.09, R),
    moss = color(roofHex, 0.1, R);
  // Boulder foundation tucked below grade so slopes show no floating seam.
  B.stone.add(U.cyl16 ?? U.cyl, dim(stone, 0.92), transform(0, -0.55, 0, rad * 2.08, foot + 0.55, rad * 2.08));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + (R() - 0.5) * 0.18;
    B.stone.add(
      U.rock ?? U.box,
      dim(stone, 0.85 + R() * 0.25),
      transform(Math.cos(a) * rad * 0.96, foot * 0.35 - 0.1, Math.sin(a) * rad * 0.96, 0.95 + R() * 0.3, foot * 0.9, 0.82, -a),
    );
  }
  // Rough-hewn timber drum and vertical corner posts.
  B.wood.add(U.cyl16 ?? U.cyl, timber, transform(0, foot - 0.05, 0, rad * 1.94, wall, rad * 1.94));
  const darkWood = dim(timber, 0.72);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.2;
    B.wood.add(U.cyl6 ?? U.box, darkWood, transform(Math.cos(a) * rad * 0.97, foot, Math.sin(a) * rad * 0.97, 0.18, wall + 0.15, 0.18));
  }
  // Thick-matted humped mossy roof with deep eaves and a timber-rimmed smoke vent.
  const eave = foot + wall - 0.18;
  B.roof.add(U.dome ?? U.sph, moss, transform(0, eave, 0, rad * 2.34, roofRise * 1.65, rad * 2.34));
  B.roof.add(U.cyl16 ?? U.cyl, dim(moss, 0.86), transform(0, eave - 0.12, 0, rad * 2.36, 0.24, rad * 2.36));
  B.wood.add(U.cyl6 ?? U.cyl, darkWood, transform(0, eave + roofRise * 0.78, 0, 0.56, 0.34, 0.56));
  // Recessed plank door and lintel facing +z.
  B.wood.add(U.box, darkWood, transform(0, foot + 0.8, rad * 0.95, 1.18, 1.68, 0.24));
  (B.cloth ?? B.wood).add(U.box, [0.04, 0.035, 0.03], transform(0, foot + 0.76, rad * 0.99, 0.86, 1.48, 0.12));
  B.stone.add(U.box, dim(stone, 0.95), transform(0, 0.02, rad * 1.16, 1.45, 0.22, 0.72));
}

/**
 * Lays out a clustered hamlet or village off a road or bearing: dwellings in an annular cluster facing the middle,
 * a central well and trough with shade trees, outer worked field plots and threshing floor on gentle ground, an animal
 * pen, villager walking/standing routines, and optional poultry yards. Every dwelling builder is caller-supplied (or
 * defaults to {@link buildRoundHut} when `kit` and `shapes` are given) and invoked inline so RNG streams stay stable.
 *
 * @param {object} o
 * @param {{ x: number, z: number }} o.origin - Hamlet anchor in world metres.
 * @param {number} [o.way=0] - Bearing of the road/way through the hamlet, in radians.
 * @param {number} o.houses - Target number of dwellings to place.
 * @param {() => number} o.random - Deterministic PRNG in `[0, 1)`.
 * @param {(x: number, z: number) => number} o.ground - Ground height sampler in metres.
 * @param {(R: () => number, x: number, z: number, face: number, index: number) => void} [o.buildHouse] - Places one
 *   dwelling at `(x, z)` facing `face` radians; defaults to `buildRoundHut` into `o.kit` when `o.shapes` is provided.
 * @param {object} [o.kit] - Optional house kit (`{ kitAt, builder }`) used by default `buildRoundHut`.
 * @param {object} [o.shapes] - Optional unit shapes used by default `buildRoundHut`.
 * @param {(R: () => number, x: number, z: number, yaw: number) => void} [o.onWell] - Places the village well.
 * @param {(R: () => number, x: number, z: number, yaw: number) => void} [o.onTrough] - Places the watering trough.
 * @param {(x: number, z: number, hx: number, hz: number, rot?: number) => void} [o.addBox] - Registers a box collider.
 * @param {(R: () => number, x: number, z: number, ry: number, w: number, d: number, trees: number[][]) => void} [o.onPlot] - Places one outer field plot.
 * @param {(R: () => number, x: number, z: number, ry: number) => void} [o.onThreshingFloor] - Places the threshing floor once.
 * @param {(R: () => number, x: number, z: number) => void} [o.onPen] - Places the animal pen.
 * @param {(R: () => number, trees: number[][]) => void} [o.onTrees] - Places collected `[x, z, scale?]` trees after the pen and before folk.
 * @param {() => number} [o.smallRandom] - Optional separate PRNG for poultry yard counts.
 * @param {Partial<typeof HAMLET_DEFAULTS>} [o.shape] - Overrides to {@link HAMLET_DEFAULTS}.
 * @returns {{ way: ReturnType<typeof wayThrough>, homes: Array<{ x: number, z: number }>, well: number[], pen: number[], trees: number[][], folk: object[], henYards: number[][] }}
 */
export function layHamlet(o) {
  const K = { ...HAMLET_DEFAULTS, ...o.shape },
    R = o.random,
    W = wayThrough(o.origin, o.way ?? 0, K.midOffset),
    homes = [],
    trees = [],
    folk = [],
    buildHouse =
      o.buildHouse ??
      ((r, x, z, face) => {
        if (!o.kit || !o.shapes) return;
        o.kit.kitAt(o.kit.builder, x, o.ground(x, z), z, face, false, (B, rr) => buildRoundHut(B, rr, { shapes: o.shapes }), r);
        o.addBox?.(x, z, K.hutRadius, K.hutRadius, face);
      });
  for (let tries = 0; homes.length < o.houses && tries < K.maxTries; tries++) {
    const a = R() * TAU,
      r = K.minRadius + R() * (K.reach - K.minRadius),
      [x, z] = W.off(W.off(W.o, Math.cos(a) * r, Math.sin(a) * r * K.aspectZ), 0, K.midOffset);
    if (Math.abs(W.across(x, z)) < K.roadClear || homes.some(h => Math.hypot(h.x - x, h.z - z) < K.houseGap)) continue;
    const index = homes.length;
    homes.push({ x, z });
    buildHouse(R, x, z, Math.atan2(W.mid[0] - x, W.mid[1] - z) + (R() - 0.5) * 0.7, index);
  }
  const [wx, wz] = W.off(W.o, K.wellOffset[0], K.wellOffset[1]);
  o.onWell?.(R, wx, wz, 0.4 + W.turn);
  const [tx, tz] = W.off([wx, wz], K.troughOffset[0], K.troughOffset[1]);
  o.onTrough?.(R, tx, tz, 1.2 + W.turn);
  if (o.onWell) o.addBox?.(wx, wz, 1.3, 1.3);
  for (let i = 0; i < K.wellTrees; i++)
    trees.push([wx + Math.cos(i * 1.7 + 0.6) * (6 + R() * 3), wz + Math.sin(i * 1.7 + 0.6) * (6 + R() * 3), 0.8 + R() * 0.4]);
  if (o.onPlot) {
    let floor = false;
    for (let k = 0, tries = 0; k < K.plots && tries < K.plotTries; tries++) {
      const a = R() * TAU,
        r = K.fields[0] + R() * (K.fields[1] - K.fields[0]),
        [x, z] = W.off(W.mid, Math.cos(a) * r, Math.sin(a) * r),
        w = 18 + R() * 10,
        d = 15 + R() * 8;
      if (Math.abs(W.across(x, z)) < K.roadClear + w / 2 + 4 || isRoughGround(o.ground, x, z, Math.max(w, d) / 2, K.slopeMax)) continue;
      const ry = Math.atan2(W.mid[0] - x, W.mid[1] - z) + (R() - 0.5) * 0.4;
      o.onPlot(R, x, z, ry, w, d, trees);
      k++;
      if (!floor && o.onThreshingFloor) {
        const [fx, fz] = W.off(W.mid, Math.cos(a) * (K.fields[0] - 16), Math.sin(a) * (K.fields[0] - 16));
        if (Math.abs(W.across(fx, fz)) > K.roadClear + 10 && !isRoughGround(o.ground, fx, fz, 8, K.slopeMax)) {
          o.onThreshingFloor(R, fx, fz, 0);
          floor = true;
        }
      }
    }
  }
  const pen = W.off(W.o, K.penOffset[0], K.penOffset[1]);
  o.onPen?.(R, pen[0], pen[1]);
  o.onTrees?.(R, trees);
  for (let i = 0; i < K.folkCount && homes.length; i++) {
    const h = homes[i % homes.length],
      ax = i < K.wellFolk ? wx + (R() - 0.5) * 7 : h.x + (R() - 0.5) * 9,
      az = i < K.wellFolk ? wz + 2 + R() * 4 : h.z + 5 + R() * 3,
      walks = i % K.walkEvery === 0;
    const one = stander(ax, az, undefined, R, { phase: 100, size: { min: 0.9, spread: 0.14 }, steady: false });
    one.home = R() * 0.8;
    if (walks) Object.assign(one, { bx: wx + (R() - 0.5) * 6, bz: wz + 3, sp: 0.7 + R() * 0.4 });
    else Object.assign(one, { yaw: R() * TAU, role: R() < 0.5 ? 'talk' : 'wait' });
    folk.push(one);
  }
  const henYards = o.smallRandom
    ? homes.filter((_h, i) => i % 2 === 0).map(h => [h.x, h.z + 6.5, 3 + Math.floor(o.smallRandom() * 3), 2.2])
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
  return { way: W, homes, well: [wx, wz], pen, trees, folk, henYards };
}
