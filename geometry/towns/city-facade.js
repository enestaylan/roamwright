/**
 * The fronts of the houses of a town of today above their lowest storey: windows in a wall, piers with windows between, bands of
 * glass, glass all over or a lattice of concrete, with the courses, cornices, balconies and bays that go with each. The same place on
 * a front has the same window at every level of detail. Worker-safe.
 * @module
 */

import { ROOM, SIDE, SURFACE } from '../builder/city-surface.js';
import { buildBalcony, buildFireStair } from './city-attachments.js';
import { hangOnBlank, hangOnFront } from './city-wall-things.js';
import { LEVEL, addPane, buildCooler, buildWindow } from './city-window.js';

/** How high each way of ending a wall is, metres: what stands over the last storey's ceiling. */
export const CROWN_HEIGHT = Object.freeze({ heavy: 1.25, plain: 0.8, coping: 1.05, cap: 0.7 });
const BACKING = 0.16; // metres behind the panes, a dark wall that closes the hair's breadth between faces
const DARK = [0.03, 0.03, 0.032];
const CURTAINS = [
  [0.72, 0.69, 0.62],
  [0.62, 0.6, 0.56],
  [0.5, 0.42, 0.3],
  [0.35, 0.4, 0.44],
  [0.55, 0.3, 0.24],
  [0.3, 0.36, 0.28],
];

/**
 * One wall of a house, or of a part of it that steps back.
 * @typedef {object} HouseWall
 * @property {object} frame Its frame (`wallFrame`, city-surface.js), its foot at the house's.
 * @property {number} length Metres.
 * @property {number} foot The height it begins at over the house's foot; more than 0 where the house steps back.
 * @property {number} top The height it ends at.
 * @property {{ gap: number, rise: number }} view What stands opposite (`skyShare`).
 * @property {'street' | 'court' | 'party'} role What it looks at.
 * @property {number} side Its number among the house's walls.
 */

/**
 * How a front is divided: the heights of its floors and the edges of its bays.
 *
 * @param {import('./city-window.js').HouseWork} work The house.
 * @param {HouseWall} wall The front.
 * @returns {{ floors: number[], storey: number, bays: number[], bay: number, crown: number }} `floors`: each storey's floor over the
 *   lowest, and where the crown begins; `storey`: their height; `bays`: the left edge of each bay and the right one of the last; `bay`:
 *   their breadth; `crown`: where the wall's end begins.
 */
export function divideFront({ style, dress }, { length, foot, top }) {
  const crown = top - CROWN_HEIGHT[style.top],
    first = foot > 0 ? foot : style.ground,
    count = Math.max(0, Math.round((crown - first) / style.storey)),
    storey = count ? (crown - first) / count : 0,
    edge = style.front === 'curtain' ? 0 : style.front === 'strips' ? 0.45 : 0.5,
    wanted = style.bay[0] + (style.bay[1] - style.bay[0]) * ((dress.seed % 16) / 15),
    many = Math.max(1, Math.round((length - edge * 2) / wanted)),
    bay = (length - edge * 2) / many;
  return {
    floors: Array.from({ length: count + 1 }, (_, i) => first + storey * i),
    storey,
    bays: Array.from({ length: many + 1 }, (_, i) => edge + bay * i),
    bay,
    crown,
  };
}

/**
 * A stretch of wall with holes in it, one above no other.
 *
 * @param {import('../builder/city-surface.js').CityFaces} walls What it is added to, its frame and material set.
 * @param {number[]} across The stretch's left and right, metres.
 * @param {number[]} up Its foot and top.
 * @param {Array<{ u0: number, u1: number, v0: number, v1: number }>} holes From left to right.
 * @param {number} [drip=0] How dirty the wall is under each hole, 0 to 1.
 */
export function pierceWall(walls, [u0, u1], [v0, v1], holes, drip = 0) {
  let left = u0;
  for (const hole of holes) {
    walls.panel(left, v0, hole.u0, v1);
    walls.drip = drip;
    walls.panel(hole.u0, v0, hole.u1, hole.v0);
    walls.drip = 0;
    walls.panel(hole.u0, hole.v1, hole.u1, v1);
    left = hole.u1;
  }
  walls.panel(left, v0, u1, v1);
}

