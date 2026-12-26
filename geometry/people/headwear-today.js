/**
 * What people of today wear on their heads: a cap with a peak, a flat cap, a knitted cap, a rider's helmet, glasses, headphones. Each is laid
 * over a head of the usual measure with room for the hair under it, and says which hair it presses down ({@link pressedBy}).
 *
 * @level part
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { HEAD } from '../bodies/figure-bones.js';
import { addSheet } from './laid-sheet.js';
import { C, stick, TRS } from '../builder/primitives.js';
import { VEIL } from './scarves-today.js';
import { PART } from './sewn-lines.js';

const TAU = Math.PI * 2,
  FREE = 32000,
  BLACK = C(0x17181a),
  STRAP = C(0x23211f),
  AS_WORN = { hung: at => at }, // what is on the head is made where it is
  BARE = { hold: 0.93, over: 0.006 }; // what is under a cap reaches so far out toward it, and so far under its top (metres)

/**
 * The crown of something worn on the head: round the head at a height between its rim and its top.
 * @typedef {object} Crown
 * @property {number[]} half Half its breadth and half its depth at the rim, metres.
 * @property {number} middle How far before the head's axis its middle lies.
 * @property {number} top The height of its top.
 * @property {function(number): number} rim The height of its rim at an angle from the front.
 * @property {number[]} round How it closes to the top: the powers of its breadth and of its height over a quarter turn.
 * @property {function(number, number): number} [full] How much wider it is at an angle and a share of the way up.
 */

/** @type {Record<string, Crown>} */
const CROWNS = {
  cap: {
    half: [0.0885, 0.104],
    middle: 0,
    top: 1.808,
    rim: a => 1.694 + 0.019 * Math.cos(a) - 0.004 * Math.cos(2 * a),
    round: [0.98, 0.94],
    // its front panels stand up from the peak, and the rest follows the head
    full: (a, t) => 1 + (0.085 * sstep(1.3, 0.2, Math.abs(a)) + 0.02 * sstep(2, 2.8, Math.abs(a))) * Math.sin(Math.PI * t ** 0.9),
  },
  'flat cap': {
    half: [0.09, 0.106],
    middle: 0,
    top: 1.803,
    rim: a => 1.699 + 0.01 * Math.cos(a),
    round: [0.5, 1.15],
    full: (a, t) => 1 + (0.09 + 0.05 * Math.cos(a)) * sstep(0, 0.35, t) * sstep(1.05, 0.5, t),
  },
  'knitted cap': {
    half: [0.0905, 0.106],
    middle: -0.001,
    top: 1.822,
    rim: a => 1.678 + 0.022 * Math.cos(a) + 0.004 * Math.cos(2 * a),
    round: [0.62, 1],
    full: (a, t) => 1 + 0.012 * Math.sin(a * 5 + t * 6) * t + 0.03 * sstep(2, 3, Math.abs(a)) * Math.sin(Math.PI * t),
  },
  helmet: {
    half: [0.1, 0.122],
    middle: -0.01,
    top: 1.845,
    rim: a => 1.717 + 0.012 * Math.cos(a) + 0.006 * Math.cos(2 * a),
    round: [0.72, 0.95],
  },
};

const turned = a => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI; // the same angle, -pi to pi

// The point of a crown at an angle from the front and a share of the way from the rim to its top.
function onCrown({ half, middle, top, rim, round, full }, a, t, off = 0) {
  const q = (t * Math.PI) / 2,
    wide = Math.cos(q) ** round[0] * (full ? full(turned(a), t) : 1),
    low = rim(a);
  return [
    Math.sin(a) * (half[0] * wide + off * Math.cos(q)),
    low + (top - low) * Math.sin(q) ** round[1] + off * Math.sin(q),
    middle + Math.cos(a) * (half[1] * wide + off * Math.cos(q)),
  ];
}

// Lays rows of points on the head, each given as [angle, points], in one colour or by place.
const onHead = (made, rows, how) => addSheet(made, AS_WORN, { rows, follows: () => [HEAD, 1], ...how });

