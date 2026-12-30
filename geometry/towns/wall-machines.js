/**
 * Machines that stand at a wall or in a row out of doors and serve whoever comes by: one that gives cash, one that sells cans and snacks behind glass, lockers that parcels are left in, a post that
 * charges cars, a box books are given back through. Kinds of `buildFitting`; their backs are at the frame's origin, so that a row with its place on a wall and its way out of it stands them there.
 * Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
 * import { layScreen } from 'roamwright/geometry/towns/wall-machines.js';
 *
 * const faces = new CityFaces(),
 *   at = { y: 0, z: 0, ax: 1, az: 0, pick: 0.4 };
 * buildFitting(faces, { ...at, kind: 'cashMachine', x: 0, name: 'ATM', colour: 0x1f5fa8 });
 * buildFitting(faces, { ...at, kind: 'vendingMachine', x: 2, sells: 'cans' });
 * buildFitting(faces, { ...at, kind: 'parcelLockers', x: 5, columns: 6 });
 * buildFitting(faces, { ...at, kind: 'returnBox', x: 8, name: 'BOOK RETURN' });
 * layScreen(faces, { v: 1.4, out: 0.6, wide: 0.4, high: 0.3 }); // a screen on a machine of your own
 * ```
 *
 * @level part
 * @need a cash machine, a vending machine, parcel lockers, a charging post for cars, a box for returned books
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { standTurned } from '../builder/city-frame.js';
import { layRound } from '../builder/city-round.js';
import { softBox, softPad } from '../builder/city-soft.js';
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { layGoods } from './cart-goods.js';
import { layPrint } from './printed-face.js';

// sRGB, of what the machines here are made of beside the colour each is given
const TINTS = {
  keys: 0xd3d6d7,
  answers: [0xb3262b, 0xd9a92a, 0x2f8a4a, 0x8d9294], // the last row of keys: cancel, correct, enter and a plain one
  cards: [0x25508a, 0xb8452f, 0x2f7a55],
  cardStrip: 0xe6e8e8,
  inside: 0xe4e6e6,
  shelves: 0x9ea3a5,
  prices: 0xf4f3ee,
  bags: [0xc23a2a, 0xe0a326, 0x2f6fa8, 0x3f8a4a, 0xd9d3c0, 0x7a3d8a, 0xe07a2a],
  labels: 0xf6f1e2,
  buttons: 0xc9cccd,
  footing: 0x8f8d86,
  letters: 0xf4f2ea,
  cable: 0x15171a,
};
const DARK = C(0x1d2023),
  STEEL = C(0xb2b6b8),
  WHITE = 0xe9eaea,
  SCREEN = [0.16, 0.34, 0.52];

const pipe = (faces, from, to, thick, sides = 8) => {
  const way = to.map((n, i) => n - from[i]);
  layRound(faces, from, way, [[thick, 0], [thick, Math.hypot(...way)]], sides); // prettier-ignore
};

/**
 * Lays a lit screen in its dark frame on a machine or a wall.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces Its frame set.
 * @param {object} o
 * @param {number} [o.u=0] @param {number} o.v Its middle, metres. @param {number} o.out What it lies on.
 * @param {number} o.wide @param {number} o.high Of its frame, metres. @param {number} [o.lean=0] How much further back its head is.
 * @param {number[]} [o.glow] Its light, linear red, green and blue.
 */
export function layScreen(faces, { u = 0, v, out, wide, high, lean = 0, glow = SCREEN }) {
  faces.use(SURFACE.metal, DARK, 0.25);
  softPad(faces, { u, v, out, wide, high, thick: 0.012, lean });
  faces.use(SURFACE.lamp, glow, 0);
  softPad(faces, {
    u,
    v,
    out: out + 0.0115 - lean * 0.09,
    wide: wide - 0.05,
    high: high * 0.82,
    thick: 0.003,
    lean: lean * 0.82,
    round: 0.006,
  });
}

