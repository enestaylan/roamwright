/**
 * What serves the houses of a town and stands about them unseen: hydrants, cabinets of the light, the telephone and the traffic, small houses for a transformer with its warning, cages for the
 * bins, skips, posts for ash and cigarette ends. Kinds of `buildFitting`. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
 * import { layDanger } from 'roamwright/geometry/towns/service-things.js';
 *
 * const faces = new CityFaces(),
 *   at = { y: 0, z: 0, ax: 1, az: 0, pick: 0.4 };
 * buildFitting(faces, { ...at, kind: 'hydrant', x: 0, form: 'pillar' });
 * buildFitting(faces, { ...at, kind: 'cabinet', x: 2, size: [1.2, 0.4, 1.3], doors: 2, danger: true });
 * buildFitting(faces, { ...at, kind: 'transformer', x: 6 });
 * buildFitting(faces, { ...at, kind: 'binCage', x: 11, colour: 0x2f4a38 });
 * layDanger(faces, { v: 1.5, out: 1.27 }); // the plate alone, where one of your own needs it
 * ```
 *
 * @level part
 * @need a hydrant, a street cabinet, a transformer house with a warning plate, a cage for the bins, a skip, a post for ash
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { standTurned } from '../builder/city-frame.js';
import { layRound } from '../builder/city-round.js';
import { layPlate, softBox, softPad } from '../builder/city-soft.js';
import { GLOSS, SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { layPrint } from './printed-face.js';

const CABINET = [1.16, 0.4, 1.2];

/**
 * Outside dimensions of a street cabinet, including its slab and lid.
 * @param {object} [item] A cabinet as `buildFitting` takes it.
 * @param {number[]} [item.size] Width, depth and height of its body in metres.
 * @returns {{ wide: number, deep: number, high: number }}
 */
export function cabinetSize({ size: [wide, deep, high] = CABINET } = {}) {
  return { wide: wide + 0.1, deep: deep + 0.1, high: high + 0.145 };
}

// sRGB, of what the things here are made of beside the colour each is given
const TINTS = {
  warning: 0xf2c21c, // the triangle on a plate that warns of electricity
  cartons: [0xa98558, 0xb59266, 0x8f6e47],
  sacks: [0x23262a, 0x2c3f5c, 0x1f2224],
  plinth: 0x3b403b, // of a cabinet
  label: 0xe9e7df,
  stickers: [0xd9d3c4, 0x9fb4c4, 0xd8c27a],
  roofSlab: 0xa7a59d,
  doorFrame: 0x54585a,
  board: 0xf0eee6,
  lids: 0x23272a,
  sand: 0x8b8171,
  ends: 0xd9d3c4, // of cigarettes
};
const DARK = C(0x2a2d2e),
  SLAB = C(0x8f8d86),
  STEEL = C(0xa4a8a9),
  YELLOW = 0xe9b81a,
  BLACK = 0x17181a;

const pipe = (faces, from, to, thick, sides = 8) => {
  const way = to.map((n, i) => n - from[i]);
  layRound(faces, from, way, [[thick, 0], [thick, Math.hypot(...way)]], sides); // prettier-ignore
};

/**
 * Lays the plate that warns of electricity: a yellow triangle with a black rim and a flash in it, on a white or a yellow board, with words under it if there are any.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces Its frame set.
 * @param {object} o
 * @param {number} [o.u=0] @param {number} o.v Its middle, metres. @param {number} o.out How far out it lies.
 * @param {number} [o.size=0.22] Its breadth, metres. @param {string} [o.words='DANGER'] Capitals; an empty text for none. @param {number} [o.board=0xe9b81a] Its board, sRGB.
 */
