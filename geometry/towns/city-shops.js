/**
 * The shops in the lowest storey of a house of today: panes over a low wall, a glazed door, a sign over them that may be painted, lit or
 * of glowing tubes, an awning or a shutter; and the light all that throws on the pavement by night. What a sign says and what stands
 * behind the panes are one trade (`shop-trades.js`). Worker-safe.
 *
 * ```js
 * const { units } = divideShops({ dress: { seed: 4, has: { awnings: true } }, chance: () => 0.4, trades: [] }, 14, 0); // along a front of 14 m
 * ```
 *
 * @level part
 * @need shops along a street of today, with lit signs, panes and awnings
 * @module
 */

import { createHash, mulberry32 } from '../../math/numbers/random.js';
import { buildAwning } from './city-awning.js';
import { HALL_SHADES, buildDoorLeaf } from './city-doors.js';
import { pierceWall, useWall } from './city-walling.js';
import { buildBase, climbTo, floorOf, groundOver, onFloor, pierceStrips, stripsUnder, wallFoot, windowsUnder } from './city-footing.js';
import { ROOM, SIDE, SURFACE, wallFrame, wearPart } from '../builder/city-surface.js';
import { LEVEL, addPane, buildWindow, frontSides } from './city-window.js';
import { SHOP_TRADES, nameShop, windowNumber } from './shop-trades.js';
import { layWriting, textWidth } from './sign-letters.js';
import { layTag } from './wall-tags.js';

const PILASTER = 0.28; // metres a side
const CLEAR = 0.55; // metres a sign's writing keeps from the end of its shop, where the house's rain pipe may run
const DOOR = { width: 1.15, height: 2.35 };
const TALL = { most: 5.6, shop: 4.4 }; // metres: over `most` a shop is `shop` high, and low windows stand over it
const DIM = Object.freeze({ letters: 0.5, tubes: 0.35, box: 0.76 }); // how much less than a street lamp each kind of sign shines
const BRUSHED = [0.42, 0.42, 0.41];

/** The kinds of light a sign gives, as `glowTexels` numbers them: a street lamp's, a shop window's, a warm sign's, a cool one's. */
export const GLOW = Object.freeze({ lamp: 0, window: 1, warm: 2, cool: 3 });

// What signs shine in, linear, and the kind of light each throws.
const SIGN_LIGHTS = [
  { colour: [1, 0.9, 0.74], glow: GLOW.window },
  { colour: [1, 0.9, 0.74], glow: GLOW.window },
  { colour: [1, 0.09, 0.045], glow: GLOW.warm },
  { colour: [1, 0.36, 0.05], glow: GLOW.warm },
  { colour: [0.07, 0.8, 0.42], glow: GLOW.cool },
  { colour: [0.12, 0.42, 1], glow: GLOW.cool },
];

// What the tubes in a window shine in, linear.
const TUBES = [[1, 0.08, 0.06], [0.1, 0.5, 1], [1, 0.2, 0.5], [0.15, 1, 0.45], [1, 0.5, 0.08]]; // prettier-ignore

/** What the shops of a house sell, for each of its walls from its left end to its right. @typedef {import('./shop-trades.js').ShopDeal[][]} ShopDeals */

/**
 * One shop of a front.
 * @typedef {object} ShopUnit
 * @property {number} u0 Its left edge, metres along the front; `u1` its right one.
 * @property {number} u1
 * @property {number} unit Its number, by which it draws its own chances.
 * @property {boolean} shut Whether its shutter is down.
 * @property {boolean} awning Whether an awning hangs over it.
 * @property {'painted' | 'letters' | 'box' | 'tubes'} sign How its sign is made: painted, letters that shine, a shining box, or tubes.
 * @property {boolean} blade Whether another sign stands out over the pavement.
 * @property {{ colour: number[], glow: number }} light What its sign shines in.
 * @property {import('./shop-trades.js').ShopDeal} deal What it sells and what its signs say.
 */

