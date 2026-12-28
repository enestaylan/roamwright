/**
 * What stands in a room of a plan: its use (`furnishRoom`), things of its own, a hall's rising rows (`tieredHall`), built in the building's frame, with
 * what of it stops a walker and what is walked on. Worker-safe.
 *
 * ```js
 * const building = readBuilding({
 *     name: 'Reading room',
 *     outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
 *     storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8], wide: 1.8 }] } }],
 *   }),
 *   [room] = building.rooms,
 *   { floors } = buildCell(building, building.cells[0]),
 *   fitted = fitRoom(building, room, floors.get(room.id));
 * ```
 *
 * @level place
 * @need the furniture of a room told in a plan
 * @module
 */
import { Matrix4 } from 'three';
import { furnishRows } from '../rooms/furnish.js';
import { startRoom } from '../rooms/room-frame.js';
import { furnishingSteps } from '../rooms/room-uses.js';
import { tieredHall } from '../rooms/tiered-hall.js';
import { columnsOf } from './building-solids.js';
import { DOOR_STUFFS } from './hung-ways.js';
import { insidePolygon } from '../../math/plane/polygon.js';

const FRESH = 0.02, // metres a prism may rise over what is found and still be one with it
  SPOT = [0.3, 0.6], // metres of a hall's floor between two places its height is asked at, along it and across
  ROW = 0.95, // metres from one row of a hall to the next
  SEAT = 0.56, // metres of a row to each who sits in it
  SEATED = 0.85, // metres a row of seats is high
  AISLES = 2.4, // metres of its breadth that are stairs
  LEAST = 1.2; // metres: in less nothing is furnished

/**
 * The frame a room is furnished in: its middle, the way of its front wall, where its first door is, and the largest box about it that lies within its walls.
 *
 * @param {ReturnType<import('./building-plan.js').readBuilding>} building
 * @param {object} room
 * @param {number[][][]} within Its floor within the walls, as convex pieces.
 * @returns {{ x: number, z: number, yaw: number, wide: number, deep: number, doors: number[][] }} `yaw` turns the frame's +z to the front wall; the `doors` in that frame.
 */
export function frameOfRoom({ doors }, room, within) {
  const own = doors.filter(door => door.a === room.id || door.b === room.id),
    first = own.find(door => door.teller === room.id) ?? own[0],
    side = first?.b === room.id ? -1 : 1,
    yaw = first ? Math.atan2(first.nx * side, first.nz * side) : 0,
    [cos, sin] = [Math.cos(yaw), Math.sin(yaw)],
    into = ([x, z]) => [x * cos - z * sin, x * sin + z * cos],
    all = within.flat().map(into),
    span = axis => [Math.min(...all.map(point => point[axis])), Math.max(...all.map(point => point[axis]))],
    [[x0, x1], [z0, z1]] = [span(0), span(1)],
    middle = [(x0 + x1) / 2, (z0 + z1) / 2],
    back = ([x, z]) => [x * cos + z * sin, -x * sin + z * cos],
    isIn = share =>
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
        [0, -1],
        [0, 1],
        [-1, 0],
        [1, 0],
        [0, 0],
      ].every(([u, v]) => {
        // prettier-ignore
        const [x, z] = back([middle[0] + (u * share * (x1 - x0)) / 2, middle[1] + (v * share * (z1 - z0)) / 2]);
        return within.some(part => insidePolygon(part, x, z));
      });
  let share = 0.998;
  while (share > 0.3 && !isIn(share)) share -= 0.03;
  const [x, z] = back(middle);
  return {
    ...{ x, z, yaw, wide: (x1 - x0) * share, deep: (z1 - z0) * share },
    doors: own.map(door => into([door.x, door.z]).map((value, axis) => value - middle[axis])),
  };
}

