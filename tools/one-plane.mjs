// Faces that lie over each other in one plane and so flicker (`createPlaneFinder`, geometry/meshes/one-plane.js), in buildings one walks into: their outside, every
// room with its furniture, doors and what stands round them, built under Node.
//
//   node tools/one-plane.mjs <module> [--only <name>] [--workers 2] [--least 0.0004] [--bare] [--json out.json]
//
// The module's `plans`, or its default, is a plan (docs/walk-in-buildings.md) or a list of them. `--bare` leaves the furniture out. Each line: the square
// metres the two share, the gap between them in millimetres, where (in the plan's metres, height over its ground floor), what the two are of and their colours.
import { writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { pathToFileURL } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { CityFaces, SURFACE } from '../geometry/builder/city-surface.js';
import { createPlaneFinder } from '../geometry/meshes/one-plane.js';
import { quadIndices } from '../geometry/meshes/quad-parts.js';
import { layAround } from '../geometry/premises/around-house.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildOutside } from '../geometry/premises/building-outside.js';
import { hangDoor } from '../geometry/premises/hung-ways.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { fitRoom } from '../geometry/premises/room-fittings.js';

const NAMES = Object.keys(SURFACE),
  WITHIN = 40, // metres from which a thing in a room is seen at the most
  WITHOUT = 150; // and the outside of a house

const bytes = (r, g, b) => (r << 16) | (g << 8) | b,
  byte = value => Math.max(0, Math.min(255, Math.round(value * 255)));

// Faces of a town, those of one stuff as a body of their own.
export function bodiesOfFaces(faces, name, more = {}) {
  const parts = faces.parts(),
    kinds = new Map();
  for (let i = 0; i < parts.faces; i++) {
    const kind = parts.kind[i * 16];
    if (!kinds.has(kind)) kinds.set(kind, []);
    kinds.get(kind).push(i);
  }
  return [...kinds].map(([kind, own]) => {
    const index = new Uint32Array(own.length * 6),
      whole = [0, 1, 2, 1, 3, 2];
    own.forEach((face, i) => whole.forEach((corner, k) => (index[i * 6 + k] = face * 4 + corner)));
    const { paint, position } = parts;
    return { name, stuff: NAMES[kind], position, index, lookAt: i => bytes(paint[i * 4], paint[i * 4 + 1], paint[i * 4 + 2]), ...more };
  });
}

// What a builder of three-cornered faces holds.
function bodyOfBuilder(builder, name, stuff, more) {
  const geometry = builder.build(),
    position = geometry.getAttribute('position'),
    colour = geometry.getAttribute('color'),
    index = geometry.index?.array ?? null;
  return {
    ...{ name, stuff, position: position.array, index },
    lookAt: colour ? i => bytes(byte(colour.getX(i)), byte(colour.getY(i)), byte(colour.getZ(i))) : () => 0xffffff,
    ...more,
  };
}

/**
 * All of a building, as `createPlaneFinder` takes it, in the plan's frame.
 *
 * @param {object} plan
 * @param {{ isBare?: boolean, list?: object }} [o] Without its furniture; the world's own kinds of things.
 * @returns {{ building: object, bodies: object[] }}
 */
export function bodiesOfBuilding(plan, { isBare = false, list } = {}) {
  const building = readBuilding(plan),
    bodies = [],
    { faces, painted, lids } = buildOutside(building);
  bodies.push(...bodiesOfFaces(faces, 'outside', { light: 'open' }));
  bodies.push(...bodiesOfFaces(painted, 'windows', { light: 'open' }).map(body => ({ ...body, stuff: 'pane', isDouble: false })));
  void lids; // they stand in place of a room that is not there
  const nameOf = id => (id === null ? 'open' : building.rooms[id].name);
  for (const cell of building.cells) {
    let floors = new Map(cell.rooms.map(room => [room.id, room.parts]));
    if (!cell.isSky) {
      const cellName = cell.rooms.map(({ name }) => name).join('+'),
        built = buildCell(building, cell);
      ({ floors } = built);
      bodies.push(...bodiesOfFaces(built.faces, `room ${cellName}`, { light: cell.id }));
      if (built.panes.faces) bodies.push(...bodiesOfFaces(built.panes, `glass of ${cellName}`, { light: cell.id }).map(body => ({ ...body, stuff: 'clear' }))); // prettier-ignore
    }
    if (isBare) continue;
    for (const room of cell.rooms)
      for (const { builders, matrix } of fitRoom(building, room, floors.get(room.id), { list, isStocked: true }).fits)
        for (const [stuff, builder] of Object.entries(builders))
          if (builder.count) bodies.push(bodyOfBuilder(builder, `in ${room.name}`, stuff, { matrix: matrix.elements, light: cell.id }));
  }
  for (const door of building.doors) {
    const { still, moving } = hangDoor(door, building),
      name = `door ${nameOf(door.a)}/${nameOf(door.b)}`;
    for (const [stuff, builder] of Object.entries(still))
      if (builder.count) bodies.push(bodyOfBuilder(builder, name, stuff, { light: name }));
    for (const { x, y, z, yaw, parts } of moving) {
      const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)],
        matrix = [cos, 0, -sin, 0, 0, 1, 0, 0, sin, 0, cos, 0, x, y, z, 1];
      for (const [stuff, builder] of Object.entries(parts))
        if (builder.count) bodies.push(bodyOfBuilder(builder, `leaf of ${name}`, stuff, { matrix, light: name }));
    }
  }
  if (plan.around) {
    const [solid, panes] = [new CityFaces(), new CityFaces()],
      { things, build } = layAround(building, plan.around);
    build(solid, panes);
    if (solid.faces) bodies.push(...bodiesOfFaces(solid, 'around', { light: 'open' }));
    if (panes.faces) bodies.push(...bodiesOfFaces(panes, 'glass around', { light: 'open' }).map(body => ({ ...body, stuff: 'clear' })));
    if (things.length && !isBare) {
      const room = { id: null, name: building.name, y: 0, told: { things, dressing: null } };
      for (const { builders, matrix } of fitRoom({ ...building, stairs: [], walls: [] }, room, [], { list }).fits)
        for (const [stuff, builder] of Object.entries(builders))
          if (builder.count) bodies.push(bodyOfBuilder(builder, 'things around', stuff, { matrix: matrix.elements, light: 'open' }));
    }
  }
  return { building, bodies };
}