// A house that no town has dealt trades to draws its own, the next of the table for each shop along.
const ownDeal = (chance, side, i) =>
  nameShop(
    SHOP_TRADES[(Math.floor(chance(side, 14, 43) * SHOP_TRADES.length) + i) % SHOP_TRADES.length],
    mulberry32(Math.floor(chance(i, side, 42) * 2 ** 31)),
  );

/**
 * Divides a front into shops and, where it is broad enough, the door to the flats over them. What builds the front and what lights the
 * pavement before it both ask here.
 *
 * @param {{ dress: object, chance: (storey: number, bay: number, salt: number) => number, trades?: ShopDeals }} house Its dress, its
 *   chances and what its shops sell (`HouseWork`); trades of its own if not given.
 * @param {number} length The front's, metres.
 * @param {number} side Its number among the house's walls.
 * @returns {{ entry: number, at: number, units: ShopUnit[] }} `entry`: the breadth left to the house's own door, 0 for none; `at`: where
 *   that begins.
 */
export function divideShops({ dress, chance, trades }, length, side) {
  const entry = length > 7.5 ? 1.7 : 0,
    at = dress.seed % 2 ? 0 : length - entry,
    from = at === 0 ? entry : 0,
    whole = length - entry,
    count = Math.max(1, Math.round(whole / 5.6)),
    units = Array.from({ length: count }, (_, i) => {
      const unit = i + side * 8,
        shut = chance(unit, 2, 53) < 0.14,
        awning = Boolean(dress.has.awnings) && !shut && chance(unit, 6, 57) < 0.8,
        kind = chance(unit, 8, 47);
      return {
        u0: from + (whole * i) / count,
        u1: from + (whole * (i + 1)) / count,
        unit,
        shut,
        awning,
        sign: shut || kind < 0.3 ? 'painted' : kind < 0.66 ? 'letters' : kind < 0.84 ? 'box' : 'tubes',
        blade: !awning && chance(unit, 9, 48) < 0.5,
        light: SIGN_LIGHTS[Math.floor(chance(unit, 10, 49) * SIGN_LIGHTS.length)],
        deal: trades?.[side]?.[i] ?? ownDeal(chance, side, i),
      };
    });
  return { entry, at, units };
}

const bright = ([red, green, blue]) => red + green + blue > 0.9;

// The writing on a sign, as large as its place lets it be.
function writeSign(work, { u0, u1, unit, sign, light, deal }, [v0, v1], out) {
  if (!deal.sign) return;
  const { walls, dress, level, chance } = work,
    random = mulberry32(Math.floor(chance(unit, 0, 60) * 2 ** 31)),
    broad = textWidth(deal.sign),
    room = u1 - u0 - 2 * CLEAR,
    high = Math.min((v1 - v0) * (0.46 + random() * 0.16), room / broad),
    long = broad * high,
    u = random() < 0.65 ? (u0 + u1 - long) / 2 : u0 + CLEAR,
    place = { u, v: (v0 + v1 - high) / 2, high, out: out + 0.012, pen: 0.11 + random() * 0.06, steps: level === LEVEL.near ? 8 : 4 };
  if (sign === 'painted') walls.use(SURFACE.paint, bright(dress.fascia.colour) ? [0.05, 0.05, 0.06] : [0.86, 0.81, 0.66], 0.08, dress.seed);
  else if (sign === 'box') walls.use(SURFACE.paint, light.glow === GLOW.window ? [0.03, 0.03, 0.035] : [0.8, 0.78, 0.72], 0.1, dress.seed);
  else walls.use(SURFACE.lamp, light.colour, DIM[sign], dress.seed);
  if (sign === 'tubes') Object.assign(place, { pen: 0.075, out: out + 0.03 });
  if (sign === 'letters') place.out = out + 0.02;
  layWriting(walls, deal.sign, place);
}