// The solids of a room's things as prisms of the building's frame.
function prismsOf(solids, { x, y, z, yaw }) {
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)],
    put = (px, pz) => [x + px * cos + pz * sin, z - px * sin + pz * cos];
  return solids.map(({ x: px, z: pz, hx, hz, r, rot = 0, top = 1 }) => {
    const [c, s] = [Math.cos(rot), Math.sin(rot)],
      corners =
        r === undefined
          ? [[-hx, -hz], [-hx, hz], [hx, hz], [hx, -hz]].map(([u, v]) => [px + u * c + v * s, pz - u * s + v * c]) // prettier-ignore
          : Array.from({ length: 6 }, (_, i) => [px + Math.sin((i * Math.PI) / 3) * r, pz + Math.cos((i * Math.PI) / 3) * r]);
    return { points: corners.map(point => put(...point)), y0: y, y1: y + Math.max(0.1, top) };
  });
}

// The floor of a hall whose rows rise, as prisms to stand on.
function risingFloor(heightAt, [x0, x1, z0, z1]) {
  const [along, across] = SPOT,
    prisms = [];
  for (let z = z0; z < z1; z += along) {
    let open = null;
    for (let x = x0; x < x1 - 0.01; x += across) {
      const high = heightAt(x + across / 2, z + along / 2),
        end = Math.min(x1, x + across);
      if (open && Math.abs(open.high - high) < FRESH) open.x1 = end;
      else if (high > FRESH) prisms.push((open = { x0: x, x1: end, z0: z, z1: Math.min(z1, z + along), high }));
      else open = null;
    }
  }
  return prisms;
}

// Where a hall stands: its stage's middle where the plan has it, or at the wall across from the door, and how far its floor goes in its own frame.
function placeHall({ foot, yaw, gap = 2.4, stage }, frame, within) {
  const looks = yaw ?? frame.yaw + Math.PI,
    [cos, sin] = [Math.cos(looks), Math.sin(looks)],
    isAcross = Math.abs(Math.sin(looks - frame.yaw)) > 0.7,
    half = (isAcross ? frame.wide : frame.deep) / 2,
    stageDeep = stage === null ? 0.3 : (stage?.deep ?? 2.6),
    begins = foot ? -gap - stageDeep / 2 : half - gap - stageDeep - 0.05, // the first row's front
    [x, z] = foot ?? [frame.x, frame.z],
    corners = within.flat().map(([px, pz]) => [(px - x) * cos - (pz - z) * sin, (px - x) * sin + (pz - z) * cos]),
    span = axis => [Math.min(...corners.map(each => each[axis])), Math.max(...corners.map(each => each[axis]))];
  return { at: { x, z, y: frame.y, yaw: looks }, begins, box: [...span(0), ...span(1)] };
}

// The words of `tieredHall`: as many rows as so many people sit in, if that is what is told, and no more than there is room for.
function wordsOfHall({ foot: _, yaw: __, seats, ...words }, [x0, x1, z0], begins) {
  if (typeof seats !== 'number') return seats === undefined ? words : { ...words, seats };
  const { wide = Math.max(3, x1 - x0 - 0.4), deep = ROW } = words,
    rows = Math.max(1, Math.min(Math.ceil(seats / ((wide - AISLES) / SEAT)), Math.floor((begins - z0 - 0.3) / deep)));
  return { rows, ...words, wide, deep };
}