const writing = (faces, text, { u = 0, v, out, wide, high, letter, ground, ink }) => {
  layPrint(
    faces,
    { ground, words: [{ text, at: 0.5 - letter / high / 2, high: letter, colour: ink }] },
    { wide, high, at: (x, y) => [u + x, v - high / 2 + y, out], wear: 0.15 },
  );
};

// The keys of a cash machine on its shelf, whose `t` runs from the back to the front.
function layKeys(faces, shelf) {
  for (let i = 0; i < 4; i++)
    for (let k = 0; k < 4; k++) {
      const [u, v, out] = shelf((i - 1.5) * 0.042 - 0.02, 0.22 + k * 0.2);
      faces.use(SURFACE.metal, i === 3 ? C(TINTS.answers[k]) : C(TINTS.keys), 0.2);
      faces.slab([u - 0.016, u + 0.016], [v, v + 0.011], [out - 0.012, out + 0.012], SIDE.all - SIDE.bottom);
    }
}

// The front of a cash machine let into a wall: a round-edged frame, the name over a dark hollow with the screen and the keys, a strip that tells which cards it takes.
function layLetIn(faces, { wide, deep, high, foot, colour, trim, name }) {
  const top = foot + high,
    [low, head] = [foot + high * 0.28, top - high * 0.32],
    side = wide * 0.13,
    inner = wide / 2 - side;
  faces.use(SURFACE.paint, C(trim), 0.35);
  for (const s of [-1, 1])
    softBox(faces, { wide: side, deep, from: foot, to: top, u: s * (inner + side / 2), out: deep / 2, round: 0.022, under: true });
  for (const [from, to] of [[foot + 0.006, low], [head, top - 0.006]]) softBox(faces, { wide: inner * 2 + 0.05, deep: deep - 0.003, from, to, out: (deep - 0.003) / 2, round: 0.004, under: true }); // prettier-ignore
  writing(faces, name, {
    v: top - high * 0.16,
    out: deep + 0.003,
    wide: wide * 0.72,
    high: high * 0.17,
    letter: high * 0.09,
    ground: colour,
    ink: 0xffffff,
  });
  faces.use(SURFACE.metal, DARK, 0.4);
  faces.panel(-inner, low - 0.01, inner, head + 0.01, 0.06); // before whatever courses the wall has
  layScreen(faces, { v: head - (head - low) * 0.36, out: 0.085, wide: inner * 1.7, high: (head - low) * 0.58, lean: 0.03 });
  faces.use(SURFACE.metal, STEEL, 0.35);
  const shelf = (u, t) => [u, low + 0.012 + 0.06 * (1 - t), 0.055 + (deep - 0.065) * t];
  faces.face([shelf(-inner, 1), shelf(inner, 1), shelf(-inner, 0), shelf(inner, 0)]);
  layKeys(faces, shelf);
  layPrint(
    faces,
    {
      ground: TINTS.cardStrip,
      shapes: TINTS.cards.map((tint, i) => ({
        points: [
          [0.09 + i * 0.3, 0.2],
          [0.31 + i * 0.3, 0.2],
          [0.31 + i * 0.3, 0.8],
          [0.09 + i * 0.3, 0.8],
        ],
        colour: tint,
      })),
    },
    { wide: wide * 0.68, high: high * 0.09, at: (x, y) => [x, foot + high * 0.13 + y, deep + 0.003], wear: 0.15 },
  );
}

