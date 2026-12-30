/**
 * A long low bridge for a street of today over broad water: a carriageway with its lanes and tram rails between two walks, on piers or
 * columns, level or humped, with rails that people lean and fish from, lamps, a row of glazed rooms under the deck along both sides where
 * it has them, and a stretch that can be lifted between four keepers' towers. A maker for `planQuarter({ landmarks })`. Worker-safe.
 *
 * ```js
 * // wide, with trams in the middle, cafes under its deck, a stretch that opens, and rods along its rails
 * const long = { x: -83, y: 5, z: 620, yaw: 2.07, size: [460, 42] };
 * buildRoadBridge(long, { trams: true, rooms: true, opens: 60, rods: 60 });
 * // two lanes on slim columns, humped, without a room or a tower
 * buildRoadBridge({ x: 0, y: 3, z: 0, size: [90, 11] }, { rise: 2.4, span: 15, piers: 'columns' });
 * // a broad one of many piers, level, its lamps in the middle
 * buildRoadBridge({ x: 0, y: 6, z: 0, size: [300, 25] }, { span: 30, lampsAt: 'middle' });
 * ```
 *
 * @level whole
 * @need a road bridge over a harbour or a broad river of today
 * @module
 */

import { createHash } from '../../math/numbers/random.js';
import { CityFaces, ROOM, SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { LEVEL, addPane } from './city-window.js';

const STEEL = C(0x9aa3a6),
  PAINTED = C(0xc9cec8),
  DARK = C(0x353c40),
  CONCRETE = C(0x9a968c),
  ASPHALT = C(0x45474a),
  FLAGS = C(0xa39d92),
  GLOW = [1, 0.8, 0.55],
  TRACK = C(0x7d7a74), // the ground of the trams' own way
  KERBS = C(0x8c8a85),
  PLASTER = C(0xcfc6b4), // the back walls of the rooms
  LAMPLIT = [0.9, 0.86, 0.7], // a keeper's windows
  LINE = C(0xc8ccc8),
  RODS = [0x24282c, 0x5a2a20, 0x2c3f52].map(colour => C(colour)),
  // the lit boards over the rooms
  BOARDS = [
    [1, 0.5, 0.2],
    [0.9, 0.85, 0.7],
    [0.3, 0.6, 1],
    [1, 0.2, 0.15],
  ];
const KERB = 0.16, // metres the walks stand over the road
  RAIL = 1.08, // metres over the walk
  DEEP = 1.1, // of the girders under the deck
  UNDER = 11, // metres the piers go down under the street's level
  ROOMS = { high: 2.9, back: 6.5, walk: 2.2, pane: 3.2 }; // of the rooms under the deck: metres high, deep, before them, to a pane
const LANE = 3.3;

/**
 * How such a bridge is made; metres.
 * @typedef {object} RoadBridgeForm
 * @property {number} [rise=0] How much higher its middle is than its ends.
 * @property {number} [span=24] From one pier to the next.
 * @property {'walls' | 'columns'} [piers='walls'] What it stands on.
 * @property {number} [walk=3.6] The breadth of each walk.
 * @property {boolean} [trams=false] Two tracks in the middle, on ground of their own.
 * @property {boolean} [rooms=false] Glazed rooms under the deck along both sides, with a walk before them.
 * @property {number} [opens=0] How long the stretch is that can be lifted, in the middle; 0 for none.
 * @property {number} [rods=0] How many fishing rods lean on its rails.
 * @property {'sides' | 'middle' | 'none'} [lampsAt='sides'] Where its lamps stand.
 * @property {number} [paint] The colour of its rails and girders, sRGB; pale if not given.
 * @property {number} [seed=0] What decides the lights and the rods.
 */

const heightOver = (length, rise) => u => rise * 4 * (u / length) * (1 - u / length);

/**
 * Builds the bridge.
 *
 * @param {import('./city-quarter.js').Landmark} spec Where it stands: `x` and `z` of its middle, `y` the level of the street at its ends, `yaw`
 *   the way it leads, `size` its length and its breadth, metres.
 * @param {RoadBridgeForm & { level?: number }} [options] How it is made, and how finely: `level` a number of `LEVEL` (city-window.js).
 * @returns {{ walls: ReturnType<CityFaces['parts']>, glass: ReturnType<CityFaces['parts']> }} Its faces, and the panes of its rooms.
 */
export function buildRoadBridge(spec, options = {}) {
  const { x, y = 0, z, yaw = 0, size, form = {} } = spec,
    [length, breadth] = size,
    { level = LEVEL.near, rise = 0, span = 24, piers = 'walls', walk = 3.6, trams = false, rooms = false } = { ...form, ...options },
    { opens = 0, rods = 0, lampsAt = 'sides', paint, seed = 0 } = { ...form, ...options },
    walls = new CityFaces(),
    glass = new CityFaces({ panes: true }),
    [ax, az] = [Math.cos(yaw), Math.sin(yaw)],
    half = breadth / 2,
    deckAt = heightOver(length, rise),
    painted = paint === undefined ? PAINTED : C(paint),
    isFar = level === LEVEL.far,
    pieces = rise ? Math.max(4, Math.round(length / (isFar ? 24 : 6))) : Math.round(length / 24),
    step = length / pieces,
    random = createHash(seed),
    frame = { x: x - (ax * length) / 2, y, z: z - (az * length) / 2, ax, az, nx: -az, nz: ax },
    opening = [length / 2 - opens / 2, length / 2 + opens / 2];
  walls.seed = 41;
  walls.place(frame);

  // a strip of the bridge from end to end: `[height over the deck, out]` at its lower and its upper edge, seen from that side
  const strip = (surface, colour, [low, near], [high, far], wear = 0.5, [from, to] = [0, length]) => {
    walls.use(surface, colour, wear);
    for (let i = 0; i < pieces; i++) {
      const [u0, u1] = [Math.max(from, i * step), Math.min(to, (i + 1) * step)];
      if (u1 - u0 < 0.01) continue;
      const [a, b] = [deckAt(u0), deckAt(u1)];
      walls.face(
        [
          [u0, a + low, near],
          [u1, b + low, near],
          [u0, a + high, far],
          [u1, b + high, far],
        ],
        [
          [u0, near + low],
          [u1, near + low],
          [u0, far + high],
          [u1, far + high],
        ],
      );
    }
  };
  // the same on the other side
  const both = (surface, colour, [low, near], [high, far], wear, stretch) => {
    strip(surface, colour, [low, near], [high, far], wear, stretch);
    strip(surface, colour, [high, -far], [low, -near], wear, stretch);
  };

  // the deck from its middle outward: the tracks, the road, the kerb, the walk and the girder under its edge
  const track = trams ? 3.4 : 0,
    road = half - walk;
  if (trams) strip(SURFACE.setts, TRACK, [0.02, track], [0.02, -track], 0.6);
  both(SURFACE.asphalt, ASPHALT, [0, road], [0, track], 0.6);
  both(SURFACE.granite, KERBS, [0, road], [KERB, road], 0.5);
  strip(SURFACE.flags, FLAGS, [KERB, half], [KERB, road], 0.5);
  strip(SURFACE.flags, FLAGS, [KERB, -road], [KERB, -half], 0.5);
  strip(SURFACE.metal, painted, [-DEEP, half], [KERB, half], 0.45);
  strip(SURFACE.metal, painted, [KERB, -half], [-DEEP, -half], 0.45);
  strip(SURFACE.metal, DARK, [-DEEP, -half], [-DEEP, half], 0.6);
  if (trams && !isFar)
    for (const rail of [-2.42, -0.98, 0.98, 2.42]) strip(SURFACE.metal, STEEL, [0.035, rail + 0.04], [0.035, rail - 0.04], 0.1);

  if (!isFar) {
    walls.use(SURFACE.marking, [0.8, 0.8, 0.76], 0.6, 0);
    const lanes = Math.max(1, Math.round((road - track - 0.4) / LANE));
    for (const side of [1, -1])
      for (let lane = trams ? 1 : 0; lane < lanes; lane++) {
        const out = side * (track + ((road - track) * lane) / lanes);
        if (lane === 0 && side < 0) continue;
        for (let u = 3; u < length - 3; u += 9) {
          const [a, b] = [deckAt(u) + 0.012, deckAt(u + 3) + 0.012];
          walls.face([
            [u, a, out + 0.07],
            [u + 3, b, out + 0.07],
            [u, a, out - 0.07],
            [u + 3, b, out - 0.07],
          ]);
        }
      }
  }

  // the rails: posts and bars, and rods that lean on them
  const every = level === LEVEL.near ? 2 : 6;
  for (const side of [1, -1]) {
    const out = side * (half - 0.08);
    walls.use(SURFACE.metal, painted, 0.35);
    for (let i = 0; i < pieces; i++) {
      const [u0, u1] = [i * step, (i + 1) * step];
      for (const v of isFar ? [RAIL] : [RAIL, 0.72, 0.4])
        walls.bar([u0, deckAt(u0) + KERB + v, out], [u1, deckAt(u1) + KERB + v, out], v === RAIL ? 0.045 : 0.018);
    }
    if (!isFar) for (let u = 0; u <= length; u += every) walls.bar([u, deckAt(u) + KERB, out], [u, deckAt(u) + KERB + RAIL, out], 0.028);
  }
  if (!isFar)
    for (const { u, side, lean } of rodPlaces({ length, opening, rods, random })) {
      walls.use(SURFACE.paint, RODS[Math.floor(lean * 3)], 0.2);
      const foot = deckAt(u) + KERB,
        reach = 2.6 + lean * 1.4,
        tip = [u + (lean - 0.5) * 0.5, foot + 1.35 + reach * 0.5, side * (half + reach)];
      walls.bar([u, foot + 0.55, side * (half - 0.45)], tip, 0.012);
      // its line, down to the water and a little aside with the stream
      if (level !== LEVEL.near) continue;
      walls.use(SURFACE.paint, LINE, 0.1);
      walls.bar(tip, [tip[0] + 0.5 + lean, deckAt(u) - UNDER, tip[2] + side * lean * 1.6], 0.0035);
    }

  // the piers, down into the water
  const count = Math.max(1, Math.round(length / span)),
    low = -DEEP - (rooms ? ROOMS.high + 0.35 : 0);
  for (let i = 1; i < count; i++) {
    const u = (length * i) / count;
    if (opens && u > opening[0] + 1 && u < opening[1] - 1) continue;
    walls.use(SURFACE.concrete, CONCRETE, 0.6);
    const top = deckAt(u) + low;
    walls.slab([u - 1, u + 1], [top - 0.9, top], [-half * 0.94, half * 0.94], SIDE.all);
    if (piers === 'walls') walls.slab([u - 0.8, u + 0.8], [-UNDER, top - 0.9], [-half * 0.86, half * 0.86], SIDE.all - SIDE.bottom);
    else {
      const across = Math.max(2, Math.round(breadth / 5));
      for (let k = 0; k < across; k++)
        walls.drum([u, -UNDER, half * 0.84 * ((2 * k) / (across - 1) - 1)], UNDER + top - 0.9, [0.5, 0.5], {
          sides: isFar ? 6 : 10,
          capped: false,
        });
    }
  }

  if (rooms)
    for (const side of [1, -1]) layRooms({ walls, glass, level, random }, { side, half, length, opening, opens, frame, deckAt, painted });
  if (lampsAt !== 'none' && !isFar)
    for (const { u, side } of lampPlaces(length, lampsAt)) lamp(walls, [u, deckAt(u) + (side ? KERB : 0), side * (road + 0.35)], side);
  if (opens)
    for (const u of opening)
      for (const side of [1, -1]) keeper(walls, [u, deckAt(u), side * (half + 1.7)], { painted, level, down: UNDER });
  return { walls: walls.parts(), glass: glass.parts() };
}

function* rodPlaces({ length, opening, rods, random }) {
  for (let i = 0; i < rods; i++) {
    const side = random(i, 0, 5) < 0.6 ? 1 : -1,
      // they stand together where it bites
      u = 14 + (length - 28) * (Math.floor(random(i, 1, 5) * 9) / 9 + random(i, 2, 5) * 0.09);
    if (u > opening[0] - 6 && u < opening[1] + 6 && opening[1] > opening[0]) continue;
    yield { u, side, lean: random(i, 3, 5) };
  }
}

// Where the lamps of one so long stand: `side` 0 is its middle.
function lampPlaces(length, lampsAt = 'sides') {
  const sides = { sides: [1, -1], middle: [0], none: [] }[lampsAt],
    places = [];
  for (let u = 12; u < length - 6; u += 27) places.push(...sides.map(side => ({ u, side })));
  return places;
}

// The rooms under one side of the deck: floor, glazed front, ceiling and the rail of the walk before them.
function layRooms({ walls, glass, level, random }, { side, half, length, opening, opens, frame, deckAt, painted }) {
  const floor = -DEEP - ROOMS.high - 0.25,
    front = half - ROOMS.walk,
    stretches = opens
      ? [
          [10, opening[0] - 9],
          [opening[1] + 9, length - 10],
        ]
      : [[10, length - 10]];
  for (const [from, to] of stretches) {
    if (to - from < 8) continue;
    const over = Math.min(deckAt(from), deckAt(to));
    walls.use(SURFACE.concrete, CONCRETE, 0.6);
    walls.slab([from, to], [over + floor - 0.3, over + floor], spanOn(side, front - ROOMS.back, half), SIDE.all);
    walls.use(SURFACE.render, PLASTER, 0.5);
    walls.slab([from, to], [over + floor, over - DEEP], spanOn(side, front - ROOMS.back, front - 0.12), SIDE.all - SIDE.top - SIDE.bottom);
    const outward =
      side > 0
        ? frame
        : {
            ...frame,
            x: frame.x + frame.ax * length,
            z: frame.z + frame.az * length,
            ax: -frame.ax,
            az: -frame.az,
            nx: -frame.nx,
            nz: -frame.nz,
          };
    glass.place(outward, { gap: 20, rise: 2 });
    walls.place(outward, { gap: 6, rise: 2 });
    const [left, right] = side > 0 ? [from, to] : [length - to, length - from],
      count = Math.round((right - left) / ROOMS.pane),
      wide = (right - left) / count;
    for (let i = 0; i < count; i++) {
      const u = left + wide * i,
        shop = Math.floor(i / 5);
      addPane(glass, [u + 0.08, u + wide - 0.08], [over + floor + 0.12, over - DEEP - 0.35], front - 0.06, {
        kind: ROOM.shop,
        u,
        v: over + floor,
        width: wide * 5,
        height: ROOMS.high,
        seed: Math.floor(random(shop, side + 1, 9) * 255),
        colour: [0.5, 0.42, 0.3],
      });
      if (level === LEVEL.far) continue;
      walls.use(SURFACE.metal, DARK, 0.3);
      walls.slab([u - 0.07, u + 0.07], [over + floor, over - DEEP], [front - 0.1, front], SIDE.noBack);
      if (i % 5 === 2) {
        // a board with a light over each
        walls.use(SURFACE.lamp, BOARDS[Math.floor(random(shop, 7, 9) * 4)], 0.35);
        walls.slab([u - wide * 0.7, u + wide * 0.7], [over - DEEP - 0.32, over - DEEP - 0.02], [front, front + 0.08], SIDE.noBack);
      }
    }
    if (level !== LEVEL.far) {
      walls.use(SURFACE.metal, painted, 0.35);
      for (const v of [0.5, 1]) walls.bar([left, over + floor + v, half - 0.08], [right, over + floor + v, half - 0.08], 0.03);
      for (let u = left; u <= right; u += 3) walls.bar([u, over + floor, half - 0.08], [u, over + floor + 1, half - 0.08], 0.028);
    }
    walls.place(frame);
  }
}
const spanOn = (side, from, to) => (side > 0 ? [from, to] : [-to, -from]);

function lamp(walls, [u, foot, out], side) {
  walls.use(SURFACE.metal, DARK, 0.35);
  walls.drum([u, foot, out], 7.4, [0.09, 0.055], { sides: 8, capped: false });
  for (const way of side ? [-side] : [1, -1]) {
    walls.use(SURFACE.metal, DARK, 0.35);
    walls.bar([u, foot + 7.3, out], [u, foot + 7.7, out + way * 1.7], 0.035);
    walls.use(SURFACE.lamp, GLOW, 0.1);
    const [a, b] = [out + way * 1.3, out + way * 2.0];
    walls.slab([u - 0.14, u + 0.14], [foot + 7.56, foot + 7.66], [Math.min(a, b), Math.max(a, b)], SIDE.all);
  }
}

// A keeper's tower beside the stretch that opens: a shaft out of the water, a glazed room over the deck and a flat roof that laps over.
function keeper(walls, [u, deck, out], { painted, level, down }) {
  const half = 1.6;
  walls.use(SURFACE.concrete, CONCRETE, 0.5);
  walls.slab([u - half, u + half], [-down, deck + 5.2], [out - half, out + half], SIDE.all - SIDE.bottom);
  walls.use(SURFACE.lamp, LAMPLIT, 0.7);
  walls.slab([u - half - 0.35, u + half + 0.35], [deck + 5.9, deck + 7.5], [out - half - 0.35, out + half + 0.35], SIDE.all - SIDE.top);
  walls.use(SURFACE.metal, painted, 0.4);
  walls.slab([u - half - 0.4, u + half + 0.4], [deck + 5.2, deck + 5.9], [out - half - 0.4, out + half + 0.4], SIDE.all);
  walls.slab([u - half - 0.8, u + half + 0.8], [deck + 7.5, deck + 7.85], [out - half - 0.8, out + half + 0.8], SIDE.all);
  if (level === LEVEL.far) return;
  for (const a of [-1, -0.33, 0.33, 1])
    for (const [p, q] of [
      [a, 1],
      [a, -1],
      [1, a],
      [-1, a],
    ])
      walls.bar(
        [u + p * (half + 0.36), deck + 5.9, out + q * (half + 0.36)],
        [u + p * (half + 0.36), deck + 7.5, out + q * (half + 0.36)],
        0.05,
      );
}

/**
 * Places along the rails of such a bridge where somebody stands and looks at the water, or fishes.
 *
 * @param {import('./city-quarter.js').Landmark} spec As {@link buildRoadBridge} takes it.
 * @param {RoadBridgeForm} [form] With `rods`: one place to each rod.
 * @returns {Array<{ x: number, y: number, z: number, yaw: number }>} Metres; `yaw` looks out over the rail, 0 along +z.
 */
export function bridgeAnglers({ x, y = 0, z, yaw = 0, size: [length, breadth] }, { rise = 0, opens = 0, rods = 0, seed = 0 } = {}) {
  const deckAt = heightOver(length, rise),
    [ax, az] = [Math.cos(yaw), Math.sin(yaw)],
    places = rodPlaces({ length, opening: [length / 2 - opens / 2, length / 2 + opens / 2], rods, random: createHash(seed) });
  return Array.from(places, ({ u, side }) => {
    const out = side * (breadth / 2 - 0.62),
      along = u - length / 2 + 0.35;
    return { x: x + ax * along - az * out, y: y + deckAt(u) + KERB, z: z + az * along + ax * out, yaw: Math.atan2(-az * side, ax * side) };
  });
}

/**
 * The pools its lamps throw on its roadway by night.
 *
 * @param {import('./city-quarter.js').Landmark} spec As {@link buildRoadBridge} takes it.
 * @param {RoadBridgeForm} [form]
 * @returns {import('../../math/light/lamp-texels.js').Glow[]} For `more` of `lightStreets`: one under each head, metres.
 */
export function bridgeGlows({ x, z, yaw = 0, size: [length, breadth] }, { walk = 3.6, lampsAt } = {}) {
  const [ax, az] = [Math.cos(yaw), Math.sin(yaw)];
  return lampPlaces(length, lampsAt).flatMap(({ u, side }) =>
    (side ? [-side] : [1, -1]).map(way => {
      const along = u - length / 2,
        out = side * (breadth / 2 - walk + 0.35) + way * 1.65;
      return { x: x + ax * along - az * out, z: z + az * along + ax * out, height: 8.5, reach: 27, strength: 1.9 };
    }),
  );
}
