/**
 * What tools and weapons are put together from: a haft or a hilt for the hand, and what stands on its end. The middle of the grip is the
 * origin and +z the way to the working end, as in a hand; x is the way a blade's flats face, and y runs across the knuckles, edge to edge.
 *
 * Colours are named by their stuff. `grip` is how thick a thing is where the hand closes on it.
 *
 * ```js
 * const into = new GeometryBuilder();
 * const { top } = haft(into, { ahead: 0.6, wood: 0x8a6a44 }); // where a head stands: top.at
 * ```
 *
 * @level part
 * @need a handle, a blade, or a tool's head
 * @module
 */
import { IcosahedronGeometry, Matrix4 } from 'three';
import { sstep } from '../../math/numbers/scalar.js';
import { definePart, inFrame, jointAt } from '../builder/assemble.js';
import { C, TRS, plainUnitShapes, stick } from '../builder/primitives.js';
import { rod } from '../shapes/rod.js';
import { paint } from '../builder/stuff.js';
import { curveThrough, forgeBlade } from './forged-blade.js';

const SHAPES = plainUnitShapes(),
  WOOD = 0x654e38,
  IRON = 0x454540,
  EDGE = 0x8b8982,
  STEEL = 0xc3cbc8,
  LEATHER = 0x69493d,
  METAL = 0x7b7f86,
  FLATS_X = [1, 0, 0];

const FAR_BALL = new IcosahedronGeometry(0.5, 0),
  ballAt = detail => (detail ? FAR_BALL : SHAPES.sph);

// Rows of a run with the colour of each put in: a row's fourth word is the name of a stuff, how many times as bright as the usual, or a colour.
const colored = (into, rows, usual, stuffs = {}) =>
  rows.map(([along, thick, broad, stuff = 1, aside]) => [
    along,
    thick,
    broad,
    typeof stuff === 'string'
      ? stuffs[stuff]
      : stuff === 1
        ? usual
        : typeof stuff === 'number'
          ? usual.map(c => c * stuff)
          : paint(into, stuff),
    aside,
  ]);
const stuffsOf = (into, own) =>
  Object.fromEntries(['wood', 'iron', 'edge', 'steel', 'leather', 'metal'].filter(k => k in own).map(k => [k, paint(into, own[k])]));
const rowsOf = ({ rings, detail }) => (typeof rings === 'function' ? rings(detail) : rings);
const moved = ({ at }, frame) => (at ? at.clone().multiply(frame) : frame);

// The usual run of a haft, swelling to the hand: `[along, half thickness, half breadth]`.
const SWELLING = [
  [-0.1, 0.0116, 0.0145],
  [0, 0.0136, 0.016],
  [0.195, 0.0116, 0.0125],
  [0.3, 0.0125, 0.0145],
];

/**
 * A haft, a shaft or a stock. `rings` is its run from the foot to the top, `[along, half thickness, half breadth, stuff]`, or a function that
 * makes it, `detail => rows`; the middle of the grip is at 0 and the stuff is `'wood'` if not said; a thickness of `'grip'` is that of the grip. `behind`, `ahead` and `thick` (its breadth at
 * the thickest) stretch that run to a measure, and are as it has them if not said. A head sits `seat` below the top. Joints: `grip`, `top`,
 * `foot`.
 */
