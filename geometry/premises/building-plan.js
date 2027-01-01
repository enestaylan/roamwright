/**
 * A building told as data (its outline, storeys, rooms, doors, stairs and front) read into what is built, walked through and seen: each room with its
 * walls, each wall with its openings, and which rooms see one another by them. The whole form is in docs/walk-in-buildings.md. Worker-safe.
 *
 * ```js
 * const building = readBuilding({
 *   name: 'Reading room',
 *   outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
 *   storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8], wide: 1.8, leaves: 2 }] } }],
 * });
 * building.rooms.map(room => room.name); // ['hall']
 * building.doors[0].b; // null: it leads out of doors
 * ```
 *
 * @level part
 * @need a building of several storeys whose rooms one walks into, out of a plan as data
 * @module
 */
import { stuffOver } from '../builder/stuff-seeds.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { cleanOutline, convexParts, cutBy } from '../../math/plane/polygon-cut.js';
import { wingsOf } from '../../math/plane/wings.js';
import { insidePolygon, polygonArea } from '../../math/plane/polygon.js';
import { fitLift, readLift, stopsOf, withShafts } from './plan-lifts.js';
import { ceilingOf, cutRooms, SLAB } from './plan-rooms.js';
import { frameOf, readStair } from './plan-stairs.js';
import { clearOfOthers, higherThan } from './houses-beside.js';
import { frontSteps, outerDoorsOf, wallSteps } from './plan-walls.js';
import { entranceSteps } from './entrance-steps.js';
import { sunkenCourt } from './sunken-court.js';
import { readHallLantern } from './hall-lantern.js';
import { readRoofLights } from './roof-lights.js';
import { ceilingUnder, readSlopes } from './sloped-roof.js';
import { inStair, toWalls } from './stair-well.js';

/** What a room has that says nothing of it. */
export const ROOM_STYLE = Object.freeze({
  floor: Object.freeze({ surface: 'tile', colour: 0xb4ada0, wear: 0.2, seed: 60 }),
  wall: Object.freeze({ surface: 'paint', colour: 0xe6e2d8, wear: 0.03 }),
  ceiling: Object.freeze({ surface: 'paint', colour: 0xefede6, wear: 0.03 }),
  door: Object.freeze({}),
  lamps: Object.freeze({ every: 3.2, colour: 0xfff4e2, power: 1 }),
  rail: Object.freeze({ high: 1, colour: 0x55585c, hand: 0x7a5534 }),
  thick: 0.15,
});

const ROOF = Object.freeze({ kind: 'flat', slope: 0.5, eave: 0.5, surface: 'felt', colour: 0x77736b, wear: 0.5 }), // what it has that says nothing of it
  isIn = (room, [x, z]) => room.parts.some(part => insidePolygon(part, x, z));

