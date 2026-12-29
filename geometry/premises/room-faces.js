/**
 * The inside of a building's rooms as faces: floors, ceilings, walls with their doorways and window reveals, columns, stairs, rails and lamps, in
 * fields small enough to carry the light that is worked out for each corner. Worker-safe.
 *
 * ```js
 * const building = readBuilding({
 *     name: 'Reading room',
 *     outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
 *     storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8], wide: 1.8 }] } }],
 *   }),
 *   { faces, windows, lamps } = buildCell(building, building.cells[0]);
 * scene.add(cityMesh(faces, createCityMaterial(cityUniforms())));
 * ```
 *
 * @level part
 * @need the floor, walls, ceiling and stairs of a room told in a plan
 * @module
 */
import { CityFaces, OPEN_SKY, SIDE, SURFACE, wallFrame } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { layFlight } from '../ground/outdoor-flight.js';
import { lampsOnLevel } from '../../math/light/interior-bake.js';
import { convexParts, cutBy, splitByLine } from '../../math/plane/polygon-cut.js';
import { lineCrossing, polygonArea, polygonCentre } from '../../math/plane/polygon.js';
import { overlapsOf } from '../../math/plane/shared-edges.js';
import { SLAB, ceilingOf } from './plan-rooms.js';
import { columnsOf, floorOf, railsOf } from './building-solids.js';
import { stripedFloor } from './floor-stripes.js';
import { buildRail } from './level-faces.js';
import { buildRoofLightShaft, roundRoofLights } from './roof-lights.js';
import { archesIn } from './plan-walls.js';
import { wallRound } from './wall-round.js';

const FIELD = 1.3, // metres: the longest side of a face that carries light
  REACH = 5, // metres over its floor up to which a wall says how high it is: `INDOOR_REACH` of the material
  CORNER = { wide: 0.05, light: 0.62, top: 0.8 }, // the light that comes to where two walls meet, and to where a wall meets its ceiling, as a share
  POST = 0.05, // the bars of a glass wall
  PANE_WIDE = 1.5,
  LAMP = [1.2, 0.3], // metres of a flat lamp
  LAMP_LOW = 0.3, // metres under the ceiling at which its light is reckoned
  LAMP_REACH = 9,
  DOWN = 0.85, // of the light of a lamp in a ceiling, what goes down only
  LEVEL = 1, // how bright the lamps of a room make its tables in the mean, whatever its height and however many they are: some 400 lux
  STRONGEST = 10, // and no lamp gives more than this for it: a deep shaft with one lamp is dim at its foot
  WORKTOP = 0.8, // metres over the floor
  LAMP_CASE = 0xdadad6,
  SILL = Object.freeze({ surface: 'paint', colour: 0xd9d5ca, wear: 0.2 });

const FAR_MET = 1; // metres: farther from a corner of the plan two walls' faces do not meet, if they go on the same way
const FAR_POINT = 5; // and if they come back beside each other, in the point of a sharp corner
const use = (faces, { surface = 'paint', colour = 0xe6e2d8, wear = 0.2, seed = 0 }) => faces.use(SURFACE[surface], C(colour), wear, seed),
  farFrom = ([ax, az], [bx, bz]) => Math.hypot(bx - ax, bz - az);

// Where the faces of two walls meet that follow each other round a room, each `offset` within its line `a` to `b`: one point, or a step from `before` to `after`.
function facesMeet(first, next, point = Infinity) {
  const [wayP, wayQ] = [first, next].map(({ a, b }) => [b[0] - a[0], b[1] - a[1]]),
    moved = ({ a, b, offset }, point) => {
      const long = farFrom(a, b);
      return [point[0] + ((b[1] - a[1]) / long) * offset, point[1] - ((b[0] - a[0]) / long) * offset];
    },
    met = lineCrossing(moved(first, first.a), wayP, moved(next, next.a), wayQ),
    isAlong = wayP[0] * wayQ[0] + wayP[1] * wayQ[1] > 0;
  // two in one line that stand differently far in are joined by a step, and so are two that all but are in one: their faces would meet far out of the house
  return met && farFrom(met, first.b) < (isAlong ? FAR_MET : point)
    ? { before: met, after: met }
    : { before: moved(first, first.b), after: moved(next, next.a) };
}

