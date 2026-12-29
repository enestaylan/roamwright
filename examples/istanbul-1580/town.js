/** What stands on the hill: the tower, the wall with its towers and gates, and the houses along the lanes. */
import { Matrix4 } from 'three';
import { createHouseKit, createUnitShapes } from 'roamwright';
import { nearestOnLine } from 'roamwright/geometry/ground/path-field.js';
import { standingGround } from 'roamwright/geometry/ground/standing-ground.js';
import { plankBridge } from 'roamwright/geometry/towns/bridge-parts.js';
import { standOnGround } from 'roamwright/geometry/props/on-ground.js';
import { standDoorLanterns } from 'roamwright/geometry/towns/before-doors.js';
import { cargoLot } from 'roamwright/geometry/towns/cargo-lot.js';
import { domedHall } from 'roamwright/geometry/towns/domed-hall.js';
import { gabledHall } from 'roamwright/geometry/towns/gabled-hall.js';
import { greatTower } from 'roamwright/geometry/towns/great-tower.js';
import { openGraves } from 'roamwright/geometry/towns/open-graves.js';
import { standLandings } from 'roamwright/geometry/towns/landing-plan.js';
import { standYards } from 'roamwright/geometry/towns/back-yards.js';
import { nearestOnRoads } from 'roamwright/geometry/towns/home-rows.js';
import { strewGround } from 'roamwright/geometry/towns/strewn-ground.js';
import { oldTownHouse } from 'roamwright/geometry/towns/overhung-houses.js';
import { townWall } from 'roamwright/geometry/towns/town-wall.js';
import { wallFountain } from 'roamwright/geometry/towns/wall-fountain.js';
import { mulberry32, pickR } from 'roamwright/math/numbers/random.js';
import { createWorldGarden } from 'roamwright/rendering/world/world-garden.js';
import { createHouseKitMeshes } from 'roamwright/rendering/towns/house-kit-meshes.js';
import { TOWER } from '../galata-ground/tower.js';
import { outsideWall } from './ground.js';
import {
  DITCH,
  FOUNTAINS,
  GATEHOUSE,
  GATES,
  GRAVES,
  HALLS,
  SEA_WALL,
  seed,
  SHORE,
  SLOPE,
  SQUARES,
  TRACKS,
  TRODDEN,
  WALL,
} from './place.js';
import { AT_THE_DOORS, fromTower, LANTERNS, PLOTS, STANDING_ABOUT, YARDS } from './plots.js';
import { CAUSEWAYS, EDGE, LOTS, QUAY, QUAY_ROAD, STAGES, STRAND } from './quay.js';

const CELL = 70, // metres of the town drawn or left out together
  NEAR = 125, // metres from the tower within which one can walk: houses are whole there, and plain beyond
  BOARDS = [0x8a7f72, 0x7c6f60, 0x84493a, 0x6f655a, 0x94887a, 0x7a4a3c],
  RENDER = [0xcdbd9d, 0xbfa984, 0xd6cbb2],
  WINDOWS = { bare: true, windowWide: 0.78, windowHigh: 1.15 },
  TILES = [0xc08a68, 0xa97a5e, 0xa08872, 0xbd9674, 0x94765f, 0xc48462, 0x8f8068],
  RUBBLE = [0xa39885, 0x958a78, 0xb0a590],
  DOORS = [0x6e5842, 0x5d4936, 0x7a4a38, 0x4c5a50, 0x55606a, 0x82694c], // of its doors: oiled, or painted once
  TIMBER = [0x8a7a66, 0x7a6a57, 0x94846e, 0x6e5d4b], // of posts and struts, grey with weather
  COURSES = [null, null, { from: 1, every: 1.05, high: 0.26 }, { from: 1.2, every: 1.7, high: 0.2 }, { from: 2.3, every: 3.1, high: 0.3 }], // of brick in the rubble, or none
  DRESSED = [0x9a8f7b, 0x8c8270, 0xa89a80]; // the stones of doors and sills, as old as the wall