export const haft = definePart(
  'haft',
  {
    behind: [null, 0.01, 3, 'm'],
    ahead: [null, 0.02, 4, 'm'],
    thick: [null, 0.006, 0.2, 'm'],
    grip: [0.032, 0.005, 0.2, 'm'],
    seat: [0.025, -1, 1, 'm'],
    sides: [6, 3, 32],
    wood: [WOOD],
    iron: [IRON],
    edge: [EDGE],
    leather: [LEATHER],
    metal: [METAL],
    rings: [SWELLING],
  },
  (into, own) => {
    const { behind, ahead, thick, grip, seat, sides } = own,
      rings = rowsOf(own),
      half = v => (v === 'grip' ? grip / 2 : v),
      stuffs = stuffsOf(into, own),
      widest = 2 * Math.max(...rings.map(ring => half(ring[2]))),
      below = behind === null ? 1 : -behind / rings[0][0],
      above = ahead === null ? 1 : ahead / rings.at(-1)[0],
      stout = thick === null ? 1 : thick / widest,
      rows = rings.map(([z, high, broad, stuff]) => [z * (z < 0 ? below : above), half(high) * stout, half(broad) * stout, stuff]),
      [end, high, broad] = rows.at(-1);
    rod(into, own, colored(into, rows, stuffs.wood, stuffs), sides);
    return {
      grip: jointAt(own, 0, widest * stout, widest * stout),
      top: jointAt(own, end - seat, broad * 2, high * 2),
      foot: jointAt(own, rows[0][0], widest * stout, widest * stout),
    };
  },
);

/** A plain round shaft, the cheapest there is: `behind` and `ahead` of the hand. Joints: `grip`, `top`, `foot`. */
export const pole = definePart(
  'pole',
  { behind: [0.3, 0, 4, 'm'], ahead: [0.6, 0, 6, 'm'], grip: [0.026, 0.004, 0.2, 'm'], wood: [WOOD] },
  (into, own) => {
    const { behind, ahead, grip, wood } = own;
    inFrame(into, own, () => stick(into, [0, 0, -behind], [0, 0, ahead], grip, paint(into, wood)));
    return { grip: jointAt(own, 0, grip, grip), top: jointAt(own, ahead, grip, grip), foot: jointAt(own, -behind, grip, grip) };
  },
);

/**
 * A head across the haft, from its rings: `[along, half thickness, half height, stuff]`, the stuff `'iron'` if not said, the first `out`
 * metres from the haft's middle; or a function that makes them, `detail => rows`. It goes out along x; `turn` turns it about the haft and `roll` about its own way. Joints: `face`, `back`.
 */
export const crossHead = definePart(
  'crossHead',
  {
    rings: [null],
    out: [0, -2, 2, 'm'],
    turn: [0, -Math.PI, Math.PI, 'radians'],
    roll: [0, -Math.PI, Math.PI, 'radians'],
    sides: [8, 3, 32],
    size: [1, 0.2, 5, 'times'],
    iron: [IRON],
    edge: [EDGE],
    steel: [STEEL],
    wood: [WOOD],
    metal: [METAL],
  },
  (into, own) => {
    const { out, turn, roll, sides, size, bone } = own,
      stuffs = stuffsOf(into, own),
      rows = rowsOf(own).map(([along, thick, high, stuff]) => [along * size, thick * size, high * size, stuff]),
      frame = new Matrix4().makeRotationZ(turn).multiply(new Matrix4().makeTranslation(out * size, 0, 0)),
      across = moved(own, frame.multiply(new Matrix4().makeRotationY(Math.PI / 2)).multiply(new Matrix4().makeRotationZ(roll))),
      end = ([along, thick, high]) => jointAt({ at: across, bone }, along, thick * 2, high * 2);
    rod(into, { ...own, at: across }, colored(into, rows, stuffs.iron, stuffs), sides);
    return { face: end(rows[0]), back: end(rows.at(-1)) };
  },
);

const HAND_LONG = 0.098, // how far a one-handed hilt reaches behind the middle of the hand
  GUARD_AT = 0.056,
  BLADE_AT = 0.064;

/**
 * The hilt of a blade: a pommel, a grip bound in leather and a guard. `long` is how far it reaches behind the hand, `guard` the guard's
 * width (0 for none), `cup` a rapier's bowl over the knuckles. Joints: `grip`, `blade`, `pommel`.
 */