/**
 * The walls of a room as it sees them from within, corner to corner.
 *
 * @param {object} building Of `readBuilding`.
 * @param {object} room
 * @returns {{ wall: object, line: { from: number[], to: number[], length: number }, inner: number[][], offset: number, isB: boolean }[][]} One row for each line round it.
 *   `line` has the other side to its right, `inner` is where the face of the wall begins and ends, `offset` metres within the line.
 */
export function innerWalls({ walls }, room) {
  const own = walls.filter(wall => wall.a === room.id || wall.b === room.id);
  return room.round.map(round => {
    const pieces = round.flatMap((from, i) => {
      const edge = [from, round[(i + 1) % round.length]],
        long = farFrom(...edge),
        at = u => [edge[0][0] + ((edge[1][0] - edge[0][0]) * u) / long, edge[0][1] + ((edge[1][1] - edge[0][1]) * u) / long];
      return own
        .flatMap(wall => {
          const isB = wall.b === room.id,
            line = isB ? { from: wall.to, to: wall.from, length: wall.length } : { from: wall.from, to: wall.to, length: wall.length };
          return overlapsOf(edge, [line.from, line.to], true)
            .filter(({ side }) => side === 0)
            .map(({ from: u0, to: u1 }) => ({
              wall,
              line,
              isB,
              u0,
              u1,
              a: at(u0),
              b: at(u1),
              offset: wall.kind === 'outer' ? wall.thick : wall.thick / 2,
            }));
        })
        .sort((p, q) => p.u0 - q.u0);
    });
    // where the plan narrows to a point, a wall lies whole within the thickness of the next, and its face would run backwards: that one goes, and those beside it meet
    for (;;) {
      const facesTo = point =>
          pieces.map((piece, i) => ({
            ...piece,
            inner: [facesMeet(pieces.at(i - 1), piece, point).after, facesMeet(piece, pieces[(i + 1) % pieces.length], point).before],
          })),
        runsBack = ({ a, b, inner: [from, to] }) => (b[0] - a[0]) * (to[0] - from[0]) + (b[1] - a[1]) * (to[1] - from[1]) < 0,
        long = facesTo(Infinity).map(face => (runsBack(face) ? farFrom(face.a, face.b) : Infinity)),
        least = Math.min(...long); // of the two sides of a narrow place the shorter
      if (least === Infinity || pieces.length < 4) return facesTo(FAR_POINT);
      pieces.splice(long.indexOf(least), 1);
    }
  });
}

// The corners of the step by which two pieces of one line are joined. Where a wall goes on as an open side, the step goes round the end of the wall that comes in
// between from the other side: else one sees into it past its end.
function stepBetween({ walls }, piece, next) {
  const [from, to] = [piece.inner[1], next.inner[0]],
    opens = [piece, next].map(({ wall }) => wall.kind === 'open');
  if (farFrom(from, to) < 0.005 || (opens[0] && opens[1])) return [];
  if (!opens[0] && !opens[1]) return [from, to];
  const { a, b } = opens[0] ? next : piece,
    long = farFrom(a, b),
    way = [(b[0] - a[0]) / long, (b[1] - a[1]) / long],
    ends = opens[0] ? a : b,
    deep = Math.max(
      0,
      ...walls
        .filter(({ kind, from, to }) => kind !== 'open' && [from, to].some(point => farFrom(point, ends) < 0.02))
        .filter(({ from, to, length }) => Math.abs((to[0] - from[0]) * way[0] + (to[1] - from[1]) * way[1]) < length * 0.7)
        .map(({ thick, kind }) => (kind === 'outer' ? thick : thick / 2)),
    ),
    out = opens[0] ? -deep : deep,
    past = ([x, z]) => [x + way[0] * out, z + way[1] * out];
  return [from, past(from), past(to), to];
}

// The light that comes in by an opening, for the bake.
const lightFrom = (frame, { u0, u1, v0, v1 }, out, weight) => {
  const u = (u0 + u1) / 2;
  return {
    ...{ x: frame.x + frame.ax * u + frame.nx * out, y: (v0 + v1) / 2, z: frame.z + frame.az * u + frame.nz * out },
    ...{ w: u1 - u0, h: v1 - v0, nx: frame.nx, ny: 0, nz: frame.nz, weight },
  };
};

