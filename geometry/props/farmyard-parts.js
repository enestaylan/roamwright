/**
 * What stands about a farmyard, a stable or an inn's court: a well with its curb of stones and its windlass, a trough of stone or of planks, a
 * bale of straw or hay in its cords, straw strewn over a floor, and a plough.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { bale, trough, wellCurb, windlass } from 'roamwright/geometry/props/farmyard-parts.js';
 *
 * const yard = new GeometryBuilder();
 * const { foot } = wellCurb(yard, { wide: 2, high: 0.8, stone: 0xb3a78c });
 * windlass(yard, { fits: foot, high: 2.3 }); // its posts stand on either side of the curb
 * trough(yard, { long: 3, full: 0.7 });
 * bale(yard, { round: true, long: 1.2 });
 * ```
 *
 * @level part
 * @need a well, a drinking trough, a bale of straw, straw on a stable's floor, a plough left standing
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { joinersBench, standAt, within } from './craft.js';
import { buildPlough } from './prop-plough.js';
import { flatPiece } from './timber.js';
import { bentRod, turned } from './turned.js';
import { sidesFor } from '../meshes/round-sides.js';

const STONE = 0x8d8676,
  WOOD = 0x5b4a38,
  HEMP = 0x7d6b4c,
  STRAW = 0xc4ad70,
  WATER = 0x1d2524;
const toned = (color, by) => color.map(v => v * by);

/**
 * The curb of a well: rings of squared stones round the shaft, each course laid across the joints of the one under it, and the dark water down
 * in it. Its joints: `rim`, the top of the curb, `foot`, the ground it stands on, both as wide as it is, and `water`.
 */
export const wellCurb = definePart(
  'wellCurb',
  {
    wide: [1.9, 0.5, 12, 'm'], // from outside to outside
    high: [0.8, 0.1, 4, 'm'],
    thick: [0.3, 0.05, 2, 'm'],
    stones: [11, 5, 80], // in each course
    courses: [3, 1, 20],
    sunk: [0.25, 0, 20, 'm'],
    down: [0.05, -2, 4, 'm'], // how high over the joint its water is seen: a shaft that is not dug under it has to end on the ground
    stone: [STONE],
    mottled: [0.09, 0, 0.5],
    water: [WATER],
  },
  (into, own) => {
    const { wide, high, thick, courses, sunk, down, mottled, detail } = own,
      stones = detail > 1 ? Math.max(5, Math.ceil(own.stones / 2)) : own.stones,
      rows = detail > 1 ? 1 : courses,
      chance = mulberry32(own.seed),
      out = wide / 2,
      shaft = out - thick,
      each = (high + sunk) / rows;
    within(into, 'stone', own, builder => {
      for (let row = 0; row < rows; row++)
        for (let i = 0; i < stones; i++) {
          const gap = (detail ? 0 : 0.006) / out,
            from = ((i + (row % 2) / 2) / stones) * TAU + gap,
            to = ((i + 1 + (row % 2) / 2) / stones) * TAU - gap,
            proud = out + (chance() - 0.5) * 0.05,
            point = (angle, radius) => [Math.sin(angle) * radius, Math.cos(angle) * radius],
            corners = [point(from, proud), point((from + to) / 2, proud), point(to, proud), point(to, shaft), point(from, shaft)];
          flatPiece(
            builder,
            corners,
            {
              low: row * each - sunk,
              high: (row + 1) * each - sunk - (detail ? 0 : 0.006),
              ease: detail ? 0 : 0.018,
              tone: 1 + (chance() - 0.5) * 2 * mottled,
              easedUnder: false,
            },
            C(own.stone),
          );
        }
      const sides = sidesFor(shaft, detail);
      turned(builder, [[shaft + 0.01, down - 0.01], [shaft + 0.01, down], [0, down]], { sides }, C(own.water)); // prettier-ignore
    });
    return {
      rim: standAt(own, [0, high, 0], wide, wide),
      foot: standAt(own, [0, 0, 0], wide, wide),
      water: standAt(own, [0, down, 0], shaft * 2, shaft * 2),
    };
  },
);

/**
 * The frame a bucket is drawn up in: two posts, a beam over them, and between them a windlass with its crank and the rope wound on it, whose end
 * hangs down. It stands on either side of what it is told it `fits`. Its joints: `hung`, where the foot of a bucket on the rope is, and `beam`.
 */