/** The tower as it stood after the great earthquake of 1509: old work below, lighter new stone above, a prison for captives. */
export const TOWER_1580 = Object.freeze({
  wide: TOWER.radius * 2,
  high: 40,
  narrows: 0.955,
  wall: 0x9c9284,
  sunk: 5,
  bands: TOWER.bricks.map(up => ({ up, high: 0.75 })),
  windows: [
    { up: 7, count: 7, wide: 0.26, high: 1.5, stray: 1.4 },
    { up: 20.5, count: 7, wide: 0.3, high: 1.4, stray: 0.8 },
    { up: 26.5, count: 10, wide: 1.15, high: 2.5, head: 'pointed', trim: 0xa06a52 },
    { up: 33.2, count: 12, wide: 0.7, high: 0.7, head: 'hole' },
  ],
  drum: 4.2,
  drumWindows: [{ up: 1, count: 14, wide: 0.75, high: 1.5, head: 'round', trim: 0xa06a52 }],
  cone: 17,
  roof: 0x5f666b,
  door: TOWER.door.width,
  doorHigh: 3,
  doorTurn: Math.PI / 2 - TOWER.door.angle,
  stairFrom: Math.PI / 2 - TOWER.stair.from + 0.5,
});

// A house's words, the colours of its door and frames from a chance of their own: two of three have timber floors over stone, the others are the stone houses of the Genoese.
function houseOf(chance, isNear, dye) {
  const isStone = chance() < 0.34,
    plaster = chance() < 0.25,
    ground = {
      wall: pickR(chance, RUBBLE),
      trim: pickR(chance, DRESSED),
      lit: 0.5,
      bare: true,
      courses: pickR(chance, COURSES),
      leaf: pickR(dye, DOORS),
      wood: pickR(dye, TIMBER),
    },
    roof = { roof: pickR(chance, TILES), patched: chance() * 0.14, moss: 0.25 + chance() * 0.6 };
  if (isStone)
    return { kind: 'tallStone', parts: { ground: { ...ground, storeys: chance() < 0.4 ? 3 : 2, arched: chance() < 0.6 }, roof } };
  if (chance() < 0.1) return { kind: 'lowStone', parts: { ground, roof } };
  const stack = chance() < 0.4 ? { stack: null } : {}; // many cook over a brazier
  return {
    kind: 'overhung',
    parts: {
      ...stack,
      ground,
      upper: {
        storeys: chance() < 0.3 ? 2 : 1,
        out: 0.5 + chance() * 0.5,
        clad: plaster ? 'plaster' : chance() < 0.7 ? 'boards' : 'upright',
        wall: pickR(chance, plaster ? RENDER : BOARDS),
        struts: pickR(chance, ['curved', 'straight', 'beams']),
        lattice: 0.7,
        lit: 0.7,
        wood: pickR(chance, TIMBER),
        ...WINDOWS,
        ...(isNear && chance() < 0.4 && { bay: { wide: 2.4 + chance(), out: 0.5 } }),
      },
      roof: { ...roof, hipped: chance() < 0.7 ? 1 : 0, over: 0.6 + chance() * 0.4 },
    },
  };
}

// A yard's words: walls of rubble, or a fence.
const yardOf = (chance, { x, z }) => ({
    detail: fromTower(x, z) < NEAR ? 0 : 1,
    ...{ bound: chance() < 0.7 ? 'stones' : 'boards', high: 1.5 + chance() * 0.7 },
    ...{ stone: pickR(chance, RUBBLE), wood: pickR(chance, BOARDS), roof: pickR(chance, TILES) },
  }),
  // no loose stone lies in the ditch, or on a way
  isKeptFree = (x, z) => outsideWall(x, z) < DITCH.from + DITCH.wide + 1 || nearestOnRoads(TRACKS, x, z).away < 2;

