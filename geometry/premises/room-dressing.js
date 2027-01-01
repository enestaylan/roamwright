/**
 * The small things every room of a house has and no plan tells one by one: a switch and a sign beside each door, blinds in the windows, radiators under
 * them, sockets along the walls, what hangs under the ceiling. A house names a list of rules, `style: { dressing: 'today' }`, and each room gets them
 * where its own doors, windows, walls and lamps are, and where nothing stands yet. A list is data: a castle has torches along its walls and curtains by
 * its windows by the same rules. Worker-safe.
 *
 * ```js
 * import { buildCell } from 'roamwright/geometry/premises/room-faces.js';
 * import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
 * import { DRESSINGS, dressRoom } from 'roamwright/geometry/premises/room-dressing.js';
 *
 * const building = readBuilding({
 *     name: 'Reading room',
 *     outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
 *     storeys: [{ height: 3.4, rooms: { name: 'hall', use: 'office', doors: [{ at: [6, 8], wide: 1.8 }] } }],
 *   }),
 *   [room] = building.rooms,
 *   within = buildCell(building, building.cells[0]).floors.get(room.id);
 * dressRoom(building, room, within, { rules: DRESSINGS.today }); // [{ thing: 'lightSwitch', x, y, z, yaw }, ...]
 * dressRoom(building, room, within, { rules: [{ thing: 'wallTorch', at: 'wall', every: 4, up: 1.6 }] });
 * ```
 *
 * @level place
 * @need the switches, sockets, blinds, radiators, signs and detectors of every room of a house, without naming their places
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { insidePolygon } from '../../math/plane/polygon.js';
import { kindOf } from '../../runtime/kinds/kinds.js';
import { roomOf } from '../props/spread.js';
import { THINGS, styled } from '../props/thing-kinds.js';
import { ceilingOf } from './plan-rooms.js';
import { columnsOf } from './building-solids.js';
import { stretchesOf } from './inner-walls.js';
import { ceilingParts, lampPlaces } from './room-ceiling.js';
import { climbsAlong } from './stair-walls.js';

/**
 * One rule: a thing, and where every room it is meant for has it.
 *
 * @typedef {object} Dressing
 * @property {string} thing One of `THINGS`, or of a world's own.
 * @property {'door' | 'window' | 'wall' | 'corner' | 'ceiling' | 'stair' | 'seat'} at What it is set beside: at each of them. At a 'stair' it hangs on the wall beside the flights and climbs with them. What is left `at` a 'seat' is put there last (`leftAtSeats`).
 * @property {'rooms' | 'ways' | 'stairs' | string[]} [in] Only in rooms that have a `use`, only in those without one (corridors, halls, stairs), only where one goes up or down, or only in rooms of these uses.
 * @property {'flight' | 'landing'} [part] Of 'stair': only along its flights, or only on its landings.
 * @property {number} [up=0] Metres of its joint over the floor, or over the treads. Beside a window, over its lower edge if `under` is not said; over a door, over its opening.
 * @property {'foot' | 'middle' | 'top'} [joint='foot'] Where the joint of what hangs on a wall is: a picture is hung by its middle, a rail with coats by its top.
 * @property {number} [below] In place of `up`: metres under the ceiling.
 * @property {number} [beside=0.15] Of 'door' and 'corner': metres from the opening's edge, or from the corner, to the thing. By a door it is on the side of the handle.
 * @property {number} [behind=0] So many metres of its lower end may hang behind what stands before the wall: a curtain behind the back of a chair at a desk.
 * @property {boolean} [over] Of 'door': over its middle. Of 'seat': over its back, and somebody may sit there still; without it, it lies on the seat, which is taken.
 * @property {string[]} [of] Of 'seat': only on seats of these things.
 * @property {boolean} [under] Of 'window': before the wall under it, on the floor, where that is high enough.
 * @property {boolean} [lies] Of 'door', 'wall' and 'corner': it stands on the floor, a little off the wall, and keeps out of everybody's way.
 * @property {'out' | 'way' | 'room'} [leads] Of 'door': only at one that leads out of doors, into a room without a use, or into one with a use.
 * @property {number} [every] Of 'wall', 'stair' and 'ceiling': metres from one to the next. One in the middle, if not said.
 * @property {number} [bare] Of 'wall': only where the wall has nothing on it or before it for so many metres, and one for each so many: with a few such rules after
 *   all others, each but the last by `chance`, no long wall is left empty.
 * @property {number} [most] No more than so many in a room.
 * @property {number} [chance=1] How likely each is, 0 to 1.
 * @property {number} [fits] It is made as wide as the window or the free wall, times this; at a window as high too.
 * @property {string} [height='high'] The word it is told by how high the window is: a curtain is `long`.
 * @property {number} [each] Of what `fits`: the widest one may be, metres; a longer window has several side by side.
 * @property {number} [least=0] Of what `fits`: nothing where there is less room, metres.
 * @property {'back' | 'front'} [before] Of 'ceiling': before that wall of a room with a use, and looking at it, `beside` metres off.
 * @property {number} [joins=0] Of 'window': windows no more than so many metres apart, level with each other, have one between them: a pair of curtains on one rod.
 * @property {boolean} [says] It is told what is on the plate of the room behind the door (`signsOf`), and what the house calls its use (`style.called`): `{ name: { text }, under: { text } }`.
 * @property {string} [storey] The part of it that is told the name of the storey as its `text`: `'letters'` of a `wallName`, for a number on the wall of a stair.
 * @property {object} [told] What it is told besides.
 * @property {Object<string, Array>} [oneOf] Words of which each takes one of a list by chance: `{ text: ['Chess club\nThursday', 'Lost\none glove'] }`.
 * @property {Object<string, [number, number]>} [varies] Words it is told by chance, between two numbers: `{ drawn: [0, 0.7] }`.
 */

