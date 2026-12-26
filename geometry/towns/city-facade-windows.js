/**
 * Windows in a wall of a town of today: the wall pierced for them, the rooms behind, bays that stand out and loggias that stand back.
 *
 * @level part
 * @module
 */

import { ROOM, SIDE } from '../builder/city-surface.js';
import { buildBalcony, buildFireStair } from './city-attachments.js';
import { LEVEL, addPane, buildCooler, buildWindow } from './city-window.js';

const CURTAINS = [
  [0.72, 0.69, 0.62],
  [0.62, 0.6, 0.56],
  [0.5, 0.42, 0.3],
  [0.35, 0.4, 0.44],
  [0.55, 0.3, 0.24],
  [0.3, 0.36, 0.28],
];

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

/**
 * Goes on with the material, the colour and the wear of the house's wall.
 *
 * @param {{ walls: import('../builder/city-surface.js').CityFaces, dress: object }} work The faces that are drawn, and how the house is dressed.
 */
export const useWall = ({ walls, dress }) => walls.use(dress.wall.surface, dress.wall.colour, dress.wear, dress.seed);
/**
 * Goes on with those of the house's trim.
 *
 * @param {{ walls: import('../builder/city-surface.js').CityFaces, dress: object }} work The faces that are drawn, and how the house is dressed.
 */
export const useTrim = ({ walls, dress }) => walls.use(dress.trim.surface, dress.trim.colour, dress.wear, dress.seed);

/**
 * The room behind a place on a front, and what hangs in its window.
 *
 * @param {object} work The house that is built: its `style`, its `dress`, its draws by `chance`.
 * @param {import('./city-facade.js').HouseWall} wall The front. @param {object} plan How it is divided (`divideFront`).
 * @param {number} storey Which row, from below. @param {number} bay Which window of it, from the left.
 * @returns {object} The room, as the glass takes it.
 */
export function roomAt(work, wall, plan, storey, bay) {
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

/**
 * A front of windows in a wall, with the balconies, bays and loggias its style has.
 *
 * @param {object} work The house that is built. @param {import('./city-facade.js').HouseWall} wall The front.
 * @param {object} plan How it is divided (`divideFront`).
 * @param {number[]} plan.floors The height of each floor and of the top, metres.
 */
export function windowsInWall(work, wall, plan) {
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
