/**
 * The machines of a kitchen that feeds hundreds: a kettle that tilts, an oven of many trays, a washer with a hood that lifts, a tap for tea or for juice, the
 * ducts under its ceiling and the drains in its floor. Each stands upright at its joint, x across and its front, where one works at it, to +z.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { airDuct, steamOven } from 'roamwright/geometry/props/canteen-machine-parts.js';
 *
 * const into = new GeometryBuilder();
 * steamOven(into, { high: 1.9, trays: 10 });
 * airDuct(into, { long: 8, round: true, wide: 0.35 }); // it hangs under its joint, along x
 * ```
 *
 * @level part
 * @need a boiling kettle, a steam oven, a dishwasher, a tea urn, a juice dispenser, an air duct, a floor drain
 * @module
 */
import { Matrix4 } from 'three';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { OVER, UNDER, standAt, within } from './craft.js';
import { metalBench, RUBBER, STEEL } from './sheet-metal.js';
import { letterRow } from './stroke-letters.js';
import { turned, turnedAt } from './turned.js';

const DARK = 0x1a1c1e,
  EMBER = 0xffb45a, // a lamp in an oven
  DIGITS = 0xff5a3a,
  OVEN_PANE = 0x6e7674,
  TAP_BOWL = 0xdfe8e8,
  HANGER = 0xd8dad8;

/** A great kettle hung between two pillars, which tilts to be poured out, with a lid and a wheel. Joints: `inside`, `lip`. */
export const tiltKettle = definePart(
  'tiltKettle',
  {
    wide: [1.2, 0.4, 4, 'm'],
    deep: [0.85, 0.3, 3, 'm'],
    high: [0.92, 0.3, 2, 'm'],
    pillar: [0.2, 0.05, 1, 'm'],
    opened: [1.1, 0, 1.9, 'radians'], // how far its lid stands up
    full: [0.7, 0, 1],
    drink: [0xa8582a],
    color: [STEEL],
  },
  (into, own) => {
    const { wide, deep, high, pillar, opened, full, drink, color, detail } = own,
      radius = Math.min((wide - pillar * 2) / 2 - 0.02, deep / 2),
      sides = [36, 18, 10][detail],
      belly = radius * 0.72,
      foot = Math.max(0.12, high - 0.04 - radius * 1.5);
    within(into, 'polished', own, builder => {
      const { casing, tube } = metalBench(builder, own, color);
      for (const s of [-1, 1]) {
        const x = s * (wide / 2 - pillar / 2);
        casing([x - pillar / 2, 0.06, -deep * 0.36], [x + pillar / 2, high, deep * 0.36]);
        casing([x - pillar * 0.35, 0, -deep * 0.3], [x + pillar * 0.35, 0.06, deep * 0.3], { tone: 0.4, against: OVER });
      }
      turned(
        builder,
        [
          ...[[0, foot, 0.6], [belly * 0.6, foot + 0.02, 0.7], [radius * 0.93, foot + radius * 0.42, 0.85], [radius, foot + radius * 0.75], [radius, high - 0.03]], // prettier-ignore
          ...[[radius + 0.02, high - 0.03], [radius + 0.02, high], [radius - 0.015, high], [radius - 0.015, high - radius * 1.1, 0.6], [0, high - radius * 1.25, 0.6]], // prettier-ignore
        ],
        { sides },
        C(color),
      );
      const lid = new Matrix4().makeTranslation(0, high + 0.01, -radius).multiply(new Matrix4().makeRotationX(-opened));
      lid.multiply(new Matrix4().makeTranslation(0, 0, radius));
      turnedAt(builder, lid, [[radius - 0.01, 0.0, 0.7], [radius + 0.015, 0], [radius + 0.015, 0.02], [radius * 0.5, 0.06], [0, 0.07]], { sides }, C(color)); // prettier-ignore
      turnedAt(builder, lid, [[0, 0.004, 0.75], [radius - 0.01, 0.0, 0.75]], { sides }, C(color)); // prettier-ignore
      // the pipe that lets out what is in it, and the wheel that tilts it
      tube([[0, foot + 0.1, radius * 0.7], [0, foot + 0.06, deep / 2 + 0.08], [0, foot - 0.02, deep / 2 + 0.1]], { thick: 0.05, bend: 0.04 }); // prettier-ignore
      const [wx, wy, wz] = [wide / 2 - pillar / 2, high * 0.62, deep * 0.36 + 0.05],
        spokes = detail ? 6 : 14,
        rim = Array.from({ length: spokes }, (_, i) => {
          const angle = (i / spokes) * Math.PI * 2;
          return [wx + Math.cos(angle) * 0.085, wy + Math.sin(angle) * 0.085, wz];
        });
      tube(rim, { thick: 0.016, closed: true });
      for (const [dx, dy] of [[1, 0], [0, 1]]) tube([[wx - dx * 0.085, wy - dy * 0.085, wz], [wx + dx * 0.085, wy + dy * 0.085, wz]], { thick: 0.01 }); // prettier-ignore
      tube([[wx, wy, deep * 0.36], [wx, wy, wz]], { thick: 0.02 }); // prettier-ignore
    });
    if (full)
      within(
        into,
        'cloth',
        own,
        builder =>
        turned(builder, [[radius - 0.016, high - radius * 1.1 * (1 - full) - 0.05], [0, high - radius * 1.1 * (1 - full) - 0.045]], { sides }, C(drink)), // prettier-ignore
      );
    return {
      inside: standAt(own, [0, high - radius * 1.1 * (1 - full) - 0.05, 0], radius * 1.6, radius * 1.6),
      lip: standAt(own, [0, high, radius]),
    };
  },
);

