// A village strung along its roads: house plots both sides of each road, nearest the village's middle first, each house facing
// its road with a fenced yard behind (`layVillageYards`), carts, goods and a bench at the crossroads, and shade trees beside some
// yards and on the green. What a world's village has of its own (a landmark inn, boats drawn up on a shore) it lays through hooks.
// Worker-safe: it fills a house kit's builders, a town's far parts and a quarter's specs, and makes no meshes.
import { TAU } from '../math/scalar.js';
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
 * @param {object} o.kit - The house kit (`createHouseKit`): `kitAt`, `kitPush`, `kitPop`, `kitBarrel`, `facePut`, `propWashing`, `lump`.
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
      Q.add(
        {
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
        },
        [
          town.add('box', x, y - 0.8, z, w, h + 0.8, d, rot, col, 0, lean, wall),
          ...town.gableRoof(x, y + h - 0.1, z, w, rise, d, rot, rc, col, 0.9, lean * 1.6),
        ],
      );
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
