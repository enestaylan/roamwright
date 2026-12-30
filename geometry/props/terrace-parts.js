/**
 * What stands on the terrace of a café beside its parasols: a table with a top of slats that lets the rain through, a heater on a post, and one that glows under
 * the roof.
 *
 * ```js
 * import { patioHeater, slatTable } from 'roamwright/geometry/props/terrace-parts.js';
 *
 * slatTable(into, { wide: 1.2, deep: 0.7 });
 * patioHeater(into, { lit: true });
 * ```
 *
 * @level part
 * @need a garden table, a heater for a terrace
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { metalBench } from './sheet-metal.js';
import { timber } from './timber.js';
import { sidesFor } from '../meshes/round-sides.js';
import { turned } from './turned.js';

/** A table whose top is of slats with gaps between, on two feet or four legs of metal. Joint: `top`. */
export const slatTable = definePart(
  'slatTable',
  {
    wide: [0.7, 0.3, 4, 'm'],
    deep: [0.7, 0.3, 2, 'm'],
    high: [0.74, 0.3, 1.2, 'm'],
    slat: [0.075, 0.02, 0.3, 'm'],
    gap: [0.009, 0, 0.05, 'm'],
    of: ['wood'],
    color: [0x3b3330],
    metal: [0x1e2022],
  },
  (into, own) => {
    const { wide, deep, high, slat, gap, of, color, metal, detail, seed } = own,
      many = Math.max(1, Math.round((deep - 0.06) / (slat + gap))),
      each = (deep - 0.06) / many;
    within(into, of, own, builder => {
      const tone = C(color);
      for (let i = 0; i < many; i++) {
        const z = -deep / 2 + 0.03 + (i + 0.5) * each;
        timber(builder, [-wide / 2 + 0.03, high - 0.011, z], [wide / 2 - 0.03, high - 0.011, z], { wide: each - gap, thick: 0.02, ease: detail ? 0 : 0.004, step: Infinity, end: 1, seed: seed + i }, tone.map(value => value * (0.9 + 0.2 * ((i * 0.618) % 1)))); // prettier-ignore
      }
    });
    within(into, 'iron', own, builder => {
      const { plate, tube } = metalBench(builder, own, metal);
      for (const s of [-1, 1]) {
        plate([-wide / 2, high - 0.014, s * (deep / 2 - 0.015)], [wide / 2, high - 0.014, s * (deep / 2 - 0.015)], 0.03, 0.028);
        plate(
          [s * (wide / 2 - 0.015), high - 0.014, -deep / 2 + 0.03],
          [s * (wide / 2 - 0.015), high - 0.014, deep / 2 - 0.03],
          0.03,
          0.028,
        );
        for (const t of [-1, 1]) tube([[s * (wide / 2 - 0.03), 0, t * (deep / 2 - 0.03)], [s * (wide / 2 - 0.05), high - 0.03, t * (deep / 2 - 0.05)]], { thick: 0.028 }); // prettier-ignore
        plate([s * (wide / 2 - 0.05), high - 0.04, -deep / 2 + 0.05], [s * (wide / 2 - 0.05), high - 0.04, deep / 2 - 0.05], 0.02, 0.025);
      }
    });
    return { top: standAt(own, [0, high, 0], wide, deep) };
  },
);

/** A gas heater on a post under its wide hat. Joint: `flame`, where it glows. */
export const patioHeater = definePart(
  'patioHeater',
  {
    high: [2.2, 1, 3, 'm'],
    hat: [0.8, 0.3, 1.4, 'm'],
    lit: [false],
    metal: [0x3c4040],
    glow: [0xff7a35],
    cold: [0x565a5a], // unlit element
  },
  (into, own) => {
    const { high, hat, lit, metal, glow, detail } = own,
      sides = Math.max(14, sidesFor(hat / 2, detail)),
      neck = high - 0.42;
    within(into, 'polished', own, builder => {
      turned(builder, [[0.24, 0, 0.8], [0.24, 0.03], [0.21, 0.06], [0.21, 0.72], [0.17, 0.78], [0.032, 0.8], [0.032, 0.8], [0.032, neck], [0.09, neck + 0.02], [0.095, neck + 0.06]], { sides }, C(metal)); // prettier-ignore
      turned(builder, [[0.03, high - 0.12, 0.6], [hat / 2, high - 0.1, 0.7], [hat / 2, high - 0.09], [hat * 0.24, high - 0.02], [0, high]], { sides }, C(metal)); // prettier-ignore
    });
    within(
      into,
      lit ? 'glow' : 'iron',
      own,
      builder =>
      turned(builder, [[0.09, neck + 0.06], [0.075, high - 0.12]], { sides: detail ? 8 : 16 }, C(lit ? glow : own.cold)), // prettier-ignore
    );
    return { flame: lit ? standAt(own, [0, neck + 0.18, 0]) : undefined };
  },
);

/** A bar that glows red under a roof, in its reflector. Its joint is what it hangs from. Joint: `flame`. */
export const glowBar = definePart(
  'glowBar',
  {
    wide: [0.9, 0.2, 3, 'm'],
    drop: [0.12, 0, 2, 'm'],
    tilt: [0.5, -1.5, 1.5], // radians its face turns to the front from straight down
    lit: [true],
    metal: [0x2b2d2f],
    glow: [0xff6a2a],
    cold: [0x8a8d8c], // unlit element
  },
  (into, own) => {
    const { wide, drop, tilt, lit, metal, glow } = own,
      way = [0, -Math.cos(tilt), Math.sin(tilt)],
      across = [0, Math.sin(tilt), Math.cos(tilt)],
      from = (x, along, out) => [x, -drop - 0.03 + way[1] * out + across[1] * along, way[2] * out + across[2] * along];
    within(into, 'iron', own, builder => {
      const { plate, tube } = metalBench(builder, own, metal),
        lies = more => ({ across, ...more });
      plate(from(-wide / 2, 0, -0.03), from(wide / 2, 0, -0.03), 0.13, 0.05, lies());
      for (const s of [-1, 1]) plate(from(-wide / 2, s * 0.06, 0.005), from(wide / 2, s * 0.06, 0.005), 0.01, 0.03, lies());
      if (drop) for (const s of [-1, 1]) tube([[s * wide * 0.38, 0, 0], [s * wide * 0.38, -drop - 0.02, 0]], { thick: 0.014 }); // prettier-ignore
    });
    within(into, lit ? 'glow' : 'iron', own, builder => {
      const { plate } = metalBench(builder, own, lit ? glow : own.cold);
      plate(from(-wide / 2 + 0.03, 0, 0.006), from(wide / 2 - 0.03, 0, 0.006), 0.055, 0.01, { across, ease: 0.003 });
    });
    return { flame: lit ? standAt(own, from(0, 0, 0.1)) : undefined };
  },
);
