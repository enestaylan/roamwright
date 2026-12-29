/**
 * The parts of a cart that sells in a street of today, in the frame of its middle: wheels, body with its painted boards, handle, case, grill with its
 * flue, roof, and the walls of a wagon. `buildStreetCart` (`geometry/towns/street-cart.js`) puts them together. Each takes the whole of
 * a `CartForm` and leaves out what that does not have. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { cartForm } from 'roamwright/geometry/towns/cart-forms.js';
 * import { layRoof, layWheels } from 'roamwright/geometry/towns/cart-parts.js';
 *
 * const faces = new CityFaces(),
 *   stand = cartForm({ base: 'grill', wheels: { count: 4, radius: 0.2 } });
 * layWheels(faces, stand); // the wheels alone, under a counter of your own
 * layRoof(faces, stand); // and its striped roof
 * ```
 *
 * @level part
 * @need a wheel, a glass case, a grill with a flue or a striped roof for a stand or a cart in a street
 * @module
 */

import { layRound } from '../builder/city-round.js';
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { layFoodPicture } from './food-pictures.js';

const STEEL = C(0xc3c7c9),
  DARK = C(0x1c1e20),
  WARM = [1, 0.82, 0.56],
  TURN = Math.PI * 2;

const steel = (faces, wear = 0.25) => faces.use(SURFACE.steel, STEEL, wear);
// What its edges are made of: steel on steel, else painted another colour.
const edges = (faces, { of, trim }) => (of === 'steel' ? steel(faces) : faces.use(SURFACE.paint, C(trim), 0.2));
const skin = (faces, { of, paint }) =>
  of === 'steel' ? steel(faces) : of === 'wood' ? faces.use(SURFACE.wood, C(paint), 0.5) : faces.use(SURFACE.paint, C(paint), 0.2);

/**
 * Shares of a length as metres from its middle.
 * @param {number} long The length.
 * @param {number[]} shares Two shares, 0 to 1.
 * @returns {number[]} Where they lie.
 */
export const spanOf = (long, [from, to]) => [(from - 0.5) * long, (to - 0.5) * long];

function tyre(faces, middle, { radius, spokes, sides }) {
  const half = spokes ? 0.018 : 0.055,
    inner = spokes ? radius - 0.032 : radius * 0.64,
    way = [0, 0, 1],
    round = 0.012;
  faces.use(SURFACE.paint, DARK, 0.6);
  layRound(
    faces,
    middle,
    way,
    [[inner, half], [inner, -half], [radius - round, -half], [radius, round - half], [radius, half - round], [radius - round, half], [inner, half]], // prettier-ignore
    sides,
  );
  steel(faces, 0.4);
  if (!spokes) {
    // a dished rim with its hub, alike from both sides
    for (const side of [1, -1])
      layRound(faces, middle, [0, 0, side], [[inner, half * 0.75], [inner * 0.86, half * 0.7], [inner * 0.7, half * 0.2], [inner * 0.34, half * 0.3], [inner * 0.3, half * 0.8], [1e-3, half * 0.9]], sides); // prettier-ignore
    return;
  }
  layRound(faces, middle, way, [[1e-3, -0.045], [0.03, -0.045], [0.03, 0.045], [1e-3, 0.045]], 10); // prettier-ignore
  for (let k = 0; k < spokes; k++) {
    const angle = (k / spokes) * TURN;
    faces.bar(middle, [middle[0] + Math.sin(angle) * inner, middle[1] + Math.cos(angle) * inner, middle[2]], 0.006);
  }
}