// A word in glass tubes behind a stretch of the panes, with a line of tube round it for every other one; it hangs before the glass, for that shows its room by itself.
function writeWindow(work, { unit, deal: { window } }, [from, to], low) {
  const { walls, level, chance } = work,
    high = Math.min(0.3, ((to - from) * 0.8) / textWidth(window)),
    long = textWidth(window) * high,
    [u, v] = [from + (to - from - long) * (0.2 + 0.6 * chance(unit, 15, 41)), low + 0.95 + 0.5 * chance(unit, 16, 41)],
    [name, line] = [0, 7].map(more => TUBES[(Math.floor(chance(unit, 17, 41) * TUBES.length) + more) % TUBES.length]);
  if (to - from < 0.7) return;
  walls.use(SURFACE.signal, name, 0);
  layWriting(walls, window, { u, v, high, out: -0.1, pen: 0.09, steps: level === LEVEL.near ? 8 : 4 });
  if (chance(unit, 18, 41) < 0.5) return;
  const [u0, u1, v0, v1, thick] = [u - high * 0.5, u + long + high * 0.5, v - high * 0.5, v + high * 1.5, 0.014];
  walls.use(SURFACE.signal, line, 0);
  for (const at of [v0, v1]) walls.slab([u0, u1], [at - thick, at + thick], [-0.11, -0.095], SIDE.front);
  for (const at of [u0, u1]) walls.slab([at - thick, at + thick], [v0, v1], [-0.11, -0.095], SIDE.front);
}

// A sign on a bracket that stands out over the pavement, seen by who walks along it.
function buildBlade(work, { u0, u1, unit, light, deal: { badge } }, foot) {
  if (!badge) return;
  const { walls, dress, level, chance } = work,
    tall = chance(unit, 11, 46) < 0.4,
    [half, high] = tall ? [0.24, 1.3] : [0.36, 0.72],
    u = chance(unit, 12, 45) < 0.5 ? u0 + 0.14 : u1 - 0.14,
    out = 0.32 + half,
    thick = 0.07;
  if (level !== LEVEL.far) {
    wearPart(work, 'iron');
    walls.bar([u, foot + high + 0.05, 0], [u, foot + high + 0.05, out + half], 0.02);
    walls.slab([u - thick, u + thick], [foot, foot + high], [out - half, out + half], SIDE.all - SIDE.left - SIDE.right);
  }
  walls.use(SURFACE.lamp, light.colour, DIM.box, dress.seed);
  walls.slab([u - thick, u + thick], [foot + 0.02, foot + high - 0.02], [out - half + 0.02, out + half - 0.02], SIDE.left + SIDE.right);
  if (level === LEVEL.far) return;
  // one letter as its badge, on both sides
  const { frame, view } = walls,
    size = half * 1.1,
    long = textWidth(badge) * size;
  // both places are told before the frame is turned to either side
  for (const [way, at] of [1, -1].map(way => [way, walls.point(u + way * thick, 0, out)])) {
    walls.place({ x: at[0], y: at[1], z: at[2], ax: -frame.nx * way, az: -frame.nz * way, nx: frame.ax * way, nz: frame.az * way }, view);
    walls.use(SURFACE.paint, light.glow === GLOW.window ? [0.03, 0.03, 0.035] : [0.85, 0.83, 0.78], 0, dress.seed);
    layWriting(walls, badge, {
      u: -long / 2,
      v: foot + (high - size) / 2,
      high: size,
      out: 0.012,
      pen: 0.17,
      steps: level === LEVEL.near ? 8 : 4,
    });
  }
  walls.place(frame, view);
}

// The glazed door of a shop: a slim frame, a plate at the foot, a round pull on two brackets.
function buildShopDoor(work, at, low, room) {
  const { walls, glass, level, dress } = work,
    end = at + DOOR.width,
    front = [-0.13, -0.05];
  wearPart(work, 'frame');
  for (const u of [at, end - 0.06]) walls.slab([u, u + 0.06], [0.02, DOOR.height], front, SIDE.front + SIDE.left + SIDE.right);
  walls.slab([at, end], [DOOR.height - 0.07, DOOR.height], front, SIDE.front + SIDE.top + SIDE.bottom);
  walls.slab([at, end], [0.02, 0.2], front, SIDE.front + SIDE.top);
  if (low > 0.1) addPane(glass, [at + 0.06, end - 0.06], [0.2, low], -0.12, room);
  if (level !== LEVEL.near) return;
  walls.use(SURFACE.metal, BRUSHED, 0.15, dress.seed);
  walls.slab([at + 0.06, end - 0.06], [0.05, 0.17], [-0.05, -0.036], SIDE.front);
  const pull = end - 0.16;
  walls.drum([pull, 0.85, -0.005], 0.5, [0.013, 0.013], { sides: 6, capped: false });
  for (const v of [0.92, 1.28]) walls.bar([pull, v, -0.05], [pull, v, -0.005], 0.008);
  walls.slab([at - 0.05, end + 0.05], [0, 0.02], [-0.14, 0.12], SIDE.front + SIDE.top + SIDE.left + SIDE.right);
}