const STUDY = ['classroom', 'seminarRoom', 'computerRoom', 'lectureRoom'],
  HEADS = 0.05, // how much wider than itself the head of what hangs at a window may be, metres
  WIRED = ['laboratory', 'computerRoom'];

/**
 * Lists of rules by name, what matters most first. A world adds to a copy, `[...DRESSINGS.today, { thing: 'pegRail', at: 'corner', up: 1.6 }]`.
 *
 * @type {Object<string, Dressing[]>}
 */
export const DRESSINGS = Object.freeze({
  // offices, schools, clinics
  today: [
    { thing: 'windowBlind', at: 'window', in: 'rooms', fits: 1.04, each: 2, up: 0.05, varies: { drawn: [0, 0.8] } },
    { thing: 'lightSwitch', at: 'door', in: 'rooms', up: 1.1, told: { from: 0 } },
    { thing: 'lightSwitch', at: 'door', in: 'ways', up: 1.1, chance: 0.4, told: { from: 0, fields: 2 } },
    { thing: 'cardReader', at: 'door', in: 'ways', leads: 'room', up: 1.1, chance: 0.25, told: { from: 0 } },
    { thing: 'roomSign', at: 'door', in: 'ways', leads: 'room', up: 1.58, says: true, told: { plate: { from: 0 } } },
    { thing: 'exitSign', at: 'door', in: 'ways', leads: 'out', over: true, up: 0.16 },
    { thing: 'exitSign', at: 'door', in: 'ways', leads: 'way', over: true, up: 0.16 },
    { thing: 'alarmBox', at: 'door', in: 'ways', leads: 'out', beside: 0.4, up: 1.3, told: { from: 0 } },
    { thing: 'wasteBin', at: 'door', in: 'rooms', lies: true, beside: 0.35, most: 1 },
    { thing: 'radiator', at: 'window', under: true, fits: 0.75, each: 2, least: 0.5 },
    { thing: 'hungProjector', at: 'ceiling', in: STUDY, before: 'back', beside: 2.8 },
    { thing: 'airUnit', at: 'wall', in: ['office', 'computerRoom', 'laboratory', 'examinationRoom'], most: 1, below: 0.45, chance: 0.6 },
    { thing: 'wireDuct', at: 'wall', in: WIRED, fits: 0.96, least: 1.6, up: 0.82, told: { from: 0 } },
    { thing: 'wallSocket', at: 'wall', in: 'rooms', every: 4.5, most: 5, up: 0.35, told: { from: 0 } },
    { thing: 'wallSocket', at: 'wall', in: 'ways', every: 9, up: 0.35, told: { from: 0, fields: 1 } },
    { thing: 'extinguisher', at: 'wall', in: 'ways', every: 16 },
    { thing: 'roundSpeaker', at: 'wall', in: ['lectureRoom'], every: 4, up: 3.1, chance: 1 },
    { thing: 'wallSheet', at: 'wall', in: [...STUDY, 'laboratory'], every: 4, most: 2, up: 1.05, chance: 0.5 },
    // and where a wall is still bare for so long, something that is always somewhere: hooks for coats, a picture, a sheet somebody has put up
    { thing: 'pegRail', at: 'wall', in: 'rooms', bare: 4.5, up: 1.6, chance: 0.3, told: { wide: 0.9 } },
    { thing: 'framedPicture', at: 'wall', bare: 4.5, joint: 'middle', up: 1.6, chance: 0.4, told: { wide: 0.7, high: 0.5 } },
    { thing: 'wallSheet', at: 'wall', bare: 4.5, up: 1.05 },
    { thing: 'smokeDetector', at: 'ceiling', every: 6.5 },
    { thing: 'ceilingGrille', at: 'ceiling', every: 7 },
    { thing: 'radioPoint', at: 'ceiling', in: 'ways', every: 18 },
    { thing: 'domeCamera', at: 'ceiling', in: 'ways', every: 24 },
  ],
  // a hall of stone or a house of timber, lit by fire
  old: [
    { thing: 'curtain', at: 'window', in: 'rooms', fits: 1.25, each: 3, least: 0.6, up: 0.12, height: 'long', chance: 0.7 },
    { thing: 'wallTorch', at: 'wall', in: 'ways', every: 5, up: 1.7 },
    { thing: 'wallSconce', at: 'wall', in: 'rooms', every: 4, up: 1.6 },
    { thing: 'pegRail', at: 'corner', in: 'rooms', beside: 0.3, up: 1.6, most: 1 },
    { thing: 'bucket', at: 'door', in: 'rooms', lies: true, beside: 0.3, chance: 0.4 },
  ],
});

