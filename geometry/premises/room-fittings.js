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
import { kindOf } from '../../runtime/kinds/kinds.js';
import { piercedWall } from '../props/hall-parts.js';
import { offTop } from '../props/furniture-tops.js';
import { movingStair } from '../props/moving-stair.js';
import { roundStair } from '../props/round-stair.js';
import { roomOf } from '../props/spread.js';
import { gatherStock } from '../props/stock-rows.js';
import { THINGS, styled } from '../props/thing-kinds.js';
import { furnish, furnishRows } from '../rooms/furnish.js';
import { createRoomFlames } from '../rooms/room-flames.js';
import { startRoom } from '../rooms/room-frame.js';
import { furnishingSteps } from '../rooms/room-uses.js';
import { hangBoards, tieredHall } from '../rooms/tiered-hall.js';
import { columnsOf } from './building-solids.js';
import { DOOR_STUFFS } from './hung-ways.js';
import { offWalls } from './off-walls.js';
import { raisedFloor, readRaised } from './raised-floor.js';
import { boxRound, dressRoom, DRESSINGS, leftAtSeats } from './room-dressing.js';
import { stretchesOf } from './inner-walls.js';
import { boxesOfRoom, wallLessOf } from './room-boxes.js';
import { wallsBehind } from './walls-behind.js';

const BEFORE_PANE = 0.55, // metres before a window that stay clear of what is high,
  OVER_SILL = 0.12; // and how far over its lower edge a thing may come
const FRESH = 0.02, // metres a prism may rise over what is found and still be one with it
  SPOT = [0.3, 0.6], // metres of a hall's floor between two places its height is asked at, along it and across
  ROW = 0.95, // metres from one row of a hall to the next
  SEAT = 0.56, // metres of a row to each who sits in it
  SEATED = 0.85, // metres a row of seats is high
  AISLES = 2.4, // metres of its breadth that are stairs
  STRIDE = 1.4, // metres before a door that stay free, as wide as the door, for who comes through it
  DESK = { ahead: 0.45, low: 0.6, high: 1, near: 0.15 }, // metres before a seat its table is looked for, and between which heights
  BEFORE = 0.6, // metres kept free before a thing that stands where the plan has it
  IN_WALL = 0.4, // metres: how deep inside a wall a place may be told that is meant for the wall's face
  OPEN_WAY = 3, // metres of a room's open side that stay free
  HANGS = 0.3, // metres over the floor from which a thing hangs and does not stand
  HAND = 0.1, // metres before and behind a wall that are its opening's
  LEAST = 1.2; // metres: in less nothing is furnished

const flames = createRoomFlames(),
  burns = (thing, list) => Boolean(kindOf('thing', thing, { builtIn: THINGS, list }).flame); // a lamp also lights its room

// The solids of a room's things as prisms of the building's frame.
function prismsOf(solids, { x, y, z, yaw }) {
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)],
    put = (px, pz) => [x + px * cos + pz * sin, z - px * sin + pz * cos];
  return solids.map(({ x: px, z: pz, hx, hz, r, rot = 0, top = 1, foot = 0 }) => {
    const [c, s] = [Math.cos(rot), Math.sin(rot)],
      corners =
        r === undefined
          ? [[-hx, -hz], [-hx, hz], [hx, hz], [hx, -hz]].map(([u, v]) => [px + u * c + v * s, pz - u * s + v * c]) // prettier-ignore
          : Array.from({ length: 6 }, (_, i) => [px + Math.sin((i * Math.PI) / 3) * r, pz + Math.cos((i * Math.PI) / 3) * r]);
    return { points: corners.map(point => put(...point)), y0: y + foot, y1: y + Math.max(foot + 0.1, top) };
  });
}

// How high the table before a seat is, or its own board to write on.
const edge = { far: 0, x: 0, z: 0 };
function deskOf({ x, z, yaw, board }, tops, rise) {
  if (board) return board;
  const [px, pz] = [x + Math.sin(yaw) * DESK.ahead, z + Math.cos(yaw) * DESK.ahead],
    table = tops.find(top => top.top > rise + DESK.low && top.top < rise + DESK.high && offTop(top, px, pz, edge).far < DESK.near);
  return table?.top ?? 0;
}