/**
 * Builds it all into the world, with what stops a walker.
 *
 * @param {object} world What `createWorld` gives `build`.
 * @returns {{ flues: number[][], garden: object, trees: { x: number, z: number, size: number }[] }} The mouths of the chimneys, `[x, y, z]`; what grows in the
 *   yards (`createWorldGarden`), and where a tree stands in one.
 */
export function raiseTown(world) {
  const houses = createHouseKit({ shapes: createUnitShapes() }),
    kits = new Map(),
    ground = (x, z) => world.ground(x, z) ?? 0,
    solids = [],
    flues = [],
    garden = createWorldGarden({ parent: world.worldGroup, frame: houses.kitFrame, wind: world.sky?.wind, seed }),
    siteAt = (x, z) => {
      const cell = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
      if (!kits.has(cell)) kits.set(cell, houses.kitNew());
      return houses.site({ ...kits.get(cell), groundAt: ground, plant: garden.plant }, { seed });
    },
    stand = made => solids.push(...standingGround(made).solids);

  stand(greatTower(siteAt(TOWER.x, TOWER.z), { at: new Matrix4().makeTranslation(TOWER.x, TOWER.foot, TOWER.z), seed, ...TOWER_1580 }));

  const gates = GATES.map(({ at, wide, high }) => ({ at: nearestOnLine(WALL.line, ...at).along, wide, high, ...GATEHOUSE })),
    { long } = nearestOnLine(WALL.line, 0, 0),
    towers = [];
  for (let at = 20, k = 0; at < long - 10; at += 33, k++)
    if (gates.every(gate => Math.abs(gate.at - at) > 10))
      towers.push({ at, wide: 7.5, high: WALL.high + 3, ...(k % 3 === 1 ? { form: 'half', roof: 'cone', rise: 6 } : { form: 'square' }) });
  stand(
    townWall(siteAt(0, 0), { line: WALL.line, high: WALL.high, thick: WALL.thick, wall: WALL.stone, courses: { from: 2.6, every: 2.9 }, gates, towers, roof: 0x5f666b, seed }), // prettier-ignore
  );

  stand(
    townWall(siteAt(0, 380), {
      ...{ ...SEA_WALL, wall: WALL.stone, courses: { from: 2.2, every: 2.6 }, seed: seed + 1 },
      gates: SEA_WALL.gates.map(point => ({ at: nearestOnLine(SEA_WALL.line, ...point).along, wide: 3, high: 3.8, over: 1.6, ajar: 1.3 })),
      towers: Array.from({ length: 15 }, (_, i) => ({ at: 60 + i * 62, wide: 6.5, high: SEA_WALL.high + 2.4, form: 'square' })),
    }),
  );

  // a bridge of timber from each gate over the ditch
  for (const { at: point, wide } of GATES) {
    const {
        aside: [ax, az],
      } = nearestOnLine(WALL.line, ...point),
      reach = DITCH.wide / 2 + 0.8,
      middle = WALL.thick / 2 + DITCH.from + DITCH.wide / 2,
      spot = out => [point[0] + ax * out, point[1] + az * out],
      [near, far] = [middle - reach, middle + reach].map(out => ground(...spot(out))),
      [x, z] = spot(middle);
    plankBridge(siteAt(x, z), {
      at: new Matrix4().makeRotationY(Math.atan2(ax, az)).setPosition(x, (near + far) / 2 + 0.12, z),
      wide: wide + 0.4,
      long: reach * 2,
      climbs: far - near,
      piles: 4,
      sunk: DITCH.deep + 1,
      rails: [0.5, 1],
      wood: 0x5e4c3a,
      planks: 0x7d6a54,
      solid: true,
    });
  }
  openGraves(siteAt(0, -90), { ...GRAVES, seed });
  strewGround(siteAt, { ...SLOPE, groundAt: ground, but: isKeptFree, seed });
  strewGround(siteAt, {
    ...TRODDEN,
    groundAt: ground,
    but: (x, z) => fromTower(x, z) < 10 || nearestOnRoads(SQUARES, x, z).away < 1.8,
    seed: seed + 4,
  });
  const isPaved = (x, z) => outsideWall(x, z) < 2 || nearestOnRoads([...CAUSEWAYS, QUAY_ROAD], x, z).away < 1.7;
  strewGround(siteAt, {
    ...SHORE,
    stones: { ...SHORE.stones, beside: { line: QUAY.line, side: 0, to: SHORE.stones.to } },
    groundAt: ground,
    but: (x, z) => ground(x, z) < 0.25 || isPaved(x, z),
    seed: seed + 5,
  });
  strewGround(siteAt, {
    stones: { ...SHORE.edge, beside: { line: EDGE, side: 0, to: SHORE.edge.to } },
    groundAt: ground,
    but: isPaved,
    seed: seed + 6,
  });
  for (const { x, z, yaw, ...lot } of LOTS)
    stand(cargoLot(siteAt(x, z), { at: new Matrix4().makeRotationY(yaw).setPosition(x, ground(x, z), z), detail: 1, seed: Math.round(x * 7 + z), ...lot })); // prettier-ignore

  for (const {
    name: _,
    at: [x, z, turn],
    form,
    ...words
  } of HALLS)
    stand(
      (form === 'gabled' ? gabledHall : domedHall)(siteAt(x, z), {
        at: new Matrix4().makeRotationY(turn).setPosition(x, ground(x, z), z),
        seed,
        ...words,
      }),
    );

  for (const {
    name: _,
    at: [x, z, turn],
    ...words
  } of FOUNTAINS)
    stand(wallFountain(siteAt(x, z), { at: new Matrix4().makeRotationY(turn).setPosition(x, ground(x, z), z), seed, ...words }));
  standDoorLanterns(LANTERNS, siteAt, { groundAt: ground });
  for (const { thing, x, z, yaw } of STRAND) standOnGround(siteAt(x, z), thing, { x, y: ground(x, z), z, yaw });
  for (const { thing, x, z, yaw, words, wide, deep } of [...STANDING_ABOUT, ...AT_THE_DOORS]) {
    standOnGround(siteAt(x, z), thing, { x, y: ground(x, z), z, yaw, ...words });
    solids.push({ x, z, halfWide: wide / 2, halfDeep: deep / 2, turn: yaw });
  }

  const [chance, dye] = [mulberry32(seed), mulberry32(seed + 3)];
  for (const { x, z, wide, deep, turn } of PLOTS) {
    const isNear = fromTower(x, z) < NEAR,
      front = ground(x + (Math.sin(turn) * deep) / 2, z + (Math.cos(turn) * deep) / 2),
      at = new Matrix4().makeRotationY(turn).setPosition(x, front, z);
    const house = oldTownHouse(siteAt(x, z), {
      at,
      wide,
      deep,
      seed: Math.floor(chance() * 1e6),
      detail: isNear ? 0 : 1,
      ...houseOf(chance, isNear, dye),
    });
    stand(house);
    if (house.flue) flues.push(house.flue.at.elements.slice(12, 15));
  }

  const { solids: walls, trees } = standYards(YARDS, siteAt, { groundAt: ground, words: yardOf, seed });
  solids.push(...standingGround({ solids: walls }).solids);
  garden.stand();

  for (const stage of standLandings(STAGES, siteAt, { detail: 1, seed })) stand(stage);

  const drawn = createHouseKitMeshes({ materials: world.stuffs.materials });
  for (const kit of kits.values()) drawn.kitStatic(kit, world.worldGroup);
  world.spaces.addSolids(
    world.spaces.worldSpace,
    solids.map(({ x, z, halfWide, halfDeep, turn, round }) =>
      round ? { x, z, r: halfWide } : { x, z, hx: halfWide, hz: halfDeep, rot: turn },
    ),
  );
  return { flues, garden, trees };
}
