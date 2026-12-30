/**
 * The people of a house told by a plan (geometry/premises/building-plan.js): who sits in which room, at what, and at which hours, and who goes along its corridors. From rows of data it finds the
 * seats in the rooms' own furniture, the ways from door to door and the doors and stairs people come by, one storey after another, for `createPlacePeople`.
 *
 * ```js
 * const rooms = { cut: 'z', at: [9], parts: [
 *     { name: 'class', use: 'classroom', doors: ['corridor'] },
 *     { name: 'corridor', doors: [{ at: [0, 10.5] }, { at: [18, 10.5] }] },
 *   ] },
 *   building = readBuilding({ name: 'School', outline: [[0, 0], [0, 12], [18, 12], [18, 0]], storeys: [{ height: 3.4, rooms }] });
 * const rows = [
 *   { room: 'class', does: 'lecture', share: 0.7, hours: [[8.4, 0], [8.5, 1], [12.3, 1], [12.4, 0]] },
 *   { does: 'pass', many: 12 }, // along the corridor
 *   // { room: 'cafe', does: 'wait', line: [[2, 4], [6, 4]], serves: 25 }, a queue from its counter back
 * ];
 * const storeys = peopleIndoors(building, rows, { seed: 3 }).map(options => createPlacePeople(options));
 * ```
 *
 * @level place
 * @need students in the rooms of a building, people in an office, a waiting room, a canteen
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { createOutlineField } from '../../math/plane/outline-field.js';
import { insidePolygon } from '../../math/plane/polygon.js';
import { boxesOfRoom } from '../../geometry/premises/room-boxes.js';
import { fitRoom, isFitted } from '../../geometry/premises/room-fittings.js';
import { buildCell } from '../../geometry/premises/room-faces.js';
import { createPrismField } from '../solids/prism-field.js';
import { beforeClass } from './before-class.js';
import { createFootRoutes, footNet, islandsOf, joinWays } from './foot-net.js';
import { shareAt } from './place-hours.js';
import { PLACE_PEOPLE } from './place-people.js';
import { MOST_SEATS_APART, SEAT_HEIGHT } from './seat-measures.js';

/** What people do in a room, by a word of `does`: what their hands are at, each with how often, and how many minutes one stays. A world adds its own words. */
export const INDOORS = Object.freeze({
  lecture: { at: { write: 5, listen: 6, type: 2 }, minutes: [25, 50] },
  exam: { at: { write: 8, listen: 1 }, minutes: [40, 90] },
  study: { at: { read: 4, write: 3, type: 4, phone: 1 }, minutes: [12, 60] },
  work: { at: { type: 6, write: 2, phone: 1, read: 1 }, minutes: [20, 90] },
  draw: { at: { write: 9, phone: 1, listen: 1 }, minutes: [20, 90] },
  meet: { at: { chat: 5, write: 2, listen: 2 }, minutes: [15, 50] },
  eat: { at: { dine: 6, chat: 3, phone: 1 }, minutes: [8, 25] },
  // over the notes of a night before a jury
  doze: { at: { doze: 1 }, minutes: [20, 60], isAlone: true, isApart: true, busy: 8 },
  // on their feet: before what hangs or stands there, at an easel, at a bench, on a belt that runs, and on a mat
  look: { at: {}, rest: 'look', minutes: [0.5, 3] },
  paint: { at: { paint: 1 }, rest: 'look', minutes: [15, 50], isAlone: true },
  make: { at: {}, rest: 'make', minutes: [8, 40], isAlone: true },
  run: { at: {}, rest: 'run', minutes: [8, 25], isAlone: true, dressedFor: 'sport' },
  stretch: { at: {}, rest: 'stretch', minutes: [20, 50], isAlone: true, dressedFor: 'sport' },
  // among books: along the shelves, over a table of them, and two at one page, of whom the one shows the other something in it
  browse: { at: { browse: 5, leaf: 4 }, rest: 'look', minutes: [2, 7] },
  leaf: { at: { leaf: 1 }, rest: 'bend', minutes: [1.5, 5] },
  show: { at: { leaf: 1, point: 4 }, rest: 'look', minutes: [2, 6] },
  wait: { at: { phone: 5, chat: 3, read: 1, eat: 1 }, minutes: [2, 10] },
  shop: { at: null, minutes: [0.25, 1.4] }, // on their feet before what the room holds, at what is done there, and in the lines at its tills
});

