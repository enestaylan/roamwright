/** What stands on the hill: the tower, the wall with its towers and gates, and the houses along the lanes. */
import { Matrix4 } from 'three';
import { createHouseKit, createUnitShapes } from 'roamwright';
import { standingGround } from 'roamwright/geometry/ground/standing-ground.js';
import { plankBridge } from 'roamwright/geometry/towns/bridge-parts.js';
import { standOnGround } from 'roamwright/geometry/props/on-ground.js';
import { domedHall } from 'roamwright/geometry/towns/domed-hall.js';
import { gabledHall } from 'roamwright/geometry/towns/gabled-hall.js';
import { greatTower } from 'roamwright/geometry/towns/great-tower.js';
import { openGraves } from 'roamwright/geometry/towns/open-graves.js';
import { oldTownHouse } from 'roamwright/geometry/towns/overhung-houses.js';
import { townWall } from 'roamwright/geometry/towns/town-wall.js';
import { wallFountain } from 'roamwright/geometry/towns/wall-fountain.js';
import { mulberry32, pickR } from 'roamwright/math/numbers/random.js';
import { createHouseKitMeshes } from 'roamwright/rendering/towns/house-kit-meshes.js';
import { TOWER } from '../galata-ground/tower.js';
import { DITCH, FOUNTAINS, GATES, GRAVES, HALLS, SEA_WALL, seed, WALL } from './place.js';
import { fromTower, PLOTS, STANDING_ABOUT } from './plots.js';

const CELL = 70, // metres of the town drawn or left out together
  NEAR = 125, // metres from the tower within which one can walk: houses are whole there, and plain beyond
  BOARDS = [0x8a7f72, 0x7c6f60, 0x84493a, 0x6f655a, 0x94887a, 0x7a4a3c],
  RENDER = [0xcdbd9d, 0xbfa984, 0xd6cbb2],
  WINDOWS = { bare: true, windowWide: 0.78, windowHigh: 1.15 },
  TILES = [0xc08a68, 0xa97a5e, 0xa08872, 0xbd9674, 0x94765f, 0xc48462, 0x8f8068],
  RUBBLE = [0xa39885, 0x958a78, 0xb0a590],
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

// How far along the wall's line a point of it lies, and which way is out there.
function alongWall([x, z], { line } = WALL) {
  let before = 0,
    best = { away: Infinity, along: 0 };
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1],
      [dx, dz] = [line[i][0] - ax, line[i][1] - az],
      long = Math.hypot(dx, dz),
      share = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / long ** 2)),
      away = Math.hypot(x - ax - dx * share, z - az - dz * share);
    if (away < best.away) best = { away, along: before + share * long, ax: -dz / long, az: dx / long };
    before += long;
  }
  return { ...best, long: before };
}

// A house's words: two of three have timber floors over stone, the others are the stone houses of the Genoese.
function houseOf(chance, isNear) {
  const isStone = chance() < 0.34,
    plaster = chance() < 0.25,
    ground = { wall: pickR(chance, RUBBLE), trim: pickR(chance, DRESSED), lit: 0.15, bare: true },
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
        ...WINDOWS,
        ...(isNear && chance() < 0.4 && { bay: { wide: 2.4 + chance(), out: 0.5 } }),
      },
      roof: { ...roof, hipped: chance() < 0.7 ? 1 : 0, over: 0.6 + chance() * 0.4 },
    },
  };
}

/**
 * Builds it all into the world, with what stops a walker.
 *
 * @param {object} world What `createWorld` gives `build`.
 * @returns {{ solids: object[], flues: number[][] }} What stops a walker, and the mouths of the chimneys, `[x, y, z]`.
 */
export function raiseTown(world) {
  const houses = createHouseKit({ shapes: createUnitShapes() }),
    kits = new Map(),
    ground = (x, z) => world.ground(x, z) ?? 0,
    solids = [],
    flues = [],
    siteAt = (x, z) => {
      const cell = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
      if (!kits.has(cell)) kits.set(cell, houses.kitNew());
      return houses.site({ ...kits.get(cell), groundAt: ground }, { seed });
    },
    stand = made => solids.push(...standingGround(made).solids);

  stand(greatTower(siteAt(TOWER.x, TOWER.z), { at: new Matrix4().makeTranslation(TOWER.x, TOWER.foot, TOWER.z), seed, ...TOWER_1580 }));

  const gates = GATES.map(({ at, wide, high }) => ({ at: alongWall(at).along, wide, high, over: 2.6, ajar: 1.25 })),
    { long } = alongWall(WALL.line[0]),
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
      gates: SEA_WALL.gates.map(point => ({ at: alongWall(point, SEA_WALL).along, wide: 3, high: 3.8, over: 1.6, ajar: 1.3 })),
      towers: Array.from({ length: 15 }, (_, i) => ({ at: 60 + i * 62, wide: 6.5, high: SEA_WALL.high + 2.4, form: 'square' })),
    }),
  );

  // a bridge of timber from each gate over the ditch
  for (const { at: point, wide } of GATES) {
    const { ax, az } = alongWall(point),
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
  for (const { thing, x, z, yaw, words, wide, deep } of STANDING_ABOUT) {
    standOnGround(siteAt(x, z), thing, { x, y: ground(x, z), z, yaw, ...words });
    solids.push({ x, z, halfWide: wide / 2, halfDeep: deep / 2, turn: yaw });
  }

  const chance = mulberry32(seed);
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
      ...houseOf(chance, isNear),
    });
    stand(house);
    if (house.flue) flues.push(house.flue.at.elements.slice(12, 15));
  }

  const drawn = createHouseKitMeshes({ materials: world.stuffs.materials });
  for (const kit of kits.values()) drawn.kitStatic(kit, world.worldGroup);
  world.spaces.addSolids(
    world.spaces.worldSpace,
    solids.map(({ x, z, halfWide, halfDeep, turn, round }) =>
      round ? { x, z, r: halfWide } : { x, z, hx: halfWide, hz: halfDeep, rot: turn },
    ),
  );
  return { solids, flues };
}
