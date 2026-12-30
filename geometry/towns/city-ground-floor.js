/**
 * The lowest storey of a house in a town of today: the shops (`city-shops.js`), front doors with their steps, the glass
 * halls of offices, and the gates of stores. Worker-safe.
 *
 * @level part
 * @module
 */

import { ROOM, SIDE, SURFACE, wearPart } from '../builder/city-surface.js';
import { HALL_SHADES, buildDoorLeaf } from './city-doors.js';
import { pierceWall } from './city-walling.js';
import { buildBase, climbTo, groundOver, pierceStrips, stripsUnder, wallFoot, windowsUnder } from './city-footing.js';
import { buildShopFronts } from './city-shops.js';
import { LEVEL, addPane, frontSides, buildWindow } from './city-window.js';

const PLAIN_DOOR = { width: 1.05, height: 2.25 }; // metres
const CLIMB = 1.1; // metres of steps up to a front door at most: where the street lies lower, the door goes down to it
const LEAF = { high: 0.62, gap: 0.018 }; // metres: a sheet of a loading door, and the seam under it

// The wall between a front's floor and ground that falls away from it, with the windows that find room there. `bays`: the left and right of
// the window over each bay, null where there is a door; `doors`: the holes that may reach down into it.
function buildCellar(work, wall, { bays, doors, pitch, kind }) {
  const { walls, dress, level } = work,
    foot = wallFoot(wall),
    holes = bays.flatMap((across, bay) =>
      across ? windowsUnder(across, 0, groundOver(wall, across).high).map(hole => ({ ...hole, bay })) : [],
    );
  if (!wall.falls || foot === 0) return;
  wearPart(work, 'trim');
  if (level === LEVEL.far) walls.panel(0, foot, wall.length, 0);
  else pierceStrips(walls, [0, wall.length], stripsUnder(foot, 0), [...holes, ...doors], dress.wear);
  for (const hole of holes)
    buildWindow(work, hole, {
      kind,
      u: pitch * hole.bay,
      v: hole.v1 - 2.5,
      width: pitch,
      height: 2.95,
      seed: (dress.seed * 5 + hole.bay * 31 + hole.row * 7) & 255,
      colour: HALL_SHADES[(hole.bay + hole.row) % 4],
    });
}