// Its storeys with their rooms, and which of these are one: what both readings below begin with.
function* storeySteps(plan) {
  const { name, at = [0, 0], y = 0, turn = 0, cellars = 0, grounded = false, front = {}, fronts = [], roof = {} } = plan,
    who = `The building "${name}"`;
  if (!name) throw new TypeError('A building needs a `name`');
  if (!plan.outline || !plan.storeys?.length) throw new TypeError(`${who} needs an \`outline\` and \`storeys\``);
  const lamps = plan.style?.lamps === null ? null : { ...ROOM_STYLE.lamps, ...plan.style?.lamps },
    style = { ...ROOM_STYLE, ...plan.style, lamps, rail: { ...ROOM_STYLE.rail, ...plan.style?.rail } },
    stuffOf = (part, told) => (told === null ? null : stuffOver(stuffOver(ROOM_STYLE[part] ?? {}, style[part]), told)),
    outline = cleanOutline(plan.outline),
    isSloped = roof.kind === 'sloped',
    hasPitches = ['pitched', 'gabled', 'barrel'].includes(roof.kind),
    // over the storey that is on top
    over = {
      ...ROOF,
      ...roof,
      hasPitches,
      ...(roof.parts === 'wings' && { parts: wingsOf(cleanOutline(plan.storeys.at(-1).outline ?? plan.outline), { least: roof.least }) }),
      ...(isSloped && readSlopes(roof, who)),
    };
  let level = 0;
  for (let i = 0; i < cellars; i++) level -= plan.storeys[i].height;
  const base = level,
    names = plan.storeys.map((told, index) => String(told.name ?? index - cellars)),
    shafts = (plan.lifts ?? []).map((told, index) => readLift(told, { index, names, who })),
    rooms = [],
    storeys = [];
  function readStorey(told, index) {
    const own = told.outline ? cleanOutline(told.outline) : outline,
      where = `${who}, storey ${told.name ?? index}`,
      storey = {
        index,
        name: told.name ?? String(index - cellars),
        y: level,
        height: told.height,
        outline: own,
        told,
        where,
        isCellar: index < cellars,
      };
    if (told.lifts) throw new TypeError(`${where}: a shaft goes through storeys: tell \`lifts\` on the plan, with \`from\` and \`to\``);
    if (!(told.height > 1.5)) throw new RangeError(`${where}: its \`height\` is ${told.height}`);
    level += told.height;
    const isTop = index === plan.storeys.length - 1;
    storey.rooms = withShafts(cutRooms(told.rooms, own, where), shafts, storey).map(room => {
      const { told: words } = room,
        raised = words.floorRise ?? 0;
      if (!Number.isFinite(raised) || !(raised >= 0 && raised < told.height - 1.5) || (raised && (words.sky || words.over)))
        throw new RangeError(`${where}: a raised floor needs a room with headroom`);
      const read = Object.assign(room, {
        ...{ id: rooms.length, storey: index, where: `${where}, room "${room.name}"` },
        ...{
          y: storey.y + raised,
          height: told.height - raised,
          isSky: words.sky === true,
          over: words.over ?? null,
          holes: [],
          wells: [],
          taken: [],
        },
        ...{
          floor: stuffOf('floor', words.floor),
          wall: stuffOf('wall', words.wall),
          ceiling: words.ceiling === 'open' ? null : stuffOf('ceiling', words.ceiling),
          isOpenAbove: words.ceiling === 'open',
          lamps:
            words.ceiling === 'open'
              ? null
              : words.lamps === undefined
                ? style.lamps
                : words.lamps && { ...ROOM_STYLE.lamps, ...style.lamps, ...words.lamps },
        },
      });
      if (read.ceiling?.follows && !(read.ceiling.follows === 'roof' && isSloped && isTop))
        throw new TypeError(`${read.where}: a ceiling follows the 'roof', a sloped one right over it`);
      // what its walls, its boards and its beams end at
      read.lid = read.ceiling?.follows ? ceilingUnder(over, read.y + ceilingOf(read)) : null;
      return read;
    });
    for (const room of storey.rooms) rooms.push(Object.assign(room, { id: rooms.length }));
    const floors = storey.rooms.reduce((sum, room) => sum + room.area, 0),
      all = polygonArea(own);
    if (Math.abs(floors - all) > 0.02 * all + 0.5)
      throw new RangeError(`${where}: its rooms take ${floors.toFixed(1)} square metres of ${all.toFixed(1)}`);
    storeys.push(storey);
  }
  for (const [index, told] of plan.storeys.entries()) {
    // Summing decimal cellar heights both ways can leave the entrance just off zero, so lifts miss their starting stop.
    if (index === cellars) level = 0;
    readStorey(told, index);
    yield;
  }

  // Rooms with no floor between them are one cell.
  const cellOf = room => {
    if (!room.over) return room.id;
    const under = storeys[room.storey - 1]?.rooms.find(each => each.name === room.over);
    if (!under) throw new TypeError(`${room.where} is over "${room.over}", which is no room of the storey below`);
    room.under = under;
    return cellOf(under);
  };
  for (const room of rooms) room.cell = cellOf(room);
  return {
    ...{ name, at, y, turn, cellars, grounded, front, fronts, roof, who, style },
    ...{ outline, over, base, level, shafts, rooms, storeys },
  };
}

/**
 * The reading of a plan in steps, of which none takes long: a page reads a great house over some frames, while whoever makes for it is still on the way.
 *
 * @param {object} plan As {@link readBuilding} takes it.
 * @returns {Generator<void, ReturnType<typeof readBuilding>>}
 */