// A strip bent over a wheel, from the body's side out.
function mudguard(faces, [u, v], [near, far], radius) {
  const on = (i, out, off = 0) => {
      const angle = (i / 8 - 0.5) * Math.PI * 0.86;
      return [u + Math.sin(angle) * (radius + off), v + Math.cos(angle) * (radius + off), out];
    },
    [low, high] = [Math.min(near, far), Math.max(near, far)];
  for (let i = 0; i < 8; i++) {
    faces.face([on(i, high), on(i + 1, high), on(i, low), on(i + 1, low)]);
    faces.face([on(i + 1, high, -0.006), on(i, high, -0.006), on(i + 1, low, -0.006), on(i, low, -0.006)]);
    const lip = [on(i, far, -0.025), on(i + 1, far, -0.025), on(i, far), on(i + 1, far)];
    faces.face(far > near ? lip : [lip[1], lip[0], lip[3], lip[2]]);
  }
}

/**
 * Its wheels with their axles, and the legs it rests on.
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to, as in all of these.
 * @param {import('./cart-forms.js').CartForm} form The cart.
 * @param {boolean} [plain=false] With fewer faces.
 */
export function layWheels(faces, form, plain = false) {
  const { long, deep, clear, wheels: { count = 2, radius = 0.3, spokes = 0, at = 0.5 } = {} } = form, // prettier-ignore
    half = long / 2,
    back = deep / 2,
    four = count > 2,
    middle = at <= 0.15,
    sides = plain ? 12 : spokes ? 32 : 26;
  if (!count) return;
  for (const u of four ? [-half * at, half * at] : [half * at]) {
    for (const side of [-1, 1]) {
      tyre(faces, [u, radius, side * (back + (four ? -0.08 : 0.07))], { radius, spokes, sides });
      if (four || spokes || plain) continue;
      skin(faces, form);
      mudguard(faces, [u, radius], [side * back, side * (back + 0.14)], radius + 0.035);
    }
    faces.use(SURFACE.metal, DARK, 0.6);
    faces.bar([u, radius, -back - (four ? 0 : 0.05)], [u, radius, back + (four ? 0 : 0.05)], 0.018);
  }
  if (four) return;
  // what carries it when nobody holds it
  for (const u of middle ? [-half + 0.12, half - 0.12] : [-half * 0.8])
    for (const side of [-1, 1]) faces.bar([u, 0, side * (back - 0.06)], [u, clear, side * (back - 0.06)], 0.018);
}

/**
 * Its body: a box in fields, painted boards on some of them, and the counter.
 * @param {import('../builder/city-surface.js').CityFaces} faces
 * @param {import('./cart-forms.js').CartForm} form
 * @param {boolean} [plain=false] Without its pictures.
 */
export function layBody(faces, form, plain = false) {
  const { long, deep, counter, clear, fields, pictures, boards, of } = form,
    [half, back] = [long / 2, deep / 2],
    top = counter - 0.035,
    each = long / fields;
  skin(faces, form);
  // its underside is the lower rail's, which goes right across
  faces.slab([-half, half], [clear, top], [-back, back], SIDE.all - SIDE.bottom);
  edges(faces, form);
  for (const deeps of [
    [back, back + 0.008],
    [-back - 0.008, -back],
  ])
    // prettier-ignore
    for (let i = 0; i <= fields; i++) {
      const u = -half + each * i;
      faces.slab([Math.max(-half, u - 0.012), Math.min(half, u + 0.012)], [clear, top], deeps, SIDE.all - SIDE.bottom);
    }
  for (const v of [clear, top - 0.03]) faces.slab([-half - 0.006, half + 0.006], [v, v + 0.03], [-back - 0.012, back + 0.012], SIDE.all);
  pictures.slice(0, plain ? 0 : fields).forEach((name, i) => {
    const board = boards[i % boards.length],
      [low, high] = [clear + 0.06, top - 0.06],
      u = -half + each * (i + 0.5);
    faces.use(SURFACE.paint, C(board), 0.05);
    faces.slab([u - each * 0.44, u + each * 0.44], [low, high], [back, back + 0.006], SIDE.noBack);
    layFoodPicture(faces, name, { at: [u, (low + high) / 2, back + 0.006], size: Math.min(each, high - low) * 0.4, board });
  });
  if (of === 'wood') skin(faces, form);
  else steel(faces);
  faces.slab([-half - 0.03, half + 0.03], [top, counter], [-back - 0.03, back + 0.03], SIDE.all);
}