// A front door between windows, for a house of homes.
function homeFront(work, wall, top) {
  const { walls, dress, style, level } = work,
    { length } = wall,
    raised = length < 9 ? 0.34 + (dress.seed % 4) * 0.17 : 0.17,
    bays = Math.max(2, Math.round(length / ((style.bay[0] + style.bay[1]) / 2))),
    pitch = length / bays,
    doorBay = length < 9 ? (dress.seed % 2 ? 0 : bays - 1) : Math.floor(bays / 2),
    holes = [];
  let sill = raised; // the door's
  for (let bay = 0; bay < bays; bay++) {
    const middle = pitch * (bay + 0.5),
      door = bay === doorBay,
      half = door ? Math.min(PLAIN_DOOR.width / 2 + (length > 9 ? 0.35 : 0), pitch * 0.42) : pitch * dress.share * 0.5;
    if (door) {
      const ground = groundOver(wall, [middle - half, middle + half]).high;
      sill = raised - ground > CLIMB ? ground + 0.17 : raised;
    }
    holes.push({
      u0: middle - half,
      u1: middle + half,
      v0: door ? sill : raised + 0.85,
      v1: Math.min(top - 0.45, door ? sill + 2.75 : raised + 2.55),
      door,
      bay,
    });
  }
  buildCellar(work, wall, { bays: holes.map(({ u0, u1, door }) => (door ? null : [u0, u1])), doors: holes, pitch, kind: ROOM.home });
  wearPart(work, 'wall');
  if (level === LEVEL.far) walls.panel(0, 0, length, top);
  else pierceStrips(walls, [0, length], [0, top], holes, dress.wear);
  for (const hole of holes) {
    if (hole.door) {
      if (level !== LEVEL.far) {
        wearPart(work, 'trim');
        walls.recess([hole.u0, hole.u1], [hole.v0, hole.v1], [-0.35, 0]);
        buildDoorLeaf(work, hole, -0.3);
        wearPart(work, 'trim');
        const broad = 0.2;
        walls.slab([hole.u0 - broad, hole.u0], [sill, hole.v1 + 0.1], [0, 0.09], frontSides(level));
        walls.slab([hole.u1, hole.u1 + broad], [sill, hole.v1 + 0.1], [0, 0.09], frontSides(level));
        walls.slab([hole.u0 - broad - 0.1, hole.u1 + broad + 0.1], [hole.v1 + 0.1, hole.v1 + 0.32], [0, 0.3], SIDE.noBack);
        climbTo(work, wall, [hole.u0 - 0.15, hole.u1 + 0.15], sill);
      } else {
        wearPart(work, 'door');
        walls.panel(hole.u0, wall.falls ? sill : 0, hole.u1, hole.v1, 0.02);
      }
      continue;
    }
    const room = {
      kind: ROOM.home,
      u: pitch * hole.bay,
      v: raised,
      width: pitch,
      height: 2.95,
      seed: (dress.seed * 3 + hole.bay * 41) & 255,
      colour: HALL_SHADES[hole.bay % 4],
    };
    buildWindow(work, hole, room, { over: 'lintel', pick: 0.8 });
    if (level === LEVEL.near && dress.seed % 5 < 2) {
      wearPart(work, 'iron');
      for (let u = hole.u0 + 0.1; u < hole.u1; u += 0.13)
        walls.slab([u - 0.008, u + 0.008], [hole.v0 + 0.02, hole.v1 - 0.02], [0.03, 0.045], SIDE.front + SIDE.left + SIDE.right);
    }
  }
  wearPart(work, 'trim');
  if (level !== LEVEL.far) {
    const door = holes[doorBay];
    walls.slab([0, door.u0 - 0.2], [0, 0.5], [0, 0.06], SIDE.noBack);
    walls.slab([door.u1 + 0.2, length], [0, 0.5], [0, 0.06], SIDE.noBack);
  }
}

function lobbyFront(work, wall, top) {
  const { walls, glass, dress, level } = work,
    { length } = wall,
    count = Math.max(1, Math.round(length / 5.2)),
    pitch = length / count,
    half = 0.32,
    high = top - 0.75,
    doors = Math.floor(count / 2),
    room = {
      kind: ROOM.lobby,
      u: 0,
      v: 0,
      width: Math.min(24, pitch * 2),
      height: Math.min(9, top),
      seed: dress.seed,
      colour: HALL_SHADES[2],
    };
  buildBase(work, wall, [0, length], 0, 0.06);
  wearPart(work, 'wall');
  if (level === LEVEL.far) {
    walls.panel(0, 0, length, top);
    for (let i = 0; i < count; i++) addPane(glass, [pitch * i + half, pitch * (i + 1) - half], [0, high], 0.02, room);
    return;
  }
  // on a street the band over it (`buildFront`) hides its upper edge: where they end at a corner only one of them is seen
  walls.slab([0, length], [high, wall.role === 'street' ? top - 0.21 : top], [-0.4, 0.06], SIDE.noBack);
  for (let i = 0; i <= count; i++) {
    const [u0, u1] = [Math.max(0, pitch * i - half), Math.min(length, pitch * i + half)];
    walls.slab([u0, u1], [0, high], [-0.4, 0.06], SIDE.noBack);
  }
  for (let i = 0; i < count; i++) {
    const [u0, u1] = [pitch * i + half, pitch * (i + 1) - half];
    addPane(glass, [u0, u1], [0.12, high], -0.3, room);
    wearPart(work, 'frame');
    walls.slab([u0, u1], [0, 0.14], [-0.4, -0.22], SIDE.front + SIDE.top);
    walls.slab([u0, u1], [2.75, 2.85], [-0.4, -0.22], SIDE.front + SIDE.top + SIDE.bottom);
    const lights = i === doors ? 4 : 3;
    for (let k = 1; k < lights; k++) {
      const u = u0 + ((u1 - u0) * k) / lights;
      walls.slab([u - 0.035, u + 0.035], [0.1, high], [-0.36, -0.22], SIDE.front + SIDE.left + SIDE.right);
    }
    if (i !== doors) continue;
    for (let k = 0; k < lights; k++) {
      const u = u0 + ((u1 - u0) * (k + 0.5)) / lights;
      walls.slab([u + (k % 2 ? -0.32 : 0.28), u + (k % 2 ? -0.28 : 0.32)], [0.8, 1.7], [-0.22, -0.14], SIDE.noBack);
    }
    wearPart(work, 'trim');
    walls.slab([u0 - 0.6, u1 + 0.6], [3.05, 3.3], [-0.3, 2.1], SIDE.noBack);
    walls.use(SURFACE.lamp, [1, 0.86, 0.66], 0, dress.seed);
    for (let k = 0; k < 3; k++) {
      const u = u0 + ((u1 - u0) * (k + 0.5)) / 3;
      walls.slab([u - 0.09, u + 0.09], [3.045, 3.06], [0.9, 1.08], SIDE.bottom);
    }
    climbTo(work, wall, [u0, u1], 0);
  }
}

