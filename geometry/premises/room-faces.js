/**
 * The inside of a building's rooms as faces: floors, ceilings, walls with their doorways and window reveals, columns, stairs, rails and lamps, in
 * fields small enough to carry the light that is worked out for each corner. Worker-safe.
 *
 * ```js
 * const building = readBuilding({
 *     name: 'Reading room',
 *     outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
 *     storeys: [{ height: 3.4, rooms: { name: 'hall', lamps: { size: [1.5, 0.18] }, floor: { surface: 'tile', turn: Math.PI / 4 }, doors: [{ at: [6, 8], wide: 1.8 }] } }],
 *   }),
 *   { faces, windows, lamps } = buildCell(building, building.cells[0]);
 * scene.add(cityMesh(faces, createCityMaterial(cityUniforms())));
 * const panels = ceilingParts(building, building.rooms[0]); // solid ceiling, clear of the stair and roof lights
 * // A square panel, a row of battens, or a little recessed light.
 * for (const size of [[0.6, 0.6], [0.16, 1.8], 0.15]) {
 *   lampPlaces({ lamps: { size, every: 2 } }, [[[0, 0], [0, 8], [12, 8], [12, 0]]]);
 * }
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
import { insidePolygon, polygonArea, polygonCentre } from '../../math/plane/polygon.js';
import { SLAB, ceilingOf } from './plan-rooms.js';
import { columnsOf, floorOf, railsOf } from './building-solids.js';
import { patchedFloor } from './floor-patches.js';
import { stripedFloor } from './floor-stripes.js';
import { innerWalls, stepBetween } from './inner-walls.js';
import { buildBlock, buildRail, joinRails, lay } from './level-faces.js';
import { layBeams, layBoards } from './hung-ceiling.js';
import { buildLanternShaft } from './roof-lantern.js';
import { buildRoofLightShaft, roundRoofLights } from './roof-lights.js';
import { archesIn } from './plan-walls.js';
import { BEAD, layBead, layHoleBead, standsOut } from './soft-corners.js';
import { endUnder } from './roof-seams.js';
import { buildStairRail } from './stair-rail-faces.js';
import { railsOfStairs } from './stair-rails.js';
import { wallRound } from './wall-round.js';
import { trimWall, trimsAlong } from './wall-trim.js';

const FIELD = 1.3, // metres: the longest side of a face that carries light
  REACH = 5, // metres over its floor up to which a wall says how high it is: `INDOOR_REACH` of the material
  CORNER = { wide: 0.05, light: 0.62, top: 0.8 }, // the light that comes to where two walls meet, and to where a wall meets its ceiling, as a share
  POST = 0.05, // the bars of a glass wall
  ROUND_SIDES = 32, // of a round column: one stands beside it
  PANE_WIDE = 1.5,
  PANES_IN = 0.0405, // metres from the face of a glass wall's bars to its panes, and a hair: more, and the walls of the two rooms would lie over each other behind them
  BEHIND = 0.06, // metres behind the pane of a window that goes up past the ceiling the board stands that closes it
  LAMP = [1.26, 0.36], // metres across the casing of a flat lamp
  LAMP_LOW = 0.3, // metres under the ceiling at which its light is reckoned
  LAMP_REACH = 9,
  DOWN = 0.85, // of the light of a lamp in a ceiling, what goes down only
  LEVEL = 1, // how bright the lamps of a room make its tables in the mean, whatever its height and however many they are: some 400 lux
  STRONGEST = 10, // and no lamp gives more than this for it: a deep shaft with one lamp is dim at its foot
  WORKTOP = 0.8, // metres over the floor
  LAMP_CASE = 0xdadad6,
  SILL = Object.freeze({ surface: 'paint', colour: 0xd9d5ca, wear: 0.2 });

const use = (faces, { surface = 'paint', colour = 0xe6e2d8, wear = 0.2, seed = 0 }) => faces.use(SURFACE[surface], C(colour), wear, seed),
  farFrom = ([ax, az], [bx, bz]) => Math.hypot(bx - ax, bz - az);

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
function level(faces, piece, y, looks, turn = 0) {
  // Keep one pattern origin across cuts and the small faces at rounded corners.
  const cos = Math.cos(turn),
    sin = Math.sin(turn),
    corners = looks > 0 ? piece : [...piece].reverse();
  for (let i = 1; i + 1 < corners.length; i += 2) {
    const start = faces.claim();
    [corners[0], corners[i], corners[Math.min(i + 2, corners.length - 1)], corners[i + 1]].forEach(([x, z], k) =>
      faces.corner(start + k, [x, y, z], [0, looks, 0], turn ? [x * cos - z * sin, x * sin + z * cos] : [x, z], [0, 1]),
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

// What of a room's floor lies in the room itself. Where the plan narrows to less than a wall is thick, the face of that wall lies past the room's open side, in the
// next one: two floors and two ceilings would lie there in one plane.
function inItself(pieces, parts) {
  const beyond = parts.reduce((left, part) => left.flatMap(piece => cutBy(piece, part).outside), pieces);
  if (beyond.reduce((sum, piece) => sum + polygonArea(piece), 0) < 1e-3) return pieces;
  return pieces.flatMap(piece => parts.map(part => cutBy(piece, part).inside).filter(Boolean));
}

function insideWalls(lines, room) {
  const loops = lines.map(line => line.flatMap(({ inner }) => inner).filter((p, i, all) => farFrom(p, all.at(i - 1)) > 0.002)),
    outer = loops.reduce((best, loop) => (polygonArea(loop) > polygonArea(best) ? loop : best)),
    within = inItself(
      loops
        .filter(loop => loop !== outer)
        .flatMap(loop => convexParts(loop))
        .reduce((list, hole) => list.flatMap(part => cutBy(part, hole).outside), convexParts(outer)),
      room.parts,
    );
  return { outer, within };
}

const lowestUnder = room => (room.under ? lowestUnder(room.under) : room.y);

const stuffAt = (room, middle) => {
  const own = (room.told.walls ?? []).filter(({ near }) => farFrom(near, middle) < 1e3),
    nearest = own.reduce((best, each) => (!best || farFrom(each.near, middle) < farFrom(best.near, middle) ? each : best), null);
  return nearest && farFrom(nearest.near, middle) < 2 ? { ...room.wall, ...nearest } : room.wall;
};

const widerBy = ({ u0, u1, v0, v1 }, by) => ({ u0: u0 - by, u1: u1 + by, v0: v0 - by, v1: v1 + by });
const midOf = ([[ax, az], [bx, bz]]) => [(ax + bx) / 2, (az + bz) / 2],
  // the holes of a wall as one side sees them, from left to right
  holesSeen = ({ holes, length }, isB) => holes.map(hole => ({ ...hole, ...(isB ? {} : { u0: length - hole.u1, u1: length - hole.u0 }) }));

// What a wall is painted with, from its foot to its top. What rises through a floor has its band below, and none half way up.
function coatsOf(room, stuff, foot, top) {
  const dado = room.over ? null : stuff.dado,
    band = dado ? Math.min(top, room.y + (dado.high ?? 1.1)) : foot;
  const coats = [];
  // Cut the seams into the finish itself so they follow the returns and never fight a second face.
  const finish = (coat, low, high) => {
    const { joints } = coat;
    if (joints) {
      const { every = 0.6, high: width = 0.012 } = joints;
      if (!(every > width && width >= 0.002)) throw new RangeError('Wall joints need a gap of at least 2 mm, less than their spacing');
      for (let y = low + every; y < high; y += every) {
        coats.push({ ...coat, up: [low, y - width] }, { ...coat, ...joints, up: [y - width, y] });
        low = y;
      }
    }
    coats.push({ ...coat, up: [low, high] });
  };
  if (dado) finish({ ...stuff, ...dado }, foot, band);
  finish(stuff, band, top);
  return { dado, band, coats };
}

// Where two plain walls of a room meet and stand out into it, with nothing let into them there: the edge, and how the left and the right of them look.
function edgeBetween(piece, next) {
  if (![piece, next].every(({ wall }) => wall.kind === 'wall' || wall.kind === 'outer') || farFrom(piece.inner[1], next.inner[0]) > 0.005)
    return null;
  const looks = [next, piece].map(({ line }) => {
    const { nx, nz } = wallFrame(line.to, line.from, 0).frame;
    return [nx, nz];
  });
  if (!standsOut(looks) || [piece, next].some(({ inner }) => farFrom(...inner) < BEAD * 4)) return null;
  const [at] = next.inner,
    isPlain = ({ wall, line, isB }) => {
      const { frame } = wallFrame(line.to, line.from, 0),
        here = (at[0] - frame.x) * frame.ax + (at[1] - frame.z) * frame.az;
      return holesSeen(wall, isB).every(({ u0, u1 }) => here < u0 - BEAD * 2 || here > u1 + BEAD * 2);
    };
  return isPlain(piece) && isPlain(next) ? { at, looks } : null;
}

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
      lid = room.y + ceilingOf(room),
      top = room.isOpenAbove ? room.y + room.height : lid, // over it the wall of the storey above begins
      foot = room.over ? room.under.y + ceilingOf(room.under) : room.y,
      { outer, within } = insideWalls(lines, room);
    floors.set(room.id, within);
    for (const [x, z] of outer)
      Object.assign(box, { x0: Math.min(box.x0, x), x1: Math.max(box.x1, x), z0: Math.min(box.z0, z), z1: Math.max(box.z1, z) });
    faces.place(wallFrame([0, 0], [1, 0], 0).frame, OPEN_SKY);
    if (!room.over) {
      const { stripes, patches = [] } = room.floor,
        { own: whole, laid } = patchedFloor(floorOf(room, within), patches),
        { own, other } = stripes ? stripedFloor(whole, stripes) : { own: whole, other: [] };
      for (const [stuff, parts] of [
        [room.floor, own],
        [{ ...room.floor, ...stripes }, other],
        ...laid.map(({ patch, parts }) => [{ seed: 0, ...patch }, parts]),
      ]) {
        // prettier-ignore
        use(faces, stuff);
        for (const piece of gridded(parts)) level(faces, piece, room.y, 1, stuff.turn);
      }
    }
    const covered = ceilingParts(building, room, within);
    for (const light of room.rooflights) windows.push(buildRoofLightShaft(faces, panes, light, [lid, room.y + room.height], use));
    use(faces, room.ceiling ?? { surface: 'concrete', colour: 0xa8a49b, wear: 0.3 });
    const { boards, beams } = room.ceiling ?? {},
      heightAt = room.lid?.at ?? (() => lid);
    if (room.lid || boards) buildCeiling(room, covered, { boards, lid });
    else for (const piece of gridded(covered)) level(faces, piece, lid, -1);
    if (beams) layBeams(faces, beams, heightAt);
    const walled = [faces, panes].map(built => built.faces);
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
    for (const line of lines) {
      const edges = line.map((piece, i) => edgeBetween(piece, line[(i + 1) % line.length]));
      line.forEach((piece, i) => {
        const next = line[(i + 1) % line.length],
          beside = [line.at(i - 1), next].map(each => ['wall', 'outer'].includes(piece.wall.kind) && each.wall.kind === 'glass');
        buildInnerWall(piece, { room, foot, top, beside, soft: [edges[i], edges.at(i - 1)] });
        if (edges[i]) softenEdge(room, edges[i], [next, piece], [foot, top]);
        const turns = stepBetween(building, piece, next);
        for (let k = 1; k < turns.length; k++) {
          const { frame, length } = wallFrame(turns[k], turns[k - 1], 0);
          if (length < 0.005) continue;
          faces.place(frame, OPEN_SKY);
          use(faces, room.wall);
          faces.panel(0, foot, length, top);
        }
      });
    }
    for (const { x, z, wide, round, told } of columnsOf(room)) {
      faces.place({ x, y: 0, z, ax: 1, az: 0, nx: 0, nz: 1 }, OPEN_SKY);
      use(faces, { ...room.wall, ...told });
      for (const [low, high] of [[room.y, (room.y + top) / 2], [(room.y + top) / 2, top]]) if (round) faces.turned([0, low, 0], [[wide / 2, 0], [wide / 2, high - low]], { sides: ROUND_SIDES }); else faces.slab([-wide / 2, wide / 2], [low, high], [-wide / 2, wide / 2], SIDE.all - SIDE.top - SIDE.bottom); // prettier-ignore
      // (what shades is a box: of a round one it lies within, or the column would stand in its own shadow at four of its sides)
      const half = (wide / 2) * (round ? 0.68 : 1);
      occluders.push({ x, y: (room.y + top) / 2, z, hx: half, hy: (top - room.y) / 2, hz: half });
    }
    if (room.lid) [faces, panes].forEach((built, i) => endUnder(built, walled[i], room.lid.at, room.lid.seams));
    if (room.lamps) hangLamps(room, covered, lid); // under a gallery too, where a part of the room has a ceiling of its own
  }

  function buildInnerWall({ wall, line, inner, offset, isB }, { room, foot, top, beside, soft }) {
    // seen from within: along it from the line's end to its beginning, out of it into the room
    const { frame, length } = wallFrame(line.to, line.from, 0),
      uOf = ([x, z]) => (x - line.to[0]) * frame.ax + (z - line.to[1]) * frame.az,
      // up to the very panes of a wall of glass beside it, for one sees past its bars
      ends = [uOf(inner[1]) + (soft[0] ? BEAD : 0), uOf(inner[0]) - (soft[1] ? BEAD : 0)],
      across = [ends[0] - (beside[1] && !soft[0] ? PANES_IN : 0), ends[1] + (beside[0] && !soft[1] ? PANES_IN : 0)];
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
    const holes = holesSeen(wall, isB),
      stuff = stuffAt(room, midOf(inner));
    if (wall.kind === 'glass') {
      if (room.over) {
        // the edge of the floor it stands on
        use(faces, room.wall);
        faces.panel(across[0], foot, across[1], room.y, 0);
      }
      panes.place(frame, OPEN_SKY);
      buildGlassWall(faces, { across, up: [room.y, top], holes, colour: bars, panes: isB ? null : panes });
      use(faces, room.floor); // which goes on through its doorways
      for (const { kind, u0, u1, v0 } of holes) if (kind !== 'window') faces.face([[u0, v0, offset], [u1, v0, offset], [u0, v0, 0], [u1, v0, 0]]); // prettier-ignore
      windows.push(lightFrom(frame, { u0: across[0], u1: across[1], v0: room.y, v1: top }, 0, 0.4));
      return;
    }
    // how high over the floor each corner is, for what rubs a wall; and less light where two walls meet, or a wall and its ceiling
    const [u0, u1] = across,
      seen = (u, v) => [
        Math.max(0.004, Math.min(1, (v - room.y) / REACH)),
        ((!soft[0] && u - u0 < CORNER.wide) || (!soft[1] && u1 - u < CORNER.wide) ? CORNER.light : 1) *
          (top - v < CORNER.wide ? CORNER.top : 1),
      ];
    faces.seen = seen;
    const { dado, band, coats } = coatsOf(room, stuff, foot, top),
      // a window whole within the wall has round edges
      isSoft = ({ kind, goesUp, goesDown, ...hole }) =>
        kind === 'window' &&
        !goesUp &&
        !goesDown &&
        hole.u0 > u0 + BEAD &&
        hole.u1 < u1 - BEAD &&
        hole.v0 > foot + 0.2 &&
        hole.v1 < top - BEAD;
    for (const { up, ...coat } of coats) {
      use(faces, coat);
      wallRound(faces, { across, up, holes: holes.map(hole => (isSoft(hole) ? widerBy(hole, BEAD) : hole)), out: offset, step: FIELD });
    }
    faces.seen = null;
    if (!room.over)
      trimWall(faces, {
        ...{ across: ends, foot: room.y, holes, out: offset, step: FIELD, wall: stuff }, // up to the bars of a wall of glass
        ...{ skirting: stuff.skirting, casing: stuff.casing, line: dado?.line && { at: band - room.y, ...dado.line } },
      });
    for (const hole of holes) {
      const isDoor = hole.kind !== 'window',
        // a doorway without a door goes through the whole of it, and into the house beside
        back = wall.kind !== 'outer' || hole.door?.kind === 'open' ? 0 : isDoor ? wall.thick / 2 : (hole.sunk ?? 0.18);
      const soft = isSoft(hole);
      if (soft) layHoleBead(faces, hole, offset, { stuff: () => use(faces, stuff), sill: () => use(faces, SILL) });
      buildReveal(faces, hole, [back, soft ? offset - BEAD : offset], { stuff, sill: isDoor ? room.floor : SILL });
      if (wall.kind === 'outer' && (!isDoor || hole.kind === 'way' || hole.door.glazed || hole.door.look.panes))
        windows.push(lightFrom(frame, hole, offset, 1));
    }
    if (wall.kind === 'outer' && !room.isOpenAbove) closeOverCeiling(room, line, length, holes, offset, top);
  }

  // The edge where two walls stand out into the room, `[left, right]` as one stands before it: each half of what its own wall is of.
  function softenEdge(room, { at, looks }, pieces, [foot, top]) {
    const seen = v => [Math.max(0.004, Math.min(1, (v - room.y) / REACH)), top - v < CORNER.wide ? CORNER.top : 1];
    pieces.forEach(({ inner }, half) => {
      const stuff = stuffAt(room, midOf(inner)),
        { dado, band, coats } = coatsOf(room, stuff, foot, top),
        bead = (told, up, out) => {
          use(faces, told);
          layBead(faces, { at, looks, up, out, half, seen, step: FIELD });
        };
      for (const { up, ...coat } of coats) bead(coat, up);
      if (room.over) return;
      for (const told of trimsAlong({ wall: stuff, skirting: stuff.skirting, line: dado?.line && { at: band - room.y, ...dado.line } }))
        bead({ ...told, seed: 0 }, [room.y + told.at, room.y + told.at + told.high], told.out);
    });
    const [[ax, az], [bx, bz]] = looks,
      corner = [[at[0] - az * BEAD, at[1] + ax * BEAD], [at[0] + bz * BEAD, at[1] - bx * BEAD], at]; // prettier-ignore
    use(faces, room.floor);
    if (!room.over) level(faces, corner, room.y, 1, room.floor.turn);
    use(faces, room.ceiling ?? room.wall);
    if (!room.isOpenAbove) level(faces, corner, top, -1);
  }

  // A window or an open side that goes up past the ceiling has a board behind its top, as houses have: else one looks from out of doors over the ceiling, through
  // the hollow under the next floor and that floor itself.
  function closeOverCeiling(room, line, length, holes, offset, top) {
    const isHigh = rooms.some(({ under }) => under === room),
      behind = isHigh ? [] : holes.filter(({ v0, v1 }) => v1 > top + 0.02 && v0 < top);
    if (!behind.length) return;
    faces.place(wallFrame(line.from, line.to, 0).frame, OPEN_SKY);
    use(faces, room.ceiling ?? room.wall);
    for (const { u0, u1, v1, sunk = 0 } of behind)
      faces.panel(length - u1, top, length - u0, Math.min(v1, room.y + room.height), -Math.max(offset, sunk + BEHIND));
  }
  // A ceiling that follows the roof, or has boards: what is let into them is as the ceiling is without.
  function buildCeiling(room, covered, { boards, lid }) {
    const { lantern } = building.roof,
      isOver = lantern && covered.some(part => insidePolygon(part, ...lantern.middle)),
      open = isOver && room.lid ? convexParts(lantern.outline).reduce((list, hole) => list.flatMap(part => cutBy(part, hole).outside), covered) : covered, // prettier-ignore
      pieces = room.lid ? room.lid.pieces(open) : open.map(piece => ({ piece, at: () => lid, plane: null }));
    if (isOver && room.lid) windows.push(buildLanternShaft(faces, panes, lantern, lid));
    const plain = boards ? (boards.leave ?? []).flatMap(outline => convexParts(outline)) : null,
      isBare = boards?.level === false;
    faces.place(wallFrame([0, 0], [1, 0], 0).frame, OPEN_SKY);
    use(faces, room.ceiling);
    for (const { piece, at, plane } of pieces) {
      const own = !boards || (isBare && !plane) ? [piece] : plain.map(hole => cutBy(piece, hole).inside).filter(Boolean);
      for (const part of gridded(own)) lay(faces, part, at, -1);
    }
    for (const { from, to, low, top } of room.lid?.steps(open) ?? []) {
      const { frame, length } = wallFrame(from, to, 0);
      faces.place(frame, OPEN_SKY);
      faces.face([[0, low[0], 0], [length, low[1], 0], [0, top[0], 0], [length, top[1], 0]]); // prettier-ignore
    }
    if (!boards) return;
    const { level: _, ...words } = boards;
    layBoards(faces, pieces.filter(({ plane }) => plane || !isBare), words); // prettier-ignore
  }

  function hangLamps(room, covered, lid) {
    const { colour, power } = room.lamps,
      shine = C(colour),
      places = lampPlaces(room, covered),
      deep = lid - lowestUnder(room),
      lit = places.map(({ x, z, high = lid }) => ({
        x,
        y: high - LAMP_LOW,
        z,
        power: 1,
        range: Math.max(LAMP_REACH, deep * 2.2),
        down: DOWN,
      })),
      strength = power * Math.min(STRONGEST, LEVEL / levelUnder(lit, covered, lid - deep + WORKTOP));
    for (const { x, z, long, wide, high = lid } of places) {
      faces.place({ x, y: 0, z, ax: 1, az: 0, nx: 0, nz: 1 }, OPEN_SKY);
      faces.use(SURFACE.metal, C(LAMP_CASE), 0.05, 0);
      if (typeof room.lamps.size === 'number') {
        const radius = long / 2;
        faces.turned(
          [0, high, 0],
          [
            [radius, -0.012],
            [radius, 0],
          ],
        );
        faces.use(SURFACE.signal, shine, 0, 0);
        faces.turned(
          [0, high, 0],
          [
            [0, -0.012],
            [radius, -0.012],
          ],
        );
        continue;
      }
      faces.slab([-long / 2, long / 2], [high - 0.05, high], [-wide / 2, wide / 2], SIDE.all - SIDE.top - SIDE.bottom);
      faces.use(SURFACE.signal, shine, 0, 0);
      faces.slab([-long / 2, long / 2], [high - 0.05, high], [-wide / 2, wide / 2], SIDE.bottom);
    }
    for (const lamp of lit) lamps.push({ ...lamp, r: shine[0], g: shine[1], b: shine[2], power: strength });
  }

  for (const stair of stairs) {
    if (rooms[stair.room].cell !== cell.id) continue;
    for (const flight of stair.flights) layFlight({ ...flight, thick: 0.18, rail: null }).build(faces);
    if (!stair.landing) continue;
    const { points, y } = stair.landing;
    use(faces, stair);
    buildBlock(faces, points, [y - 0.2, y]);
  }
  for (const rail of railsOfStairs(building)) if (rail.cell === cell.id) buildStairRail(faces, rail, { panes });
  const isHere = id => rooms[id]?.cell === cell.id,
    rails = railsOf(building),
    isWhole = ({ before }) => before === undefined || isHere(before);
  for (const [some, seen] of [
    [rails.filter(rail => isHere(rail.room) && isWhole(rail)), { panes }],
    [rails.filter(rail => isHere(rail.room) && !isWhole(rail)), { front: false, panes }],
    // the closed side of a balcony is lit by what it hangs in
    [building.style.rail.filled ? rails.filter(rail => !isHere(rail.room) && isHere(rail.before)) : [], { back: false }],
  ])
    for (const each of joinRails(some)) buildRail(faces, each, building.style.rail, seen);
  return { faces, panes, windows, lamps, occluders, bounds: box, floors };
}

/**
 * The solid parts of a room's ceiling, excluding wells, roof lights and openings to the next storey.
 * @param {ReturnType<import('./building-plan.js').readBuilding>} building
 * @param {object} room One of its rooms.
 * @param {number[][][]} [within] Its floor within the walls when already known.
 * @returns {number[][][]} Convex pieces in the plan's frame.
 */
