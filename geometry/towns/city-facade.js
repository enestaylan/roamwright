/**
 * The fronts of the houses of a town of today above their lowest storey: windows in a wall, piers with windows between, bands of
 * glass, glass all over or a lattice of concrete, with the courses, cornices, balconies and bays that go with each. The same place on
 * a front has the same window at every level of detail. Worker-safe.
 *
 * @level part
 * @module
 */

import { ROOM, SIDE, SURFACE } from '../builder/city-surface.js';

import { hangOnBlank, hangOnFront } from './city-wall-things.js';
import { wallFoot } from './city-footing.js';
import { CURTAIN_DARK, farCurtain, farFront } from './city-far-front.js';
import { LEVEL, SILL_LIES, addPane, buildWindow } from './city-window.js';
import { windowsInWall } from './city-facade-windows.js';
import { pierceWall, roomAt, useTrim, useWall } from './city-walling.js';

/** How high each way of ending a wall is, metres: what stands over the last storey's ceiling. */
export const CROWN_HEIGHT = Object.freeze({ heavy: 1.25, plain: 0.8, coping: 1.05, cap: 0.7, flush: 0 });
const BACKING = 0.16; // metres behind the panes, a dark wall that closes the hair's breadth between faces
const DARK = [0.03, 0.03, 0.032];