// Who stands before a class talks to it, goes a step, and writes something up now and then.
const TEACHES = { at: { teach: 1 }, minutes: [0.3, 1.1], looksAbout: 0 };

const SEAT_BACK = 0.1, // metres behind the middle of a seat that somebody is put, for the hips to be on it (walking/body-poses.js)
  WALL = 0.5, // metres from a wall along which one walks
  SMALL = 1.1, // half the size up to which a thing is gone round, metres
  ROOM = 0.32, // and how far from it,
  LOW = 0.25, // how low what one steps over is, and
  HIGH = 1.9, // how high what one walks under
  LANE = 0.35, // metres from the middle of a door or a stair to where one comes in, and to the other side, where one goes out, if there is no second one
  STAIRWELL = 40, // square metres under which a room with a stair is nothing but its stairs
  TABLE = 0.75, // metres ahead of a seat to the middle of its table,
  SAME_SPOT = 0.62, // and how near one another the spots two look at are, at one table
  DOORWAY = 0.7, // metres inside a door at which one has come in
  AISLE = 1.5, // metres broad a line told for a shop is, for two with trolleys
  ON_IT = 0.05, // metres from a line within which a door lies on it
  AT_TILL = 1.35, // metres from one to the next in a line with trolleys
  CLEAR = 0.12, // metres from a thing within which nobody stands
  PASSAGES = new Set(['corridor', 'studyCorridor']), // of the uses of a room, those one goes through
  KEPT_OUT = new Set(['toilet', 'squatToilet', 'urinal', 'cubicles', 'pressBench', 'pullTower', 'bulbHoop', 'candleHoop']);

// Whether two sit together: across a table or round its corner, for both look at the same spot of it; or side by side in a row. Never back to back.
function areTogether(one, other, seated) {
  const ahead = ({ x, z, yaw }) => [x + Math.sin(yaw) * TABLE, z + Math.cos(yaw) * TABLE],
    [[ax, az], [bx, bz]] = [ahead(one), ahead(other)],
    apart = Math.hypot(one.x - other.x, one.z - other.z);
  // A shared point ahead means a table for diners, but a shelf between two shoppers.
  const acrossTable = seated && Math.hypot(ax - bx, az - bz) < SAME_SPOT;
  return acrossTable || (apart < MOST_SEATS_APART && Math.cos(one.yaw - other.yaw) > 0.3);
}

// Who sits with whom: ones, twos and threes.
function parties(seats, random, seated, isAlone) {
  if (isAlone) return seats.map(seat => [seat]);
  const left = [...seats],
    found = [];
  while (left.length) {
    const party = [left.shift()],
      wanted = 1 + Math.floor(random() * 3);
    while (party.length < wanted) {
      const beside = left.filter(seat => party.some(other => areTogether(seat, other, seated)));
      if (!beside.length) break;
      const next = beside[Math.floor(random() * beside.length)];
      left.splice(left.indexOf(next), 1);
      party.push(next);
    }
    found.push(party);
  }
  return found;
}

// What those have in their hands who shop where one pays at tills.
const SHOPPERS = Object.freeze({ push: 0.36, basket: 0.34, phone: 0.05 }),
  AROUND = [[0, 0], [CLEAR, 0], [-CLEAR, 0], [0, CLEAR], [0, -CLEAR]]; // prettier-ignore

// How often one comes to a place that is to be so full, 0 to 1, where one stays so many minutes.
const busyOf = (full, [from, to]) => full / ((from + to) / 2);

function drawnFrom(list, many, random) {
  const left = [...list];
  return Array.from({ length: Math.min(many, left.length) }, () => left.splice(Math.floor(random() * left.length), 1)[0]);
}

const middleOf = points => [
  points.reduce((sum, [x]) => sum + x, 0) / points.length,
  points.reduce((sum, [, z]) => sum + z, 0) / points.length,
];

// The same gap for both rooms. A fitted front across an open side can put its door well off centre.
function gapOf({ from, to }, field, put, floor) {
  const length = lengthOf([from, to]),
    point = t => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t],
    clear = t => field.clear(...put(...point(t)), floor, ROOM);
  if (!field || clear(0.5)) return point(0.5);
  const count = Math.ceil(length / 0.15);
  for (let i = 1; i < count / 2; i++) {
    for (const side of [-1, 1]) {
      const at = step => 0.5 + (side * step) / count;
      if (!clear(at(i))) continue;
      let end = i;
      while (end + 1 < count / 2 && clear(at(end + 1))) end++;
      return point(at((i + end) / 2));
    }
  }
  return null;
}