const useWall = ({ walls, dress }) => walls.use(dress.wall.surface, dress.wall.colour, dress.wear, dress.seed);
const useTrim = ({ walls, dress }) => walls.use(dress.trim.surface, dress.trim.colour, dress.wear, dress.seed);

// The room behind a place on a front, and what hangs in its window.
function roomAt(work, wall, plan, storey, bay) {
  const { style, dress, chance } = work,
    salt = wall.side * 8,
    office = style.uses[0] === 'office' || style.uses[0] === 'works',
    curtain = CURTAINS[Math.floor(chance(storey, bay, salt + 1) * CURTAINS.length)];
  return {
    kind: office ? ROOM.office : ROOM.home,
    u: plan.bays[bay],
    v: plan.floors[storey],
    width: plan.bay,
    height: plan.storey,
    seed: Math.floor(chance(storey, bay, salt + 2) * 256),
    colour: curtain.map(n => n * (0.8 + (dress.seed % 7) / 20)),
  };
}

// The part of a front that stands out from it, as a wall of its own: its front and its two cheeks.
function standOut(wall, u0, u1, out) {
  const { frame } = wall,
    at = (u, o) => ({ x: frame.x + frame.ax * u + frame.nx * o, z: frame.z + frame.az * u + frame.nz * o });
  return {
    front: { ...frame, ...at(u0, out) },
    left: { ...frame, ...at(u0, 0), ax: frame.nx, az: frame.nz, nx: -frame.ax, nz: -frame.az },
    right: { ...frame, ...at(u1, out), ax: -frame.nx, az: -frame.nz, nx: frame.ax, nz: frame.az },
  };
}

// A bay window from the first floor to under the last, with panes to three sides.
function buildOriel(work, wall, plan, bay) {
  const { walls, glass, style, level } = work,
    { floors, storey } = plan,
    broad = Math.min(plan.bay * 0.92, 2.7),
    middle = (plan.bays[bay] + plan.bays[bay + 1]) / 2,
    [u0, u1] = [middle - broad / 2, middle + broad / 2],
    out = 0.7,
    top = floors.at(-1) - 0.25,
    parts = standOut(wall, u0, u1, out);
  for (const [name, wide] of [
    ['front', broad],
    ['left', out],
    ['right', out],
  ]) {
    walls.place(parts[name], wall.view);
    glass.place(parts[name], wall.view);
    for (let k = 0; k + 1 < floors.length; k++) {
      const margin = name === 'front' ? 0.22 : 0.16,
        hole = { u0: margin, u1: wide - margin, v0: floors[k] + 0.75, v1: Math.min(top - 0.3, floors[k] + storey - 0.45) },
        room = { ...roomAt(work, wall, plan, k, bay), u: 0, width: broad };
      useTrim(work);
      pierceWall(walls, [0, wide], [floors[k], Math.min(top, floors[k] + storey)], [hole], 0.5);
      buildWindow(work, hole, room, { reveal: 0.06, sill: level === LEVEL.near, pick: 0.9 });
    }
  }
  walls.place(wall.frame, wall.view);
  glass.place(wall.frame, wall.view);
  useTrim(work);
  walls.slab([u0 - 0.06, u1 + 0.06], [floors[0] - 0.22, floors[0]], [0, out + 0.06], SIDE.noBack);
  walls.slab([u0 - 0.1, u1 + 0.1], [top, top + 0.18], [0, out + 0.1], SIDE.noBack);
  if (style.front === 'openings' && level === LEVEL.near) {
    walls.slab([u0 + 0.2, u1 - 0.2], [floors[0] - 0.5, floors[0] - 0.22], [0, out * 0.6], SIDE.noBack);
  }
}

// What each column of a front of windows is: `window`, `oriel`, `loggia`, `balcony`, or `stair` with small panes between the floors.
function columnsOf(work, wall, count) {
  const { dress, chance } = work,
    { has } = dress,
    salt = wall.side * 8 + 3,
    columns = new Array(count).fill('window');
  if (wall.role === 'court') {
    if (count > 3) columns[Math.floor(chance(0, 0, salt) * count)] = 'stair';
    return columns;
  }
  if (has.oriels && count >= 2) {
    const every = count > 4 ? 2 + (dress.seed % 2) : count;
    for (let i = count > 2 ? 1 : 0; i < count; i += every) columns[i] = 'oriel';
  }
  const set = has.loggias ? 'loggia' : has.balconies ? 'balcony' : null;
  if (set) {
    const step = 1 + (dress.seed % 3);
    for (let i = dress.seed % step; i < count; i += step) if (columns[i] === 'window') columns[i] = set;
  }
  if (has.loggias && count > 4) columns[Math.floor(count / 2)] = 'stair';
  return columns;
}

