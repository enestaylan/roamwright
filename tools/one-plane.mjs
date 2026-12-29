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
import { DOOR_STUFFS, hangDoor } from '../geometry/premises/hung-ways.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { fitRoom } from '../geometry/premises/room-fittings.js';
import { gatherStock } from '../geometry/props/stock-rows.js';
import { furnish } from '../geometry/rooms/furnish.js';
import { startRoom } from '../geometry/rooms/room-frame.js';

const NAMES = Object.keys(SURFACE),
  WITHIN = 35, // metres from which a thing in a room is seen at the most
  WITHOUT = 110, // and the outside of a house
  THINGS_WITHIN = 25; // and what a thing is made of

const bytes = (r, g, b) => (r << 16) | (g << 8) | b,
  byte = value => Math.max(0, Math.min(255, Math.round(value * 255)));

/**
 * Faces of a town as bodies, those of one stuff as one.
 *
 * @param {CityFaces} faces
 * @param {string} name What the bodies are called.
 * @param {object} [more={}] What else `createPlaneFinder` is told of each: its `light`.
 * @returns {object[]}
 */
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
    return {
      name,
      stuff: `${NAMES[kind]}`,
      position,
      index,
      lookAt: i => bytes(paint[i * 4], paint[i * 4 + 1], paint[i * 4 + 2]),
      ...more,
    };
  });
}

/**
 * What a builder of three-cornered faces holds, as one body, or as one for each thing set down in it.
 *
 * @param {import('../geometry/builder/builder.js').GB} builder
 * @param {string} name What the bodies are called.
 * @param {string} stuff What they are of.
 * @param {object} [o]
 * @param {object[] | null} [o.marks=null] The things, as `startRoom` writes them down.
 * @returns {object[]} What else is told goes on to each: its `light`, its `matrix`.
 */
export function bodiesOfBuilder(builder, name, stuff, { marks = null, ...more } = {}) {
  const geometry = builder.build(),
    position = geometry.getAttribute('position'),
    colour = geometry.getAttribute('color'),
    index = geometry.index?.array ?? null,
    whole = {
      ...{ name, stuff, position: position.array, index },
      lookAt: colour ? i => bytes(byte(colour.getX(i)), byte(colour.getY(i)), byte(colour.getZ(i))) : () => 0xffffff,
      ...more,
    };
  if (!marks?.length) return [whole];
  const own = new Int32Array(position.count).fill(-1),
    parts = marks.map(() => []);
  marks.forEach(({ from, to }, i) => own.fill(i, from[stuff], to[stuff]));
  const rest = [];
  for (let i = 0; i < (index?.length ?? position.count); i += 3) {
    const corners = index ? [index[i], index[i + 1], index[i + 2]] : [i, i + 1, i + 2];
    (parts[own[corners[0]]] ?? rest).push(...corners);
  }
  return [...parts, rest].flatMap((part, i) =>
    part.length ? [{ ...whole, index: part, ...(marks[i] && { name: `${name}: ${marks[i].name}`, group: marks[i] }) }] : [],
  );
}

// What of its things and rooms stands in a building's frame.
const bodiesOfFits = (fits, name, more) =>
  fits.flatMap(({ builders, matrix, marks }) =>
    Object.entries(builders)
      .filter(([, builder]) => builder.count)
      .flatMap(([stuff, builder]) => bodiesOfBuilder(builder, name, stuff, { matrix: matrix.elements, marks, ...more })),
  );

/**
 * Things by themselves, each in every way it was set down (`marks` of `fitRoom`).
 *
 * @param {{ name: string, told: object }[]} marks
 * @param {{ list?: object, told?: Set<string> }} [o] The world's own kinds of things; those that were already seen, which it fills.
 * @yields {{ reach: number, bodies: object[] }}
 * @returns {Generator<{ reach: number, bodies: object[] }>}
 */
export function* lotsOfThings(marks, { list, told = new Set() } = {}) {
  for (const { name, told: words } of marks) {
    const key = `${name} ${JSON.stringify({ ...words, seed: 0 })}`;
    if (told.has(key)) continue;
    told.add(key);
    const room = startRoom(name, { x: 0, z: 0 }, { surfaces: DOOR_STUFFS });
    gatherStock(room.B);
    try {
      furnish(room, name, { ...words, bars: false }, list);
    } catch {
      continue; // told in a way that another gives, as what it stands on
    }
    const bodies = Object.entries(room.B).flatMap(([stuff, builder]) => (builder.count ? bodiesOfBuilder(builder, name, stuff) : []));
    yield { reach: THINGS_WITHIN, bodies, isAlone: true, words };
  }
}
const asGlass = body => ({ ...body, stuff: 'clear' });

