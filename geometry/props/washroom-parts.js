/**
 * What one changes, washes and leaves one's things at: lockers, a bench under pegs, a row of taps over a channel or a trough, a row of showers, a rack
 * with a pair of shoes in each of its places. Each stands with a wall behind it, its front to +z.
 *
 * ```js
 * import { changingBench, lockers, shoeRack, tapRow } from 'roamwright/geometry/props/washroom-parts.js';
 *
 * lockers(into, { across: 8, tiers: 2, ajar: 0.1, metal: 0x4d6b86 });
 * changingBench(into, { wide: 2.4, sides: 2 }); // free in the middle of a room, pegs to both sides
 * tapRow(into, { taps: 5, stools: true }); // one sits to wash one's feet
 * tapRow(into, { taps: 4, stools: false, up: 0.75, high: 1.1 }); // a school's washing trough
 * shoeRack(into, { across: 6, down: 4, full: 0.6 });
 * ```
 *
 * @level part
 * @need lockers, a changing bench, showers, a row of taps or a shoe rack
 * @module
 */
import { mulberry32, seedOfText } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { joinersBench, standAt, within } from './craft.js';
import { WOODEN } from './plank-top.js';
import { STEEL, metalBench } from './sheet-metal.js';
import { timber } from './timber.js';

// The two casing plates have already taken their colours from this stream when the builder starts the doors.
const angleOfDoor = (chance, ajar) => (chance() < ajar ? 0.5 + chance() * 1.3 : 0);

/**
 * The floor occupied by the lockers and their doors at their actual angles.
 *
 * @param {object} options The locker recipe's dimensions, door settings and seed.
 * @returns {object} Width, depth and height in metres, measured from the back.
 */
export function lockerRoom(options) {
  const { seed = 1, lockers: own = {} } = options,
    { across = 6, each = 0.3, tiers = 1, foot = 0.1, high = 1.8, deep = 0.48, ajar = 0.08 } = { ...options, ...own },
    chance = mulberry32(own.seed ?? (seed ^ seedOfText('lockers')) >>> 0),
    broad = each - 0.012;
  chance();
  if (foot) chance();
  let front = 0.02,
    over = 0;
  for (let i = 0; i < across * tiers; i++) {
    const angle = angleOfDoor(chance, ajar);
    front = Math.max(front, Math.sin(angle) * broad);
    if (i < tiers) over = Math.max(over, -Math.cos(angle) * broad);
  }
  return { wide: across * each + 2 * over, deep: deep + front, high, back: 0 };
}

/** Lockers side by side and over each other, some of their doors ajar. Joints: `top`, `insides` of those that stand open. */
export const lockers = definePart(
  'lockers',
  {
    across: [6, 1, 80],
    tiers: [1, 1, 8],
    each: [0.3, 0.1, 2, 'm'], // the breadth of one
    high: [1.8, 0.2, 4, 'm'],
    deep: [0.48, 0.1, 2, 'm'],
    foot: [0.1, 0, 0.6, 'm'],
    ajar: [0.08, 0, 1], // the share of them whose door stands open
    vents: [true], // slots at the head and the foot of each door
    metal: [0x8d979c],
    doors: [null], // the colors of the doors, taken by turns; null, as the case
    trim: [STEEL], // of the handles
    dark: [0x2c3032], // what one sees within, and the slots
  },
  (into, own) => {
    const { across, tiers, each, high, deep, foot, ajar, vents, metal, doors, trim, dark, detail } = own,
      wide = across * each,
      tall = (high - foot) / tiers,
      colors = [doors ?? metal].flat(),
      insides = [];
    within(into, 'iron', own, builder => {
      const { casing, plate, chance } = metalBench(builder, own, metal),
        leaves = colors.map((color, i) => metalBench(builder, { seed: own.seed + i, detail }, color)),
        black = metalBench(builder, own, dark),
        bright = metalBench(builder, own, trim);
      casing([-wide / 2, foot, 0], [wide / 2, high, deep - 0.02]);
      if (foot) casing([-wide / 2 + 0.02, 0, 0.02], [wide / 2 - 0.02, foot, deep - 0.06], { tone: 0.5 });
      for (let i = 0; i < across; i++)
        for (let tier = 0; tier < tiers; tier++) {
          const x = -wide / 2 + i * each,
            y = foot + tier * tall,
            leaf = leaves[(i + tier) % leaves.length],
            open = angleOfDoor(chance, ajar),
            [cos, sin] = [Math.cos(open), Math.sin(open)],
            // a place on the door: `u` from its hinge, `off` before it
            on = (u, up, off) => [x + 0.006 + u * cos - off * sin, y + up, deep - 0.015 + u * sin + off * cos],
            broad = each - 0.012,
            turned = { across: [cos, 0, sin] };
          if (open) {
            black.plate([x + each / 2, y + 0.01, deep - 0.018], [x + each / 2, y + tall - 0.01, deep - 0.018], each - 0.03, 0.004);
            insides.push(standAt(own, [x + each / 2, y + 0.01, deep / 2], each - 0.03, deep - 0.06, { high: tall - 0.03 }));
          }
          leaf.plate(on(broad / 2, 0.006, 0), on(broad / 2, tall - 0.006, 0), broad, 0.016, turned);
          if (detail > 1) continue;
          bright.plate(
            on(broad * 0.86, tall * 0.48, 0.014),
            on(broad * 0.86, tall * 0.48 + Math.min(0.12, tall * 0.2), 0.014),
            0.02,
            0.014,
            turned,
          );
          if (vents && !detail)
            for (const from of [0.07, tall - 0.13])
              for (let slot = 0; slot < 3; slot++)
                black.plate(on(broad * 0.28, from + slot * 0.025, 0.0085), on(broad * 0.72, from + slot * 0.025, 0.0085), 0.007, 0.002, {
                  across: [0, 1, 0],
                });
        }
      // the joints between them, seen where the doors are shut
      plate([-wide / 2, high + 0.004, deep / 2 - 0.01], [wide / 2, high + 0.004, deep / 2 - 0.01], deep, 0.008);
    });
    return { insides, top: standAt(own, [0, high + 0.008, deep / 2], wide, deep) };
  },
);