// Work back from a relaxed reach until the toes still have floor under them.
function treadOf({ x, y, z, yaw }, heightAt, rise) {
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  for (const ahead of [0.42, 0.35, 0.29, 0.22, 0.15]) {
    const toes = ahead + 0.1;
    if (Math.abs(heightAt(x + sin * toes, z + cos * toes) - rise) < 0.02) return { drop: y - rise, ahead };
  }
}

// The floor of a hall whose rows rise, as prisms to stand on, and to walk under where nothing fills them.
function risingFloor(heightAt, underAt, [x0, x1, z0, z1]) {
  const [along, across] = SPOT,
    prisms = [];
  for (let z = z0; z < z1; z += along) {
    let open = null;
    for (let x = x0; x < x1 - 0.01; x += across) {
      const high = heightAt(x + across / 2, z + along / 2),
        end = Math.min(x1, x + across);
      if (open && Math.abs(open.high - high) < FRESH) open.x1 = end;
      else if (high > FRESH)
        prisms.push(
          (open = {
            x0: x,
            x1: end,
            z0: z,
            z1: Math.min(z1, z + along),
            high,
            low: Math.min(underAt(x + across / 2, z + along / 2), high - 0.1),
          }),
        );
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

// The box a room is furnished in where a part of it is raised: that part, whose doors are its steps.
function boxUpon({ area: [x0, z0, x1, z1], high, steps }, { yaw, y }) {
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)],
    [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2],
    isTurned = Math.abs(sin) > 0.7;
  return {
    ...{ x, z, yaw, y: y + high, wide: isTurned ? z1 - z0 : x1 - x0, deep: isTurned ? x1 - x0 : z1 - z0 },
    doors: steps.map(({ at }) => [(at[0] - x) * cos - (at[1] - z) * sin, (at[0] - x) * sin + (at[1] - z) * cos]),
  };
}

// The way straight through a door, on both its sides.
const wayOf = ({ x, z, nx, nz, wide }) =>
  [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([u, v]) => [x + (v * nz * wide) / 2 + u * nx * STRIDE, z - (v * nx * wide) / 2 + u * nz * STRIDE]); // prettier-ignore

// The way over an open side of a room, as that through a wide door in its middle.
const overOpen = ({ from: [ax, az], to: [bx, bz] }) => {
  const long = Math.hypot(bx - ax, bz - az) || 1;
  return wayOf({ x: (ax + bx) / 2, z: (az + bz) / 2, nx: (bz - az) / long, nz: (ax - bx) / long, wide: Math.min(long, OPEN_WAY) });
};

// Who comes to a thing that hangs stands on the floor before it, once where the same place serves what stands below (an upper rail).
function toFloor(stands, from, y) {
  const own = stands.splice(from).map(stand => ({ ...stand, y: stand.y - y }));
  for (const each of own) if (!stands.some(({ x, z, y: at }) => Math.hypot(x - each.x, z - each.z, at - each.y) < 0.3)) stands.push(each);
}

// The floor under the things a plan has put down itself, and what whoever comes to them stands on.
function* putDown({ things = [] }, list) {
  for (const { thing, places = [], y = 0, ...told } of things) {
    const kind = kindOf('thing', thing, { builtIn: THINGS, list });
    if (kind.hangs || kind.bars === false || y > 0.5) continue;
    for (const place of places) {
      const [x, z, yaw = 0] = Array.isArray(place) ? place : [place.x, place.z, place.yaw],
        { wide, deep } = roomOf(kind, told),
        [cos, sin] = [Math.cos(yaw), Math.sin(yaw)],
        [half, back, front] = [wide / 2, -deep / 2, deep / 2 + BEFORE];
      yield [[-half, back], [-half, front], [half, front], [half, back]].map(([u, v]) => [x + u * cos + v * sin, z - u * sin + v * cos]); // prettier-ignore
    }
  }
}

// What of a room's floor is to stay free: its stairs, its columns, the way in at each door and over each open side, and the things that have their own places, as boxes of the frame it
// is furnished in.
function takenIn({ doors, walls }, room, { x, z, yaw }, list) {
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)],
    isOwn = ({ a, b }) => a === room.id || b === room.id,
    open = walls.filter(each => each.kind === 'open' && !each.falls && isOwn(each)).map(overOpen),
    kept = [...room.taken, ...columnsOf(room).map(({ points }) => points), ...doors.filter(isOwn).map(wayOf), ...putDown(room.told, list)];
  return [...open, ...kept].map((outline, i) => {
    const corners = outline.map(([px, pz]) => [(px - x) * cos - (pz - z) * sin, (px - x) * sin + (pz - z) * cos]),
      [us, vs] = [corners.map(([u]) => u), corners.map(([, v]) => v)],
      [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
    return { x: (u0 + u1) / 2, z: (v0 + v1) / 2, hx: (u1 - u0) / 2, hz: (v1 - v0) / 2, isOpen: i < open.length };
  });
}

