/**
 * The people of a house told by a plan (geometry/premises/building-plan.js): who sits in which room, at what, and at which hours, and who goes along its corridors. From rows of data it finds the
 * seats in the rooms' own furniture, the ways from door to door and the doors and stairs people come by, one storey after another, for `createPlacePeople`. Where nobody sits on a chair, a hall
 * with a carpet, a studio with mats, a row tells the places on its floor itself (`stays`, as place-spots.js lays them).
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
 *   // a yoga lesson would be: { room: 'studio', stays: inRows({ x: 4, z: 7, yaw: Math.PI, wide: 6, rows: 3, deep: 2, rest: 'heels' }), hours: [[18, 0], [18.2, 1], [19, 1], [19.1, 0]] }
 *   // { room: 'cafe', does: 'wait', line: [[2, 4], [6, 4]], serves: 25 }, a queue from its counter back
 * ];
 * const storeys = peopleIndoors(building, rows, { seed: 3 }).map(options => createPlacePeople(options));
 * ```
 *
 * Where a row names `looks`, those of it are dressed so, a crowd of their own on that storey: the one before the rows in a gown, a women's gallery, nurses among visitors.
 *
 * @level place
 * @need students in the rooms of a building, people in an office, a waiting room, a canteen
 * @need a hall whose people kneel, sit or stand on its floor: a mosque, a temple, a studio, a gymnasium
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { insidePolygon } from '../../math/plane/polygon.js';
import { boxesOfRoom } from '../../geometry/premises/room-boxes.js';
import { fitRoom, isFitted } from '../../geometry/premises/room-fittings.js';
import { buildCell } from '../../geometry/premises/room-faces.js';
import { beforeClass } from './before-class.js';
import { createFootRoutes, footNet, islandsOf, joinWays } from './foot-net.js';
import { createPrismField } from '../solids/prism-field.js';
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
  paint: { at: {}, rest: 'paint', minutes: [15, 50], isAlone: true },
  make: { at: {}, rest: 'make', minutes: [8, 40], isAlone: true },
  run: { at: {}, rest: 'run', minutes: [8, 25], isAlone: true, dressedFor: 'sport' },
  stretch: { at: {}, rest: 'stretch', minutes: [20, 50], isAlone: true, dressedFor: 'sport' },
  // among books: along the shelves, over a table of them, and two at one page, of whom the one shows the other something in it
  browse: { at: { browse: 5, leaf: 4 }, rest: 'look', minutes: [2, 7] },
  leaf: { at: { leaf: 1 }, rest: 'bend', minutes: [1.5, 5] },
  show: { at: { leaf: 1, point: 4 }, rest: 'look', minutes: [2, 6] },
  wait: { at: { phone: 5, chat: 3, read: 1, eat: 1 }, minutes: [2, 10] },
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
  BODY = 1.2, // how high whoever rests on the floor reaches, metres,
  FLAT = 0.04, // how thick what they rest on may be: a carpet, a mat,
  BESIDE = 0.3, // and how near they are to what stands there
  BEHIND = 0.55, // metres behind a row that one comes along it
  DOORWAY = 0.7, // metres inside a door at which one has come in
  PASSAGES = new Set(['corridor', 'studyCorridor']), // of the uses of a room, those one goes through
  KEPT_OUT = new Set(['toilet', 'squatToilet', 'urinal', 'cubicles', 'pressBench', 'pullTower', 'bulbHoop', 'candleHoop']);

// Whether two sit together: across a table or round its corner, for both look at the same spot of it; or side by side in a row. Never back to back.
function areTogether(one, other) {
  const ahead = ({ x, z, yaw }) => [x + Math.sin(yaw) * TABLE, z + Math.cos(yaw) * TABLE],
    [[ax, az], [bx, bz]] = [ahead(one), ahead(other)],
    apart = Math.hypot(one.x - other.x, one.z - other.z);
  return Math.hypot(ax - bx, az - bz) < SAME_SPOT || (apart < MOST_SEATS_APART && Math.cos(one.yaw - other.yaw) > 0.3);
}

// Who sits with whom: ones, twos and threes.
function parties(seats, random, isAlone) {
  if (isAlone) return seats.map(seat => [seat]);
  const left = [...seats],
    found = [];
  while (left.length) {
    const party = [left.shift()],
      wanted = 1 + Math.floor(random() * 3);
    while (party.length < wanted) {
      const beside = left.filter(seat => party.some(other => areTogether(seat, other)));
      if (!beside.length) break;
      const next = beside[Math.floor(random() * beside.length)];
      left.splice(left.indexOf(next), 1);
      party.push(next);
    }
    found.push(party);
  }
  return found;
}

// Whether nothing stands where one would rest.
function isClear({ x, z }, solids, floor) {
  const stands = ({ points, y0, y1, floor: isFloor }) => !isFloor && y0 < floor + BODY && y1 > floor + FLAT;
  const near = ([ax, az], [cx, cz]) => {
    const [dx, dz] = [cx - ax, cz - az],
      t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(ax + dx * t - x, az + dz * t - z) < BESIDE;
  };
  return !solids.some(one => stands(one) && (insidePolygon(one.points, x, z) || one.points.some((point, i) => near(point, one.points[(i + 1) % one.points.length]))));
} // prettier-ignore
function drawnFrom(list, many, random) {
  const left = [...list];
  return Array.from({ length: Math.min(many, left.length) }, () => left.splice(Math.floor(random() * left.length), 1)[0]);
}

const middleOf = points => [
  points.reduce((sum, [x]) => sum + x, 0) / points.length,
  points.reduce((sum, [, z]) => sum + z, 0) / points.length,
];

// The line one walks along in a box of a room, with a tap to each of its doors: down the middle of a corridor, before the furniture of a room that has some,
// and behind those who pray in rows: nobody passes before them.
function waysOfBox({ x, z, yaw, wide, deep, doors: hung }, isFurnished, open, praying) {
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)],
    doors = [...hung, ...open.map(([px, pz]) => [(px - x) * cos - (pz - z) * sin, (px - x) * sin + (pz - z) * cos])],
    out = ([u, v]) => [x + u * cos + v * sin, z - u * sin + v * cos],
    isAcross = isFurnished || wide >= deep,
    half = (isAcross ? wide : deep) / 2 - WALL,
    level = isFurnished ? (praying && Math.cos(praying.yaw - yaw) > 0 ? -1 : 1) * (deep / 2 - WALL) : 0,
    on = at => (isAcross ? [at, level] : [level, at]),
    clamped = v => Math.max(-half, Math.min(half, v)),
    taps = doors.map(([u, v]) => ({ door: [u, v], at: clamped(isAcross ? u : v) })),
    stops = [...new Set([-half, half, ...taps.map(({ at }) => at)])].sort((a, b) => a - b),
    line = stops.map(at => out(on(at)));
  return {
    line,
    width: Math.max(0.8, Math.min(isFurnished ? 1 : 4, (isAcross ? deep : wide) - 0.4)),
    taps: taps.map(({ door, at }) => [out(on(at)), out(door)]),
    // from there, along the side wall and in between the rows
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
function waysAlong(lines, doors) {
  const near = spot =>
    lines.map(line => nearestOn(line, spot)).reduce((best, at) => (lengthOf([at, spot]) < lengthOf([best, spot]) ? at : best));
  return lines.map((line, i) => ({
    ...{ line, width: 1, taps: i ? [] : doors.map(door => [near(door), door]) },
    into: (x, z) => [near([x, z])],
  }));
}

// The points of two lines that are next to one another.
const shortest = (one, other) =>
  one.flatMap(from => other.map(to => [from, to])).reduce((best, pair) => (lengthOf(pair) < lengthOf(best) ? pair : best));
const lengthOf = ([[ax, az], [bx, bz]]) => Math.hypot(ax - bx, az - bz);

// A room with a stair in it through which one goes to another, no shaft of a stair by itself.
const isThrough = ({ doors, walls }, { id }, routedRooms) =>
  [...doors, ...walls.filter(({ kind, falls }) => kind === 'open' && !falls)].filter(
    ({ a, b }) => (a === id && routedRooms.has(b)) || (b === id && routedRooms.has(a)),
  ).length > 1;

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
    stay: times.map((hour, i) => [hour, sitting[i] > 0 ? (going[i] > 0 ? 0.97 : 1) : 0]),
  };
}

// The parts of a storey no way leads between, a clinic beside a café: each has its own ways, doors, seats and hours. Where only one way leads in, one goes out by it too.
function partsOf(ways, { doors, stays, queues, seated, passes }) {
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
  return parts.filter(part => part.stays.length || part.queues.length || part.passes.length);
}

/**
 * Finds where people are in a house, as plain data that a worker can hand over: reading its rooms takes some tenths of a second, which no page that is drawn has the time for.
 *
 * @param {ReturnType<typeof import('../../geometry/premises/building-plan.js').readBuilding>} building
 * @param {{ storey?: number, room?: string, does?: string | Record<string, number>, spots?: number[][], rest?: string, along?: number[][][], line?: number[][], serves?: number, stays?: import('./place-spots.js').Stay[], share?: number, many?: number, minutes?: number[], hours?: number | [number, number][], seats?: string[], rite?: { name: string, hours?: number | [number, number][] }, looks?: string[], teacher?: string }[]} rows Each a `room` by its name on a
 *   `storey` (0, the ground floor, unless told), what they do there, a word of `INDOORS` or its own weights, and what `share` of the seats is taken or how `many` people there are; `hours` when,
 *   as `shareAt` reads them; `seats` only on these things. With `stays` nobody is on the seats, but on these spots, in the building's own frame and `y` over the room's floor: those in what stands there are left out, and
 *   a stay keeps what it tells itself of its `rest`, `at`, `minutes`, `hours` and `rite`; `share` is of all of them then. `rite` is what all of a row keep together (`RITES`, motion/people/rites.js), on their seats too. `looks` names what those of the row wear, one of these each, among the looks of the world's people (`dressedPeople`). A row that `does: 'pass'` tells how many go along the corridors at its `hours`.
 *   Instead of seats a row can give `spots`, `[x, z, yaw, height]` in plan metres, and how people `rest` there (`look`, `talk`, `ground`, `cross`), or a queue `line` from the counter back with `serves` seconds per person.
 *   With a `teacher`, the name of a look, somebody stands before those who sit there and at the board, at the same hours.
 *   `along`, of the first row of a room, are the lines one walks
 *   along in it, for a room of a shape or with things in it that the plain ones would go through.
 * @param {object} [o]
 * @param {number} [o.seed=0] The same seed gives the same people.
 * @param {typeof INDOORS} [o.doings=INDOORS]
 * @param {import('../../runtime/kinds/kinds.js').KindList} [o.kinds] The world's own list of things, where a page has more than one world.
 * @returns {object[]} For each storey with people, and each part of it no way leads to from the others, what {@link indoorsOf} takes for each list of `looks`. `posts` are its teachers, for `createPosts`.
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
  const fits = new Map(),
    fittingsOf = (room, within) => {
      if (!fits.has(room.id)) fits.set(room.id, isFitted(building, room) ? fitRoom(building, room, within, { detail: 2, list: kinds }) : { seats: [], solids: [] });
      return fits.get(room.id);
    }; // prettier-ignore
  // Those of a storey who are dressed out of one list are a crowd.
  const crowds = new Map();
  for (const row of rows) {
    const { storey = 0, looks = [] } = row,
      key = `${storey} ${looks.join()}`;
    if (!crowds.has(key)) crowds.set(key, { storey, looks, here: [] });
    crowds.get(key).here.push(row);
  }
  return [...crowds.values()].flatMap(({ storey, looks, here }, nth) => {
    const others = rows.filter(row => (row.storey ?? 0) === storey),
      rooms = building.rooms.filter(room => room.storey === storey),
      base = building.storeys[storey].y,
      levels = rooms.flatMap(room => {
        const floors = room.told.floorRise ? room.parts.map(points => ({ points, y0: base, y1: room.y })) : [];
        if (room.court) floors.push(...room.court.floors);
        for (const approach of room.approaches ?? []) floors.push(...approach.floors);
        return floors.map(({ points, y0, y1 }) => ({
          points: points.map(([x, z]) => put(x, z)),
          y0: building.y + y0,
          y1: building.y + y1,
          floor: true,
        }));
      }),
      stairs = new Set(building.stairs.flatMap(({ room, above }) => [room, above])),
      stairwells = new Set(),
      routed = new Set(),
      told = new Set(here.map(({ room }) => room)),
      // The other side of a stairwell may belong to a separate group. Only count exits this group can reach.
      resting = new Set(others.filter(row => row.stays).map(row => row.room)),
      plain = room => !resting.has(room.name) && (PASSAGES.has(room.told.use) || (!room.told.use && !room.told.hall)),
      routedRooms = new Set([null, ...rooms.filter(room => plain(room) || told.has(room.name)).map(room => room.id)]),
      ways = [],
      doors = [],
      stays = [],
      queues = [],
      blocks = [],
      walls = [],
      lessons = []; // who stands before a class
    const seated = [],
      wantedOf = new Map(); // of the seats of each stay, how many are wanted
    for (const row of here)
      if (row.room && !rooms.some(({ name }) => name === row.room))
        throw new Error(`peopleIndoors: storey ${storey} has no room "${row.room}"`);
    for (const room of rooms) {
      const { y } = room,
        praying = others
          .flatMap(({ room: name, stays: own = [], rite }) => (name === room.name ? own.filter(stay => stay.rite ?? rite) : []))
          .map(({ spots: [{ yaw = 0 }] }) => ({ yaw }))[0],
        isPlain = plain(room); // Nobody walks through a row on the floor.
      if (!isPlain && !told.has(room.name)) continue;
      const within = floorOf(room),
        boxes = boxesOfRoom(building, room, within),
        isPassage =
          isPlain && !(stairs.has(room.id) && boxes[0].wide * boxes[0].deep < STAIRWELL && !isThrough(building, room, routedRooms));
      if (!isPassage && !told.has(room.name)) {
        stairwells.add(room.id);
        continue;
      }
      routed.add(room.id);
      // where nothing but air is between two rooms, one goes over in the middle
      const open = building.walls
          .filter(({ a, b, kind, falls }) => kind === 'open' && !falls && (a === room.id || b === room.id))
          .map(({ from, to }) => middleOf([from, to])),
        along = here.find(row => row.room === room.name && row.along)?.along,
        hung = building.doors.filter(({ a, b }) => a === room.id || b === room.id).flatMap(passagesOf),
        lines = along
          ? waysAlong(along, [...hung, ...open])
          : boxes.slice(0, isPassage ? 3 : 1).map((box, i) => waysOfBox(box, !isPassage, i ? [] : open, praying)),
        fitted = fittingsOf(room, within);
      lines.forEach(({ line, width, taps }, i) => {
        ways.push({ line: line.map(([px, pz]) => put(px, pz)), width });
        // (a room of two boxes: its doors are reached from the larger, and the others from there)
        const links = i && !along ? [shortest(line, lines[0].line)] : taps;
        for (const link of links) ways.push({ line: link.map(([px, pz]) => put(px, pz)), width: 1 });
      });
      for (const steps of [room.court, ...(room.approaches ?? [])])
        if (steps) for (const rail of steps.rails) walls.push(rail.points.map(([px, pz]) => put(px, pz)));
      for (const { points, y0, y1, floor } of fitted.solids) {
        if (floor) levels.push({ points: points.map(([px, pz]) => put(px, pz)), y0: building.y + y0, y1: building.y + y1, floor });
        if (floor || y0 > y + HIGH || y1 < y + LOW) continue;
        const [mx, mz] = middleOf(points),
          half = Math.max(...points.map(([px, pz]) => Math.hypot(px - mx, pz - mz))),
          [x, z] = put(mx, mz);
        if (half < SMALL) blocks.push({ x, z, r: half + ROOM });
        else walls.push(points.map(([px, pz]) => put(px, pz)));
      }
      // (what stands against a wall has a side nobody can come to)
      const isInRoom = ({ x, z }) => within.some(points => insidePolygon(points, x, z));
      const kept = new Set(); // the seats of who sits apart from the others there
      for (const row of here.filter(({ room: name }) => name === room.name).sort((a, b) => isApart(b) - isApart(a))) {
        const own = typeof row.does === 'string' ? doings[row.does] : { at: row.does ?? {}, minutes: [5, 20] };
        if (!own) throw new Error(`peopleIndoors: nobody knows how to "${row.does}"; there are ${Object.keys(doings).join(', ')}`);
        if (row.stays) {
          const laid = row.stays
              .map(stay => ({ ...stay, spots: stay.spots.filter(spot => within.some(piece => insidePolygon(piece, spot.x, spot.z)) && isClear(spot, fitted.solids, y)) }))
              .filter(({ spots }) => spots.length),
            all = laid.reduce((sum, { spots }) => sum + spots.length, 0),
            many = Math.min(all, row.many ?? Math.round(all * (row.share ?? 1)));
          seated.push({ many, hours: row.hours, at: put(...lines[0].line[0]) });
          for (const { spots, by = [], ...stay } of laid) {
            const [mx, mz] = middleOf(spots.map(({ x, z }) => [x, z])),
              { yaw = 0 } = spots[0];
            stays.push({
              ...{ rest: 'sit', at: own.at, minutes: row.minutes ?? own.minutes, hours: row.hours, ...(row.rite && { rite: row.rite }), roofed: true, ...stay },
              spots: spots.map(spot => {
                const [x, z] = put(spot.x, spot.z);
                return { ...spot, x, z, y: building.y + y + (spot.y ?? 0), yaw: (spot.yaw ?? 0) + building.turn };
              }),
              by: (by.length ? by : lines[0].into(mx - Math.sin(yaw) * BEHIND, mz - Math.cos(yaw) * BEHIND)).map(point => put(...point)),
            });
            wantedOf.set(stays.at(-1), (spots.length * many) / all);
          }
          continue;
        } // prettier-ignore
        if (row.line) {
          const line = row.line.map(([px, pz]) => put(px, pz)),
            most = row.many ?? Math.round(lengthOf([line[0], line.at(-1)]) / PLACE_PEOPLE.queue.apart);
          queues.push({ line, serves: row.serves, hours: row.hours, busy: row.busy ?? 6 });
          seated.push({ many: most, hours: row.hours, at: line.at(-1) });
          continue;
        }
        const rest = row.rest ?? own.rest ?? 'sit',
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
          [frame] = lines;
        if (isApart(row)) for (const seat of seats) kept.add(seat);
        if (row.teacher) {
          const spots = beforeClass({ seats: free, solids: fitted.solids, floor: within, y });
          if (spots.length)
            lessons.push({
              ...{ look: row.teacher, hours: row.hours, ...TEACHES, y: building.y + y },
              spots: spots.map(([px, pz, yaw, ...at]) => [...put(px, pz), yaw + building.turn, ...at]),
            });
        }
        seated.push({ many: wanted, hours: row.hours, at: put(...frame.line[0]) });
        for (const party of parties(seats, random, row.isAlone ?? own.isAlone)) {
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
          });
          stays.push({ spots, rest, ...(own.dressedFor && { dressedFor: own.dressedFor }), ...(row.works && { works: row.works }), at: own.at, minutes: row.minutes ?? own.minutes, hours: row.hours, busy: row.busy ?? own.busy, ...(row.rite && { rite: row.rite }), roofed: true, by: frame.into(party[0].x, party[0].z).map(point => put(...point)) });
          wantedOf.set(stays.at(-1), (party.length * wanted) / Math.max(1, seats.length));
        } // prettier-ignore
      }
    }
    const passes = here.filter(({ does }) => does === 'pass').map(({ many = 12, hours }) => ({ many, hours }));
    // A small stairwell has no walking line of its own. Each wing opens onto it separately,
    // so sending everyone to the door nearest the flight would leave the other wing empty.
    const entered = new Set(),
      fromStairs = (from, to) => stairwells.has(from) && routed.has(to);
    for (const door of building.doors) {
      const { a, b, nx, nz, isOuter, barred, storey: on } = door;
      if (on !== storey || barred) continue;
      const side = (isOuter && a === null) || fromStairs(a, b) ? 1 : (isOuter && b === null) || fromStairs(b, a) ? -1 : 0;
      if (!side) continue;
      const from = side === 1 ? a : b,
        yaw = Math.atan2(nx * side, nz * side) + building.turn;
      if (from !== null) entered.add(from);
      for (const spot of passagesOf(door)) {
        const [x, z] = put(...spot);
        doors.push({ x, z, yaw, behind: -DOORWAY, busy: from === null ? 2 : 1 });
      }
    }
    // up the stairs of this storey, and down those that come up to it
    for (const { room, above, mouth, storey: on } of building.stairs) {
      if (on !== storey && on !== storey - 1) continue;
      const end = on === storey ? room : above;
      if (entered.has(end)) continue;
      const own = rooms.find(({ id }) => id === end),
        [mx, mz] = Array.isArray(mouth) && typeof mouth[0] === 'number' ? mouth : middleOf((Array.isArray(mouth?.[0]) ? mouth : floorOf(own)[0]) ?? [[0, 0]]),
        [x, z] = put(mx, mz);
      if (!doors.some(door => Math.hypot(door.x - x, door.z - z) < 1)) doors.push({ x, z, busy: 1 });
    } // prettier-ignore
    const parts = partsOf(joinWays(ways), { doors, stays, queues, seated, passes }).map((part, i) => {
      const [count, passing] = [part.seated, part.passes].map(own => own.reduce((sum, { many }) => sum + many, 0)),
        shares = part.stays.map(stay => ({ ...stay, wanted: wantedOf.get(stay) }));
      return {
        ...{
          ways: part.ways,
          doors: part.doors,
          stays: part.stays,
          queues: part.queues,
          blocks,
          seed: seed + storey + i * 101 + (looks.length ? (nth + 1) * 10007 : 0),
          count: count + passing,
        },
        ...{ floor: building.y + base, ...(levels.length && { levels }), walls, ...(looks.length && { looks }) },
        day: dayOf(part.seated, part.passes),
        manners: {
          ...{ ...PLACE_PEOPLE, together: togetherOf(shares, passing), settlers: count / Math.max(1, count + passing) },
          ...dressedOf(shares),
        },
        seen: 60,
      };
    });
    if (parts.length && lessons.length) parts[0].posts = lessons;
    return parts;
  });
}

/**
 * The options of `createPlacePeople` for one storey.
 *
 * @param {ReturnType<typeof readIndoors>[number]} storey Its `floor`, metres, the outlines of what is too large to go round (`walls`) and of what is walked on over it (`levels`), and the rest of the options.
 * @returns {object} In the world: its `ways`, `doors`, `stays`, `blocks`, `heightAt`, `day`, `count` and `seed`.
 */
export function indoorsOf({ floor, levels, walls, ...storey }) {
  const field = levels && createPrismField(levels);
  return {
    ...storey,
    heightAt: field
      ? (x, z) => {
          const ground = field.ground(x, z, Infinity);
          return ground === -Infinity ? floor : ground;
        }
      : () => floor,
    isFree: (x, z) => !walls.some(points => insidePolygon(points, x, z)),
  };
}

/**
 * Both at once, here and now.
 *
 * @param {Parameters<typeof readIndoors>} told As `readIndoors` takes it.
 * @returns {ReturnType<typeof indoorsOf>[]} One for each storey with people.
 */
export const peopleIndoors = (...told) => readIndoors(...told).map(indoorsOf);