// The crown as a sheet, its edge turned in; `panels` gores, sewn to one another.
function crown({ made, low }, shape, { colour, tag, panels = 0, off = 0 }) {
  const around = low ? 12 : 48,
    up = low ? 4 : 11,
    rows = [];
  for (let i = 0; i < around; i++) {
    const a = (i / around) * TAU,
      inner = onCrown(shape, a, 0, -0.006);
    rows.push([
      [inner[0], inner[1] + 0.012, inner[2]],
      ...Array.from({ length: up + 1 }, (_, j) => onCrown(shape, a, Math.min(0.995, (j / up) ** 0.9), off)),
    ]);
  }
  onHead(made, rows, {
    round: true,
    colour: (_i, j) => (j ? colour : dim(colour, 0.4)),
    tag,
    lines: (i, j) => {
      // a gore is as broad as the crown is round there, and its seams meet at the top
      const apart = panels ? Math.abs((((i / around) * panels + 0.5) % 1) - 0.5) / panels : 1,
        t = Math.max(0, j - 1) / up;
      return [
        Math.round(t * 130),
        panels ? Math.round(apart * 560 * Math.cos((t * Math.PI) / 2)) : FREE,
        FREE,
        Math.round(rows[i][j][1] * 1000),
      ];
    },
    cut: [0, PART.collar, 14, 0],
  });
}

// A peak before a crown: `wide` radians to either side, reaching `out` metres, bowed down by `bow` at its sides.
function peak({ made, low }, shape, { colour, tag, wide, out, bow, down }) {
  const across = low ? 6 : 22,
    rows = [];
  for (let i = 0; i <= across; i++) {
    const u = (i / across) * 2 - 1,
      a = u * wide,
      foot = onCrown(shape, a, 0.02, 0.001),
      reach = out * (1 - Math.abs(u) ** 2.4) ** 0.8,
      at = (s, thick) => [
        foot[0] * lerp(1, 0.93, s),
        foot[1] + 0.003 - bow * u * u * s * (reach / out) ** 0.3 - down * s * (0.4 + 0.6 * s) + thick,
        foot[2] + reach * s,
      ];
    rows.push([at(0, -0.002), at(0.5, -0.0015), at(1, -0.001), at(1.03, 0.0006), at(1, 0.002), at(0.5, 0.0024), at(0, 0.003)]);
  }
  onHead(made, rows, {
    colour: (_i, j) => (j < 3 ? dim(colour, 0.55) : colour),
    tag,
    lines: (i, j) => [Math.abs(3 - j) * 18, FREE, FREE, 0],
    cut: [0, PART.collar, 7, 0],
  });
}

const RIMS = { half: [0.0245, 0.0195], corner: 2.7, thick: 0.0028, before: 0.0155, low: 0.004 }; // a lens' rim about the eye, metres