// The door of a loading bay: sheets with pressed ribs that hang one from the other, so that rust begins under each seam, a rail either side
// for them to run in, and a bar at the foot.
function buildLeaves(walls, { u0, u1, v0, v1 }) {
  const count = Math.max(1, Math.round((v1 - v0 - 0.12) / LEAF.high)),
    high = (v1 - v0 - 0.12) / count;
  for (let i = 0; i < count; i++) {
    const foot = v0 + 0.12 + high * i,
      top = foot + high;
    walls.drip = i === count - 1 ? 0.9 : 0.75;
    walls.panel(u0, foot + LEAF.gap, u1, top, -0.28);
    walls.drip = 0;
    walls.shade = 0.25;
    walls.panel(u0, foot - LEAF.gap, u1, foot + LEAF.gap * 2, -0.285);
    walls.shade = 0.8;
    for (const share of [0.3, 0.7]) {
      const v = foot + high * share;
      walls.slab([u0, u1], [v, v + 0.035], [-0.28, -0.255], SIDE.front + SIDE.top + SIDE.bottom);
    }
  }
  walls.slab([u0, u1], [v0, v0 + 0.12], [-0.3, -0.25], SIDE.front + SIDE.top);
  for (const [from, to] of [
    [u0, u0 + 0.07],
    [u1 - 0.07, u1],
  ])
    walls.slab([from, to], [v0, v1], [-0.3, -0.2], SIDE.front + SIDE.left + SIDE.right);
}