export const hilt = definePart(
  'hilt',
  {
    long: [HAND_LONG, 0.05, 0.6, 'm'],
    grip: [0.03, 0.005, 0.2, 'm'],
    guard: [0.12, 0, 1, 'm'],
    cup: [false],
    iron: [IRON],
    leather: [LEATHER],
    bands: [0, 0, 12], // darker rings round the grip: of a horn, or of the cord it is bound with
  },
  (into, own) => {
    const { long, guard, cup, bands, detail } = own,
      { iron, leather } = stuffsOf(into, own),
      ringed = leather.map(part => part * 0.45),
      half = own.grip / 2,
      back = long - HAND_LONG,
      collar = guard ? 0.05 : BLADE_AT + 0.002; // with no guard the grip's end holds the blade
    rod(
      into,
      own,
      detail
        ? [
            [-0.08 - back, 0.012, 0.012, iron],
            [collar, 0.012, 0.014, iron],
          ]
        : [
            [-0.082 - back, 0.002, 0.002, iron],
            [-0.076 - back, 0.017, 0.017, iron],
            [-0.058 - back, 0.017, 0.017, iron],
            [-0.052 - back, half, half, leather],
            ...Array.from({ length: bands }, (_, i) => -0.052 - back + ((i + 1) * (0.098 + back)) / (bands + 1)).flatMap(at => [
              [at - 0.004, half, half, leather],
              [at - 0.003, half * 1.07, half * 1.07, ringed],
              [at + 0.003, half * 1.07, half * 1.07, ringed],
              [at + 0.004, half, half, leather],
            ]),
            [0.046, half, half, leather],
            [0.05, 0.012, 0.014, iron],
            ...(guard ? [] : [[collar, 0.013, 0.016, iron]]),
          ],
    );
    if (!detail)
      inFrame(into, own, () => {
        if (guard) into.add(SHAPES.box, iron, TRS(0, -guard / 2, GUARD_AT, 0.022, guard, 0.016));
        if (cup) into.add(SHAPES.sph, iron, TRS(0, 0, 0.05, 0.075, 0.075, 0.03));
      });
    return { grip: jointAt(own, 0, own.grip, own.grip), blade: jointAt(own, BLADE_AT), pommel: jointAt(own, -0.082 - back) };
  },
);

// A smith's blade of diamond section, drawn out to a point.
const SMITHED = (long, wide) => [
  [0, 0.0065, wide / 2],
  [long * 0.72, 0.0055, wide * 0.46],
  [long * 0.93, 0.004, wide * 0.3],
  [long, 0.0005, 0.002],
];

/**
 * Lines for a `blade`: how it runs from the hilt to its point.
 *
 * `smithed` is drawn out by a smith, of diamond section. `knapped` is struck from stone: a long leaf, widest a third of the way along and
 * thick down its middle, its edges scalloped where the flakes came off, each scallop its own shade. `snapped` is broken off short. `hooked`
 * is broad towards the end and bends right back. `cracked(pieces, other, tint)` is of two stuffs in turn, each band its own to its ends and
 * as uneven as if it had been broken and joined; far off it is one tone, `tint` times the steel's.
 */
