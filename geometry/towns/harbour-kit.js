/**
 * Procedural harbour works kit beside the ship kit and breakwater seawall: stone quayside aprons, coping, bollards,
 * mooring rings and water stairs (`quayside`), straight waterfront walls with bollards (`quayWall`), walkable quay decks (`quayDeck`), timber piers on piles (`pier`), working
 * harbour gear with cranes, cargo, drying nets and moored/anchored craft (`harbourGear`), waterfront warehouse and shop
 * rows with passages and landed cargo stacks (`harbourStores`), quay approach furniture including gate, toll booth,
 * standards, drying nets, carved stone loads and palms (`harbourLanding`), fortified naval fleet dockyards with moored
 * warships, gangways, spare-spar ricks, outer anchorage and dividing yard wall (`navalYard`), plus curving breakwater
 * moles and beacon lighthouses (`seawall`, `mole`, `moleLight` via `createSeawall`). Worker-safe.
 *
 * @level place
 * @module
 */

import * as THREE from 'three';
import { dim } from '../../math/numbers/color.js';
import { createHash } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { createCityFortification } from './fort-city-walls.js';
import { createSeawall } from './fort-seawall.js';
import { createHouseKit } from './house-kit.js';
import { C as defaultColor, createUnitShapes, TRS as defaultTransform } from '../builder/primitives.js';
import { SHIP_PRESETS } from '../ships/ship-presets.js';
import { createTownHouses } from './town-houses.js';
import { createTownWorks, placeInTown } from './town-works.js';

const DEFAULT_PASSAGE = 4; // width of passages through waterfront store rows to the street behind, metres
const DEFAULT_HASH = createHash(0);
const noop = () => {};
const DEFAULT_HARBOUR_PROPS = {
  crane: noop,
  crates: noop,
  goods: noop,
  netRack: noop,
  standard: noop,
  tollBooth: noop,
};
const DEFAULT_BOAT_SPEC = (_len, open) => (open ? SHIP_PRESETS.rowingBoat : SHIP_PRESETS.cog);

/**
 * Default waterfront dimensions and colours (metres and sRGB hex / linear RGB) shared by `quayside`, `quayDeck`,
 * `pier` and `harbourGear`.
 */
export const HARBOUR_WATERFRONT = Object.freeze({
  apron: 54,
  bollardStep: 8,
  bollardFrom: 10,
  craneEdge: 1.3,
  pierWidth: 4.2,
  pileStep: 4.5,
  timberColor: 0x5a4632,
  plankColor: 0x6e5a44,
  ringColor: [0.05, 0.045, 0.04],
});

/**
 * Default offset in metres forward from the quay edge (`z = 0`) where a harbour crane stands so its jib clears the wall.
 */
export const CRANE_EDGE = HARBOUR_WATERFRONT.craneEdge;

let defaultRing = null;
/**
 * Shared iron mooring ring for waterfront builders.
 *
 * @returns {THREE.TorusGeometry} The ring, metres; shared, so do not change it.
 */
export function mooringRing() {
  return (defaultRing ??= new THREE.TorusGeometry(0.16, 0.025, 4, 10));
}

/**
 * Snaps a crane's along-quay coordinate `x` to the midpoint between two bollards so it stands clear of bollards and windlasses.
 * @param {number} x - Desired along-quay coordinate in metres.
 * @param {number} half - Quay half-length in metres.
 * @param {number} [bollardFrom=10] - Distance from each quay end to the first bollard in metres.
 * @param {number} [bollardStep=8] - Spacing between bollards in metres.
 * @returns {number} Snapped along-quay coordinate in metres.
 */
export function craneX(x, half, bollardFrom = HARBOUR_WATERFRONT.bollardFrom, bollardStep = HARBOUR_WATERFRONT.bollardStep) {
  return -half + bollardFrom + bollardStep * (Math.round((x + half - bollardFrom) / bollardStep - 0.5) + 0.5);
}

/**
 * Where the quay's bollards stand along it, as `quayside` lays them (before any opening is left clear of them).
 * @param {number} half - Quay half-length in metres.
 * @param {number} [bollardFrom=10] - Distance from each quay end to the first bollard in metres.
 * @param {number} [bollardStep=8] - Spacing between bollards in metres.
 * @returns {number[]} Along-quay coordinates in metres.
 */
