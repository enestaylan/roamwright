/**
 * What years leave on the walls of a town of today: rain pipes with their hoppers and brackets, cables and their boxes, dishes, vents,
 * the plates of iron ties; and on the bare walls between houses the patches, the line of a roof long gone and a sign that has all but
 * faded, in a script nobody reads. Each is built in the frame of its wall. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { hangDish } from 'roamwright/geometry/towns/city-wall-things.js';
 *
 * const walls = new CityFaces();
 * walls.frame = { x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 }; // its wall runs along x
 * hangDish({ walls, dress: { seed: 4 } }, 2.5, 4);
 * ```
 *
 * @level part
 * @need a dish, rain pipes, cables or old patches on a wall of a town of today
 * @module
 */

import { mulberry32 } from '../../math/numbers/random.js';
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { buildWashing } from './city-balconies.js';
import { groundAt, wallFoot } from './city-footing.js';
import { LEVEL } from './city-window.js';
import { SHOP_TRADES, nameShop } from './shop-trades.js';
import { layWriting, textWidth } from './sign-letters.js';
import { layTag } from './wall-tags.js';
import { C } from '../builder/primitives.js';

const CABLE = [0.05, 0.05, 0.052],
  ZINC = C(0x868b8b),
  BOX = C(0xa7aaa5),
  TIE = [0.085, 0.062, 0.048];
const FADED = [C(0x8d6a4a), C(0x5e6f78), C(0x9a8f70), C(0x7b4a3c), C(0x566a56)];

/**
 * Builds a rain pipe: a hopper at its head, brackets, and a shoe where it lets go over the ground.
 *
 * @param {import('./city-window.js').HouseWork} work The house, the frame of the wall set.
 * @param {number} u Metres along the wall.
 * @param {number[]} up Its foot and its head, metres.
 * @param {number[]} colour Linear red, green and blue.
 */
function buildRainPipe({ walls, dress, level }, u, [v0, v1], colour) {
  const near = level === LEVEL.near,
    half = 0.05;
  walls.use(SURFACE.metal, colour, Math.max(0.4, dress.wear), dress.seed);
  if (near) walls.drum([u, v0, 0.095], v1 - v0, [half, half], 7, false);
  else walls.slab([u - half, u + half], [v0, v1], [0, 0.14], SIDE.noBack - SIDE.top - SIDE.bottom);
  walls.slab([u - 0.13, u + 0.13], [v1 - 0.02, v1 + 0.26], [0, 0.22]);
  if (!near) return;
  walls.slab([u - 0.08, u + 0.08], [v1 - 0.12, v1], [0.02, 0.16]);
  for (let v = v0 + 0.5; v < v1 - 0.3; v += 1.9) walls.slab([u - 0.085, u + 0.085], [v, v + 0.05], [0, 0.155], SIDE.all);
  walls.bar([u, v0 + 0.02, 0.095], [u, v0 - 0.12, 0.22], 0.048);
}

// Cables along a wall under a ledge, not drawn quite tight, and the box they meet in.
function cables({ walls, dress }, length, v, chance) {
  const drop = length * (0.2 + 0.6 * chance(1, 0, 101)),
    count = Math.max(2, Math.round(length / 1.6));
  walls.use(SURFACE.paint, CABLE, 0.3, dress.seed);
  for (const [lower, sag] of [
    [0, 0.018],
    [0.05, 0.035],
  ]) {
    const at = i => [(length * i) / count, v - lower - (i % 2) * sag, 0.02];
    for (let i = 0; i < count; i++) walls.bar(at(i), at(i + 1), 0.007);
  }
  walls.use(SURFACE.metal, BOX, 0.5, dress.seed);
  walls.slab([drop - 0.09, drop + 0.09], [v - 0.2, v + 0.04], [0, 0.1]);
}

/**
 * A dish for the television on its arm, looking up and to one side.
 * @param {import('./city-window.js').HouseWork} work The front's frame set: its `walls`, and `dress`, of which the seed is read. @param {number} u Metres along it. @param {number} v And up, its middle.
 */
export function hangDish({ walls, dress }, u, v) {
  walls.use(SURFACE.metal, ZINC, 0.5, dress.seed);
  walls.bar([u, v - 0.25, 0], [u, v - 0.1, 0.24], 0.018);
  walls.use(SURFACE.paint, [0.52, 0.51, 0.48], 0.6, dress.seed);
  const radius = 0.3,
    sides = 12,
    // it looks up and to one side
    at = (angle, r, deep) => {
      const [x, y] = [Math.sin(angle) * r, Math.cos(angle) * r];
      return [u + x, v + y, 0.36 + deep - y * 0.45 + x * 0.3];
    };
  for (let i = 0; i < sides; i++) {
    const [a, b] = [(i / sides) * Math.PI * 2, ((i + 1) / sides) * Math.PI * 2];
    walls.face([at(b, radius, 0), at(a, radius, 0), at(b, 0.02, -0.07), at(a, 0.02, -0.07)]);
    walls.face([at(a, radius, 0), at(b, radius, 0), at(a, 0.02, -0.07), at(b, 0.02, -0.07)]);
  }
  walls.use(SURFACE.metal, ZINC, 0.4, dress.seed);
  walls.bar(at(Math.PI, radius, 0), at(0, 0.02, 0.32), 0.009);
}