/** An oven for many trays, with a glass door, a lamp in it and its switches beside the door. Joints: `trays`, from the lowest, `top`, `flame`. */
export const steamOven = definePart(
  'steamOven',
  {
    wide: [0.9, 0.4, 3, 'm'],
    deep: [0.8, 0.3, 2, 'm'],
    high: [1.75, 0.4, 3, 'm'],
    stand: [0.6, 0.05, 1.5, 'm'], // how high the oven itself begins
    trays: [6, 0, 30],
    panel: [0.18, 0.05, 1, 'm'], // how broad the strip with its switches is
    baked: [[0xb87a3a, 0x8f4f24]], // what is on its trays
    lit: [true],
    glow: [EMBER],
    color: [STEEL],
  },
  (into, own) => {
    const { wide, deep, high, stand, trays, panel, baked, lit, glow, color, detail } = own,
      [x, z] = [wide / 2, deep / 2],
      [left, right] = [-x + 0.05, x - panel],
      [low, top] = [stand + 0.07, high - 0.07],
      heights = Array.from({ length: trays }, (_, i) => low + 0.05 + ((top - low - 0.08) * i) / trays);
    within(into, 'polished', own, builder => {
      const { casing, tube, plate } = metalBench(builder, own, color);
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) tube([[sx * (x - 0.03), 0, sz * (z - 0.04)], [sx * (x - 0.03), stand, sz * (z - 0.04)]], { thick: 0.045 }); // prettier-ignore
      casing([-x + 0.02, stand * 0.32, -z + 0.03], [x - 0.02, stand * 0.32 + 0.02, z - 0.03], { tone: 0.8 });
      casing([-x, stand, -z], [left, high, z]);
      casing([right, stand, -z], [x, high, z]);
      casing([left, stand, -z], [right, low, z]);
      casing([left, top, -z], [right, high, z]);
      casing([left, low, -z], [right, top, -z + 0.03], { tone: 0.55 });
      tube([[right - 0.03, low + 0.12, z + 0.02], [right - 0.03, low + 0.12, z + 0.06], [right - 0.03, top - 0.12, z + 0.06], [right - 0.03, top - 0.12, z + 0.02]], { thick: 0.022, bend: 0.02 }); // prettier-ignore
      if (detail < 2) for (const y of heights) plate([left, y, 0], [right, y, 0], deep - 0.12, 0.012, { tone: 0.7 });
      for (const [i, y] of [0.3, 0.45].entries())
        turnedAt(
          builder,
          new Matrix4().makeRotationX(Math.PI / 2).setPosition((right + x) / 2, stand + (high - stand) * y, z),
          [[0.032, 0], [0.028, 0.022], [0, 0.022]], // prettier-ignore
          { sides: detail ? 6 : 16 },
          C(i ? DARK : color),
        );
    });
    within(into, 'cloth', own, builder => {
      const { casing, chance } = metalBench(builder, own, DARK),
        y = stand + (high - stand) * 0.72;
      casing([right + 0.03, y, z], [x - 0.03, y + 0.09, z + 0.004]);
      if (detail < 2)
        heights.forEach((at, i) => {
          if (i % 3 === 2) return; // some are empty
          const { casing: lay } = metalBench(builder, { ...own, seed: own.seed + i }, baked[i % baked.length]);
          for (let k = 0; k < (detail ? 2 : 5); k++) {
            const each = (right - left - 0.08) / (detail ? 2 : 5);
            lay([left + 0.04 + k * each, at + 0.006, -z * 0.7], [left + 0.03 + (k + 0.9) * each, at + 0.03 + 0.012 * chance(), z * 0.78]);
          }
        });
    });
    within(into, 'clear', own, builder => metalBench(builder, own, OVEN_PANE).casing([left, low, z - 0.012], [right, top, z]));
    if (lit)
      within(into, 'glow', own, builder => {
        metalBench(builder, own, glow).casing([left + 0.01, low + 0.02, -z + 0.031], [left + 0.03, top - 0.02, -z + 0.05]);
      });
    if (!detail) {
      const at = standAt(own, [(right + x) / 2, stand + (high - stand) * 0.72 + 0.028, z + 0.004]).at;
      letterRow(into, { at, bone: own.bone, text: '180', high: 0.034, of: 'glow', color: DIGITS });
    }
    return {
      trays: heights.map(y => standAt(own, [(left + right) / 2, y, 0], right - left, deep - 0.12)),
      top: standAt(own, [0, high, 0], wide, deep),
    };
  },
);