function dockFront(work, wall, top) {
  const { walls, dress, level, chance } = work,
    { length } = wall,
    count = Math.max(1, Math.round(length / 4.4)),
    pitch = length / count,
    holes = Array.from({ length: count }, (_, i) => {
      const door = i === dress.seed % count && count > 1,
        half = door ? 0.6 : Math.min(1.75, pitch * 0.42);
      return { u0: pitch * (i + 0.5) - half, u1: pitch * (i + 0.5) + half, v0: 0.02, v1: door ? 2.7 : top - 0.95, door };
    });
  buildBase(work, wall, [0, length], 0, 0.06);
  wearPart(work, 'wall');
  if (level === LEVEL.far) walls.panel(0, 0, length, top);
  else pierceWall(walls, [0, length], [0, top], holes);
  holes.forEach((hole, i) => {
    const { u0, u1, v0, v1 } = hole;
    if (level === LEVEL.far) {
      wearPart(work, 'door');
      walls.panel(u0, v0, u1, v1, 0.02);
      return;
    }
    walls.shade = 0.6;
    walls.recess([u0, u1], [v0, v1], [-0.35, 0]);
    walls.shade = 0.8;
    if (hole.door) {
      buildDoorLeaf(work, hole, -0.3);
      climbTo(work, wall, [u0 - 0.1, u1 + 0.1], 0);
    } else {
      const colour = chance(i, 0, 70) < 0.5 ? dress.door.colour : [0.36, 0.37, 0.35];
      walls.use(SURFACE.metal, colour, 0.3 + dress.wear * 0.4, dress.seed + i);
      if (level === LEVEL.near) buildLeaves(walls, hole);
      else walls.panel(u0, v0, u1, v1, -0.28);
    }
    walls.shade = 1;
    wearPart(work, 'trim');
    walls.slab([u0 - 0.2, u1 + 0.2], [v1, v1 + 0.34], [0, 0.06], frontSides(level));
    wearPart(work, 'iron');
    if (level === LEVEL.near && !hole.door)
      for (const u of [u0 - 0.12, u1 + 0.12]) walls.drum([u, 0, 0.16], 0.9, [0.08, 0.08], { sides: 6 });
  });
}

// The side towards the yard: a door, small windows, nothing for show. Where the yard lies higher the windows go up with it, and are left out
// where there is no room; where it lies lower the door goes down to it.
function courtFront(work, wall, top) {
  const { walls, dress, level } = work,
    count = Math.max(1, Math.round(wall.length / 3.4)),
    pitch = wall.length / count,
    holes = [];
  for (let bay = 0; bay < count; bay++) {
    const [u0, u1] = [pitch * (bay + 0.5) - 0.5, pitch * (bay + 0.5) + 0.5],
      ground = groundOver(wall, [u0, u1]).high,
      v0 = bay ? Math.max(1.25, ground + 0.5) : ground + 0.1,
      v1 = Math.min(top - 0.5, bay ? v0 + 1.25 : v0 + 2.4);
    if (v1 - v0 > (bay ? 0.5 : 2)) holes.push({ u0, u1, v0, v1, bay });
  }
  buildCellar(work, wall, {
    bays: Array.from({ length: count }, (_, bay) => (bay ? [pitch * (bay + 0.5) - 0.5, pitch * (bay + 0.5) + 0.5] : null)),
    doors: holes,
    pitch,
    kind: ROOM.store,
  });
  wearPart(work, 'wall');
  if (level === LEVEL.far) walls.panel(0, 0, wall.length, top);
  else pierceStrips(walls, [0, wall.length], [0, top], holes, dress.wear);
  for (const hole of holes) {
    const { u0, u1, v0, v1, bay } = hole;
    if (bay)
      buildWindow(work, hole, {
        kind: ROOM.store,
        u: pitch * bay,
        v: v0 - 1.25,
        width: pitch,
        height: Math.min(4, top),
        seed: (dress.seed + bay * 29) & 255,
        colour: HALL_SHADES[1],
      });
    else if (level !== LEVEL.far) {
      walls.recess([u0, u1], [v0, v1], [-0.3, 0]);
      buildDoorLeaf(work, hole, -0.25);
    }
  }
}

const GROUNDS = { shop: buildShopFronts, home: homeFront, lobby: lobbyFront, dock: dockFront };

/**
 * Builds the lowest storey of one wall of a house.
 *
 * @param {import('./city-window.js').HouseWork} work The house; `dress.ground` says what the storey serves.
 * @param {import('./city-facade.js').HouseWall} wall The wall; a neighbour's is left to `buildFront`.
 * @param {number} top The height of the first floor over it.
 */
export function buildGroundFloor(work, wall, top) {
  work.walls.place(wall.frame, wall.view);
  work.glass.place(wall.frame, wall.view);
  if (wall.role === 'court') courtFront(work, wall, top);
  else GROUNDS[work.dress.ground](work, wall, top);
  work.walls.shade = 1;
}