/** A slatted bench with a row of pegs over it, at a wall or, with two sides, free in a room. Joints: `seats`, one a side; `pegs`. */
export const changingBench = definePart(
  'changingBench',
  {
    wide: [2, 0.4, 20, 'm'],
    high: [0.44, 0.2, 0.8, 'm'],
    deep: [0.38, 0.15, 1, 'm'],
    sides: [1, 1, 2],
    slats: [3, 1, 10],
    pegs: [1.65, 0, 2.6, 'm'], // how high they are; 0 for none
    every: [0.25, 0.08, 2, 'm'],
    metal: [0x5c6468],
    ...WOODEN,
    wood: [0xb48a57],
  },
  (into, own) => {
    const { wide, high, deep, sides, slats, pegs, every, metal, wood } = own,
      ways = sides === 2 ? [1, -1] : [1],
      count = pegs ? Math.max(1, Math.floor((wide - 0.1) / every)) : 0,
      hung = [],
      stands = Math.max(2, Math.ceil(wide / 1.6) + 1),
      off = sides === 2 ? 0.03 : 0;
    within(into, 'wood', own, builder => {
      const { board } = joinersBench(builder, own, wood),
        each = deep / slats;
      for (const way of ways) {
        for (let i = 0; i < slats; i++) {
          const z = way * (off + (i + 0.5) * each);
          board([-wide / 2, high - 0.014, z], [wide / 2, high - 0.014, z], each - 0.014, 0.028);
        }
        if (pegs)
          board([-wide / 2, pegs, way * 0.012 + way * off * 0.6], [wide / 2, pegs, way * 0.012 + way * off * 0.6], 0.11, 0.022, {
            across: [0, 1, 0],
          });
      }
    });
    within(into, 'iron', own, builder => {
      const { plate, tube } = metalBench(builder, own, metal);
      for (let i = 0; i < stands; i++) {
        const x = -wide / 2 + 0.12 + (i * (wide - 0.24)) / (stands - 1);
        if (pegs && sides === 2) plate([x, 0, 0], [x, pegs + 0.06, 0], 0.035, 0.035);
        for (const way of ways) {
          plate([x, 0, way * (deep + off - 0.05)], [x, high - 0.03, way * (deep + off - 0.05)], 0.035, 0.035);
          plate([x, high - 0.045, way * off], [x, high - 0.045, way * (deep + off - 0.03)], 0.035, 0.03);
          if (sides === 1) plate([x, 0, 0.03], [x, high - 0.03, 0.03], 0.035, 0.035);
        }
      }
      for (const way of ways)
        for (let i = 0; i < count; i++) {
          const x = (i - (count - 1) / 2) * every,
            z = way * (0.022 + off * 0.6);
          tube(
            [
              [x, pegs + 0.01, z],
              [x, pegs - 0.015, z + way * 0.045],
              [x, pegs + 0.02, z + way * 0.07],
            ],
            { thick: 0.012, bend: 0.015 },
          );
          hung.push(standAt(own, [x, pegs, z + way * 0.05], undefined, undefined, { turn: way < 0 ? Math.PI : 0 }));
        }
    });
    return {
      seats: ways.map(way => standAt(own, [0, high, way * (off + deep / 2)], wide, deep, { turn: way < 0 ? Math.PI : 0 })),
      pegs: hung,
    };
  },
);

