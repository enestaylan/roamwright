/**
 * Sets a thing down in a room (`startRoom`): one of the engine's kinds, or a world's own. What it does to the room it stands in is worked out
 * from its shape, so a new kind has it too: it bars a walker's way, keeps the light from what is behind it, and has its tops told, for
 * people to keep out of and lay their arms on.
 *
 * ```js
 * const room = startRoom('study', { x: 0, z: 0 });
 * const { board } = furnish(room, 'table', { x: 1, z: 0.5, yaw: 0.2, wide: 1.6 });
 * furnish(room, 'jug', { on: board.top, x: 0.3 });
 * furnish(room, 'spotRail', { y: 3, bakedLight: { power: 1.5 } });
 * furnish(room, 'spotRail', { y: 6, wide: 8, every: 2, bakedLight: { power: 5, range: 14 } });
 * furnish(room, 'softLight', { x: -2, bakedLight: { joint: 'light', colour: 0xddeaff, down: 0 } });
 * ```
 *
 * @level place
 * @need a thing set down in a room, barring the way and holding what stands on it
 * @module
 */
import { Vector3 } from 'three';
import { C } from '../builder/primitives.js';
import { furnitureTop } from '../props/furniture-tops.js';
import { standing } from '../props/craft.js';
import { roomOf } from '../props/spread.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { kindOf } from '../../runtime/kinds/kinds.js';
import { THINGS, buildThing } from '../props/thing-kinds.js';
import { standsOf } from './stands.js';

const BAND = 0.025, // metres of height looked at together
  SHUT = 0.55, // the share of a side that must be filled for light not to come by
  GAP = 2, // bands of an opening too low to matter
  STEPPED_OVER = 0.25, // metres: what is lower bars nobody
  KICKED_ASIDE = 0.44, // metres across: so is what is narrower,
  SLIM = 0.25, // or narrower than this, where it is closed to its foot
  OWN_SHADE = 0.045, // metres past its sides that the box reaches in which a round thing shades: past the 0.035 a point is moved out before it is lit
  HIP_HIGH = 0.6, // and this high, as a cask is and a tall stool is not
  BRUSHED_BY = 0.62, // metres across: what is narrower is gone round close, as a chair is
  LEVEL = 0.98, // how straight up a top must face for a thing to stand on it
  ARMS_LENGTH = 0.2; // metres of a top's shorter side: on what is smaller nobody lays an arm

// What of a thing bars the way, where its kind names the joints that tell it (`barsBy`): each as wide, deep and high as its joint says. A lintel or roof keeps its clearance under it.
const barriersOf = (joints, names) =>
  names.flatMap(name => {
    const [part, joint] = name.split('.');
    return [joints[part]].flat().flatMap(each => each?.[joint] ?? []);
  });

const corner = new Vector3(),
  edges = [new Vector3(), new Vector3()],
  corners = [new Vector3(), new Vector3(), new Vector3()];

// The triangles written into a builder since `from`, each as three points in the frame `home` leads to.
function eachTriangle(builder, from, home, take) {
  const { positions, indexed } = builder,
    end = builder.count / 3,
    give = (a, b, c) => {
      [a, b, c].forEach((vertex, i) => corners[i].fromArray(positions, vertex * 3).applyMatrix4(home));
      take(...corners);
    };
  let next = from;
  const plain = to => {
    for (; next < to; next += 3) give(next, next + 1, next + 2);
  };
  for (const { first, end: last, corners: shared } of indexed ?? []) {
    if (first < from) continue;
    plain(first);
    for (let i = 0; i < shared.length; i += 3) give(first + shared[i], first + shared[i + 1], first + shared[i + 2]);
    next = last;
  }
  plain(end);
}

