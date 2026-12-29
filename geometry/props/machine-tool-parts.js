/**
 * What metal is cut on: a lathe that turns it, a mill that cuts it flat, a grinder on its post. For a machine shop of a school, a garage, a ship's own
 * workshop, a works of a hundred years ago. Each stands on its joint, whoever works at it before it at +z.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { postGrinder, turningLathe, uprightMill } from 'roamwright/geometry/props/machine-tool-parts.js';
 *
 * const into = new GeometryBuilder();
 * turningLathe(into, { wide: 2.4, metal: 0x4f6b5a }); // a long one, green
 * uprightMill(into, { high: 1.9, table: 1.1 });
 * postGrinder(into);
 * ```
 *
 * @level part
 * @need a lathe, a milling machine or a grinder for a machine shop
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { standAt, within } from './craft.js';
import { metalBench, RUBBER, STEEL } from './sheet-metal.js';

const PAINT = 0x5f7468,
  STONE = 0x8c8f92, // of a grinding wheel
  SIGNAL = 0xb3261e; // of the button that stops it

// The three benches of a machine: its painted castings, its bright steel, what is dark on it.
const benchesOf = (builder, own) => [
  metalBench(builder, own, own.metal),
  metalBench(builder, own, own.bright),
  metalBench(builder, own, RUBBER),
];

// A wheel turned by hand, its axle along z or x, with its crank.
function handWheel([steel, dark], [x, y, z], radius, along = 'z') {
  const out = (dx, dy, dz) => (along === 'z' ? [x + dx, y + dy, z + dz] : [x + dz, y + dy, z + dx]);
  steel.tube([out(0, 0, 0), out(0, 0, 0.018)], { thick: radius * 2 });
  dark.tube([out(0, 0, 0.018), out(0, 0, 0.03)], { thick: radius * 0.7 });
  dark.tube([out(radius * 0.72, 0, 0.018), out(radius * 0.72, 0, 0.075)], { thick: 0.02 });
}

/**
 * A lathe: two feet, a tray for the chips, the bed, on it the head with its chuck and a bar being turned, the carriage with its wheels, the tail, and
 * a sheet behind it against the splashes. Joints: `top` (of its head, where things are laid), `work` (the bar in the chuck).
 */