export const windlass = definePart(
  'windlass',
  {
    wide: [null, 0.4, 14, 'm'], // clear between its posts; null, round what it fits
    high: [2.2, 0.8, 12, 'm'], // to the top of its beam
    axle: [1.35, 0.4, 10, 'm'], // how high the windlass turns
    post: [0.13, 0.03, 1, 'm'],
    sunk: [0.3, 0, 5, 'm'],
    drop: [0.4, 0.05, 40, 'm'], // the rope, from the windlass to the bucket's handle
    hangs: [0.42, 0, 4, 'm'], // from the end of the rope to the foot of what hangs on it
    braced: [true],
    wood: [WOOD],
    rope: [HEMP],
    wear: [0.4, 0, 1],
  },
  (into, own) => {
    const { high, axle, post, sunk, drop, hangs, braced, wood, detail } = own,
      clear = own.wide ?? (own.fits?.wide ?? 1.9) + 0.06,
      side = clear / 2 + post / 2,
      crank = 0.26,
      reel = 0.075;
    within(into, 'wood', own, builder => {
      const { board } = joinersBench(builder, own, wood);
      for (const s of [-1, 1]) board([s * side, -sunk, 0], [s * side, high - post, 0], post, post);
      board([-side - post, high - post / 2, 0], [side + post, high - post / 2, 0], post * 1.1, post * 1.1);
      if (braced && detail < 2)
        for (const s of [-1, 1]) board([s * side, high - 0.5, 0], [s * (side - 0.42), high - post, 0], post * 0.55, post * 0.55);
      // the axle through both posts, and its crank with a grip to turn
      board([-side - post, axle, 0], [side + post * 1.7, axle, 0], post * 0.62, post * 0.62);
      if (detail < 2) {
        const at = side + post * 1.5;
        board([at, axle, 0], [at, axle - crank, 0], post * 0.4, post * 0.4);
        board([at, axle - crank, 0], [at + 0.26, axle - crank, 0], post * 0.32, post * 0.32);
      }
    });
    within(into, 'cloth', own, builder => {
      const sides = detail ? 5 : 8,
        color = C(own.rope),
        turns = detail ? 1 : 9,
        long = clear * 0.3,
        coil = i => -long / 2 + ((i + 0.5) / turns) * long;
      if (detail)
        bentRod(builder, [[-long / 2, axle, 0], [long / 2, axle, 0]], { thick: reel * 2, sides: 6, across: [0, 1, 0] }, color); // prettier-ignore
      else
        for (let i = 0; i < turns; i++) {
          const ring = Array.from({ length: 10 }, (_, k) => [
            coil(i),
            axle + Math.cos((k / 10) * TAU) * reel,
            Math.sin((k / 10) * TAU) * reel,
          ]);
          bentRod(builder, ring, { thick: long / turns, sides, closed: true, twist: 0.25 }, toned(color, i % 2 ? 1 : 0.9));
        }
      bentRod(builder, [[0, axle, reel], [0, axle - drop, reel]], { thick: 0.024, sides: detail ? 3 : 6, twist: 0.3 }, color); // prettier-ignore
    });
    return {
      hung: standAt(own, [0, axle - drop - hangs, reel], 0.32, 0.32, { high: hangs }),
      beam: standAt(own, [0, high, 0], clear + post * 2, post),
    };
  },
);