function fieldOf(walls, floor) {
  return walls.length ? createPrismField(walls.map(points => ({ points, y0: floor, y1: floor + HIGH }))) : null;
}

// The line one walks along in a box of a room, with a tap to each of its doors: down the middle of a corridor, before the furniture of a room that has some.
function waysOfBox({ x, z, yaw, wide, deep, doors: hung }, isFurnished, open) {
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)],
    doors = [...hung, ...open.map(([px, pz]) => [(px - x) * cos - (pz - z) * sin, (px - x) * sin + (pz - z) * cos])],
    out = ([u, v]) => [x + u * cos + v * sin, z - u * sin + v * cos],
    isAcross = isFurnished || wide >= deep,
    half = (isAcross ? wide : deep) / 2 - WALL,
    level = isFurnished ? deep / 2 - WALL : 0,
    on = at => (isAcross ? [at, level] : [level, at]),
    clamped = v => Math.max(-half, Math.min(half, v)),
    taps = doors.map(([u, v]) => ({ door: [u, v], at: clamped(isAcross ? u : v) })),
    stops = [...new Set([-half, half, ...taps.map(({ at }) => at)])].sort((a, b) => a - b),
    line = stops.map(at => out(on(at)));
  return {
    line,
    width: Math.max(0.8, Math.min(isFurnished ? 1 : 4, (isAcross ? deep : wide) - 0.4)),
    taps: taps.map(({ door, at }) => [out(on(at)), out(door)]),
    // from the front, along the side wall and in between the rows
    into: (px, pz) => {
      const [dx, dz] = [px - x, pz - z],
        [u, v] = [dx * cos - dz * sin, dx * sin + dz * cos],
        side = (u < 0 ? -1 : 1) * (wide / 2 - WALL * 0.7);
      return isFurnished ? [out([side, level]), out([side, v])] : [];
    },
  };
}

// The place on a line nearest to another place.
const nearestOn = (line, [x, z]) =>
  line.slice(1).reduce((best, [bx, bz], i) => {
    const [ax, az] = line[i],
      [dx, dz] = [bx - ax, bz - az],
      share = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))),
      at = [ax + dx * share, az + dz * share];
    return Math.hypot(at[0] - x, at[1] - z) < Math.hypot(best[0] - x, best[1] - z) ? at : best;
  }, line[0]);

// Where one goes through a door: in its middle, or at each of the doorways of the glass front it stands in.
const passagesOf = ({ x, z, ax, az, ways = [{ off: 0 }] }) => ways.map(({ off }) => [x + ax * off, z + az * off]);

// The lines a row tells one walks along in its room, each door joined to the nearest of them.
function waysAlong(lines, doors, width) {
  const near = spot =>
    lines.map(line => nearestOn(line, spot)).reduce((best, at) => (lengthOf([at, spot]) < lengthOf([best, spot]) ? at : best));
  return lines.map((line, i) => ({
    ...{ line, width, taps: i ? [] : doors.map(door => [near(door), door]).filter(tap => lengthOf(tap) > ON_IT) },
    into: (x, z) => [near([x, z])],
  }));
}

// The points of two lines that are next to one another.
const shortest = (one, other) =>
  one.flatMap(from => other.map(to => [from, to])).reduce((best, pair) => (lengthOf(pair) < lengthOf(best) ? pair : best));
const lengthOf = ([[ax, az], [bx, bz]]) => Math.hypot(ax - bx, az - bz);

// A room with a stair in it through which one goes to another, no shaft of a stair by itself.
const isThrough = ({ doors, walls }, { id }) =>
  [...doors, ...walls.filter(({ kind, falls }) => kind === 'open' && !falls)].filter(({ a, b }) => a === id || b === id).length > 1;

// How many go alone, in twos and in threes: as the seats lie, and those who pass as they do anywhere.
function togetherOf(stays, passing) {
  const sizes = PLACE_PEOPLE.together.map(share => share * passing * 0.6);
  for (const { spots, wanted } of stays) sizes[Math.min(3, spots.length) - 1] += wanted / spots.length;
  const whole = sizes.reduce((sum, many) => sum + many, 0) || 1;
  return sizes.map(many => many / whole);
}

// How many of those who come alone and stay are dressed for what they do here, as for sport; nothing where nobody is.
function dressedOf(stays) {
  const alone = stays.filter(({ spots }) => spots.length === 1),
    many = list => list.reduce((sum, { wanted }) => sum + wanted, 0),
    kitted = alone.filter(({ dressedFor }) => dressedFor);
  return kitted.length ? { dressed: { for: kitted[0].dressedFor, share: many(kitted) / Math.max(1e-6, many(alone)) } } : {};
}