const PLACES = ['door', 'window', 'wall', 'corner', 'ceiling', 'stair', 'seat'],
  HAIR = 0.02, // metres kept between two things
  OFF_WALL = 0.05, // metres from the wall to the back of what stands on the floor
  SILL_LEAST = 0.45, // metres: under a window lower than this no radiator goes
  SEEN_LEAST = 0.3, // metres of a window under the room's ceiling: with less no blind, curtain or radiator goes to it
  WAY = 1.45, // metres before a door that stay free on the floor,
  SHOULDERS = 0.6, // and past its ends
  PASSAGES = ['studyCorridor'], // uses one walks through all the same: they are ways, and have no number
  SMALL = 0.25, // metres: what is lower than this, a switch or a socket, leaves a wall bare
  BEFORE_WALL = 0.5, // metres off a wall within which a thing stands before it
  PAST = 1.1, // metres that stay free before what stands along a wall, for who walks past it
  BESIDE = 0.2, // and beside it, for the shoulders of who comes through
  SHIFTS = [0, 0.3, -0.3, 0.6, -0.6, 1, -1], // metres it is moved along the wall to find room
  CORNERS = [[-1, 0], [1, 0], [1, 1], [-1, 1]], // prettier-ignore
  FOOT_LEAST = 0.9, // metres over a floor that climbs that the foot of what hangs lower than told is, at the least
  STEP = 0.4, // metres before a wall where one stands who looks at it
  LAMP = 0.75; // metres kept clear round the middle of even a small lamp

const spanOf = values => [Math.min(...values), Math.max(...values)];

/**
 * The box round points of the plan, between two heights, as `taken` has it.
 *
 * @param {number[][]} points `[x, z]`, metres.
 * @param {number} y0 @param {number} y1 Metres over the plan's ground floor.
 * @returns {{ x0: number, x1: number, z0: number, z1: number, y0: number, y1: number }}
 */
export function boxRound(points, y0, y1) {
  const [x0, x1] = spanOf(points.map(([x]) => x)),
    [z0, z1] = spanOf(points.map(([, z]) => z));
  return { x0, x1, z0, z1, y0, y1 };
}

const meets = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0 && a.y0 < b.y1 && a.y1 > b.y0;

// What of a stretch is wall from floor to ceiling, but for the holes in it.
function solidOf({ u0, u1, holes }) {
  const free = [];
  let left = u0;
  for (const hole of [...holes].sort((a, b) => a.u0 - b.u0)) {
    if (hole.u0 - left > 0.1) free.push([left, hole.u0]);
    left = Math.max(left, hole.u1);
  }
  if (u1 - left > 0.1) free.push([left, u1]);
  return free;
}

// What a room is for: the name of its use, what it says it serves as where that is a list of its own, or nothing for a corridor.
const servedBy = ({ told }) =>
  told.serves ?? (typeof told.use !== 'string' ? (told.use || told.hall ? 'own' : null) : PASSAGES.includes(told.use) ? null : told.use);

// Where a run of wall, `[from, to]` along its stretch, has nothing on it or before it for longer than `least` metres.
function bareIn({ frame, offset }, [from, to], least, full, [low, high]) {
  const spans = [];
  for (const { x0, x1, z0, z1, y0, y1 } of full) {
    if (y1 < low || y0 > high || y1 - y0 < SMALL) continue;
    const corners = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => [x - frame.x, z - frame.z]), // prettier-ignore
      [out] = spanOf(corners.map(([x, z]) => x * frame.nx + z * frame.nz - offset));
    if (Math.abs(out) < BEFORE_WALL) spans.push(spanOf(corners.map(([x, z]) => x * frame.ax + z * frame.az)));
  }
  const free = [];
  let left = from;
  for (const [u0, u1] of [...spans.sort((a, b) => a[0] - b[0]), [to, to]]) {
    if (Math.min(u0, to) - left > least) free.push([left, Math.min(u0, to)]);
    left = Math.max(left, u1);
  }
  return free;
}

const signs = new WeakMap(); // by building