/** A trough for beasts to drink or feed from, its long side across, hollowed out of `stone` or knocked together of planks (`of`). Its joints: `rim` and `inside`. */
export const trough = definePart(
  'trough',
  {
    long: [2.4, 0.4, 40, 'm'],
    deep: [0.8, 0.15, 6, 'm'], // from front to back
    high: [0.65, 0.1, 3, 'm'],
    thick: [null, 0.01, 1, 'm'], // its walls; null, as stone or planks are
    sunk: [0.05, 0, 2, 'm'],
    full: [0.75, 0, 1], // of water, 0 for a dry one
    of: ['stone'], // or 'wood'
    color: [null],
    water: [WATER],
  },
  (into, own) => {
    const { long, deep, high, sunk, full, of, detail } = own;
    if (!['stone', 'wood'].includes(of)) throw new Error(`A trough is of stone or wood, not "${of}"`);
    const thick = own.thick ?? (of === 'wood' ? 0.045 : 0.13),
      color = C(own.color ?? (of === 'wood' ? WOOD : STONE)),
      chance = mulberry32(own.seed),
      ease = detail ? 0 : of === 'wood' ? 0.006 : 0.02,
      floor = Math.min(high * 0.3, thick * 1.2),
      [x, z] = [long / 2, deep / 2],
      box = (builder, x0, x1, z0, z1, low, top, tint = color) =>
        flatPiece(builder, [[x0, z1], [x1, z1], [x1, z0], [x0, z0]], { low, high: top, ease, tone: 1 + (chance() - 0.5) * 0.1 }, tint); // prettier-ignore
    within(into, of, own, builder => {
      box(builder, -x + thick, x - thick, -z + thick, z - thick, -sunk, floor);
      for (const s of [-1, 1]) {
        box(builder, -x, x, ...(s < 0 ? [-z, -z + thick] : [z - thick, z]), -sunk, high);
        box(builder, ...(s < 0 ? [-x, -x + thick] : [x - thick, x]), -z + thick, z - thick, -sunk, high - (of === 'wood' ? 0 : 0.004));
      }
    });
    const level = floor + (high - floor) * full * 0.95;
    if (full)
      within(into, 'stone', own, builder =>
        sampleSurface(builder, 1, 1, (u, v) => [(u - 0.5) * (long - thick * 1.9), level, (v - 0.5) * (deep - thick * 1.9)], C(own.water)),
      );
    return {
      rim: standAt(own, [0, high, 0], long, deep),
      inside: standAt(own, [0, full ? level : floor, 0], long - 2 * thick, deep - 2 * thick),
    };
  },
);

/**
 * A bale of straw or hay in its cords, lying, its length across: pressed square, or `round`, as it is rolled. It is drawn in at each cord and stalks
 * stand out of it. Its joint: `top`.
 */
export const bale = definePart(
  'bale',
  {
    long: [1.1, 0.2, 6, 'm'],
    wide: [0.55, 0.1, 5, 'm'], // from front to back
    high: [null, 0.1, 5, 'm'], // null, as wide as it is, if round, or a little less
    round: [false],
    cords: [2, 0, 12],
    ragged: [0.025, 0, 0.5, 'm'], // how far its face is from even
    stalks: [24, 0, 400], // that stand out of it
    straw: [STRAW],
    cord: [HEMP],
  },
  (into, own) => {
    const { long, wide, round, cords, ragged, detail } = own,
      high = own.high ?? (round ? wide : wide * 0.8),
      chance = mulberry32(own.seed),
      color = C(own.straw),
      around = [20, 12, 6][detail] ?? 6,
      along = detail > 1 ? 1 : cords * 3 + 3,
      square = round ? 1 : 0.34, // the lower, the squarer: the exponent of what a corner is rounded by
      ties = Array.from({ length: cords }, (_, i) => (i + 1) / (cords + 1)),
      stray = Array.from({ length: (around + 1) * (along + 1) }, () => (chance() - 0.5) * 2 * ragged),
      power = v => Math.sign(v) * Math.abs(v) ** square,
      // a point of its skin: `u` along it, `v` round it
      skin = (u, v, more = 0) => {
        const angle = v * TAU,
          tied = detail > 1 ? 0 : Math.max(0, ...ties.map(t => 1 - Math.abs(u - t) * (along * 0.9))) * 0.035,
          end = Math.min(u, 1 - u) < 1e-6 ? 0.03 : 0,
          uneven = stray[(Math.round(v * around) % around) + Math.round(u * along) * (around + 1)] ?? 0,
          reach = more - tied - end + uneven;
        return [
          (u - 0.5) * long,
          Math.max(0, high / 2 + power(Math.cos(angle)) * (high / 2 + reach)),
          power(Math.sin(angle)) * (wide / 2 + reach),
        ];
      },
      shade = () => toned(color, 0.82 + chance() * 0.36);
    within(into, 'cloth', own, builder => {
      sampleSurface(builder, along, around, skin, shade);
      for (const tip of [0, 1])
        sampleSurface(
          builder,
          1,
          around,
          (u, v) => {
            const [x, y, z] = skin(tip, v);
            return u ? [x, y, z] : [x + (tip ? 0.02 : -0.02), high / 2, 0];
          },
          shade,
          { flip: tip === 1 },
        );
      if (detail > 1) return;
      const cord = C(own.cord);
      for (const t of ties) {
        const ring = Array.from({ length: around }, (_, k) => skin(t, k / around, 0.028)).map(([x, y, z]) => [x, Math.max(0.012, y), z]);
        bentRod(builder, ring, { thick: 0.022, sides: detail ? 4 : 6, closed: true, twist: 0.3 }, cord);
      }
      for (let i = 0; i < own.stalks / (detail ? 2 : 1); i++) {
        const from = skin(chance(), chance(), -0.02),
          to = [
            from[0] + (chance() - 0.5) * 0.12,
            Math.max(0, from[1] + (from[1] / high - 0.4) * 0.09),
            from[2] + Math.sign(from[2]) * 0.05 * chance(),
          ];
        bentRod(builder, [from, to], { thick: 0.005, sides: 3 }, shade());
      }
    });
    return { top: standAt(own, [0, high, 0], long, wide * 0.8) };
  },
);

