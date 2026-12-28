/**
 * All of a building that is seen from out of doors, as one batch of faces: its fronts, its roof, the undersides of what stands out over the street;
 * and where its panes are, with the rooms that lie behind each. Worker-safe.
 *
 * ```js
 * const plan = {
 *   name: 'Reading room',
 *   outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
 *   storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8], wide: 1.8 }] } }],
 * };
 * const { faces, panes } = buildOutside(readBuilding(plan));
 * scene.add(cityMesh(faces, createCityMaterial(cityUniforms())));
 * ```
 *
 * @level part
 * @need the outside of a building whose rooms are walked into
 * @module
 */
import { CityFaces, OPEN_SKY, ROOM, SURFACE, wallFrame } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { addPane } from '../towns/city-window.js';
import { convexParts, cutBy } from '../../math/plane/polygon-cut.js';
import { insetPolygon } from '../../math/plane/polygon.js';
import { SLAB } from './building-plan.js';
import { openTop } from './building-solids.js';
import { buildFront } from './front-faces.js';

const FAR_ROOM = 3.2, // metres a painted room is broad at the least
  CURTAIN = 0x8f8a80,
  UNDERSIDE = Object.freeze({ surface: 'render', colour: 0xd9d5ca, wear: 0.3 }); // of a storey that stands out over the one below

const use = (faces, { surface = 'felt', colour, wear = 0.4, seed = 9 }) => faces.use(SURFACE[surface], C(colour), wear, seed);

// A convex piece laid as faces, its height told by the place; `looks` up or down.
function lay(faces, piece, heightAt, looks = 1) {
  const corners = (looks > 0 ? piece : [...piece].reverse()).map(([x, z]) => [x, heightAt(x, z), z]),
    [a, b, c] = corners,
    [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
    normal = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx],
    long = Math.hypot(...normal) || 1,
    unit = normal.map(value => value / long);
  for (let i = 1; i + 1 < corners.length; i += 2) {
    const start = faces.claim();
    [corners[0], corners[i], corners[Math.min(i + 2, corners.length - 1)], corners[i + 1]].forEach((point, k) =>
      faces.corner(start + k, point, unit, [point[0], point[2]], [0, 1]),
    );
  }
}

// What of a convex piece lies where a linear measure of the place is under nought.
function under(points, measure) {
  const kept = [];
  points.forEach((point, i) => {
    const next = points[(i + 1) % points.length],
      [a, b] = [measure(...point), measure(...next)];
    if (a <= 0) kept.push(point);
    if (a * b < 0) kept.push([point[0] + ((next[0] - point[0]) * a) / (a - b), point[1] + ((next[1] - point[1]) * a) / (a - b)]);
  });
  return kept.length > 2 ? kept : null;
}

// A roof that slopes in from every side of a convex outline.
function pitch(faces, outline, { top, roof }) {
  const { slope, eave } = roof,
    out = insetPolygon(outline, -eave),
    low = top - slope * eave,
    offs = out.map(([x, z], i) => {
      const [nextX, nextZ] = out[(i + 1) % out.length],
        long = Math.hypot(nextX - x, nextZ - z);
      return (px, pz) => ((nextZ - z) * (px - x) - (nextX - x) * (pz - z)) / long;
    });
  use(faces, roof);
  offs.forEach((off, i) => {
    let piece = out;
    offs.forEach((other, k) => {
      if (k !== i && piece) piece = under(piece, (x, z) => off(x, z) - other(x, z));
    });
    if (piece) lay(faces, piece, (x, z) => low + slope * off(x, z));
  });
  // its edge, and what is seen from under it
  out.forEach((from, i) => {
    const { frame, length } = wallFrame(from, out[(i + 1) % out.length], 0);
    faces.place(frame, OPEN_SKY);
    faces.panel(0, low - 0.16, length, low);
  });
  for (const piece of cutBy(out, outline).outside) lay(faces, piece, () => low - 0.16, -1);
}

/**
 * Builds it.
 *
 * @param {ReturnType<import('./building-plan.js').readBuilding>} building Of it are read `fronts`, `storeys`, `walls`, `rooms`, `roof` and `base`, how deep it goes down.
 * @returns {{ faces: CityFaces, painted: CityFaces, panes: { cells: number[], isDoor: boolean, first: number }[] }} In the plan's frame. `painted` has one face for each of
 *   `panes`, in their order, with a painted room behind it (`createCityGlass`); `cells` are the rooms that are really there, `isDoor` marks one that stands behind a door
 *   and is not of glass.
 */
export function buildOutside(building) {
  const { fronts, storeys, walls, rooms, roof, base } = building,
    faces = new CityFaces(),
    painted = new CityFaces(),
    panes = [],
    last = storeys.length - 1,
    isPitched = roof.kind === 'pitched';
  for (const front of fronts) {
    const first = front.storeys[0],
      { frame } = wallFrame(front.from, front.to, 0),
      own = walls.filter(wall => wall.front === front);
    buildFront(faces, front, { foot: (first ? storeys[first].y : base) - SLAB, crowned: !(isPitched && front.storeys.includes(last)) });
    painted.place(frame, OPEN_SKY);
    for (const hole of front.holes) {
      if (hole.kind === 'way') continue;
      const { u0, u1, v0, v1, storey, sunk = 0.18, room = 'office' } = hole,
        isDoor = hole.kind === 'door',
        wide = Math.max(u1 - u0, FAR_ROOM),
        floor = front.levels[storey],
        high = Math.max(2.4, Math.min(25, Math.max(front.levels[storey + 1], v1) - floor)),
        seed = (front.number * 31 + Math.round(u0 * 7) + storey * 53) & 255,
        behind = own.filter(
          wall => wall.u0 < u1 - 0.05 && wall.u0 + wall.length > u0 + 0.05 && wall.y < v1 - 0.05 && wall.y + wall.height > v0 + 0.05,
        );
      addPane(painted, [u0, u1], [v0, v1], isDoor ? -front.words.thick : -sunk, {
        ...{ kind: ROOM[isDoor ? 'lobby' : room], u: (u0 + u1 - wide) / 2, v: floor, width: Math.min(25, wide), height: high, seed },
        colour: C(CURTAIN),
      });
      panes.push({ cells: [...new Set(behind.map(wall => rooms[wall.a].cell))], isDoor, first: panes.length });
    }
  }
  faces.place(wallFrame([0, 0], [1, 0], 0).frame, OPEN_SKY);
  for (const room of rooms) {
    if (!room.isSky || room.over) continue;
    use(faces, { surface: 'flags', ...room.floor });
    for (const piece of room.parts) lay(faces, piece, () => room.y + 0.01);
  }
  storeys.forEach((storey, i) => {
    const top = storey.y + storey.height,
      below = storeys[i - 1];
    if (i === last && isPitched)
      for (const part of roof.parts ?? [storey.outline]) for (const piece of convexParts(part)) pitch(faces, piece, { top, roof });
    else {
      use(faces, roof.kind === 'flat' ? roof : { surface: 'felt', colour: roof.colour });
      for (const piece of openTop(storey, storeys[i + 1])) lay(faces, piece, () => top + 0.01);
    }
    if (!below) return;
    // the underside of what stands out over the storey below
    const cover = below.rooms.filter(room => !room.isSky).flatMap(room => room.parts);
    use(faces, UNDERSIDE);
    for (const room of storey.rooms) {
      if (room.isSky) continue;
      const out = cover.reduce((list, by) => list.flatMap(part => cutBy(part, by).outside), room.parts);
      for (const piece of out) lay(faces, piece, () => storey.y - SLAB, -1);
    }
  });
  return { faces, painted, panes };
}