// Whether a rule speaks of a room of this use.
const isMeantFor = ({ in: where }, use, hasStair) =>
  Array.isArray(where) ? where.includes(use) : where === 'stairs' ? hasStair : !where || (where === 'rooms') === Boolean(use);

// The windows of a wall, those that stand close together and level taken as one.
function joinedWindows(holes, gap = 0) {
  const all = holes.filter(({ kind }) => kind === 'window');
  if (!gap) return all;
  return [...all]
    .sort((a, b) => a.u0 - b.u0)
    .reduce((done, { u0, u1, v0, v1 }) => {
      const last = done.at(-1);
      if (last && u0 - last.u1 <= gap && Math.abs(v0 - last.v0) < 0.05 && Math.abs(v1 - last.v1) < 0.05) last.u1 = Math.max(last.u1, u1);
      else done.push({ u0, u1, v0, v1 });
      return done;
    }, []);
}

// The words a rule leaves to chance.
const drawnFrom = ({ varies = {}, oneOf = {} }, chance) => ({
  ...Object.fromEntries(Object.entries(varies).map(([word, [from, to]]) => [word, from + (to - from) * chance()])),
  ...Object.fromEntries(Object.entries(oneOf).map(([word, list]) => [word, list[Math.floor(chance() * list.length)]])),
});

/**
 * Says what lies on the seats of a room, or hangs over their backs: a bag, a cup, a jacket whose owner is gone for a minute.
 *
 * @param {object} room One of a building's `rooms`.
 * @param {{ thing: string, x: number, y: number, z: number, yaw: number }[]} seats As `fitRoom` gives them, `y` the height one sits at.
 * @param {object} o
 * @param {Dressing[]} o.rules Of these only those that are `at` a 'seat'.
 * @param {number} [o.seed=1]
 * @returns {{ thing: string, x: number, y: number, z: number, yaw: number, told: object, seat: number, takes: boolean }[]} `y` over the room's floor; `seat` is the number of the
 *   seat, and `takes` tells that nobody can sit there.
 */
export function leftAtSeats(room, seats, { rules, seed = 1 }) {
  const chance = mulberry32(seed * 6151 + 29),
    use = servedBy(room),
    here = rules.filter(rule => rule.at === 'seat' && isMeantFor(rule, use)),
    counts = here.map(() => 0),
    placed = [];
  for (const [seat, { thing: on, x, y, z, yaw }] of seats.entries())
    for (const [i, rule] of here.entries()) {
      const { thing, of, over = false, most = Infinity, told = {} } = rule;
      if ((of && !of.includes(on)) || counts[i] >= most || chance() > (rule.chance ?? 1)) continue;
      counts[i]++;
      placed.push({
        ...{ thing, x, z, seat, takes: !over, y: y - room.y, yaw: over ? yaw : yaw + (chance() - 0.5) * 0.9 },
        told: { seed: seed * 53 + seat * 7 + i, ...told, ...drawnFrom(rule, chance) },
      });
      break; // one thing to a seat
    }
  return placed;
}

/**
 * What stands on the plate beside the door of each room that has a use: its `sign`; or its name, where that is a number already ('Z04', 'MA-102'); or the
 * storey's roomPrefix or its name with the first number that no room there has yet, as '107'. A room whose `sign` is null has no plate.
 *
 * @param {ReturnType<import('./building-plan.js').readBuilding>} building
 * @returns {Map<number, string>} By the room's id.
 */
export function signsOf(building) {
  let all = signs.get(building);
  if (all) return all;
  signs.set(building, (all = new Map()));
  for (const { rooms, name, told } of building.storeys) {
    const floor = told.roomPrefix ?? name;
    const used = rooms.filter(room => servedBy(room) && room.told.sign !== null),
      own = ({ name, told }) => told.sign ?? (/^[^a-z]*\d[^a-z]*$/.test(name) ? name : null),
      gone = new Set(used.map(own));
    let number = 0;
    for (const room of used) {
      let text = own(room);
      while (text === null) {
        const next = `${floor}${String(++number).padStart(2, '0')}`;
        if (!gone.has(next)) text = next;
      }
      all.set(room.id, text);
    }
  }
  return all;
}

// Leave room for the light fitting itself as well as the pool of light just below it.
function lampSpace(room, covered, height) {
  if (!room.lamps) return [];
  return lampPlaces(room, covered).map(({ x, z, long, wide, high = height }) => {
    const dx = Math.max(LAMP, long / 2),
      dz = Math.max(LAMP, wide / 2);
    return {
      ...boxRound(
        [
          [x - dx, z - dz],
          [x + dx, z + dz],
        ],
        high - 0.4,
        high + 1,
      ),
      isPassed: true,
    };
  });
}