export const BLADE_LINES = Object.freeze({
  smithed: SMITHED,
  knapped: (long, wide, detail) => {
    const count = detail ? 6 : 22;
    return Array.from({ length: count + 1 }, (_, k) => {
      const t = k / count,
        leaf = Math.sin(Math.PI * t ** 0.62) * (1 - 0.15 * t) + 0.35 * (1 - t) * (1 - t),
        scallop = detail || k === count ? 1 : k % 2 ? 0.9 : 1.04;
      return [
        long * t,
        Math.max(0.0006, 0.011 * leaf),
        Math.max(0.0015, (wide / 2) * leaf * scallop),
        detail ? 1 : 0.86 + 0.24 * (((k * 7) % 5) / 4),
      ];
    });
  },
  snapped: (long, wide) => [
    [0, 0.008, wide / 2],
    [long * 0.95, 0.006, wide / 2],
    [long, 0.003, wide / 3],
  ],
  hooked: (long, wide) =>
    [
      [0, 0.32, 0],
      [0.44, 0.48, 0.08],
      [0.73, 0.76, 0.38],
      [0.91, 1, 0.84],
      [1, 0.58, 1.59],
      [0.96, 0.02, 2.48],
    ].map(([along, broad, aside]) => [long * along, 0.001 + 0.006 * broad, wide * broad, 1, wide * aside]),
  cracked:
    (pieces, other, tint = 0.45) =>
    (long, wide, detail) => {
      const half = t => (wide / 2) * (t < 0.88 ? 1 - 0.3 * t : (0.736 * (1 - t)) / 0.12),
        second = typeof other === 'number' ? C(other) : other,
        seam = 0.002; // metres each piece's colour stops short of the next's
      if (detail)
        return [
          [0, 0.0065, half(0), tint],
          [long * 0.88, 0.005, half(0.88), tint],
          [long, 0.0005, 0.002, tint],
        ];
      const rows = Array.from({ length: pieces }, (_, k) => {
        const stuff = k % 2 ? second : 1,
          uneven = 0.94 + 0.1 * (((k * 5) % 7) / 6),
          ring = (t, off) => [long * t + off, k % 2 ? 0.0075 : 0.006, Math.max(0.002, half(t) * uneven), stuff];
        return k < pieces - 1 ? [ring(k / pieces, seam), ring((k + 1) / pieces, -seam)] : [ring(k / pieces, seam)];
      });
      return [...rows.flat(), [long, 0.0005, 0.002]];
    },
});

/**
 * A blade, straight or curved, its edges to either side along y. `line` is its run from the hilt to the point, `[along, half thickness, half
 * breadth, tint, aside]`, or a function that makes it, `(long, wide, detail) => rows`, one of BLADE_LINES or a world's own. A tint is how many times as bright as
 * the steel, or a colour; `aside` how far its middle is moved towards -y. Joints: `tip`.
 */
export const blade = definePart(
  'blade',
  { long: [0.8, 0.02, 4, 'm'], wide: [0.05, 0.005, 0.6, 'm'], steel: [STEEL], line: [SMITHED] },
  (into, own) => {
    const { long, wide, line, detail } = own,
      rows = typeof line === 'function' ? line(long, wide, detail) : line;
    rod(into, own, colored(into, rows, paint(into, own.steel)), 4);
    return { tip: jointAt(own, long) };
  },
);

/**
 * A blade forged along a curve, ridged down the middle and ground to its edges. `line` is `[along, up, how broad]`, `up` the height of its
 * back over the middle of the hand; `thick` its thickness at the ridge. Joints: `tip`.
 */
export const forgedBlade = definePart(
  'forgedBlade',
  { line: [null], thick: [0.012, 0.002, 0.1, 'm'], size: [1, 0.2, 5, 'times'], steel: [STEEL] },
  (into, own) => {
    const { line, thick, size, steel, detail } = own,
      points = line.map(([along, up, broad]) => [0, (up - broad / 2) * size, along * size, broad * size]);
    inFrame(into, own, () => forgeBlade(into, points, { steel: paint(into, steel), flat: FLATS_X, thick, steps: detail ? 1 : 4 }));
    return { tip: jointAt(own, points.at(-1)[2]) };
  },
);

/** A spear's head: a leaf of steel, `long` and `wide`. Joints: `tip`. */
export const leafHead = definePart(
  'leafHead',
  { long: [0.3, 0.05, 1.5, 'm'], wide: [0.058, 0.01, 0.4, 'm'], thick: [0.014, 0.002, 0.1, 'm'], steel: [STEEL] },
  (into, own) => {
    const { long, wide, thick, steel, detail } = own,
      points = [
        [0, 0.34],
        [0.3, 1],
        [0.62, 0.72],
        [1, 0.04],
      ].map(([along, share]) => [0, 0, long * along, wide * share]);
    inFrame(into, own, () => forgeBlade(into, points, { steel: paint(into, steel), flat: FLATS_X, thick, steps: detail ? 1 : 3 }));
    return { tip: jointAt(own, long) };
  },
);