export function* buildingSteps(plan) {
  const { name, at, y, turn, cellars, grounded, front, fronts, roof, who, style, outline, over, base, level, shafts, rooms, storeys } =
      yield* storeySteps(plan),
    { hasPitches } = over;
  storeys.forEach((storey, i) => {
    const over = storeys[i + 1]?.rooms.flatMap(room => room.parts) ?? [];
    for (const room of storey.rooms) {
      if (room.told.sunken) {
        if (i || !room.isSky) throw new TypeError(`${room.where}: a sunken court must be open to the sky on the lowest storey`);
        const court = sunkenCourt(room.told.sunken, room.y),
          rim = room.parts.flatMap(part => cutBy(part, court.outline).outside);
        if (Math.abs(room.area - polygonArea(court.outline) - rim.reduce((sum, part) => sum + polygonArea(part), 0)) > 1e-4)
          throw new RangeError(`${room.where}: the sunken area reaches outside the court`);
        room.court = { ...court, rim };
      }
      room.rooflights = readRoofLights(room.told.rooflights, room, over);
      room.lantern = readHallLantern(room.told.lantern, room, over);
      if (room.lantern?.barrel && !storeys[i + 1] && roof.kind && roof.kind !== 'flat')
        throw new TypeError(`${room.where}: a barrel needs a flat roof`);
      if ((room.rooflights.length || room.lantern) && hasPitches && !storeys[i + 1])
        throw new TypeError(`${room.where}: a roof light or a lantern is for a flat roof`);
    }
  });
  // Keep the order of a span's corners: the two slopes may have different colours.
  const spans = over.parts ?? [storeys.at(-1).outline];
  if (roof.kind === 'pitched') over.parts = spans.flatMap(convexParts);
  if (roof.kind === 'gabled' || roof.kind === 'barrel') {
    over.parts = spans.map(cleanOutline);
    if (over.parts.some(part => part.length !== 4)) throw new TypeError(`${who}: each part of a ${roof.kind} roof needs four corners`);
  }
  const outside = yield* frontSteps({ storeys, front, fronts, cellars });
  for (const each of outside) each.bare = clearOfOthers(each, each.bare, higherThan(plan.beside, each.levels.at(-1)));
  const lifts = shafts.map(shaft => fitLift(shaft, { storeys, fronts: outside, thick: style.thick })),
    { walls, doors } = yield* wallSteps({ storeys, style, fronts: outside, landAt: plan.landAt, who });
  for (const door of doors) {
    const a = rooms[door.a],
      b = rooms[door.b];
    if (!b || a.y === b.y) continue;
    const lower = a.y < b.y ? a : b;
    const approach = entranceSteps(door, lower);
    lower.taken.push(approach.outline);
    (lower.approaches ??= []).push(approach);
  }
  const stairs = [];
  for (const storey of storeys)
    for (const told of storey.told.stairs ?? []) {
      yield;
      const { where } = storey,
        frame = told.round ? null : frameOf(told, where),
        middle = told.round ?? inStair(frame, frame.along / 2, 0),
        room = storey.rooms.find(each => isIn(each, middle)),
        above = storeys[storey.index + 1]?.rooms.find(each => isIn(each, middle));
      if (!room) throw new RangeError(`${where}: a stair stands outside every room, at ${middle}`);
      if (!above) throw new RangeError(`${where}: a stair at ${middle} has no storey over it to lead to`);
      if (room.told.floorRise || above.told.floorRise)
        throw new RangeError(`${where}: a stair between storeys needs two full-height rooms`);
      const more = frame && toWalls(frame, { building: { walls }, below: room, above, doors, turns: Boolean(told.turns) }),
        stair = Object.assign(readStair(told, { storey, where, style, more: more ?? undefined }), { room: room.id, above: above.id });
      // nothing else stands on it, nor where one sets foot on it or leaves it
      room.taken.push(stair.keeps[0]);
      above.taken.push(stair.keeps[1]);
      if (!above.over) {
        room.wells.push(stair);
        above.holes.push(stair);
      }
      stairs.push(stair);
    }
  const cells = Array.from(
    Map.groupBy(rooms, room => room.cell),
    ([id, own]) => ({
      id,
      rooms: own,
      isSky: own[0].isSky,
      y0: own[0].court?.floors[0].y1 ?? own[0].y,
      y1: Math.max(...own.map(room => room.lantern?.top ?? room.y + room.height)),
    }),
  );
  return {
    ...{
      name,
      at,
      y,
      turn,
      outline,
      storeys,
      rooms,
      cells,
      walls,
      doors,
      fronts: outside,
      stairs,
      style,
      base,
      top: level,
      grounded,
      beside: plan.beside ?? [],
    },
    lifts: stopsOf(lifts, { storeys, doors }),
    roof: over,
  };
}