function windowHole(work, wall, plan, storey, bay) {
  const { style, dress } = work,
    { floors, bays } = plan,
    middle = (bays[bay] + bays[bay + 1]) / 2,
    last = storey === floors.length - 2,
    share = wall.role === 'court' ? dress.share * 0.82 : dress.share,
    high = plan.storey * style.window.height * (last ? 0.88 : storey === 0 ? 1.04 : 1) * (wall.role === 'court' ? 0.88 : 1),
    wide = plan.bay * share,
    head = floors[storey] + plan.storey - 0.38;
  return { u0: middle - wide / 2, u1: middle + wide / 2, v0: Math.max(floors[storey] + 0.12, head - high), v1: head };
}

function buildLoggia(work, wall, plan, storey, bay) {
  const { walls, glass, dress, level } = work,
    { floors, bays } = plan,
    hole = { u0: bays[bay] + 0.18, u1: bays[bay + 1] - 0.18, v0: floors[storey], v1: floors[storey] + plan.storey - 0.3 },
    deep = 1.25;
  if (level === LEVEL.far) {
    glass.shade = 0.5;
    addPane(glass, [hole.u0, hole.u1], [hole.v0 + 1, hole.v1], 0.02, roomAt(work, wall, plan, storey, bay));
    glass.shade = 1;
    return hole;
  }
  useWall(work);
  walls.shade = 0.45;
  walls.recess([hole.u0, hole.u1], [hole.v0, hole.v1], [-deep, 0]);
  const door = { u0: hole.u0 + 0.25, u1: hole.u1 - 0.25, v0: hole.v0 + 0.05, v1: hole.v1 - 0.3 },
    frame = { ...wall.frame, ...standOut(wall, 0, 1, -deep).front };
  walls.place(frame, wall.view);
  glass.place(frame, wall.view);
  pierceWall(walls, [hole.u0, hole.u1], [hole.v0, hole.v1], [door]);
  glass.shade = 0.45;
  buildWindow(work, door, roomAt(work, wall, plan, storey, bay), { reveal: 0.05, sill: false, pick: (dress.seed % 10) / 10 });
  glass.shade = 1;
  walls.place(wall.frame, wall.view);
  glass.place(wall.frame, wall.view);
  buildBalcony(work, [hole.u0 - 0.06, hole.u1 + 0.06], hole.v0 + 0.06, { kind: dress.seed % 2 ? 'solid' : 'glass', depth: 0.22 });
  return hole;
}