function buildShutter(work, [left, right], top, seed) {
  const { walls, dress, level } = work;
  const near = level === LEVEL.near,
    steel = () => walls.use(SURFACE.metal, [0.36, 0.37, 0.37], 0.35 + dress.wear * 0.3, seed);
  // behind the slats the same steel in shade: black between them would glitter from across the street, where a slat is a pixel high
  if (near) walls.use(SURFACE.paint, [0.17, 0.175, 0.175], 0, seed);
  else steel();
  walls.panel(left, 0, right, top, -0.06);
  if (!near) return;
  steel();
  // slats that each lean out over the next, between their rails, a heavier bar with its handles at the foot
  for (let v = 0.14; v + 0.1 <= top; v += 0.1)
    walls.face([
      [left, v, -0.018],
      [right, v, -0.018],
      [left, v + 0.09, -0.05],
      [right, v + 0.09, -0.05],
    ]);
  walls.slab([left, right], [0.02, 0.14], [-0.06, 0.005]);
  for (const u of [left, right - 0.07]) walls.slab([u, u + 0.07], [0, top], [-0.06, 0.02]);
  for (const share of [0.3, 0.7]) {
    const u = left + (right - left) * share;
    walls.slab([u - 0.09, u + 0.09], [0.07, 0.095], [0.005, 0.04]);
  }
  const { tags = 0 } = work.style.marks ?? {},
    luck = salt => (((seed * 0.6180339 + salt * 0.7548777) % 1) + 1) % 1; // the shutter's own
  if (luck(1) >= tags) return;
  // over the slats' outer edges
  const room = right - left - 0.6;
  if (luck(2) < 0.4 && room > 1.6)
    layTag(walls, { u: left + 0.3, v: 0.4, wide: Math.min(room, 2.8), high: 1 + luck(3) * 0.4, out: -0.012, seed, form: 'swollen' });
  else
    for (let i = 0; i <= luck(4) * 2; i++)
      layTag(walls, { u: left + 0.3 + (room - 0.9) * luck(5 + i), v: 0.7 + 0.6 * i, wide: 0.9, high: 0.4, out: -0.012 + i * 0.002, seed: seed + i }); // prettier-ignore
}

// Where the left edge of a shop's door is: at one end of its panes, or in the middle.
function doorPlace(chance, { u0, u1, unit }) {
  const [left, right] = [u0 + PILASTER, u1 - PILASTER];
  if (chance(unit, 1, 51) < 0.5) return left + 0.05;
  return chance(unit, 1, 52) < 0.6 ? (left + right - DOOR.width) / 2 : right - DOOR.width - 0.05;
}