/**
 * Reads a plan.
 *
 * For a stair up to a gallery, put the stair area inside the gallery footprint on the upper floor. Use an `inset` for the
 * gallery and `over` for the rest of the hall. The room over the middle of the stair gets the well cut in its floor.
 * Leave a strip of floor between the top step and the open edge. A column below the gallery needs floor over its head too.
 *
 * @param {object} plan As docs/walk-in-buildings.md has it: `name`, `at`, `y`, `turn`, `outline`, `cellars`, `grounded`, `storeys`, `lifts`, `front`, `fronts`, `roof`, `style`; `landAt`, the height of the land by place in its own frame, for a house in a slope; `beside`, what stands wall to wall with it (`withNeighbours`).
 * @returns {{ name: string, at: number[], y: number, turn: number, outline: number[][], storeys: object[], rooms: object[], cells: object[], walls: object[], doors: object[],
 *   fronts: object[], stairs: object[], lifts: object[], roof: object, base: number, top: number, grounded: boolean, beside: object[] }} All in the plan's own frame, metres, heights counted from its ground floor. A `room` has its `parts`,
 *   its `round`, `y` and `height`, its stuffs and the `cell` it belongs to: rooms with no floor between them are one cell. A `wall` has its two rooms `a` and `b` (null: out of doors),
 *   the line `from` `to` with b to its right, its `kind` ('wall', 'open', 'glass' or 'outer'), and its `holes`. A `lift` has its shaft and its `stops`
 *   (`stopsOf`).
 * @throws {TypeError | RangeError} What cannot stand, by the names of storey and room.
 */
export const readBuilding = plan => atOnce(buildingSteps(plan));

/**
 * The doors of a plan that lead out of doors, as `readBuilding` has them, without the walls and windows of all its rooms: a third of the work, for whoever only asks where one goes in.
 *
 * @param {object} plan As {@link readBuilding} takes it.
 * @returns {{ at: number[], y: number, turn: number, doors: object[] }}
 */
export function readOuterDoors(plan) {
  const { at, y, turn, cellars, front, fronts, style, storeys } = atOnce(storeySteps(plan));
  return { at, y, turn, doors: outerDoorsOf({ storeys, style, fronts: atOnce(frontSteps({ storeys, front, fronts, cellars })) }) };
}

// The ground is cut before a plan has been read, including courts in rooms made by cuts.
function depthUnder(rooms) {
  if (Array.isArray(rooms)) return rooms.reduce((deep, room) => Math.max(deep, depthUnder(room)), 0);
  return rooms?.sunken?.depth ?? (rooms?.parts || rooms?.part ? depthUnder(rooms.parts ?? rooms.part) : 0);
}

/**
 * The ground a building takes out of the land, as a hole of `layGround`: without it grass grows through its floor.
 *
 * @param {object} plan Of it are read `outline`, `at`, `y`, `turn`, `storeys` and `cellars`, how many of them lie under the ground.
 * @returns {import('../ground/laid-ground.js').GroundHole} In the world; `open`, for the building closes it.
 */
export function groundUnder(plan) {
  const { at = [0, 0], y = 0, turn = 0, cellars = 0, storeys } = plan,
    [cos, sin] = [Math.cos(turn), Math.sin(turn)],
    deep = storeys.slice(0, cellars).reduce((sum, { height }) => sum + height, 0) + depthUnder(storeys[0].rooms);
  return { points: plan.outline.map(([x, z]) => [at[0] + x * cos + z * sin, at[1] - x * sin + z * cos]), y: y - deep - SLAB, open: true };
}
