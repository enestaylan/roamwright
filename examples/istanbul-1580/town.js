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
import { standLandings, standPlanks } from 'roamwright/geometry/towns/landing-plan.js';
import { standOpenFires } from 'roamwright/geometry/towns/open-fires.js';
import { standPoleLanterns } from 'roamwright/geometry/towns/pole-lanterns.js';
import { standYards } from 'roamwright/geometry/towns/back-yards.js';
import { nearestOnRoads } from 'roamwright/geometry/towns/home-rows.js';
import { strewGround } from 'roamwright/geometry/towns/strewn-ground.js';
import { mixedTownHouse } from 'roamwright/geometry/towns/old-town-mix.js';
import { oldTownHouse } from 'roamwright/geometry/towns/overhung-houses.js';
import { townWall } from 'roamwright/geometry/towns/town-wall.js';
import { wallFountain } from 'roamwright/geometry/towns/wall-fountain.js';
import { blockField } from 'roamwright/motion/solids/block-field.js';
import { mulberry32, pickR } from 'roamwright/math/numbers/random.js';
import { createWorldGarden } from 'roamwright/rendering/world/world-garden.js';
import { createHouseKitMeshes } from 'roamwright/rendering/towns/house-kit-meshes.js';
import { TOWER } from '../galata-ground/tower.js';
import { outsideWall } from './ground.js';
import {
  DITCH,
  FALLEN,
  FIRES,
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
import { AT_THE_DOORS, AT_WALLS, fromTower, ON_POLES, PLOTS, STALLS, STANDING_ABOUT, YARDS } from './plots.js';
import { BERTHS, CAUSEWAYS, EDGE, LOTS, QUAY, QUAY_ROAD, STAGES, STRAND } from './quay.js';

const CELL = 70, // metres of the town drawn or left out together
  NEAR = 125, // metres from the tower within which one can walk: houses are whole there, and plain beyond
  // the colours of its houses, as weather and paint left them
  COLOURS = {
    boards: [0x8a7f72, 0x7c6f60, 0x84493a, 0x6f655a, 0x94887a, 0x7a4a3c],
    plaster: [0xcdbd9d, 0xbfa984, 0xd6cbb2],
    tiles: [0xc08a68, 0xa97a5e, 0xa08872, 0xbd9674, 0x94765f, 0xc48462, 0x8f8068],
    rubble: [0xa39885, 0x958a78, 0xb0a590],
    doors: [0x6e5842, 0x5d4936, 0x7a4a38, 0x4c5a50, 0x55606a, 0x82694c], // oiled, or painted once
    timber: [0x8a7a66, 0x7a6a57, 0x94846e, 0x6e5d4b],
    dressed: [0x9a8f7b, 0x8c8270, 0xa89a80], // as old as the wall
  },
  // two of three have timber floors over stone, the others are the stone houses of the Genoese; brick lies in the rubble of most
  // what two centuries have done to the walls: patches of another stone, and what roots in the joints
  AGED = {
    mended: { color: 0xbcae94, share: 0.2 },
    joints: { grows: ['shieldFern', 'trailer', 'bunchGrass', 'rockDaisy'], every: 14, size: 0.55 },
  },
  HOUSES = {
    share: { stone: 0.22, coated: 0.62, plaster: 0.45 },
    colours: COLOURS,
    courses: [
      { whole: 0 },
      { whole: 0 },
      { from: 1, every: 1.05, high: 0.26 },
      { from: 1.2, every: 1.7, high: 0.2 },
      { from: 2.3, every: 3.1, high: 0.3 },
    ],
  };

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

// A yard's words: walls of rubble, or a fence.
const yardOf = (chance, { x, z }) => ({
    detail: fromTower(x, z) < NEAR ? 0 : 1,
    ...{ bound: chance() < 0.7 ? 'stones' : 'boards', high: 1.5 + chance() * 0.7 },
    ...{ stone: pickR(chance, COLOURS.rubble), wood: pickR(chance, COLOURS.boards), roof: pickR(chance, COLOURS.tiles) },
  }),
  // no loose stone lies in the ditch, or on a way
  isKeptFree = (x, z) => outsideWall(x, z) < DITCH.from + DITCH.wide + 1 || nearestOnRoads(TRACKS, x, z).away < 2;

/**
 * Builds it all into the world, with what stops a walker.
 *
 * @param {object} world What `createWorld` gives `build`.
 * @returns {{ flues: number[][], garden: object, trees: { x: number, z: number, size: number }[], fires: object[] }} The mouths of the chimneys, `[x, y, z]`; what grows in the
 *   yards (`createWorldGarden`), where a tree stands in one, and the sites of what burns in the open.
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
    townWall(siteAt(0, 0), { line: WALL.line, high: WALL.high, thick: WALL.thick, wall: WALL.stone, courses: { from: 2.6, every: 2.9, whole: 0.5, stone: 0x94705c }, ...AGED, gates, towers, roof: 0x5f666b, seed }), // prettier-ignore
  );

  stand(
    townWall(siteAt(0, 380), {
      ...{ ...SEA_WALL, wall: WALL.stone, courses: { from: 2.2, every: 2.6, whole: 0.35, stone: 0x94705c }, ...AGED, seed: seed + 1 },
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
    but: (x, z) => fromTower(x, z) < 10 || nearestOnRoads([...SQUARES, ...TRACKS], x, z).away < 2.6,
    seed: seed + 4,
  });
  strewGround(siteAt, { litter: FALLEN, groundAt: ground, seed: seed + 8 });
  const isPaved = (x, z) => outsideWall(x, z) < 2 || nearestOnRoads([...CAUSEWAYS, QUAY_ROAD], x, z).away < 3.1;
  strewGround(siteAt, {
    ...SHORE,
    stones: { ...SHORE.stones, beside: { line: QUAY.line, side: 0, to: SHORE.stones.to } },
    groundAt: ground,
    but: (x, z) => ground(x, z) < 0.25 || isPaved(x, z),
    bare: isPaved,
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
  standDoorLanterns(AT_WALLS, siteAt, { groundAt: ground });
  for (const { x, z } of standPoleLanterns(ON_POLES, siteAt, { groundAt: ground })) solids.push({ x, z, halfWide: 0.12, round: true });
  for (const { thing, x, z, yaw } of STRAND) standOnGround(siteAt(x, z), thing, { x, y: ground(x, z), z, yaw });
  for (const { thing, x, z, yaw, words, wide, deep } of [...STANDING_ABOUT, ...AT_THE_DOORS, ...STALLS.things]) {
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
      ...mixedTownHouse(chance, { ...HOUSES, dye, bays: isNear }),
    });
    stand(house);
    if (house.flue) flues.push(house.flue.at.elements.slice(12, 15));
  }

  const { solids: walls, trees } = standYards(YARDS, siteAt, { groundAt: ground, words: yardOf, seed });
  solids.push(...standingGround({ solids: walls }).solids);
  garden.stand();

  for (const stage of standLandings(STAGES, siteAt, { detail: 1, covered: 0.4, seed })) stand(stage);
  standPlanks(BERTHS.planks, siteAt);

  const fires = standOpenFires(FIRES, siteAt, { groundAt: ground });

  const drawn = createHouseKitMeshes({ materials: world.stuffs.materials });
  for (const kit of kits.values()) drawn.kitStatic(kit, world.worldGroup);
  world.spaces.addSolids(
    world.spaces.worldSpace,
    solids.map(({ x, z, halfWide, halfDeep, turn, round }) =>
      round ? { x, z, r: halfWide } : { x, z, hx: halfWide, hz: halfDeep, rot: turn },
    ),
  );
  world.spaces.solids.add(blockField(solids)); // for the eye: what a house hides has no name over it
  return { flues, garden, trees, fires };
}