/** A washer for dishes with a hood that is pulled down over the rack, and a bench on either side. Joints: `rack` (where one stands), `benches`, left and right. */
export const hoodWasher = definePart(
  'hoodWasher',
  {
    wide: [0.68, 0.3, 2, 'm'],
    deep: [0.72, 0.3, 2, 'm'],
    high: [0.86, 0.4, 1.5, 'm'], // of its bench
    bench: [1.1, 0, 5, 'm'], // how long the bench on either side is; 0 for none
    lifted: [0.42, 0, 1, 'm'],
    hood: [0.46, 0.2, 1, 'm'],
    color: [STEEL],
  },
  (into, own) => {
    const { wide, deep, high, bench, lifted, hood, color, detail } = own,
      [x, z] = [wide / 2, deep / 2],
      low = high + 0.02 + lifted;
    within(into, 'polished', own, builder => {
      const { casing, tube, plate } = metalBench(builder, own, color);
      casing([-x, 0.12, -z], [x, high, z]);
      casing([-x + 0.04, 0, -z + 0.04], [x - 0.04, 0.12, z - 0.06], { tone: 0.4, against: OVER });
      casing([-x * 0.86, high, -z + 0.02], [x * 0.86, high + 1.05, -z + 0.09]);
      // the hood: four walls and a lid, open below
      for (const s of [-1, 1]) {
        casing([s * x - 0.012, low, -z + 0.1], [s * x + 0.012, low + hood, z]);
      }
      casing([-x, low, z - 0.02], [x, low + hood, z]);
      casing([-x, low, -z + 0.1], [x, low + hood, -z + 0.12]);
      casing([-x - 0.012, low + hood, -z + 0.1], [x + 0.012, low + hood + 0.02, z]);
      tube([[-x - 0.05, low + 0.06, -z + 0.12], [-x - 0.05, low + 0.06, z + 0.06], [x + 0.05, low + 0.06, z + 0.06], [x + 0.05, low + 0.06, -z + 0.12]], { thick: 0.024, bend: 0.05 }); // prettier-ignore
      if (bench)
        for (const s of [-1, 1]) {
          const far = s * (x + bench);
          casing([Math.min(s * x, far), high - 0.04, -z + 0.02], [Math.max(s * x, far), high, z - 0.04]);
          plate([s * x, high + 0.05, -z + 0.026], [far, high + 0.05, -z + 0.026], 0.012, 0.1);
          for (const sz of [-1, 1]) tube([[far - s * 0.05, 0, sz * (z - 0.1)], [far - s * 0.05, high - 0.04, sz * (z - 0.1)]], { thick: 0.04 }); // prettier-ignore
          if (!detail) tube([[s * x, 0.25, 0], [far - s * 0.05, 0.25, 0]], { thick: 0.028 }); // prettier-ignore
        }
    });
    within(into, 'cloth', own, builder =>
      metalBench(builder, own, DARK).casing([x * 0.2, high - 0.13, z], [x * 0.86, high - 0.06, z + 0.004]),
    );
    const beside = s => standAt(own, [s * (x + bench / 2), high, -0.01], bench, deep - 0.08);
    return { rack: standAt(own, [0, high, 0.02], wide * 0.9, deep * 0.8), benches: bench ? [beside(-1), beside(1)] : [] };
  },
);