// How far a thing reaches in its own frame, and between which heights it lets no light by.
function bulkOf(room, before, home) {
  const low = new Vector3(Infinity, Infinity, Infinity),
    high = new Vector3(-Infinity, -Infinity, -Infinity),
    sides = [new Map(), new Map()], // by the axis they face, square metres in each band of height
    lids = new Map(); // what faces up, likewise
  let reach = 0;
  for (const [surface, builder] of Object.entries(room.B))
    eachTriangle(builder, before[surface], home, (a, b, c) => {
      for (const point of [a, b, c]) {
        low.min(point);
        high.max(point);
        reach = Math.max(reach, Math.hypot(point.x, point.z));
      }
      const across = edges[0].subVectors(b, a).cross(edges[1].subVectors(c, a)),
        bottom = Math.min(a.y, b.y, c.y),
        top = Math.max(a.y, b.y, c.y);
      if (across.y > 0) lids.set(Math.floor(top / BAND), (lids.get(Math.floor(top / BAND)) ?? 0) + across.y / 2);
      if (top - bottom < 1e-6) return;
      [across.x, across.z].forEach((double, axis) => {
        if (double <= 0) return; // the far side is as full as the near one
        for (let band = Math.floor(bottom / BAND); band * BAND < top; band++) {
          const share = (Math.min(top, (band + 1) * BAND) - Math.max(bottom, band * BAND)) / (top - bottom);
          sides[axis].set(band, (sides[axis].get(band) ?? 0) + (double / 2) * share);
        }
      });
    });
  const wide = high.x - low.x,
    deep = high.z - low.z,
    shut = [];
  for (let band = Math.floor(low.y / BAND); band * BAND < high.y; band++) {
    const filled = (axis, long) => (sides[axis].get(band) ?? 0) >= SHUT * BAND * long;
    if (!filled(0, deep) || !filled(1, wide)) continue;
    const last = shut.at(-1);
    if (last && band - last.to <= GAP) last.to = band + 1;
    else shut.push({ from: band, to: band + 1 });
  }
  // rails on all four sides shut nothing in: something must lie across between them
  const covered = ({ from, to }) => {
    let square = 0;
    for (let band = from; band <= to; band++) square += lids.get(band) ?? 0;
    return square > wide * deep * 0.5;
  };
  return {
    low,
    high,
    wide,
    deep,
    reach,
    shut: shut.filter(covered).map(({ from, to }) => [Math.max(low.y, from * BAND), Math.min(high.y, to * BAND)]),
  };
}

// Every place named `top` that says how large it is, highest first; one just under another is that one's own underside.
function topsOf(joints, home) {
  const tops = Object.values(joints)
    .flat()
    .flatMap(({ top }) => top ?? [])
    .filter(({ at, wide, deep }) => Math.min(wide, deep) > ARMS_LENGTH && at.elements[5] > LEVEL) // a ball on an arm is no top, nor a lid thrown back
    .map(joint => ({ ...joint, y: corner.setFromMatrixPosition(joint.at).applyMatrix4(home).y }))
    .sort((a, b) => b.y - a.y);
  return tops.filter(({ y }, i) => !tops.slice(0, i).some(above => above.y - y < 0.15));
}

// Whether the way is barred here already: what is raised off the floor stands on what bars it, or on a floor of its own.
const barred = (room, x, z) =>
  room.solid.some(it => {
    const dx = x - it.x,
      dz = z - it.z;
    if (it.r) return Math.hypot(dx, dz) < it.r;
    const c = Math.cos(it.rot ?? 0),
      s = Math.sin(it.rot ?? 0);
    return Math.abs(dx * c - dz * s) < it.hx && Math.abs(dx * s + dz * c) < it.hz;
  });

// A bulb may be part of a larger fitting. Its joint follows the part through every turn and offset.
const LAMP_WHITE = 0xfff4e2;
function lightFrom(room, joints, { joint = 'lamps', colour = LAMP_WHITE, power = 1, range = 8, down = 0.85 }) {
  const [r, g, b] = C(colour);
  for (const part of Object.values(joints).flat()) {
    const bulbs = part[joint];
    if (!bulbs) continue;
    for (const { at } of [bulbs].flat()) {
      const { x, y, z } = corner.setFromMatrixPosition(at);
      room.lamps.push({ x, y, z, r, g, b, power, range, down });
    }
  }
}

// How many corners each builder of a room holds.
const countsOf = ({ B }) => Object.fromEntries(Object.entries(B).map(([surface, builder]) => [surface, builder.count / 3]));

// Give the plan and the builder the same doors standing open and the same things on the shelf.
const fittingSeed = (x, y, z) => (Math.round(x * 1301 + y * 709 + z * 797) >>> 0) + 1;

/**
 * The floor to leave free for a thing at its given place, including the way up to its front.
 *
 * @param {object} kind The thing's recipe as roomOf takes it.
 * @param {object} options Its position, yaw and dimensions as given to furnish.
 * @param {number} [before=0] Clear distance to keep in front of it in metres.
 * @returns {number[][]} The four corners as x,z pairs in metres.
 */
