/**
 * Planned-town street furniture and civic works: pointed-arch street arcades, planter-lined boulevards, rectangular and
 * circular market squares with fountains, wells, benches and worn paving stones, covered market lanes with sagging
 * striped awnings and stalls/chests, house-courtyard palms and pools, level and sloped walkable decks, and instanced
 * grove placement matrices. Worker-safe.
 *
 * ```js
 * const plan = { yaw: 0, half: 100, depth: 200, wall: 0xb0a088, gates: [] },
 *   town = createCityFortification().cityKit({ id: 'town', decks: [], grid: new Map(), ground: groundAt }, townFrame({ id: 'town', plan, x: 0, z: 0, water: 0 }));
 * const { archOpening, facePut, waterJar, kitAt } = createHouseKit({ shapes: createUnitShapes() });
 * const { fountain } = createTownWorks({ archOpening, facePut, waterJar, kitAt });
 * fountain(town, mulberry32(4), 0, 60); // in the middle of a square
 * ```
 *
 * @level place
 * @need a town's arcades, fountains, squares and covered market lanes
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { pickR as defaultPick } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { C as defaultColor, createUnitShapes, TRS as defaultTransform } from '../builder/primitives.js';
import { addRampDeck } from '../ground/ramp-deck.js';
import { createHouseKit } from './house-kit.js';
import { HOUSE, STREET } from './town-plan.js';

/** Standard arcade bay width, pier-to-pier, in metres. */
export const ARCADE_BAY = 3.4;
/** Standard arcade covered walkway depth in metres. */
export const ARCADE_WALK = 2.8;

const PIER = 0.6;
const PIER_H = 2.35; // arch springing height above walkway, metres
const POINT = 0.3; // pointed-arch crown lift ratio
const PALM_STEP = 13; // tree spacing down planted avenues, metres
const SOUK_STEP = 4.4; // stall spacing along covered market lanes, metres
const AWNING_STEP = 6.2; // overhead awning spacing along covered market lanes, metres

const DEFAULT_PALETTE = {
  fired: [0x9a6a4a, 0x8e5f42, 0xa5765a],
  timber: [0x5a4632, 0x4a3828, 0x6a5238],
  awning: [0xb04a32, 0x2f6a7a, 0xc9a24a, 0xd8cfb8],
  clay: [0xa0603c, 0xb07048, 0x8f5636],
  dressed: [0xd9cfb4, 0xcfc4a8, 0xe2d9c2],
  water: 0x2a6f78,
};
const DEFAULT_ARCADE_RENDER = [0xebe3d0, 0xe4d9c0, 0xf0e9da];

const noop = () => {};
/** Default no-op street and courtyard prop builders. */
export const DEFAULT_TOWN_PROPS = { bench: noop, crates: noop, goods: noop, stall: noop, trough: noop, well: noop };

/**
 * Places a kit prop at `(u, v)` in a town's local frame, rotated by `ry` relative to the town's yaw.
 * @param {Function} kitAt - House-kit `kitAt` placer.
 * @param {object} K - Town fortification/layout kit (`{ kit, f, Y }`).
 * @param {() => number} rng - Seeded random generator.
 * @param {object} options
 * @param {number} options.u - Town-frame U coordinate in metres.
 * @param {number} options.v - Town-frame V coordinate in metres.
 * @param {number} options.ry - Local yaw rotation in radians.
 * @param {Function} options.prop - Prop builder callback `(kit, rng) => void`.
 * @param {number} [options.y] - Elevation in metres (defaults to `K.Y(u, v)`).
 * @returns {void}
 */
export function placeInTown(kitAt, K, rng, { u, v, ry, prop, y = K.Y(u, v) }) {
  const [x, z] = K.f.world(u, v);
  kitAt(K.kit, x, y, z, K.f.yaw + ry, false, prop, rng);
}

/**
 * Returns a prop's yaw rotation in a town frame so its local front (`+z`) faces direction `(mu, mv)`.
 * @param {number} mu - Town-frame U direction component.
 * @param {number} mv - Town-frame V direction component.
 * @returns {number} Yaw angle in radians.
 */
export function townFacing(mu, mv) {
  return Math.atan2(mu, -mv);
}