/** Taps in a row on a low wall, over a channel in the floor or over a raised trough, with a stool before each or none. Joints: `places`, `ledge`. */
export const tapRow = definePart(
  'tapRow',
  {
    taps: [4, 1, 60],
    each: [0.75, 0.3, 3, 'm'],
    high: [0.95, 0.3, 3, 'm'], // of the wall they are on
    tap: [0.5, 0.15, 2.4, 'm'], // how high they are over what they run into
    up: [0, 0, 1.2, 'm'], // the trough's rim over the floor; 0 for a channel
    deep: [0.42, 0.15, 1.5, 'm'], // of the trough or the channel
    stools: [false],
    seat: [0.34, 0.15, 0.7, 'm'],
    of: ['stone'], // the stuff of the wall, the trough and the stools; 'polished', tiled or glazed; 'iron', steel
    color: [0xd9d4c8],
    metal: [STEEL],
    wet: [0x7f9296], // the floor of the channel or the trough
  },
  (into, own) => {
    const { taps, each, high, tap, up, deep, stools, seat, of, color, metal, wet, detail } = own,
      wide = taps * each,
      thick = 0.12,
      spots = Array.from({ length: taps }, (_, i) => (i - (taps - 1) / 2) * each),
      rim = up || 0.06,
      floor = up ? rim - 0.18 : 0.004,
      away = thick + deep + 0.36;
    within(into, of, own, builder => {
      const { casing } = metalBench(builder, own, color),
        ease = detail ? 0 : 0.008;
      casing([-wide / 2, 0, 0], [wide / 2, high, thick], { ease });
      casing([-wide / 2, 0, thick + deep - 0.05], [wide / 2, rim, thick + deep + 0.03], { ease });
      for (const side of [-1, 1]) {
        const x = side * (wide / 2 - 0.03);
        casing([x - 0.03, 0, thick], [x + 0.03, rim, thick + deep - 0.05], { ease });
      }
      if (stools)
        for (const x of spots) {
          casing([x - 0.16, seat - 0.07, away - 0.15], [x + 0.16, seat, away + 0.15], { ease: ease * 2 });
          casing([x - 0.11, 0, away - 0.1], [x + 0.11, seat - 0.07, away + 0.1], { ease, tone: 0.86 });
        }
    });
    within(into, 'polished', own, builder =>
      builder.box(0, floor - 0.004, thick + deep / 2 - 0.025, wide - 0.12, 0.004, deep - 0.05, C(wet)),
    );
    within(into, 'iron', own, builder => {
      const { tube } = metalBench(builder, own, metal),
        y = (up || 0) + tap;
      for (const x of spots) {
        tube(
          [
            [x, y, thick],
            [x, y, thick + 0.12],
            [x, y - 0.07, thick + 0.14],
          ],
          { thick: 0.028, bend: 0.03 },
        );
        tube(
          [
            [x, y, thick + 0.05],
            [x, y + 0.05, thick + 0.05],
          ],
          { thick: 0.022 },
        );
        if (detail < 2)
          tube(
            [
              [x - 0.035, y + 0.055, thick + 0.05],
              [x + 0.035, y + 0.055, thick + 0.05],
            ],
            { thick: 0.016 },
          );
      }
    });
    return {
      places: spots.map(x => standAt(own, [x, stools ? seat : 0, away], 0.32, 0.3, { turn: Math.PI })),
      ledge: standAt(own, [0, high, thick / 2], wide, thick),
    };
  },
);