/**
 * The bars it is pushed by.
 * @param {import('../builder/city-surface.js').CityFaces} faces
 * @param {import('./cart-forms.js').CartForm} form
 */
export function layHandle(faces, { long, deep, handle }) {
  if (!handle) return;
  const { long: reach = 0.4, high = 0.95 } = handle,
    end = -long / 2,
    lay = (from, to) => {
      const way = to.map((n, i) => n - from[i]);
      layRound(faces, from, way, [[0.015, 0], [0.015, Math.hypot(...way)]], 7); // prettier-ignore
    };
  steel(faces, 0.4);
  for (const out of [-deep * 0.36, deep * 0.36]) lay([end, high - 0.12, out], [end - reach, high, out]);
  lay([end - reach, high, -deep * 0.38], [end - reach, high, deep * 0.38]);
}

/**
 * The case on the counter, towards who buys: posts, shelves, a lamp under its top. Its panes are so clear that they are left out.
 * @param {import('../builder/city-surface.js').CityFaces} faces
 * @param {import('./cart-forms.js').CartForm} form
 * @returns {{ shelves: object[], top: object[], behind: number }} Its shelves and its top as places for goods (`across`, `deep`, `up`), none if it has no
 *   case, and how far out the free counter behind it reaches.
 */
export function layCase(faces, form) {
  const { glass, long, deep, counter } = form,
    front = deep / 2 - 0.02;
  if (!glass) return { shelves: [], top: [], behind: front - 0.03 };
  const { high = 0.4, shelves = 1, across = [0, 1], deep: reach = deep - 0.06, lit = false } = glass,
    [left, right] = spanOf(long, across),
    rear = front - reach,
    head = counter + high;
  edges(faces, form);
  for (const u of [left + 0.01, right - 0.01]) for (const out of [rear + 0.01, front - 0.01]) faces.bar([u, counter, out], [u, head, out], 0.009); // prettier-ignore
  const levels = Array.from({ length: shelves }, (_, i) => counter + (high * i) / shelves);
  for (const v of levels.slice(1)) faces.slab([left, right], [v - 0.008, v], [rear, front], SIDE.all);
  faces.slab([left - 0.01, right + 0.01], [head, head + 0.022], [rear - 0.01, front + 0.01], SIDE.all);
  if (lit) {
    faces.use(SURFACE.lamp, WARM, 0);
    faces.slab([left + 0.04, right - 0.04], [head - 0.014, head - 0.002], [front - 0.06, front - 0.03], SIDE.all);
  }
  const place = up => ({ across: [left + 0.025, right - 0.025], deep: [rear + 0.02, front - 0.02], up });
  return { shelves: levels.map(place), top: [place(head + 0.022)], behind: rear - 0.03 };
}

/**
 * The grill: a pan of glowing coals under bars, and its flue.
 * @param {import('../builder/city-surface.js').CityFaces} faces
 * @param {import('./cart-forms.js').CartForm} form
 * @returns {{ smoke: number[], place: object } | null} Where smoke rises, and the bars as a place for goods; null if it has none.
 */