export function fittingFloor(kind, options, before = 0) {
  const { x = 0, y = 0, z = 0, yaw = 0 } = options,
    { wide, deep, back = deep / 2 } = roomOf(kind, { seed: fittingSeed(x, y, z), ...options }),
    [cos, sin] = [Math.cos(yaw), Math.sin(yaw)],
    half = wide / 2,
    front = deep - back + before;
  return [[-half, -back], [-half, front], [half, front], [half, -back]].map(([u, v]) => [x + u * cos + v * sin, z - u * sin + v * cos]); // prettier-ignore
}

/**
 * Sets a thing down in a room.
 *
 * @param {object} room The room, as `startRoom` gives it.
 * @param {string} name Which thing: one of `THINGS`, or one told with `defineKind('thing', ...)`.
 * @param {object} [options] A word, or a part by its name, as `buildThing` takes them. And:
 * @param {number} [options.x=0] Metres east of the room's middle, or of the middle of what it stands on; `z` likewise south, `y` up.
 * @param {number} [options.y=0]
 * @param {number} [options.z=0]
 * @param {number} [options.yaw=0] Which way its front looks, radians from south towards east.
 * @param {number} [options.detail] How coarse it is made, where that is not the room's own `detail`.
 * @param {import('../builder/assemble.js').Joint} [options.on] What it stands on: a joint of another thing, `table.board.top`.
 * @param {(string | [string, object])[]} [options.holds] What stands on its shelves, or in it where it is a case: things by name, each with what it alone is told. They are taken by chance, and none
 *   is higher than its shelf.
 * @param {{ joint?: string, colour?: number, power?: number, range?: number, down?: number }} [options.bakedLight] Light at every joint of this name on the parts
 *   of the thing (default `lamps`). Warm white by default, power 1 per bulb, range 8 metres, share shining down 0.85.
 * @param {boolean} [options.bars] Whether it bars a walker's way. A thing large enough to does, if it stands on no other and does not hang. A
 *   number, or a list, is a word of the thing's own: how many bars a window has.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [list] The world's own list, where a page has more than one world.
 * @returns {object} The joints of its parts, for `on`. Where one can sit on it is noted in the room's `seats`: `{ thing, x, y, z, yaw, board, tipped, rail? }` (`isStation` where one stands, runs or lies: a running belt, a mat), `rail` the drop from a stool seat to its footrest and the distance ahead of its centre (metres), `tipped` where it is folded up, `y` the height of the seat and `board` that
 *   of its writing arm or desk, or 0. Where one stands before it, or behind it to serve, is noted in its `stands` (`standsOf`, stands.js), if its kind tells of that.
 */