/**
 * One wall of a house, or of a part of it that steps back.
 * @typedef {object} HouseWall
 * @property {object} frame Its frame (`wallFrame`, city-surface.js), its foot at the house's.
 * @property {number} length Metres.
 * @property {number} foot The height it begins at over the house's foot; more than 0 where the house steps back.
 * @property {number} top The height it ends at.
 * @property {{ gap: number, rise: number }} view What stands opposite (`skyShare`).
 * @property {'street' | 'court' | 'party' | 'blind'} role What it looks at; `blind` is a street's with no windows over its lowest storey.
 * @property {number} side Its number among the house's walls.
 * @property {number[]} [falls] How high the ground lies along it over the house's foot, evenly spread from left to right; level if not given.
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
    pierceWall(walls, [0, wall.length], [floors[k], floors[k + 1]], holes, dress.wear);
    holes.forEach((hole, bay) => {
      buildWindow(work, hole, roomAt(work, wall, plan, k, bay), { pick: 0.2 + bay * 0.01, sill: brick });
      if (brick || k === 0) return;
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
    useWall(work);
    pierceWall(walls, [0, wall.length], [floors[k], floors[k + 1]], [{ u0: end, u1: right, v0, v1 }], dress.wear * 0.7);
    walls.shade = 0.7;
    walls.recess([end, right], [v0, v1], [-deep - 0.04, 0]);
    walls.shade = 1;
    useTrim(work);
    walls.slab([end - 0.05, right + 0.05], [v0 - 0.07, v0 + SILL_LIES], [-deep, 0.05], SIDE.front + SIDE.top + SIDE.bottom);
    const every = 4;
    for (let bay = 0; bay < bays.length - 1; bay += every) {
      const to = Math.min(bays.length - 1, bay + every),
        room = { ...roomAt(work, wall, plan, k, bay), kind: ROOM.office, width: plan.bay * every };
      addPane(glass, [bays[bay], bays[to]], [v0, v1], -deep, room);
    }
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
      colour: dress.wall.colour.map(n => n * CURTAIN_DARK),
    };
  if (level === LEVEL.far) return farCurtain(work, wall, plan);
  addPane(glass, [0, wall.length], [foot, crown], 0, room);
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
  const { walls, style, dress } = work,
    { floors, bays, storey, crown } = plan,
    half = 0.17,
    deep = style.window.reveal,
    sides = SIDE.noBack;
  for (let k = 0; k + 1 < floors.length; k++) {
    for (let bay = 0; bay < bays.length - 1; bay++) {
      const hole = { u0: bays[bay] + half, u1: bays[bay + 1] - half, v0: floors[k] + 0.75, v1: floors[k] + storey - 0.3 },
        room = { ...roomAt(work, wall, plan, k, bay), kind: ROOM.office };
      useWall(work);
      walls.shade = 0.75;
      walls.panel(hole.u0, floors[k], hole.u1, hole.v0);
      walls.shade = 1;
      buildWindow(work, hole, room, { reveal: 0.06, sill: false, pick: 0.7 });
    }
    useWall(work);
    walls.slab([0, wall.length], [floors[k + 1] - 0.3, floors[k + 1]], [0, deep], sides - (sides & SIDE.left) - (sides & SIDE.right));
  }
  useWall(work);
  bays.forEach((u, i) => {
    const [left, right] = [i ? u - half : 0, i === bays.length - 1 ? wall.length : u + half];
    walls.slab([left, right], [floors[0], crown], [0, deep + 0.05 * (dress.seed % 2)], SIDE.front + SIDE.left + SIDE.right);
  });
}

function buildCrown(work, wall, plan) {
  const { walls, style, dress, level } = work,
    { length, top } = wall,
    { crown } = plan,
    near = level === LEVEL.near,
    sides = level === LEVEL.far ? SIDE.front + SIDE.top : SIDE.noBack;
  if (style.top === 'flush') return; // the next part goes on from here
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
  work.walls.panel(0, wall.foot || wallFoot(wall), wall.length, wall.top);
  hangOnBlank(work, wall);
}

// A storey of machines: slats before the dark, in fields between posts.
function louvredStorey(work, wall, { floors, crown }) {
  const { walls, dress, level } = work,
    foot = floors[0],
    dull = dress.frame.colour.map((n, i) => n * 0.45 + dress.wall.colour[i] * 0.2),
    far = level === LEVEL.far;
  walls.use(SURFACE.metal, far ? dull.map(n => n * 0.7) : DARK, 0.5, dress.seed);
  walls.panel(0, foot, wall.length, crown, far ? 0 : -0.2);
  if (far) return;
  const rows = Math.round((crown - foot) / (level === LEVEL.near ? 0.24 : 0.8)),
    step = (crown - foot) / rows,
    posts = Math.max(1, Math.round(wall.length / 3.2));
  walls.use(SURFACE.metal, dull, 0.4, dress.seed);
  for (let i = 0; i < rows; i++)
    walls.face([
      [0, foot + step * i, 0],
      [wall.length, foot + step * i, 0],
      [0, foot + step * (i + 0.8), -0.12],
      [wall.length, foot + step * (i + 0.8), -0.12],
    ]);
  for (let i = 0; i <= posts; i++) {
    const u = Math.min(wall.length - 0.12, (wall.length * i) / posts);
    walls.slab([u, u + 0.12], [foot, crown], [-0.2, 0.05], SIDE.front + SIDE.left + SIDE.right);
  }
}

const FRONTS = {
  ...{ openings: windowsInWall, frame: piersAndWindows, strips: bandsOfGlass },
  ...{ curtain: glassAllOver, grid: latticeOfConcrete, louvres: louvredStorey },
};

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
  if (wall.role === 'blind') {
    useWall(work);
    walls.panel(0, plan.floors[0], wall.length, plan.crown);
    buildCrown(work, wall, plan);
    return plan;
  }
  const { floors, crown } = plan;
  if (level !== LEVEL.far) {
    walls.use(SURFACE.paint, DARK, 0, 0);
    walls.panel(0, floors[0], wall.length, crown, style.front === 'curtain' ? -0.05 : -style.window.reveal - BACKING);
  }
  const own = style.front === 'curtain' || style.front === 'louvres'; // these have a plain form of their own
  if (level === LEVEL.far && !own) farFront(work, wall, plan);
  if (level !== LEVEL.far || own || style.front === 'openings') FRONTS[style.front](work, wall, plan);
  buildCrown(work, wall, plan);
  if (!own) hangOnFront(work, wall, plan);
  if (wall.role === 'street' && wall.foot === 0 && level !== LEVEL.far && style.front !== 'curtain') {
    useTrim(work);
    walls.slab([0, wall.length], [floors[0] - 0.22, floors[0] + SILL_LIES], [0, 0.12], SIDE.noBack);
  }
  return plan;
}