/**
 * Creates a planned-town civic works and street furniture builder bound to unit shapes, house-kit primitives, prop
 * builders, and palettes.
 * @param {object} [options] - Geometry, prop and palette bindings.
 * @param {object} [options.shapes] - Unit shapes (`{ cyl16, cyl6, taper, sph, box }`).
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] - Linear RGB colour helper.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @param {(rng: () => number, list: Array<any>) => any} [options.pick] - Seeded array picker.
 * @param {Function} [options.archOpening] - House-kit `archOpening` builder.
 * @param {Function} [options.facePut] - House-kit `facePut` helper.
 * @param {Function} [options.waterJar] - House-kit `waterJar` builder.
 * @param {Function} [options.kitAt] - House-kit `kitAt` placer `(kit, x, y, z, yaw, flip, prop, rng)`.
 * @param {object} [options.props] - Street prop builders `{ bench, crates, goods, stall, trough, well }`.
 * @param {object} [options.palette] - Shared palettes `{ fired, timber, awning, clay, dressed, water }`.
 * @param {number[]} [options.arcadeRender] - sRGB hex plaster palette for street arcades.
 * @param {string | ((K: object) => string)} [options.groveOrderKey='palms'] - Order key pushed into `K.orders` by `palmGrove`; a function chooses it per town.
 * @returns {{
 *   BAY: number,
 *   WALK: number,
 *   facing: typeof townFacing,
 *   arcadeBay: Function,
 *   arcades: Function,
 *   streetPalms: Function,
 *   fountain: Function,
 *   squares: Function,
 *   roundSquare: Function,
 *   carvedChest: Function,
 *   soukAwning: Function,
 *   souk: Function,
 *   courtyards: Function,
 *   levelFloor: Function,
 *   rampFloor: Function,
 *   palmGrove: Function,
 *   townWorks: Function,
 * }}
 */