export function furnish(room, name, { x = 0, y = 0, z = 0, yaw = 0, on, bars, holds, bakedLight, ...options } = {}, list) {
  const isOwn = bars !== undefined && typeof bars !== 'boolean', // a window's or a skylight's own bars, how many it has
    at = on ? on.at.clone().multiply(standing(x, y, z, yaw)) : standing(room.O.x + x, y, room.O.z + z, yaw),
    before = countsOf(room),
    joints = buildThing(room.B, name, { seed: fittingSeed(x, y, z), detail: room.detail, ...options, ...(isOwn && { bars }), at }, list),
    home = at.clone().invert(),
    { low, high, wide, deep, reach, shut } = bulkOf(room, before, home),
    turn = Math.atan2(at.elements[8], at.elements[10]),
    foot = at.elements[13],
    middle = new Vector3((low.x + high.x) / 2, 0, (low.z + high.z) / 2).applyMatrix4(at),
    broad = Math.max(wide, deep),
    closed = shut[0]?.[0] < STEPPED_OVER,
    round = reach < broad * 0.58 && Math.min(wide, deep) > broad * 0.85,
    // what shades itself does it by a box: a round thing lies wholly within its own, or its sides would go in and out of its shade
    [shadeWide, shadeDeep] = [wide, deep].map(size => (round ? size / 2 + OWN_SHADE : size * 0.48)),
    stands = high.y > STEPPED_OVER && broad > (closed && high.y > HIP_HIGH ? SLIM : KICKED_ASIDE);
  if (broad > KICKED_ASIDE && kindOf('thing', name, { builtIn: THINGS, list }).shades !== false)
    for (const [from, to] of shut)
      room.occluders.push({
        x: middle.x,
        y: foot + (from + to) / 2,
        z: middle.z,
        hx: shadeWide,
        hy: (to - from) / 2,
        hz: shadeDeep,
        ry: turn,
      });
  if (
    (isOwn ? null : bars) ??
    (!on && (kindOf('thing', name, { builtIn: THINGS, list }).bars ?? (stands && !(y > 0 && barred(room, middle.x, middle.z)))))
  ) {
    const { barsBy } = kindOf('thing', name, { builtIn: THINGS, list });
    if (barsBy) {
      for (const each of barriersOf(joints, [barsBy].flat())) {
        const { x: px, z: pz } = corner.setFromMatrixPosition(each.at),
          [, , , , , , , , ax, , az] = each.at.elements;
        const bottom = foot + (each.under ?? 0);
        room.solid.push({
          x: px,
          z: pz,
          hx: each.wide / 2,
          hz: each.deep / 2,
          rot: Math.atan2(ax, az),
          ...(each.under && { foot: bottom }),
          top: bottom + each.high,
        });
      }
    } else {
      const top = foot + high.y;
      if (round) room.solid.push({ x: middle.x, z: middle.z, r: broad / 2, top });
      else if (broad < BRUSHED_BY && !closed) room.solid.push({ x: middle.x, z: middle.z, r: (wide + deep) * 0.22, top });
      else room.solid.push({ x: middle.x, z: middle.z, hx: wide / 2, hz: deep / 2, rot: turn, top });
    }
  }
  if (!on && high.y > STEPPED_OVER && broad > SLIM)
    for (const top of topsOf(joints, home)) {
      const place = corner.setFromMatrixPosition(top.at),
        solid = shut.find(([from, to]) => top.y > from - BAND && top.y < to + BAND * 2);
      room.tops?.push(
        furnitureTop({
          x: place.x,
          z: place.z,
          hx: top.wide / 2,
          hz: top.deep / 2,
          turn,
          top: place.y,
          under: foot + Math.min(top.y - 0.03, solid?.[0] ?? Infinity),
        }),
      );
    }
  const { hangs, stands: rows } = kindOf('thing', name, { builtIn: THINGS, list });
  if (!hangs) room.seats?.push(...seatsOf(joints, name)); // (a hoop of candles calls their places seats too)
  if (rows) room.stands?.push(...standsOf(rows, { thing: name, bulk: { low, high }, at }));
  if (bakedLight) lightFrom(room, joints, bakedLight);
  room.marks?.push({ name, told: options, from: before, to: countsOf(room) });
  if (holds) fillShelves(room, joints, holds, options.seed ?? Math.round(x * 131 + z * 71), list);
  return joints;
}

const TURNED = 0.25; // how far a thing on a shelf is turned at most, radians

// Sets things side by side on every shelf of what was built, each a little turned and not one like the next.
function fillShelves(room, joints, holds, seed, list) {
  const chance = mulberry32(seed + 401),
    shelves = Object.values(joints)
      .flat()
      .flatMap(part => [part?.inside, ...(Array.isArray(part?.shelves) ? part.shelves : [])])
      .filter(shelf => shelf?.wide > SLIM)
      .map(shelf => ({ shelf, y: corner.setFromMatrixPosition(shelf.at).y }))
      .sort((a, b) => a.y - b.y),
    whole = shelves[0]?.shelf.high ?? 0.4,
    many = holds.map(each => [each].flat()).map(([thing, told = {}]) => ({ thing, told, ...roomOf(kindOf('thing', thing, { builtIn: THINGS, list }), told) })); // prettier-ignore
  let last = null;
  for (const [i, { shelf, y }] of shelves.entries()) {
    const free = (shelves[i + 1]?.y ?? shelves[0].y + whole) - y - 0.02;
    let left = -shelf.wide / 2 + 0.02;
    for (;;) {
      const fitting = many.filter(
        ({ wide, deep, high }) => left + wide + deep * TURNED < shelf.wide / 2 && deep < shelf.deep && high < free,
      );
      if (!fitting.length) break;
      const others = fitting.filter(each => each !== last),
        taken = (others.length ? others : fitting)[Math.floor(chance() * (others.length || fitting.length))],
        most = Math.min(TURNED, (shelf.deep - taken.deep) / taken.wide), // so far that its corners stay in the case
        yaw = (chance() * 2 - 1) * most,
        [wide, deep] = [taken.wide + taken.deep * Math.abs(yaw), taken.deep + taken.wide * Math.abs(yaw)],
        z = (chance() - 0.5) * Math.max(0, shelf.deep - deep);
      furnish(room, taken.thing, { on: shelf, x: left + wide / 2, z, yaw, ...taken.told, seed: Math.floor(chance() * 1e6) }, list);
      last = taken;
      left += wide + 0.05 + chance() * 0.14;
    }
  }
}

