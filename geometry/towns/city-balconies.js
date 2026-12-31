/**
 * The balconies of a town of today and what people keep on them. {@link placeBalconies} says where a front has them: in columns, along whole storeys, in
 * the middle or here and there, some left out and some of another make than the house's own. {@link buildBalcony} makes one, one window broad or many:
 * behind iron bars, straight or bellied, behind stone balusters, a wall or glass, glazed in, or no more than a rail before a door; on brackets, on
 * mouldings or on iron struts; with flowers, washing and an air conditioner. More plainly farther off. Worker-safe.
 *
 * ```js
 * const walls = new CityFaces(),
 *   random = mulberry32(3),
 *   style = CITY_STYLES.apartment,
 *   work = { walls, glass: new CityFaces({ panes: true }), style, dress: dressHouse(style, 110, random), level: 0, chance: createHash(3) };
 * buildBalcony(work, [0, 1.8], 4); // iron bars on two brackets
 * buildBalcony(work, [3, 9], 4, { kind: 'stone', foot: 'moulding', depth: 0.9, things: { plants: 0.7 } }); // a long one, of a great house
 * buildBalcony(work, [10, 12.4], 4, { kind: 'closed', foot: 'struts', things: { cooler: 1 } }); // glazed in to win a room
 * buildBalcony(work, [13, 15], 4, { kind: 'bellied', things: { washing: 1, plants: 0.4 } });
 * ```
 *
 * @level part
 * @need balconies of iron, stone or glass on a house front, with flowers, washing and air conditioners
 * @module
 */