export const turningLathe = definePart(
  'turningLathe',
  {
    wide: [1.7, 0.6, 8, 'm'],
    high: [1.28, 0.5, 2.4, 'm'], // to the top of its head
    deep: [0.62, 0.3, 1.6, 'm'],
    carriage: [0.5, 0, 1], // where its carriage stands between head and tail
    guard: [true], // the sheet behind it
    metal: [PAINT],
    bright: [STEEL],
  },
  (into, own) => {
    const { wide, high, deep, guard, detail } = own,
      x = wide / 2,
      z = deep / 2,
      bed = high * 0.72,
      axis = bed + high * 0.15,
      head = -x + wide * 0.26,
      tail = x - wide * 0.09,
      carriage = head + 0.14 + (tail - head - 0.34) * own.carriage;
    within(into, 'iron', own, builder => {
      const [cast, steel, dark] = benchesOf(builder, own);
      cast.casing([-x, 0, -z * 0.7], [-x + wide * 0.24, bed - 0.12, z * 0.7]);
      cast.casing([x - wide * 0.17, 0, -z * 0.6], [x - 0.01, bed - 0.12, z * 0.6]);
      dark.casing([-x + wide * 0.2, bed - 0.2, -z], [x, bed - 0.12, z], { tone: 1.6 });
      steel.casing([-x + 0.02, bed - 0.12, -z * 0.42], [x - 0.01, bed, z * 0.42], { tone: 0.72 });
      cast.casing([-x, bed, -z * 0.68], [head, high, z * 0.62], { ease: detail ? 0 : 0.02 });
      steel.tube([[head, axis, 0], [head + 0.05, axis, 0]], { thick: high * 0.17 }); // prettier-ignore
      steel.tube([[head + 0.05, axis, 0], [head + 0.12, axis, 0]], { thick: high * 0.14, tone: 0.8 }); // prettier-ignore
      steel.tube([[head + 0.12, axis, 0], [carriage + 0.02, axis, 0]], { thick: 0.045, tone: 1.15 }); // prettier-ignore
      cast.casing([tail - 0.13, bed, -0.07], [tail + 0.05, axis + 0.06, 0.07]);
      cast.casing([carriage - 0.12, bed, -z * 0.55], [carriage + 0.12, bed + 0.05, z * 0.85]);
      cast.casing([carriage - 0.12, bed - 0.17, z * 0.45], [carriage + 0.12, bed, z * 0.8], { tone: 0.9 });
      steel.casing([carriage - 0.04, bed + 0.05, 0.05], [carriage + 0.05, axis + 0.02, 0.15], { tone: 0.8 });
      if (guard) cast.casing([-x, bed - 0.12, -z - 0.012], [x, high + 0.08, -z], { tone: 1.1 });
      if (detail > 1) return;
      steel.tube([[tail - 0.24, axis, 0], [tail - 0.13, axis, 0]], { thick: 0.05 }); // prettier-ignore
      for (const y of [bed - 0.06, bed - 0.11]) steel.tube([[head - 0.1, y, z * 0.5], [x - 0.03, y, z * 0.5]], { thick: 0.024 }); // prettier-ignore
      handWheel([steel, dark], [carriage - 0.03, bed - 0.09, z * 0.8], 0.075);
      handWheel([steel, dark], [carriage + 0.07, bed + 0.025, z * 0.85], 0.04);
      handWheel([steel, dark], [tail + 0.05, axis, 0], 0.07, 'x');
      metalBench(builder, own, SIGNAL).tube([[-x + 0.07, high - 0.09, z * 0.62], [-x + 0.07, high - 0.09, z * 0.62 + 0.03]], { thick: 0.045 }); // prettier-ignore
      for (const [i, px] of [0.4, 0.62, 0.84].entries())
        dark.tube([[-x + (head + x) * px, high * 0.9, z * 0.62], [-x + (head + x) * px + 0.02 * (i - 1), high * 0.9 + 0.05, z * 0.62 + 0.09]], { thick: 0.016 }); // prettier-ignore
      if (detail) return;
      for (let i = 0; i < 9; i++) {
        const px = head + 0.1 + cast.chance() * (carriage - head),
          pz = z * (0.5 + 0.4 * cast.chance());
        steel.casing([px, bed - 0.12, pz], [px + 0.035, bed - 0.112, pz + 0.008], { ease: 0, tone: 1.2 }); // chips in the tray
      }
    });
    return {
      top: standAt(own, [(head - x) / 2, high, 0], head + x, deep * 0.6),
      work: standAt(own, [(head + carriage) / 2, axis, 0]),
    };
  },
);

/**
 * A mill that stands upright: its foot and column, the knee that lifts, the long table with its slots, the head with the cutter over it. Joints: `table`
 * (what is cut is clamped on it), `top`.
 */