function windowsInWall(work, wall, plan) {
  const { walls, style, dress, level, chance } = work,
    { floors, bays, storey } = plan,
    count = bays.length - 1,
    columns = columnsOf(work, wall, count),
    street = wall.role === 'street',
    over = !street
      ? 'none'
      : style.window.kind === 'sash'
        ? ['lintel', 'hood', 'lintel', 'surround'][dress.seed % 4]
        : style.window.kind === 'casement'
          ? 'surround'
          : 'none';
  for (let k = 0; k + 1 < floors.length; k++) {
    const holes = [],
      windows = [];
    for (let bay = 0; bay < count; bay++) {
      const column = columns[bay];
      if (column === 'oriel') continue;
      if (column === 'loggia') {
        holes.push(buildLoggia(work, wall, plan, k, bay));
        continue;
      }
      const hole = windowHole(work, wall, plan, k, bay);
      if (column === 'stair') {
        if (k + 2 >= floors.length) continue;
        const middle = (hole.u0 + hole.u1) / 2;
        Object.assign(hole, {
          u0: middle - 0.5,
          u1: middle + 0.5,
          v0: hole.v0 + storey * 0.36,
          v1: Math.min(hole.v1 + storey * 0.22, floors[k + 1] - 0.05),
        });
      }
      const french = column === 'balcony' && (k > 0 || floors[0] > 3);
      if (french) hole.v0 = floors[k] + 0.12;
      holes.push(hole);
      windows.push({ hole, bay, column, french });
    }
    useWall(work);
    if (level !== LEVEL.far) pierceWall(walls, [0, wall.length], [floors[k], floors[k + 1]], holes, dress.wear);
    for (const { hole, bay, column, french } of windows) {
      const pick = ((dress.seed * 7) % 10) / 10,
        room = roomAt(work, wall, plan, k, bay);
      if (column === 'stair') room.kind = ROOM.stair;
      buildWindow(work, hole, room, { over: k + 2 === floors.length && over === 'hood' ? 'lintel' : over, sill: !french, pick });
      if (street && french) {
        const wide = Math.min(plan.bay - 0.1, hole.u1 - hole.u0 + 0.9),
          middle = (hole.u0 + hole.u1) / 2,
          kind = style.window.kind === 'tilt' ? 'glass' : 'iron';
        buildBalcony(work, [middle - wide / 2, middle + wide / 2], hole.v0 - 0.02, { kind, depth: kind === 'glass' ? 1.35 : 0.75 });
      } else if (dress.has.coolers && column === 'window' && chance(k, bay, wall.side * 8 + 4) < 0.22) buildCooler(work, hole);
    }
  }
  columns.forEach((column, bay) => column === 'oriel' && floors.length > 1 && buildOriel(work, wall, plan, bay));
  if (street && dress.has.fireStair && floors.length > 3 && wall.length > 6) {
    const bay = Math.min(count - 1, Math.floor(count / 2)),
      middle = bays[bay] + (count % 2 ? plan.bay / 2 : 0),
      half = Math.min(2.1, plan.bay * 0.95);
    if (columns[bay] !== 'oriel')
      buildFireStair(
        work,
        [middle - half, middle + half],
        floors.slice(0, -1).map(floor => floor + 0.1),
      );
  }
}

// Piers from the ground to the crown, windows and panels between them.
function piersAndWindows(work, wall, plan) {
  const { walls, style, dress, level } = work,
    { floors, bays, crown, bay: pitch, storey } = plan,
    count = bays.length - 1,
    brick = style.uses[0] === 'works',
    half = brick ? 0.34 : 0.3 + (dress.seed % 4) * 0.04,
    out = brick ? 0.18 : 0.32,
    foot = floors[0];
  for (let k = 0; k + 1 < floors.length; k++) {
    const holes = [],
      high = storey * style.window.height;
    for (let bay = 0; bay < count; bay++) {
      const inner = [bays[bay] + half + 0.06, bays[bay + 1] - half - 0.06],
        wide = (inner[1] - inner[0]) * Math.min(1, dress.share + 0.12),
        middle = (inner[0] + inner[1]) / 2;
      holes.push({ u0: middle - wide / 2, u1: middle + wide / 2, v0: floors[k] + storey - 0.45 - high, v1: floors[k] + storey - 0.45 });
    }
    useWall(work);
    if (level !== LEVEL.far) pierceWall(walls, [0, wall.length], [floors[k], floors[k + 1]], holes, dress.wear);
    holes.forEach((hole, bay) => {
      buildWindow(work, hole, roomAt(work, wall, plan, k, bay), { pick: 0.2 + bay * 0.01, sill: brick });
      if (brick || level === LEVEL.far || k === 0) return;
      useTrim(work);
      walls.slab(
        [hole.u0 + 0.05, hole.u1 - 0.05],
        [floors[k] - 0.3, hole.v0 - 0.12],
        [0, 0.07],
        level === LEVEL.near ? SIDE.noBack : SIDE.front,
      );
    });
  }
  useWall(work);
  bays.forEach((u, i) => {
    const [left, right] = [Math.max(0, u - half), Math.min(wall.length, u + half)],
      major = i % 2 === 0 || pitch > 3.2;
    if (right - left > 0.1)
      walls.slab([left, right], [foot, crown + (major && !brick ? 0.4 : 0)], [0, major ? out : out * 0.55], SIDE.noBack - SIDE.bottom);
  });
}

