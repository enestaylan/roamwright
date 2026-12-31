/**
 * The walls of a plan: which rooms each one parts, where its doors stand, and the fronts, the walls seen from out of doors with their windows. Worker-safe.
 *
 * @level part
 * @module
 */
import { atOnce } from '../../runtime/frames/in-steps.js';
import { insidePolygon } from '../../math/plane/polygon.js';
import { boxOf, isBeside, leftOf, outlineRound, overlapsOf } from '../../math/plane/shared-edges.js';
import { clearPlace } from './door-place.js';
import { FRONT_DEFAULTS, frontWith, planFront } from './front-plan.js';
import { windowsBetween } from './inner-windows.js';

const NEAR = 0.02, // metres at which two corners are one
  BESIDE = 0.05, // metres to either side of a line at which it is asked what lies there
  JAMB = 0.12, // metres of wall a door keeps beside it
  PARAPET = 1, // metres of wall left where an open side would be a fall into a court
  GLASS_ENDS = 0.4, // metres under the next floor where a wall of glass ends
  GLASS_THICK = 0.08,
  LEAST_PANE = 0.25; // metres: a window cut by a wall leaves no narrower piece

/** The usual door between two rooms, and the usual one out of doors; metres. */
export const DOORS = Object.freeze({
  inner: Object.freeze({ wide: 0.9, high: 2.1, leaves: 1, kind: 'hinged', swings: 'in' }),
  outer: Object.freeze({ wide: 1.8, high: 2.3, leaves: 2, kind: 'hinged', swings: 'both' }),
});
const CLEAR = 0.5, // metres before a wall at which the land against it is read
  OVER_LAND = 0.08; // and by which a sill lies over it at the least
const KINDS = ['hinged', 'sliding', 'revolving', 'open'];

const farFrom = ([ax, az], [bx, bz]) => Math.hypot(bx - ax, bz - az),
  along = ([ax, az], [bx, bz], metres) => {
    const share = metres / (farFrom([ax, az], [bx, bz]) || 1);
    return [ax + (bx - ax) * share, az + (bz - az) * share];
  },
  edgesOf = round => round.map((from, i) => [from, round[(i + 1) % round.length]]);

// Metres along a line, and off it, of the place on it nearest to a point.
function nearestOn({ from, to, length }, [x, z]) {
  const ux = (to[0] - from[0]) / length,
    uz = (to[1] - from[1]) / length,
    u = Math.max(0, Math.min(length, (x - from[0]) * ux + (z - from[1]) * uz));
  return { u, off: Math.hypot(from[0] + ux * u - x, from[1] + uz * u - z) };
}

// The stretches of a line that run through the middle of what is within these outlines, as the wall of a cellar does under the floor of a wider storey.
function withinOf({ from, to, length }, rounds) {
  const [ux, uz] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length],
    cuts = [0, length];
  for (const [[ax, az], [bx, bz]] of rounds.flatMap(edgesOf)) {
    const [a, b] = [(az - from[1]) * ux - (ax - from[0]) * uz, (bz - from[1]) * ux - (bx - from[0]) * uz];
    if (a === b || a * b > 0) continue;
    const [x, z] = along([ax, az], [bx, bz], (farFrom([ax, az], [bx, bz]) * a) / (a - b)),
      u = (x - from[0]) * ux + (z - from[1]) * uz;
    if (u > 0 && u < length) cuts.push(u);
  }
  cuts.sort((a, b) => a - b);
  // a court is an outline in an outline
  const isWithin = (x, z) => rounds.filter(round => insidePolygon(round, x, z)).length % 2 === 1;
  return cuts.slice(1).flatMap((end, i) => {
    const [x, z] = along(from, to, (cuts[i] + end) / 2),
      isBoth = [-BESIDE, BESIDE].every(off => isWithin(x + uz * off, z - ux * off));
    return isBoth ? [{ from: cuts[i], to: end }] : [];
  });
}