/** Straw or hay strewn over a floor: a thin, uneven bed that runs out at its rim, and loose stalks on it and past it. Its joint: `top`. */
export const strewnStraw = definePart(
  'strewnStraw',
  {
    wide: [3, 0.2, 120, 'm'],
    deep: [2, 0.2, 120, 'm'],
    high: [0.05, 0.005, 1, 'm'],
    bed: [true], // whether it covers the floor, or lies in single stalks
    round: [false], // whether that is a round heap, `high` in its middle, as hay thrown down for a horse, or even over a stall
    stalks: [60, 0, 6000],
    long: [0.32, 0.03, 2, 'm'], // a stalk
    straw: [STRAW],
  },
  (into, own) => {
    const { wide, deep, high, bed, round, long, detail } = own,
      chance = mulberry32(own.seed),
      color = C(own.straw),
      cell = Math.min([0.32, 0.7, 1.6][detail] ?? 1.6, round ? wide / 7 : Infinity),
      columns = Math.min(64, Math.max(3, Math.round(wide / cell))),
      rows = Math.min(64, Math.max(3, Math.round(deep / cell))),
      shade = () => toned(color, 0.72 + chance() * 0.42);
    within(into, 'cloth', own, builder => {
      if (bed)
        sampleSurface(
          builder,
          columns,
          rows,
          (u, v) => {
            const rim = u === 0 || v === 0 || u === 1 || v === 1,
              inward = rim ? chance() * 0.35 : 0,
              reach = 1 - (inward * cell) / Math.max(wide, deep);
            if (round) {
              // the square's rings become the heap's
              const [across, along] = [2 * u - 1, 2 * v - 1],
                out = Math.max(Math.abs(across), Math.abs(along)),
                off = (out && out / Math.hypot(across, along)) * reach * (0.9 + 0.2 * chance());
              return [(across * off * wide) / 2, rim ? 0.002 : high * (1 - out ** 1.6) * (0.8 + 0.3 * chance()), (along * off * deep) / 2];
            }
            return [(u - 0.5) * wide * reach, rim ? 0.002 : high * (0.35 + 0.65 * chance()), (v - 0.5) * deep * reach];
          },
          shade,
          { blend: true },
        );
      for (let i = 0; i < own.stalks / 2 ** detail; i++) {
        const x = (chance() - 0.5) * wide,
          z = (chance() - 0.5) * deep,
          angle = chance() * TAU,
          half = (long / 2) * (0.6 + chance() * 0.6),
          up = (bed ? high : 0) + 0.006,
          tilt = chance() * 0.05;
        bentRod(
          builder,
          [
            [x - Math.cos(angle) * half, up, z - Math.sin(angle) * half],
            [x + Math.cos(angle) * half, up + tilt, z + Math.sin(angle) * half],
          ],
          { thick: 0.008, sides: 3, across: [0, 1, 0] },
          shade(),
        );
      }
    });
    return { top: standAt(own, [0, high, 0], wide, deep) };
  },
);

/** A plough of crooked timbers with a forged share, unyoked, its share at its place and its beam to its front. Joint: `beam`, where a yoke is made fast. */
export const plough = definePart(
  'plough',
  {
    wood: [0x746044], // its beam and handles
    dark: [0x57432e], // its stock and sole, of heartwood
    grip: [0x9d815a], // where hands have worn the handles
    iron: [0x55514a],
  },
  (into, own) => {
    const { wood, dark, grip, iron } = own;
    within(into, 'wood', own, builder => buildPlough(builder, { tones: { oak: wood, heartwood: dark, grip, iron } }));
    return { beam: standAt(own, [0, 0.56, 0.92], 0.93, 0.1) };
  },
);