function bandsOfGlass(work, wall, plan) {
  const { walls, glass, dress, style, level } = work,
    { floors, bays, storey } = plan,
    end = bays[0],
    right = wall.length - end,
    high = storey * style.window.height,
    deep = style.window.reveal;
  for (let k = 0; k + 1 < floors.length; k++) {
    const v0 = floors[k] + (storey - high) * 0.66,
      v1 = v0 + high;
    if (level !== LEVEL.far) {
      useWall(work);
      pierceWall(walls, [0, wall.length], [floors[k], floors[k + 1]], [{ u0: end, u1: right, v0, v1 }], dress.wear * 0.7);
      walls.shade = 0.7;
      walls.recess([end, right], [v0, v1], [-deep - 0.04, 0]);
      walls.shade = 1;
      useTrim(work);
      walls.slab([end - 0.05, right + 0.05], [v0 - 0.07, v0], [-deep, 0.05], SIDE.front + SIDE.top + SIDE.bottom);
    }
    const every = 4,
      out = level === LEVEL.far ? 0.03 : -deep;
    for (let bay = 0; bay < bays.length - 1; bay += every) {
      const to = Math.min(bays.length - 1, bay + every),
        room = { ...roomAt(work, wall, plan, k, bay), kind: ROOM.office, width: plan.bay * every };
      addPane(glass, [bays[bay], bays[to]], [v0, v1], out, room);
    }
    if (level === LEVEL.far) continue;
    walls.use(dress.frame.surface, dress.frame.colour, dress.wear * 0.6, dress.seed);
    const sides = level === LEVEL.near ? SIDE.front + SIDE.left + SIDE.right : SIDE.front;
    for (const u of bays) walls.slab([u - 0.035, u + 0.035], [v0, v1], [-deep, -deep + 0.07], sides);
    if (level === LEVEL.near) walls.slab([end, right], [v1 - 0.06, v1], [-deep, -deep + 0.06], SIDE.front + SIDE.bottom);
  }
}

function glassAllOver(work, wall, plan) {
  const { walls, glass, dress, level, chance } = work,
    { floors, bays, crown, storey } = plan,
    foot = floors[0],
    room = {
      kind: ROOM.curtain,
      u: 0,
      v: foot,
      width: plan.bay * 2,
      height: storey,
      seed: dress.seed,
      colour: dress.wall.colour.map(n => n * 0.45),
    };
  addPane(glass, [0, wall.length], [foot, crown], 0, room);
  if (level === LEVEL.far) return;
  const near = level === LEVEL.near,
    fins = dress.seed % 3,
    deep = fins === 0 ? 0.28 : 0.09,
    { frame, wear, seed } = dress;
  walls.use(SURFACE.metal, frame.colour, wear * 0.5, seed);
  if (near || fins === 0) {
    const step = near ? 1 : 2;
    for (let i = 0; i < bays.length; i += step) {
      const u = Math.min(wall.length - 0.03, Math.max(0.03, bays[i]));
      walls.slab([u - 0.03, u + 0.03], [foot, crown], [0, deep], SIDE.front + SIDE.left + SIDE.right);
    }
  }
  floors.forEach((floor, k) => {
    walls.slab(
      [0, wall.length],
      [floor - 0.04, floor + 0.04],
      [0, fins === 1 ? 0.22 : 0.07],
      near ? SIDE.front + SIDE.top + SIDE.bottom : SIDE.front,
    );
    // here and there a pane stands open
    if (!near || k + 1 === floors.length) return;
    for (let bay = 0; bay < bays.length - 1; bay++) {
      if (chance(k, bay, wall.side * 8 + 5) > 0.012) continue;
      const [u0, u1] = [bays[bay] + 0.05, bays[bay + 1] - 0.05],
        [v0, v1] = [floor + 0.9, floor + storey * 0.62];
      walls.face([
        [u0, v0, 0.34],
        [u1, v0, 0.34],
        [u0, v1, 0.03],
        [u1, v1, 0.03],
      ]);
    }
  });
}