export const uprightMill = definePart(
  'uprightMill',
  {
    wide: [0.6, 0.2, 2, 'm'], // of its foot
    deep: [0.85, 0.3, 2.4, 'm'],
    high: [1.95, 0.8, 3.6, 'm'],
    table: [1.05, 0.3, 3, 'm'], // how long its table is
    raised: [0.5, 0, 1], // how high its knee stands
    metal: [PAINT],
    bright: [STEEL],
  },
  (into, own) => {
    const { wide, deep, high, table, raised, detail } = own,
      [x, z] = [wide / 2, deep / 2],
      top = high * (0.42 + 0.1 * raised),
      bit = high * 0.62,
      out = z * 0.35; // of the cutter before the column
    within(into, 'iron', own, builder => {
      const [cast, steel, dark] = benchesOf(builder, own);
      cast.casing([-x, 0, -z], [x, 0.1, z]);
      cast.casing([-x * 0.62, 0.1, -z], [x * 0.62, high * 0.76, -z * 0.18], { ease: detail ? 0 : 0.03 });
      cast.casing([-x * 0.4, top - high * 0.17, -z * 0.18], [x * 0.4, top - 0.1, z * 0.86]);
      cast.casing([-x * 0.55, top - 0.1, -z * 0.1], [x * 0.55, top - 0.06, z * 0.9], { tone: 0.92 });
      steel.casing([-table / 2, top - 0.06, out - 0.13], [table / 2, top, out + 0.13], { tone: 0.8 });
      cast.casing([-x * 0.45, high * 0.76, -z * 1], [x * 0.45, high * 0.86, out + 0.08]);
      cast.casing([-0.1, bit + 0.12, out - 0.1], [0.1, high * 0.88, out + 0.12], { ease: detail ? 0 : 0.02 });
      dark.tube([[0, high * 0.88, out], [0, high, out]], { thick: 0.17, tone: 1.4 }); // prettier-ignore
      steel.tube([[0, bit + 0.12, out], [0, bit, out]], { thick: 0.065 }); // prettier-ignore
      steel.tube([[0, bit, out], [0, bit - 0.07, out]], { thick: 0.018, tone: 1.15 }); // prettier-ignore
      if (detail > 1) return;
      for (const dz of [-0.07, 0, 0.07])
        dark.casing([-table / 2, top, out + dz - 0.007], [table / 2, top + 0.001, out + dz + 0.007], { ease: 0 });
      steel.tube([[0.12, 0.1, z * 0.6], [0.12, top - high * 0.17, z * 0.6]], { thick: 0.05 }); // prettier-ignore
      for (const side of [-1, 1]) handWheel([steel, dark], [side > 0 ? table / 2 : -table / 2 - 0.018, top - 0.03, out], 0.07, 'x');
      handWheel([steel, dark], [0, top - 0.13, z * 0.86], 0.075);
      metalBench(builder, own, SIGNAL).tube([[x * 0.45, high * 0.81, out], [x * 0.45 + 0.03, high * 0.81, out]], { thick: 0.05 }); // prettier-ignore
      // a vice on the table, a block of bright metal in it
      dark.casing([-0.11, top, out - 0.09], [0.11, top + 0.045, out + 0.09], { tone: 1.7 });
      for (const dz of [-0.09, 0.05]) dark.casing([-0.075, top + 0.045, out + dz], [0.075, top + 0.09, out + dz + 0.04], { tone: 1.9 });
      steel.casing([-0.045, top + 0.05, out - 0.05], [0.045, top + 0.105, out + 0.05], { tone: 1.2 });
    });
    return {
      table: standAt(own, [table * 0.32, top, out], table * 0.3, 0.24),
      top: standAt(own, [0, high * 0.86, -z * 0.5], wide * 0.4, deep * 0.3),
    };
  },
);

/** A grinder on its post: a motor between two wheels in their guards, a rest and a pane before each. Joint: `top`. */
export const postGrinder = definePart(
  'postGrinder',
  {
    wide: [0.52, 0.2, 1.4, 'm'],
    high: [1.12, 0.2, 1.8, 'm'], // to its axle
    wheel: [0.2, 0.06, 0.8, 'm'],
    metal: [PAINT],
    bright: [STEEL],
  },
  (into, own) => {
    const { wide, high, wheel, detail } = own,
      x = wide / 2,
      round = wheel / 2;
    within(into, 'iron', own, builder => {
      const [cast, steel, dark] = benchesOf(builder, own),
        stone = metalBench(builder, own, STONE);
      cast.casing([-0.17, 0, -0.17], [0.17, 0.04, 0.17]);
      cast.tube([[0, 0.04, 0], [0, high - round - 0.03, 0]], { thick: 0.1 }); // prettier-ignore
      cast.casing([-x * 0.62, high - round - 0.05, -0.09], [x * 0.62, high - round - 0.02, 0.09]);
      dark.tube([[-x * 0.55, high, 0], [x * 0.55, high, 0]], { thick: wheel * 0.72, tone: 1.5 }); // prettier-ignore
      for (const side of [-1, 1]) {
        stone.tube([[side * x * 0.72, high, 0], [side * x * 0.86, high, 0]], { thick: wheel }); // prettier-ignore
        cast.casing([side > 0 ? x * 0.68 : -x * 0.9, high - round * 0.4, -round - 0.02], [side > 0 ? x * 0.9 : -x * 0.68, high + round + 0.015, round * 0.1], { tone: 1.1 }); // prettier-ignore
        if (detail) continue;
        steel.casing([side * x * 0.79 - 0.04, high - 0.03, round * 0.9], [side * x * 0.79 + 0.04, high - 0.022, round + 0.05]);
        steel.tube([[side * x * 0.79, high + round, round * 0.1], [side * x * 0.79, high + round * 0.9, round + 0.04]], { thick: 0.008 }); // prettier-ignore
      }
    });
    return { top: standAt(own, [0, high + wheel * 0.36, 0], wide * 0.4, 0.1) };
  },
);