/** Each is given the builder and its kit (carried-today.js), a colour and the place of the eyes. */
export const HEADWEAR = Object.freeze({
  /** A cap with a peak, sewn of six gores. */
  cap(kit, _sx, colour) {
    crown(kit, CROWNS.cap, { colour, tag: kit.cloth, panels: 6 });
    peak(kit, CROWNS.cap, { colour, tag: kit.cloth, wide: 1.12, out: 0.078, bow: 0.026, down: 0.012 });
    if (!kit.low) {
      kit.made.bone = HEAD;
      kit.made.add(kit.shapes.sph ?? kit.shapes.box, colour, TRS(0, CROWNS.cap.top, 0.001, 0.014, 0.007, 0.014));
      kit.made.bone = 0;
    }
  },
  /** A flat cap of wool, its crown drawn forward over a short peak. */
  'flat cap'(kit, _sx, colour) {
    crown(kit, CROWNS['flat cap'], { colour, tag: kit.wool, panels: 2 });
    peak(kit, CROWNS['flat cap'], { colour, tag: kit.wool, wide: 0.95, out: 0.042, bow: 0.012, down: 0.012 });
  },
  /** A knitted cap, turned up at its edge. */
  'knitted cap'(kit, _sx, colour) {
    const { made, low, knit } = kit,
      shape = CROWNS['knitted cap'],
      around = low ? 12 : 48,
      rows = [];
    crown(kit, shape, { colour, tag: knit });
    for (let i = 0; i < around; i++) {
      const a = (i / around) * TAU,
        rib = low ? 0 : 0.0007 * (i % 2);
      rows.push([0.002, 0.004, 0.006, 0.0055, 0.0015].map((off, j) => onCrown(shape, a, [0.0, 0.0, 0.12, 0.28, 0.33][j], off + rib)));
    }
    onHead(made, rows, {
      round: true,
      colour: (_i, j) => dim(colour, j === 4 ? 0.7 : 0.95),
      tag: knit,
      lines: (i, j) => [j * 9, FREE, FREE, Math.round(rows[i][j][1] * 1000)],
      cut: [0, PART.collar, 0, 0],
    });
  },
  /** A rider's helmet: a hard shell, grooved from front to back, and its straps. */
  helmet(kit, _sx, colour) {
    const { made, low } = kit,
      shape = CROWNS.helmet,
      around = low ? 14 : 56,
      up = low ? 5 : 12,
      groove = (a, t) => {
        // five long hollows between the ribs, that run over the top from before to behind
        const x = Math.sin(a) * Math.cos((t * Math.PI) / 2),
          along = Math.abs(Math.cos(a));
        return (
          sstep(0.1, 0.5, Math.cos(x * 15)) * sstep(0.16, 0.3, t) * sstep(1, 0.8, Math.abs(x) + 0.25) * sstep(0.2, 0.55, along + t * 0.5)
        );
      },
      rows = [];
    for (let i = 0; i < around; i++) {
      const a = (i / around) * TAU,
        inner = onCrown(shape, a, 0, -0.016);
      rows.push([
        [inner[0], inner[1] + 0.016, inner[2]],
        onCrown(shape, a, 0, -0.004),
        ...Array.from({ length: up + 1 }, (_, j) => {
          const t = Math.min(0.995, 0.03 + (j / up) * 0.97);
          return onCrown(shape, a, t, -0.011 * groove(a, t));
        }),
      ]);
    }
    onHead(made, rows, {
      round: true,
      colour: (i, j) => dim(j < 2 ? BLACK : colour, j < 2 ? 1 : 1 - 0.93 * groove((i / around) * TAU, Math.max(0, j - 2) / up)),
      tag: 0,
    });
    made.bone = HEAD;
    for (const s of [-1, 1])
      for (const z of [0.035, -0.045]) {
        stick(made, [s * 0.09, 1.72, z], [s * 0.074, 1.615, 0.006], 0.008, STRAP);
        stick(made, [s * 0.074, 1.615, 0.006], [s * 0.02, 1.553, 0.045], 0.008, STRAP);
      }
    made.bone = 0;
  },
  /** Glasses: rims before the eyes and arms over the ears. */
  glasses(kit, _sx, colour, eyes) {
    spectacles(kit, colour, eyes, false);
  },
  /** Dark ones. */
  sunglasses(kit, _sx, colour, eyes) {
    spectacles(kit, colour, eyes, true);
  },
  /** Headphones over the head. */
  headphones({ made, shapes, low }) {
    made.bone = HEAD;
    const steps = low ? 6 : 16,
      at = i => {
        const a = (Math.PI * i) / steps;
        return [Math.cos(a) * 0.099, 1.672 + Math.sin(a) ** 0.85 * 0.131, -0.012];
      };
    for (let i = 0; i < steps; i++) stick(made, at(i), at(i + 1), 0.013, BLACK);
    for (const s of [-1, 1]) {
      const round = shapes.cyl16 ?? shapes.cyl;
      made.add(round, dim(BLACK, 0.7), TRS(s * 0.088, 1.665, -0.012, 0.062, 0.022, 0.074, 0, 0, Math.PI / 2));
      made.add(round, BLACK, TRS(s * 0.103, 1.665, -0.012, 0.068, 0.018, 0.08, 0, 0, Math.PI / 2));
    }
    made.bone = 0;
  },
});