export function bollardsAlong(half, bollardFrom = HARBOUR_WATERFRONT.bollardFrom, bollardStep = HARBOUR_WATERFRONT.bollardStep) {
  const along = [];
  for (let x = -half + bollardFrom; x <= half - bollardFrom; x += bollardStep) along.push(x);
  return along;
}

/**
 * Computes the walkable stone floor record for a quay apron in a harbour frame (`u` along quay, `v` inland).
 * @param {{ yaw: number, world: (u: number, v: number) => [number, number] }} frame - Port local-to-world frame.
 * @param {number} half - Quay half-length in metres.
 * @param {number} top - Quay apron surface elevation in metres.
 * @param {number} [apron=54] - Paved apron depth inland from the quay edge in metres.
 * @param {[number, number]} [at] - The middle of the quay's edge in the frame, which is its origin unless told, for a quay that runs along only part of a
 *   waterfront or stands forward of or back from its line (`quayside`'s `at`).
 * @returns {{ surface: string, x: number, z: number, hx: number, hz: number, c: number, s: number, y: number }}
 */
export function quayDeck(frame, half, top, apron = HARBOUR_WATERFRONT.apron, at = null) {
  const [x, z] = at ? frame.world(at[0], at[1] + apron / 2 - 1.1) : frame.world(0, apron / 2 - 1.1);
  return { surface: 'stone', x, z, hx: half, hz: apron / 2 + 1.1, c: Math.cos(frame.yaw), s: Math.sin(frame.yaw), y: top };
}

/**
 * Creates a harbour works builder bound to unit shapes, house-kit placers, town-house builder, ship mooring hook,
 * harbour props and seawall proportions.
 * @param {object} [options] - Geometry, prop, ship and seawall bindings.
 * @param {object} [options.shapes] - Unit shapes (`{ cyl6, cyl16, cone, rock }`).
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] - Linear RGB colour helper.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @param {Function} [options.kitAt] - House-kit prop placer `(kit, x, y, z, yaw, flip, prop, rng)`.
 * @param {Function} [options.placeHouse] - Planned-town house placer (`createTownHouses().placeHouse`).
 * @param {Function} [options.quayGate] - Quay approach gateway builder (`createCityFortification().quayGate`).
 * @param {Function} [options.carvedLoad] - Carved stone load builder `(kit, rng, x, z, ry, stone)` (`createTownWorks().carvedChest`).
 * @param {Function} [options.moor] - Vessel mooring callback `(spec, x, sea, z, yaw, len, rng, fishing?)`.
 * @param {(len: number, open?: boolean) => object | string} [options.boatSpec] - The craft a harbour has at a length: the name of a ship's kind or a row of numbers.
 * @param {object | string} [options.warship] - The ship passed to `moor` for naval yard berths (`SHIP_PRESETS.galley`).
 * @param {object} [options.props] - Harbour prop builders `{ crane, crates, goods, netRack, standard, tollBooth }`.
 * @param {(a: number, b: number, salt: number) => number} [options.hash] - Deterministic 2D hash for mooring ring placement.
 * @param {THREE.BufferGeometry} [options.ring] - Mooring ring geometry (defaults to a small torus).
 * @param {number} [options.apron=54] - Paved quay apron depth inland from the edge in metres.
 * @param {number} [options.bollardStep=8] - Spacing between quay bollards in metres.
 * @param {number} [options.bollardFrom=10] - Distance from each quay end to the first bollard in metres.
 * @param {number} [options.craneEdge=1.3] - Forward offset from the quay edge where cranes stand in metres.
 * @param {number} [options.pierWidth=4.2] - Timber pier deck width in metres.
 * @param {number} [options.timberColor=0x5a4632] - Pier pile and cross-beam sRGB hex colour.
 * @param {number} [options.plankColor=0x6e5a44] - Pier deck plank sRGB hex colour.
 * @param {number[]} [options.ringColor=[0.05, 0.045, 0.04]] - Linear RGB colour for iron mooring rings.
 * @param {number} [options.passage=4] - Width of passages left between waterfront store rows in metres.
 * @param {Function} [options.battlement] - Breakwater mole battlement builder forwarded to `createSeawall`.
 * @param {Function} [options.floor] - Breakwater walkable deck builder forwarded to `createSeawall`.
 * @param {number} [options.moleWidth=7] - Breakwater mole thickness in metres.
 * @param {number} [options.moleMouth=46] - Breakwater mouth opening width in metres.
 * @param {number} [options.moleReach=1.9] - Breakwater angular half-reach in radians.
 * @param {number} [options.panelLength=9] - Target masonry chord length per mole segment in metres.
 * @param {number} [options.bedDepth=-11] - Mole footing elevation in metres.
 * @returns {{
 *   CRANE_EDGE: number,
 *   craneX: (x: number, half: number) => number,
 *   quayside: (gb: object, rng: () => number, half: number, top: number, stone: number, stairX: number, run?: { at?: [number, number], apron?: number, ends?: [number, number], opening?: [number, number] }) => void,
 *   quayDeck: (frame: object, half: number, top: number, apron?: number, at?: [number, number]) => object,
 *   quayWall: (gb: object, rng: () => number, spec: { width: number, level: (x: number) => number, stone: number, out?: number, foot?: number, depth?: number, over?: number, bollards?: { half?: number, step?: number, at?: number, size?: number, height?: number, tone?: number } }) => void,
 *   pier: (wd: object, rng: () => number, frame: object, x: number, len: number, top: number, lie?: { v?: number, angle?: number }) => object,
 *   harbourGear: (kit: object, rng: () => number, frame: object, x0: number, x1: number, top: number, sea: number, opts: object) => Array<object>,
 *   harbourStores: (K: object, rng: () => number, plan: object) => void,
 *   harbourLanding: (K: object, rng: () => number, plan: object, palms: Array<number[]>) => void,
 *   navalYard: (K: object, rng: () => number, sea: number) => void,
 *   seawall: (K: object, rng: () => number, sea: number) => void,
 *   mole: (K: object, rng: () => number, sea: number, centre: number, spec: [number, number, number], col: number[]) => void,
 *   moleLight: (K: object, u: number, v: number, top: number, col: number[]) => void,
 * }} Harbour works builders.
 */