/** Showers side by side with walls between them. Joint: `places`, the floor of each. */
export const showerRow = definePart(
  'showerRow',
  {
    showers: [4, 1, 40],
    each: [0.95, 0.5, 3, 'm'],
    deep: [1, 0.3, 3, 'm'],
    high: [2, 0.5, 3, 'm'], // of the walls between
    head: [2.1, 1, 3, 'm'],
    up: [0.12, 0, 0.6, 'm'], // how far those walls stand off the floor
    of: ['polished'], // 'clear' for glass
    color: [0xdfe3e2],
    metal: [STEEL],
    drain: [0x5b6264],
  },
  (into, own) => {
    const { showers, each, deep, high, head, up, of, color, metal, drain } = own,
      wide = showers * each,
      spots = Array.from({ length: showers }, (_, i) => (i - (showers - 1) / 2) * each);
    within(into, of, own, builder => {
      for (let i = 0; i <= showers; i++) builder.box(-wide / 2 + i * each, up, deep / 2, 0.03, high - up, deep, C(color));
    });
    within(into, 'iron', own, builder => {
      const { tube, plate } = metalBench(builder, own, metal),
        dark = metalBench(builder, own, drain);
      for (let i = 0; i <= showers; i++) {
        const x = -wide / 2 + i * each;
        plate([x, 0, deep - 0.02], [x, high + 0.008, deep - 0.02], 0.045, 0.045); // a little over the wall it holds
      }
      for (const x of spots) {
        tube(
          [
            [x, 1.1, 0.03],
            [x, head + 0.06, 0.03],
            [x, head + 0.06, 0.26],
            [x, head, 0.32],
          ],
          { thick: 0.022, bend: 0.06 },
        );
        tube(
          [
            [x, head + 0.005, 0.315],
            [x, head - 0.03, 0.335],
          ],
          { thick: 0.13 },
        );
        plate([x, 1.05, 0.02], [x, 1.2, 0.02], 0.12, 0.03);
        tube(
          [
            [x, 1.12, 0.03],
            [x, 1.12, 0.09],
          ],
          { thick: 0.05 },
        );
        dark.plate([x - 0.07, 0.003, deep * 0.45], [x + 0.07, 0.003, deep * 0.45], 0.14, 0.006);
      }
    });
    return { places: spots.map(x => standAt(own, [x, 0, deep / 2], each - 0.05, deep)) };
  },
);

/** Open places in rows, a pair of shoes in many of them. Joints: `places` that are empty, `top`. */
export const shoeRack = definePart(
  'shoeRack',
  {
    across: [6, 1, 60],
    down: [4, 1, 16],
    each: [0.25, 0.1, 1, 'm'],
    tall: [0.19, 0.08, 1, 'm'], // the height of one place
    deep: [0.32, 0.1, 1, 'm'],
    foot: [0.08, 0, 1, 'm'],
    full: [0.5, 0, 1], // the share of them with shoes in
    shoes: [[0x2a2422, 0x4a3426, 0x23272e, 0x8a8c8c, 0xd8d5cd, 0x33415a]],
    ...WOODEN,
    wood: [0xa57f52],
  },
  (into, own) => {
    const { across, down, each, tall, deep, foot, full, shoes, wood, detail } = own,
      wide = across * each,
      high = foot + down * tall,
      places = [],
      worn = [];
    within(into, 'wood', own, builder => {
      const { board, chance } = joinersBench(builder, own, wood),
        thick = 0.018;
      for (let i = 0; i <= across; i++) {
        const outer = i === 0 || i === across;
        board(
          [-wide / 2 + i * each, outer ? 0 : foot, deep / 2],
          [-wide / 2 + i * each, high - 0.002, deep / 2],
          outer ? thick * 1.4 : thick,
          deep - 0.004, // a little behind the edges of the shelves
        );
      }
      for (let i = 0; i <= down; i++) board([-wide / 2, foot + i * tall, deep / 2], [wide / 2, foot + i * tall, deep / 2], deep, thick);
      board([-wide / 2, foot + (down * tall) / 2, 0.008], [wide / 2, foot + (down * tall) / 2, 0.008], down * tall, 0.01, {
        across: [0, 1, 0],
        tone: 0.7,
      });
      for (let i = 0; i < across; i++)
        for (let row = 0; row < down; row++) {
          const spot = [-wide / 2 + (i + 0.5) * each, foot + row * tall + thick / 2, 0];
          if (chance() < full) worn.push([spot, shoes[Math.floor(chance() * shoes.length)], chance()]);
          else places.push(standAt(own, [spot[0], spot[1], deep / 2], each - thick, deep, { high: tall - thick }));
        }
    });
    within(into, 'cloth', own, builder => {
      for (const [[x, y], color, skew] of worn)
        for (const side of detail > 1 ? [0] : [-1, 1]) {
          const at = x + side * 0.052 + (skew - 0.5) * 0.02,
            broad = detail > 1 ? 0.17 : 0.082,
            paint = C(color),
            shape = { wide: broad, ease: detail ? 0 : 0.014, step: Infinity, end: 0.9, across: [1, 0, 0] };
          // its heel to the front, as one leaves it: the sole and toe low, the ankle over the heel
          timber(builder, [at, y + 0.027, 0.035], [at, y + 0.032, 0.29], { ...shape, thick: 0.054 }, paint);
          if (!detail) timber(builder, [at, y + 0.065, 0.17], [at, y + 0.075, 0.285], { ...shape, wide: broad * 0.85, thick: 0.05 }, paint);
        }
    });
    return { places, top: standAt(own, [0, high, deep / 2], wide, deep) };
  },
);