// Convex pieces cut into squares of the plan.
function gridded(parts) {
  const pieces = [];
  for (const part of parts) {
    let rest = [part];
    for (const axis of [0, 1]) {
      const values = part.map(point => point[axis]),
        [low, high] = [Math.min(...values), Math.max(...values)],
        count = Math.ceil((high - low) / FIELD);
      const done = [];
      for (let i = 1; i < count; i++) {
        const value = low + ((high - low) * i) / count,
          line = axis ? [[-1e4, value], [1e4, value]] : [[value, 1e4], [value, -1e4]]; // prettier-ignore
        rest = rest.flatMap(piece => {
          const { left, right } = splitByLine(piece, ...line);
          if (left) done.push(left);
          return right ? [right] : [];
        });
      }
      rest = [...done, ...rest];
    }
    pieces.push(...rest);
  }
  return pieces;
}

// A level face over a convex piece, looking up or down.
function level(faces, piece, y, looks) {
  const corners = looks > 0 ? piece : [...piece].reverse();
  for (let i = 1; i + 1 < corners.length; i += 2) {
    const start = faces.claim();
    [corners[0], corners[i], corners[Math.min(i + 2, corners.length - 1)], corners[i + 1]].forEach(([x, z], k) =>
      faces.corner(start + k, [x, y, z], [0, looks, 0], [x, z], [0, 1]),
    );
  }
}

/**
 * The faces round a hole through a wall, from the face of the wall back to what fills it.
 *
 * @param {CityFaces} faces Its frame set.
 * @param {{ u0: number, u1: number, v0: number, v1: number, goesUp?: boolean, goesDown?: boolean }} hole
 * @param {number[]} deep `[back, front]`, metres out of the frame.
 * @param {{ stuff: object, sill?: object }} o What it is of, and its foot, a doorway's floor.
 */
export function buildReveal(faces, { u0, u1, v0, v1, goesUp, goesDown }, [back, front], { stuff, sill = stuff }) {
  if (front - back < 0.005) return;
  use(faces, stuff);
  faces.face([[u0, v0, front], [u0, v0, back], [u0, v1, front], [u0, v1, back]]); // prettier-ignore
  faces.face([[u1, v0, back], [u1, v0, front], [u1, v1, back], [u1, v1, front]]); // prettier-ignore
  if (!goesUp) faces.face([[u0, v1, back], [u1, v1, back], [u0, v1, front], [u1, v1, front]]); // prettier-ignore
  use(faces, sill);
  if (!goesDown) faces.face([[u0, v0, front], [u1, v0, front], [u0, v0, back], [u1, v0, back]]); // prettier-ignore
}

// The bars of a glass wall between two rooms, the half that looks into one of them; its panes go to `panes`.
function buildGlassWall(faces, { across: [u0, u1], up: [v0, v1], holes, colour, panes }) {
  const doors = holes.filter(({ kind }) => kind === 'door'),
    count = Math.max(1, Math.round((u1 - u0) / PANE_WIDE)),
    step = (u1 - u0) / count,
    deep = [0, 0.04],
    barred = u => doors.find(door => u > door.u0 - 0.02 && u < door.u1 + 0.02);
  use(faces, { surface: 'metal', colour, wear: 0.15 });
  const post = (u, low) => faces.slab([u - POST / 2, u + POST / 2], [low, v1], deep, SIDE.front + SIDE.left + SIDE.right);
  for (let i = 0; i <= count; i++) {
    const u = Math.max(u0 + POST / 2, Math.min(u1 - POST / 2, u0 + step * i));
    post(u, barred(u)?.v1 ?? v0);
  }
  for (const door of doors) for (const u of [door.u0, door.u1]) post(u, v0);
  const rail = (from, to, low, high) => to - from > 0.01 && faces.slab([from, to], [low, high], deep, SIDE.front + SIDE.top + SIDE.bottom);
  rail(u0, u1, v1 - POST, v1);
  let left = u0;
  for (const door of [...doors].sort((a, b) => a.u0 - b.u0)) {
    rail(left, door.u0, v0, v0 + 0.1);
    rail(door.u0, door.u1, door.v1, door.v1 + POST);
    left = door.u1;
  }
  rail(left, u1, v0, v0 + 0.1);
  if (panes) wallRound(panes, { across: [u0, u1], up: [v0, v1], holes: doors });
}