// What of a room's floor is to stay free: its stairs and its columns, as boxes of the frame it is furnished in.
function takenIn(room, { x, z, yaw }) {
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
  return [...room.taken, ...columnsOf(room).map(({ points }) => points)].map(outline => {
    const corners = outline.map(([px, pz]) => [(px - x) * cos - (pz - z) * sin, (px - x) * sin + (pz - z) * cos]),
      [us, vs] = [corners.map(([u]) => u), corners.map(([, v]) => v)],
      [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
    return { x: (u0 + u1) / 2, z: (v0 + v1) / 2, hx: (u1 - u0) / 2, hz: (v1 - v0) / 2 };
  });
}

/**
 * Fits a room out.
 *
 * @param {ReturnType<import('./building-plan.js').readBuilding>} building
 * @param {object} room One of its `rooms`: its `use` (a name of `ROOM_USES` or a list), its `things` (rows as `furnishRows` takes them, in the plan's own metres),
 *   its `hall` (the words of `tieredHall`, with `foot` and `yaw`, and `seats`, how many people it has room for), and the `style` its things are told.
 * @param {number[][][]} within Its floor within its walls (`buildCell`).
 * @param {{ list?: object, detail?: number }} [o] The world's own kinds of things, and how coarse they are built.
 * @returns {{ fits: { builders: Record<string, import('../builder/builder.js').GB>, matrix: Matrix4 }[], solids: object[], occluders: object[], lamps: object[] }} Each of `fits` built in a
 *   frame of its own, which `matrix` lays in the building's; the prisms, boxes and lamps are in the building's frame already.
 */
export function fitRoom(building, room, within, o) {
  const steps = fittingSteps(building, room, within, o);
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}

/**
 * The same, a thing at a time, for one who builds while a page runs.
 *
 * @param {ReturnType<import('./building-plan.js').readBuilding>} building
 * @param {object} room
 * @param {number[][][]} within
 * @param {{ list?: object, detail?: number }} [o] As `fitRoom` takes them.
 * @yields {void} After each thing.
 * @returns {Generator<void, ReturnType<typeof fitRoom>>} At its end what `fitRoom` returns.
 */
export function* fittingSteps(building, room, within, { list, detail = 0 } = {}) {
  const { use, things, hall, style } = room.told,
    found = { fits: [], solids: [], occluders: [], lamps: [] },
    add = (made, frame) => {
      const [cos, sin] = [Math.cos(frame.yaw), Math.sin(frame.yaw)],
        put = (x, z) => ({ x: frame.x + x * cos + z * sin, z: frame.z - x * sin + z * cos });
      found.fits.push({ builders: made.B, matrix: new Matrix4().makeRotationY(frame.yaw).setPosition(frame.x, frame.y, frame.z) });
      found.solids.push(...prismsOf(made.solid, frame));
      for (const each of made.occluders)
        found.occluders.push({ ...each, ...put(each.x, each.z), y: each.y + frame.y, ry: (each.ry ?? 0) + frame.yaw });
      for (const each of made.lamps) found.lamps.push({ ...each, ...put(each.x, each.z), y: each.y + frame.y });
    },
    start = () => startRoom(room.name, { x: 0, z: 0 }, { surfaces: DOOR_STUFFS, detail }),
    frame = use || hall ? { ...frameOfRoom(building, room, within), y: room.y } : null;
  if (hall) {
    const made = start(),
      { at, begins, box } = placeHall(hall, frame, within),
      { heightAt } = tieredHall(made, { z: begins, ...wordsOfHall(hall, box, begins) }),
      [cos, sin] = [Math.cos(at.yaw), Math.sin(at.yaw)];
    // its seats stand on the rows, which rise
    for (const each of made.solid) each.top ??= heightAt(each.x, each.z) + SEATED;
    add(made, at);
    for (const { x0, x1, z0, z1, high } of risingFloor(heightAt, box))
      found.solids.push({
        ...{ y0: room.y, y1: room.y + high, floor: true },
        points: [[x0, z0], [x0, z1], [x1, z1], [x1, z0]].map(([x, z]) => [at.x + x * cos + z * sin, at.z - x * sin + z * cos]), // prettier-ignore
      });
  } else if (use && Math.min(frame.wide, frame.deep) > LEAST) {
    const made = start(),
      { wide, deep, doors } = frame;
    yield* furnishingSteps(made, use, { wide, deep, doors, taken: takenIn(room, frame), style, list, seed: room.id * 37 + 1 });
    add(made, frame);
  }
  if (things?.length) {
    const made = start();
    for (const row of things) {
      furnishRows(made, [row]);
      yield;
    }
    add(made, { x: 0, y: room.y, z: 0, yaw: 0 });
  }
  return found;
}