// What stands before a window of a room and is higher than its sill would shut it: the floor before each, as boxes of the frame the room is furnished in.
function beforeWindows(building, room, { x, z, yaw }) {
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
  return stretchesOf(building, room).flatMap(({ frame, offset, holes }) =>
    holes
      .filter(({ kind }) => kind === 'window')
      .map(({ u0, u1, v0 }) => {
        const ends = [u0, u1].flatMap(u => [offset, offset + BEFORE_PANE].map(out => [frame.x + frame.ax * u + frame.nx * out - x, frame.z + frame.az * u + frame.nz * out - z])), // prettier-ignore
          { x0, x1, z0, z1 } = boxRound(ends.map(([dx, dz]) => [dx * cos - dz * sin, dx * sin + dz * cos]), 0, 0); // prettier-ignore
        return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, under: v0 - room.y + OVER_SILL };
      }),
  );
}

// Where what hangs with its back in one of the room's walls hangs in truth: on its face. An outer wall is thicker than an inner one, and who tells the place reckons with
// the line of the wall; inside it nobody would see it.
function onFace([x, z, yaw = 0, ...more], stretches) {
  for (const { frame, offset, u0, u1 } of stretches) {
    const [dx, dz] = [x - frame.x, z - frame.z],
      along = dx * frame.ax + dz * frame.az,
      before = dx * frame.nx + dz * frame.nz - offset;
    if (before >= 0 || before < -IN_WALL || along < u0 || along > u1) continue;
    if (Math.sin(yaw) * frame.nx + Math.cos(yaw) * frame.nz < 0.95) continue;
    return [x - before * frame.nx, z - before * frame.nz, yaw, ...more];
  }
  return [x, z, yaw, ...more];
}

// Where nothing hangs on a room's walls, for they are glass there, or open: boxes of the frame it is furnished in, with their heights over its floor.
function openingsOf(building, room, { x, y = room.y, z, yaw }) {
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
  return stretchesOf(building, room).flatMap(({ wall, frame, offset, u0, u1, holes, isSolid }) =>
    (isSolid ? holes : [{ u0, u1, v0: room.y, v1: room.y + wall.height }]).map(hole => {
      const ends = [hole.u0, hole.u1].flatMap(u =>
          [-HAND, HAND].map(out => {
            const [px, pz] = [0, 1].map(k => frame[k ? 'z' : 'x'] + frame[k ? 'az' : 'ax'] * u + frame[k ? 'nz' : 'nx'] * (offset + out));
            return [(px - x) * cos - (pz - z) * sin, (px - x) * sin + (pz - z) * cos];
          }),
        ),
        [us, vs] = [ends.map(([u]) => u), ends.map(([, v]) => v)],
        [a, b, c, d] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
      return { x: (a + b) / 2, z: (c + d) / 2, hx: (b - a) / 2, hz: (d - c) / 2, y0: hole.v0 - y, y1: hole.v1 - y };
    }),
  );
}

// The rules a room is dressed by: its own, or its house's, a list or the name of one.
function rulesOf({ style }, { told, isSky, over }) {
  const { dressing = isSky || over ? null : style.dressing } = told;
  if (!dressing) return null;
  const rules = typeof dressing === 'string' ? DRESSINGS[dressing] : dressing;
  if (!rules) throw new Error(`There is no dressing "${dressing}". There are ${Object.keys(DRESSINGS).join(', ')}.`);
  return rules;
}

// Tells of what is built in a frame what room it takes, a thing at a time: each time it is asked, the box round what has come since.
function measuring({ B }, { x, y, z, yaw }) {
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)],
    ends = Object.fromEntries(Object.entries(B).map(([stuff, builder]) => [stuff, builder.count]));
  return () => {
    const [low, high] = [
      [Infinity, Infinity, Infinity],
      [-Infinity, -Infinity, -Infinity],
    ];
    for (const [stuff, builder] of Object.entries(B)) {
      const { positions, count } = builder;
      for (let i = ends[stuff] ?? 0; i < count; i++) {
        const axis = i % 3;
        if (positions[i] < low[axis]) low[axis] = positions[i];
        if (positions[i] > high[axis]) high[axis] = positions[i];
      }
      ends[stuff] = count;
    }
    if (low[0] > high[0]) return [];
    const corners = [[low[0], low[2]], [high[0], low[2]], [high[0], high[2]], [low[0], high[2]]].map(([u, v]) => [x + u * cos + v * sin, z - u * sin + v * cos]); // prettier-ignore
    return [boxRound(corners, y + low[1], y + high[1])];
  };
}