/** What drinks are drawn from: closed urns of steel, or tanks one sees the drink in, side by side on one foot, a tap to each over a grate. Joints: `taps`, `cups` (where a cup stands under each). */
export const drinksTap = definePart(
  'drinksTap',
  {
    tanks: [2, 1, 8],
    each: [0.26, 0.08, 1.5, 'm'], // across one of them
    deep: [0.42, 0.15, 2, 'm'],
    high: [0.62, 0.2, 3, 'm'],
    foot: [0.2, 0.05, 0.8, 'm'], // how high the tanks begin: room for a cup
    seen: [true], // tanks of clear stuff; false for urns of steel
    round: [false],
    drinks: [[0xe08a1e, 0xb3202c, 0xe9d27a]],
    full: [0.75, 0, 1],
    color: [STEEL],
  },
  (into, own) => {
    const { tanks, each, deep, high, foot, seen, round, drinks, full, color, detail } = own,
      wide = tanks * each,
      [x, z] = [wide / 2, deep / 2],
      middles = Array.from({ length: tanks }, (_, i) => (i + 0.5) * each - x),
      back = -z + deep * 0.32,
      half = each * 0.44,
      tall = high - foot - 0.05,
      shape = (builder, [shrink, from, to], shade, i) => {
        if (round)
          turned(builder, [[0, from], [half - shrink, from], [half - shrink, to], [0, to]], { sides: detail ? 10 : 24, at: [middles[i], 0, back] }, C(shade)); // prettier-ignore
        else
          metalBench(builder, own, shade).casing(
            [middles[i] - half + shrink, from, back - deep * 0.3 + shrink],
            [middles[i] + half - shrink, to, back + deep * 0.3 - shrink],
          );
      };
    within(into, 'polished', own, builder => {
      const { casing, tube, plate } = metalBench(builder, own, color);
      casing([-x, 0, -z], [x, 0.03, z]);
      casing([-x, 0.03, -z], [x, foot, back]);
      casing([-x, foot - 0.02, -z], [x, foot, back + deep * 0.3]);
      middles.forEach((middle, i) => {
        if (!seen) shape(builder, [0, foot, foot + tall], color, i);
        const front = back + (round ? half : deep * 0.3);
        tube([[middle, foot + 0.045, front - 0.01], [middle, foot + 0.045, front + 0.05], [middle, foot - 0.015, front + 0.05]], { thick: 0.022, bend: 0.015 }); // prettier-ignore
        plate([middle, foot + 0.05, front + 0.05], [middle, foot + 0.1, front + 0.06], 0.014, 0.008);
        if (!detail) for (let k = 0; k < 7; k++) plate([middle - half + (k / 6) * half * 2, 0.032, back + 0.02], [middle - half + (k / 6) * half * 2, 0.032, z - 0.02], 0.004, 0.004, { ease: 0, tone: 0.5 }); // prettier-ignore
      });
    });
    within(into, 'cloth', own, builder =>
      middles.forEach((_, i) => {
        if (seen && full) shape(builder, [0.006, foot + 0.004, foot + tall * full], drinks[i % drinks.length], i);
        shape(builder, [-0.004, foot + tall, foot + tall + 0.035], RUBBER, i);
      }),
    );
    if (seen) within(into, 'clear', own, builder => middles.forEach((_, i) => shape(builder, [0, foot, foot + tall], TAP_BOWL, i)));
    const mouth = back + (round ? half : deep * 0.3) + 0.05;
    return {
      taps: middles.map(middle => standAt(own, [middle, foot - 0.015, mouth])),
      cups: middles.map(middle => standAt(own, [middle, 0.034, mouth], each * 0.6, 0.12)),
    };
  },
);