// One shop between two places on the front: a low wall, panes in a frame, a door set back, the sign over them. `least`: how high its panes
// begin at least.
function buildShop(work, shop, top, least = 0) {
  const { walls, glass, dress, level, chance } = work,
    { u0, u1, unit, shut, awning, sign, blade, light, deal } = shop,
    fascia = [top - 1.24, top - 0.62],
    low = Math.max(least, chance(unit, 0, 50) < 0.3 ? 0.08 : 0.48),
    [left, right] = [u0 + PILASTER, u1 - PILASTER],
    doorAt = doorPlace(chance, shop),
    seed = Math.floor(chance(unit, 3, 54) * 256),
    goods = windowNumber(deal.goods, seed / 256),
    room = {
      kind: ROOM.shop,
      u: u0,
      v: 0,
      width: u1 - u0,
      height: Math.min(4.2, fascia[0] + 0.35),
      seed: goods,
      colour: HALL_SHADES[seed % 4],
    };
  if (level === LEVEL.far) {
    // the wall, the sign and the panes, one before the other
    wearPart(work, 'trim');
    walls.panel(u0, 0, u1, top);
    if (sign === 'box') walls.use(SURFACE.lamp, light.colour, DIM.box, dress.seed);
    else wearPart(work, 'fascia', dress.wear * 0.6);
    walls.panel(u0, fascia[0], u1, fascia[1], 0.12);
    if (shut) buildShutter(work, [left, right], fascia[0], seed);
    else addPane(glass, [left, right], [low, fascia[0]], 0.04, room);
    if (blade && !shut) buildBlade(work, shop, Math.max(2.45, fascia[0] - 0.1));
    if (awning) buildAwning(work, [u0 + 0.05, u1 - 0.05], fascia[0] + 0.02, 0.35 + chance(unit, 7, 58) * 0.65, work.style.awning);
    return;
  }
  wearPart(work, 'trim');
  for (const u of [u0, u1 - PILASTER]) {
    // only its side to the shop goes in as deep as the pane: the other would lie in the plane of the wall round the corner
    const inner = u === u0 ? SIDE.right : SIDE.left;
    walls.slab([u, u + PILASTER], [0, fascia[0]], [0, 0.05], SIDE.noBack - inner);
    walls.slab([u, u + PILASTER], [0, fascia[0]], [-0.3, 0.05], inner);
    if (level !== LEVEL.near) continue;
    walls.slab([u - 0.015, u + PILASTER + 0.015], [0, 0.32], [0, 0.075], SIDE.front + SIDE.left + SIDE.right + SIDE.top);
    walls.slab([u - 0.015, u + PILASTER + 0.015], [fascia[0] - 0.16, fascia[0]], [0, 0.085], SIDE.noBack);
  }
  if (sign === 'box') walls.use(SURFACE.lamp, light.colour, DIM.box, dress.seed);
  else wearPart(work, 'fascia', dress.wear * 0.6);
  walls.slab([u0 + 0.01, u1 - 0.01], fascia, [-0.3, 0.12], SIDE.noBack);
  wearPart(work, 'trim');
  walls.slab([u0 - 0.03, u1 + 0.03], [fascia[1], top], [-0.3, 0.2], SIDE.noBack);
  if (shut) buildShutter(work, [left, right], fascia[0], seed);
  else {
    addPane(glass, [left, right], [low, fascia[0]], -0.12, room);
    wearPart(work, 'fascia', dress.wear * 0.7);
    const stretches = [
      [left, doorAt],
      [doorAt + DOOR.width, right],
    ];
    for (const [a, b] of stretches) {
      walls.slab([a, b], [0, low], [-0.3, -0.03], frontSides(level));
      if (level === LEVEL.near && low > 0.3 && b - a > 0.6) {
        const count = Math.max(1, Math.round((b - a) / 1.1)),
          wide = (b - a) / count;
        for (let i = 0; i < count; i++)
          walls.slab([a + wide * i + 0.09, a + wide * (i + 1) - 0.09], [0.13, low - 0.08], [-0.03, -0.012], SIDE.noBack);
      }
    }
    const panes = Math.max(1, Math.round((right - left) / 1.7));
    wearPart(work, 'frame');
    for (let i = 0; i <= panes; i++) {
      const u = left + ((right - left) * i) / panes;
      if (u > doorAt - 0.1 && u < doorAt + DOOR.width + 0.1) continue;
      walls.slab([u - 0.03, u + 0.03], [low, fascia[0]], [-0.14, -0.05], SIDE.front + SIDE.left + SIDE.right);
    }
    const across = chance(unit, 4, 55) < 0.6 ? fascia[0] - 0.55 : fascia[0] - 0.05;
    walls.slab([left, right], [across, across + 0.05], [-0.14, -0.05], SIDE.front + SIDE.top + SIDE.bottom);
    walls.slab([left, right], [low, low + 0.06], [-0.14, -0.04], SIDE.front + SIDE.top);
    buildShopDoor(work, doorAt, low, room);
    if (deal.window) writeWindow(work, shop, left > doorAt - 0.2 ? [doorAt + DOOR.width, right] : [left, doorAt], low);
  }
  writeSign(work, shop, fascia, 0.12);
  if (blade && !shut) buildBlade(work, shop, Math.max(2.45, fascia[0] - 0.1));
  if (level === LEVEL.near && sign === 'painted' && !shut) {
    const lamps = Math.max(2, Math.round((u1 - u0) / 1.6));
    for (let i = 0; i < lamps; i++) {
      const u = u0 + ((u1 - u0) * (i + 0.5)) / lamps;
      wearPart(work, 'iron');
      walls.bar([u, fascia[1] + 0.02, 0.1], [u, fascia[1] + 0.14, 0.42], 0.012);
      walls.slab([u - 0.07, u + 0.07], [fascia[1] + 0.06, fascia[1] + 0.14], [0.36, 0.5], SIDE.all - SIDE.bottom);
      walls.use(SURFACE.lamp, [1, 0.78, 0.5], 0, dress.seed);
      walls.slab([u - 0.06, u + 0.06], [fascia[1] + 0.065, fascia[1] + 0.1], [0.37, 0.49], SIDE.bottom);
    }
  }
  if (awning) buildAwning(work, [u0 + 0.05, u1 - 0.05], fascia[0] + 0.02, 0.35 + chance(unit, 7, 58) * 0.65, work.style.awning);
}