/**
 * The fronts of a building: each stretch of outer wall that goes straight up through one or more storeys, without its windows yet.
 *
 * @param {{ storeys: object[], front: object, fronts: object[], cellars: number }} plan
 * @returns {Generator<void, object[]>} Each with its line `from` `to` (outside to its right), `length`, the numbers of its storeys, the `levels` of their floors and its top, its
 *   `words`, `bare`, the stretches of its top that no wall stands on and no room lies over, and `free`, those of its foot that stand on none.
 */
export function* frontSteps({ storeys, front, fronts, cellars }) {
  const all = [];
  let below = [];
  for (const storey of storeys) {
    const rounds = outlineRound(storey.rooms.filter(room => !room.isSky).flatMap(room => room.parts)),
      edges = rounds.flatMap(edgesOf),
      here = edges.map(([from, to]) => {
        const under = below.find(each => farFrom(each.from, from) < NEAR && farFrom(each.to, to) < NEAR);
        if (under) {
          under.storeys.push(storey.index);
          under.levels.push(storey.y + storey.height);
          return under;
        }
        const made = {
          ...{ number: all.length, from, to, length: farFrom(from, to), storeys: [storey.index] },
          levels: [storey.y, storey.y + storey.height],
          holes: [],
        };
        const covered = below.flatMap(each => overlapsOf([from, to], [each.from, each.to], true));
        made.free = leftOf(0, made.length, covered);
        all.push(made);
        return made;
      });
    for (const each of below) {
      if (here.includes(each)) continue;
      const covered = rounds.flatMap(round => overlapsOf([each.from, each.to], round, true));
      each.bare = leftOf(0, each.length, [...covered, ...withinOf(each, rounds)]);
    }
    below = here;
    yield;
  }
  for (const each of all) {
    each.bare ??= [{ from: 0, to: each.length }];
    each.lowest = each.storeys.filter(index => index < cellars).length;
  }
  const rows = fronts.map(({ near, storeys: named = null, ...words }) => {
    const nearest = all.reduce((best, each) => (nearestOn(each, near).off < nearestOn(best, near).off ? each : best)),
      least = nearestOn(nearest, near).off;
    // one wall that a room's end parts, or that stands back over a storey, is one front still
    return { words, named, of: all.filter(each => nearestOn(each, near).off < least + 0.3 && Math.abs(cross(each, nearest)) < 0.05) };
  });
  for (const each of all) {
    const mine = rows.filter(({ of }) => of.includes(each));
    each.words = mine.filter(({ named }) => !named).reduce((words, row) => frontWith(words, row.words), frontWith(FRONT_DEFAULTS, front));
    // what each of its storeys is: the building's, over that the storey's, over that what is said of this wall
    each.own = each.storeys.map((index, k) => {
      const { told: { front: told }, height } = storeys[index],
        list = [told, ...mine.filter(({ named }) => !named || named.includes(index)).map(row => row.words)].filter(row => row !== undefined),
        own = list.reduce((words, row) => (row === null ? { ...words, windows: null } : glazedAll(frontWith(words, row), row, { height, length: each.length })), frontWith(FRONT_DEFAULTS, front)); // prettier-ignore
      // a cellar has windows only by its own front or by a row that names it
      const isTold = [told, ...mine.filter(({ named }) => named?.includes(index)).map(row => row.words)].some(
        row => row?.windows || row?.glazed,
      );
      return k >= each.lowest || isTold ? own : { ...own, windows: null };
    });
  }
  return all;
}

// A wall that is all one glass front: one window from end to end and from floor to ceiling, parted as `glazedFront` parts it.
function glazedAll(words, { glazed }, { height, length }) {
  if (!glazed) return words;
  const { across = Math.max(1, Math.round(length / 1.3)), up = 2, frame, bar } = glazed,
    many = steps => (Array.isArray(steps) ? steps.length : steps);
  return {
    ...words,
    margin: Math.min(0.2, length / 10),
    windows: { ...words.windows, band: true, every: length / many(across), sill: 0.06, head: height - GLASS_ENDS, span: 1, panes: [1, many(up)], ...(frame === undefined ? {} : { frame }), ...(bar === undefined ? {} : { bar }) }, // prettier-ignore
  };
}
const cross = (a, b) =>
  ((a.to[0] - a.from[0]) * (b.to[1] - b.from[1]) - (a.to[1] - a.from[1]) * (b.to[0] - b.from[0])) / (a.length * b.length);