// How high the floor lies that a room's lamps shine on: its own, or that of the room it is over.
// How bright lamps make a room at the height of its tables, in the mean over what lies under its ceiling.
function levelUnder(lamps, covered, y) {
  let [sum, many] = [0, 0];
  for (const part of covered) {
    const [x, z] = polygonCentre(part);
    for (const [ax, az] of part)
      for (const share of [0.15, 0.45, 0.75]) {
        sum += ((lampsOnLevel(lamps, x + (ax - x) * share, y, z + (az - z) * share) * polygonArea(part)) / part.length) * share;
        many += (polygonArea(part) / part.length) * share;
      }
  }
  return Math.max(1e-3, sum / (many || 1));
}

const lowestUnder = room => (room.under ? lowestUnder(room.under) : room.y);

const stuffAt = (room, middle) => {
  const own = (room.told.walls ?? []).filter(({ near }) => farFrom(near, middle) < 1e3),
    nearest = own.reduce((best, each) => (!best || farFrom(each.near, middle) < farFrom(best.near, middle) ? each : best), null);
  return nearest && farFrom(nearest.near, middle) < 2 ? { ...room.wall, ...nearest } : room.wall;
};

/**
 * Builds a cell of a building: its room, with what lies over it without a floor between.
 *
 * @param {ReturnType<import('./building-plan.js').readBuilding>} building
 * @param {object} cell One of its `cells`.
 * @param {{ bars?: number }} [look] The colour of the bars of its glass walls, sRGB.
 * @returns {{ faces: CityFaces, panes: CityFaces, windows: object[], lamps: object[], occluders: object[], bounds: object, floors: Map<number, number[][][]> }} In the plan's
 *   frame: the faces of all that does not move, those of glass between rooms, and what its light is worked out from (`bakeInteriorLight`). `floors` has the floor of each of
 *   its rooms within the walls, by the room's number.
 */