// A shop on a street that falls: its floor by the ground at its door, on a base, steps up to it where it stands clear; and where that
// leaves much wall under the first floor, windows of the rooms over the shop.
function buildShopOnFall(work, wall, shop, top) {
  const { walls, dress, chance } = work,
    across = [shop.u0, shop.u1],
    doorAt = doorPlace(chance, shop),
    door = [doorAt, doorAt + DOOR.width],
    floor = floorOf(wall, across, door),
    high = top - floor > TALL.most ? TALL.shop : top - floor;
  onFloor(work, wall, floor, () => buildShop(work, shop, high, groundOver(wall, across).high - floor + 0.12));
  buildBase(work, wall, across, floor);
  climbTo(work, wall, [door[0] - 0.1, door[1] + 0.1], floor);
  if (floor + high >= top - 0.01) return;
  const count = Math.max(1, Math.round((shop.u1 - shop.u0) / 2.6)),
    pitch = (shop.u1 - shop.u0) / count,
    holes = Array.from({ length: count }, (_, i) => {
      const middle = shop.u0 + pitch * (i + 0.5);
      return windowsUnder([middle - pitch * 0.27, middle + pitch * 0.27], top, floor + high).map(hole => ({ ...hole, i }));
    }).flat();
  useWall(work);
  pierceStrips(walls, across, stripsUnder(floor + high, top), holes, dress.wear);
  for (const hole of holes)
    buildWindow(work, hole, {
      kind: ROOM.store,
      u: shop.u0 + pitch * hole.i,
      v: hole.v0 - 0.9,
      width: pitch,
      height: 2.9,
      seed: (dress.seed + hole.i * 23 + hole.row * 5) & 255,
      colour: HALL_SHADES[hole.i % 4],
    });
}

/**
 * Builds the shops of a front, and the door to the flats over them.
 *
 * @param {import('./city-window.js').HouseWork} work The house, its frame set.
 * @param {import('./city-facade.js').HouseWall} wall The front.
 * @param {number} top The height of the first floor over it.
 */