export function layGrill(faces, { grill, long, deep, counter }) {
  if (!grill) return null;
  const [left, right] = spanOf(long, grill.across),
    [rear, front] = [-deep / 2 + 0.06, deep / 2 - 0.2],
    up = counter + 0.11,
    walls = [[[left, right], [rear, rear + 0.03]], [[left, right], [front - 0.03, front]], [[left, left + 0.03], [rear, front]], [[right - 0.03, right], [rear, front]]]; // prettier-ignore
  faces.use(SURFACE.metal, DARK, 0.5);
  for (const [across, deeps] of walls) faces.slab(across, [counter, up], deeps, SIDE.all);
  faces.use(SURFACE.lamp, [0.9, 0.2, 0.05], 0.55);
  faces.slab([left + 0.03, right - 0.03], [counter + 0.03, counter + 0.05], [rear + 0.03, front - 0.03], SIDE.top);
  faces.use(SURFACE.metal, DARK, 0.6);
  for (let u = left + 0.05; u < right - 0.03; u += 0.035) faces.bar([u, up - 0.01, rear + 0.02], [u, up - 0.01, front - 0.02], 0.004);
  const place = { across: [left + 0.04, right - 0.04], deep: [rear + 0.12, front - 0.04], up: up - 0.006 };
  if (!grill.flue) return { smoke: [(left + right) / 2, up + 0.1, (rear + front) / 2], place };
  const [u, out] = [left + 0.1, rear + 0.08],
    pipe = grill.flue - up;
  steel(faces, 0.6);
  faces.turned([u, up - 0.04, out], [[0.055, 0], [0.055, pipe]], { sides: 14 }); // prettier-ignore
  for (const v of [pipe * 0.35, pipe * 0.7]) faces.turned([u, up + v, out], [[0.055, 0], [0.06, 0.004], [0.06, 0.03], [0.055, 0.034]], { sides: 14 }); // prettier-ignore
  faces.turned([u, grill.flue + 0.03, out], [[0.055, -0.01], [0.115, 0], [1e-3, 0.075]], { sides: 14 }); // prettier-ignore
  return { smoke: [u, grill.flue + 0.12, out], place };
}

/**
 * Its roof: flat or with a peak, the edge hanging down all round in stripes, posts under it.
 * @param {import('../builder/city-surface.js').CityFaces} faces
 * @param {import('./cart-forms.js').CartForm} form
 */
export function layRoof(faces, form) {
  const { roof, long, deep, counter } = form;
  if (!roof) return;
  const { high, over = 0.2, paint = 0xc6cacb, stripes = 0, second = 0xe9e4d6, hangs = 0, posts = false, peak = 0, arch = 0 } = roof,
    [x, z] = [long / 2 + over, deep / 2 + over],
    corners = [[-x, z], [x, z], [x, -z], [-x, -z]], // prettier-ignore
    cloth = stripes > 1;
  faces.use(SURFACE.paint, C(paint), 0.2);
  if (arch) layArch(faces, { x, z, high, arch, paint, second, stripes });
  else if (peak) {
    const tip = [0, high + peak, 0];
    corners.forEach(([u, out], i) => {
      const [next, far] = corners[(i + 1) % 4];
      faces.face([[u, high, out], [next, high, far], tip, tip]); // prettier-ignore
    });
    faces.slab([-x, x], [high - 0.02, high - 0.001], [-z, z], SIDE.bottom);
  } else faces.slab([-x, x], [high, high + 0.035], [-z, z], hangs ? SIDE.top + SIDE.bottom : SIDE.all);
  if (hangs)
    corners.forEach((from, side) => {
      const to = corners[(side + 1) % 4],
        wide = Math.hypot(to[0] - from[0], to[1] - from[1]),
        many = Math.max(1, Math.round((stripes * wide) / (x * 2))),
        lip = cloth ? Math.min(0.04, hangs * 0.2) : 0,
        at = (share, v) => [from[0] + (to[0] - from[0]) * share, v, from[1] + (to[1] - from[1]) * share],
        both = ([a, b, c, d]) => [[a, b, c, d], [b, a, d, c]].forEach(corner => faces.face(corner)); // prettier-ignore
      for (let i = 0; i < many; i++) {
        const [a, b] = [i / many, (i + 1) / many],
          foot = high - hangs + lip;
        faces.use(cloth ? SURFACE.cloth : SURFACE.paint, C(i % 2 ? second : paint), 0.2);
        both([at(a, foot), at(b, foot), at(a, high + 0.035), at(b, high + 0.035)]);
        // each stripe ends in a tongue
        if (lip) both([at(a + (b - a) * 0.24, foot - lip), at(b - (b - a) * 0.24, foot - lip), at(a, foot), at(b, foot)]);
      }
    });
  if (!posts) return;
  edges(faces, form);
  for (const u of [0.03 - long / 2, long / 2 - 0.03])
    for (const out of [0.03 - deep / 2, deep / 2 - 0.03]) faces.bar([u, counter, out], [u, high, out], 0.014);
}

