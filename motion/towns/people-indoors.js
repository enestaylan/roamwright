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
import { createOutlineField } from '../../math/plane/outline-field.js';
import { insidePolygon } from '../../math/plane/polygon.js';
import { boxesOfRoom } from '../../geometry/premises/room-boxes.js';
import { fitRoom, isFitted } from '../../geometry/premises/room-fittings.js';
import { buildCell } from '../../geometry/premises/room-faces.js';
import { createPrismField } from '../solids/prism-field.js';
import { beforeClass } from './before-class.js';
import { placesOf, seatedAt, seatParties } from './chair-parties.js';
import { corridorStops } from './corridor-stops.js';
import { blocksOf } from './foot-blocks.js';
import { createFootRoutes, footNet, islandsOf, joinWays, waysOnFoot } from './foot-net.js';
import { shareAt } from './place-hours.js';
import { PLACE_PEOPLE } from './place-people.js';
import { createRoomWays, passagesOf, WALK_CLEARANCE } from './room-ways.js';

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

const SMALL = 1.1, // half the size up to which a thing is gone round, metres
  LOW = 0.25, // how low what one steps over is, and
  HIGH = 1.9, // how high what one walks under
  LANE = 0.35, // metres from the middle of a door or a stair to where one comes in, and to the other side, where one goes out, if there is no second one
  STAIRWELL = 40, // square metres under which a room with a stair is nothing but its stairs
  BODY = 1.2, // how high whoever rests on the floor reaches, metres,
  FLAT = 0.04, // how thick what they rest on may be: a carpet, a mat,
  BESIDE = 0.3, // and how near they are to what stands there
  BEHIND = 0.55, // metres behind a row that one comes along it
  DOORWAY = 0.7, // metres inside a door at which one has come in
  AT_TILL = 1.35, // metres from one to the next in a line with trolleys
  CLEAR = 0.12, // metres from a thing within which nobody stands
  TREAD = 0.3, // metres into a hall from a gate in a gallery's rail, where the top of its rows is looked for,
  UP_TO = 0.3, // and how much lower or higher than the gallery it may be to be stepped on to
  PASSAGES = new Set(['corridor', 'studyCorridor']), // of the uses of a room, those one goes through
  KEPT_OUT = new Set(['toilet', 'squatToilet', 'urinal', 'cubicles', 'pressBench', 'pullTower', 'bulbHoop', 'candleHoop']);

// What those have in their hands who shop where one pays at tills.
const SHOPPERS = Object.freeze({ push: 0.36, basket: 0.34, phone: 0.05 }),
  AROUND = [[0, 0], [CLEAR, 0], [-CLEAR, 0], [0, CLEAR], [0, -CLEAR]]; // prettier-ignore

// How often one comes to a place that is to be so full, 0 to 1, where one stays so many minutes.
const busyOf = (full, [from, to]) => full / ((from + to) / 2);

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

function fieldOf(walls, floor) {
  return walls.length ? createPrismField(walls.map(points => ({ points, y0: floor, y1: floor + HIGH }))) : null;
}

// What one stands on over the floor of a storey, wherever something rises or sinks there.
const groundOf = (raised, floor) => {
  if (!raised.length) return () => floor;
  const steps = createPrismField(
    raised.map(({ points, high }) => ({ points, y0: floor + Math.min(0, high), y1: floor + high, floor: true })),
  );
  return (x, z) => {
    // The court and its steps can lie below the storey. Only bare ground takes the storey's height.
    const ground = steps.ground(x, z, Infinity);
    return ground === -Infinity ? floor : ground;
  };
};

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
  return kitted.length
    ? { dressed: { for: kitted[0].dressedFor, count: Math.round(many(kitted)), share: many(kitted) / Math.max(1e-6, many(alone)) } }
    : {};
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