export function buildShopFronts(work, wall, top) {
  const { walls, level } = work,
    { length } = wall,
    { entry, at, units } = divideShops(work, length, wall.side);
  walls.use(SURFACE.paint, [0.04, 0.04, 0.042], 0, 0);
  if (level !== LEVEL.far) walls.panel(0, wallFoot(wall), length, top, -0.42);
  for (const unit of units)
    if (wall.falls) buildShopOnFall(work, wall, unit, top);
    else buildShop(work, unit, top);
  if (!entry) return;
  wearPart(work, 'wall');
  const across = [at, at + entry],
    ground = groundOver(wall, across).high,
    hole = { u0: at + 0.3, u1: at + entry - 0.3, v0: ground + 0.14, v1: ground + 2.85 };
  if (level === LEVEL.far) {
    walls.panel(at, wallFoot(wall, across), at + entry, top);
    return;
  }
  pierceWall(walls, across, [wallFoot(wall, across), top], [hole]);
  walls.recess([hole.u0, hole.u1], [hole.v0, hole.v1], [-0.35, 0]);
  buildDoorLeaf(work, hole, -0.28);
  wearPart(work, 'trim');
  walls.slab([hole.u0 - 0.1, hole.u1 + 0.1], [wallFoot(wall, across), ground + 0.14], [0, 0.25], SIDE.noBack);
  walls.slab([hole.u0 - 0.16, hole.u1 + 0.16], [hole.v1, hole.v1 + 0.2], [0, 0.1], SIDE.noBack);
}

/**
 * The shops of a house as a world describes it, without building them.
 *
 * @param {{ footprint: number[][], sides?: string[], seed?: number, look: { dress: object }, trades?: ShopDeals }} house A house of
 *   `planQuarter`, or a description with its look (`houseLook`).
 * @returns {{ side: number, frame: ReturnType<typeof wallFrame>['frame'], length: number, units: ShopUnit[] }[]} One for each of its walls
 *   on a street: the wall's number, its frame, its length in metres and its shops; none for a house without shops.
 */
export function shopsOf({ footprint, sides, seed = 0, look: { dress }, trades }) {
  if (dress.ground !== 'shop') return [];
  const hash = createHash(seed),
    chance = (storey, bay, salt) => hash(storey, bay, salt);
  return streetWalls(footprint, sides).map(({ side, frame, length }) => ({
    side,
    frame,
    length,
    units: divideShops({ dress, chance, trades }, length, side).units,
  }));
}

// The walls of a house that look on a street and are long enough for a pane.
const streetWalls = (footprint, sides) =>
  footprint.flatMap((from, side) => {
    if (sides && sides[side] !== 'street') return [];
    const { frame, length } = wallFrame(from, footprint[(side + 1) % footprint.length], 0);
    return length < 0.5 ? [] : [{ side, frame, length }];
  });

/**
 * What a house throws on the ground before it by night: the light of its shops and their signs, or of an office's hall.
 *
 * @param {Parameters<typeof shopsOf>[0]} house A house of `planQuarter`, or a description with its look (`houseLook`).
 * @returns {import('../../math/light/lamp-texels.js').Glow[]} One for every window and lit sign.
 */
export function houseGlows(house) {
  const glows = [],
    windowOn = frame => (u0, u1, rest) => {
      const [x, z] = [frame.x + frame.ax * u0, frame.z + frame.az * u0];
      glows.push({ x, z, to: [frame.x + frame.ax * u1, frame.z + frame.az * u1], out: [frame.nx, frame.nz], ...rest });
    };
  if (house.look.dress.ground === 'lobby')
    for (const { frame, length } of streetWalls(house.footprint, house.sides))
      windowOn(frame)(0.4, length - 0.4, { channel: GLOW.window, strength: 0.34, reach: 6 });
  for (const { frame, units } of shopsOf(house)) {
    const window = windowOn(frame);
    for (const { u0, u1, shut, sign, blade, light } of units) {
      if (shut) continue;
      window(u0 + PILASTER, u1 - PILASTER, { channel: GLOW.window, strength: 0.8, reach: 8 });
      if (sign !== 'painted') window(u0 + 0.4, u1 - 0.4, { channel: light.glow, strength: sign === 'box' ? 0.62 : 0.36, reach: 6 });
      if (blade) window((u0 + u1) / 2 - 0.4, (u0 + u1) / 2 + 0.4, { channel: light.glow, strength: 0.3, reach: 5 });
    }
  }
  return glows;
}