export function buildCell(building, cell, { bars = 0x33363a } = {}) {
  const faces = new CityFaces(),
    panes = new CityFaces(),
    [windows, lamps, occluders] = [[], [], []],
    floors = new Map(),
    { rooms, stairs } = building,
    box = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity, y0: cell.y0, y1: cell.y1 };
  panes.use(0, [1, 1, 1], 0);
  for (const room of cell.rooms) {
    const lines = innerWalls(building, room),
      above = rooms.filter(each => each.under === room),
      lid = room.y + ceilingOf(room),
      top = room.isOpenAbove ? room.y + room.height : lid, // over it the wall of the storey above begins
      foot = room.over ? room.under.y + ceilingOf(room.under) : room.y,
      loops = lines.map(line => line.flatMap(({ inner }) => inner).filter((p, i, all) => farFrom(p, all.at(i - 1)) > 0.002)),
      outer = loops.reduce((best, loop) => (polygonArea(loop) > polygonArea(best) ? loop : best)),
      within = loops.filter(loop => loop !== outer).flatMap(loop => convexParts(loop)).reduce((list, hole) => list.flatMap(part => cutBy(part, hole).outside), convexParts(outer)); // prettier-ignore
    floors.set(room.id, within);
    for (const [x, z] of outer)
      Object.assign(box, { x0: Math.min(box.x0, x), x1: Math.max(box.x1, x), z0: Math.min(box.z0, z), z1: Math.max(box.z1, z) });
    faces.place(wallFrame([0, 0], [1, 0], 0).frame, OPEN_SKY);
    if (!room.over) {
      const { stripes } = room.floor,
        whole = floorOf(room, within),
        { own, other } = stripes ? stripedFloor(whole, stripes) : { own: whole, other: [] };
      for (const [stuff, parts] of [
        [room.floor, own],
        [{ ...room.floor, ...stripes }, other],
      ]) {
        // prettier-ignore
        use(faces, stuff);
        for (const piece of gridded(parts)) level(faces, piece, room.y, 1);
      }
    }
    const covered = room.isOpenAbove
      ? []
      : roundRoofLights(
          floorOf(room, within, [...room.wells.flatMap(({ pieces }) => pieces), ...above.flatMap(({ parts }) => parts)]),
          room.rooflights,
        );
    for (const light of room.rooflights) windows.push(buildRoofLightShaft(faces, panes, light, [lid, room.y + room.height], use));
    use(faces, room.ceiling ?? { surface: 'concrete', colour: 0xa8a49b, wear: 0.3 });
    for (const piece of gridded(covered)) level(faces, piece, lid, -1);
    if (room.isOpenAbove) {
      const [xs, zs] = [0, 1].map(axis => outer.map(point => point[axis])),
        [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
      windows.push({ x: (x0 + x1) / 2, y: top, z: (z0 + z1) / 2, w: x1 - x0, h: z1 - z0, nx: 0, ny: -1, nz: 0, weight: 0.4 });
    }
    if (cell.rooms.length > 1)
      for (const part of covered) {
        const [xs, zs] = [part.map(p => p[0]), part.map(p => p[1])],
          [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
        occluders.push({
          x: (x0 + x1) / 2,
          y: room.y + room.height - SLAB / 2,
          z: (z0 + z1) / 2,
          hx: (x1 - x0) / 2,
          hy: SLAB / 2 - 0.02,
          hz: (z1 - z0) / 2,
        });
      }
    // the edge of the floor above round each stair that goes up through it
    for (const { hole } of room.wells)
      hole.forEach((from, i) => {
        const to = hole[(i + 1) % hole.length],
          { frame, length } = wallFrame(to, from, 0);
        faces.place(frame, OPEN_SKY);
        use(faces, room.ceiling ?? room.wall);
        faces.panel(0, lid, length, room.y + room.height);
      });
    for (const line of lines)
      line.forEach((piece, i) => {
        buildInnerWall(piece, { room, foot, top });
        const next = line[(i + 1) % line.length],
          turns = stepBetween(building, piece, next);
        for (let k = 1; k < turns.length; k++) {
          const { frame, length } = wallFrame(turns[k], turns[k - 1], 0);
          if (length < 0.005) continue;
          faces.place(frame, OPEN_SKY);
          use(faces, room.wall);
          faces.panel(0, foot, length, top);
        }
      });
    for (const { x, z, wide, round, told } of columnsOf(room)) {
      faces.place({ x, y: 0, z, ax: 1, az: 0, nx: 0, nz: 1 }, OPEN_SKY);
      use(faces, { ...room.wall, ...told });
      if (round) faces.drum([0, room.y, 0], top - room.y, [wide / 2, wide / 2], 14, false);
      else for (const [low, high] of [[room.y, (room.y + top) / 2], [(room.y + top) / 2, top]]) faces.slab([-wide / 2, wide / 2], [low, high], [-wide / 2, wide / 2], SIDE.all - SIDE.top - SIDE.bottom); // prettier-ignore
      occluders.push({ x, y: (room.y + top) / 2, z, hx: wide / 2, hy: (top - room.y) / 2, hz: wide / 2 });
    }
    if (room.lamps) hangLamps(room, covered, lid); // under a gallery too, where a part of the room has a ceiling of its own
  }

  function buildInnerWall({ wall, line, inner, offset, isB }, { room, foot, top }) {
    // seen from within: along it from the line's end to its beginning, out of it into the room
    const { frame, length } = wallFrame(line.to, line.from, 0),
      uOf = ([x, z]) => (x - line.to[0]) * frame.ax + (z - line.to[1]) * frame.az,
      across = [uOf(inner[1]), uOf(inner[0])];
    if (across[1] - across[0] < 0.005) return;
    faces.place(frame, OPEN_SKY);
    if (wall.kind === 'open' || wall.kind === 'arches') {
      // where it looks at the edge of a floor
      if (room.over && wall.falls && wall.kind === 'open') {
        use(faces, room.wall);
        faces.panel(across[0], foot, across[1], room.y, 0);
      }
      if (wall.kind === 'arches' && !room.over) {
        // the floor goes on between its piers
        use(faces, room.floor);
        for (const { u0, u1, tiers } of archesIn(wall))
          if (tiers[0].v0 < 0.02) faces.slab([length - u1, length - u0], [room.y - 0.02, room.y], [0, offset], SIDE.top);
      }
      const other = rooms[isB ? wall.a : wall.b],
        under = other.y + ceilingOf(other);
      if (wall.kind === 'open' && !other.isSky && !other.isOpenAbove && top - under > 0.02) {
        // or at the edge of its ceiling, which hangs lower
        use(faces, room.wall);
        faces.panel(across[0], under, across[1], top, 0);
      }
      if (other.cell !== cell.id)
        windows.push(lightFrom(frame, { u0: across[0], u1: across[1], v0: room.y + (wall.falls ? 0.2 : 0), v1: top }, 0, 0.45));
      return;
    }
    const holes = wall.holes.map(hole => ({ ...hole, ...(isB ? {} : { u0: length - hole.u1, u1: length - hole.u0 }) })),
      stuff = stuffAt(room, [(inner[0][0] + inner[1][0]) / 2, (inner[0][1] + inner[1][1]) / 2]);
    if (wall.kind === 'glass') {
      if (room.over) {
        use(faces, room.wall);
        faces.panel(across[0], foot, across[1], room.y, 0);
      }
      panes.place(frame, OPEN_SKY);
      buildGlassWall(faces, { across, up: [room.y, top], holes, colour: bars, panes: isB ? null : panes });
      windows.push(lightFrom(frame, { u0: across[0], u1: across[1], v0: room.y, v1: top }, 0, 0.4));
      return;
    }
    // how high over the floor each corner is, for what rubs a wall; and less light where two walls meet, or a wall and its ceiling
    const [u0, u1] = across,
      seen = (u, v) => [
        Math.max(0.004, Math.min(1, (v - room.y) / REACH)),
        (Math.min(u - u0, u1 - u) < CORNER.wide ? CORNER.light : 1) * (top - v < CORNER.wide ? CORNER.top : 1),
      ];
    faces.seen = seen;
    const { dado } = stuff,
      band = dado ? Math.min(top, room.y + (dado.high ?? 1.1)) : foot;
    if (dado) {
      use(faces, { ...stuff, ...dado });
      wallRound(faces, { across, up: [foot, band], holes, out: offset, step: FIELD });
    }
    use(faces, stuff);
    wallRound(faces, { across, up: [band, top], holes, out: offset, step: FIELD });
    faces.seen = null;
    if (stuff.skirting && !room.over) {
      // the board along the foot of the wall, up to each doorway
      const { high = 0.1, out: thick = 0.014, ...own } = stuff.skirting === true ? {} : stuff.skirting,
        doorways = holes.filter(({ v0 }) => v0 < room.y + 0.05).sort((a, b) => a.u0 - b.u0);
      use(faces, { ...stuff, ...own });
      let left = across[0];
      const board = to => {
        for (let u = left, count = Math.ceil((to - left) / FIELD), i = 0; i < count && to - left > 0.01; i++) {
          const next = left + ((to - left) * (i + 1)) / count;
          faces.slab([u, next], [room.y, room.y + high], [offset, offset + thick], SIDE.front + SIDE.top + (i ? 0 : SIDE.left) + (i + 1 < count ? 0 : SIDE.right)); // prettier-ignore
          u = next;
        }
      };
      for (const { u0, u1 } of doorways) {
        board(Math.min(u0 - 0.06, across[1]));
        left = Math.max(left, u1 + 0.06);
      }
      board(across[1]);
    }
    for (const hole of holes) {
      const isDoor = hole.kind !== 'window',
        back = wall.kind !== 'outer' ? 0 : isDoor ? wall.thick / 2 : (hole.sunk ?? 0.18);
      buildReveal(faces, hole, [back, offset], { stuff, sill: isDoor ? room.floor : SILL });
      if (wall.kind === 'outer' && (!isDoor || hole.kind === 'way' || hole.door.glazed || hole.door.look.panes))
        windows.push(lightFrom(frame, hole, offset, 1));
    }
    if (wall.kind === 'outer' && !room.isOpenAbove) closeOverCeiling(room, line, length, holes, offset, top);
  }

  // A window or an open side that goes up past the ceiling has a board behind its top, as houses have: else one looks from out of doors over the ceiling, through
  // the hollow under the next floor and that floor itself.
  function closeOverCeiling(room, line, length, holes, offset, top) {
    const isHigh = rooms.some(({ under }) => under === room),
      behind = isHigh ? [] : holes.filter(({ v0, v1 }) => v1 > top + 0.02 && v0 < top);
    if (!behind.length) return;
    faces.place(wallFrame(line.from, line.to, 0).frame, OPEN_SKY);
    use(faces, room.ceiling ?? room.wall);
    for (const { u0, u1, v1 } of behind) faces.panel(length - u1, top, length - u0, Math.min(v1, room.y + room.height), -offset);
  }
  function hangLamps(room, covered, lid) {
    const { colour, power } = room.lamps,
      shine = C(colour),
      places = lampPlaces(room, covered),
      deep = lid - lowestUnder(room),
      lit = places.map(({ x, z }) => ({ x, y: lid - LAMP_LOW, z, power: 1, range: Math.max(LAMP_REACH, deep * 2.2), down: DOWN })),
      strength = power * Math.min(STRONGEST, LEVEL / levelUnder(lit, covered, lid - deep + WORKTOP));
    for (const { x, z, long, wide } of places) {
      faces.place({ x, y: 0, z, ax: 1, az: 0, nx: 0, nz: 1 }, OPEN_SKY);
      faces.use(SURFACE.metal, C(LAMP_CASE), 0.05, 0);
      faces.slab([-long / 2 - 0.03, long / 2 + 0.03], [lid - 0.05, lid], [-wide / 2 - 0.03, wide / 2 + 0.03], SIDE.all - SIDE.top - SIDE.bottom); // prettier-ignore
      faces.use(SURFACE.signal, shine, 0, 0);
      faces.slab([-long / 2 - 0.03, long / 2 + 0.03], [lid - 0.05, lid], [-wide / 2 - 0.03, wide / 2 + 0.03], SIDE.bottom);
    }
    for (const lamp of lit) lamps.push({ ...lamp, r: shine[0], g: shine[1], b: shine[2], power: strength });
  }

  for (const stair of stairs) {
    if (rooms[stair.room].cell !== cell.id) continue;
    for (const flight of stair.flights) {
      const { rail } = stair;
      layFlight({ ...flight, thick: 0.18, rail: rail ? { at: [0, 1], high: 0.95, bars: 3, surface: 'metal', ...rail } : null }).build(
        faces,
      );
    }
    if (!stair.landing) continue;
    const { points, y } = stair.landing;
    faces.place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 }, OPEN_SKY);
    use(faces, stair);
    faces.slab([points[0][0], points[2][0]], [y - 0.2, y], [points[0][1], points[2][1]], SIDE.all);
  }
  for (const rail of railsOf(building)) {
    const [isWithin, isBefore] = [rail.room, rail.before].map(id => rooms[id]?.cell === cell.id);
    if (isWithin) buildRail(faces, rail, building.style.rail, { front: isBefore || rail.before === undefined, panes });
    // the closed side of a balcony is lit by what it hangs in
    else if (isBefore && building.style.rail.filled) buildRail(faces, rail, building.style.rail, { back: false });
  }
  return { faces, panes, windows, lamps, occluders, bounds: box, floors };
}