/**
 * Whether anything stands in a room that `fitRoom` builds.
 *
 * @param {{ stairs: object[], walls: object[] }} building Of `readBuilding`.
 * @param {{ id: number, told: object }} room
 * @returns {boolean}
 */
export const isFitted = (building, room) => {
  const { id, told } = room;
  return Boolean(
    rulesOf(building, room) ||
      told.use ||
      told.things ||
      told.raised ||
      told.hall ||
      building.stairs.some(({ round, moving, room }) => (round || moving) && room === id) ||
      building.walls.some(({ kind, a }) => kind === 'arches' && a === id),
  );
};

/**
 * Fits a room out.
 *
 * @param {ReturnType<import('./building-plan.js').readBuilding>} building
 * @param {object} room One of its `rooms`: its `use` (a name of `ROOM_USES` or a list), its `things` (rows as `furnishRows` takes them, in the plan's own metres;
 *   what hangs, `y` over 0.3, with its back inside a wall is set on its face), its `raised` (`readRaised`: its use stands up there), its `hall` (the words of `tieredHall`, with `foot` and `yaw`, and `seats`, how many people it has room for), and the `style` its things are told.
 * @param {number[][][]} within Its floor within its walls (`buildCell`).
 * @param {{ list?: object, detail?: number, isStocked?: boolean, isMarked?: boolean }} [o] The world's own kinds of things, how coarse they are built, whether somebody paints the goods on their shelves, which are then told and not built (`gatherStock`), and whether each of `fits` tells in its `marks` which faces are of which thing (`startRoom`).
 * @returns {{ fits: { builders: Record<string, import('../builder/builder.js').GB>, stock: import('../props/stock-rows.js').StockRow[], matrix: Matrix4, thins: boolean, marks: object[] | null }[], solids: object[], occluders: object[], lamps: object[], seats: object[], stands: object[], missing: string[] }} Each of `fits` built in a
 *   frame of its own, which `matrix` lays in the building's; the prisms, boxes and lamps are in the building's frame already, as are its `seats`:
 *   `{ thing, x, y, z, yaw, desk, tipped, support? }`, `support` the drop and reach to the middle of the shoes on a stool rail or a tier (`{ drop, ahead }` in metres from the seat), `tipped` for a folding seat that is up, `y` the height one sits at and `desk` how high over the floor the board or the table before it is, 0 where there is none; `isStation` where one is not seated: on a running belt, on a mat. Where one stands at a counter or shelf is in `stands` (`standsOf`, geometry/rooms/stands.js). `missing` names what its use needs and this room has no place for.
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
 * @param {{ list?: object, detail?: number, isStocked?: boolean, isMarked?: boolean }} [o] As `fitRoom` takes them: `isStocked` where somebody paints the goods, `isMarked` to tell which faces are of which thing.
 * @yields {void} After each thing.
 * @returns {Generator<void, ReturnType<typeof fitRoom>>} At its end what `fitRoom` returns.
 */