// Where a gate in the rail of a gallery opens on to the top of the rows of the hall below: a way between the storeys, as a stair is. `at` is its middle and `into` the way into the hall, in plan metres.
function landingsOf(building, solidsOf) {
  const roomOf = id => building.rooms.find(room => room.id === id);
  return building.walls.flatMap(({ kind, falls, gates, a, b }) => {
    if (kind !== 'open' || !falls || !gates?.length) return [];
    const [over, gallery] = roomOf(a)?.over ? [roomOf(a), roomOf(b)] : [roomOf(b), roomOf(a)],
      hall = over && gallery && building.rooms.find(({ storey, name }) => storey === over.storey - 1 && name === over.over);
    if (!hall) return [];
    const rows = solidsOf(hall).filter(({ floor }) => floor),
      top = rows.length ? createPrismField(rows.map(({ points, y1 }) => ({ points, y0: hall.y, y1, floor: true }))) : null;
    return gates.flatMap(([[px, pz], [qx, qz]]) => {
      const at = [(px + qx) / 2, (pz + qz) / 2],
        long = Math.hypot(qx - px, qz - pz) || 1,
        aside = [-(qz - pz) / long, (qx - px) / long],
        into = over.parts.some(part => insidePolygon(part, at[0] + aside[0] * TREAD, at[1] + aside[1] * TREAD)) ? aside : [-aside[0], -aside[1]], // prettier-ignore
        high = top?.ground(at[0] + into[0] * TREAD, at[1] + into[1] * TREAD, Infinity) ?? -Infinity;
      return Math.abs(high - gallery.y) <= UP_TO ? [{ hall, gallery, at, into }] : [];
    });
  });
}

// The parts of a storey no way leads between, as one walks them, a clinic beside a café, or the floor of a hall and the top of its stand: each has its own ways, doors, seats and hours.
// Where only one way leads in, one goes out by it too.
function partsOf(joined, heightAt, { doors, stays, seated, passes, queues, posts }) {
  const ways = waysOnFoot(joined, heightAt),
    net = footNet(ways),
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
      part.stops = part.passes.reduce((sum, { many }) => sum + many, 0);
      part.doors = [-LANE, LANE].map(aside => ({ ...door, x: door.x + cos * aside, z: door.z - sin * aside }));
    }
  return parts.filter(part => part.stays.length || part.queues.length || part.posts.length || part.passes.length);
}