export function ceilingParts(building, room, within) {
  if (room.isOpenAbove) return [];
  const above = building.rooms.filter(each => each.under === room),
    holes = [...room.wells.flatMap(({ pieces }) => pieces), ...above.flatMap(({ parts }) => parts)];
  return roundRoofLights(floorOf(room, within ?? insideWalls(innerWalls(building, room), room).within, holes), room.rooflights);
}

/**
 * Where the flat lamps of a room hang: a grid under each piece of its ceiling.
 *
 * @param {{ lamps: { every: number, size?: number | number[] }, told?: object, lid?: { at: Function } }} room Of `readBuilding`, one that has lamps. `size` is a diameter or fixed extents along x and z, metres.
 *   Otherwise the longer side follows the longer side of each piece of ceiling.
 * @param {number[][][]} covered What of it has a ceiling, as convex pieces.
 * @returns {{ x: number, z: number, long: number, wide: number, high?: number }[]} The middle and size along x and z, metres. Under a slope, `high` is the height of the casing's top above the building's ground floor.
 */
export function lampPlaces(room, covered) {
  const { every, size: asked } = room.lamps,
    size = typeof asked === 'number' ? [asked, asked] : asked,
    columns = size && room.told?.columns ? columnsOf(room) : [],
    hung = [];
  if (size !== undefined && (!Array.isArray(size) || size.length !== 2 || size.some(side => !Number.isFinite(side) || side <= 0)))
    throw new RangeError('A ceiling lamp needs a positive diameter or two positive dimensions in metres');
  for (const part of [...covered].sort((a, b) => polygonArea(b) - polygonArea(a))) {
    const [xs, zs] = [part.map(p => p[0]), part.map(p => p[1])],
      [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)],
      [across, down] = [Math.max(1, Math.round((x1 - x0) / every)), Math.max(1, Math.round((z1 - z0) / every))],
      [long, wide] = size ?? (x1 - x0 > z1 - z0 ? LAMP : [LAMP[1], LAMP[0]]);
    if (x1 - x0 < 0.6 || z1 - z0 < 0.6) continue;
    for (let i = 0; i < across; i++)
      for (let k = 0; k < down; k++) {
        const x = x0 + ((x1 - x0) * (i + 0.5)) / across,
          z = z0 + ((z1 - z0) * (k + 0.5)) / down;
        if (!convexHas(part, x, z, size)) continue;
        if (size && columns.some(post => Math.abs(post.x - x) * 2 < long + post.wide && Math.abs(post.z - z) * 2 < wide + post.wide))
          continue;
        if (
          hung.some(
            lamp =>
              Math.hypot(lamp.x - x, lamp.z - z) < every * 0.6 ||
              (size && Math.abs(lamp.x - x) * 2 < long + lamp.long && Math.abs(lamp.z - z) * 2 < wide + lamp.wide),
          )
        )
          continue;
        // A level fitting meets a slope at its lowest corner. Reserve the same height for the casing and its light.
        const high = room.lid
          ? Math.min(...[-1, 1].flatMap(u => [-1, 1].map(w => room.lid.at(x + (u * long) / 2, z + (w * wide) / 2))))
          : undefined;
        hung.push({ x, z, long, wide, high });
      }
  }
  return hung;
}

// The corner nearest each edge must still be under the ceiling, even beside an angled skylight.
const convexHas = (part, x, z, size) =>
  part.every(([ax, az], i) => {
    const [bx, bz] = part[(i + 1) % part.length];
    const inset = size ? (Math.abs(bz - az) * size[0] + Math.abs(bx - ax) * size[1]) / 2 : 0;
    return (bz - az) * (x - ax) - (bx - ax) * (z - az) >= inset;
  });