export function createHarbourKit(options = {}) {
  const shapes = options.shapes ?? createUnitShapes();
  const color = options.color ?? defaultColor;
  const transform = options.transform ?? defaultTransform;
  const hash = options.hash ?? DEFAULT_HASH;
  let kitFallback = null;
  const getKit = () => (kitFallback ??= createHouseKit({ shapes }));
  const kitAt = options.kitAt ?? getKit().kitAt;
  let housesFallback = null;
  const placeHouse = options.placeHouse ?? ((...args) => (housesFallback ??= createTownHouses({ color })).placeHouse(...args));
  let fortFallback = null;
  const quayGate =
    options.quayGate ??
    ((...args) => (fortFallback ??= createCityFortification({ shapes, color, transform, houseKit: getKit() })).quayGate(...args));
  let worksFallback = null;
  const carvedLoad =
    options.carvedLoad ?? ((...args) => (worksFallback ??= createTownWorks({ shapes, color, transform, kitAt })).carvedChest(...args));
  const moor = options.moor ?? noop;
  const boatSpec = options.boatSpec ?? DEFAULT_BOAT_SPEC;
  const warship = options.warship ?? SHIP_PRESETS.galley;
  const props = { ...DEFAULT_HARBOUR_PROPS, ...options.props };
  const passage = options.passage ?? DEFAULT_PASSAGE;
  const apron = options.apron ?? HARBOUR_WATERFRONT.apron;
  const bollardStep = options.bollardStep ?? HARBOUR_WATERFRONT.bollardStep;
  const bollardFrom = options.bollardFrom ?? HARBOUR_WATERFRONT.bollardFrom;
  const craneEdge = options.craneEdge ?? HARBOUR_WATERFRONT.craneEdge;
  const pierWidth = options.pierWidth ?? HARBOUR_WATERFRONT.pierWidth;
  const timberColor = options.timberColor ?? HARBOUR_WATERFRONT.timberColor;
  const plankColor = options.plankColor ?? HARBOUR_WATERFRONT.plankColor;
  const ringColor = options.ringColor ?? HARBOUR_WATERFRONT.ringColor;
  const ringGeometry = () => options.ring ?? mooringRing();
  const snapCraneX = (x, half) => craneX(x, half, bollardFrom, bollardStep);
  const deckForQuay = (frame, half, top, deep = apron, at = null) => quayDeck(frame, half, top, deep, at);

  const { seawall, mole, moleLight } = createSeawall({
    shapes,
    color,
    transform,
    battlement: options.battlement,
    floor: options.floor,
    moleWidth: options.moleWidth,
    moleMouth: options.moleMouth,
    moleReach: options.moleReach,
    panelLength: options.panelLength,
    bedDepth: options.bedDepth,
  });

  const setDown = (K, rng, u, v, ry, prop, y) => placeInTown(kitAt, K, rng, { u, v, ry, prop, y });

  // Dressed stone quay in the port's local frame (x along quay, +z out over water): flagstone apron with course joints,
  // sea wall down into the water, coping, bollards, iron mooring rings, and a stone water stair at `stairX`. A quay that is
  // one run of several, or runs along only part of a waterfront, gives `run`: `at`, the middle of its edge in the frame
  // ([along, inland]; `stairX` is then along its own length); `apron`, its own depth; `ends`, metres of wall to face either
  // end with, where its end stands out over the water beside a run set further back. An opening [left, right] along the
  // run clears the coping, stair and mooring gear for a connecting quay head or landing.
  function quayside(builder, rng, half, top, stone, stairX, run = null) {
    const stoneTint = (k = 1) => dim(color(stone, 0.06, rng), k);
    const ring = ringGeometry();
    const deep = run?.apron ?? apron;
    const [ox, oz] = run?.at ? [run.at[0], -run.at[1]] : [0, 0];
    const box = run ? (x, y, z, ...rest) => builder.box(x + ox, y, z + oz, ...rest) : builder.box.bind(builder);
    const at = run ? (x, y, z, ...rest) => transform(x + ox, y, z + oz, ...rest) : transform;
    box(0, top - 0.55, -deep / 2, half * 2, 0.55, deep, stoneTint());
    for (let x = -half + 3; x < half; x += 6) box(x, top - 0.02, -deep / 2, 0.08, 0.03, deep, stoneTint(0.8));
    box(0, -4, 1, half * 2, top + 4.05, 2.2, stoneTint(0.78));
    const opening = run?.opening;
    const clearOfOpening = (x, radius) => !opening || x + radius <= opening[0] || x - radius >= opening[1];
    const coping = stoneTint(1.08);
    if (opening) {
      const left = Math.max(-half, Math.min(half, opening[0]));
      const right = Math.max(-half, Math.min(half, opening[1]));
      if (left > -half) box((left - half) / 2, top, 0.1, left + half, 0.2, 0.8, coping);
      if (right < half) box((right + half) / 2, top, 0.1, half - right, 0.2, 0.8, coping);
    } else box(0, top, 0.1, half * 2, 0.2, 0.8, coping);
    for (let x = -half + bollardFrom; x <= half - bollardFrom; x += bollardStep) {
      const bollard = stoneTint(0.7); // keep later stone colours and cargo seeds stable across the opening
      if (clearOfOpening(x, 0.23)) builder.add(shapes.cyl6, bollard, at(x, top + 0.05, -0.6, 0.46, 0.6, 0.46));
      if (hash(x, 1, 94) < 0.5 && clearOfOpening(x + 3, 0.2)) builder.add(ring, ringColor, at(x + 3, top - 0.8, 1.12));
    }
    if (stairX !== null)
      for (let k = 0; k < 9; k++) {
        const tread = stoneTint(0.9);
        if (clearOfOpening(stairX, 1.5)) box(stairX, top - 0.2 - k * 0.42, 0.6 + k * 0.4, 3, 0.42, 0.42, tread);
      }
    (run?.ends ?? []).forEach((len, i) => {
      if (len > 0) box((i ? 1 : -1) * (half + 1.1), -4, 2.1 - len / 2, 2.2, top + 4.05, len, stoneTint(0.78));
    });
  }

  // Timber pier running out over the water (+z) from the quay at `x`: piles, cross-beams and plank deck. Returns its floor.
  // `lie` sets a pier off the quay's line: `v`, where along the frame's inland axis its root stands (a quay run set forward or
  // back); `angle`, radians it is turned from straight out, about its root.
  function pier(wood, rng, frame, x, len, top, lie = null) {
    const tim = color(timberColor, 0.1, rng);
    const turn = lie?.angle ?? 0;
    const root = -(lie?.v ?? 0);
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    // a point `dx` across and `dz` out from the root, in the frame's local builder space
    const to = lie ? (dx, dz) => [x + dx * c + dz * s, root - dx * s + dz * c] : (dx, dz) => [x + dx, dz];
    for (let z = 3; z <= len; z += HARBOUR_WATERFRONT.pileStep)
      for (const sd of [-1, 1]) {
        const [px, pz] = to(sd * (pierWidth / 2 - 0.25), z);
        wood.add(shapes.cyl6, dim(tim, 0.7), transform(px, -5, pz, 0.42, top + 5.4 + (rng() < 0.2 ? 0.7 : 0), 0.42));
        const [bx, bz] = to(0, z);
        wood.box(bx, top - 0.42, bz, pierWidth, 0.24, 0.26, dim(tim, 0.8), turn);
      }
    for (let z = 2.2; z < len; z += 0.42) {
      const [px, pz] = to((rng() - 0.5) * 0.06, z);
      wood.box(px, top - 0.16, pz, pierWidth + (rng() - 0.5) * 0.2, 0.09, 0.38, color(plankColor, 0.14, rng), turn);
    }
    const [mx, mz] = to(0, (2.2 + len) / 2);
    const [cx, cz] = frame.world(mx, -mz);
    const yaw = frame.yaw + turn;
    return { x: cx, z: cz, hx: pierWidth / 2, hz: (len - 2.2) / 2 + 0.6, c: Math.cos(yaw), s: Math.sin(yaw), y: top - 0.07 };
  }

  // A straight waterfront wall with bollards along its coping, in a port's frame (x along the quay, +z out over the water): the
  // wall from its foot up to `over` past the level at its middle, and a bollard every `step` metres with its foot on the level where
  // it stands, so the row follows the ground as it falls to the water. The wall's stone is drawn first, then a bollard's, in turn.
  function quayWall(gb, rng, { width, level, out = 2, foot = -3, depth = 4.2, over = 0.05, stone, bollards = {} }) {
    const { half = width / 2 - bollardFrom, step = 9, at = 0, size = 0.5, height = 0.6, tone = 0.7 } = bollards;
    const lift = over - foot; // the wall's height: from its foot to its coping
    gb.box(0, foot, out, width, level(0) + lift, depth, dim(color(stone, 0.06, rng), 0.8));
    for (let x = -half; x <= half; x += step)
      gb.add(shapes.cyl6, dim(color(stone, 0.06, rng), tone), transform(x, level(x), at, size, height, size));
  }

  // Working gear along a quay between `x0` and `x1`: cranes between bollards, apron cargo and drying nets, plus fishing boats
  // moored alongside and vessels riding at anchor offshore. `fishing` and `riding` are the boats' lengths in metres, [least,
  // spread] (a lake's smaller craft); `anchorage`, how far out the riding vessels lie, [least, spread]; `alongside`, metres
  // between the boats moored along the quay, [least, spread] (a crowded quay's are close); `riders`, how many ride at anchor;
  // `keepOff`, discs of water the riders keep off, `[along, out, radius]` in metres (an island or a reef in the anchorage: a
  // rider drawn inside one is moved out to its rim); `edge`, where the quay's edge lies along the frame's inland axis (a quay
  // run set forward of or back from the line).
  function harbourGear(
    kit,
    rng,
    frame,
    x0,
    x1,
    top,
    sea,
    {
      half,
      spare = () => false,
      stairX,
      anchorage = [70, 150],
      fishing = [8, 6],
      riding = [11, 8],
      alongside = [26, 34],
      riders = 6,
      keepOff = [],
      edge = 0,
    },
  ) {
    const goods = [];
    const inland = edge ? z => edge - z : z => -z; // a place `z` out from the quay's edge, along the frame's inland axis
    const place = (x, z, y, ry, fn) => {
      const [wx, wz] = frame.world(x, inland(z));
      kitAt(kit, wx, y, wz, frame.yaw + ry, false, fn, rng);
    };
    for (let x = x0 + 22; x < x1 - 10; x += 58 + rng() * 30) {
      const at = snapCraneX(x, half);
      if (!spare(at) && Math.abs(at - stairX) > 5) place(at, craneEdge, top, 0, props.crane);
    }
    for (let x = x0 + 6; x < x1 - 6; x += 9 + rng() * 12) {
      if (spare(x)) continue;
      const z = -9 - rng() * 22,
        pick = rng();
      goods.push({ u: x, v: inland(z), cargo: pick < 0.8 });
      place(
        x,
        z,
        top,
        rng() * 6.28,
        pick < 0.45 ? props.goods : pick < 0.8 ? (B, r) => props.crates(B, r, 2 + ((rng() * 3) | 0)) : props.netRack,
      );
    }
    const ride = (x, z, y, ry, len, open, fishing = false) => {
      const [wx, wz] = frame.world(x, inland(z)),
        [ox, oz] = frame.world(x, inland(z) - 1);
      moor(boatSpec(len, open), wx, y, wz, frame.yaw + ry, len, rng, fishing ? [ox - wx, oz - wz] : null);
    };
    for (let x = x0 + 14; x < x1 - 14; x += alongside[0] + rng() * alongside[1])
      if (!spare(x)) ride(x, 5.6 + rng() * 1.2, sea, Math.PI / 2, fishing[0] + rng() * fishing[1], rng() < 0.5, true);
    for (let k = 0; k < riders; k++) {
      let x = x0 + rng() * (x1 - x0),
        z = anchorage[0] + rng() * anchorage[1];
      for (const [cx, cz, r] of keepOff) {
        const d = Math.hypot(x - cx, z - cz);
        if (d >= r) continue;
        const out = d > 0.01 ? r / d : 0;
        x = out ? cx + (x - cx) * out : cx;
        z = out ? cz + (z - cz) * out : cz - r; // drawn on its middle: to the rim on the quay's side
      }
      ride(x, z, sea, rng() * 6.28, riding[0] + rng() * riding[1], true);
    }
    return goods;
  }

  // A gabled warehouse of a pitched district (a run naming `roofs`): its gable end to the quay, roofed from the run's palette,
  // a cart door in that end and a loft door with a hoist beam under the gable.
  const gabledStore = (run, w, rng) => ({
    pitched: true,
    form: 'gable',
    rise: Math.min(5.2, w * 0.28),
    rc: color(run.roofs[(rng() * run.roofs.length) | 0], 0.06, rng),
    chim: false,
    awning: 0,
    shop: false,
    center: true,
    loadingBay: true,
  });

  // Two- and three-storey waterfront stores along the back of a quay, with ground-floor shops under awnings, passages
  // through to the street behind, and landed cargo stacked before their doors. A run (`plan.town.stores`) is
  // `{ u0, u1, v, d, district, house?, roofs? }`: `house`, one house the run's length with those fields; `roofs` (sRGB hex),
  // gabled warehouses of a pitched district in place of flat-roofed lofts.
  function harbourStores(kit, rng, plan) {
    plan.storeGoods = [];
    for (const run of plan.town.stores ?? []) {
      let u = run.u0;
      while (u < run.u1 - 10) {
        const width = run.house ? run.u1 - run.u0 : Math.min(run.u1 - u, 14 + rng() * 9);
        placeHouse(kit, rng, u + width / 2, run.v + run.d / 2, {
          frontage: run.house || run.roofs ? undefined : 'loft',
          district: run.district,
          w: width,
          d: run.d,
          n: rng() < 0.35 ? 3 : 2,
          shop: true,
          awning: 0.9,
          stair: rng() < 0.3 ? 2 : -1,
          ...(run.roofs && gabledStore(run, width, rng)),
          ...run.house,
        });
        for (let k = 0; k < 2; k++)
          if (rng() < 0.6) {
            const at = u + width * (0.25 + k * 0.5);
            const front = run.v - 2.2 - rng();
            const ground = kit.Y(at, front);
            const floor = Math.abs(at) <= kit.p.quayHalf ? Math.max(ground, kit.p.quay) : ground;
            plan.storeGoods.push({ u: at, v: front, shop: !run.house });
            setDown(
              kit,
              rng,
              at,
              front,
              rng() * TAU,
              rng() < 0.5 ? props.goods : (b, r) => props.crates(b, r, 2 + ((rng() * 3) | 0)),
              floor,
            );
          }
        u += width + (rng() < 0.25 ? passage : 0.3);
      }
    }
  }

  // Approach furniture on a finished quay: optional gate and toll booth, standards, drying nets, heavy carved stone loads
  // and palms with colliders.
  function harbourLanding(quay, rng, plan, palms) {
    const landing = plan.town.landing;
    if (!landing) return;
    const floor = (u, v) => Math.max(quay.Y(u, v), quay.p.quay);
    function place([u, v], prop, yaw, hx, hz) {
      setDown(quay, rng, u, v, yaw, prop, floor(u, v));
      quay.solid(u, v, hx, hz, yaw);
    }
    if (landing.gate) {
      const [u, v] = landing.gate;
      quayGate(quay, u, v, floor(u, v));
      place(landing.booth, props.tollBooth, Math.PI / 2, 1.3, 1.2);
    }
    for (const spot of landing.standards ?? []) place(spot, props.standard, 0.45, 0.14, 0.14);
    for (const spot of landing.dryingNets ?? []) place(spot, props.netRack, Math.PI / 2, 1.8, 0.45);
    for (const spot of landing.stoneLoads ?? []) {
      place(spot, (kit, rand) => carvedLoad(kit, rand, 0, 0, 0, color(quay.p.wall, 0.06, rand)), 0.08, 1.3, 1);
    }
    for (const [u, v] of landing.palms ?? []) {
      palms.push([u, v, 1.15, floor(u, v)]);
      quay.solid(u, v, 0.55, 0.55);
    }
  }

  // Fleet dockyard along `[from, to]` of the quay: warships moored alongside with timber gangways, apron cargo, spare
  // spar ricks on trestles, two warships riding inside the moles, standards, and a walled gateway closing off the yard.
  function navalYard(kit, rng, sea) {
    const { from, to } = kit.p.yard;
    const quayTop = kit.p.quay;
    const stone = color(kit.p.wall);
    const ship = (u, v, ry, len) => {
      const [x, z] = kit.f.world(u, v);
      moor(warship, x, sea, z, kit.f.yaw + ry, len, rng);
    };
    const put = (u, v, ry, prop) => {
      const [x, z] = kit.f.world(u, v);
      kitAt(kit.kit, x, quayTop, z, kit.f.yaw + ry, false, prop, rng);
    };
    for (let u = from + 26; u < to - 14; u += 46) {
      ship(u, -10.8, Math.PI / 2, 31 + rng() * 5);
      kit.wood.box(u - 4, quayTop - 0.45, 3.6, 1.8, 0.14, 7.6, color(0x5a4632, 0.1, rng), 0, 0.18);
      for (const sg of [-1, 1]) kit.wood.box(u - 4 + sg * 0.9, quayTop, 3.6, 0.06, 0.06, 7.6, color(0x4a3a2a), 0, 0.18);
      put(u + 9, 14 + rng() * 6, rng() * TAU, rng() < 0.5 ? props.goods : (B, r) => props.crates(B, r, 4));
      put(u - 12, 30 + rng() * 8, rng() * TAU, (B, r) => props.crates(B, r, 3));
      const sv = 24 + rng() * 4;
      for (let i = 0; i < 5; i++)
        kit.wood.add(
          shapes.cyl6,
          color(0x6e5a44, 0.12, rng),
          transform(u + 16, quayTop + 0.7 + (i > 2 ? 0.34 : 0), -(sv + (i % 3) * 0.4), 0.32, 13 + rng() * 3, 0.32, 0, 0, Math.PI / 2),
        );
      for (const sx of [-4, 4]) kit.wood.box(u + 16 + sx, quayTop, -(sv + 0.4), 0.3, 0.7, 1.8, color(0x4a3a2a));
    }
    ship((from + to) / 2 - 60, -74, 0.5, 34);
    ship((from + to) / 2 + 50, -88, 2.4, 30);
    for (let u = from + 8; u < to; u += 38) put(u, 50, 0, props.standard);
    for (const [v0, v1] of [
      [3, 22],
      [29, 54],
    ]) {
      kit.stone.box(from - 5, quayTop - 0.5, -(v0 + v1) / 2, 1.3, 4.3, v1 - v0, dim(stone, 0.94));
      kit.stone.box(from - 5, quayTop + 3.8, -(v0 + v1) / 2, 1.7, 0.3, v1 - v0 + 0.3, dim(stone, 1.06));
      kit.solid(from - 5, (v0 + v1) / 2, 0.65, (v1 - v0) / 2);
    }
    for (const v of [22, 29]) kit.stone.box(from - 5, quayTop - 0.5, -v, 2.2, 5.6, 2.2, dim(stone, 1.0));
  }

  return {
    CRANE_EDGE: craneEdge,
    craneX: snapCraneX,
    quayside,
    quayDeck: deckForQuay,
    quayWall,
    pier,
    harbourGear,
    harbourStores,
    harbourLanding,
    navalYard,
    seawall,
    mole,
    moleLight,
  };
}