// A cloth bent over hoops from end to end like a barrel's upper side, in stripes across, seen from above and from below.
function layArch(faces, { x, z, high, arch, paint, second, stripes }) {
  const PIECES = Math.max(10, stripes),
    at = (i, out, lift = 0) => {
      const angle = Math.PI * (1 - i / PIECES);
      return [Math.cos(angle) * x, high + 0.035 + lift + Math.sin(angle) * arch, out];
    };
  for (let i = 0; i < PIECES; i++) {
    faces.use(SURFACE.cloth, C(stripes > 1 && i % 2 ? second : paint), 0.2);
    faces.face([at(i, z), at(i + 1, z), at(i, -z), at(i + 1, -z)]);
    faces.face([at(i + 1, z, -0.004), at(i, z, -0.004), at(i + 1, -z, -0.004), at(i, -z, -0.004)]);
    // its two ends are closed with the same cloth, down to the eaves
    for (const [out, way] of [
      [z - 0.002, 1],
      [0.002 - z, -1],
    ]) {
      // prettier-ignore
      const [a, b] = way > 0 ? [i, i + 1] : [i + 1, i],
        foot = ([u]) => [u, high + 0.034, out],
        inside = point => [point[0], point[1], point[2] - way * 0.004];
      faces.face([foot(at(a)), foot(at(b)), at(a, out), at(b, out)]);
      faces.face([foot(at(b)), foot(at(a)), at(b, out), at(a, out)].map(inside));
    }
  }
}

/**
 * The walls of a closed wagon, with a hatch in the front one whose leaf is held up over who buys, and a lamp inside.
 * @param {import('../builder/city-surface.js').CityFaces} faces
 * @param {import('./cart-forms.js').CartForm} form
 */
export function layWagonWalls(faces, form) {
  const { walls, long, deep, counter } = form;
  if (!walls) return;
  const { high, hatch } = walls,
    [half, back] = [long / 2, deep / 2],
    [left, right] = spanOf(long, hatch),
    top = high - 0.46,
    thick = 0.05,
    front = [back - thick, back];
  skin(faces, form);
  faces.slab([-half, half], [counter, high], [-back, -back + thick], SIDE.all);
  for (const across of [[-half, -half + thick], [half - thick, half]]) faces.slab(across, [counter, high], [-back, back - thick], SIDE.all); // prettier-ignore
  faces.slab([-half, left], [counter, high], front, SIDE.all);
  faces.slab([right, half], [counter, high], front, SIDE.all);
  faces.slab([left, right], [top, high], front, SIDE.all);
  edges(faces, form);
  faces.slab([left, right], [top, top + 0.025], [back, back + 0.5], SIDE.all);
  for (const u of [left + 0.02, right - 0.02]) faces.bar([u, top - 0.3, back], [u, top, back + 0.44], 0.008);
  for (const across of [[left - 0.03, left], [right, right + 0.03]]) faces.slab(across, [counter, top], [back, back + 0.012], SIDE.all); // prettier-ignore
  faces.use(SURFACE.lamp, WARM, 0.2);
  // low enough to be seen from the street, behind the head of the hatch
  faces.slab([left + 0.12, right - 0.12], [top - 0.05, top - 0.02], [back - 0.3, back - 0.2], SIDE.all);
}