export function layDanger(faces, { u = 0, v, out, size = 0.22, words = 'DANGER', board = YELLOW }) {
  const tall = size * (words ? 1.2 : 1),
    lift = words ? 0.26 : 0.1,
    // shares of the board, whose breadth and height differ
    y = share => lift + share * (0.84 / (words ? 1.2 : 1)) * 0.92,
    flash = [[[0.54, 0.7], [0.4, 0.4], [0.5, 0.4]], [[0.5, 0.44], [0.6, 0.44], [0.45, 0.12]]]; // prettier-ignore
  layPrint(
    faces,
    {
      ground: board,
      shapes: [
        { points: [[0.07, y(0)], [0.93, y(0)], [0.5, y(0.98)]], colour: BLACK }, // prettier-ignore
        { points: [[0.17, y(0.06)], [0.83, y(0.06)], [0.5, y(0.84)]], colour: TINTS.warning, over: 1 }, // prettier-ignore
        ...flash.map(points => ({ points: points.map(([x, share]) => [x, y(share)]), colour: BLACK, over: 2 })),
      ],
      words: words ? [{ text: words, at: 0.07, high: size * 0.14, colour: BLACK }] : [],
    },
    { wide: size, high: tall, at: (x, up) => [u + x, v - tall / 2 + up, out], wear: 0.3 },
  );
}

// Louvres one over another in the face that looks out, as slats that shed the rain.
function layLouvres(faces, [u0, u1], [v0, v1], out, colour) {
  faces.use(SURFACE.metal, DARK, 0.7);
  faces.panel(u0, v0, u1, v1, out + 0.004);
  faces.use(SURFACE.metal, colour, 0.55);
  const count = Math.max(2, Math.round((v1 - v0) / 0.055)),
    step = (v1 - v0) / count;
  for (let i = 0; i < count; i++) {
    const v = v0 + i * step;
    faces.face([[u0, v + step * 0.15, out + 0.016], [u1, v + step * 0.15, out + 0.016], [u0, v + step * 0.86, out + 0.007], [u1, v + step * 0.86, out + 0.007]]); // prettier-ignore
  }
}

// Doors in the front of a box, each a sheet that stands proud with its hinges, a lock and louvres low or high.
function layDoors(faces, { wide, foot, head, out, doors, colour, louvres = 'high', plain = false }) {
  const each = (wide - 0.05) / doors;
  for (let i = 0; i < doors; i++) {
    const middle = (i - (doors - 1) / 2) * each,
      [u0, u1] = [middle - each / 2 + 0.008, middle + each / 2 - 0.008],
      hinge = i % 2 === 0 ? u0 : u1,
      lock = i % 2 === 0 ? u1 - 0.055 : u0 + 0.055,
      tall = head - foot;
    faces.use(SURFACE.metal, colour, 0.55);
    softPad(faces, { u: middle, v: (foot + head) / 2, out, wide: u1 - u0, high: tall, round: 0.018, steps: plain ? 1 : 2 });
    if (louvres && !plain) {
      const up = louvres === 'high' ? head - 0.08 - tall * 0.16 : foot + 0.08;
      layLouvres(faces, [u0 + 0.07, u1 - 0.07], [up, up + tall * 0.16], out + 0.012, colour);
    }
    for (const share of plain ? [] : [0.15, 0.85])
      pipe(faces, [hinge, foot + tall * share - 0.04, out + 0.014], [hinge, foot + tall * share + 0.04, out + 0.014], 0.009, 7);
    faces.use(SURFACE.metal, DARK, 0.4);
    const at = foot + tall * 0.52;
    layRound(faces, [lock, at, out + 0.012], [0, 0, 1], [[0.022, 0], [0.022, 0.008], [0.001, 0.01]], 12); // prettier-ignore
    faces.slab([lock - 0.009, lock + 0.009], [at - 0.075, at + 0.02], [out + 0.02, out + 0.032], SIDE.all);
  }
}