// What stands between two rooms, by what either says of the other.
function sideOf(a, b) {
  const told = a.told.sides?.[b.name] ?? b.told.sides?.[a.name];
  if (told && !told.arches && !told.glass && !told.windows && !told.open && !['open', 'glass', 'wall'].includes(told))
    throw new TypeError(
      `${a.where}: a side is 'open', 'glass', 'wall', { open }, { arches }, { glass } or { windows } (it is ${JSON.stringify(told)})`,
    );
  return told ?? 'wall';
}

// What a wall between two rooms is, but for where it stands.
function between(a, b, style) {
  const side = a.cell === b.cell ? 'open' : sideOf(a, b),
    isDrop = Boolean(a.over) !== Boolean(b.over) && a.cell !== b.cell;
  if (side.arches) {
    const { thick = 0.4, tiers = [{ foot: 0, high: Math.min(a.height - 0.5, 3) }], ...words } = side.arches;
    return { kind: 'arches', thick, arches: { ...words, thick, tiers }, falls: isDrop && tiers.some(({ foot }) => foot < 0.8) };
  }
  if (side.windows) return { kind: 'wall', thick: style.thick, windows: side.windows, falls: false };
  if (side.open) return { kind: 'open', thick: 0, falls: isDrop, gates: side.open.gates ?? [] };
  if (side.glass) return { kind: 'glass', thick: GLASS_THICK, glass: side.glass, falls: false };
  return { kind: side, thick: side === 'open' ? 0 : side === 'glass' ? GLASS_THICK : style.thick, falls: isDrop && side === 'open' };
}

/**
 * The openings of a wall of arches, axis by axis.
 *
 * @param {object} wall Of `readBuilding`, of the kind 'arches': its `length`, `height` and `arches`, the words of `piercedWall`.
 * @returns {{ u0: number, u1: number, tiers: { v0: number, v1: number }[] }[]} Metres along it and over its foot, the lowest tier first; the broadest of its tiers says how broad one is.
 */
export function archesIn({ length, arches }) {
  const { tiers, across = Math.max(1, Math.round(length / 4)) } = arches,
    bay = length / across,
    half = Math.max(...tiers.map(({ wide = bay * 0.66 }) => wide)) / 2;
  return Array.from({ length: across }, (_, i) => ({
    ...{ u0: (i + 0.5) * bay - half, u1: (i + 0.5) * bay + half },
    tiers: tiers.map(({ foot, high }) => ({ v0: foot, v1: foot + high })).sort((a, b) => a.v0 - b.v0),
  }));
}