import { ROOM, SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { LEVEL, addPane } from './city-window.js';

const RAIL_HEIGHT = 1.02, // metres
  STONE_RAIL = 0.92,
  SLAB = 0.16;

const POTS = [0x9c5236, 0x8a4630, 0xd6d0c2, 0x4c5a50].map(colour => C(colour)),
  LEAVES = [0x4c6b32, 0x5b7a3a, 0x3f5c31].map(colour => C(colour)),
  BLOOMS = [0xb5202c, 0xc93a52, 0xe4dcd2, 0xb0468c, 0xd8862c].map(colour => C(colour)),
  LINEN = [0xe8e6e0, 0xdcdfe4, 0x5f7d9c, 0xb9474a, 0xd8c08a, 0x3d4654, 0x9db59a].map(colour => C(colour)),
  ENAMEL = C(0xd4d2ca),
  GRILLE = C(0x2a2b2c),
  LINE = C(0x9a9a94);

/** The rails {@link buildBalcony} can make. */
export const BALCONY_KINDS = Object.freeze(['iron', 'bellied', 'stone', 'solid', 'curved', 'glass', 'closed', 'french', 'tubes']);

/**
 * Where a front has balconies and of what make (`CityStyle.balconies`).
 * @typedef {object} BalconyPlan
 * @property {string | Array<[string, number]>} [at='columns'] How they are set out, or several ways, each with how often: `columns`, one over the other,
 *   every so many windows; `floors`, one along the whole of some storeys; `middle`, over the door; `scattered`, here and there.
 * @property {string | Array<[string, number]>} [kinds] Their rails ({@link BALCONY_KINDS}), with how often; iron, or glass on a house of the last years, if not given.
 * @property {number} [every] How many windows on the next column of them stands; one to three, by the house, if not given. @property {number} [depth] How far they stand out, metres; as their kind has it if not given.
 * @property {boolean} [afar=false] Whether walled ones are drawn on the plainest form too, where a front is told by them.
 * @property {number} [other=0] How likely a storey's are of another of its kinds than the house's own, 0 to 1.
 * @property {number} [gaps=0] The share of places left out.
 * @property {'brackets' | 'moulding' | 'struts' | 'none'} [foot] What carries them; as their kind has it if not given.
 * @property {BalconyThings} [things] What stands on them.
 */

/**
 * What people keep on a balcony, each how likely, 0 to 1.
 * @typedef {object} BalconyThings
 * @property {number} [plants=0] Boxes and pots of flowers, as thick along the rail as this says. @property {number} [washing=0] Washing on lines before the rail.
 * @property {number} [cooler=0] An air conditioner on its wall.
 */

const drawn = (luck, rows) => {
  if (typeof rows === 'string') return rows;
  let left = luck * rows.reduce((sum, [, often]) => sum + often, 0);
  for (const [name, often] of rows) if ((left -= often) <= 0) return name;
  return rows.at(-1)[0];
};

/**
 * A balcony's place on a front.
 * @typedef {object} BalconyPlace
 * @property {number} storey Counted from the first over the ground. @property {number} first The first window it stands before; `windows` how many.
 * @property {string} kind One of {@link BALCONY_KINDS}. @property {number} depth How far it stands out, metres.
 * @property {BalconyPlan['foot']} [foot] @property {BalconyThings} [things]
 */

/**
 * Says where a front of windows has its balconies.
 *
 * @param {Pick<import('./city-window.js').HouseWork, 'style' | 'dress' | 'chance'>} work The house.
 * @param {object} front
 * @param {number} front.count How many windows stand side by side. @param {number} front.storeys How many over each other.
 * @param {(storey: number, bay: number) => boolean} front.isFree Whether a window there may have one: no bay or stair stands in its way.
 * @param {number} [front.salt=0] The front's own number, for another draw than the house's other fronts.
 * @returns {BalconyPlace[]}
 */
export function placeBalconies({ style, dress, chance }, { count, storeys, isFree, salt = 0 }) {
  const plan = style.balconies ?? {},
    plainly = style.window.kind === 'tilt' ? 'glass' : 'iron',
    { at = 'columns', kinds = plainly, other = 0, gaps = 0, foot, things } = plan,
    own = drawn(chance(1, 1, 71), kinds),
    way = drawn(chance(2, 1, 72), at),
    step = plan.every ?? 1 + (dress.seed % 3),
    middle = Math.floor((count - 1) / 2),
    // a long one lies on the first floor, and on another higher up
    long = storeys > 3 ? [0, 2 + Math.floor(chance(3, 1, 73) * (storeys - 2))] : [0],
    isAt = {
      columns: (k, bay) => bay % step === dress.seed % step,
      floors: k => long.includes(k),
      middle: (k, bay) => bay === middle || (count % 2 === 0 && bay === middle + 1),
      scattered: (k, bay) => chance(k, bay, salt + 74) < 0.4,
    }[way],
    places = [];
  if (!isAt) throw new RangeError(`Unknown way to set out balconies "${way}". Expected one of: columns, floors, middle, scattered`);
  for (let k = 0; k < storeys; k++) {
    const kind = chance(k, 0, salt + 75) < other ? drawn(chance(k, 1, salt + 76), kinds) : own,
      depth = plan.depth ?? (kind === 'glass' ? 1.35 : plan.at ? 0.62 + 0.4 * chance(k, 2, salt + 77) : 0.75);
    for (let bay = 0; bay < count; bay++) {
      if (!isAt(k, bay) || !isFree(k, bay) || (gaps && way !== 'floors' && chance(k, bay, salt + 78) < gaps)) continue;
      const last = places.at(-1),
        joins = (way === 'floors' || way === 'middle') && last?.storey === k && last.first + last.windows === bay;
      if (joins) last.windows++;
      else places.push({ storey: k, first: bay, windows: 1, kind, depth, foot, things });
    }
  }
  return places;
}

/**
 * A railing of upright bars along the front of something and round its two ends.
 *
 * @param {import('./city-window.js').HouseWork} work What it is added to.
 * @param {number[]} across Its left and right, metres along the front.
 * @param {number} floor The height of what it stands on.
 * @param {number[]} deep Where its ends begin and where its front stands, metres out of the wall.
 * @param {number} [bellies=0] How far its bars swell out low down, metres.
 */
export function buildRailing({ walls, dress, level }, across, floor, deep, bellies = 0) {
  const [u0, u1] = across,
    [back, front] = deep,
    top = floor + RAIL_HEIGHT,
    thin = 0.011,
    { iron, wear, seed } = dress;
  walls.use(iron.surface, iron.colour, wear, seed);
  const rail = v => {
    walls.slab([u0, u1], [v, v + 0.035], [front - 0.035, front], SIDE.all);
    walls.slab([u0, u0 + 0.035], [v, v + 0.035], [back, front], SIDE.all - SIDE.back);
    walls.slab([u1 - 0.035, u1], [v, v + 0.035], [back, front], SIDE.all - SIDE.back);
  };
  rail(top);
  rail(floor + 0.08);
  const near = level === LEVEL.near,
    apart = near ? 0.12 : 0.36,
    half = near ? thin : 0.02,
    count = Math.max(1, Math.round((u1 - u0) / apart)),
    ends = Math.round((front - back) / apart),
    both = SIDE.front + SIDE.back,
    aside = SIDE.left + SIDE.right;
  for (let i = 0; i <= count; i++) {
    const u = u0 + 0.017 + ((u1 - u0 - 0.034) * i) / count;
    if (bellies && near) {
      const swell = [[floor + 0.1, 0], [floor + 0.2, 0.75], [floor + 0.36, 1], [floor + 0.62, 0.35], [top, 0]]; // prettier-ignore
      for (let j = 0; j + 1 < swell.length; j++) {
        const [[v0, s0], [v1, s1]] = [swell[j], swell[j + 1]],
          [o0, o1] = [front - 0.017 + s0 * bellies, front - 0.017 + s1 * bellies];
        for (const [a, b] of [[u - half, u + half], [u + half, u - half]]) walls.face([[a, v0, o0], [b, v0, o0], [a, v1, o1], [b, v1, o1]]); // prettier-ignore
      }
    } else walls.slab([u - half, u + half], [floor + 0.1, top], [front - 0.022, front - 0.012], both);
  }
  for (let i = 1; i < ends; i++) {
    const out = back + ((front - back) * i) / ends;
    for (const u of [u0 + 0.017, u1 - 0.017]) walls.slab([u - 0.004, u + 0.004], [floor + 0.1, top], [out - half, out + half], aside);
  }
}

// Stone balusters between piers under a broad rail.
function buildBalustrade({ walls, level }, [u0, u1], floor, depth) {
  const top = floor + STONE_RAIL,
    near = level === LEVEL.near,
    pier = 0.2,
    spans = Math.max(1, Math.round((u1 - u0) / 2.2)),
    [low, high] = [floor + 0.09, top - 0.13],
    out = depth - pier / 2;
  walls.slab([u0 - 0.03, u1 + 0.03], [high, top], [depth - pier - 0.02, depth + 0.04], SIDE.all);
  walls.slab([u0, u1], [floor, low], [depth - pier, depth], SIDE.all);
  for (const u of [u0, u1 - pier]) {
    walls.slab([u - 0.02, u + pier + 0.02], [high, top], [0, depth - pier], SIDE.all);
    walls.slab([u, u + pier], [floor, low], [0, depth - pier], SIDE.all);
  }
  for (let i = 0; i <= spans; i++) {
    const u = u0 + ((u1 - u0 - pier) * i) / spans;
    walls.slab([u, u + pier], [low, high], [depth - pier, depth], SIDE.all);
  }
  const post = (u, v) => {
    if (!near) return walls.slab([u - 0.045, u + 0.045], [low, high], [v - 0.045, v + 0.045], SIDE.all);
    const h = high - low;
    walls.turned([u, low, v], [[0.055, 0], [0.055, h * 0.08], [0.034, h * 0.13], [0.066, h * 0.38], [0.03, h * 0.72], [0.05, h * 0.9], [0.05, h]], { sides: 7 }); // prettier-ignore
  };
  const apart = near ? 0.19 : 0.32;
  for (let i = 0; i < spans; i++) {
    const from = u0 + ((u1 - u0 - pier) * i) / spans + pier,
      to = u0 + ((u1 - u0 - pier) * (i + 1)) / spans,
      count = Math.max(1, Math.floor((to - from) / apart));
    for (let j = 0; j < count; j++) post(from + ((to - from) * (j + 0.5)) / count, out);
  }
  const sides = Math.floor((depth - pier) / apart);
  for (let j = 0; j < sides; j++) for (const u of [u0 + pier / 2, u1 - pier / 2]) post(u, ((depth - pier) * (j + 0.5)) / sides);
}

// The floor and what it lies on.
function buildFoot({ walls, dress, level }, [u0, u1], floor, depth, foot) {
  const { trim, iron, wear, seed } = dress,
    near = level === LEVEL.near;
  walls.use(trim.surface, trim.colour, wear, seed);
  walls.slab([u0, u1], [floor - SLAB, floor], [0, depth], SIDE.noBack);
  if (level === LEVEL.far) return;
  if (foot === 'moulding') {
    walls.slab([u0 + 0.05, u1 - 0.05], [floor - SLAB - 0.09, floor - SLAB], [0, depth - 0.09], SIDE.noBack);
    walls.slab([u0 + 0.1, u1 - 0.1], [floor - SLAB - 0.2, floor - SLAB - 0.09], [0, depth * 0.55], SIDE.noBack);
  }
  if (!near && foot !== 'brackets') return;
  const spans = Math.max(1, Math.round((u1 - u0 - 0.36) / 1.5)),
    at = i => u0 + 0.24 + ((u1 - u0 - 0.48) * i) / spans;
  if (foot === 'struts') {
    walls.use(iron.surface, iron.colour, wear, seed);
    for (let i = 0; i <= spans; i++) walls.bar([at(i), floor - SLAB, depth - 0.08], [at(i), floor - SLAB - 0.62, 0.01], 0.022);
  } else if (foot === 'brackets')
    for (let i = 0; i <= spans; i++) {
      // a console in two steps
      walls.slab([at(i) - 0.09, at(i) + 0.09], [floor - 0.34, floor - SLAB], [0, depth * 0.68], near ? SIDE.noBack : SIDE.front);
      if (near) walls.slab([at(i) - 0.07, at(i) + 0.07], [floor - 0.55, floor - 0.34], [0, depth * 0.36], SIDE.noBack);
    }
}

// Flowers in a pot or a box: a tuft of leaves with blossoms on it.
function buildPot({ walls, level }, [u, v, out], broad, own) {
  const near = level === LEVEL.near,
    half = broad / 2,
    pick = (list, n) => list[Math.floor(own(n) * list.length)];
  walls.use(SURFACE.concrete, pick(POTS, 1), 0.4);
  if (broad > 0.3) walls.slab([u - half, u + half], [v, v + 0.16], [out - 0.08, out + 0.08], near ? SIDE.all : SIDE.front + SIDE.top);
  else walls.drum([u, v, out], 0.17, [half * 0.66, half * 0.95], { sides: near ? 8 : 5 });
  const tufts = Math.max(1, Math.round(broad / 0.2)),
    leaf = pick(LEAVES, 2),
    bloom = pick(BLOOMS, 3);
  for (let i = 0; i < tufts; i++) {
    const at = u - half + (broad * (i + 0.5)) / tufts,
      size = 0.1 + 0.07 * own(10 + i),
      foot = v + 0.12,
      count = near ? 11 : 3;
    walls.use(SURFACE.grass, leaf, 0.2);
    // leaves stand out all round, each a small face seen from both sides
    for (let j = 0; j < count; j++) {
      const turn = own(20 + i * 31 + j) * 2 * Math.PI,
        lean = 0.35 + 0.65 * own(21 + i * 37 + j),
        [sin, cos] = [Math.sin(turn), Math.cos(turn)],
        w = near ? 0.032 : 0.07,
        [du, dv, dz] = [sin * size * lean, size * (1.35 - lean * 0.7), cos * size * lean],
        point = (along, side) => [at + du * along + cos * w * side, foot + dv * along, out + dz * along - sin * w * side];
      walls.face([point(0.2, -0.6), point(0.2, 0.6), point(1, -1), point(1, 1)]);
      walls.face([point(0.2, 0.6), point(0.2, -0.6), point(1, 1), point(1, -1)]);
    }
    if (own(5) < 0.25) continue; // leaves alone
    walls.use(SURFACE.paint, bloom, 0.05);
    for (let j = 0; j < (near ? 5 : 2); j++) {
      const s = near ? 0.026 : 0.045,
        [a, b] = [at + (own(50 + i * 7 + j) - 0.5) * size * 1.5, foot + size * (0.75 + 0.6 * own(60 + i * 5 + j))];
      walls.slab([a - s, a + s], [b - s, b + s], [out + size * 0.35, out + size * 0.35 + s * 1.4], near ? SIDE.all : SIDE.front);
    }
  }
}

/**
 * Washing on two lines before a rail or under a window, over the street.
 * @param {import('./city-window.js').HouseWork} work What it is added to, the front's frame set.
 * @param {number[]} across Its left and right (`u0`, `u1`), metres along the front. @param {number} floor The floor of the balcony, or what lies as far under a window's lines.
 * @param {number} front How far out of the wall the irons that carry the lines begin. @param {(n: number) => number} own A number from 0 to 1 for each whole number.
 */
export function buildWashing({ walls, dress, level }, [u0, u1], floor, front, own) {
  const near = level === LEVEL.near,
    v = floor + RAIL_HEIGHT - 0.04;
  walls.use(SURFACE.metal, LINE, 0.3, dress.seed);
  if (near) for (const u of [u0 + 0.12, u1 - 0.12]) walls.bar([u, v, front - 0.03], [u, v + 0.03, front + 0.42], 0.012);
  for (const [line, out] of [front + 0.2, front + 0.4].entries()) {
    walls.use(SURFACE.metal, LINE, 0.3, dress.seed);
    if (near) walls.bar([u0 + 0.1, v + 0.02, out], [u1 - 0.1, v + 0.02, out], 0.004);
    for (let u = u0 + 0.2, i = line * 20; u < u1 - 0.35; i++) {
      const wide = Math.min(0.24 + own(i + 1) * 0.5, u1 - 0.15 - u),
        long = 0.32 + own(i + 2) * 0.5;
      if (own(i + 3) < 0.72) {
        walls.use(SURFACE.cloth, LINEN[Math.floor(own(i + 4) * LINEN.length)], 0.1, dress.seed);
        const sway = (own(i + 5) - 0.4) * 0.1,
          corner = (s, t, side) => [u + wide * s, v - long * t, out + side * 0.006 + sway * t];
        walls.face([corner(0, 1, 1), corner(1, 1, 1), corner(0, 0, 1), corner(1, 0, 1)]);
        walls.face([corner(1, 1, -1), corner(0, 1, -1), corner(1, 0, -1), corner(0, 0, -1)]);
      }
      u += wide + 0.05;
    }
  }
}

/**
 * The outer half of an air conditioner on a wall: a white box with the round grille of its fan, on two irons, its pipes going into the wall.
 *
 * @param {import('./city-window.js').HouseWork} work What it is added to, the front's frame set.
 * @param {number[]} at `[u, v]`: the middle of its foot, metres along the front and up.
 * @param {number} [out=0] What it hangs on, metres out of the wall.
 */
export function buildAirUnit({ walls, dress, level }, [u, v], out = 0) {
  if (level === LEVEL.far) return;
  const [half, high] = [0.4, 0.55];
  walls.use(SURFACE.metal, ENAMEL, Math.min(1, dress.wear * 0.8), dress.seed);
  walls.slab([u - half, u + half], [v, v + high], [out + 0.08, out + 0.36], SIDE.noBack);
  walls.use(SURFACE.metal, GRILLE, 0.4, dress.seed);
  const [middle, broad, sides] = [u - 0.11, 0.21, level === LEVEL.near ? 14 : 7],
    at = (i, r) => [middle + Math.sin((i / sides) * 2 * Math.PI) * r, v + high / 2 + Math.cos((i / sides) * 2 * Math.PI) * r, out + 0.372];
  for (let i = 0; i < sides; i++)
    walls.face([at(i + 1, broad), at(i, broad), [middle, v + high / 2, out + 0.372], [middle, v + high / 2, out + 0.372]]);
  if (level !== LEVEL.near) return;
  walls.use(SURFACE.metal, ENAMEL, dress.wear, dress.seed);
  for (let i = 0; i < 7; i++) {
    const up = v + high / 2 + (i - 3) * 0.055,
      wide = Math.sqrt(Math.max(0, broad ** 2 - ((i - 3) * 0.055) ** 2));
    walls.slab([middle - wide, middle + wide], [up - 0.005, up + 0.005], [out + 0.372, out + 0.374], SIDE.front);
  }
  for (const s of [-0.28, 0.28]) {
    walls.bar([u + s, v - 0.015, out], [u + s, v - 0.015, out + 0.38], 0.014);
    walls.bar([u + s, v - 0.24, out + 0.01], [u + s, v - 0.02, out + 0.3], 0.01);
  }
  walls.use(SURFACE.paint, LINE, 0.5, dress.seed);
  walls.bar([u + half - 0.05, v + 0.12, out + 0.1], [u + half + 0.12, v + 0.2, out + 0.03], 0.018);
  walls.bar([u + half + 0.12, v + 0.2, out + 0.03], [u + half + 0.12, v + 0.75, out + 0.03], 0.018);
}

// A balcony with a round belly: its floor and its wall swing out from shallow ends to `depth` in the middle, under a broader rail.
function buildBow({ walls, dress, level }, [u0, u1], floor, depth) {
  const { trim, wear, seed } = dress,
    steps = level === LEVEL.near ? 10 : level === LEVEL.far ? 3 : 6,
    [low, high, thick] = [floor - SLAB - 0.06, floor + RAIL_HEIGHT, 0.1],
    end = depth * 0.62,
    middle = (u0 + u1) / 2,
    half = (u1 - u0) / 2,
    // the bow, and the way it looks there
    at = (i, within) => {
      const across = Math.sin(((i / steps) * 2 - 1) * (Math.PI / 2)),
        out = end + (depth - end) * Math.sqrt(Math.max(0, 1 - across ** 2));
      return [middle + across * (half - within), out - within];
    },
    looks = i => {
      const across = Math.sin(((i / steps) * 2 - 1) * (Math.PI / 2));
      return [across * 0.75, 0, Math.sqrt(1 - (across * 0.75) ** 2)];
    };
  walls.use(trim.surface, trim.colour, wear, seed);
  for (const u of [u0, u1]) {
    const isLeft = u === u0,
      [from, to] = isLeft ? [0, end] : [end, 0];
    walls.face([[u, low, from], [u, low, to], [u, high, from], [u, high, to]]); // prettier-ignore
  }
  let [front, rear] = [at(0, 0), at(0, thick)];
  for (let i = 0; i < steps; i++) {
    const [ahead, behind] = [at(i + 1, 0), at(i + 1, thick)],
      round = [looks(i), looks(i + 1), looks(i), looks(i + 1)],
      // a strip between two heights, each of its four ends a place on the plan
      strip = (corners, smooth = null) => walls.face(corners.map(([[u, out], v]) => [u, v, out]), null, smooth); // prettier-ignore
    strip([[front, low], [ahead, low], [front, high], [ahead, high]], round); // prettier-ignore
    if (level !== LEVEL.far) {
      strip([[front, high], [ahead, high], [rear, high], [behind, high]]); // prettier-ignore
      strip([[behind, floor], [rear, floor], [behind, high], [rear, high]]); // prettier-ignore
      // a drip under the floor and a lip under the rail
      const lip = ([u, out]) => [u, out + 0.03];
      if (level === LEVEL.near)
        for (const v of [low + 0.2, high - 0.14]) strip([[lip(front), v], [lip(ahead), v], [lip(front), v + 0.05], [lip(ahead), v + 0.05]], round); // prettier-ignore
      strip([[front, floor], [ahead, floor], [[front[0], 0], floor], [[ahead[0], 0], floor]]); // prettier-ignore
    }
    walls.shade = 0.6;
    strip([[[front[0], 0], low], [[ahead[0], 0], low], [front, low], [ahead, low]]); // prettier-ignore
    walls.shade = 1;
    [front, rear] = [ahead, behind];
  }
}

const FEET = { stone: 'brackets', iron: 'brackets', bellied: 'brackets' };

/**
 * Builds a balcony.
 *
 * @param {import('./city-window.js').HouseWork} work What it is added to, the front's frame set.
 * @param {number[]} across Its left and right, metres along the front.
 * @param {number} floor The height of its floor.
 * @param {object} [options]
 * @param {'iron' | 'bellied' | 'stone' | 'solid' | 'curved' | 'glass' | 'closed' | 'french' | 'tubes'} [options.kind='iron'] Its rail; `curved` is a wall that swings out in a bow, `closed` is glazed in, and `french` only a
 *   rail before a door, without a floor, and `tubes` are level ones on slim posts.
 * @param {number} [options.depth=1] How far it stands out, metres.
 * @param {boolean[]} [options.returns] For tubes, whether the rail turns back to the wall on the left and right. Both unless told.
 * @param {number[]} [options.floorSpan=across] Ends of the slab along the front, where it runs under walls beyond the rail.
 * @param {'brackets' | 'moulding' | 'struts' | 'none'} [options.foot] What carries it; brackets under iron and stone, nothing under the others, if not given.
 * @param {BalconyThings} [options.things={}] What stands on it.
 * @param {(n: number) => number} [options.own] Its own numbers, 0 to 1, by which its things are drawn; the house's if not given.
 */
export function buildBalcony(
  work,
  across,
  floor,
  { kind = 'iron', depth = 1, returns, floorSpan = across, foot = FEET[kind] ?? 'none', things = {}, own } = {},
) {
  if (!BALCONY_KINDS.includes(kind)) throw new RangeError(`A balcony of the kind "${kind}": there are ${BALCONY_KINDS.join(', ')}`);
  const { walls, glass, dress, level } = work,
    [u0, u1] = across,
    { trim, wear, seed } = dress,
    luck = own ?? (n => work.chance(n, Math.round(u0 * 10), 79)),
    walled = kind === 'solid' || kind === 'closed',
    front = kind === 'french' ? 0.14 : depth;
  if (kind === 'curved') buildBow(work, across, floor, depth);
  else if (kind !== 'french') buildFoot(work, floorSpan, floor, depth, foot);
  if (level === LEVEL.far) {
    walls.use(trim.surface, trim.colour, wear, seed);
    if (walled || kind === 'glass' || kind === 'stone')
      walls.slab(across, [floor, floor + RAIL_HEIGHT], [depth - 0.08, depth], SIDE.front + SIDE.left + SIDE.right);
    if (kind === 'closed') addPane(glass, across, [floor + RAIL_HEIGHT, floor + 2.35], depth, sunRoom(work, across, floor, 2.35));
    return;
  }
  walls.use(trim.surface, trim.colour, wear, seed); // the struts under it are of iron
  if (kind === 'curved') walls.shade = 1;
  else if (kind === 'iron' || kind === 'bellied' || kind === 'french')
    buildRailing(work, across, floor, [0, front], kind === 'bellied' ? 0.15 : 0);
  else if (kind === 'tubes') buildTubes(work, across, floor, depth, returns);
  else if (kind === 'stone') buildBalustrade(work, across, floor, depth);
  else if (walled) {
    walls.slab(across, [floor, floor + RAIL_HEIGHT], [depth - 0.1, depth], SIDE.all);
    for (const u of [u0, u1 - 0.1]) walls.slab([u, u + 0.1], [floor, floor + RAIL_HEIGHT], [0, depth - 0.1], SIDE.all);
    if (kind === 'closed') glazeIn(work, across, floor, depth);
  } else {
    const room = { kind: ROOM.rail, u: u0, v: floor, width: u1 - u0, height: 1, seed, colour: [0.32, 0.4, 0.4] };
    addPane(glass, across, [floor + 0.04, floor + RAIL_HEIGHT], depth, room);
    walls.use(dress.frame.surface, dress.frame.colour, wear, seed);
    walls.slab(across, [floor + RAIL_HEIGHT, floor + RAIL_HEIGHT + 0.04], [depth - 0.05, depth + 0.01], SIDE.all);
    for (const u of [u0, u1 - 0.04]) walls.slab([u, u + 0.04], [floor, floor + RAIL_HEIGHT], [0, depth - 0.02], SIDE.left + SIDE.right);
  }
  const { plants = 0, washing = 0, cooler = 0 } = things,
    hung = luck(1) < washing && kind !== 'closed' && kind !== 'french' && u1 - u0 > 1.2;
  if (hung) buildWashing(work, [u0, Math.min(u1, u0 + 2.6)], floor, front, n => luck(100 + n));
  if (luck(2) < cooler && kind !== 'french' && depth > 0.6)
    if (kind === 'closed') buildAirUnit(work, [u1 - 0.55, floor + 0.3], depth);
    else buildAirUnit(work, [u0 + 0.5, floor + 0.04], 0.02);
  if (!plants || luck(3) > plants + 0.25) return;
  // boxes hang outside iron rails and stand on broad ones; before a wall of glass nothing hangs
  const [v, out] =
    kind === 'stone'
      ? [floor + STONE_RAIL, depth - 0.1]
      : walled || kind === 'curved'
        ? [floor + RAIL_HEIGHT, depth - 0.02]
        : [floor + 0.72, front + 0.1];
  if (kind === 'closed' || kind === 'glass') return;
  buildPots(work, across, [v, out], { plants, least: hung ? 2.3 : 0, broad: kind === 'stone' ? [0.22, 0] : undefined, own: luck });
}

/**
 * Pots and boxes of flowers in a row: on a parapet, a sill, the edge of a roof.
 *
 * @param {import('./city-window.js').HouseWork} work What they are added to, the front's frame set.
 * @param {number[]} across The left and right of what they stand on, metres along the front. @param {number[]} at Its height, and how far out of the wall their middles are, metres.
 * @param {object} o
 * @param {number} o.plants How thick they stand, 0 to 1. @param {(n: number) => number} o.own A number from 0 to 1 for each whole number.
 * @param {number} [o.least=0] Metres of its left end that are left free. @param {number[]} [o.broad=[0.3, 0.35]] The breadth of the narrowest, and what the broadest has more, metres.
 */
export function buildPots(work, [u0, u1], [v, out], { plants, own, least = 0, broad: [narrow, more] = [0.3, 0.35] }) {
  for (let u = u0 + 0.3, i = 0; u < u1 - 0.2; i++) {
    const broad = narrow + more * own(200 + i);
    if (own(220 + i) < plants && u >= u0 + 0.3 + least)
      buildPot(work, [u + broad / 2 - 0.1, v, out], Math.min(broad, u1 - u), n => own(300 + i * 90 + n));
    u += broad + 0.12;
  }
}

// Level tubes one over another on slim posts, a stouter one on top, round three sides.
function buildTubes({ walls, dress }, [u0, u1], floor, depth, [start, end] = [true, true]) {
  const out = depth - 0.05,
    [left, right] = [u0 + 0.03, u1 - 0.03],
    posts = Math.max(1, Math.round((right - left) / 1.3));
  walls.use(dress.iron.surface, dress.iron.colour, dress.wear, dress.seed);
  for (const [share, half] of [
    [0.14, 0.009],
    [0.34, 0.009],
    [0.54, 0.009],
    [0.74, 0.009],
    [1, 0.02],
  ]) {
    // prettier-ignore
    const v = floor + RAIL_HEIGHT * share - half;
    walls.bar([start ? left : u0, v, out], [end ? right : u1, v, out], half);
    if (start) walls.bar([left, v, 0], [left, v, out], half);
    if (end) walls.bar([right, v, 0], [right, v, out], half);
  }
  for (let i = 0; i <= posts; i++) {
    const u = left + ((right - left) * i) / posts;
    walls.bar([u, floor, out - 0.025], [u, floor + RAIL_HEIGHT - 0.03, out - 0.025], 0.014);
  }
}

const sunRoom = ({ dress }, [u0, u1], floor, high) => ({
  ...{ kind: ROOM.home, u: u0, v: floor, width: Math.min(25, u1 - u0), height: high },
  ...{ seed: (dress.seed + Math.round(floor * 7 + u0)) & 255, colour: [0.7, 0.68, 0.6] },
});

// Panes in thin frames from the wall of a balcony to a roof over it.
function glazeIn(work, [u0, u1], floor, depth) {
  const { walls, glass, dress } = work,
    [low, high] = [floor + RAIL_HEIGHT, floor + 2.35],
    lights = Math.max(2, Math.round((u1 - u0) / 0.75)),
    room = sunRoom(work, [u0, u1], floor, 2.35);
  addPane(glass, [u0 + 0.03, u1 - 0.03], [low, high], depth - 0.05, room);
  walls.use(dress.frame.surface, dress.frame.colour, dress.wear * 0.6, dress.seed);
  for (let i = 0; i <= lights; i++) {
    const u = u0 + ((u1 - u0 - 0.05) * i) / lights;
    walls.slab([u, u + 0.05], [low, high], [depth - 0.07, depth - 0.01], SIDE.all);
  }
  // its ends are of boards in the frames' colour
  for (const u of [u0, u1 - 0.05]) walls.slab([u, u + 0.05], [low, high], [0, depth - 0.07], SIDE.left + SIDE.right);
  for (const v of [low, high - 0.05]) walls.slab([u0, u1], [v, v + 0.05], [depth - 0.07, depth], SIDE.all);
  walls.use(dress.trim.surface, dress.trim.colour, dress.wear, dress.seed);
  walls.slab([u0 - 0.05, u1 + 0.05], [high, high + 0.09], [0, depth + 0.08], SIDE.noBack);
}