export function* fittingSteps(building, room, within, { list, detail = 0, isStocked = false, isMarked = false } = {}) {
  const { use, things, hall } = room.told,
    style = { ...building.style.things, ...room.told.style },
    rules = rulesOf(building, room),
    taken = [], // the room each thing takes, for those that are set where nothing stands
    found = { fits: [], solids: [], occluders: [], lamps: [], seats: [], stands: [], missing: [] },
    add = (made, frame, { heightAt, thins = false } = {}) => {
      const [cos, sin] = [Math.cos(frame.yaw), Math.sin(frame.yaw)],
        put = (x, z) => ({ x: frame.x + x * cos + z * sin, z: frame.z - x * sin + z * cos });
      found.fits.push({
        builders: made.B,
        thins,
        stock: made.B.stock ?? [],
        marks: made.marks,
        matrix: new Matrix4().makeRotationY(frame.yaw).setPosition(frame.x, frame.y, frame.z),
      });
      found.solids.push(...prismsOf(made.solid, frame));
      for (const each of made.occluders)
        found.occluders.push({ ...each, ...put(each.x, each.z), y: each.y + frame.y, ry: (each.ry ?? 0) + frame.yaw });
      for (const seat of made.seats) {
        const rise = heightAt?.(seat.x, seat.z) ?? 0,
          support = seat.rail ?? (heightAt && treadOf(seat, heightAt, rise));
        found.seats.push({
          thing: seat.thing,
          ...put(seat.x, seat.z),
          y: seat.y + frame.y,
          yaw: seat.yaw + frame.yaw,
          desk: seat.isStation ? 0 : deskOf(seat, made.tops, rise),
          tipped: !!seat.tipped,
          ...(seat.isStation && { isStation: true }),
          ...(support && { support }),
        });
      }
      for (const { x, z, line, through, ...stand } of made.stands) {
        const points = own => own.map(([px, pz]) => Object.values(put(px, pz)));
        found.stands.push({
          ...{ ...stand, ...put(x, z), y: stand.y + frame.y, yaw: stand.yaw + frame.yaw },
          ...(line && { line: points(line), through: points(through) }),
        });
      }
      for (const each of made.lamps) found.lamps.push({ ...each, ...put(each.x, each.z), y: each.y + frame.y });
    },
    start = () => {
      const made = startRoom(room.name, { x: 0, z: 0 }, { surfaces: DOOR_STUFFS, detail, isMarked });
      if (isStocked) gatherStock(made.B);
      return made;
    },
    whole = use || hall || rules ? boxesOfRoom(building, room, within).map(box => ({ ...box, y: room.y })) : [],
    [frame] = whole,
    raised = room.told.raised && readRaised(room.told.raised),
    boxes = raised && frame ? [boxUpon(raised, frame)] : whole;
  let floorAt; // of a hall that rises in rows
  // what is built of it by parts: its round and moving stairs, and its walls of arches
  for (const { round, moving, room: foot, rail } of building.stairs) {
    if (!(round || moving) || foot !== room.id) continue;
    const made = start(),
      { at, yaw = 0, ...words } = round ?? moving;
    if (round) roundStair(made.B, { detail, ...words, ...(rail ? {} : { rail: words.parapet ?? 0.72 }) });
    else movingStair(made.B, { detail, ...words });
    add(made, { x: at[0], y: room.y, z: at[1], yaw });
    yield;
  }
  for (const wall of building.walls) {
    if (wall.kind !== 'arches' || wall.a !== room.id) continue;
    const { from, to, length, height, arches } = wall,
      made = start();
    piercedWall(made.B, { across: Math.max(1, Math.round(length / 4)), color: room.wall.colour, ...arches, wide: length, high: height });
    add(made, { x: (from[0] + to[0]) / 2, y: wall.y, z: (from[1] + to[1]) / 2, yaw: Math.atan2(from[1] - to[1], to[0] - from[0]) });
    yield;
  }
  if (raised) {
    const made = start(),
      { floors, walls } = raisedFloor(made, raised, within),
      prism = ({ x0, z0, x1, z1, high }) => ({ points: [[x0, z0], [x0, z1], [x1, z1], [x1, z0]], y0: room.y, y1: room.y + high }); // prettier-ignore
    add(made, { x: 0, y: room.y, z: 0, yaw: 0 });
    found.solids.push(...floors.map(each => ({ ...prism(each), floor: true })), ...walls.map(prism));
    yield;
  }
  if (hall) {
    const made = start(),
      { at, begins, box } = placeHall(hall, frame, within),
      { boards = {}, ...words } = wordsOfHall(hall, box, begins),
      measure = measuring(made, at),
      { heightAt, underAt, wall } = tieredHall(made, { z: begins, ...words, boards: null }),
      [cos, sin] = [Math.cos(at.yaw), Math.sin(at.yaw)];
    floorAt = (x, z) => heightAt((x - at.x) * cos - (z - at.z) * sin, (x - at.x) * sin + (z - at.z) * cos);
    // its seats stand on the rows, which rise
    for (const each of made.solid) each.top ??= heightAt(each.x, each.z) + SEATED;
    measure();
    if (boards) {
      hangBoards(made, wall, { seed: 2, ...boards });
      if (rules) taken.push(...measure()); // nothing else hangs there
    }
    add(made, at, { heightAt });
    for (const { x0, x1, z0, z1, high, low } of risingFloor(heightAt, underAt, box))
      found.solids.push({
        ...{ y0: room.y + low, y1: room.y + high, floor: true },
        points: [[x0, z0], [x0, z1], [x1, z1], [x1, z0]].map(([x, z]) => [at.x + x * cos + z * sin, at.z - x * sin + z * cos]), // prettier-ignore
      });
  } else if (use && Math.min(frame.wide, frame.deep) > LEAST) {
    const beyond = [], // what a box took of the others, before a wall of theirs
      stood = new Set();
    for (const [i, box] of boxes.entries()) {
      const made = start(),
        [cos, sin] = [Math.cos(box.yaw), Math.sin(box.yaw)],
        measure = measuring(made, box),
        { wide, deep, doors } = box,
        furnishing = furnishingSteps(made, use, {
          wide,
          deep,
          doors,
          taken: [
            ...takenIn(building, room, box, list),
            ...beyond.map(({ x, z, ...each }) => ({
              ...each,
              x: (x - box.x) * cos - (z - box.z) * sin,
              z: (x - box.x) * sin + (z - box.z) * cos,
            })),
          ],
          low: beforeWindows(building, room, box),
          openings: [...openingsOf(building, room, box), ...wallLessOf(box, within).map(each => ({ ...each, y0: 0, y1: Infinity }))],
          onWall: raised ? undefined : wallsBehind(building, room, box),
          style,
          list,
          seed: room.id * 37 + 1 + i,
          isBay: i > 0,
        });
      let step;
      while (!(step = furnishing.next()).done) {
        if (rules) taken.push(...measure());
        yield;
      }
      for (const { thing } of step.value.placed) stood.add(thing);
      found.missing.push(...step.value.missing);
      // (all boxes of a room are turned alike)
      beyond.push(
        ...step.value.beyond.map(({ x, z, ...each }) => ({ ...each, x: box.x + x * cos + z * sin, z: box.z - x * sin + z * cos })),
      );
      add(made, box);
    }
    found.missing = [...new Set(found.missing)].filter(thing => !stood.has(thing));
  }
  if (things?.length || rules) {
    const made = start(),
      home = { x: 0, y: room.y, z: 0, yaw: 0 },
      measure = measuring(made, home),
      stretches = room.round && things?.some(({ y }) => y > HANGS) ? stretchesOf(building, room) : [], // around a house there are none
      set = (into, thing, told) =>
        burns(thing, list) ? flames.lamp(into, thing, told, list) : furnish(into, thing, { ...styled(thing, style, list), ...told }, list);
    for (const { unmanned, ...told } of things ?? []) {
      const row = offWalls(building, room, told, list);
      const { thins } = kindOf('thing', row.thing, { builtIn: THINGS, list }),
        into = thins ? start() : made, // what is drawn thinner from afar is a mesh of its own
        measured = thins ? measuring(into, home) : measure,
        before = into.solid.length,
        stood = into.stands.length;
      for (const place of row.places ?? [undefined]) {
        furnishRows(into, [place ? { ...row, places: [row.y > HANGS ? onFace(place, stretches) : place] } : row], set);
        if (rules) taken.push(...measured());
      }
      if (unmanned) into.stands.length = stood;
      if (row.y > HANGS) toFloor(into.stands, stood, row.y);
      for (const each of into.solid.slice(before)) each.foot ??= row.y ?? 0; // what hangs or lies lower bars the way there
      if (thins) add(into, home, { thins: true });
      yield;
    }
    if (rules)
      for (const { thing, told, ...place } of dressRoom(building, room, within, {
        rules,
        taken,
        frame,
        floorAt,
        seed: room.id + 1,
        list,
      })) {
        const before = made.solid.length;
        set(made, thing, { ...told, ...place });
        for (const each of made.solid.slice(before)) each.foot ??= place.y;
        yield;
      }
    if (rules) {
      const seats = [...found.seats, ...made.seats.map(each => ({ ...each, y: each.y + room.y }))],
        gone = new Set();
      for (const { thing, told, seat, takes, ...place } of leftAtSeats(room, seats, { rules, seed: room.id + 1 })) {
        set(made, thing, { ...told, ...place });
        if (takes) gone.add(seat);
        yield;
      }
      add(made, home);
      found.seats = found.seats.filter((_, i) => !gone.has(i));
    } else add(made, home);
  }
  return found;
}