const HYDRANTS = {
  // a pillar with a bonnet, two mouths at its sides and a larger one before, their caps on chains
  pillar(faces, { colour, cap, plain }) {
    const sides = plain ? 9 : 20,
      few = plain ? 7 : 14;
    faces.use(SURFACE.paint, C(colour), 0.45);
    faces.turned([0, 0, 0], [[0.165, 0], [0.165, 0.035], [0.15, 0.05], [0.108, 0.06], [0.1, 0.09], [0.098, 0.5], [0.106, 0.52], [0.13, 0.525], [0.13, 0.565], [0.112, 0.575]], { sides }); // prettier-ignore
    for (let i = 0; i < (plain ? 0 : 8); i++) {
      const angle = (i / 8) * Math.PI * 2 + 0.2,
        at = r => [Math.sin(angle) * r, Math.cos(angle) * r];
      faces.turned([at(0.135)[0], 0.035, at(0.135)[1]], [[0.013, 0], [0.013, 0.018], [0.001, 0.02]], { sides: 6 }); // prettier-ignore
      faces.turned([at(0.118)[0], 0.565, at(0.118)[1]], [[0.01, 0], [0.01, 0.014], [0.001, 0.016]], { sides: 6 }); // prettier-ignore
    }
    faces.turned([0, 0.575, 0], [[0.112, 0], [0.108, 0.05], [0.084, 0.105], [0.04, 0.135], [0.024, 0.14], [0.024, 0.175], [0.001, 0.178]], { sides }); // prettier-ignore
    const mouth = (way, thick, v) => {
      faces.use(SURFACE.paint, C(colour), 0.45);
      const from = way.map((n, i) => n * 0.085 + (i === 1 ? v : 0));
      layRound(faces, from, way, [[thick * 1.12, 0], [thick * 1.12, 0.04], [thick, 0.045], [thick, 0.075]], few); // prettier-ignore
      faces.use(SURFACE.paint, C(cap), 0.4);
      const end = way.map((n, i) => n * 0.155 + (i === 1 ? v : 0));
      layRound(faces, end, way, [[thick * 1.2, 0], [thick * 1.2, 0.03], [thick * 0.9, 0.042], [0.016, 0.044], [0.016, 0.062], [0.001, 0.063]], few); // prettier-ignore
    };
    mouth([1, 0, 0], 0.042, 0.4);
    mouth([-1, 0, 0], 0.042, 0.4);
    mouth([0, 0, 1], 0.058, 0.36);
  },
  // two short pipes side by side out of one foot, as are set in a wall's lee for the brigade to couple to
  pair(faces, { colour, cap }) {
    faces.use(SURFACE.paint, C(colour), 0.45);
    softBox(faces, { wide: 0.5, deep: 0.16, from: 0.32, to: 0.46, round: 0.05, under: true });
    faces.turned([0, 0, 0], [[0.12, 0], [0.12, 0.025], [0.055, 0.035], [0.055, 0.33]], { sides: 16 }); // prettier-ignore
    for (const u of [-0.15, 0.15]) {
      layRound(faces, [u, 0.4, 0.06], [0, -0.25, 1], [[0.04, 0], [0.04, 0.11]], 12); // prettier-ignore
      faces.use(SURFACE.paint, C(cap), 0.4);
      layRound(faces, [u, 0.374, 0.164], [0, -0.25, 1], [[0.05, 0], [0.05, 0.03], [0.02, 0.036], [0.001, 0.037]], 12); // prettier-ignore
      faces.use(SURFACE.paint, C(colour), 0.45);
    }
  },
};

// Sacks and cartons in a heap over so much ground, their tops between two heights.
function layWaste(faces, { count, long, deep, from, to, random }) {
  for (let i = 0; i < count; i++) {
    const [u, out] = [(random() - 0.5) * long, (random() - 0.5) * deep],
      up = from + (to - from) * random();
    if (random() < 0.4) {
      faces.use(SURFACE.paint, C(TINTS.cartons[i % 3]), 0.6);
      standTurned(faces, { u, v: up - 0.2, out, turn: random() * 3 }, () => faces.slab([-0.22, 0.22], [0, 0.32], [-0.15, 0.15], SIDE.all));
    } else {
      faces.use(SURFACE.paint, C(TINTS.sacks[i % 3]), 0.25);
      const r = 0.2 + 0.07 * random();
      faces.turned(
        [u, up - 0.22, out],
        [
          [r * 0.8, 0],
          [r, r * 0.6],
          [r * 0.85, r * 1.2],
          [r * 0.2, r * 1.6],
          [r * 0.28, r * 1.85],
          [0.001, r * 1.8],
        ],
        { sides: 10 },
      );
    }
  }
}