/**
 * Says where the small things of a room are.
 *
 * @param {ReturnType<import('./building-plan.js').readBuilding>} building
 * @param {object} room One of its `rooms`.
 * @param {number[][][]} within Its floor within its walls (`buildCell`).
 * @param {object} o
 * @param {Dressing[]} o.rules
 * @param {{ x0: number, x1: number, z0: number, z1: number, y0: number, y1: number }[]} [o.taken=[]] What is in the room already, in the plan's frame.
 * @param {{ x: number, z: number, yaw: number, wide: number, deep: number }} [o.frame] The room as a box (`boxesOfRoom`), for what hangs `before` a wall.
 * @param {(x: number, z: number) => number} [o.floorAt] Of a hall whose floor climbs, how high it is at a place of the plan: what hangs on its walls climbs with it, and nothing stands along them.
 * @param {number} [o.seed=1]
 * @param {import('../../runtime/kinds/kinds.js').KindList} [o.list] The world's own kinds of things.
 * @returns {{ thing: string, x: number, y: number, z: number, yaw: number, told: object }[]} In the plan's frame, `y` over the room's floor, as `furnish` takes them.
 */
export function dressRoom(building, room, within, { rules, taken = [], frame: box, floorAt = () => 0, seed = 1, list }) {
  if (room.isSky || room.over) return [];
  const use = servedBy(room),
    style = { ...building.style.things, ...room.told.style },
    lid = ceilingOf(room),
    lidAt = (x, z) => (room.lid ? room.lid.at(x, z) - room.y : lid),
    covered = ceilingParts(building, room, within),
    stretches = stretchesOf(building, room),
    hasStair = building.stairs.some(({ room: below, above }) => below === room.id || above === room.id),
    { name: floorName } = building.storeys[room.storey],
    chance = mulberry32(seed * 7919 + 17),
    full = [
      ...taken,
      ...room.taken.map(points => ({ ...boxRound(points, room.y, room.y + room.height), isPassed: true })), // by what climbs with the stair
      ...columnsOf(room).map(({ points }) => boxRound(points, room.y, room.y + room.height)),
      ...lampSpace(room, covered, room.y + lid),
    ],
    ways = stretches.flatMap(
      ({ holes, frame, offset }) =>
      holes
        .filter(({ kind }) => kind !== 'window')
        .map(({ u0, u1 }) => boxRound([[u0 - BESIDE, 0], [u1 + BESIDE, 0], [u0 - BESIDE, WAY], [u1 + BESIDE, WAY]].map(([u, out]) => [frame.x + frame.ax * u + frame.nx * (offset + out), frame.z + frame.az * u + frame.nz * (offset + out)]), room.y, room.y + 2)), // prettier-ignore
    ),
    aisles = [], // and what is kept free before the things along the walls
    placed = [];

  // The stage can lie under a gallery or in the full height of the hall.
  // Look up the higher ceilings only if the fixing misses the first one.
  let higher;
  function supportAt(x, z) {
    const here = part => insidePolygon(part, x, z);
    if (covered.some(here)) return lidAt(x, z);
    if (!higher) {
      higher = [];
      for (const upper of building.rooms) {
        if (upper.cell !== room.cell || !upper.over) continue;
        const parts = ceilingParts(building, upper),
          height = upper.y + ceilingOf(upper);
        full.push(...lampSpace(upper, parts, height));
        higher.push({ parts, height, lid: upper.lid });
      }
    }
    const over = higher.find(({ parts }) => parts.some(here));
    if (over) return (over.lid?.at(x, z) ?? over.height) - room.y;
  }

  for (const [index, rule] of rules.entries()) {
    const {
      thing,
      at,
      most = Infinity,
      every,
      over,
      lies,
      beside = 0.15,
      behind = 0,
      varies = {},
      oneOf = {},
      fits,
      least = 0,
      joint,
      height: tall = 'high',
    } = rule;
    const told = rule.storey ? { ...rule.told, [rule.storey]: { ...rule.told?.[rule.storey], text: floorName } } : (rule.told ?? {});
    if (!PLACES.includes(at)) throw new Error(`A rule for "${thing}" is \`at\` "${at}". It is one of ${PLACES.join(', ')}.`);
    if (at === 'seat') continue; // when all that has seats stands: `leftAtSeats`
    if (at === 'wall' && lies && room.told.hall) continue; // its floor climbs along its walls
    if (!isMeantFor(rule, use, hasStair) || (at === 'stair' && !hasStair)) continue;
    const kind = kindOf('thing', thing, { builtIn: THINGS, list }),
      usual = styled(thing, style, list),
      sizeOf = words => roomOf(kind, { ...usual, ...told, ...words });
    let count = 0;

    // Sets it down if nothing is there: its joint at a place of the plan, looking along `yaw`, `back` metres of it behind.
    const put = (x, z, yaw, y, words = {}, tests = {}) => {
      if (count >= most || chance() > (rule.chance ?? 1)) return false;
      const { wide, deep, high, back = deep / 2 } = sizeOf(words),
        [cos, sin] = [Math.cos(yaw), Math.sin(yaw)],
        corners = [[-wide / 2, -back], [wide / 2, -back], [wide / 2, deep - back], [-wide / 2, deep - back]].map(([u, v]) => [x + u * cos + v * sin, z - u * sin + v * cos]), // prettier-ignore
        [low, top] =
          tests.hangs || joint === 'top'
            ? [y - high, y]
            : joint === 'middle'
              ? [y - high / 2, y + high / 2]
              : [y, y + Math.max(high, 0.02)],
        // (what stands along a wall takes the wall behind it too: nothing hangs there that one could not see)
        area = boxRound(lies && at === 'wall' ? [...corners, ...[-wide / 2, wide / 2].map(u => [x + u * cos - (back + OFF_WALL) * sin, z - u * sin - (back + OFF_WALL) * cos])] : corners, room.y + low + 0.001, room.y + top - 0.001); // prettier-ignore
      if ((top > (tests.ceiling ?? lidAt(x, z)) + 0.01 && !tests.climbs) || low < -0.01) return false;
      if (tests.isInside && !corners.every(([px, pz]) => within.some(part => insidePolygon(part, px, pz)))) return false;
      const before =
          lies && at !== 'door' && boxRound(CORNERS.map(([side, ahead]) => [side * (wide / 2 + SHOULDERS), ahead * (deep - back + PAST)]).map(([u, v]) => [x + u * cos + v * sin, z - u * sin + v * cos]), room.y + 0.1, room.y + 1.8), // prettier-ignore
        near = { ...area, y0: area.y0 + behind, x0: area.x0 - HAIR, x1: area.x1 + HAIR, z0: area.z0 - HAIR, z1: area.z1 + HAIR };
      if (
        full.some(other => (!(tests.climbs && other.isPassed) && meets(near, other)) || (before && meets(before, other))) ||
        (low < 1.9 && deep - back > 0.13 && [...ways, ...aisles].some(way => meets(near, way)))
      )
        return false;
      // and room to go by between it and the wall across from it
      if (lies && at === 'wall' && ![-wide / 2, wide / 2].every(u => within.some(part => insidePolygon(part, x + u * cos + (deep - back + PAST - HAIR) * sin, z - u * sin + (deep - back + PAST - HAIR) * cos)))) return false; // prettier-ignore
      full.push(area);
      if (before) aisles.push(before);
      const own = drawnFrom({ varies, oneOf }, chance);
      placed.push({ thing, x, y, z, yaw, told: { seed: seed * 31 + index * 101 + count, ...usual, ...told, ...words, ...own } });
      count++;
      return true;
    };
    // How high a climbing floor is before a wall, `u` metres along it.
    const floorBefore = ({ frame, offset }, u) =>
      floorAt(frame.x + frame.ax * u + frame.nx * (offset + STEP), frame.z + frame.az * u + frame.nz * (offset + STEP));
    // How far it reaches under and over its joint.
    const reachOf = words => {
      const { high } = sizeOf(words);
      return joint === 'top' ? [high, 0] : joint === 'middle' ? [high / 2, high / 2] : [0, high];
    };
    // How high it hangs where the floor has climbed: as far over it as elsewhere, or lower, just under the ceiling `top`, while its foot stays over one's hand.
    const underLid = (y, climbs, words, top) => {
      const [below, above] = reachOf(words),
        most = top - above - HAIR;
      return y + climbs > most && most - below >= climbs + Math.min(y - below, FOOT_LEAST) ? most : y + climbs;
    };
    // Its joint in the face of a wall, `u` metres along it.
    const onWall = (stretch, u, y, words, { out = 0, ...tests } = {}) => {
      const { frame, offset } = stretch,
        [x, z] = [frame.x + frame.ax * u + frame.nx * (offset + out), frame.z + frame.az * u + frame.nz * (offset + out)],
        yaw = Math.atan2(frame.nx, frame.nz),
        climbs = at === 'wall' && rule.below === undefined ? floorBefore({ frame, offset: offset + out }, u) : 0;
      if (!climbs) return put(x, z, yaw, y, words, tests);
      // A hall whose floor climbs may be the foot of a cell storeys high: what climbs with it hangs under the highest ceiling there,
      // and where it reaches past its own storey, on the wall of the room above.
      const upper = roomOver(building, room, x, z),
        top = ceilingAt(building, room, x, z) - room.y,
        hangs = underLid(y, climbs, words, top);
      if (hangs + reachOf(words)[1] > lid && !(upper && hasWall([wallOver(building, upper.id, stretch)], u, sizeOf(words).wide / 2)))
        return false;
      return put(x, z, yaw, hangs, words, { ceiling: top, ...tests });
    };
    const height = rule.below === undefined ? (rule.up ?? 0) : lid - rule.below;

    if (at === 'door')
      for (const stretch of stretches) {
        if (!stretch.isSolid) continue;
        for (const { kind: hole, door, u0, u1, v1 } of stretch.holes) {
          if (hole === 'window' || !door || door.barred || door.lift) continue; // (a lift is no way out)
          const other = door.isOuter ? null : building.rooms[door.a === room.id ? door.b : door.a],
            isRoom = Boolean(other && servedBy(other)),
            leads = other ? (isRoom ? 'room' : 'way') : 'out';
          if (rule.leads && rule.leads !== leads) continue;
          const sign = rule.says && other && signsOf(building).get(other.id);
          if (rule.says && !sign) continue;
          const words = sign ? { name: { ...usual.name, text: sign }, under: { ...usual.under, text: building.style.called?.[servedBy(other)] ?? '' } } : {}, // prettier-ignore
            { wide, deep, back = deep / 2 } = sizeOf(words);
          if (over) {
            onWall(stretch, (u0 + u1) / 2, v1 - room.y + (rule.up ?? 0), words);
            continue;
          }
          // the side of the handle, as one sees it from this room
          const isLeft = (door.hand ?? 1) * (door.teller === room.id ? 1 : -1) < 0,
            half = wide / 2 + beside,
            sides = isLeft ? [u0 - half, u1 + half] : [u1 + half, u0 - half];
          for (const u of sides) {
            if (!solidOf(stretch).some(([from, to]) => u - wide / 2 > from - HAIR && u + wide / 2 < to + HAIR)) continue;
            if (onWall(stretch, u, lies ? 0 : height, words, { out: lies ? back + OFF_WALL : 0, isInside: lies })) break;
          }
        }
      }
    else if (at === 'window')
      for (const stretch of stretches) {
        if (!stretch.isSolid) continue;
        const windows = joinedWindows(stretch.holes, rule.joins);
        for (const hole of windows) {
          const [u0, u1] = [Math.max(hole.u0, stretch.u0), Math.min(hole.u1, stretch.u1)],
            [low, top] = [hole.v0 - room.y, Math.min(hole.v1 - room.y, lid - 0.06)],
            // what is wider than its window ends before that of the next one along the wall, with its head
            besides = windows.map(next => (next.u0 >= hole.u1 ? next.u0 - hole.u1 : hole.u0 - next.u1)),
            clear = Math.min(...besides.filter(gap => gap >= 0)),
            many = fits && rule.each ? Math.max(1, Math.ceil(((u1 - u0) * fits) / rule.each - 0.05)) : 1,
            share = (u1 - u0) / many,
            wide = Math.min(share * (many > 1 ? Math.min(0.985, fits ?? 1) : (fits ?? 1)), share - HEADS + (many > 1 ? 0 : clear));
          if (u1 - u0 < 0.3 || (fits && wide < least)) continue;
          if (top - low < SEEN_LEAST) continue; // it stands over the dropped ceiling, or all but a strip of it
          for (let i = 0; i < many; i++) {
            const u = u0 + ((i + 0.5) * (u1 - u0)) / many;
            if (rule.under) {
              // on the higher step where the floor climbs below it, if enough of the wall is left there
              const foot = Math.max(...[-1, 0, 1].map(side => floorBefore(stretch, u + (side * wide) / 2)));
              if (low - foot >= SILL_LEAST) onWall(stretch, u, foot, fits ? { wide, [tall]: Math.min(0.6, low - foot - 0.2) } : {});
            } else onWall(stretch, u, top + (rule.up ?? 0), fits ? { wide, [tall]: top - low + (rule.up ?? 0) } : {}, { hangs: true });
          }
        }
      }
    else if (at === 'wall')
      for (const stretch of stretches) {
        if (!stretch.isSolid) continue;
        for (const [from, to] of solidOf(stretch)) {
          const long = to - from;
          if (fits) {
            if (long * fits >= least) onWall(stretch, (from + to) / 2, height, { wide: Math.min(long * fits, rule.each ?? Infinity) });
            continue;
          }
          const { wide, deep, back = deep / 2 } = sizeOf(),
            out = lies ? { out: back + OFF_WALL, isInside: true } : {},
            many = every ? Math.max(long > every * 0.5 ? 1 : 0, Math.round(long / every)) : 1;
          if (long < wide + 0.1) continue;
          if (rule.bare) {
            for (const [low, high] of bareIn(stretch, [from, to], rule.bare, full, [room.y + 0.3, room.y + 2.2])) {
              const count = Math.floor((high - low) / rule.bare);
              for (let i = 0; i < count; i++) onWall(stretch, low + ((i + 0.5) * (high - low)) / count, lies ? 0 : height, {}, out);
            }
            continue;
          }
          for (let i = 0; i < many; i++) {
            const u = from + ((i + 0.5) * long) / many;
            SHIFTS.map(shift => Math.max(from + wide / 2 + 0.05, Math.min(to - wide / 2 - 0.05, u + shift))).some(each => onWall(stretch, each, lies ? 0 : height, {}, out)); // prettier-ignore
          }
        }
      }
    else if (at === 'stair')
      for (const stretch of stretches) {
        if (!stretch.isSolid) continue;
        const { wide, high } = sizeOf();
        for (const { part, above: next, u0, u1, footAt } of climbsAlong(building, room, stretch)) {
          const long = u1 - u0,
            many = every ? Math.max(1, Math.round(long / every)) : 1;
          if ((rule.part && rule.part !== part) || long < wide + 0.1) continue;
          for (let i = 0; i < many; i++) {
            const u = u0 + ((i + 0.5) * long) / many;
            if (hasWall([stretch, ...(footAt(u) - room.y + height + high > lid ? [wallOver(building, next, stretch)] : [])], u, wide / 2))
              onWall(stretch, u, footAt(u) - room.y + height, {}, { climbs: true });
          }
        }
      }
    else if (at === 'corner')
      for (const stretch of stretches) {
        if (!stretch.isSolid) continue;
        const { wide, deep, back = deep / 2 } = sizeOf(),
          u = stretch.u0 + beside + wide / 2;
        if (!solidOf(stretch).some(([from, to]) => from < stretch.u0 + HAIR && to > u + wide / 2)) continue;
        onWall(stretch, u, lies ? 0 : height, {}, { out: lies ? back + OFF_WALL : 0, isInside: lies });
      }
    else if (rule.before) {
      if (!box) continue;
      const side = rule.before === 'back' ? -1 : 1,
        v = side * (box.deep / 2 - beside);
      if (box.deep < beside * 1.4) continue;
      for (const shift of SHIFTS) {
        const [cos, sin] = [Math.cos(box.yaw), Math.sin(box.yaw)],
          x = box.x + shift * cos + v * sin,
          z = box.z - shift * sin + v * cos,
          ceiling = supportAt(x, z);
        if (ceiling !== undefined && put(x, z, box.yaw + (side < 0 ? Math.PI : 0), ceiling, {}, { hangs: true, ceiling, isInside: true }))
          break;
      }
    } else if (covered.length) {
      const { x0, x1, z0, z1 } = boxRound(covered.flat(), 0, 0),
        many = long => (every ? Math.max(1, Math.round(long / every)) : 1),
        [across, down] = [many(x1 - x0), many(z1 - z0)],
        isUnder = (x, z) => covered.some(part => insidePolygon(part, x, z));
      for (let i = 0; i < across; i++)
        for (let k = 0; k < down; k++) {
          const [x, z] = [x0 + ((x1 - x0) * (i + 0.5)) / across, z0 + ((z1 - z0) * (k + 0.5)) / down];
          CEILING_SHIFTS.some(([dx, dz]) => isUnder(x + dx, z + dz) && put(x + dx, z + dz, 0, lidAt(x + dx, z + dz), {}, { hangs: true, isInside: true })); // prettier-ignore
        }
    }
  }
  return placed;
}

