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
    const kind = parts.kind[i * 16] + 256 * parts.kind[i * 16 + 1] + 65536 * parts.paint[i * 16 + 3];
    if (!kinds.has(kind)) kinds.set(kind, []);
    kinds.get(kind).push(i);
  }
  return [...kinds].map(([kind, own]) => {
    const index = new Uint32Array(own.length * 6),
      whole = [0, 1, 2, 1, 3, 2];
    own.forEach((face, i) => whole.forEach((corner, k) => (index[i * 6 + k] = face * 4 + corner)));
    const { paint, position } = parts;
    return {
      name,
      stuff: `${NAMES[kind & 255]}${process.env.SEEDS ? ` ${kind >> 8}` : ''}`,
      position,
      index,
      lookAt: i => bytes(paint[i * 4], paint[i * 4 + 1], paint[i * 4 + 2]),
      ...more,
    };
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

// What of its things and rooms stands in a building's frame.
const bodiesOfFits = (fits, name, more) =>
  fits.flatMap(({ builders, matrix }) =>
    Object.entries(builders)
      .filter(([, builder]) => builder.count)
      .map(([stuff, builder]) => bodyOfBuilder(builder, name, stuff, { matrix: matrix.elements, ...more })),
  );
const asGlass = body => ({ ...body, stuff: 'clear' });

function bodiesOfDoor(door, building) {
  const { still, moving } = hangDoor(door, building),
    nameOf = id => (id === null ? 'open' : building.rooms[id].name),
    name = `door ${nameOf(door.a)}/${nameOf(door.b)}`,
    own = (parts, called, more) =>
      Object.entries(parts)
        .filter(([, builder]) => builder.count)
        .map(([stuff, builder]) => bodyOfBuilder(builder, called, stuff, { light: name, ...more }));
  return [
    ...own(still, name),
    ...moving.flatMap(({ x, y, z, yaw, parts }) => {
      const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
      return own(parts, `leaf of ${name}`, { matrix: [cos, 0, -sin, 0, 0, 1, 0, 0, sin, 0, cos, 0, x, y, z, 1] });
    }),
  ];
}

/**
 * All of a building in lots, each as `createPlaneFinder` takes it, in the plan's frame: its walls, floors and doors in one; its outside with what stands round it; and
 * each of its rooms with its doors and its furniture.
 *
 * @param {object} plan
 * @param {{ isBare?: boolean, list?: object }} [o] Without its furniture; the world's own kinds of things.
 * @yields {{ reach: number, bodies: object[] }} `reach`: from how far off one sees it at the most, metres.
 */
export function* lotsOfBuilding(plan, { isBare = false, list } = {}) {
  const building = readBuilding(plan),
    { faces, painted } = buildOutside(building),
    outside = [
      ...bodiesOfFaces(faces, 'outside', { light: 'open' }),
      ...bodiesOfFaces(painted, 'windows', { light: 'open' }).map(body => ({ ...body, stuff: 'pane' })),
    ],
    doors = building.doors.map(door => ({ door, bodies: bodiesOfDoor(door, building) })),
    cells = building.cells.map(cell => {
      if (cell.isSky) return { cell, floors: new Map(cell.rooms.map(room => [room.id, room.parts])), bodies: [] };
      const name = cell.rooms.map(room => room.name).join('+'),
        { floors, faces, panes } = buildCell(building, cell);
      return {
        ...{ cell, floors },
        bodies: [
          ...bodiesOfFaces(faces, `room ${name}`, { light: cell.id }),
          ...bodiesOfFaces(panes, `glass of ${name}`, { light: cell.id }).map(asGlass),
        ],
      };
    });
  if (plan.around) {
    const [solid, panes] = [new CityFaces(), new CityFaces()],
      { things, build } = layAround(building, plan.around),
      room = { id: null, name: building.name, y: 0, told: { things, dressing: null } };
    build(solid, panes);
    outside.push(...bodiesOfFaces(solid, 'around', { light: 'open' }), ...bodiesOfFaces(panes, 'glass around', { light: 'open' }).map(asGlass)); // prettier-ignore
    if (things.length && !isBare)
      outside.push(...bodiesOfFits(fitRoom({ ...building, stairs: [], walls: [] }, room, [], { list }).fits, 'around', { light: 'open' }));
  }
  yield { reach: WITHOUT, bodies: outside };
  yield { reach: WITHIN, bodies: [...outside, ...doors.flatMap(({ bodies }) => bodies), ...cells.flatMap(({ bodies }) => bodies)] };
  if (isBare) return;
  for (const { cell, floors, bodies } of cells) {
    const things = cell.rooms.flatMap(room =>
      bodiesOfFits(fitRoom(building, room, floors.get(room.id), { list, isStocked: true }).fits, `in ${room.name}`, { light: cell.id }),
    );
    if (!things.length) continue;
    const own = doors.filter(({ door }) => cell.rooms.some(({ id }) => id === door.a || id === door.b)).flatMap(door => door.bodies);
    yield { reach: WITHIN, bodies: [...bodies, ...own, ...things] };
  }
}

/**
 * The faces of a building that flicker.
 *
 * @param {object} plan
 * @param {object} [o] As `lotsOfBuilding` and `createPlaneFinder` take them.
 * @param {boolean} [o.isBare=false]
 * @param {object} [o.list]
 * @returns {{ triangles: number, pairs: object[] }} `pairs` as `createPlaneFinder` gives them, each once.
 */
export function flickersOf(plan, { isBare, list, ...more } = {}) {
  const pairs = [],
    isTold = ({ at, normal }) =>
      pairs.some(pair => pair.normal[1] * normal[1] > -0.1 && Math.hypot(...at.map((value, axis) => value - pair.at[axis])) < 0.01);
  let triangles = 0;
  for (const { reach, bodies } of lotsOfBuilding(plan, { isBare, list })) {
    const finder = createPlaneFinder({ reach, ...more });
    for (const body of bodies) finder.add(body);
    triangles += finder.triangles;
    pairs.push(...finder.find().filter(pair => !isTold(pair)));
  }
  return { triangles, pairs: pairs.sort((a, b) => b.area - a.area) };
}

const hex = colour => colour.toString(16).padStart(6, '0');
// A pair as one line.
const lineOf = ({ bodies, stuffs, colours, at, area, gap, normal, places, from, to }) =>
  [
    `${area.toFixed(4).padStart(9)} m2 ${(gap * 1000).toFixed(2).padStart(6)} mm `,
    at.map(value => value.toFixed(2)).join(' '),
    ` looks ${normal.map(value => value.toFixed(1)).join(' ')}  size ${from.map((value, axis) => (to[axis] - value).toFixed(2)).join(' ')} `,
    bodies.map((name, i) => `${name}: ${stuffs[i]} ${hex(colours[i])}`).join('  |  '),
    ` (${places})`,
  ].join(' ');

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
      const { triangles, pairs } = flickersOf(plans[i], workerData.options);
      parentPort.postMessage({ name: plans[i].name, triangles, pairs, seconds: (performance.now() - began) / 1000 });
    } catch (error) {
      parentPort.postMessage({ name: plans[i].name, wrong: error.stack, pairs: [], triangles: 0, seconds: 0 });
    }
  });
} else if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv.slice(2));