/**
 * Where the flat lamps of a room hang: a grid under each piece of its ceiling.
 *
 * @param {{ lamps: { every: number } }} room Of `readBuilding`, one that has lamps.
 * @param {number[][][]} covered What of it has a ceiling, as convex pieces.
 * @returns {{ x: number, z: number, long: number, wide: number }[]} The middle of each, and its size along x and z, metres.
 */
export function lampPlaces({ lamps: { every } }, covered) {
  const hung = [];
  for (const part of [...covered].sort((a, b) => polygonArea(b) - polygonArea(a))) {
    const [xs, zs] = [part.map(p => p[0]), part.map(p => p[1])],
      [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)],
      [across, down] = [Math.max(1, Math.round((x1 - x0) / every)), Math.max(1, Math.round((z1 - z0) / every))],
      [long, wide] = x1 - x0 > z1 - z0 ? LAMP : [LAMP[1], LAMP[0]];
    if (x1 - x0 < 0.6 || z1 - z0 < 0.6) continue;
    for (let i = 0; i < across; i++)
      for (let k = 0; k < down; k++) {
        const x = x0 + ((x1 - x0) * (i + 0.5)) / across,
          z = z0 + ((z1 - z0) * (k + 0.5)) / down;
        if (convexHas(part, x, z) && !hung.some(lamp => farFrom([lamp.x, lamp.z], [x, z]) < every * 0.6)) hung.push({ x, z, long, wide });
      }
  }
  return hung;
}

const convexHas = (part, x, z) =>
  part.every(([ax, az], i) => {
    const [bx, bz] = part[(i + 1) % part.length];
    return (bz - az) * (x - ax) - (bx - ax) * (z - az) >= 0;
  });