// How many of all are there by the hour, and how many of those sit: as full as the rooms are, and those who pass.
function dayOf(seated, passes) {
  const whole = Math.max(
      1,
      [...seated, ...passes].reduce((sum, { many }) => sum + many, 0),
    ),
    times = [
      ...new Set([0, ...[...seated, ...passes].flatMap(({ hours }) => (Array.isArray(hours) ? hours.map(([hour]) => hour) : []))]),
    ].sort((a, b) => a - b),
    [sitting, going] = [seated, passes].map(rows =>
      times.map(hour => rows.reduce((sum, { many, hours = 1 }) => sum + many * shareAt(hours, hour), 0)),
    );
  return {
    out: times.map((hour, i) => [hour, (sitting[i] + going[i]) / whole]),
    // (whoever only passes finds no seat for them, and goes on)
    stay: times.map((hour, i) => [hour, sitting[i] > 0 ? 0.97 : 0]),
  };
}

// Lines told of one room that no way joins, as those before a row of tills and the one behind it: the shortest way from each to the first, past what stands between.
function linksBetween(lines, ways, isOpen) {
  if (lines.length < 2) return [];
  const net = footNet(joinWays(ways)),
    { nearest } = createFootRoutes(net),
    islands = islandsOf(net),
    parts = new Map();
  for (const line of lines) {
    const island = islands.of[nearest(...line[0]).link];
    parts.set(island, [...(parts.get(island) ?? []), ...line]);
  }
  const [joined, ...others] = parts.values();
  return others.flatMap(points => {
    const link = points
      .flatMap(from => joined.map(to => [from, to]))
      .sort((a, b) => lengthOf(a) - lengthOf(b))
      .find(pair => isOpenAlong(pair, isOpen));
    if (link) joined.push(...points);
    return link ? [{ line: link, width: 1 }] : [];
  });
}
function isOpenAlong([[ax, az], [bx, bz]], isOpen) {
  const count = Math.ceil(Math.hypot(bx - ax, bz - az) / ROOM);
  return Array.from({ length: count + 1 }, (_, i) => i / Math.max(1, count)).every(t => isOpen(ax + (bx - ax) * t, az + (bz - az) * t));
}

// The parts of a storey no way leads between, a clinic beside a café: each has its own ways, doors, seats and hours. Where only one way leads in, one goes out by it too.
function partsOf(ways, { doors, stays, seated, passes, queues, posts }) {
  const net = footNet(ways),
    { nearest } = createFootRoutes(net),
    islands = islandsOf(net),
    onIsland = (x, z) => islands.of[nearest(x, z).link],
    parts = [...new Set(islands.of)]
      .map(island => ({
        ways: ways.filter(({ line: [[x, z]] }) => onIsland(x, z) === island),
        doors: doors.filter(({ x, z }) => onIsland(x, z) === island),
        stays: stays.filter(({ spots: [{ x, z }], by }) => onIsland(...(by[0] ?? [x, z])) === island),
        queues: queues.filter(({ line }) => onIsland(...line.at(-1)) === island),
        seated: seated.filter(({ at }) => onIsland(...at) === island),
        posts: posts.filter(({ spots }) => onIsland(...spots[0]) === island),
        passes: [],
        long: net.links.reduce((sum, { length }, link) => sum + (islands.of[link] === island ? length : 0), 0),
      }))
      .filter(part => part.doors.length)
      .sort((a, b) => b.long - a.long);
  if (parts.length) parts[0].passes = passes; // those who only go along do so where the ways are longest
  for (const part of parts)
    if (part.doors.length === 1) {
      const [door] = part.doors,
        [cos, sin] = [Math.cos(door.yaw ?? 0), Math.sin(door.yaw ?? 0)];
      part.doors = [-LANE, LANE].map(aside => ({ ...door, x: door.x + cos * aside, z: door.z - sin * aside }));
    }
  return parts.filter(part => part.stays.length || part.queues.length || part.posts.length || part.passes.length);
}