function spectacles({ made, low }, colour, [ex, ey, ez] = [0.031, 1.66, 0.072], dark) {
  const { half, corner, thick, before, low: under } = RIMS,
    around = low ? 8 : 20,
    front = ez + before,
    // they bow round the face a little
    at = (s, a) => {
      const [c, n] = [Math.cos(a), Math.sin(a)],
        x = s * ex + Math.sign(c) * Math.abs(c) ** (2 / corner) * half[0];
      return [x, ey - under + Math.sign(n) * Math.abs(n) ** (2 / corner) * half[1], front - 1.6 * Math.max(0, Math.abs(x) - 0.02) ** 1.5];
    };
  made.bone = HEAD;
  for (const s of [-1, 1]) {
    for (let i = 0; i < around; i++) stick(made, at(s, (i / around) * TAU), at(s, ((i + 1) / around) * TAU), thick, colour);
    const hinge = at(s, s > 0 ? 0.35 : Math.PI - 0.35),
      ear = [s * 0.079, 1.668, -0.004];
    stick(made, hinge, [s * 0.069, hinge[1], hinge[2] - 0.012], thick, colour);
    stick(made, [s * 0.069, hinge[1], hinge[2] - 0.012], ear, thick, colour);
    if (!low) stick(made, ear, [s * 0.078, 1.645, -0.024], thick, colour);
  }
  if (dark)
    for (const s of [-1, 1]) {
      const rim = Array.from({ length: around }, (_, i) => at(s, (-i / around) * TAU)),
        middle = [0, 1, 2].map(k => rim.reduce((sum, p) => sum + p[k] / around, 0));
      onHead(
        made,
        rim.map(p => [p, p.map((v, k) => lerp(v, middle[k] + (k === 2 ? 0.003 : 0), 0.6)), [middle[0], middle[1], middle[2] + 0.004]]),
        { round: true, colour: () => dim(BLACK, 0.5), tag: 0 },
      );
    }
  stick(made, at(-1, 0.25), at(1, Math.PI - 0.25), thick, colour);
  made.bone = 0;
}

// Under a headscarf the ears lie close and all behind the face is inside it.
const VEILED = (at, i) => {
  const { middle, half, under } = VEIL,
    [x, y, z] = [at[i], at[i + 1] - middle[1], at[i + 2] - middle[2]];
  if (y < -0.1 || z > 0.045) return;
  const own = Math.hypot(x / half[0], y / (y > 0 ? half[1] : under), z / half[2]),
    k = own > BARE.hold ? BARE.hold / own : 1;
  at[i] = x * k;
  at[i + 1] = middle[1] + y * k;
  at[i + 2] = middle[2] + z * k;
};

const veiled = ({ wears = [] }) => wears.some(({ cut }) => cut === 'headscarf');

/**
 * The look as its near head is made: no hair grows and no ear stands out under a headscarf.
 * @param {object} look The look (crowd-today.js).
 * @returns {object} The same one, or one that says `hood`.
 */
export const underCloth = look => (veiled(look) ? { ...look, hood: true } : look);

/**
 * Presses what is under something worn on the head down beneath it: hair that would stand through a cap.
 *
 * @param {object} look The look (crowd-today.js): `has` and `wears`.
 * @returns {?function(Float32Array, number): void} Moves the point that begins at an index of an array of positions; null where nothing covers the hair.
 */
export function pressedBy(look) {
  if (veiled(look)) return VEILED;
  const { has: things = [] } = look;
  const shape = things.map(([name]) => CROWNS[name]).find(Boolean);
  if (!shape) return null;
  const { half, middle, top, rim } = shape;
  return (at, i) => {
    const [x, y, z] = [at[i], at[i + 1], at[i + 2] - middle],
      a = Math.atan2(x / half[0], z / half[1]),
      low = rim(a);
    if (y < low) return;
    // how far out it may be at its height: the crown's own breadth there
    const up = Math.min(1, (y - low) / (top - BARE.over - low)),
      wide = BARE.hold * Math.cos(Math.asin(up)) ** Math.max(shape.round[0], 0.6),
      own = Math.hypot(x / half[0], z / half[1]),
      k = own > wide ? wide / own : 1;
    // hair at the rim is only drawn in a little: it comes out from under it
    const drawn = lerp(1, k, sstep(low - 0.001, low + 0.012, y));
    at[i] = x * drawn;
    at[i + 1] = Math.min(y, top - BARE.over);
    at[i + 2] = middle + z * drawn;
  };
}