export function createTownWorks(options = {}) {
  const shapes = options.shapes ?? createUnitShapes();
  const color = options.color ?? defaultColor;
  const transform = options.transform ?? defaultTransform;
  const pick = options.pick ?? defaultPick;
  let fallback = null;
  const kitFallback = () => (fallback ??= createHouseKit({ shapes }));
  const archOpening = options.archOpening ?? kitFallback().archOpening;
  const facePut = options.facePut ?? kitFallback().facePut;
  const waterJar = options.waterJar ?? kitFallback().waterJar;
  const kitAt = options.kitAt ?? kitFallback().kitAt;
  const props = { ...DEFAULT_TOWN_PROPS, ...options.props };
  const palette = { ...DEFAULT_PALETTE, ...options.palette };
  const arcadeRender = options.arcadeRender ?? DEFAULT_ARCADE_RENDER;
  const groveOrderKey = options.groveOrderKey ?? 'palms';

  const front = facePut(0, 0, 0);
  const setDown = (K, rng, u, v, ry, prop, y) => placeInTown(kitAt, K, rng, { u, v, ry, prop, y });

  function streetLegs(plan, filter) {
    const legs = [];
    for (const s of plan.town.streets) {
      if (!filter(s)) continue;
      for (let i = 0; i + 1 < s.pts.length; i++) {
        const [u0, v0] = s.pts[i];
        const [u1, v1] = s.pts[i + 1];
        const len = Math.hypot(u1 - u0, v1 - v0);
        legs.push({ s, u0, v0, len, du: (u1 - u0) / len, dv: (v1 - v0) / len });
      }
    }
    return legs;
  }

  function arcadeBay(kit, rng, col, timber, closing) {
    const radius = ARCADE_BAY / 2 - PIER / 2;
    const spring = PIER_H + 0.18;
    const roof = spring + radius * (1 + POINT) + 0.65;
    const z = ARCADE_WALK - PIER / 2;
    kit.stone.box(0, -0.4, ARCADE_WALK / 2, ARCADE_BAY + 0.02, 0.58, ARCADE_WALK + 0.1, dim(col, 0.86));
    for (const x of closing ? [-ARCADE_BAY / 2, ARCADE_BAY / 2] : [-ARCADE_BAY / 2]) {
      kit.stone.box(x, 0, z, PIER + 0.16, 0.34, PIER + 0.16, dim(col, 0.9));
      kit.wall.box(x, 0.34, z, PIER, PIER_H - 0.34, PIER, col);
      kit.stone.box(x, PIER_H, z, PIER + 0.2, 0.18, PIER + 0.2, dim(col, 1.06));
    }
    archOpening(kit.wall, kit.stone, front, col, dim(col, 1.04), 0, spring, radius, z, PIER, POINT, ARCADE_BAY / 2, roof);
    kit.stone.box(0, roof, ARCADE_WALK / 2, ARCADE_BAY + 0.02, 0.2, ARCADE_WALK + 0.4, dim(col, 0.95));
    kit.wall.box(0, roof + 0.2, ARCADE_WALK + 0.05, ARCADE_BAY + 0.02, 0.5, 0.3, col);
    for (const x of [-ARCADE_BAY / 4, ARCADE_BAY / 4])
      kit.wood.box(x, roof - 0.16, ARCADE_WALK / 2, 0.16, 0.16, ARCADE_WALK, dim(timber, 0.9 + rng() * 0.2));
  }

  function arcades(kit, rng, plan) {
    for (const leg of streetLegs(plan, s => s.porch)) {
      for (const side of [-1, 1]) {
        const outU = -leg.dv * side;
        const outV = leg.du * side;
        const edge = leg.s.w / 2;
        const col = color(pick(rng, arcadeRender), 0.03, rng);
        const timber = color(pick(rng, palette.timber), 0.05, rng);
        const count = Math.floor((leg.len - 4) / ARCADE_BAY);
        const spot = k => {
          const t = 2 + (k + 0.5) * ARCADE_BAY;
          return [leg.u0 + leg.du * t + outU * edge, leg.v0 + leg.dv * t + outV * edge];
        };
        const backed = k => {
          if (k < 0 || k >= count) return false;
          const [u, v] = spot(k);
          return [-0.4, 0, 0.4].every(
            f => plan.at(u + leg.du * f * ARCADE_BAY + outU * 1.5, v + leg.dv * f * ARCADE_BAY + outV * 1.5) === HOUSE,
          );
        };
        for (let k = 0; k < count; k++) {
          if (!backed(k)) continue;
          const [u, v] = spot(k);
          const ry = townFacing(-outU, -outV);
          const closing = !backed(k + 1);
          setDown(kit, rng, u, v, ry, kit => arcadeBay(kit, rng, col, timber, closing));
          for (const x of closing ? [-1, 1] : [-1]) {
            const along = (x * side * ARCADE_BAY) / 2;
            const out = ARCADE_WALK - PIER / 2;
            kit.solid(u + leg.du * along - outU * out, v + leg.dv * along - outV * out, PIER / 2, PIER / 2, ry);
          }
        }
      }
    }
  }

  function streetPalms(kit, rng, plan, palms) {
    for (const g of streetLegs(plan, s => s.trees)) {
      for (let t = PALM_STEP / 2; t < g.len; t += PALM_STEP) {
        const u = g.u0 + g.du * t;
        const v = g.v0 + g.dv * t;
        if (plan.at(u, v) !== STREET) continue;
        palms.push([u, v, 0.95 + rng() * 0.35]);
        setDown(kit, rng, u, v, 0, kit => {
          const col = color(pick(rng, palette.fired), 0.05, rng);
          kit.stone.add(shapes.cyl16, col, transform(0, -0.3, 0, 2.2, 0.8, 2.2));
          kit.stone.add(shapes.cyl16, dim(col, 1.1), transform(0, 0.5, 0, 2.3, 0.1, 2.3));
          kit.cloth.add(shapes.cyl16, [0.3, 0.24, 0.17], transform(0, 0.42, 0, 1.9, 0.06, 1.9));
        });
        kit.solid(u, v, 1.1, 1.1);
      }
    }
  }

  function fountain(kit, rng, u, v) {
    const stone = color(pick(rng, palette.dressed), 0.03, rng);
    const [x, z] = kit.f.world(u, v);
    const y = kit.Y(u, v);
    setDown(kit, rng, u, v, 0, kit => {
      kit.stone.add(shapes.cyl16, dim(stone, 0.85), transform(0, -0.4, 0, 11.4, 0.62, 11.4));
      kit.stone.add(shapes.cyl6, dim(stone, 0.95), transform(0, -0.2, 0, 9.6, 0.95, 9.6, Math.PI / 6));
      kit.stone.add(shapes.cyl6, dim(stone, 1.08), transform(0, 0.72, 0, 9.9, 0.14, 9.9, Math.PI / 6));
      kit.stone.add(shapes.cyl16, stone, transform(0, 0.4, 0, 0.9, 2.1, 0.9));
      kit.stone.add(shapes.taper, dim(stone, 1.05), transform(0, 2.5, 0, 3.2, 0.42, 3.2, 0, Math.PI));
      kit.stone.add(shapes.cyl16, stone, transform(0, 2.5, 0, 0.5, 1.2, 0.5));
      kit.stone.add(shapes.taper, dim(stone, 1.05), transform(0, 3.7, 0, 1.6, 0.26, 1.6, 0, Math.PI));
      kit.stone.add(shapes.sph, dim(stone, 1.1), transform(0, 3.85, 0, 0.42, 0.42, 0.42));
    });
    kit.glow('circle', [4.2, 24], palette.water, 0.5, [x, y + 0.6, z]);
    kit.solid(u, v, 5, 5);
  }

  function roundSquare(kit, rng, square, palms) {
    const STALLS = 24;
    const MIDDLE = 12;
    const INNER = 8;
    for (const [n, ringRadius, out] of [
      [STALLS, square.r - 3.2, -1],
      [MIDDLE, square.r * 0.72, 1],
    ]) {
      for (let k = 0; k < n; k++) {
        const a = ((k + rng() * 0.4) / n) * TAU;
        setDown(
          kit,
          rng,
          square.u + Math.cos(a) * ringRadius,
          square.v + Math.sin(a) * ringRadius,
          townFacing(out * Math.cos(a), out * Math.sin(a)),
          rng() < 0.65 ? props.stall : props.goods,
        );
      }
    }
    for (let k = 0; k < INNER; k++) {
      const a = ((k + 0.5) / INNER) * TAU;
      const r = square.r * 0.55;
      if (k % 2) palms.push([square.u + Math.cos(a) * r, square.v + Math.sin(a) * r, 0.9 + rng() * 0.35]);
      else setDown(kit, rng, square.u + Math.cos(a) * r, square.v + Math.sin(a) * r, townFacing(Math.cos(a), Math.sin(a)), props.bench);
    }
    if (!square.stone) return;
    const kerb = color(pick(rng, palette.dressed), 0.04, rng);
    setDown(kit, rng, square.u, square.v, rng() * TAU, kit => {
      kit.stone.add(shapes.cyl16, dim(kerb, 0.9), transform(0, -0.25, 0, 4.4, 0.36, 4.4));
      kit.stone.add(shapes.cyl16, dim(kerb, 0.8), transform(0, -0.2, 0, 3.7, 0.34, 3.7));
      kit.stone.box(0, -0.16, 0, 1.9, 0.3, 1.1, color(0x8a8070, 0.04, rng));
      for (let k = 0; k < 4; k++) kit.stone.box(-0.6 + k * 0.4, 0.13, (rng() - 0.5) * 0.3, 0.22, 0.012, 0.5, color(0x6a6255, 0.05, rng));
    });
  }

  function squares(kit, rng, plan, palms) {
    for (const square of plan.town.squares) {
      if (square.r) {
        roundSquare(kit, rng, square, palms);
        continue;
      }
      if (square.fountain) fountain(kit, rng, square.u, square.v);
      if (square.well) {
        setDown(kit, rng, square.u, square.v, rng() * TAU, props.well);
        setDown(kit, rng, square.u + 3.2, square.v - 1.5, Math.PI / 2, props.trough);
        kit.solid(square.u, square.v, 1.7, 1.7);
      }
      for (const [a, b] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ]) {
        palms.push([square.u + a * (square.w / 2 - 3), square.v + b * (square.d / 2 - 3), 0.9 + rng() * 0.4]);
        setDown(kit, rng, square.u + a * (square.w / 2 - 6.5), square.v + b * (square.d / 2 - 3), townFacing(-a, 0), props.bench);
      }
      for (let i = 0; i < 2; i++) {
        const a = i ? 1 : -1;
        setDown(
          kit,
          rng,
          square.u + a * (square.w / 2 - 2.5),
          square.v + (rng() - 0.5) * 6,
          townFacing(-a, 0),
          rng() < 0.6 ? props.stall : props.goods,
        );
      }
    }
  }

  // Carved stone chest / sarcophagus on a plinth with panelled sides and ridged corner-knobbed lid.
  function carvedChest(kit, rng, x, z, ry, stone) {
    const length = 2.1 + rng() * 0.3;
    const width = 0.8 + rng() * 0.12;
    const height = 0.78 + rng() * 0.12;
    const c = Math.cos(ry);
    const s = Math.sin(ry);
    const at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    const open = rng() < 0.3;
    kit.stone.box(x, 0, z, length + 0.14, 0.14, width + 0.14, dim(stone, 0.88), ry);
    kit.stone.box(x, 0.14, z, length, height, width, stone, ry);
    for (const sd of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const [px, pz] = at(-length / 3 + (k * length) / 3, sd * (width / 2 + 0.006));
        kit.stone.box(px, 0.3, pz, length / 3 - 0.16, height - 0.34, 0.02, dim(stone, 0.9), ry);
      }
    }
    if (open) {
      const [lx, lz] = at(0, width / 2 + 0.45);
      kit.stone.box(lx, 0.02, lz, length, 0.2, width + 0.1, dim(stone, 1.04), ry, 1.15);
      return;
    }
    kit.stone.box(x, 0.14 + height, z, length + 0.08, 0.12, width + 0.08, dim(stone, 1.04), ry);
    for (const sd of [-1, 1]) {
      const [px, pz] = at(0, (sd * width) / 4);
      kit.stone.box(px, 0.22 + height, pz, length, 0.05, width / 2 + 0.04, dim(stone, 1.06), ry, sd * 0.32);
      for (const e of [-1, 1]) {
        const [qx, qz] = at((e * length) / 2, (sd * width) / 2);
        kit.stone.box(qx, 0.26 + height, qz, 0.14, 0.14, 0.14, dim(stone, 1.02), ry);
      }
    }
  }

  function soukAwning(kit, rng, width, cloth, timber) {
    const n = Math.ceil(width / 0.6);
    const sag = 0.35 + rng() * 0.2;
    const top = 4.4 + rng() * 0.5;
    for (const x of [-width / 2, width / 2]) kit.wood.box(x, top - 0.1, 0, 0.18, 0.18, AWNING_STEP - 1.4, timber);
    for (let q = 0; q < n; q++) {
      const t = (q + 0.5) / n - 0.5;
      const x = t * width;
      const y = top - sag * (1 - (2 * t) ** 2);
      kit.cloth.add(
        shapes.box,
        q % 2 ? cloth[0] : cloth[1],
        transform(x, y, 0, width / n + 0.02, 0.03, AWNING_STEP - 1.6, 0, 0, Math.atan(8 * sag * t * (1 / width))),
      );
    }
  }

  function souk(kit, rng, plan) {
    for (const leg of streetLegs(plan, s => s.souk)) {
      const nu = -leg.dv;
      const nv = leg.du;
      const edge = leg.s.w / 2;
      for (let t = 2.5; t < leg.len - 2; t += SOUK_STEP) {
        for (const sd of [-1, 1]) {
          const u = leg.u0 + leg.du * t + nu * sd * (edge - 1.3);
          const v = leg.v0 + leg.dv * t + nv * sd * (edge - 1.3);
          if (plan.at(u + nu * sd * 2, v + nv * sd * 2) !== HOUSE) continue;
          const choice = rng();
          const ry = townFacing(-nu * sd, -nv * sd);
          if (leg.s.coffins && choice < 0.5) {
            setDown(kit, rng, u, v, ry, kit => {
              const stone = color(pick(rng, palette.dressed), 0.05, rng);
              carvedChest(kit, rng, 0, 0.2, 0, stone);
              if (rng() < 0.5) carvedChest(kit, rng, 0.2, -1.15, 0, dim(stone, 0.96));
            });
          } else if (choice < 0.62) setDown(kit, rng, u, v, ry, props.stall);
          else if (choice < 0.82) setDown(kit, rng, u, v, ry, props.goods);
          else {
            setDown(kit, rng, u, v, ry, kit => {
              for (let k = 0; k < 3; k++)
                waterJar(kit.stone, front, (k - 1) * 0.8, 0.3 * (k % 2), 0.8 + rng() * 0.4, color(pick(rng, palette.clay), 0.06, rng), rng);
              props.crates(kit, rng, 2);
            });
          }
        }
      }
      for (let t = AWNING_STEP / 2; t < leg.len; t += AWNING_STEP) {
        const u = leg.u0 + leg.du * t;
        const v = leg.v0 + leg.dv * t;
        if (rng() < 0.15) continue;
        const cloth = [color(pick(rng, palette.awning), 0.06, rng), color(0xd8cfb8, 0.05, rng)];
        const timber = color(pick(rng, palette.timber), 0.05, rng);
        setDown(kit, rng, u, v, townFacing(leg.du, leg.dv), kit => soukAwning(kit, rng, leg.s.w + 0.6, cloth, timber));
      }
    }
  }

  function courtyards(kit, rng, courts, palms) {
    for (const court of courts) {
      const ry = court.rot - kit.f.yaw;
      if (court.rich) {
        palms.push([court.u, court.v + 0.8, 0.8 + rng() * 0.3, court.y]);
        const [x, z] = kit.f.world(court.u, court.v - 1.4);
        kit.glow('plane', [2.6, 1.4], palette.water, 0.45, [x, court.y + 0.12, z], court.rot);
        setDown(
          kit,
          rng,
          court.u,
          court.v - 1.4,
          ry,
          kit => kit.stone.box(0, -0.2, 0, 3.2, 0.3, 2, color(pick(rng, palette.dressed), 0.04, rng)),
          court.y,
        );
      } else if (rng() < 0.55) palms.push([court.u, court.v, 0.65 + rng() * 0.35, court.y]);
      else {
        setDown(
          kit,
          rng,
          court.u,
          court.v,
          ry,
          kit => {
            props.well(kit, rng);
            waterJar(kit.stone, front, 2.1, 0.4, 0.9, color(pick(rng, palette.clay), 0.06, rng), rng);
          },
          court.y,
        );
      }
    }
  }

  function levelFloor(K, u, v, w, d) {
    const heights = [-1, 1].flatMap(a => [-1, 1].map(b => K.Y(u + (a * w) / 2, v + (b * d) / 2)));
    const y = Math.max(...heights);
    const [x, z] = K.f.world(u, v);
    K.sp.decks.push({ x, z, hx: w / 2, hz: d / 2, c: Math.cos(K.f.yaw), s: Math.sin(K.f.yaw), y });
    return { y, drop: y - Math.min(...heights) };
  }

  function rampFloor(K, u0, v0, u1, v1, y0, y1, width) {
    addRampDeck(K.sp.decks, K.f.world, { u0, v0, u1, v1, y0, y1, width });
  }

  function palmGrove(K, rng, spots) {
    const matrices = new Float32Array(spots.length * 16);
    // A planted row may supply its height and turn so it does not advance the other trees' stream.
    spots.forEach(([u, v, s = 1, y, heightScale, yaw], i) => {
      const [x, z] = K.f.world(u, v);
      transform(x, y ?? K.Y(u, v), z, s, heightScale ?? s * (0.8 + rng() * 0.5), s, yaw ?? rng() * TAU).toArray(matrices, i * 16);
    });
    const orderKey = typeof groveOrderKey === 'function' ? groveOrderKey(K) : groveOrderKey;
    const order = { [orderKey]: matrices };
    K.orders.push(order);
    return order;
  }

  function townWorks(K, rng, plan, courts) {
    const palms = [];
    arcades(K, rng, plan);
    streetPalms(K, rng, plan, palms);
    squares(K, rng, plan, palms);
    souk(K, rng, plan);
    courtyards(K, rng, courts, palms);
    return palms;
  }

  return {
    BAY: ARCADE_BAY,
    WALK: ARCADE_WALK,
    facing: townFacing,
    arcadeBay,
    arcades,
    streetPalms,
    fountain,
    squares,
    roundSquare,
    carvedChest,
    soukAwning,
    souk,
    courtyards,
    levelFloor,
    rampFloor,
    palmGrove,
    townWorks,
  };
}
