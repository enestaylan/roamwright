/**
 * Fortified courtyard inn (caravanserai / roadhouse): square crenellated brick enclosure with round corner towers and
 * mid-wall half-round towers, monumental recessed pointed-arch portal gateway, two-storey interior domed room ranges
 * fronted by pointed-arch arcades, lit room doorways, entry steps and walkable decks, arcade lanterns, court well and
 * caravan loads. Worker-safe.
 *
 * ```js
 * const plan = { yaw: 0, half: 100, depth: 200, wall: 0xb0a088, gates: [] },
 *   town = createCityFortification().cityKit({ id: 'town', decks: [], grid: new Map(), ground: groundAt }, townFrame({ id: 'town', plan, x: 0, z: 0, water: 0 }));
 * const { archRing, facePut, kitPush, kitPop, kitAt } = createHouseKit({ shapes: createUnitShapes() });
 * const { buildCourtyardInn } = createCourtyardInn({ archRing, facePut, kitPush, kitPop, kitAt });
 * buildCourtyardInn(town, mulberry32(4), 0, 80, 44); // 44 m a side, about (0, 80)
 * ```
 *
 * @level place
 * @need an inn about a court, with a great gate, arcades and rooms on two floors
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { createHash, pickR as defaultPick } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { C as defaultColor, createUnitShapes, TRS as defaultTransform } from '../builder/primitives.js';
import { addMerlonRow, addRoundTower } from './fort-parts.js';
import { addRampDeck } from '../ground/ramp-deck.js';
import { buildPortalGateway, portalGatewayLights } from './fort-portal.js';
import { createHouseKit } from './house-kit.js';
import { ARCADE_BAY, ARCADE_WALK, createTownWorks, DEFAULT_TOWN_PROPS, placeInTown } from './town-works.js';

const defaultHash2 = createHash(0);

const RANGE = 9; // depth of room ranges including outer wall, metres
const STOREY = 5.2; // single-storey arcade height, metres
const HEIGHT = 10.4; // outer range roof height, metres
const MERLON = 1.5;
const PASSAGE = 5; // clear entry passage width, metres
const TOWER = 5.6; // corner tower shaft diameter, metres
const GATE_W = 15; // portal block width, metres
const GATE_OUT = 2.4; // portal projection proud of front wall, metres
const ARCH = 4.2; // portal recess half-width, metres
const STEP = 0.2; // maximum entry step rise, metres
const TREAD = 0.42; // entry step tread depth, metres
const LIT_ROOMS = 0.4; // share of courtyard rooms showing interior lamplight at night
const WALK_LAMP = 3; // chain-hung arcade lantern height above floor, metres
const WALK_ROOF = 5; // underside height of arcade walk roof, metres
const COURT_FIRE = [3, 4.5]; // brazier offsets either side of court well and toward gate, metres
const DARK = [0.07, 0.06, 0.05];

const DEFAULT_PALETTE = {
  fired: [0x9a6a4a, 0x8e5f42, 0xa5765a],
  domes: [0x2f6f80, 0x3a7a8a, 0xd8d0bc],
  timber: [0x5a4632, 0x4a3828, 0x6a5238],
  earth: 0xa8916c,
};
const DEFAULT_PLASTER = [0xd8c7a2, 0xcdb48a, 0xe0d2b4];
const DEFAULT_WARM = [
  [1.0, 0.72, 0.34],
  [1.0, 0.64, 0.26],
  [0.95, 0.78, 0.44],
];

/**
 * Creates a fortified courtyard-inn builder bound to unit shapes, house-kit primitives, arcade builder, props, and palettes.
 * @param {object} [options] - Geometry, prop, and palette bindings.
 * @param {object} [options.shapes] - Unit shapes (`{ box, cyl16, dome16, quad }`).
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] - Linear RGB colour helper.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @param {(x: number, y: number, seed: number) => number} [options.hash] - Deterministic 2D hash in `[0, 1)`.
 * @param {(rng: () => number, list: Array<any>) => any} [options.pick] - Seeded array picker.
 * @param {Function} [options.archRing] - House-kit `archRing` builder.
 * @param {Function} [options.kitPush] - House-kit frame push `(x, y, z, ry)`.
 * @param {Function} [options.kitPop] - House-kit frame pop.
 * @param {Function} [options.kitAt] - House-kit prop placer.
 * @param {Function} [options.litAt] - House-kit lit-window colour helper.
 * @param {Function} [options.arcadeBay] - Pointed-arch arcade bay builder (`createTownWorks().arcadeBay`).
 * @param {Function} [options.levelFloor] - Flat deck builder (`createTownWorks().levelFloor`).
 * @param {object} [options.props] - Courtyard prop builders `{ bench, crates, goods, trough, well }`.
 * @param {object} [options.palette] - Shared palettes `{ fired, domes, timber, earth }`.
 * @param {number[]} [options.plasterPalette] - sRGB hex plaster palette for interior walls and arcades.
 * @param {Array<number[]>} [options.warmColors] - Linear RGB window-light colour table for lit rooms.
 * @returns {{
 *   gateway: Function,
 *   noteGateway: Function,
 *   courtyardInnLights: Function,
 *   buildArcadedRanges: Function,
 *   buildEntrySteps: Function,
 *   buildCourtyardInn: Function,
 * }}
 */