/**
 * Finds where people are in a house, as plain data that a worker can hand over: reading its rooms takes some tenths of a second, which no page that is drawn has the time for.
 * People enter and leave by stairs, unbarred outer doors and the gates of a gallery's rail (`sides: { hall: { open: { gates } } }`) that open on to the top of a stand below:
 * whoever sits higher up than the floor's own ways reach comes down its aisles from there, and is counted with the part of the storey that way leads to.
 *
 * @param {ReturnType<typeof import('../../geometry/premises/building-plan.js').readBuilding>} building
 * @param {{ storey?: number, room?: string, does?: string | Record<string, number>, line?: number[][], serves?: number, spots?: number[][], rest?: string, busy?: number, dressedFor?: string, isAlone?: boolean, isApart?: boolean, works?: string, share?: number, many?: number, minutes?: number[], hours?: number | [number, number][], seats?: string[], along?: number[][][], stays?: import('./place-spots.js').Stay[], rite?: { name: string, hours?: number | [number, number][] }, looks?: string[], teacher?: string, staff?: boolean | number, together?: number[] }[]} rows Each a `room` by its name on a
 *   `storey` (0, the ground floor, unless told), what they do there, a word of `INDOORS` or its own weights, and what `share` of the seats is taken or how `many` people there are; `hours` when,
 *   as `shareAt` reads them; `seats` only on these things. With `stays` nobody is on the seats, but on these spots, in the building's own frame and `y` over the room's floor: those in what stands there are left out, and
 *   a stay keeps what it tells itself of its `rest`, `at`, `minutes`, `hours` and `rite`; `share` is of all of them then. `rite` is what all of a row keep together (`RITES`, motion/people/rites.js), on their seats too. `looks` names what those of the row wear, one of these each, among the looks of the world's people (`dressedPeople`).
 *   Who does `shop` stands before the shelves and counters of the room and waits at its tills (the `stands` of its things). With `isApart` choose only `many` browsing spots, leaving the queues intact; `along`, lines `[[x, z], ...]` in the plan's own metres, are where one walks in a room, in place of the
 *   way along its front: of a room of a shape, or with things in it that the plain ones would go through, or the aisles of a market. Two that no way joins, before a row of tills and behind it, get the shortest way between them. `[]` where the lines told with another room go on through this one. A row that `does: 'pass'` tells how many go along the corridors at its `hours`, and with a `room` and its `along` only where one goes there.
 *   In place of the seats a row tells `spots`, `[x, z, yaw, height]` in the plan's metres, and how they `rest` there (`wait` unless told, `look`, `phone`, `bend`, `talk`, `ground`, `cross`); or the `line` people wait in, from the counter back, and how many seconds each is served, `serves`.
 *   Behind the counters and at the tills of each room so named somebody works, as long as anyone comes; not with `staff: false`. A number limits ordinary counter posts in order. Tills with queues always keep their cashiers.
 *   On a pass row, `together` overrides the usual shares of singles, pairs and threes in its crowd. For a family crossing together use `{ does: 'pass', many: 2, looks: ['adult', 'child'], together: [0, 1, 0] }`. Give a late crowd the same `looks` before dressing it.
 *   A `dressedFor` role reserves individual stations for people in that outfit, as at a laboratory bench. Include them in the house’s `dressed` counts.
 *   With a `teacher`, the name of a look, somebody stands before those who sit there and at the board, at the same hours.
 * @param {object} [o]
 * @param {number} [o.seed=0] The same seed gives the same people.
 * @param {typeof INDOORS} [o.doings=INDOORS]
 * @param {import('../../runtime/kinds/kinds.js').KindList} [o.kinds] The world's own list of things, where a page has more than one world.
 * @returns {object[]} For each storey with people, and each part of it no way leads to from the others, what {@link indoorsOf} takes for each list of `looks`; `posts` among it are those who work or teach there, for `createPosts`.
 * @throws {Error} Where a row names a room that is not there.
 */