/**
 * An axe's bit with a beard: a narrow neck at the haft that broadens to a thin curved edge, `reach` out from it and `deep` along it. It goes
 * out towards -y, `turn` about the haft from there. Joints: `edge`.
 */
export const beardedBit = definePart(
  'beardedBit',
  { reach: [0.15, 0.03, 0.8, 'm'], deep: [0.2, 0.03, 1, 'm'], turn: [0, -Math.PI, Math.PI, 'radians'], steel: [STEEL] },
  (into, own) => {
    const { reach, deep, turn, steel, detail } = own,
      color = paint(into, steel),
      at = moved(own, new Matrix4().makeRotationZ(turn));
    inFrame(into, { ...own, at }, () => {
      into.add(SHAPES.box, color, TRS(0, -0.017, -deep * 0.18, 0.026, 0.034, deep * 0.36));
      forgeBlade(
        into,
        [
          [0, 0, 0, deep * 0.36],
          [0, -reach * 0.4, -deep * 0.04, deep * 0.44],
          [0, -reach * 0.85, -deep * 0.16, deep * 0.94],
          [0, -reach, -deep * 0.18, deep * 0.78],
        ],
        { steel: color, flat: FLATS_X, thick: 0.018, steps: detail ? 1 : 3 },
      );
    });
    return { edge: jointAt({ ...own, at }, 0, 0.01, deep, new Matrix4().makeTranslation(0, -reach, 0)) };
  },
);

/** A mace's head: a ball with `flanges` of iron standing out of it, `wide` across them. Joints: `top`. */
export const flangedHead = definePart('flangedHead', { wide: [0.19, 0.03, 0.6, 'm'], flanges: [8, 2, 16], steel: [STEEL] }, (into, own) => {
  const { wide, steel, detail } = own,
    flanges = detail ? Math.min(own.flanges, 4) : own.flanges,
    color = paint(into, steel);
  inFrame(into, own, () => {
    into.add(ballAt(detail), color, TRS(0, 0, 0, wide * 0.63, wide * 0.63, wide * 1.05));
    // each blade of iron goes through the middle, and makes two flanges
    for (let i = 0; i < flanges / 2; i++) {
      const roll = (i * 2 * Math.PI) / flanges;
      into.add(SHAPES.box, color, TRS((Math.sin(roll) * wide) / 2, (-Math.cos(roll) * wide) / 2, 0, 0.018, wide, wide * 0.74, 0, 0, roll));
    }
  });
  return { top: jointAt(own, wide * 0.53) };
});

/** A block of iron about a haft: a socket, a collar, a butt. `long` along it, its middle at the joint. Joints: `top`. */
export const collar = definePart(
  'collar',
  { wide: [0.045, 0.005, 0.5, 'm'], high: [0.08, 0.005, 0.5, 'm'], long: [0.11, 0.005, 0.5, 'm'], round: [false], steel: [IRON] },
  (into, own) => {
    const { wide, high, long, round, steel } = own;
    inFrame(into, own, () =>
      into.add(round ? SHAPES.sph : SHAPES.box, paint(into, steel), TRS(0, round ? 0 : -high / 2, 0, wide, high, long)),
    );
    return { top: jointAt(own, long / 2) };
  },
);

// The run of what covers a blade, as `[share of its length, its middle's place across, half its breadth]`: a straight one's, or along its line.
const coverOf = ({ long, wide, line, detail }) =>
  line
    ? curveThrough(line, detail ? 1 : 3).map(([along, up, broad]) => [along / long, broad / 2 - up, broad / 2])
    : [
        [0, 0, wide / 2],
        [0.88, 0, wide * 0.4],
      ];