function vent({ walls, dress }, u, v) {
  walls.use(SURFACE.paint, TIE, 0.2, dress.seed);
  walls.panel(u - 0.11, v, u + 0.11, v + 0.15, 0.006);
  walls.use(SURFACE.metal, ZINC, 0.7, dress.seed);
  for (let i = 0; i < 4; i++) walls.slab([u - 0.12, u + 0.12], [v + i * 0.045, v + 0.016 + i * 0.045], [0, 0.018]);
}

// The iron plate at the end of a tie through the house: a cross or a disc.
function tiePlate({ walls, dress }, u, v) {
  walls.use(SURFACE.metal, TIE, 0.9, dress.seed);
  if (dress.seed % 2) {
    walls.bar([u - 0.13, v - 0.15, 0.03], [u + 0.13, v + 0.15, 0.03], 0.022);
    walls.bar([u - 0.13, v + 0.15, 0.035], [u + 0.13, v - 0.15, 0.035], 0.022);
    return;
  }
  const at = angle => [u + Math.sin(angle) * 0.17, v + Math.cos(angle) * 0.17, 0.02];
  for (let i = 0; i < 8; i++) {
    const [a, b] = [(i / 8) * Math.PI * 2, ((i + 1) / 8) * Math.PI * 2];
    walls.face([at(b), at(a), [u, v, 0.06], [u, v, 0.06]]);
  }
}

// A name or two sprayed low on the wall between the openings of the lowest storey, as high as an arm reaches.
function sprayFoot({ walls, dress, chance }, wall, bays, high) {
  const at = 1 + Math.floor(chance(9, 2, 6) * Math.max(1, bays.length - 2)),
    u = bays[at] === undefined ? wall.length * 0.3 : (bays[at] + (bays[at - 1] ?? 0)) / 2;
  if (high < 2.4 || u < 0.6 || u > wall.length - 0.9) return;
  layTag(walls, { u: u - 0.35, v: groundAt(wall, u) + 0.9 + 0.5 * chance(9, 3, 6), wide: 0.7, high: 0.3, seed: dress.seed + at });
}

/**
 * Hangs on a front what it has gathered; farther off only the pipes.
 *
 * @param {import('./city-window.js').HouseWork & { age: number }} work The house, the frame of the wall set.
 * @param {import('./city-facade.js').HouseWall} wall The wall.
 * @param {ReturnType<typeof import('./city-facade.js').divideFront>} plan How it is divided.
 */
export function hangOnFront(work, wall, { floors, bays, crown }) {
  const { dress, style, age, level, chance } = work,
    { length, role } = wall,
    court = role === 'court',
    iron = dress.iron.colour.map(n => n * 2.4 + 0.035),
    piped = age > 60 ? iron : dress.trim.colour.map(n => n * 0.8),
    salt = wall.side * 8,
    footAt = u => (wall.foot > 0 ? wall.foot + 0.3 : groundAt(wall, u) + 0.35),
    first = floors[0];
  if (length < 5 || level === LEVEL.far) return;
  const ends = dress.seed % 2 === 0 ? [0.24, length - 0.24] : [length - 0.24, 0.24];
  if (style.front === 'openings' || court) buildRainPipe(work, ends[0], [footAt(ends[0]), crown - 0.15], piped);
  if (court && length > 12) buildRainPipe(work, ends[1], [footAt(ends[1]), crown - 0.15], piped);
  if (level !== LEVEL.near || age < 30 || style.front === 'grid') return;
  if (wall.foot === 0) cables(work, length, first - 0.28, chance);
  const plates = dress.wall.surface === SURFACE.brick && age > 85,
    { dishes = 0.025, vents = 0.14, washing = 0, tags = 0 } = style.marks ?? {};
  if (tags && wall.foot === 0 && chance(9, 1, salt + 6) < tags) sprayFoot(work, wall, bays, first);
  for (let k = 0; k + 1 < floors.length; k++)
    for (let bay = 1; bay < bays.length - 1; bay++) {
      const luck = chance(k, bay, salt + 6);
      if (plates && k % 2 === 1 && bay % 2 === 1) tiePlate(work, bays[bay], floors[k] + 0.1);
      else if (style.front !== 'openings') continue;
      else if (luck < (court ? Math.max(0.1, dishes) : dishes)) hangDish(work, bays[bay], floors[k] + 1.5);
      else if (washing && !dress.has.balconies && !dress.has.oriels && chance(k, bay, salt + 7) < washing)
        buildWashing(work, [bays[bay] - 0.95, bays[bay] + 0.95], floors[k] - 0.3, 0.02, n => chance(k * 40 + bay, n, salt + 7));
      else if (luck > 1 - vents) vent(work, bays[bay], floors[k] + 2.35);
    }
}