export function readIndoors(building, rows, { seed = 0, doings = INDOORS, kinds } = {}) {
  const put = placesOf(building),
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
      if (!fits.has(room.id)) fits.set(room.id, isFitted(building, room) ? fitRoom(building, room, within, { detail: 2, list: kinds }) : { seats: [], solids: [], stands: [] });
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
  const landings = landingsOf(building, room => fittingsOf(room, floorOf(room)).solids);
  return [...crowds.values()].flatMap(({ storey, looks, here }, nth) => {
    const others = rows.filter(row => (row.storey ?? 0) === storey),
      // Balance short visits at shelves against long meals on the same floor.
      hasShops = here.some(row => doings[row.does]?.at === null),
      rooms = building.rooms.filter(room => room.storey === storey),
      base = building.storeys[storey].y,
      raised = rooms.flatMap(room => {
        const floors = room.told.floorRise ? room.parts.map(points => ({ points, y1: room.y })) : [];
        if (room.court) floors.push(...room.court.floors);
        for (const approach of room.approaches ?? []) floors.push(...approach.floors);
        return floors.map(({ points, y1 }) => ({ points: points.map(([x, z]) => put(x, z)), high: y1 - base }));
      }),
      stairs = new Set(building.stairs.flatMap(({ room, above }) => [room, above])),
      stairwells = new Set(),
      routed = new Set(),
      told = new Set(here.map(({ room }) => room)),
      // The other side of a stairwell may belong to a separate group. Only count exits this group can reach.
      resting = new Set(others.filter(row => row.stays).map(row => row.room)),
      plain = room => !room.told.over && !resting.has(room.name) && (PASSAGES.has(room.told.use) || (!room.told.use && !room.told.hall)),
      routedRooms = new Set([null, ...rooms.filter(room => plain(room) || told.has(room.name)).map(room => room.id)]),
      doors = [],
      stays = [],
      queues = [],
      posts = [],
      blocks = [],
      walls = [];
    const seated = [],
      fittedRooms = [],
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
      const fitted = fittingsOf(room, within);
      if (within.length) fittedRooms.push({ room, within, boxes, isPassage, praying, fitted }); // (a yard open to the sky has no floor to walk: its ground is outside)
      for (const steps of [room.court, ...(room.approaches ?? [])])
        if (steps) for (const rail of steps.rails) walls.push(rail.points.map(([px, pz]) => put(px, pz)));
      for (const { points, y0, y1, floor } of fitted.solids) {
        if (floor) raised.push({ points: points.map(([px, pz]) => put(px, pz)), high: y1 - base });
        if (floor || y0 > y + HIGH || y1 < y + LOW) continue;
        const [mx, mz] = middleOf(points),
          half = Math.max(...points.map(([px, pz]) => Math.hypot(px - mx, pz - mz))),
          there = points.map(([px, pz]) => put(px, pz));
        // a counter is longer than it is deep: rounds along it leave whoever works close behind it their place
        if (half < SMALL) blocks.push(...blocksOf([{ points: there }], { heightAt: () => base, room: WALK_CLEARANCE }));
        else walls.push(there);
      }
    }
    const floor = building.y + base,
      heightAt = groundOf(raised, floor),
      { linesFor, finish } = createRoomWays({ building, put, field: fieldOf(walls, floor), floor, heightAt }),
      // (a bench under the high end of a stand: what one walks on there is its rows, and no way leads under them)
      isUnder = (px, pz, high) => heightAt(...put(px, pz)) > building.y + high + BODY;
    for (const { room, within, boxes, isPassage, praying, fitted } of fittedRooms) {
      const { y } = room,
        led = here.filter(row => row.room === room.name && row.along),
        along = led.length ? led.flatMap(row => row.along) : null,
        isShop = led.some(({ does }) => doings[does]?.at === null),
        lines = linesFor({
          room,
          boxes,
          isPassage,
          praying,
          along,
          isShop,
          within: fitted.solids.some(solid => solid.floor) ? within : undefined,
          heads: landings.filter(({ hall }) => hall === room).map(({ at, into }) => [at, into]),
        });
      const staffed = here.find(({ room: name, does, staff }) => name === room.name && does !== 'pass' && staff !== false);
      if (staffed) posts.push(...postsOf(fitted.stands, staffed));
      // (what stands against a wall has a side nobody can come to)
      const isInRoom = ({ x, z }) => within.some(points => insidePolygon(points, x, z));
      const kept = new Set(); // the seats of who sits apart from the others there
      for (const row of here
        .filter(({ room: name, does }) => name === room.name && does !== 'pass')
        .sort((a, b) => isApart(b) - isApart(a))) {
        const own = typeof row.does === 'string' ? doings[row.does] : { at: row.does ?? {}, minutes: [5, 20] };
        if (!own) throw new Error(`peopleIndoors: nobody knows how to "${row.does}"; there are ${Object.keys(doings).join(', ')}`);
        if (row.stays) {
          const laid = row.stays
              .map(stay => ({ ...stay, spots: stay.spots.filter(spot => within.some(piece => insidePolygon(piece, spot.x, spot.z)) && isClear(spot, fitted.solids, y) && !isUnder(spot.x, spot.z, y + (spot.y ?? 0))) }))
              .filter(({ spots }) => spots.length),
            all = laid.reduce((sum, { spots }) => sum + spots.length, 0),
            many = Math.min(all, row.many ?? Math.round(all * (row.share ?? 1)));
          for (const { spots, by = [], ...stay } of laid) {
            const [mx, mz] = middleOf(spots.map(({ x, z }) => [x, z])),
              { yaw = 0 } = spots[0];
            stays.push({
              ...{ rest: 'sit', at: own.at, minutes: row.minutes ?? own.minutes, hours: row.hours, ...(row.rite && { rite: row.rite }), roofed: true, ...stay },
              spots: spots.map(spot => {
                const [x, z] = put(spot.x, spot.z);
                return { ...spot, x, z, y: building.y + y + (spot.y ?? 0), yaw: (spot.yaw ?? 0) + building.turn };
              }),
              by: (by.length || !lines.length ? by : lines[0].into(mx - Math.sin(yaw) * BEHIND, mz - Math.cos(yaw) * BEHIND)).map(point => put(...point)),
            });
            wantedOf.set(stays.at(-1), (spots.length * many) / all);
            seatedOn(stays.at(-1), row.hours);
          }
          continue;
        } // prettier-ignore
        if (row.line) {
          const line = row.line.map(([px, pz]) => put(px, pz)),
            most = row.many ?? Math.round(Math.hypot(line[0][0] - line.at(-1)[0], line[0][1] - line.at(-1)[1]) / PLACE_PEOPLE.queue.apart);
          queues.push({ line, roofed: true, serves: row.serves, hours: row.hours, busy: row.busy ?? 6 });
          seated.push({ many: most, hours: row.hours, at: line.at(-1) });
          continue;
        }
        if (own.at === null) {
          shoppers({ row, own, fitted, y, within, frame: lines[0] });
          continue;
        }
        const dressedFor = row.dressedFor ?? own.dressedFor,
          rest = row.rest ?? own.rest ?? (row.spots ? 'wait' : 'sit'),
          noted = row.spots?.map(([x, z, yaw = 0, up = 0]) => ({ x, z, yaw, y: y + up, isStation: true })) ?? fitted.seats.filter(isInRoom),
          // (nobody sits down on a belt, nor runs on a chair)
          free = noted.filter(
            seat =>
              (seat.isStation ?? false) === (rest !== 'sit') &&
              !seat.tipped &&
              !kept.has(seat) &&
              !isUnder(seat.x, seat.z, seat.y) &&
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
        for (const party of seatParties(seats, random, rest === 'sit', dressedFor ? true : (row.isAlone ?? own.isAlone))) {
          const spots = seatedAt(party, put, building, y);
          stays.push({
            ...{ spots, rest, at: own.at, minutes, hours: row.hours, busy, roofed: true },
            ...(dressedFor && { dressedFor }),
            ...(row.works && { works: row.works }),
            ...(row.rite && { rite: row.rite }),
            by: frame ? frame.into(party[0].x, party[0].z).map(point => put(...point)) : [],
          });
          wantedOf.set(stays.at(-1), (party.length * wanted) / Math.max(1, seats.length));
          seatedOn(stays.at(-1), row.hours);
        }
      }
    }
    // How many sit, counted where their seats are come to: those of the rows of a stand, come to down its aisles, are on another part of the storey than those on its floor.
    function seatedOn(stay, hours) {
      seated.push({ many: wantedOf.get(stay), hours, at: stay.by[0] ?? [stay.spots[0].x, stay.spots[0].z] });
    }
    // Who works behind the counters and at the tills of a room, as long as anyone comes there.
    function postsOf(stands, { hours, staff }) {
      // Even a short shift needs a cashier at every open till.
      const tills = typeof staff === 'number' ? new Set(stands.filter(stand => stand.line).map(stand => stand.thing)) : null;
      let remaining = staff;
      return stands
        .filter(stand => stand.staff && (!tills || tills.has(stand.thing) || remaining-- > 0))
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
        free = all.filter(stand => !stand.line && isOpen(stand)),
        spots = row.isApart ? drawnFrom(free, row.many ?? 1, random) : free,
        wanted = Math.min(spots.length, row.many ?? Math.round(spots.length * (row.share ?? 0.25)));
      if (wanted) seated.push({ many: wanted, hours: row.hours, at: put(spots[0].x, spots[0].z) });
      const busy = busyOf(wanted / Math.max(1, spots.length), row.minutes ?? own.minutes);
      for (const party of seatParties(spots, random, false)) {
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
            roofed: true,
            hours: row.hours,
          });
    }
    const passes = here.filter(({ does }) => does === 'pass').map(({ many = 12, hours, together }) => ({ many, hours, together }));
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
    // through the gates of a gallery on to the top of the rows below it, and up from there
    for (const {
      hall,
      gallery,
      at: [mx, mz],
      into: [nx, nz],
    } of landings)
      if (hall.storey === storey && routed.has(hall.id)) {
        const [x, z] = put(mx + nx * LANE, mz + nz * LANE);
        doors.push({ x, z, yaw: Math.atan2(nx, nz) + building.turn, behind: LANE - TREAD, busy: 1 });
      } else if (gallery.storey === storey) {
        const [x, z] = put(mx - nx * LANE, mz - nz * LANE);
        if (!doors.some(door => Math.hypot(door.x - x, door.z - z) < 1)) doors.push({ x, z, busy: 1 });
      }
    return partsOf(joinWays(finish()), heightAt, { doors, stays, seated, passes, queues, posts }).map((part, i) => {
      const [count, passing] = [part.seated, part.passes].map(own => Math.round(own.reduce((sum, { many }) => sum + many, 0))),
        shares = part.stays.map(stay => ({ ...stay, wanted: wantedOf.get(stay) }));
      return {
        ...{ ways: part.ways, doors: part.doors, stays: part.stays, queues: part.queues, posts: part.posts, blocks },
        ...{
          seed: seed + storey + i * 101 + (looks.length ? (nth + 1) * 10007 : 0),
          count: count + passing,
          ...(part.stops && { stops: part.stops }),
          floor,
          walls,
          raised,
          wells: building.stairs
            .filter(({ storey: on }) => on === storey || on === storey - 1)
            .map(({ hole }) => hole.map(point => put(...point))),
          ...(looks.length && { looks }),
        },
        day: dayOf(part.seated, part.passes),
        manners: {
          ...{
            ...PLACE_PEOPLE,
            together: part.passes.find(row => row.together)?.together ?? togetherOf(shares, passing),
            settlers: count / Math.max(1, count + passing),
          },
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
 * @param {ReturnType<typeof readIndoors>[number]} storey Its `floor`, metres, the outlines of what is too large to go round (`walls`) and of what is walked on over it (`raised`), the openings its stairs climb through (`wells`), and the rest of the options; `stops` is how many only go along it where one stair leads there.
 * @returns {object} In the world: its `ways`, `doors`, `stays`, `queues`, `blocks`, `heightAt`, `posts` (who works there, for `createPosts`), `day`, `count` and `seed`.
 */
export function indoorsOf({ floor, walls, raised = [], wells = [], stops = 0, ...storey }) {
  // All these outlines already passed the height check. One index serves the route and the steps that stray from it.
  const obstacles = fieldOf(walls, floor);
  const { ways, doors, stays, count, manners } = storey,
    isFree = (x, z) => !obstacles || obstacles.clear(x, z, floor, 0),
    well = createOutlineField(wells),
    canStand = (x, z) => well(x, z) < -CLEAR && (!obstacles || obstacles.clear(x, z, floor, CLEAR));
  // Those who only go along a storey with one stair need somewhere to go, and no more come than find a place: the others would stand at the stair.
  function goingAlong() {
    const own = corridorStops({ ways, from: doors[0], many: stops, isFree: canStand }),
      seated = count - stops,
      all =
        seated +
        Math.min(
          stops,
          own.reduce((sum, { spots }) => sum + spots.length, 0),
        );
    return { stays: [...stays, ...own], count: all, manners: { ...manners, settlers: seated / Math.max(1, all) } };
  }
  return {
    ...storey,
    ...(stops && goingAlong()),
    heightAt: groundOf(raised, floor),
    isFree,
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