function latticeOfConcrete(work, wall, plan) {
  const { walls, style, level, dress } = work,
    { floors, bays, storey, crown } = plan,
    half = 0.17,
    deep = style.window.reveal,
    sides = level === LEVEL.far ? SIDE.front : SIDE.noBack;
  for (let k = 0; k + 1 < floors.length; k++) {
    for (let bay = 0; bay < bays.length - 1; bay++) {
      const hole = { u0: bays[bay] + half, u1: bays[bay + 1] - half, v0: floors[k] + 0.75, v1: floors[k] + storey - 0.3 },
        room = { ...roomAt(work, wall, plan, k, bay), kind: ROOM.office };
      useWall(work);
      walls.shade = 0.75;
      if (level !== LEVEL.far) walls.panel(hole.u0, floors[k], hole.u1, hole.v0);
      walls.shade = 1;
      buildWindow(work, hole, room, { reveal: 0.06, sill: false, pick: 0.7 });
    }
    useWall(work);
    if (level !== LEVEL.far)
      walls.slab([0, wall.length], [floors[k + 1] - 0.3, floors[k + 1]], [0, deep], sides - (sides & SIDE.left) - (sides & SIDE.right));
  }
  useWall(work);
  bays.forEach((u, i) => {
    const [left, right] = [i ? u - half : 0, i === bays.length - 1 ? wall.length : u + half];
    if (level === LEVEL.far) return;
    walls.slab([left, right], [floors[0], crown], [0, deep + 0.05 * (dress.seed % 2)], SIDE.front + SIDE.left + SIDE.right);
  });
}

function buildCrown(work, wall, plan) {
  const { walls, style, dress, level } = work,
    { length, top } = wall,
    { crown } = plan,
    near = level === LEVEL.near,
    sides = SIDE.noBack;
  useWall(work);
  walls.panel(0, crown, length, top);
  useTrim(work);
  if (wall.role === 'court' || style.top === 'coping') {
    walls.slab([0, length], [top - 0.09, top], [0, 0.07], sides);
    if (wall.role === 'street' && level !== LEVEL.far) walls.slab([0, length], [crown + 0.05, crown + 0.2], [0, 0.06], sides);
    return;
  }
  if (style.top === 'cap') {
    walls.slab([0, length], [top - 0.32, top], [0, 0.1], sides);
    return;
  }
  const heavy = style.top === 'heavy',
    out = heavy ? 0.55 : 0.32;
  walls.slab([0, length], [top - 0.2, top], [0, out], sides);
  walls.slab([0, length], [top - 0.42, top - 0.2], [0, out * 0.62], sides);
  if (level === LEVEL.far) return;
  walls.slab([0, length], [crown, crown + 0.16], [0, 0.1], sides);
  if (!near || !heavy) return;
  const apart = 0.62 + (dress.seed % 5) * 0.11,
    count = Math.max(2, Math.round(length / apart));
  for (let i = 0; i <= count; i++) {
    const u = 0.1 + ((length - 0.36) * i) / count;
    walls.slab([u, u + 0.16], [crown + 0.3, top - 0.42], [0, out * 0.5], sides);
  }
}

// A wall nobody was to see: bare, but for a pipe or two and what was mended.
function blankWall(work, wall) {
  useWall(work);
  work.walls.panel(0, wall.foot, wall.length, wall.top);
  hangOnBlank(work, wall);
}

const FRONTS = { openings: windowsInWall, frame: piersAndWindows, strips: bandsOfGlass, curtain: glassAllOver, grid: latticeOfConcrete };

/**
 * Builds one wall of a house from its first floor to its top. What stands under the first floor is `city-ground-floor.js`'s.
 *
 * @param {import('./city-window.js').HouseWork} work The house.
 * @param {HouseWall} wall The wall.
 * @returns {ReturnType<typeof divideFront>} How it was divided.
 */
export function buildFront(work, wall) {
  const { walls, glass, style, level } = work,
    plan = divideFront(work, wall);
  walls.place(wall.frame, wall.view);
  glass.place(wall.frame, wall.view);
  if (wall.role === 'party') {
    blankWall(work, wall);
    return plan;
  }
  const { floors, crown } = plan;
  if (level === LEVEL.far) {
    if (style.front !== 'curtain') {
      useWall(work);
      walls.panel(0, floors[0], wall.length, crown);
    }
  } else {
    walls.use(SURFACE.paint, DARK, 0, 0);
    walls.panel(0, floors[0], wall.length, crown, style.front === 'curtain' ? -0.05 : -style.window.reveal - BACKING);
  }
  FRONTS[style.front](work, wall, plan);
  buildCrown(work, wall, plan);
  if (style.front !== 'curtain') hangOnFront(work, wall, plan);
  if (wall.role === 'street' && wall.foot === 0 && level !== LEVEL.far && style.front !== 'curtain') {
    useTrim(work);
    walls.slab([0, wall.length], [floors[0] - 0.22, floors[0]], [0, 0.12], SIDE.noBack);
  }
  return plan;
}