// Every wall of a storey, told once.
function* wallsIn(storey, { style, fronts }) {
  const walls = [];
  const boxes = new Map(storey.rooms.map(room => [room, room.round.map(boxOf)])); // most rooms of a great house lie nowhere near one another
  for (const a of storey.rooms) {
    if (a.isSky) continue;
    for (const edge of a.round.flatMap(edgesOf)) {
      const long = farFrom(...edge),
        box = boxOf(edge),
        taken = [],
        add = (from, to, more) => {
          const line = { from: along(...edge, from), to: along(...edge, to), length: to - from };
          walls.push({
            storey: storey.index,
            a: a.id,
            b: null,
            y: storey.y,
            height: storey.height,
            holes: [],
            doors: [],
            ...line,
            ...more,
          });
        };
      for (const other of storey.rooms) {
        if (other === a) continue;
        const own = boxes.get(other);
        for (let i = 0; i < own.length; i++) {
          if (!isBeside(box, own[i])) continue;
          for (const { from, to } of overlapsOf(edge, other.round[i])) {
            taken.push({ from, to });
            if (other.isSky) {
              const side = sideOf(a, other);
              add(from, to, { b: other.id, kind: 'outer', side, falls: Boolean(other.over) && side === 'open' }); // a wall with its windows needs no rail
            } else if (a.id < other.id) add(from, to, { b: other.id, ...between(a, other, style) });
          }
        }
      }
      for (const { from, to } of leftOf(0, long, taken)) {
        // Only the stretches facing the street. A courtyard still has its own side.
        const open = a.told.openFront;
        add(from, to, open ? { kind: 'outer', side: 'open', falls: storey.y > 0 && !a.over } : { kind: 'outer' });
      }
    }
    yield;
  }
  for (const wall of walls) {
    if (wall.kind !== 'outer') continue;
    const middle = along(wall.from, wall.to, wall.length / 2);
    wall.front = fronts.find(
      front => front.storeys.includes(storey.index) && nearestOn(front, middle).off < NEAR * 2 && Math.abs(cross(front, wall)) < 0.02,
    );
    if (!wall.front) throw new Error(`${storey.where}: an outer wall at ${middle.map(v => v.toFixed(1))} belongs to no front`);
    wall.u0 = nearestOn(wall.front, wall.from).u;
    wall.thick = wall.front.words.thick;
  }
  return walls;
}

// How large the hole of a door is, with all that stands in it.
function openingOf(door) {
  if (door.glazed) return { wide: door.glazed.wide ?? 4, high: Math.max(door.high, door.glazed.high ?? 3) };
  if (door.kind === 'revolving') return { wide: door.radius * 2 + 0.12, high: door.high + 0.35 };
  return { wide: door.wide, high: door.high };
}

// Its doorways: one, or as many as a glazed front says it has, each in the columns of the front nearest to where it is told. `off` metres along the wall from the
// middle of the hole, the first of its columns counted from the wall's left end as seen from outside.
function waysOf({ glazed, opening, wide }) {
  if (!glazed) return [{ off: 0, wide }];
  const { across = Math.max(3, Math.round(opening.wide / 1.2)), doors = [0.5] } = glazed,
    columns = Array.isArray(across) ? across.length : across,
    broad = opening.wide / columns,
    over = Math.max(1, Math.min(columns, Math.round(wide / broad)));
  return doors.map(share => {
    const column = Math.max(0, Math.min(columns - over, Math.round(share * columns - over / 2 - 0.01)));
    return { off: (column + over / 2) * broad - opening.wide / 2, wide: over * broad, column, over, columns };
  });
}

// How the doors of a house look by what a room behind them is for: the room's own that is not a corridor.
function usedLook({ doors = {} }, room, other) {
  if (!other) return null; // out of doors
  const uses = [room, other].map(({ told }) => told.serves ?? told.use).filter(use => typeof use === 'string');
  return doors[uses.find(use => doors[use])] ?? (uses.length ? doors.rooms : doors.ways);
}