/**
 * A scabbard for a blade `long` and `wide`, or as curved as its `line` (forgedBlade), its mouth at the guard: of leather over wood with a
 * metal chape, or, `soft`, a sheath of leather alone. It stands where its tool does.
 */
export const scabbard = definePart(
  'scabbard',
  {
    long: [0.8, 0.02, 4, 'm'],
    wide: [0.05, 0.005, 0.6, 'm'],
    line: [null],
    soft: [false],
    leather: [LEATHER],
    metal: [METAL],
  },
  (into, own) => {
    const { long, soft, detail } = own,
      { leather, metal } = stuffsOf(into, own),
      room = soft ? 0.006 : 0.007,
      thick = soft ? 0.01 : 0.011,
      cover = coverOf(own),
      [, aside] = cover.at(-1),
      end = BLADE_AT + long;
    rod(into, own, [
      ...cover.map(([share, off, half], i) => [
        i ? BLADE_AT + long * share : BLADE_AT - 0.005,
        thick - 0.002 * share,
        half + room - 0.001 * share,
        leather,
        off,
      ]),
      ...(soft || detail
        ? [[end + 0.012, 0.002, 0.003, leather, aside]]
        : [
            [end + 0.004, 0.006, 0.008, metal, aside],
            [end + 0.016, 0.001, 0.001, metal, aside],
          ]),
    ]);
    if (!soft && !detail) inFrame(into, own, () => into.add(SHAPES.box, leather, TRS(0.01, -0.012, 0.1, 0.03, 0.024, 0.05))); // the loop it hangs by
    return {};
  },
);

/** The bow of a crossbow across its stock, drawn and strung, and the rail the quarrel lies on. */
export const crossbowProd = definePart(
  'crossbowProd',
  { wide: [0.6, 0.2, 2, 'm'], iron: [IRON], steel: [STEEL], cord: [0xb8ac90] },
  (into, own) => {
    const { wide, iron, steel, cord } = own,
      share = wide / 0.6;
    inFrame(into, own, () => {
      for (const side of [-1, 1]) {
        into.add(SHAPES.box, paint(into, iron), TRS(side * 0.14 * share, 0.006, 0.44, 0.3 * share, 0.02, 0.032, side * 0.28));
        into.add(SHAPES.box, paint(into, cord), TRS(side * 0.135 * share, 0.012, 0.335, 0.31 * share, 0.005, 0.005, -side * 0.52));
      }
      into.add(SHAPES.box, paint(into, steel), TRS(0, 0.018, 0.2, 0.012, 0.008, 0.26));
    });
    return {};
  },
);

/** Links of a chain that hangs, folding, from a haft's top while it is at rest: `links` of them. Joints: `end`. */
export const slackChain = definePart('slackChain', { links: [7, 1, 40], metal: [METAL] }, (into, own) => {
  const { links, metal, detail } = own,
    link = ballAt(detail),
    color = paint(into, metal);
  inFrame(into, own, () => {
    for (let i = 0; i < links; i++)
      for (const side of [-1, 1]) into.add(link, color, TRS(side * (i % 2 ? 0.004 : 0.01), -0.022 * i, 0.009 * i, 0.008, 0.032, 0.012));
  });
  return { end: jointAt(own, 0.061 * (links / 7), 0, 0, new Matrix4().makeTranslation(0, -0.173 * (links / 7), 0)) };
});