/**
 * The faces of a building that flicker.
 *
 * @param {object} plan
 * @param {object} [o] As `bodiesOfBuilding` and `createPlaneFinder` take them.
 * @returns {{ name: string, triangles: number, pairs: object[] }}
 */
export function flickersOf(plan, { isBare, list, ...more } = {}) {
  const { building, bodies } = bodiesOfBuilding(plan, { isBare, list }),
    pairs = [],
    isOpen = ({ light }) => light === 'open';
  let triangles = 0;
  // within, one is never far off; from without, the outside is seen from afar
  for (const [own, reach] of [
    [bodies, WITHIN],
    [bodies.filter(isOpen), WITHOUT],
  ]) {
    const finder = createPlaneFinder({ reach, ...more });
    for (const body of own) finder.add(body);
    triangles += finder.triangles;
    for (const pair of finder.find())
      if (own === bodies || !pairs.some(({ at }) => Math.hypot(...at.map((value, c) => value - pair.at[c])) < 0.01)) pairs.push(pair);
  }
  return { name: building.name, triangles, pairs };
}

const hex = colour => colour.toString(16).padStart(6, '0');
export const lineOf = ({ bodies, stuffs, colours, at, area, gap, normal, wide, places }) =>
  `${area.toFixed(4).padStart(9)} m2 ${(gap * 1000).toFixed(2).padStart(6)} mm  ${at.map(value => value.toFixed(2)).join(' ')}  looks ${normal.map(value => value.toFixed(1)).join(' ')}  ${bodies.map((name, i) => `${name}: ${stuffs[i]} ${hex(colours[i])}`).join('  |  ')}  (${places}, ${(wide * 100).toFixed(1)} cm)`;

const plansOf = async module => {
  const told = await import(module);
  return (told.plans ?? [told.default].flat().map((plan, i) => ({ ...plan, around: plan.around ?? [told.around].flat()[i] }))).filter(({ storeys }) => storeys);
}; // prettier-ignore

async function main(args) {
  const word = (name, usual) => (args.includes(name) ? args[args.indexOf(name) + 1] : usual),
    module = pathToFileURL(args[0]).href,
    plans = await plansOf(module),
    only = word('--only', null)?.toLowerCase(),
    wanted = plans.map((plan, i) => ({ i, name: plan.name })).filter(({ name }) => !only || name.toLowerCase().includes(only)),
    options = { isBare: args.includes('--bare'), least: Number(word('--least', 0.0004)) },
    all = [],
    began = performance.now();
  await Promise.all(
    Array.from({ length: Math.min(Number(word('--workers', Math.min(2, availableParallelism()))), wanted.length) }, async () => {
      const worker = new Worker(new URL(import.meta.url), { workerData: { module, options } }),
        ask = i => new Promise((done, fail) => (worker.once('message', done), worker.once('error', fail), worker.postMessage(i)));
      for (let next = wanted.shift(); next; next = wanted.shift()) all.push(await ask(next.i));
      await worker.terminate();
    }),
  );
  for (const { name, triangles, pairs, seconds, wrong } of all) {
    console.log(
      `\n${name}: ${wrong ?? `${pairs.length} pairs, ${pairs.reduce((sum, { area }) => sum + area, 0).toFixed(2)} m2 (${triangles} triangles, ${seconds.toFixed(1)} s)`}`,
    );
    for (const pair of pairs ?? []) console.log(lineOf(pair));
  }
  console.log(
    `\n${all.reduce((sum, { pairs = [] }) => sum + pairs.length, 0)} pairs in ${all.length} buildings, ${((performance.now() - began) / 1000).toFixed(1)} s`,
  );
  if (word('--json')) await writeFile(word('--json'), JSON.stringify(all));
}

if (!isMainThread && workerData?.module) {
  const plans = await plansOf(workerData.module);
  parentPort.on('message', i => {
    const began = performance.now();
    try {
      const { name, triangles, pairs } = flickersOf(plans[i], workerData.options);
      parentPort.postMessage({ name, triangles, pairs, seconds: (performance.now() - began) / 1000 });
    } catch (error) {
      parentPort.postMessage({ name: plans[i].name, wrong: error.stack, pairs: [], triangles: 0, seconds: 0 });
    }
  });
} else if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv.slice(2));
