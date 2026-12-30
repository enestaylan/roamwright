/**
 * A front of windows in a wall of a town of today: which column has balconies, which a bay or a loggia, what stands over the windows of
 * each storey, and the stones, bands and flat piers laid on the wall between them. Worker-safe.
 *
 * @level part
 * @module
 */

import { ROOM, SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { buildFireStair } from './city-attachments.js';
import { buildAirUnit, buildBalcony, placeBalconies } from './city-balconies.js';
import { buildBay, placeBays } from './city-bays.js';
import { pierceWall, roomAt, standOut, useTrim, useWall } from './city-walling.js';
import { LEVEL, SILL_LIES, addPane, buildCooler, buildLeaves, buildWindow } from './city-window.js';

const NARROW = 1.3; // metres: a column of windows less broad has no balcony and no bay,
const BLIND = 0.75; // and one less broad than this no window either

// What each column of a front of windows is: `window`, `oriel` where a bay stands over some storeys, `loggia`, `stair` with small panes
// between the floors, or `glazed`, a stair behind glass from the first floor to the top.
function columnsOf(work, wall, count, bays) {
  const { dress, chance } = work,
    { has } = dress,
    salt = wall.side * 8 + 3,
    columns = new Array(count).fill('window');
  if (wall.role === 'court') {
    if (count > 3) columns[Math.floor(chance(0, 0, salt) * count)] = 'stair';
    return columns;
  }
  for (const { first, windows } of bays) columns.fill('oriel', first, first + windows);
  if (has.loggias) {
    const step = 1 + (dress.seed % 3);
    for (let i = dress.seed % step; i < count; i += step) if (columns[i] === 'window') columns[i] = 'loggia';
  }
  if (has.glazedStair && count > 2) {
    // between two windows, as near the middle as no bay stands
    const free = columns.map((column, i) => (column === 'window' ? i : -1)).filter(i => i > 0 && i < count - 1);
    if (free.length)
      columns[free.reduce((best, i) => (Math.abs(i - (count - 1) / 2) < Math.abs(best - (count - 1) / 2) ? i : best))] = 'glazed';
  }
  if (has.loggias && count > 4) columns[Math.floor(count / 2)] = 'stair';
  return columns;
}

// What stands over the windows of a storey: as the style says for it, or as its make of window has it.
function crownOf({ style, dress }, street, storey, storeys) {
  if (!street) return 'none';
  const told = style.walling?.over;
  if (told) return told[Math.min(storey, told.length - 1)];
  const { kind } = style.window,
    over = kind === 'sash' ? ['lintel', 'hood', 'lintel', 'surround'][dress.seed % 4] : kind === 'casement' ? 'surround' : 'none';
  return over === 'hood' && storey + 1 === storeys ? 'lintel' : over;
}

// Stones up the corners, a band at each floor and flat piers between the windows, where the style lays them on its walls.
function dressWall(work, wall, { floors, bays, crown }, standing) {
  const { walls, style, dress, level } = work,
    { quoins = 0, courses = 0 } = style.walling ?? {},
    { length } = wall,
    near = level === LEVEL.near;
  if (level === LEVEL.far) return;
  useTrim(work);
  if (courses)
    for (let k = 1; k + 1 < floors.length; k++) {
      // it ends where a bay stands
      let left = 0;
      for (const { first, windows, from, to } of standing) {
        if (k < from || k > to) continue;
        walls.slab([left, bays[first] + 0.1], [floors[k] - courses, floors[k]], [0, 0.07], SIDE.noBack);
        left = bays[first + windows] - 0.1;
      }
      walls.slab([left, length], [floors[k] - courses, floors[k]], [0, 0.07], SIDE.noBack);
    }
  if (quoins && length > quoins * 4) {
    const count = Math.round((crown - floors[0]) / 0.36),
      high = (crown - floors[0]) / count;
    for (let i = 0; i < count; i++) {
      const v = floors[0] + high * i,
        long = i % 2 ? quoins * 0.62 : quoins;
      for (const across of [
        [0, long],
        [length - long, length],
      ])
        walls.slab(across, [v + 0.012, v + high - 0.012], [0, 0.045], near ? SIDE.noBack : SIDE.front);
    }
  }
  if (!dress.has.pilasters) return;
  const half = 0.15;
  for (let i = 1; i < bays.length - 1; i++) {
    if (standing.some(({ first, windows }) => i >= first && i <= first + windows)) continue;
    const u = bays[i];
    walls.slab([u - half, u + half], [floors[0], crown], [0, 0.06], SIDE.noBack);
    if (!near) continue;
    walls.slab([u - half - 0.05, u + half + 0.05], [crown - 0.34, crown - 0.04], [0, 0.12], SIDE.noBack);
    walls.slab([u - half - 0.04, u + half + 0.04], [floors[0], floors[0] + 0.3], [0, 0.1], SIDE.noBack);
  }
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

const LATTICE = { cell: 0.36, bar: 0.055, out: 0.2, colour: C(0xdcdad2), dark: C(0x2b2a28) }; // of cast blocks, metres

// The stair in the open air behind a lattice of pale cast blocks, from the first floor to the top.
function buildLatticeStair({ walls, dress, level }, { floors, bays }, bay) {
  const { cell, bar, out, colour, dark } = LATTICE,
    [u0, u1] = [bays[bay] + 0.3, bays[bay + 1] - 0.3],
    [foot, top] = [floors[0] + 0.1, floors.at(-1) - 0.25],
    many = size => Math.max(1, Math.round(size / (level === LEVEL.far ? cell * 3 : cell))),
    [across, up] = [many(u1 - u0), many(top - foot)],
    broad = level === LEVEL.far ? bar * 2.4 : bar,
    line = (from, to, i, count) => from + broad + ((to - from - broad * 2) * i) / count;
  walls.use(SURFACE.paint, dark, 0.3, dress.seed);
  walls.panel(u0, foot, u1, top, 0.02);
  walls.use(SURFACE.concrete, colour, dress.wear, dress.seed);
  for (const [left, right] of [[u0 - 0.12, u0], [u1, u1 + 0.12]]) walls.slab([left, right], [foot, top], [0, out + 0.04], SIDE.noBack); // prettier-ignore
  walls.slab([u0 - 0.12, u1 + 0.12], [top, top + 0.12], [0, out + 0.04], SIDE.noBack);
  const near = level === LEVEL.near;
  for (let i = 0; i <= across; i++) {
    const u = line(u0, u1, i, across);
    walls.slab([u - broad, u + broad], [foot, top], [near ? 0.03 : out, out], SIDE.front + (near ? SIDE.left + SIDE.right : 0));
  }
  for (let i = 0; i <= up; i++) {
    const v = line(foot, top, i, up);
    walls.slab([u0, u1], [v - broad, v + broad], [near ? 0.03 : out, out], SIDE.front + (near ? SIDE.top + SIDE.bottom : 0));
  }
}

// The stair behind one sheet of blue glass from the first floor to the top, in a frame of dark metal with a light band at each floor.
function buildGlazedStair({ walls, glass, dress, level }, wall, { floors, bays, bay: pitch, storey }, bay) {
  const [u0, u1] = [bays[bay] + 0.12, bays[bay + 1] - 0.12],
    [foot, top] = [floors[0] + 0.1, floors.at(-1) - 0.25],
    out = 0.1,
    room = { kind: ROOM.stair, u: u0, v: foot, width: pitch, height: storey, seed: dress.seed, colour: [0.16, 0.24, 0.36] };
  addPane(glass, [u0, u1], [foot, top], out, room);
  walls.use(dress.frame.surface, dress.frame.colour, dress.wear * 0.5, dress.seed);
  const rows = Math.max(1, Math.round((top - foot) / (storey / 2))),
    lights = level === LEVEL.far ? 1 : 3,
    bar = level === LEVEL.far ? 0.06 : 0.035,
    sides = level === LEVEL.near ? SIDE.noBack : SIDE.front;
  for (let i = 0; i <= lights; i++) {
    const u = u0 + ((u1 - u0) * i) / lights;
    walls.slab([u - bar, u + bar], [foot, top], [i % lights ? out : 0, out + 0.05], sides);
  }
  for (let i = 0; i <= rows; i += level === LEVEL.far ? 2 : 1) {
    const v = foot + ((top - foot) * i) / rows;
    walls.slab([u0, u1], [v - bar, v + bar], [out, out + 0.05], sides);
  }
}

function buildLoggia(work, wall, plan, storey, bay) {
  const { walls, glass, dress } = work,
    { floors, bays } = plan,
    hole = { u0: bays[bay] + 0.18, u1: bays[bay + 1] - 0.18, v0: floors[storey] + SILL_LIES, v1: floors[storey] + plan.storey - 0.3 },
    deep = 1.25;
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
    street = wall.role === 'street',
    narrow = plan.bay < NARROW,
    standing = street && !narrow ? placeBays(work, count, floors.length - 1) : [],
    columns = narrow ? new Array(count).fill('window') : columnsOf(work, wall, count, standing),
    inBay = (bay, k) => standing.some(({ first, windows, from, to }) => bay >= first && bay < first + windows && k >= from && k < to),
    onBay = (bay, k) => standing.some(({ first, windows, to }) => bay >= first && bay < first + windows && k === to),
    { arch = 0 } = (street && style.walling) || {},
    isFree = (k, bay) => columns[bay] === 'window' && (k > 0 || floors[0] > 3) && !onBay(bay, k),
    salt = wall.side * 8,
    places = { count, storeys: floors.length - 1, isFree, salt },
    balconies = street && !narrow && dress.has.balconies && !dress.has.loggias ? placeBalconies(work, places) : [],
    hasBalcony = (k, bay) => balconies.some(({ storey, first, windows }) => k === storey && bay >= first && bay < first + windows),
    isSplit = style.coolers === 'split';
  // from afar the windows are on one face with the wall (city-far-front.js)
  for (let k = 0; k + 1 < floors.length && level !== LEVEL.far; k++) {
    const holes = [],
      windows = [];
    for (let bay = 0; bay < count && plan.bay >= BLIND; bay++) {
      const column = columns[bay];
      if ((column === 'oriel' && inBay(bay, k)) || column === 'glazed') continue;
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
      const french = hasBalcony(k, bay) || onBay(bay, k);
      if (french) hole.v0 = floors[k] + 0.12;
      holes.push(hole);
      windows.push({ hole, bay, column, french });
    }
    useWall(work);
    pierceWall(walls, [0, wall.length], [floors[k], floors[k + 1]], holes, dress.wear);
    const over = crownOf(work, street, k, floors.length - 1);
    for (const { hole, bay, column, french } of windows) {
      const pick = ((dress.seed * 7) % 10) / 10,
        room = roomAt(work, wall, plan, k, bay);
      if (column === 'stair') room.kind = ROOM.stair;
      buildWindow(work, hole, room, { over, arch: column === 'stair' ? 0 : arch, sill: !french, pick });
      if (dress.shutter && street && column === 'window' && !french) buildLeaves(work, hole, (plan.bay - hole.u1 + hole.u0) / 2);
      if (!dress.has.coolers || column !== 'window' || french) continue;
      const luck = chance(k, bay, salt + 4);
      if (!isSplit && luck < 0.22) buildCooler(work, hole);
      // one of two halves hangs beside a window, over the floor below
      else if (isSplit && luck < 0.3 && plan.bay > 1.5 && !onBay(bay, k)) buildAirUnit(work, [(hole.u0 + hole.u1) / 2, hole.v0 - 0.74]);
    }
    for (const { storey: at, first, windows: many, kind, depth, foot, things } of balconies) {
      if (at !== k) continue;
      const [left, right] = [windowHole(work, wall, plan, k, first), windowHole(work, wall, plan, k, first + many - 1)],
        half = Math.min(plan.bay - 0.1, left.u1 - left.u0 + 0.9) / 2,
        across = [(left.u0 + left.u1) / 2 - half, (right.u0 + right.u1) / 2 + half];
      buildBalcony(work, across, floors[k] + 0.1, { kind, depth, foot, things });
    }
  }
  if (level === LEVEL.far && style.balconies?.afar)
    for (const { storey: k, first, windows: many, kind, depth } of balconies) {
      const { u0 } = windowHole(work, wall, plan, k, first),
        { u1 } = windowHole(work, wall, plan, k, first + many - 1);
      buildBalcony(work, [u0 - 0.45, u1 + 0.45], floors[k] + 0.1, { kind, depth });
    }
  columns.forEach((column, bay) => {
    if (column !== 'glazed') return;
    if (style.stair === 'lattice') buildLatticeStair(work, plan, bay);
    else buildGlazedStair(work, wall, plan, bay);
  });
  for (const bay of standing) buildBay(work, wall, plan, bay);
  if (street) dressWall(work, wall, plan, standing);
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