/** A duct for air under a ceiling, along x, square or round, in lengths with a flange between them, hung on rods, with gratings that blow. It hangs from its joint, `drop` metres under it. Joints: `ends`, `mouths`. */
export const airDuct = definePart(
  'airDuct',
  {
    long: [6, 0.3, 200, 'm'],
    wide: [0.5, 0.05, 4, 'm'],
    high: [0.35, 0.05, 4, 'm'],
    round: [false], // of `wide` across
    drop: [0.12, 0, 6, 'm'],
    every: [1.5, 0.3, 12, 'm'], // from one flange to the next
    mouths: [2.6, 0, 60, 'm'], // from one grating to the next; 0 for none
    of: ['polished'],
    color: [0xa9aeb0],
  },
  (into, own) => {
    const { long, wide, round, drop, every, mouths, of, color, detail } = own,
      high = round ? wide : own.high,
      half = long / 2,
      middle = -drop - high / 2,
      lengths = Math.max(1, Math.round(long / every)),
      many = mouths ? Math.max(1, Math.round(long / mouths)) : 0,
      blows = Array.from({ length: many }, (_, i) => ((i + 0.5) / many - 0.5) * long);
    within(into, of, own, builder => {
      const { casing, tube } = metalBench(builder, own, color),
        flange = (x, more) => {
          if (round)
            tube([[x - 0.012, middle, 0], [x + 0.012, middle, 0]], { thick: wide + more * 2 }); // prettier-ignore
          else
            casing([x - 0.012, middle - high / 2 - more, -wide / 2 - more], [x + 0.012, middle + high / 2 + more, wide / 2 + more], {
              tone: 0.92,
            });
        };
      for (let i = 0; i < lengths; i++) {
        const [from, to] = [i, i + 1].map(k => -half + (k * long) / lengths);
        if (round)
          turnedAt(builder, new Matrix4().makeRotationZ(-Math.PI / 2).setPosition(from, middle, 0), [[0, 0], [wide / 2, 0], [wide / 2, to - from], [0, to - from]], { sides: [22, 12, 8][detail] }, C(color)); // prettier-ignore
        else casing([from, middle - high / 2, -wide / 2], [to, middle + high / 2, wide / 2]);
        if (detail > 1) continue;
        if (i) flange(from, 0.018);
        const at = (from + to) / 2;
        for (const s of [-1, 1]) tube([[at, middle, s * (wide / 2 + 0.012)], [at, 0, s * (wide / 2 + 0.012)]], { thick: 0.008 }); // prettier-ignore
      }
    });
    if (detail < 2 && blows.length)
      within(into, 'cloth', own, builder => {
        const { casing } = metalBench(builder, own, HANGER),
          broad = round ? wide * 0.4 : wide * 0.72;
        for (const x of blows) {
          const y = middle - high / 2 - (round ? -high * 0.03 : 0.006);
          casing([x - 0.28, y, -broad / 2], [x + 0.28, y + 0.02, broad / 2]);
          for (let k = 0; k < (detail ? 0 : 6); k++)
            casing([x - 0.25, y - 0.003, (k / 5 - 0.5) * broad * 0.8 - 0.012], [x + 0.25, y, (k / 5 - 0.5) * broad * 0.8 + 0.012], { tone: 0.3, against: OVER }); // prettier-ignore
        }
      });
    return {
      ends: [-half, half].map(x => standAt(own, [x, middle, 0])),
      mouths: blows.map(x => standAt(own, [x, middle - high / 2, 0], 0.56, wide)),
    };
  },
);

/** A gutter in the floor under a grate of bars. It lies in its joint's floor, a finger over it. Joint: `top`. */
export const floorDrain = definePart(
  'floorDrain',
  {
    long: [1.2, 0.1, 30, 'm'],
    wide: [0.25, 0.05, 1.5, 'm'],
    bar: [0.03, 0.008, 0.3, 'm'], // from one bar to the next
    rim: [0.02, 0.004, 0.2, 'm'],
    color: [STEEL],
  },
  (into, own) => {
    const { long, wide, bar, rim, color, detail } = own,
      [x, z] = [long / 2, wide / 2],
      over = 0.006;
    within(into, 'cloth', own, builder => metalBench(builder, own, DARK).casing([-x, 0, -z], [x, 0.002, z], { against: UNDER }));
    within(into, 'polished', own, builder => {
      const { casing } = metalBench(builder, own, color);
      for (const s of [-1, 1]) {
        casing([-x, 0, s > 0 ? z - rim : -z], [x, over, s > 0 ? z : -z + rim], { against: UNDER });
        casing([s > 0 ? x - rim : -x, 0, -z + rim], [s > 0 ? x : -x + rim, over, z - rim], { against: UNDER });
      }
      const bars = detail ? 0 : Math.floor((long - rim * 2) / bar);
      for (let i = 1; i < bars; i++) {
        const at = -x + rim + (i / bars) * (long - rim * 2);
        casing([at - 0.004, 0, -z + rim], [at + 0.004, over - 0.001, z - rim], { ease: 0, against: UNDER });
      }
    });
    return { top: standAt(own, [0, over, 0], long, wide) };
  },
);