/** A ball of iron with `spikes` round it. */
export const spikedBall = definePart(
  'spikedBall',
  { wide: [0.092, 0.02, 0.4, 'm'], spikes: [6, 0, 24], metal: [METAL], steel: [STEEL] },
  (into, own) => {
    const { wide, spikes, metal, steel, detail } = own,
      out = wide * 0.4457;
    inFrame(into, own, () => {
      into.add(ballAt(detail), paint(into, metal), TRS(0, 0, 0, wide, wide * 1.065, wide));
      if (detail) return; // its spikes are two centimetres long
      const points = paint(into, steel);
      for (let i = 0; i < spikes; i++) {
        const turn = (i * 2 * Math.PI) / spikes;
        into.add(SHAPES.cone6, points, TRS(-out * Math.sin(turn), out * Math.cos(turn), 0, 0.017, 0.025, 0.017, 0, 0, turn));
      }
    });
    return {};
  },
);

/** A strip of cloth in two tails, tied under a spear's head and hanging slack down its shaft: `long` metres. */
export const pennon = definePart('pennon', { long: [0.36, 0.05, 2, 'm'], cloth: [0x8a3a30] }, (into, own) => {
  const { long, cloth, detail } = own,
    color = paint(into, cloth);
  inFrame(into, own, () => {
    for (const [aside, share] of [
      [0.02, 0.833],
      [0.055, 1],
    ]) {
      const down = long * share;
      forgeBlade(
        into,
        [
          [0, -0.012, -0.03, 0.018],
          [0, -0.012 - aside * 0.5, -0.09, 0.036],
          [0, -0.03 - aside, -down * 0.62, 0.034],
          [0, -0.03 - aside * 1.5, -down, 0.004],
        ],
        { steel: color, flat: FLATS_X, thick: 0.004, steps: detail ? 1 : 3 },
      );
    }
  });
  return {};
});

/** Studs or cuts that wind up a shaft: `count` of them from `from` on, `round` the shaft, eight to a turn. */
export const windingStuds = definePart(
  'windingStuds',
  { from: [0.12, -4, 4, 'm'], count: [56, 1, 400], rise: [0.012, 0.001, 0.2, 'm'], round: [0.019, 0.004, 0.2, 'm'], color: [0xa5987e] },
  (into, own) => {
    const { from, count, rise, round, color, detail } = own,
      stuff = paint(into, color);
    if (!detail)
      inFrame(into, own, () => {
        for (let i = 0; i < count; i++) {
          const a = (i * Math.PI) / 4;
          into.add(SHAPES.sph, stuff, TRS(round * Math.cos(a), round * Math.sin(a), from + i * rise, 0.006, 0.006, 0.018));
        }
      });
    return {};
  },
);

/** The stave of a recurved bow along z, its belly towards -y, with its string: `long` from tip to tip. Without it (`strung`) its bend goes out of it. */
export const bowStave = definePart(
  'bowStave',
  {
    long: [1.24, 0.3, 3, 'm'],
    bend: [0.2, 0, 1, 'm'],
    recurve: [0.04, 0, 0.5, 'm'],
    strung: [true],
    wood: [0x6a4a2a],
    leather: [0x2c2018],
    cord: [0xcfc4a4],
  },
  (into, own) => {
    const { long, recurve, strung, cord, detail } = own,
      bend = own.bend * (strung ? 1 : 0.4),
      { wood, leather } = stuffsOf(into, own),
      count = detail ? 6 : 16,
      back = s => bend * s * s - recurve * sstep(0.7, 1, Math.abs(s)),
      half = long / 2;
    rod(
      into,
      own,
      Array.from({ length: count + 1 }, (_, i) => {
        const s = -1 + (2 * i) / count,
          thin = 1 - 0.55 * Math.abs(s),
          held = Math.abs(s) < 0.1;
        return [s * half, 0.017 * thin * (held ? 1.12 : 1), 0.0105 * thin * (held ? 1.3 : 1), held ? leather : wood, -back(s)];
      }),
    );
    if (strung) inFrame(into, own, () => stick(into, [0, back(1), half], [0, back(1), -half], 0.0042, paint(into, cord)));
    return { grip: jointAt(own, 0, 0.03, 0.03) };
  },
);