function readDoor(told, room, { storey, walls, style }) {
  const row = typeof told === 'string' ? { to: told } : told,
    other = row.to === undefined ? null : storey.rooms.find(each => each.name === row.to);
  if (other === undefined) throw new TypeError(`${room.where} has a door to "${row.to}", which is no room of that storey`);
  const isOuter = !other || other.isSky,
    pair = walls.filter(
      wall => (wall.a === room.id && wall.b === (other?.id ?? null)) || (other && wall.b === room.id && wall.a === other.id),
    );
  if (!pair.length)
    throw new RangeError(`${room.where} has a door ${other ? `to "${other.name}"` : 'out of doors'}, and no wall between them`);
  const door = { ...(isOuter ? DOORS.outer : DOORS.inner), ...row, look: { ...style.door, ...usedLook(style, room, other), ...row.look } };
  if (!KINDS.includes(door.kind)) throw new TypeError(`${room.where}: a door is ${KINDS.join(', ')} (it is "${door.kind}")`);
  if (door.kind === 'revolving') Object.assign(door, { radius: row.radius ?? 1.1, high: row.high ?? 2.2 });
  door.opening = openingOf(door);
  const wall = row.at
    ? pair.reduce((best, each) => (nearestOn(each, row.at).off < nearestOn(best, row.at).off ? each : best))
    : pair.reduce((best, each) => (each.length > best.length ? each : best));
  if (['open', 'arches'].includes(wall.kind)) throw new RangeError(`${room.where} has a door to "${other.name}", and that side is open`);
  if (row.at && nearestOn(wall, row.at).off > 1.5)
    throw new RangeError(`${room.where}: the door at ${row.at} is ${nearestOn(wall, row.at).off.toFixed(1)} m from its wall`);
  const { wide, high } = door.opening,
    room2 = wall.length - wide - JAMB * 2;
  if (room2 < -JAMB)
    throw new RangeError(`${room.where}: a door ${wide.toFixed(2)} m wide does not go into a wall of ${wall.length.toFixed(2)} m`);
  const sill = Math.max(room.y, other?.y ?? room.y);
  const free = (door.glazed && wall.front ? wall.front.levels.at(-1) : wall.y + wall.height) - sill - 0.05; // a glass front may go up through several storeys
  if (high > free)
    throw new RangeError(
      `${room.where}: a door ${high.toFixed(2)} m high does not go into ${door.glazed ? 'a front' : 'a storey'} of ${(free + 0.05).toFixed(1)} m`,
    );
  const isTurned = wall.a !== room.id,
    share = isTurned ? 1 - (row.along ?? 0.5) : (row.along ?? 0.5),
    asked = row.at ? nearestOn(wall, row.at).u : wall.length * share,
    least = Math.min(wall.length / 2, wide / 2 + JAMB),
    behind = [wall.a, wall.b].map(id => storey.rooms.find(each => each.id === id)).filter(each => each && !each.isSky),
    inside = Math.max(least, Math.min(wall.length - least, asked)),
    u = door.barred ? inside : (clearPlace(wall, behind, { walls, wide, asked: inside, least }) ?? inside),
    [x, z] = along(wall.from, wall.to, u),
    [ax, az] = [(wall.to[0] - wall.from[0]) / wall.length, (wall.to[1] - wall.from[1]) / wall.length];
  // `n` is the way through it from a to b, or out of doors
  Object.assign(door, {
    a: wall.a,
    b: wall.b,
    teller: room.id,
    isTurned,
    isOuter,
    wall,
    u,
    x,
    z,
    y: sill,
    ax,
    az,
    nx: -az,
    nz: ax,
    storey: storey.index,
  });
  if (isOuter) {
    // in an outer wall it stands in the middle of its thickness, which lies within the line
    door.x -= (door.nx * wall.thick) / 2;
    door.z -= (door.nz * wall.thick) / 2;
  }
  door.ways = waysOf(door);
  wall.doors.push(door);
  if (wall.kind !== 'outer') wall.holes.push({ kind: 'door', door, u0: u - wide / 2, u1: u + wide / 2, v0: sill, v1: sill + high });
  return door;
}

// Where a room is open to the street or a court, or parted from it by glass alone, its wall is one hole beside its doors.
function outerSide(wall, front) {
  const { side, u0, length, y, height, doors, falls, storey } = wall;
  if (side !== 'open' && side !== 'glass') return [];
  const taken = doors.map(({ u, opening }) => ({ from: u - opening.wide / 2 - JAMB, to: u + opening.wide / 2 + JAMB })),
    { windows, parapet = true } = front.own[front.storeys.indexOf(storey)];
  return leftOf(JAMB, length - JAMB, taken).map(({ from, to }) => ({
    ...(side === 'glass' ? { ...FRONT_DEFAULTS.windows, ...windows, kind: 'window', hood: null, under: null, over: null, panes: [Math.max(1, Math.round((to - from) / 1.3)), 2] } : { kind: 'way' }), // prettier-ignore
    ...{
      u0: u0 + from,
      u1: u0 + to,
      v0: y + (side === 'glass' ? 0.06 : falls && parapet ? PARAPET : 0),
      v1: y + height - GLASS_ENDS,
      storey: front.storeys.indexOf(storey),
    },
  }));
}