export function createCourtyardInn(options = {}) {
  const shapes = options.shapes ?? createUnitShapes();
  const color = options.color ?? defaultColor;
  const transform = options.transform ?? defaultTransform;
  const hash = options.hash ?? defaultHash2;
  const pick = options.pick ?? defaultPick;
  let kitFallback = null;
  const getKit = () => (kitFallback ??= createHouseKit({ shapes, hash }));
  const archRing = options.archRing ?? getKit().archRing;
  const kitPush = options.kitPush ?? getKit().kitPush;
  const kitPop = options.kitPop ?? getKit().kitPop;
  const kitAt = options.kitAt ?? getKit().kitAt;
  const litAt = options.litAt ?? getKit().litAt;
  let worksFallback = null;
  const getWorks = () => (worksFallback ??= createTownWorks({ shapes, color, transform, pick, kitAt }));
  const arcadeBay = options.arcadeBay ?? getWorks().arcadeBay;
  const levelFloor = options.levelFloor ?? getWorks().levelFloor;
  const props = { ...DEFAULT_TOWN_PROPS, ...options.props };
  const palette = { ...DEFAULT_PALETTE, ...options.palette };
  const plasterPalette = options.plasterPalette ?? DEFAULT_PLASTER;
  const warmColors = options.warmColors ?? DEFAULT_WARM;
  const setDown = (K, rng, u, v, ry, prop, y) => placeInTown(kitAt, K, rng, { u, v, ry, prop, y });

  const merlons = (kit, len, y, z, col) =>
    addMerlonRow(kit.stone, len, { y, z, color: col, width: MERLON, height: 0.9, depth: 0.6, step: MERLON * 2 });

  const roundTower = (kit, x, z, dia, h, col, deep) =>
    addRoundTower(kit.stone, {
      x,
      y: 0,
      z,
      diameter: dia,
      height: h,
      deep,
      color: col,
      cylinder: shapes.cyl16,
      transform,
      footTint: 0.86,
      footOver: 0.5,
      footRise: 1,
      shaftTint: 1,
      headTint: 1.08,
      headOver: 0.3,
      headHeight: 0.3,
      headDrop: 0.1,
      merlonPitch: MERLON * 2,
      merlonFromShaft: true,
      merlonInset: 0.25,
      merlonWidth: MERLON * 0.8,
      merlonHeight: 0.9,
      merlonDepth: 0.55,
      merlonRise: 0.2,
    });

  const gateway = (kit, half, col, plaster, tile, timber, shut = false, deep = 1) =>
    buildPortalGateway(kit, half, { color: col, plaster, tile, timber, archRing, box: shapes.box, shut, deep });

  const noteGateway = (K, u, v, y, half) => K.doors.push(portalGatewayLights(u, v, y, half));

  function courtyardInnLights(K, u, v, y, size) {
    const walk = size / 2 - RANGE - 0.1 - ARCADE_WALK / 2;
    const beside = PASSAGE / 2 + ARCADE_BAY * 1.5;
    const hung = (du, dv, rot) => [u + du, v + dv, y + WALK_LAMP, WALK_ROOF - WALK_LAMP, rot];
    K.doors.push({
      lamps: [
        hung(walk, 0, -Math.PI / 2),
        hung(0, walk, 0),
        hung(-walk, 0, Math.PI / 2),
        hung(-beside, -walk, Math.PI),
        hung(beside, -walk, Math.PI),
      ],
      fires: [-1, 1].map(s => [u + s * COURT_FIRE[0], v - COURT_FIRE[1]]),
    });
  }

  function buildArcadedRanges(kit, rng, size, col, plaster, roof, timber, deep, seed) {
    const half = size / 2;
    const inner = half - RANGE;
    const n = Math.floor((2 * (inner - ARCADE_WALK)) / ARCADE_BAY);
    const run = (n * ARCADE_BAY) / 2;
    const open = (side, k) => side === 0 && Math.abs((k - (n - 1) / 2) * ARCADE_BAY) < PASSAGE / 2 + 0.5;
    for (let side = 0; side < 4; side++) {
      kitPush(0, 0, 0, (side * Math.PI) / 2);
      if (side === 0) {
        const part = half - PASSAGE / 2;
        for (const s of [-1, 1]) kit.stone.box(s * (PASSAGE / 2 + part / 2), -deep, half - RANGE / 2, part, HEIGHT + deep, RANGE, col);
        kit.stone.box(0, STOREY + 1.2, half - RANGE / 2, PASSAGE + 0.1, HEIGHT - STOREY - 1.2, RANGE, col);
      } else {
        kit.stone.box(0, -deep, half - RANGE / 2, size, HEIGHT + deep, RANGE, col);
        roundTower(kit, 0, half + 0.6, TOWER * 0.7, HEIGHT - 0.6, col, deep);
      }
      kit.wall.box(0, 0.2, inner - 0.05, 2 * inner, HEIGHT - 0.4, 0.1, plaster);
      kit.wall.box(0, HEIGHT, half - RANGE / 2, size - 1.2, 0.08, RANGE - 0.6, roof);
      merlons(kit, size, HEIGHT, half - 0.3, col);
      for (const s of [-1, 1])
        kit.wall.box(s * (run + (inner - run) / 2), 0, inner - ARCADE_WALK / 2, inner - run, HEIGHT, ARCADE_WALK, plaster);
      for (let k = 0; k < n; k++) {
        if (open(side, k)) continue;
        const x = (k - (n - 1) / 2) * ARCADE_BAY;
        const closing = k === 0 || open(side, k - 1);
        kit.roof.add(shapes.dome16, dim(roof, 0.97 + 0.06 * (k % 2)), transform(x, HEIGHT - 0.1, half - RANGE / 2, 2.9, 2.2, 2.9));
        for (let storey = 0; storey < 2; storey++) {
          kit.stone.box(x, storey * STOREY + 0.05, inner - 0.13, 1.3, 2.4, 0.06, DARK);
          if (hash(side * 64 + k, storey, seed) < LIT_ROOMS) {
            const lit = litAt(
              warmColors[(hash(k, side * 2 + storey, seed + 1) * warmColors.length) | 0],
              hash(side, k * 2 + storey, seed + 2),
              true,
            );
            kit.glass.add(shapes.quad, lit, transform(x, storey * STOREY + 0.1, inner - 0.17, 1.2, 2.3, 1, Math.PI));
          }
          kitPush(x, storey * STOREY, inner - 0.1, Math.PI);
          arcadeBay(kit, rng, plaster, timber, closing);
          kitPop();
        }
      }
      kitPop();
    }
  }

  function buildEntrySteps(kit, face, sill, col) {
    const n = Math.ceil(sill / STEP);
    for (let k = 0; k < n; k++) {
      const top = -sill + ((k + 1) * sill) / n;
      kit.stone.box(
        0,
        -sill - 0.4,
        face + (n - k) * TREAD - TREAD / 2,
        2 * ARCH,
        top + sill + 0.4,
        TREAD + 0.02,
        dim(col, 0.95 + 0.03 * (k % 2)),
      );
    }
  }

  function buildCourtyardInn(kit, rng, u, v, size) {
    const col = color(pick(rng, palette.fired), 0.04, rng);
    const plaster = color(pick(rng, plasterPalette), 0.03, rng);
    const tile = color(palette.domes[0], 0.05, rng);
    const timber = color(pick(rng, palette.timber), 0.05, rng);
    const half = size / 2;
    const { y, drop } = levelFloor(kit, u, v, size, size);
    const sill = y - kit.Y(u, v - half - GATE_OUT - 2.5);
    const deep = drop + 1;
    setDown(
      kit,
      rng,
      u,
      v,
      0,
      kit => {
        buildArcadedRanges(kit, rng, size, col, plaster, dim(plaster, 0.82), timber, deep, Math.round(u * 7 + v * 13));
        for (const x of [-half, half]) for (const z of [-half, half]) roundTower(kit, x, z, TOWER, HEIGHT + 1.6, col, deep);
        gateway(kit, half, col, plaster, tile, timber, false, deep);
        kit.wall.box(0, -deep, 0, size - 1, deep - 0.02, size - 1, color(palette.earth, 0.04, rng));
        buildEntrySteps(kit, half + GATE_OUT, sill, col);
      },
      y,
    );
    noteGateway(kit, u, v, y, half);
    courtyardInnLights(kit, u, v, y, size);
    const face = half + GATE_OUT;
    const n = Math.ceil(sill / STEP);
    if (n > 1)
      addRampDeck(kit.sp.decks, kit.f.world, {
        u0: u,
        v0: v - face - n * TREAD,
        u1: u,
        v1: v - face - TREAD,
        y0: y - sill,
        y1: y,
        width: 2 * ARCH,
      });
    addRampDeck(kit.sp.decks, kit.f.world, {
      u0: u,
      v0: v - face - Math.min(n, 1) * TREAD,
      u1: u,
      v1: v - half + 0.5,
      y0: y,
      y1: y,
      width: PASSAGE,
    });
    setDown(kit, rng, u, v, rng() * TAU, props.well, y);
    for (const s of [-1, 1]) setDown(kit, rng, u + s * 4.5, v, Math.PI / 2, props.trough, y);
    for (let k = 0; k < 9; k++) {
      const a = rng() * TAU;
      const d = 6 + rng() * 5;
      setDown(
        kit,
        rng,
        u + Math.cos(a) * d,
        v + Math.sin(a) * d,
        rng() * TAU,
        rng() < 0.6 ? props.goods : (b, r) => props.crates(b, r, 3),
        y,
      );
    }
    for (const s of [-1, 1]) setDown(kit, rng, u + s * 9, v + 8, Math.PI, props.bench, y);
    const wall = (du, dv, hu, hv) => kit.solid(u + du, v + dv, hu, hv);
    const part = (half - PASSAGE / 2) / 2;
    wall(0, half - RANGE / 2, half, RANGE / 2);
    for (const s of [-1, 1]) {
      wall(s * (half - RANGE / 2), 0, RANGE / 2, half);
      wall(s * (PASSAGE / 2 + part), -half + RANGE / 2, part, RANGE / 2);
      wall(s * (GATE_W / 2 - (GATE_W / 2 - ARCH) / 2), -half - GATE_OUT / 2, (GATE_W / 2 - ARCH) / 2, GATE_OUT / 2);
    }
    kit.solid(u, v, 1.7, 1.7);
  }

  return { gateway, noteGateway, courtyardInnLights, buildArcadedRanges, buildEntrySteps, buildCourtyardInn };
}