// The room over another of its cell at a place of the plan, if any.
const roomOver = (building, room, x, z) =>
  building.rooms.find(each => each.under === room && each.parts.some(part => insidePolygon(part, x, z)));

// How high the ceiling of a room's cell is at a place of the plan, over all the storeys it spans there.
function ceilingAt(building, room, x, z) {
  const upper = roomOver(building, room, x, z);
  if (upper) return ceilingAt(building, upper, x, z);
  return room.lid ? room.lid.at(x, z) : room.y + ceilingOf(room);
}

// The same wall in the room over it, with what of it is wall told along the lower one's frame; none where it does not go on.
function wallOver(building, id, { frame, offset }) {
  const over = stretchesOf(building, building.rooms[id]).find(
    each => each.isSolid && Math.abs(each.frame.nx - frame.nx) + Math.abs(each.frame.nz - frame.nz) < 0.02 && Math.abs((each.frame.x - frame.x) * frame.nx + (each.frame.z - frame.z) * frame.nz + each.offset - offset) < 0.04, // prettier-ignore
  );
  if (!over) return null;
  const by = (over.frame.x - frame.x) * frame.ax + (over.frame.z - frame.z) * frame.az;
  return { u0: over.u0 + by, u1: over.u1 + by, holes: over.holes.map(hole => ({ ...hole, u0: hole.u0 + by, u1: hole.u1 + by })) };
}

const hasWall = (stretches, u, half) =>
  stretches.every(stretch => stretch && solidOf(stretch).some(([from, to]) => u - half > from && u + half < to));

const CEILING_SHIFTS = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6], [1, 1], [-1, -1]]; // prettier-ignore