// How far on either side of a wall that meets a front its window must keep, before and behind it along the front: as far as the faces within lie, in a sharp corner far.
function besides({ from, to, length, words }, u, inner) {
  const [x, z] = along(from, to, u),
    [ax, az] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length],
    gaps = inner.flatMap(wall => {
      const isFrom = farFrom(wall.from, [x, z]) < NEAR;
      if (!isFrom && farFrom(wall.to, [x, z]) > NEAR) return [];
      const [tip, tail] = isFrom ? [wall.from, wall.to] : [wall.to, wall.from],
        [dx, dz] = [(tail[0] - tip[0]) / wall.length, (tail[1] - tip[1]) / wall.length],
        lean = dx * ax + dz * az,
        steep = Math.max(0.2, Math.abs(dx * az - dz * ax));
      return [[-1, 1].map(side => Math.max(wall.thick / 2, (words.thick * lean * side + wall.thick / 2) / steep))];
    });
  return [0, 1].map(side => Math.max(...gaps.map(gap => gap[side])));
}

// A window that a wall meets from within is two, one on either side of it.
function partedBy(holes, walls, front, { thick, inner }) {
  const ends = walls.flatMap(({ u0, length, storey, y, height }) => [u0, u0 + length].map(u => ({ u, storey, y, height }))),
    known = new Map(); // what lies beside a wall's end is the same for every window it parts
  function gapsAt(end) {
    const { u, storey } = end,
      key = `${storey} ${u}`;
    if (!known.has(key))
      known.set(
        key,
        besides(
          front,
          u,
          inner.filter(wall => wall.storey === storey),
        ).map(gap => (Number.isFinite(gap) ? gap : thick / 2)),
      );
    return known.get(key);
  }
  return holes.flatMap(hole => {
    if (hole.kind !== 'window') return [hole];
    const at = ends.filter(({ u, y, height }) => u > hole.u0 - 1.5 && u < hole.u1 + 1.5 && y < hole.v1 - 0.1 && y + height > hole.v0 + 0.1);
    let pieces = [hole];
    for (const end of at) {
      const { u } = end,
        [before, behind] = gapsAt(end);
      pieces = pieces
        .flatMap(piece => [
          { ...piece, u1: Math.min(piece.u1, u - before) },
          { ...piece, u0: Math.max(piece.u0, u + behind) },
        ])
        .filter(({ u0, u1 }) => u1 - u0 > LEAST_PANE);
    }
    // each piece of a window that stays one, with a post before the wall, knows the whole of it
    return hole.post && pieces.length > 1 ? pieces.map(piece => ({ ...piece, whole: [hole.u0, hole.u1] })) : pieces;
  });
}

/**
 * The doors out of doors alone, of the storeys that have any.
 *
 * @param {{ storeys: object[], style: object, fronts: object[] }} plan
 * @returns {object[]} In the order `wallSteps` has them, without their numbers.
 */
export function outerDoorsOf({ storeys, style, fronts }) {
  return storeys.flatMap(storey => {
    const isOut = told => {
        const to = typeof told === 'string' ? told : told.to;
        return to === undefined || storey.rooms.find(room => room.name === to)?.isSky;
      },
      // (a court that tells of a door into the house has one too)
      rows = storey.rooms.flatMap(room => (room.told.doors ?? []).filter(told => room.isSky || isOut(told)).map(told => ({ told, room })));
    if (!rows.length) return [];
    const walls = atOnce(wallsIn(storey, { style, fronts }));
    return rows.map(({ told, room }) => readDoor(told, room, { storey, walls, style })).filter(({ isOuter }) => isOuter);
  });
}