/** Their makers by name, each told `faces`, its frame set at the foot of the wall, and the row it was asked for by. */
export const WALL_MACHINES = Object.freeze({
  /**
   * One that gives cash: a leaning screen with keys under it, slots for the card and the notes, a head with its `name`, a lamp over it. `size` `[wide, deep, high]`: as deep as told where it stands by
   * itself; `colour` its surround, `trim` its body. `letIn` shows but its front, let into a wall, `letIn` metres above the ground, and `size` is then of that front.
   */
  cashMachine(faces, { letIn = 0, size: [wide, deep, high] = letIn ? [0.72, 0.17, 1.26] : [0.95, 0.75, 2.15], colour = 0x1f5fa8, trim = WHITE, name = 'ATM' }) {
    if (letIn) return void layLetIn(faces, { wide, deep, high, foot: letIn, colour, trim, name });
    const face = deep - 0.05,
      place = { out: deep / 2 };
    faces.use(SURFACE.paint, C(trim), 0.35);
    softBox(faces, { wide, deep, to: 0.86, ...place, round: 0.05 });
    // cheeks at both sides keep others from looking on
    for (const s of [-1, 1]) softBox(faces, { wide: 0.1, deep, from: 0.84, to: high - 0.34, u: s * (wide / 2 - 0.05), ...place, round: 0.03 });
    softBox(faces, { wide: wide - 0.18, deep: Math.max(0.03, deep - 0.26), from: 0.84, to: high - 0.34, out: Math.max(0.03, deep - 0.26) / 2, round: 0.005 });
    faces.use(SURFACE.paint, C(colour), 0.3);
    softBox(faces, { wide: wide + 0.05, deep: deep + 0.08, from: high - 0.36, to: high, out: (deep + 0.08) / 2, round: 0.05, under: true });
    softBox(faces, { wide: wide + 0.012, deep: deep + 0.012, to: 0.14, out: deep / 2 + 0.002, round: 0.05 });
    writing(faces, name, { v: high - 0.18, out: deep + 0.083, wide: wide * 0.8, high: 0.22, letter: 0.13, ground: colour, ink: 0xffffff });
    faces.use(SURFACE.lamp, [1, 0.96, 0.86], 0);
    faces.slab([-wide * 0.3, wide * 0.3], [high - 0.372, high - 0.362], [deep - 0.12, deep - 0.05], SIDE.all);
    // the screen leans back over a shelf with the keys
    const back = Math.max(0.03, deep - 0.26);
    layScreen(faces, { v: 1.36, out: back + 0.055, wide: wide * 0.58, high: 0.4, lean: 0.05 });
    faces.use(SURFACE.metal, STEEL, 0.35);
    const shelf = (u, t) => [u, 0.868 + 0.09 * (1 - t), back + 0.02 + (face - back - 0.05) * t];
    faces.face([shelf(-wide * 0.38, 1), shelf(wide * 0.38, 1), shelf(-wide * 0.38, 0), shelf(wide * 0.38, 0)]); // prettier-ignore
    layKeys(faces, shelf);
    faces.use(SURFACE.lamp, [0.2, 0.75, 0.35], 0);
    softPad(faces, { u: wide * 0.36, v: 1.28, out: back + 0.03, wide: 0.075, high: 0.04, thick: 0.012, round: 0.01 });
    faces.use(SURFACE.metal, DARK, 0.2);
    softPad(faces, { v: 1.085, out: back + 0.03, wide: wide * 0.4, high: 0.045, thick: 0.012, round: 0.012 });
    layRound(faces, [0, high - 0.42, back + 0.01], [0, 0, 1], [[0.018, 0], [0.016, 0.02], [0.001, 0.024]], 10); // prettier-ignore
  },
  /** One that sells `sells` `cans`, `bottles` or `snacks` behind glass, lit from within: a column with its keys and the slot for coins, a flap below. `size`, `colour`, `name` on its head. */
  vendingMachine(faces, { size: [wide, deep, high] = [0.92, 0.82, 1.83], colour = 0x23272b, sells = 'snacks', name = 'SNACKS', ink = 0xffffff, pick = 0 }) {
    const random = mulberry32(Math.floor(pick * 9973) + 41),
      half = wide / 2,
      wall = 0.045,
      [left, right] = [-half + wall, half - 0.24],
      [foot, head] = [0.42, high - 0.2],
      inner = deep - 0.34;
    faces.use(SURFACE.paint, C(colour), 0.3);
    // a box open to the front: its sheets, then what frames the glass
    softBox(faces, { wide, deep: deep - 0.3, to: high, out: (deep - 0.3) / 2, round: 0.02, under: true });
    for (const [a, b] of [[-half, left], [right, half]]) softBox(faces, { wide: b - a, deep: 0.32, from: 0.06, to: high, u: (a + b) / 2, out: deep - 0.16, round: 0.012, under: true }); // prettier-ignore
    softBox(faces, { wide: right - left + 0.01, deep: 0.318, from: 0.06, to: foot, u: (left + right) / 2, out: deep - 0.16, round: 0.006, under: true });
    softBox(faces, { wide: right - left + 0.01, deep: 0.318, from: head, to: high - 0.002, u: (left + right) / 2, out: deep - 0.16, round: 0.006, under: true });
    faces.use(SURFACE.paint, C(TINTS.inside), 0.1);
    faces.panel(left, foot, right, head, inner + 0.045);
    faces.use(SURFACE.lamp, [0.92, 0.96, 1], 0);
    faces.slab([left + 0.01, left + 0.025], [foot + 0.02, head - 0.02], [deep - 0.05, deep - 0.035], SIDE.all);
    const shelves = 5,
      rise = (head - foot) / shelves;
    for (let i = 0; i < shelves; i++) {
      const up = foot + i * rise + 0.012;
      faces.use(SURFACE.metal, C(TINTS.shelves), 0.2);
      faces.slab([left, right], [up - 0.012, up], [inner + 0.05, deep - 0.09], SIDE.all);
      faces.use(SURFACE.paint, C(TINTS.prices), 0);
      faces.slab([left, right], [up - 0.018, up + 0.012], [deep - 0.09, deep - 0.084], SIDE.front);
      const shelf = { across: [left + 0.01, right - 0.01], deep: [inner + 0.08, deep - 0.1], up, random };
      if (sells !== 'snacks') {
        layGoods(faces, { what: sells, ...shelf, plain: true });
        continue;
      }
      // bags and bars, one before the other on their coils
      const count = i < 2 ? 7 : 5,
        each = (right - left) / count;
      for (let k = 0; k < count; k++) {
        const [w, h] = [each * 0.78, i < 2 ? rise * 0.46 : rise * 0.72],
          u = left + (k + 0.5) * each,
          paint = C(TINTS.bags[Math.floor(random() * 7)]);
        for (let row = 0; row < 2; row++) {
          const out = deep - 0.115 - row * 0.09;
          faces.use(SURFACE.paint, paint, 0);
          // a bag is fullest at its middle
          const at = (x, y, belly) => [u + x * w * 0.5, up + y * h, out + belly];
          faces.face([at(-1, 0, 0), at(1, 0, 0), at(-0.92, 0.5, 0.022), at(0.92, 0.5, 0.022)]);
          faces.face([at(-0.92, 0.5, 0.022), at(0.92, 0.5, 0.022), at(-1, 1, 0), at(1, 1, 0)]);
          if (row) continue;
          faces.use(SURFACE.paint, C(TINTS.labels), 0);
          faces.face([at(-0.6, 0.54, 0.0225), at(0.6, 0.54, 0.0225), at(-0.6, 0.76, 0.0135), at(0.6, 0.76, 0.0135)]);
        }
      }
    }
    // the flap one takes it out through, the keys, the slots
    faces.use(SURFACE.metal, DARK, 0.4);
    softPad(faces, { u: (left + right) / 2, v: 0.27, out: deep - 0.001, wide: (right - left) * 0.86, high: 0.19, thick: 0.014, round: 0.02 });
    const column = (right + half) / 2;
    softPad(faces, { u: column, v: 1.24, out: deep, wide: 0.17, high: 0.42, thick: 0.01 });
    faces.use(SURFACE.lamp, [0.25, 0.7, 0.85], 0);
    softPad(faces, { u: column, v: 1.385, out: deep + 0.009, wide: 0.12, high: 0.05, thick: 0.004, round: 0.005 });
    faces.use(SURFACE.metal, C(TINTS.buttons), 0.2);
    for (let i = 0; i < 12; i++) softPad(faces, { u: column + ((i % 3) - 1) * 0.04, v: 1.31 - Math.floor(i / 3) * 0.045, out: deep + 0.009, wide: 0.028, high: 0.028, thick: 0.006, round: 0.006, steps: 1 }); // prettier-ignore
    softPad(faces, { u: column, v: 0.95, out: deep, wide: 0.12, high: 0.07, thick: 0.012 });
    softPad(faces, { u: column, v: 0.72, out: deep, wide: 0.1, high: 0.09, thick: 0.012, round: 0.02 });
    writing(faces, name, { u: (left + right) / 2, v: head + (high - head) / 2, out: deep + 0.0035, wide: (right - left) * 0.94, high: (high - head) * 0.8, letter: 0.08, ground: colour, ink });
  },
  /**
   * Lockers that parcels wait in, `columns` of them of doors of three heights round the one with its screen, under a roof that keeps the rain off; `colour` of the doors, `trim` of the frame, `name` on
   * its head.
   */
  parcelLockers(faces, { columns = 5, wide = 0.46, deep = 0.55, high = 2, colour = 0xd9a32a, trim = 0x35393c, name = 'PARCELS', pick = 0 }) {
    const random = mulberry32(Math.floor(pick * 9973) + 47),
      long = columns * wide,
      own = Math.floor(columns / 2);
    faces.use(SURFACE.concrete, C(TINTS.footing), 0.7);
    softBox(faces, { wide: long + 0.2, deep: deep + 0.25, to: 0.08, out: deep / 2 + 0.05, round: 0.03 });
    faces.use(SURFACE.paint, C(trim), 0.35);
    softBox(faces, { wide: long + 0.06, deep, from: 0.07, to: high, out: deep / 2, round: 0.015 });
    softBox(faces, { wide: long + 0.24, deep: deep + 0.5, from: high + 0.28, to: high + 0.33, out: deep / 2 + 0.2, round: 0.03, under: true });
    softBox(faces, { wide: long + 0.06, deep: deep * 0.6, from: high - 0.01, to: high + 0.285, out: deep * 0.3 + 0.1, round: 0.015 });
    writing(faces, name, { v: high + 0.14, out: deep * 0.6 + 0.104, wide: Math.min(long, 1.6), high: 0.22, letter: 0.13, ground: trim, ink: TINTS.letters });
    for (let i = 0; i < columns; i++) {
      const u = (i - (columns - 1) / 2) * wide;
      let v = 0.13;
      const doorsTo = top => {
        while (v < top - 0.05) {
          const left = top - v,
            tall = left < 0.24 ? left : Math.min(left, [0.12, 0.2, 0.34][Math.floor(random() * 3)]),
            end = left - tall < 0.1 ? left : tall;
          faces.use(SURFACE.paint, C(colour), 0.28);
          softPad(faces, { u, v: v + end / 2, out: deep, wide: wide - 0.014, high: end - 0.012, thick: 0.014, round: 0.01, steps: 1 });
          faces.use(SURFACE.metal, DARK, 0.3);
          softPad(faces, { u: u + wide / 2 - 0.05, v: v + end / 2, out: deep + 0.0135, wide: 0.022, high: Math.min(0.06, end * 0.5), thick: 0.004, round: 0.008, steps: 1 });
          v += end;
        }
      };
      if (i !== own) {
        doorsTo(high - 0.04);
        continue;
      }
      doorsTo(0.85);
      faces.use(SURFACE.metal, STEEL, 0.25);
      softPad(faces, { u, v: (0.88 + high - 0.04) / 2, out: deep, wide: wide - 0.014, high: high - 0.92, thick: 0.014 });
      layScreen(faces, { u, v: 1.42, out: deep + 0.013, wide: wide * 0.74, high: 0.3 });
      faces.use(SURFACE.metal, DARK, 0.2);
      softPad(faces, { u, v: 1.12, out: deep + 0.013, wide: 0.14, high: 0.09, thick: 0.012 });
    }
  },
  /** A post that charges two cars, its cables hung in loops; stands free, its front to the bay. `colour`, `trim`, `high`. */
  chargingPost(faces, { high = 1.55, colour = 0xe9eaea, trim = 0x2f8a5a }) {
    faces.use(SURFACE.concrete, C(TINTS.footing), 0.7);
    softBox(faces, { wide: 0.5, deep: 0.4, to: 0.07, round: 0.03 });
    faces.use(SURFACE.paint, C(colour), 0.3);
    softBox(faces, { wide: 0.34, deep: 0.2, from: 0.06, to: high, round: 0.05 });
    faces.use(SURFACE.paint, C(trim), 0.3);
    softBox(faces, { wide: 0.352, deep: 0.212, from: high - 0.2, to: high - 0.07, round: 0.055 });
    layScreen(faces, { v: high - 0.36, out: 0.1, wide: 0.22, high: 0.16 });
    faces.use(SURFACE.lamp, [0.2, 0.8, 0.4], 0);
    softPad(faces, { v: high - 0.135, out: 0.106, wide: 0.2, high: 0.02, thick: 0.003, round: 0.01 });
    for (const s of [-1, 1]) {
      faces.use(SURFACE.metal, DARK, 0.4);
      layRound(faces, [s * 0.17, 0.98, 0.02], [s, 0.25, 0.1], [[0.045, 0], [0.045, 0.05], [0.03, 0.055], [0.03, 0.14], [0.02, 0.15]], 12); // prettier-ignore
      faces.use(SURFACE.paint, C(TINTS.cable), 0.4);
      const line = Array.from({ length: 13 }, (_, i) => {
        const angle = (i / 12) * Math.PI * 1.75 - 0.3;
        return [s * (0.24 + 0.1 * Math.sin(angle * 0.5)), 0.62 + 0.32 * Math.cos(angle), 0.02 + 0.09 * Math.sin(angle)];
      });
      line.slice(1).forEach((to, i) => pipe(faces, line[i], to, 0.0125, 7));
    }
  },
  /** A box that books are given back through when the library is shut: a slanted flap with a handle, `name` over it; `size`, `colour`. */
  returnBox(faces, { size: [wide, deep, high] = [0.72, 0.68, 1.28], colour = 0x24476e, name = 'BOOK RETURN', ink = 0xf4f2ea }) {
    faces.use(SURFACE.metal, DARK, 0.5);
    softBox(faces, { wide: wide - 0.08, deep: deep - 0.08, to: 0.09, out: deep / 2, round: 0.03 });
    faces.use(SURFACE.paint, C(colour), 0.35);
    softBox(faces, { wide, deep, from: 0.08, to: high, out: deep / 2, round: 0.05, under: true });
    faces.use(SURFACE.metal, STEEL, 0.3);
    softPad(faces, { v: high - 0.27, out: deep, wide: wide * 0.74, high: 0.24, thick: 0.03, lean: 0.018, round: 0.03 });
    faces.use(SURFACE.metal, DARK, 0.3);
    for (const s of [-1, 1]) pipe(faces, [s * 0.11, high - 0.33, deep + 0.02], [s * 0.11, high - 0.33, deep + 0.06], 0.008);
    pipe(faces, [-0.115, high - 0.33, deep + 0.06], [0.115, high - 0.33, deep + 0.06], 0.011);
    writing(faces, name, { v: high - 0.5, out: deep + 0.003, wide: wide * 0.84, high: 0.12, letter: 0.07, ground: colour, ink });
    // a book half open, as the sign of it
    const page = s => ({ points: s > 0 ? [[0.52, 0.2], [0.9, 0.34], [0.9, 0.86], [0.52, 0.72]] : [[0.1, 0.34], [0.48, 0.2], [0.48, 0.72], [0.1, 0.86]], colour: ink }); // prettier-ignore
    layPrint(faces, { ground: colour, shapes: [page(-1), page(1)] }, { wide: 0.26, high: 0.2, at: (x, y) => [x, high - 0.82 + y, deep + 0.003] });
    faces.use(SURFACE.metal, DARK, 0.4);
    standTurned(faces, { u: 0, v: 0.2, out: deep }, () => layRound(faces, [wide * 0.36, 0, 0], [0, 0, 1], [[0.018, 0], [0.018, 0.01], [0.001, 0.012]], 10)); // prettier-ignore
  },
}); // prettier-ignore