// A sign painted on a bare wall for who came along the street, before the house next door went up.
function fadedSign({ walls, dress, level, painted = SHOP_TRADES }, [u0, u1], [v0, v1]) {
  const random = mulberry32(dress.seed * 31 + 7),
    ground = FADED[dress.seed % FADED.length],
    wall = dress.wall.colour,
    fade = (colour, by) => colour.map((n, i) => n * by + wall[i] * (1 - by)),
    lines = 2,
    high = Math.min(1.7, ((v1 - v0) * 0.62) / lines);
  // under the paint the wall is still seen: the sign takes the wall's own surface
  walls.use(dress.wall.surface, fade(ground, 0.72), 0.75, dress.seed);
  walls.panel(u0, v0, u1, v1, 0.025);
  walls.use(dress.wall.surface, fade(C(0xd8cfb8), 0.7), 0.7, dress.seed);
  for (let i = 0; i < lines; i++) {
    const { sign } = nameShop(painted[Math.floor(random() * painted.length)], random, []),
      room = u1 - u0 - 0.8,
      tall = Math.min(high * (i ? 0.62 : 1), room / textWidth(sign)),
      v = v1 - (v1 - v0) * (i ? 0.88 : 0.56);
    layWriting(walls, sign, {
      u: (u0 + u1) / 2 - (textWidth(sign) * tall) / 2,
      v,
      high: tall,
      out: 0.05,
      pen: 0.17,
      steps: [8, 4, 2][level],
    });
  }
}

/**
 * Puts on a bare wall what stands on it at any distance: patches of newer render, the ghost of a roof that leaned there, on some a
 * faded sign; and nearer by the pipe.
 *
 * @param {import('./city-window.js').HouseWork & { age: number }} work The house, the frame of the wall set.
 * @param {import('./city-facade.js').HouseWall} wall The wall.
 */
export function hangOnBlank(work, wall) {
  const { length, top, side } = wall,
    { walls, dress, age, level, chance } = work,
    foot = wall.foot || wallFoot(wall),
    high = top - foot,
    luck = salt => chance(3, salt, side * 8 + 102);
  if (length < 5 || high < 5 || age < 30) return;
  if (luck(1) < 0.45 && high > 9) {
    const wide = Math.min(length * 0.7, 9),
      u = (length - wide) * luck(2),
      v = foot + Math.max(high * 0.45, high - 8);
    fadedSign(work, [u, u + wide], [v, Math.min(top - 0.9, v + 5.2)]);
  } else if (luck(3) < 0.6) {
    // where a lower house leaned: its rooms' plaster still on the wall, under the slope of its roof
    const tall = foot + high * (0.35 + 0.25 * luck(4)),
      wide = length * 0.86,
      ridge = tall + Math.min(2.4, wide * 0.2);
    if (ridge < top - 0.5) {
      walls.use(SURFACE.render, [0.46, 0.42, 0.36], 0.95, dress.seed);
      walls.face([
        [0.2, foot, 0.025],
        [wide, foot, 0.025],
        [0.2, tall, 0.025],
        [wide, tall, 0.025],
      ]);
      walls.face([
        [0.2, tall, 0.025],
        [wide, tall, 0.025],
        [wide / 2 + 0.1, ridge, 0.025],
        [wide / 2 + 0.1, ridge, 0.025],
      ]);
      walls.use(SURFACE.metal, ZINC, 0.8, dress.seed);
      walls.bar([0.2, tall, 0.04], [wide / 2 + 0.1, ridge, 0.04], 0.04);
      walls.bar([wide / 2 + 0.1, ridge, 0.04], [wide, tall, 0.04], 0.04);
    }
  }
  if (level === LEVEL.far) return;
  const pipe = length * (0.12 + 0.76 * luck(5));
  buildRainPipe(
    work,
    pipe,
    [(wall.foot || groundAt(wall, pipe)) + 0.3, top - 0.5],
    dress.trim.colour.map(n => n * 0.5 + 0.03),
  );
  if (level === LEVEL.near && dress.wall.surface === SURFACE.brick && age > 70)
    for (let v = foot + 3; v < top - 1.5; v += 3.2) for (let u = 1.4; u < length - 1; u += 3.6) tiePlate(work, u, v);
}