/**
 * The walls and the doors of all storeys; the fronts get their holes.
 *
 * @param {{ storeys: object[], style: object, fronts: object[], landAt?: (x: number, z: number) => number, who: string }} plan `landAt`, the land outside, metres over its ground floor.
 * @returns {Generator<void, { walls: object[], doors: object[] }>}
 */
export function* wallSteps({ storeys, style, fronts, landAt, who }) {
  const walls = [],
    doors = [];
  for (const storey of storeys) {
    const own = yield* wallsIn(storey, { style, fronts });
    walls.push(...own);
    for (const room of storey.rooms)
      for (const told of room.told.doors ?? []) {
        doors.push(readDoor(told, room, { storey, walls: own, style }));
        yield;
      }
  }
  const outer = walls.filter(({ kind, thick }) => kind === 'outer' && thick);
  for (const wall of walls) if (wall.windows) wall.holes.push(...windowsBetween(wall, outer));
  if (!doors.some(door => door.isOuter && door.b === null)) throw new RangeError(`${who} has no door out of doors: nobody would come in`);
  for (const front of fronts) {
    yield;
    const own = walls.filter(wall => wall.front === front),
      told = own.flatMap(wall =>
        wall.doors.map(door => ({
          door,
          u: wall.u0 + door.u,
          storey: front.storeys.indexOf(wall.storey),
          sill: door.y,
          width: door.opening.wide,
          high: door.opening.high,
        })),
      );
    const sides = own.flatMap(wall => outerSide(wall, front)),
      isFree = hole => !sides.some(side => side.u0 < hole.u1 && side.u1 > hole.u0 && side.v0 < hole.v1 && side.v1 > hole.v0),
      // a room told `blind` has no window, whatever the front has in a row
      blind = own.filter(wall => storeys[wall.storey].rooms.some(room => room.id === wall.a && room.told.blind)),
      isBlind = ({ kind, u0, u1, v0 }) =>
        kind === 'window' &&
        blind.some(
          wall => (u0 + u1) / 2 > wall.u0 && (u0 + u1) / 2 < wall.u0 + wall.length && v0 >= wall.y - 0.01 && v0 < wall.y + wall.height,
        ),
      // the land stands against a wall in a slope: no window looks into it
      isOver = ({ u0, u1, v0 }) =>
        !landAt ||
        [u0, u1].every(u => {
          const [x, z] = along(front.from, front.to, u),
            [ax, az] = along([0, 0], [front.to[1] - front.from[1], front.from[0] - front.to[0]], -CLEAR);
          return landAt(x + ax, z + az) < v0 - OVER_LAND;
        }),
      planned = planFront(
        { ...front.words, storeys: front.own },
        { length: front.length, levels: front.levels, ground: front.lowest, doors: told },
      );
    front.holes = [
      ...partedBy([...planned.filter(hole => hole.kind === 'door' || (isFree(hole) && isOver(hole))), ...sides], own, front, {
        thick: style.thick,
        inner: walls.filter(({ kind }) => kind === 'wall'),
      }),
    ]
      .filter(hole => !isBlind(hole))
      .sort((a, b) => a.u0 - b.u0 || a.v0 - b.v0);
    // each wall has what of a hole lies in it
    for (const wall of own)
      for (const hole of front.holes) {
        if (hole.kind === 'window' && hole.backed) continue;
        const [u0, u1] = [Math.max(hole.u0 - wall.u0, 0), Math.min(hole.u1 - wall.u0, wall.length)],
          [v0, v1] = [Math.max(hole.v0, wall.y), Math.min(hole.v1, wall.y + wall.height)];
        if (u1 - u0 > 0.05 && v1 - v0 > 0.05)
          wall.holes.push({ ...hole, u0, u1, v0, v1, goesDown: v0 > hole.v0 + 0.01, goesUp: v1 < hole.v1 - 0.01 });
      }
  }
  doors.forEach((door, id) => Object.assign(door, { id }));
  return { walls, doors };
}