/**
 * Finds where people are in a house, as plain data that a worker can hand over: reading its rooms takes some tenths of a second, which no page that is drawn has the time for.
 * People enter and leave by stairs and unbarred outer doors.
 *
 * @param {ReturnType<typeof import('../../geometry/premises/building-plan.js').readBuilding>} building
 * @param {{ storey?: number, room?: string, does?: string | Record<string, number>, line?: number[][], serves?: number, spots?: number[][], rest?: string, busy?: number, isAlone?: boolean, isApart?: boolean, works?: string, share?: number, many?: number, minutes?: number[], hours?: number | [number, number][], seats?: string[], along?: number[][][], teacher?: string, staff?: boolean }[]} rows Each a `room` by its name on a
 *   `storey` (0, the ground floor, unless told), what they do there, a word of `INDOORS` or its own weights, and what `share` of the seats is taken or how `many` people there are; `hours` when,
 *   as `shareAt` reads them; `seats` only on these things. Who does `shop` stands before the shelves and counters of the room and waits at its tills (the `stands` of its things); `along`, lines `[[x, z], ...]` in the plan's own metres, are where one walks in a room, in place of the
 *   way along its front: of a room of a shape, or with things in it that the plain ones would go through, or the aisles of a market. Two that no way joins, before a row of tills and behind it, get the shortest way between them. `[]` where the lines told with another room go on through this one. A row that `does: 'pass'` tells how many go along the corridors at its `hours`, and with a `room` and its `along` only where one goes there.
 *   In place of the seats a row tells `spots`, `[x, z, yaw, height]` in the plan's metres, and how they `rest` there (`wait` unless told, `look`, `phone`, `bend`, `talk`, `ground`, `cross`); or the `line` people wait in, from the counter back, and how many seconds each is served, `serves`.
 *   Behind the counters and at the tills of each room so named somebody works, as long as anyone comes; not with `staff: false`.
 *   With a `teacher`, the name of a look, somebody stands before those who sit there and at the board, at the same hours.
 * @param {object} [o]
 * @param {number} [o.seed=0] The same seed gives the same people.
 * @param {typeof INDOORS} [o.doings=INDOORS]
 * @param {import('../../runtime/kinds/kinds.js').KindList} [o.kinds] The world's own list of things, where a page has more than one world.
 * @returns {object[]} For each storey with people, and each part of it no way leads to from the others, what {@link indoorsOf} takes; `posts` among it are those who work or teach there, for `createPosts`.
 * @throws {Error} Where a row names a room that is not there.
 */