/** Their makers by name, each told `faces`, its frame set, and the row it was asked for by. */
export const SERVICE_THINGS = Object.freeze({
  /** A hydrant of `form` `pillar` or `pair`, `colour` and its caps' `cap`, sRGB; `plain` with fewer faces, for one of a whole city's. */
  hydrant(faces, { pick = 0, form = 'pillar', colour = pick < 0.85 ? 0xa3251c : 0xc89a3a, cap = colour, plain = false }) {
    const build = HYDRANTS[form];
    if (!build) throw new RangeError(`No hydrant "${form}". It is one of ${Object.keys(HYDRANTS).join(', ')}.`);
    build(faces, { colour, cap, plain });
  },
  /**
   * A cabinet on its slab: `size` `[wide, deep, high]`, how many `doors`, `colour`; `danger` puts the warning of electricity on its first door, `label` a small plate with those capitals on its last;
   * `stickers` how many leaflets people have stuck on it; `plain` with fewer faces, for one of a whole city's.
   */
  cabinet(faces, { pick = 0, size = CABINET, doors = 2, colour = pick < 0.5 ? 0x5d6a5c : 0x9b9d97, danger = false, label = '', stickers = 1, plain = false }) {
    const [wide, deep, high] = size, outside = cabinetSize({ size }), paint = C(colour),
      steps = plain ? 1 : 3,
      random = mulberry32(Math.floor(pick * 9973) + 3);
    faces.use(SURFACE.concrete, SLAB, 0.7);
    softBox(faces, { wide: outside.wide, deep: outside.deep, to: 0.09, round: 0.03, steps });
    faces.use(SURFACE.metal, C(TINTS.plinth), 0.6);
    softBox(faces, { wide: wide - 0.03, deep: deep - 0.03, from: 0.08, to: 0.17, round: 0.01, steps: 1 });
    faces.use(SURFACE.metal, paint, 0.6);
    softBox(faces, { wide, deep, from: 0.16, to: 0.1 + high, round: 0.022, under: !plain, steps });
    // a lid that sheds the rain forward
    softBox(faces, { wide: wide + 0.05, deep: deep + 0.06, from: 0.1 + high, to: outside.high, out: 0.005, round: 0.025, under: !plain, steps });
    layDoors(faces, { wide, foot: 0.2, head: 0.07 + high, out: deep / 2, doors, colour: paint, plain });
    const each = (wide - 0.05) / doors,
      front = deep / 2 + 0.0145;
    if (danger) layDanger(faces, { u: (-(doors - 1) / 2) * each, v: 0.1 + high * 0.66, out: front, size: Math.min(0.2, each * 0.5) });
    if (label)
      layPrint(faces, { ground: TINTS.label, words: [{ text: label, at: 0.28, high: 0.045 }] }, { wide: 0.2, high: 0.09, at: (x, y) => [((doors - 1) / 2) * each + x, 0.1 + high * 0.62 + y, front], wear: 0.3 });
    // what people stick on it, torn off again by half
    for (let i = 0; i < stickers * !plain; i++) {
      const [u, v] = [(random() - 0.5) * wide * 0.7, 0.4 + random() * high * 0.35],
        [w, h] = [0.07 + 0.07 * random(), 0.08 + 0.06 * random()];
      faces.use(SURFACE.paint, C(TINTS.stickers[Math.floor(random() * 3)]), 0.7);
      standTurned(faces, { u, v, out: front + 0.001 }, () => layPlate(faces, [[-w / 2, 0, 0], [w / 2, 0.01, 0], [w / 2 - 0.02, h, 0], [0, h * 0.86, 0], [-w / 2, h * 0.95, 0]])); // prettier-ignore
    }
  },
  /**
   * A small house for a transformer: `size` `[wide, deep, high]`, rendered in `colour`, steel `doors` in `leaf`, louvres for its heat at both ends, the plate that warns, a flat roof that stands over; `label` on a
   * plate over its doors.
   */
  transformer(faces, { size: [wide, deep, high] = [3.4, 2.5, 2.5], colour = 0xcfc9ba, leaf = 0x6f7a72, doors = 2, label = '' }) {
    faces.use(SURFACE.concrete, SLAB, 0.7);
    softBox(faces, { wide: wide + 0.5, deep: deep + 0.5, to: 0.1, round: 0.05 });
    faces.use(SURFACE.render, C(colour), 0.55, 40);
    softBox(faces, { wide, deep, from: 0.09, to: high, round: 0.03 });
    faces.use(SURFACE.concrete, C(TINTS.roofSlab), 0.6);
    softBox(faces, { wide: wide + 0.3, deep: deep + 0.3, from: high - 0.01, to: high + 0.15, round: 0.03, under: true });
    faces.use(SURFACE.metal, C(TINTS.doorFrame), 0.5);
    const [span, head] = [Math.min(wide - 0.5, doors * 0.85), Math.min(2.2, high - 0.22)];
    softBox(faces, { wide: span + 0.09, deep: 0.05, from: 0.1, to: head + 0.045, out: deep / 2, round: 0.01 });
    layDoors(faces, { wide: span + 0.05, foot: 0.14, head, out: deep / 2 + 0.026, doors, colour: C(leaf), louvres: 'low' });
    layDanger(faces, { u: (-(doors - 1) / 2) * (span / doors), v: 1.55, out: deep / 2 + 0.041, size: 0.3 });
    if (label) {
      const long = Math.min(wide - 0.4, 0.1 * label.length + 0.1);
      layPrint(faces, { ground: TINTS.board, words: [{ text: label, at: 0.28, high: 0.075 }] }, { wide: long, high: 0.16, at: (x, y) => [x, high - 0.2 + y, deep / 2 + 0.008], wear: 0.3 });
    }
    for (const turn of [Math.PI / 2, -Math.PI / 2, Math.PI])
      standTurned(faces, { turn }, () => layLouvres(faces, [-0.42, 0.42], [high - 0.95, high - 0.4], (turn === Math.PI ? deep : wide) / 2 + 0.004, C(leaf)));
    // an earthing strap down one corner
    faces.use(SURFACE.metal, STEEL, 0.4);
    faces.slab([wide / 2 - 0.16, wide / 2 - 0.13], [0.1, 0.9], [deep / 2, deep / 2 + 0.006], SIDE.all);
  },
  /** A cage of steel posts and mesh round the bins of a house: `size` `[wide, deep, high]`, `colour`, `gate` whether its front has two leaves, one ajar; `skirt` how high sheets close it below, metres, `sacks` how many lie in it. */
  binCage(faces, { size: [wide, deep, high] = [3, 1.5, 1.7], colour = 0x2c4a3a, gate = true, skirt = 0, sacks = 5, pick = 0 }) {
    const paint = C(colour),
      ajar = 0.35 + 0.5 * pick,
      pane = (from, to) => {
        // one field: a frame of tubes with wires both ways
        const [a, b] = [from, to],
          long = Math.hypot(b[0] - a[0], b[1] - a[1]),
          at = (share, v) => [a[0] + (b[0] - a[0]) * share, v, a[1] + (b[1] - a[1]) * share];
        faces.use(SURFACE.metal, paint, 0.5, GLOSS);
        for (const share of [0, 1]) pipe(faces, at(share, 0.02), at(share, high), 0.022, 8);
        for (const v of [0.12, high - 0.02]) pipe(faces, at(0, v), at(1, v), 0.018, 7);
        if (skirt) {
          pipe(faces, at(0, skirt), at(1, skirt), 0.018, 7);
          // sheets below, seen from both sides
          for (const [p, q] of [[0, 1], [1, 0]]) faces.face([at(p, 0.05), at(q, 0.05), at(p, skirt), at(q, skirt)]); // prettier-ignore
        }
        faces.use(SURFACE.metal, paint, 0.6);
        const [columns, rows] = [Math.round(long / 0.075), Math.round((high - 0.14) / 0.15)];
        for (let i = 1; i < columns; i++) faces.bar(at(i / columns, 0.12), at(i / columns, high - 0.02), 0.0026);
        for (let i = 1; i < rows; i++) faces.bar(at(0, 0.12 + ((high - 0.14) * i) / rows), at(1, 0.12 + ((high - 0.14) * i) / rows), 0.0026);
      },
      [half, back] = [wide / 2, deep / 2],
      middle = wide > 2.2 ? [0] : [];
    faces.use(SURFACE.concrete, SLAB, 0.75);
    softBox(faces, { wide: wide + 0.2, deep: deep + 0.2, to: 0.03, round: 0.04 });
    if (sacks) layWaste(faces, { count: sacks, long: wide * 0.7, deep: deep * 0.5, from: 0.24, to: 0.24 + Math.max(0.1, skirt * 0.7), random: mulberry32(Math.floor(pick * 9973) + 53) });
    const stops = [-half, ...middle, half];
    stops.slice(1).forEach((u, i) => pane([stops[i], -back], [u, -back]));
    pane([-half, -back], [-half, back]);
    pane([half, back], [half, -back]);
    if (!gate) return;
    pane([-half, back], [0, back]);
    pane([half, back], [half - Math.cos(ajar) * half, back + Math.sin(ajar) * half]);
  },
  /** A skip for rubble or for a house's waste, open or under two lids: `size` `[long, deep, high]`, `colour`, `full` 0 to 1 with sacks and cartons. */
  skip(faces, { size: [long, deep, high] = [2.6, 1.5, 1.25], colour = 0x2f5f4a, lids = false, full = 0.7, pick = 0 }) {
    const random = mulberry32(Math.floor(pick * 9973) + 31),
      [half, back] = [long / 2, deep / 2],
      foot = 0.12,
      narrow = 0.72,
      rim = [[1, 1], [1, -1], [-1, -1], [-1, 1]], // prettier-ignore
      at = ([su, so], v, inset = 0) => {
        const share = narrow + (1 - narrow) * ((v - foot) / (high - foot));
        return [su * (half * share - inset), v, so * (back - inset)];
      };
    faces.use(SURFACE.metal, C(colour), 0.85);
    rim.forEach((from, i) => {
      const to = rim[(i + 1) % 4];
      faces.face([at(from, foot), at(to, foot), at(from, high), at(to, high)]);
      faces.face([at(to, foot, 0.012), at(from, foot, 0.012), at(to, high, 0.012), at(from, high, 0.012)]);
      pipe(faces, at(from, high), at(to, high), 0.035, 9);
      pipe(faces, at(from, foot), at(from, high), 0.02, 7);
      // ribs in its long sides
      if (i % 2) for (const share of [0.25, 0.5, 0.75]) {
        const mid = v => at(from, v).map((n, axis) => n + (at(to, v)[axis] - n) * share);
        pipe(faces, mid(foot + 0.02), mid(high), 0.022, 6);
      }
    });
    layPlate(faces, rim.map(corner => at(corner, foot + 0.01, 0.012)));
    faces.use(SURFACE.metal, DARK, 0.7);
    for (const u of [-half * 0.5, half * 0.5]) pipe(faces, [u, 0.06, -back * 0.9], [u, 0.06, back * 0.9], 0.06, 10);
    for (const su of [-1, 1]) for (const so of [-1, 1]) pipe(faces, [su * half * 0.9, high * 0.72, so * back], [su * half * 0.9, high * 0.72, so * (back + 0.12)], 0.04, 10);
    if (lids) {
      faces.use(SURFACE.paint, C(TINTS.lids), 0.5);
      for (const u of [-half / 2, half / 2]) standTurned(faces, { u }, () => softBox(faces, { wide: half - 0.03, deep: deep + 0.06, from: high + 0.02, to: high + 0.075, round: 0.05, under: true }));
      return;
    }
    layWaste(faces, { count: Math.round(full * 16), long: long * 0.74, deep: deep * 0.66, from: foot + full * (high - foot) * 0.55, to: foot + full * (high - foot) * 0.95, random });
  },
  /** A post for ash and cigarette ends, `high` metres, with a pan of sand or a slot in its head; `colour`. */
  ashPost(faces, { high = 0.98, colour = 0x8d9092 }) {
    faces.use(SURFACE.steel, C(colour), 0.45);
    faces.turned([0, 0, 0], [[0.15, 0], [0.15, 0.012], [0.05, 0.022], [0.042, 0.05], [0.042, high - 0.3], [0.075, high - 0.28], [0.078, high - 0.02], [0.07, high], [0.062, high], [0.058, high - 0.02]], { sides: 18 });
    faces.use(SURFACE.soil, C(TINTS.sand), 0.5);
    faces.turned([0, high - 0.022, 0], [[0.059, 0], [0.001, 0.006]], { sides: 12 });
    faces.use(SURFACE.paint, C(TINTS.ends), 0.3);
    for (const [u, out, turn] of [[0.02, 0.01, 0.4], [-0.02, 0.02, 2.1], [0, -0.025, 1.2]]) pipe(faces, [u, high - 0.02, out], [u + Math.cos(turn) * 0.012, high + 0.012, out + Math.sin(turn) * 0.012], 0.0038, 5);
  },
}); // prettier-ignore