// metres: joints nearer than this are one seat, as a beam's and the shell's on it
const ONE_SEAT = 0.12;

// Where people sit on a thing: at every joint of its parts called `seat` or `seats`, and on top of what is its `seat` and has no such joint, as a stool's; with
// the height of the board to write on, where it has one; and at one called `station` or `stations` where they are at it who do not sit.
function seatsOf(joints, thing) {
  const sat = [joints.seat ?? []].flat().map(part => (part.seat || part.seats ? part : { seat: part.top })),
    parts = [...Object.entries(joints).flatMap(([name, part]) => (name === 'seat' ? [] : part)), ...sat],
    ring = joints.frame?.ring,
    board = joints.arm?.top?.at.elements[13] ?? joints.desk?.top?.at.elements[13] ?? 0;
  // A terrace can have several desks at one height, each curved away from its middle. Pair the joints on each stretch before
  // the room reduces its table tops to the highest one at each level.
  let atDesk;
  if (joints.desks && joints.seats) {
    const desks = [joints.desks].flat();
    atDesk = new Map();
    for (const [i, row] of [joints.seats].flat().entries()) {
      const top = desks[i]?.top;
      if (top) for (const seat of row.seats ?? []) atDesk.set(seat, top.at.elements[13]);
    }
  }
  const noted = (seat, more) => {
      const e = seat.at.elements;
      return { thing, x: e[12], y: e[13], z: e[14], yaw: Math.atan2(e[8], e[10]), board: atDesk?.get(seat) ?? board, ...more };
    },
    stations = parts
      .flatMap(part => [part?.station, ...(part?.stations ?? [])])
      .filter(station => station?.at)
      .map(station => noted(station, { isStation: true }));
  const seated = parts
    .flatMap(part => [part?.seat, ...(Array.isArray(part?.seats) ? part.seats : [])])
    .filter(seat => seat?.at)
    .map(seat =>
      noted(seat, {
        tipped: seat.tipped ?? false,
        ...(ring && { rail: { drop: seat.at.elements[13] - ring.at.elements[13], ahead: ring.deep / 2 } }),
      }),
    )
    .filter(({ x, y, z }, i, all) => !all.slice(i + 1).some(other => Math.hypot(other.x - x, other.y - y, other.z - z) < ONE_SEAT));
  return [...seated, ...stations];
}

/**
 * Sets down a room's things from rows of data, one after another.
 *
 * ```js
 * furnishRows(room, [
 *   { thing: 'table', x: 1, z: 0.5, wide: 1.6 },
 *   { thing: 'stool', places: [[0.2, 1.1], [1.8, 1.1], [1, -0.2, Math.PI]] }, // x, z and yaw
 *   { thing: 'jug', y: 0.76, places: [{ x: 0.7, z: 0.5, color: 0x8a5a3a }, { x: 1.2, z: 0.4 }] },
 * ]);
 * furnishRows(room, [{ thing: 'hangingLamp', y: 2.2, ceiling: 2.8, places: [[-1, 0], [1, 0]] }], kit.lamp); // lamps, by the room kit
 * ```
 *
 * @param {object} room The room, as `startRoom` gives it.
 * @param {({ thing: string, places?: (number[] | object)[] } & object)[]} rows Each names a thing and tells what `furnish` takes of it. With `places` one
 *   stands at each: `[x, z, yaw]`, or what is its own.
 * @param {(room: object, name: string, options: object) => any} [put=furnish] What sets one down: a room kit's `lamp`, for things that burn.
 * @returns {any[]} What `put` gives back for each, in their order.
 */
export function furnishRows(room, rows, put = furnish) {
  return rows.flatMap(({ thing, places = [{}], ...told }) =>
    places.map(place => {
      const own = Array.isArray(place) ? { x: place[0], z: place[1], yaw: place[2] ?? told.yaw ?? 0 } : place;
      return put(room, thing, { ...told, ...own });
    }),
  );
}