export function readIndoors(building, rows, { seed = 0, doings = INDOORS, kinds } = {}) {
  const [bx, bz] = building.at,
    [cos, sin] = [Math.cos(building.turn), Math.sin(building.turn)],
    put = (x, z) => [bx + x * cos + z * sin, bz - x * sin + z * cos],
    random = mulberry32(seed + 5077),
    floors = new Map(),
    isApart = ({ does, isApart: told }) => Boolean(told ?? doings[does]?.isApart);
  const floorOf = room => {
    if (!floors.has(room.id)) {
      // (by its number: where a room's middle is open to the one below there are fewer cells than rooms)
      const cell = building.cells.find(({ id }) => id === room.cell) ?? building.cells.find(({ rooms }) => rooms?.includes(room.id));
      for (const [id, floor] of buildCell(building, cell).floors) floors.set(id, floor);
    }
    return floors.get(room.id);
  };
  const storeys = [...new Set(rows.map(({ storey = 0 }) => storey))];
  return storeys.flatMap(storey => {
    const here = rows.filter(row => (row.storey ?? 0) === storey),
      // Balance short visits at shelves against long meals on the same floor.
      hasShops = here.some(row => doings[row.does]?.at === null),
      rooms = building.rooms.filter(room => room.storey === storey),
      { y } = rooms[0],
      stairs = new Set(building.stairs.flatMap(({ room, above }) => [room, above])),
      told = new Set(here.map(({ room }) => room)),
      ways = [],
      doors = [],
      stays = [],
      queues = [],
      posts = [],
      blocks = [],
      walls = [],
      toldLines = [], // of each room, the lines told for it
      raised = []; // what is walked on over the storey's floor: a room's raised part, the rows of a hall
    const seated = [],
      fittedRooms = [],
      wantedOf = new Map(); // of the seats of each stay, how many are wanted
    for (const row of here)
      if (row.room && !rooms.some(({ name }) => name === row.room))
        throw new Error(`peopleIndoors: storey ${storey} has no room "${row.room}"`);
    for (const room of rooms) {
      const isPlain = !room.told.over && (PASSAGES.has(room.told.use) || (!room.told.use && !room.told.hall));
      if (!isPlain && !told.has(room.name)) continue;
      const within = floorOf(room),
        boxes = boxesOfRoom(building, room, within),
        isPassage = isPlain && !(stairs.has(room.id) && boxes[0].wide * boxes[0].deep < STAIRWELL && !isThrough(building, room));
      if (!isPassage && !told.has(room.name)) continue;
      const { seats, solids, stands } = isFitted(building, room)
        ? fitRoom(building, room, within, { detail: 2, list: kinds })
        : { seats: [], solids: [], stands: [] };
      fittedRooms.push({ room, within, boxes, isPassage, fitted: { seats, solids, stands } });
      for (const { points, y0, y1, floor } of solids) {
        if (floor) raised.push({ points: points.map(([px, pz]) => put(px, pz)), high: y1 - y });
        if (floor || y0 > y + HIGH || y1 < y + LOW) continue;
        const [mx, mz] = middleOf(points),
          half = Math.max(...points.map(([px, pz]) => Math.hypot(px - mx, pz - mz))),
          [x, z] = put(mx, mz);
        if (half < SMALL) blocks.push({ x, z, r: half + ROOM });
        else walls.push(points.map(([px, pz]) => put(px, pz)));
      }
    }
    const field = fieldOf(walls, building.y + y),
      openings = new Map();
    for (const { room, within, boxes, isPassage, fitted } of fittedRooms) {
      const open = [];
      for (const wall of building.walls) {
        if (wall.kind !== 'open' || wall.falls || (wall.a !== room.id && wall.b !== room.id)) continue;
        if (!openings.has(wall)) openings.set(wall, gapOf(wall, field, put, building.y + y));
        const gap = openings.get(wall);
        if (gap) open.push(gap);
      }
      const led = here.filter(row => row.room === room.name && row.along),
        along = led.length ? led.flatMap(row => row.along) : null,
        hung = building.doors.filter(({ a, b }) => a === room.id || b === room.id).flatMap(passagesOf),
        isShop = led.some(({ does }) => doings[does]?.at === null),
        lines = along
          ? waysAlong(along, [...hung, ...open], isShop ? AISLE : 1)
          : boxes.slice(0, isPassage ? 3 : 1).map((box, i) => waysOfBox(box, !isPassage, i ? [] : open));
      if (along) toldLines.push(lines.map(({ line }) => line.map(([px, pz]) => put(px, pz))));
      lines.forEach(({ line, width, taps }, i) => {
        ways.push({ line: line.map(([px, pz]) => put(px, pz)), width });
        // (a room of two boxes: its doors are reached from the larger, and the others from there)
        const links = i && !along ? [shortest(line, lines[0].line)] : taps;
        for (const link of links) ways.push({ line: link.map(([px, pz]) => put(px, pz)), width: 1 });
      });
      const staffed = here.find(({ room: name, does, staff }) => name === room.name && does !== 'pass' && staff !== false);
      if (staffed) posts.push(...postsOf(fitted.stands, staffed));
      // (what stands against a wall has a side nobody can come to)
      const isInRoom = ({ x, z }) => within.some(points => insidePolygon(points, x, z));
      const kept = new Set(); // the seats of who sits apart from the others there
      for (const row of here
        .filter(({ room: name, does }) => name === room.name && does !== 'pass')
        .sort((a, b) => isApart(b) - isApart(a))) {
        const own = typeof row.does === 'string' ? doings[row.does] : { at: row.does, minutes: [5, 20] };
        if (!own) throw new Error(`peopleIndoors: nobody knows how to "${row.does}"; there are ${Object.keys(doings).join(', ')}`);
        if (row.line) {
          const line = row.line.map(([px, pz]) => put(px, pz)),
            most = row.many ?? Math.round(lengthOf([line[0], line.at(-1)]) / PLACE_PEOPLE.queue.apart);
          queues.push({ line, serves: row.serves, hours: row.hours, busy: row.busy ?? 6 });
          seated.push({ many: most, hours: row.hours, at: line.at(-1) });
          continue;
        }
        if (own.at === null) {
          shoppers({ row, own, fitted, y, within, frame: lines[0] });
          continue;
        }
        const rest = row.rest ?? own.rest ?? (row.spots ? 'wait' : 'sit'),
          noted = row.spots?.map(([x, z, yaw = 0, up = 0]) => ({ x, z, yaw, y: y + up, isStation: true })) ?? fitted.seats.filter(isInRoom),
          // (nobody sits down on a belt, nor runs on a chair)
          free = noted.filter(
            seat =>
              (seat.isStation ?? false) === (rest !== 'sit') &&
              !seat.tipped &&
              !kept.has(seat) &&
              !KEPT_OUT.has(seat.thing) &&
              (!row.seats || row.seats.includes(seat.thing)),
          ),
          seats = isApart(row) ? drawnFrom(free, row.many ?? 1, random) : free,
          wanted = Math.min(seats.length, row.many ?? Math.round(seats.length * (row.share ?? 0.5))),
          minutes = row.minutes ?? own.minutes,
          busy = row.busy ?? own.busy ?? (hasShops ? busyOf(wanted / Math.max(1, seats.length), minutes) : 1),
          [frame] = lines;
        if (isApart(row)) for (const seat of seats) kept.add(seat);
        if (row.teacher) {
          const spots = beforeClass({ seats: free, solids: fitted.solids, floor: within, y });
          if (spots.length)
            posts.push({
              ...{ look: row.teacher, hours: row.hours, ...TEACHES, y: building.y + y },
              spots: spots.map(([px, pz, yaw, ...at]) => [...put(px, pz), yaw + building.turn, ...at]),
            });
        }
        seated.push({ many: wanted, hours: row.hours, at: put(...(frame?.line[0] ?? middleOf(within[0]))) });
        for (const party of parties(seats, random, rest === 'sit', row.isAlone ?? own.isAlone)) {
          const spots = party.map(seat => {
            if (seat.isStation) {
              const [x, z] = put(seat.x, seat.z);
              return { x, z, y: building.y + seat.y, yaw: seat.yaw + building.turn };
            }
            const { support } = seat,
              perch = (support?.drop ?? seat.y - y) - SEAT_HEIGHT,
              [x, z] = put(seat.x - Math.sin(seat.yaw) * SEAT_BACK, seat.z - Math.cos(seat.yaw) * SEAT_BACK);
            return {
              x, z, y: building.y + seat.y - SEAT_HEIGHT, yaw: seat.yaw + building.turn,
              ...(support && { footAhead: SEAT_BACK + support.ahead, perch }),
              ...(seat.desk && { perch, table: seat.desk + SEAT_HEIGHT - (seat.y - y), aside: 0.45 }),
            };
          }); // prettier-ignore
          stays.push({
            ...{ spots, rest, at: own.at, minutes, hours: row.hours, busy, roofed: true },
            ...(own.dressedFor && { dressedFor: own.dressedFor }),
            ...(row.works && { works: row.works }),
            by: frame ? frame.into(party[0].x, party[0].z).map(point => put(...point)) : [],
          });
          wantedOf.set(stays.at(-1), (party.length * wanted) / Math.max(1, seats.length));
        }
      }
    }
    // Who works behind the counters and at the tills of a room, as long as anyone comes there.
    function postsOf(stands, { hours }) {
      return stands
        .filter(({ staff }) => staff)
        .map(({ staff: look, x: px, z: pz, y: py, yaw, does: { rest = 0, ...at } }) => ({
          ...{ look, at: { ...at, '': rest }, y: building.y + py, spots: [[...put(px, pz), yaw + building.turn]] },
          ...(Array.isArray(hours) && { hours: hours.map(([hour, share]) => [hour, share > 0 ? 1 : 0]) }),
        }));
    }
    // Who shops: before what the room holds, wherever nothing stands in the way, and in the lines at its tills.
    function shoppers({ row, own, fitted, y: level, within, frame }) {
      const bars = fitted.solids.filter(({ y0, y1, floor }) => !floor && y0 < level + HIGH && y1 > level + LOW),
        obstacle = createOutlineField(
          bars.map(({ points }) => points),
          { cell: 4 },
        ),
        isOpen = ({ x, z }) => within.some(part => insidePolygon(part, x, z)) && AROUND.every(([dx, dz]) => obstacle(x + dx, z + dz) < 0),
        all = fitted.stands.filter(stand => !stand.staff && (!row.seats || row.seats.includes(stand.thing))),
        spots = all.filter(stand => !stand.line && isOpen(stand)),
        wanted = Math.min(spots.length, row.many ?? Math.round(spots.length * (row.share ?? 0.25)));
      if (wanted) seated.push({ many: wanted, hours: row.hours, at: put(spots[0].x, spots[0].z) });
      const busy = busyOf(wanted / Math.max(1, spots.length), row.minutes ?? own.minutes);
      for (const party of parties(spots, random, false)) {
        stays.push({
          spots: party.map(({ x: px, z: pz, y: py, yaw, reach }) => {
            const [x, z] = put(px, pz);
            return { x, z, y: building.y + py, yaw: yaw + building.turn, reach };
          }),
          ...{
            busy: row.busy ?? busy,
            rest: 'wait',
            at: party[0].does,
            minutes: row.minutes ?? own.minutes,
            hours: row.hours,
            roofed: true,
          },
          by: frame ? frame.into(party[0].x, party[0].z).map(point => put(...point)) : [],
        });
        wantedOf.set(stays.at(-1), (party.length * wanted) / spots.length);
      }
      for (const { line, through } of all)
        if (line)
          queues.push({
            line: line.map(point => put(...point)),
            through: through.map(point => put(...point)),
            apart: AT_TILL,
            hours: row.hours,
          });
    }
    for (const lines of toldLines) ways.push(...linksBetween(lines, ways, (x, z) => !field || field.clear(x, z, building.y + y, ROOM)));
    const passes = here.filter(({ does }) => does === 'pass').map(({ many = 12, hours }) => ({ many, hours }));
    for (const door of building.doors) {
      const { a, b, nx, nz, isOuter, barred, storey: on } = door;
      if (on !== storey || !isOuter || barred) continue; // (nobody comes by one that is shut for good)
      const side = a === null ? 1 : b === null ? -1 : 0,
        yaw = Math.atan2(nx * side, nz * side) + building.turn;
      if (side) for (const [x, z] of passagesOf(door).map(spot => put(...spot))) doors.push({ x, z, yaw, behind: -DOORWAY, busy: 2 });
    }
    // up the stairs of this storey, and down those that come up to it
    for (const { room, above, mouth, storey: on } of building.stairs) {
      if (on !== storey && on !== storey - 1) continue;
      const own = rooms.find(({ id }) => id === (on === storey ? room : above)),
        [mx, mz] = Array.isArray(mouth) && typeof mouth[0] === 'number' ? mouth : middleOf((Array.isArray(mouth?.[0]) ? mouth : floorOf(own)[0]) ?? [[0, 0]]),
        [x, z] = put(mx, mz);
      if (!doors.some(door => Math.hypot(door.x - x, door.z - z) < 1)) doors.push({ x, z, busy: 1 });
    } // prettier-ignore
    return partsOf(joinWays(ways), { doors, stays, seated, passes, queues, posts }).map((part, i) => {
      const [count, passing] = [part.seated, part.passes].map(own => own.reduce((sum, { many }) => sum + many, 0)),
        shares = part.stays.map(stay => ({ ...stay, wanted: wantedOf.get(stay) }));
      return {
        ...{ ways: part.ways, doors: part.doors, stays: part.stays, queues: part.queues, posts: part.posts, blocks },
        ...{ seed: seed + storey + i * 101, count: count + passing, floor: building.y + y, walls, raised },
        day: dayOf(part.seated, part.passes),
        manners: {
          ...{ ...PLACE_PEOPLE, together: togetherOf(shares, passing), settlers: count / Math.max(1, count + passing) },
          ...dressedOf(shares),
          ...(part.queues.some(queue => queue.through) && { carries: SHOPPERS }),
        },
        seen: 60,
      };
    });
  });
}