function bodiesOfDoor(door, building) {
  const { still, moving } = hangDoor(door, building),
    nameOf = id => (id === null ? 'open' : building.rooms[id].name),
    name = `door ${nameOf(door.a)}/${nameOf(door.b)}`,
    own = (parts, called, more) =>
      Object.entries(parts)
        .filter(([, builder]) => builder.count)
        .flatMap(([stuff, builder]) => bodiesOfBuilder(builder, called, stuff, { light: name, ...more }));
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
 * @param {{ isBare?: boolean, list?: object, told?: Set<string> }} [o] Without its furniture; the world's own kinds of things; the things seen before, which are not looked at again.
 * @yields {{ reach: number, bodies: object[] }} `reach`: from how far off one sees it at the most, metres.
 * @returns {Generator<{ reach: number, bodies: object[] }>}
 */
export function* lotsOfBuilding(plan, { isBare = false, list, told } = {}) {
  const marks = [],
    before = [], // the things that stand round it
    fitted = (...asked) => {
      const { fits } = fitRoom(...asked);
      for (const each of fits) marks.push(...(each.marks ?? []));
      return fits;
    },
    building = readBuilding(plan),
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
      before.push(
        ...bodiesOfFits(fitted({ ...building, stairs: [], walls: [] }, room, [], { list, isMarked: true }), 'around', { light: 'open' }),
      );
  }
  yield { reach: WITHOUT, bodies: outside };
  if (before.length) yield { reach: WITHIN, bodies: [...outside, ...before] };
  const drawnWithRooms = outside.filter(({ name }) => name !== 'windows'); // a pane with a painted room is drawn only while the true one is not there
  yield { reach: WITHIN, bodies: [...drawnWithRooms, ...doors.flatMap(({ bodies }) => bodies), ...cells.flatMap(({ bodies }) => bodies)] };
  if (isBare) return;
  for (const { cell, floors, bodies } of cells) {
    const things = cell.rooms.flatMap(room =>
      bodiesOfFits(fitted(building, room, floors.get(room.id), { list, isStocked: true, isMarked: true }), `in ${room.name}`, {
        light: cell.id,
      }),
    );
    if (!things.length) continue;
    const own = doors.filter(({ door }) => cell.rooms.some(({ id }) => id === door.a || id === door.b)).flatMap(door => door.bodies);
    yield { reach: WITHIN, bodies: [...bodies, ...own, ...things] };
  }
  yield* lotsOfThings(marks, { list, told });
}

// Whether nobody sees it who sees a thing where it stands: the soles of its feet.
const isUnder = ({ at, normal }) => normal[1] < -0.9 && Math.abs(at[1]) < 0.01;

/**
 * The faces of a building that flicker.
 *
 * @param {object} plan
 * @param {object} [o] As `lotsOfBuilding` and `createPlaneFinder` take them.
 * @param {boolean} [o.isBare=false]
 * @param {object} [o.list]
 * @param {Set<string>} [o.told]
 * @returns {{ triangles: number, pairs: object[] }} `pairs` as `createPlaneFinder` gives them, each once.
 */
export function flickersOf(plan, { isBare, list, told, ...more } = {}) {
  const pairs = [],
    isTold = ({ at, normal, bodies }) =>
      pairs.some(
        pair =>
          bodies.every(name => pair.bodies.includes(name)) &&
          pair.normal[1] * normal[1] > -0.1 &&
          Math.hypot(...at.map((value, axis) => value - pair.at[axis])) < 0.01,
      );
  let triangles = 0;
  for (const { reach, bodies, isAlone } of lotsOfBuilding(plan, { isBare, list, told })) {
    const finder = createPlaneFinder({ reach, ...more });
    for (const body of bodies) finder.add(body);
    triangles += finder.triangles;
    pairs.push(...finder.find().filter(pair => !isTold(pair) && !(isAlone && isUnder(pair))));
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

/**
 * The plans a file holds, each with what stands round it.
 *
 * @param {string | URL} module Its address.
 * @returns {Promise<object[]>}
 */
export const plansOf = async module => {
  const told = await import(module);
  return (told.plans ?? [told.default].flat().map((plan, i) => ({ ...plan, around: plan.around ?? [told.around].flat()[i] }))).filter(({ storeys }) => storeys);
}; // prettier-ignore

function tell({ name, triangles, pairs, seconds, wrong }) {
  const area = pairs.reduce((sum, pair) => sum + pair.area, 0).toFixed(2);
  console.log(`\n${name}: ${wrong ?? `${pairs.length} pairs, ${area} m2 (${triangles} triangles, ${seconds.toFixed(1)} s)`}`);
  for (const pair of pairs) console.log(lineOf(pair));
}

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
      for (let next = wanted.shift(); next; next = wanted.shift()) {
        const told = await ask(next.i);
        all.push(told);
        tell(told);
      }
      await worker.terminate();
    }),
  );
  console.log(
    `\n${all.reduce((sum, { pairs = [] }) => sum + pairs.length, 0)} pairs in ${all.length} buildings, ${((performance.now() - began) / 1000).toFixed(1)} s`,
  );
  if (word('--json')) await writeFile(word('--json'), JSON.stringify(all));
}

if (!isMainThread && workerData?.module) {
  const plans = await plansOf(workerData.module),
    told = new Set();
  parentPort.on('message', i => {
    const began = performance.now();
    try {
      const { triangles, pairs } = flickersOf(plans[i], { ...workerData.options, told });
      parentPort.postMessage({ name: plans[i].name, triangles, pairs, seconds: (performance.now() - began) / 1000 });
    } catch (error) {
      parentPort.postMessage({ name: plans[i].name, wrong: error.stack, pairs: [], triangles: 0, seconds: 0 });
    }
  });
} else if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv.slice(2));