/**
 * The options of `createPlacePeople` for one storey.
 *
 * @param {ReturnType<typeof readIndoors>[number]} storey Its `floor`, metres, the outlines of what is too large to go round (`walls`) and of what is walked on over it (`raised`), and the rest of the options.
 * @returns {object} In the world: its `ways`, `doors`, `stays`, `queues`, `blocks`, `heightAt`, `posts` (who works there, for `createPosts`), `day`, `count` and `seed`.
 */
export function indoorsOf({ floor, walls, raised = [], ...storey }) {
  // All these outlines already passed the height check. One index serves the route and the steps that stray from it.
  const obstacles = fieldOf(walls, floor);
  return {
    ...storey,
    heightAt(x, z) {
      let up = 0;
      for (const { points, high } of raised) if (high > up && insidePolygon(points, x, z)) up = high;
      return floor + up;
    },
    isFree: (x, z) => !obstacles || obstacles.clear(x, z, floor, 0),
    obstacles,
  };
}

/**
 * Both at once, here and now.
 *
 * @param {Parameters<typeof readIndoors>} told As `readIndoors` takes it.
 * @returns {ReturnType<typeof indoorsOf>[]} One for each storey with people.
 */
export const peopleIndoors = (...told) => readIndoors(...told).map(indoorsOf);
