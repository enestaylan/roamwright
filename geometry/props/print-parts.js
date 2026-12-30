/**
 * What prints are pulled with: a press with its great wheel, bed and felts, a table with a screen on hinges, a rack of wire shelves where wet sheets dry, a
 * printer as wide as a drawing, a cutter that works by light under its lid,
 * and the enlarger of a dark room.
 *
 * ```js
 * import { dryingRack, etchingPress, laserCutter, screenTable, widePrinter } from 'roamwright/geometry/props/print-parts.js';
 *
 * etchingPress(into, { wide: 0.7, bed: 1.4 });
 * screenTable(into, { open: 0.7, ink: 0xb3352a }); // its frame up, a sheet under it
 * dryingRack(into, { shelves: 24, full: 0.6 });
 * ```
 *
 * @level part
 * @need a print shop's machines: etching press, screen printing table, drying rack, plotter, laser cutter
 * @module
 */
import { Matrix4 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { drawnSheet } from './drawn-sheet.js';
import { STEEL, metalBench } from './sheet-metal.js';
import { sidesFor } from '../meshes/round-sides.js';
import { turnedAt } from './turned.js';

// The colours of what is small on them and nobody tells.
const OWN = Object.freeze({
  bench: 0xb68f5e,
  lid: 0xe9e8e2,
  squeegee: 0xc39a63,
  foot: 0x2a2b2d,
  roll: 0xf1efe8,
  stand: 0x5c6064,
  display: 0x7fb6d6,
  frame: 0x2b2d30,
  stop: 0xc4271f,
  comb: 0x3a3c3f,
  burnt: 0x3a2416,
  pane: 0x6b4a2a,
  knob: 0x9a9da0,
  photo: 0xf6f4ee,
});

const TAU = Math.PI * 2,
  // the upright turned to lie along x
  across = (x, y, z) => new Matrix4().makeRotationZ(-Math.PI / 2).setPosition(x, y, z);

/** A press for plates: two cheeks with a roller over and one under, a steel bed that runs between them, felts, and a wheel of spokes at its side. Joints: `bed`, `station`. */
export const etchingPress = definePart(
  'etchingPress',
  {
    wide: [0.75, 0.3, 2, 'm'], // between its cheeks
    bed: [1.45, 0.5, 4, 'm'],
    high: [1.3, 0.7, 2, 'm'],
    wheel: [0.5, 0.15, 1, 'm'], // its radius
    metal: [0x2f5a4a],
    bright: [STEEL],
    felt: [0xd9d2be],
  },
  (into, own) => {
    const { wide, bed, high, wheel, metal, bright, felt, seed, detail } = own,
      x = wide / 2 + 0.06,
      level = high * 0.68,
      round = radius => sidesFor(radius, detail);
    within(into, 'iron', own, builder => {
      const { plate, casing, tube } = metalBench(builder, own, metal),
        steel = metalBench(builder, own, bright),
        roller = (y, radius, from = -wide / 2, long = wide, tone = bright) => turnedAt(builder, across(from, y, 0), [[0, 0], [radius, 0], [radius, long], [0, long]], { sides: round(radius) }, C(tone)); // prettier-ignore
      for (const side of [-1, 1]) {
        for (const z of [-1, 1]) plate([side * x, 0.05, z * 0.27], [side * x, level - 0.12, z * 0.11], 0.05, 0.075);
        casing([side * x - 0.03, level - 0.14, -0.13], [side * x + 0.03, high - 0.12, 0.13], { ease: detail ? 0 : 0.012 });
        casing([side * x - 0.045, 0, -0.34], [side * x + 0.045, 0.06, 0.34], { ease: detail ? 0 : 0.012 });
        // the screw that sets how hard it presses, its handle across
        turnedAt(builder, [side * x, high - 0.14, 0], [[0.016, 0], [0.016, 0.14], [0.026, 0.145], [0.026, 0.17], [0, 0.172]], { sides: 12 }, C(bright)); // prettier-ignore
        tube([[side * x, high + 0.015, -0.09], [side * x, high + 0.015, 0.09]], { thick: 0.014 }); // prettier-ignore
      }
      plate([-x, 0.22, 0], [x, 0.22, 0], 0.05, 0.05);
      plate([-x, high - 0.16, 0], [x, high - 0.16, 0], 0.09, 0.06);
      roller(level + 0.115, 0.095);
      roller(level - 0.075, 0.06);
      roller(level + 0.115, 0.022, wide / 2, 0.16);
      steel.casing([-wide / 2 + 0.01, level - 0.012, -bed * 0.36], [wide / 2 - 0.01, level, bed * 0.64], { ease: 0.003 });
      // the wheel: a rim, its spokes and a grip on each
      const hub = x + 0.13,
        rim = Array.from({ length: detail ? 18 : 36 }, (_, i) => {
          const angle = (i / (detail ? 18 : 36)) * TAU;
          return [hub, level + 0.115 + Math.sin(angle) * wheel * 0.86, Math.cos(angle) * wheel * 0.86];
        });
      tube(rim, { thick: 0.024, closed: true });
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * TAU + 0.35,
          at = far => [hub, level + 0.115 + Math.sin(angle) * far, Math.cos(angle) * far];
        tube([at(0.02), at(wheel)], { thick: 0.017 });
        steel.tube([at(wheel * 0.92), at(wheel * 1.12)], { thick: 0.026 });
      }
      turnedAt(builder, across(hub - 0.035, level + 0.115, 0), [[0, 0], [0.05, 0], [0.05, 0.07], [0, 0.07]], { sides: round(0.05) }, C(metal)); // prettier-ignore
    });
    within(into, 'cloth', own, builder => {
      // two felts over the bed, thrown back over the roller
      for (let i = 0; i < 2; i++)
        builder.box(0, level + 0.004 + i * 0.006, bed * 0.2 - i * 0.03, wide - 0.1, 0.006, bed * 0.42, C(felt), 0.012 * (i ? 1 : -1));
    });
    drawnSheet(into, { wide: 0.3, high: 0.4, shows: ['land', 'sketch'], lies: true, seed, detail, bone: own.bone, at: standAt(own, [-0.04, level + 0.001, bed * 0.53], 0, 0, { turn: 0.1 }).at }); // prettier-ignore
    return {
      bed: standAt(own, [0, level, bed * 0.5], wide, 0.3),
      station: standAt(own, [0, 0, bed * 0.64 + 0.3], undefined, undefined, { turn: Math.PI }),
    };
  },
);

/** A table for printing through a screen: the frame with its mesh on hinges, up or down, a squeegee and tubs of ink beside it. Joints: `top`, `station`. */
export const screenTable = definePart(
  'screenTable',
  {
    wide: [1.1, 0.4, 3, 'm'],
    deep: [0.85, 0.3, 2, 'm'],
    high: [0.86, 0.4, 1.2, 'm'],
    open: [0.75, 0, 1.4, 'radians'],
    metal: [0x8d9294],
    board: [0xe4e2da],
    ink: [0xb3352a],
    tubs: [[0xb3352a, 0x2a4f8f, 0xe0b32e, 0x26272a]],
    mesh: [0xd8d9b8],
  },
  (into, own) => {
    const { wide, deep, high, open, metal, board, ink, tubs, mesh, seed, detail } = own,
      [broad, long] = [wide * 0.66, deep * 0.82],
      left = -wide * 0.1,
      frameAt = standAt(own, [left, high + 0.012, -deep * 0.42]);
    within(into, 'iron', own, builder => {
      const { plate } = metalBench(builder, own, metal);
      for (const a of [-1, 1]) {
        for (const b of [-1, 1])
          plate([a * (wide / 2 - 0.04), 0, b * (deep / 2 - 0.04)], [a * (wide / 2 - 0.04), high - 0.03, b * (deep / 2 - 0.04)], 0.04, 0.04);
        plate([a * (wide / 2 - 0.04), 0.25, -deep / 2 + 0.04], [a * (wide / 2 - 0.04), 0.25, deep / 2 - 0.04], 0.03, 0.03);
      }
      for (const z of [-1, 1])
        plate([-wide / 2 + 0.04, high - 0.06, z * (deep / 2 - 0.04)], [wide / 2 - 0.04, high - 0.06, z * (deep / 2 - 0.04)], 0.03, 0.05);
    });
    within(into, 'wood', own, builder => {
      builder.box(0, high - 0.03, 0, wide, 0.03, deep, C(board));
      builder.box(
        0,
        0.255,
        0,
        wide - 0.1,
        0.018,
        deep - 0.1,
        C(board).map(v => v * 0.8),
      );
    });
    frameAt.at.multiply(new Matrix4().makeRotationX(-open));
    const inFrame = { ...own, at: frameAt.at };
    within(into, 'wood', inFrame, builder => {
      const { plate } = metalBench(builder, own, OWN.bench);
      for (const s of [-1, 1]) plate([(s * broad) / 2, 0.02, 0], [(s * broad) / 2, 0.02, long], 0.035, 0.035);
      for (const z of [0, long]) plate([-broad / 2, 0.02, z], [broad / 2, 0.02, z], 0.035, 0.035);
    });
    within(into, 'cloth', inFrame, builder => {
      builder.box(0, 0.004, long / 2, broad - 0.03, 0.001, long - 0.03, C(mesh));
      const random = mulberry32(seed * 3 + 1);
      for (let i = 0; i < 5; i++) builder.box((random() - 0.5) * broad * 0.5, 0.0052, long * (0.25 + 0.5 * random()), broad * (0.1 + 0.3 * random()), 0.0008, long * (0.04 + 0.2 * random()), C(ink), random()); // prettier-ignore
      builder.box(0, 0.0055, long * 0.9, broad * 0.74, 0.002, 0.05, C(ink)); // what is left of the ink at its end
    });
    drawnSheet(into, { wide: broad * 0.7, high: long * 0.66, shows: 'fields', lies: true, seed, detail, bone: own.bone, at: standAt(own, [left, high + 0.001, 0.02]).at }); // prettier-ignore
    within(into, 'clay', own, builder => {
      tubs.forEach((tub, i) => {
        const [x, z] = [wide * 0.41, -deep * 0.34 + i * 0.15],
          radius = 0.052 + (i % 2) * 0.008;
        turnedAt(builder, [x, high, z], [[radius * 0.9, 0, 0.8], [radius, 0.1], [radius * 1.05, 0.1], [radius * 1.05, 0.108], [radius * 0.94, 0.108], [radius * 0.9, 0.09]], { sides: sidesFor(radius, detail) }, C(OWN.lid)); // prettier-ignore
        turnedAt(builder, [x, high + 0.088, z], [[radius * 0.91, 0], [radius * 0.4, 0.004], [0, 0.002]], { sides: sidesFor(radius, detail) }, C(tub)); // prettier-ignore
      });
    });
    within(into, 'wood', own, builder =>
      builder.box(left + broad * 0.05, high, deep * 0.44, broad * 0.7, 0.05, 0.022, C(OWN.squeegee), 0.06),
    );
    return {
      top: standAt(own, [0, high, 0], wide, deep),
      station: standAt(own, [0, 0, deep / 2 + 0.28], undefined, undefined, { turn: Math.PI }),
    };
  },
);

/** A tall rack of wire shelves, sheets drying on some of them. */
export const dryingRack = definePart(
  'dryingRack',
  {
    wide: [0.95, 0.3, 2, 'm'],
    deep: [0.68, 0.25, 1.5, 'm'],
    high: [1.5, 0.4, 2.4, 'm'],
    shelves: [22, 2, 60],
    full: [0.6, 0, 1],
    metal: [0x7d8386],
  },
  (into, own) => {
    const { wide, deep, high, shelves, full, metal, seed, detail } = own,
      random = mulberry32(seed * 61 + 2),
      each = (high - 0.2) / shelves;
    within(into, 'iron', own, builder => {
      const { plate, tube } = metalBench(builder, own, metal);
      for (const a of [-1, 1]) {
        for (const b of [-1, 1]) {
          plate([(a * wide) / 2, 0.07, (b * deep) / 2], [(a * wide) / 2, high, (b * deep) / 2], 0.028, 0.028);
          turnedAt(builder, across((a * wide) / 2 - 0.012, 0.035, (b * deep) / 2), [[0, 0], [0.034, 0], [0.034, 0.024], [0, 0.024]], { sides: 12 }, C(OWN.foot)); // prettier-ignore
        }
        for (const y of [0.09, high]) plate([(a * wide) / 2, y, -deep / 2], [(a * wide) / 2, y, deep / 2], 0.028, 0.028);
      }
      for (const y of [0.09, high]) for (const b of [-1, 1]) plate([-wide / 2, y, (b * deep) / 2], [wide / 2, y, (b * deep) / 2], 0.028, 0.028); // prettier-ignore
      if (detail > 1) return;
      for (let i = 0; i < shelves; i++) {
        const y = 0.13 + i * each;
        for (const z of [-0.48, 0.48]) tube([[-wide / 2, y, z * deep], [wide / 2, y, z * deep]], { thick: 0.006 }); // prettier-ignore
        for (let u = -3; u <= 3; u++) builder.box((u / 7) * wide, y, 0, 0.003, 0.003, deep * 0.96, C(metal));
      }
    });
    for (let i = 0; i < shelves; i++) {
      if (random() > full) continue;
      drawnSheet(into, {
        ...{ wide: wide * (0.5 + 0.3 * random()), high: deep * (0.55 + 0.3 * random()), lies: true, seed: seed * 11 + i },
        ...{ shows: ['fields', 'land', 'sketch', 'poster'], detail: i > shelves - 4 ? detail : 2, bone: own.bone }, // only what lies on top is seen
        at: standAt(own, [(random() - 0.5) * 0.1, 0.134 + i * each, 0.03 + 0.05 * random()]).at,
      });
    }
    return { top: standAt(own, [0, high, 0], wide, deep) };
  },
);

/** A printer for drawings as wide as a table, on its stand, a sheet coming out of it into the basket. Joint: `tray`. */
export const widePrinter = definePart(
  'widePrinter',
  {
    wide: [1.35, 0.6, 3, 'm'],
    high: [1.05, 0.7, 1.5, 'm'],
    body: [0x35373b],
    trim: [0xd4d6d6],
    sheet: [0.7, 0, 1.4, 'm'], // how much of a drawing has come out
  },
  (into, own) => {
    const { wide, high, body, trim, sheet, seed, detail } = own,
      ease = { ease: detail ? 0 : 0.016 },
      low = high - 0.3,
      hanging = Math.min(sheet, low + 0.08); // the slot is 0.09 m above the case bottom, the paper clears the floor
    within(into, 'polished', own, builder => {
      const { casing } = metalBench(builder, own, body),
        light = metalBench(builder, own, trim);
      casing([-wide / 2, low, -0.24], [wide / 2, high - 0.05, 0.2], ease);
      light.casing([-wide / 2 + 0.02, high - 0.06, -0.22], [wide / 2 - 0.02, high, 0.12], ease);
      light.casing([wide / 2 - 0.27, low + 0.06, 0.19], [wide / 2 - 0.02, high - 0.05, 0.235], { ease: 0.006 });
      casing([-wide / 2 + 0.05, low + 0.08, 0.19], [wide / 2 - 0.3, low + 0.1, 0.24], { ease: 0.004 });
      turnedAt(builder, across(-wide / 2 + 0.06, high - 0.02, -0.23), [[0, 0], [0.055, 0], [0.055, wide - 0.12], [0, wide - 0.12]], { sides: sidesFor(0.055, detail) }, C(OWN.roll)); // prettier-ignore
    });
    within(into, 'iron', own, builder => {
      const { plate, tube } = metalBench(builder, own, OWN.stand);
      for (const s of [-1, 1]) {
        const x = s * (wide / 2 - 0.14),
          foot = 0.035;
        plate([x, foot, 0], [x, low, 0], 0.05, 0.09);
        plate([x, foot / 2, -0.28], [x, foot / 2, 0.28], 0.05, foot);
        tube([[x, 0.3, 0], [x, 0.22, 0.42], [x, 0.42, 0.5]], { thick: 0.014, bend: 0.08 }); // prettier-ignore
      }
      plate([-wide / 2 + 0.14, 0.2, 0], [wide / 2 - 0.14, 0.2, 0], 0.03, 0.05);
      tube([[-wide / 2 + 0.14, 0.42, 0.5], [wide / 2 - 0.14, 0.42, 0.5]], { thick: 0.014 }); // prettier-ignore
    });
    within(into, 'glow', own, builder => builder.box(wide / 2 - 0.145, low + 0.13, 0.236, 0.13, 0.055, 0.002, C(OWN.display)));
    if (hanging) drawnSheet(into, { wide: wide * 0.62, high: hanging, shows: 'plan', seed, detail, curls: 0.3, bone: own.bone, at: standAt(own, [-0.12, low + 0.09 - hanging, 0.245]).at }); // prettier-ignore
    return { tray: standAt(own, [0, 0.3, 0.3], wide - 0.3, 0.3) };
  },
);

/** A cutter that works by light: a low case on its stand, its lid of dark glass over a bed with what it has cut from a sheet. Joints: `bed`, `station`. */
export const laserCutter = definePart(
  'laserCutter',
  {
    wide: [1.4, 0.5, 3, 'm'],
    deep: [0.9, 0.4, 2, 'm'],
    high: [1.02, 0.4, 1.4, 'm'],
    open: [0.9, 0, 1.4, 'radians'], // its lid
    body: [0xd9dbd8],
    trim: [0xb3352a],
    sheet: [0xc99a5e],
  },
  (into, own) => {
    const { wide, deep, high, open, body, trim, sheet, seed, detail } = own,
      random = mulberry32(seed * 71 + 3),
      ease = { ease: detail ? 0 : 0.012 },
      bed = high - 0.12,
      lid = standAt(own, [-0.12, high, -deep / 2 + 0.06]);
    within(into, 'polished', own, builder => {
      const { casing } = metalBench(builder, own, body),
        accent = metalBench(builder, own, trim),
        dark = metalBench(builder, own, OWN.frame);
      casing([-wide / 2, 0.08, -deep / 2], [wide / 2, bed - 0.02, deep / 2], ease);
      dark.casing([-wide / 2 + 0.05, 0, -deep / 2 + 0.05], [wide / 2 - 0.05, 0.08, deep / 2 - 0.05]);
      casing([wide / 2 - 0.26, bed - 0.02, -deep / 2], [wide / 2, high, deep / 2], ease);
      casing([-wide / 2, bed - 0.02, -deep / 2], [-wide / 2 + 0.04, high, deep / 2], ease);
      for (const z of [-1, 1])
        casing(
          [-wide / 2 + 0.04, bed - 0.02, z > 0 ? deep / 2 - 0.04 : -deep / 2],
          [wide / 2 - 0.26, high, z > 0 ? deep / 2 : -deep / 2 + 0.05],
        );
      accent.casing([-wide / 2 + 0.02, bed - 0.09, deep / 2 - 0.004], [wide / 2 - 0.02, bed - 0.06, deep / 2 + 0.004], { ease: 0.002 });
      turnedAt(builder, [wide / 2 - 0.07, high, deep / 2 - 0.1], [[0.022, 0], [0.022, 0.012], [0.017, 0.026], [0, 0.028]], { sides: 14 }, C(OWN.stop)); // prettier-ignore
      dark.casing([wide / 2 - 0.22, high - 0.002, deep / 2 - 0.3], [wide / 2 - 0.05, high + 0.004, deep / 2 - 0.16]);
    });
    within(into, 'iron', own, builder => {
      const { plate } = metalBench(builder, own, STEEL),
        dark = metalBench(builder, own, OWN.comb);
      dark.casing([-wide / 2 + 0.04, bed - 0.03, -deep / 2 + 0.05], [wide / 2 - 0.26, bed - 0.012, deep / 2 - 0.04]);
      if (detail < 2) for (let x = -wide / 2 + 0.07; x < wide / 2 - 0.28; x += 0.045) plate([x, bed - 0.006, -deep / 2 + 0.05], [x, bed - 0.006, deep / 2 - 0.04], 0.002, 0.012); // prettier-ignore
      plate([-wide / 2 + 0.05, bed + 0.055, -deep * 0.12], [wide / 2 - 0.27, bed + 0.055, -deep * 0.12], 0.04, 0.025);
      dark.casing([-0.2, bed + 0.03, -deep * 0.12 - 0.02], [-0.13, bed + 0.095, -deep * 0.12 + 0.05]);
    });
    within(into, 'wood', own, builder => {
      const [w, d] = [wide * 0.52, deep * 0.6];
      builder.box(-0.14, bed, 0.02, w, 0.004, d, C(sheet));
      if (detail < 2)
        for (let i = 0; i < 9; i++) {
          // what has been cut out, its edge burnt
          const [x, z, cutWide, cutLong] = [
            -0.14 + (random() - 0.5) * w * 0.8,
            0.02 + (random() - 0.5) * d * 0.78,
            0.03 + 0.08 * random(),
            0.03 + 0.06 * random(),
          ];
          builder.box(x, bed + 0.004, z, cutWide + 0.004, 0.0004, cutLong + 0.004, C(OWN.burnt));
          builder.box(
            x,
            bed + 0.0044,
            z,
            cutWide,
            0.0004,
            cutLong,
            C(sheet).map(v => v * 1.08),
          );
        }
    });
    lid.at.multiply(new Matrix4().makeRotationX(-open));
    const inLid = { ...own, at: lid.at },
      [w, d] = [wide - 0.3, deep - 0.1];
    within(into, 'iron', inLid, builder => {
      const { plate } = metalBench(builder, own, body);
      for (const s of [-1, 1]) plate([(s * w) / 2, 0.012, 0], [(s * w) / 2, 0.012, d], 0.05, 0.022);
      for (const z of [0.02, d - 0.02]) plate([-w / 2, 0.012, z], [w / 2, 0.012, z], 0.05, 0.022);
    });
    within(into, 'clear', inLid, builder => builder.box(0, 0.01, d / 2, w - 0.05, 0.005, d - 0.05, C(OWN.pane)));
    return {
      bed: standAt(own, [-0.12, bed, 0], wide * 0.6, deep * 0.6),
      station: standAt(own, [0, 0, deep / 2 + 0.28], undefined, undefined, { turn: Math.PI }),
    };
  },
);

/** An enlarger: a head on its column over a board, a sheet of paper under it. Joints: `board`, `lens`. */
export const enlarger = definePart(
  'enlarger',
  {
    wide: [0.46, 0.2, 1.2, 'm'],
    high: [0.95, 0.4, 2, 'm'],
    lift: [0.62, 0.1, 0.95], // how far up its column the head stands
    body: [0x2a2c2f],
    base: [0xd9d5ca],
  },
  (into, own) => {
    const { wide, high, lift, body, base, detail } = own,
      deep = wide * 1.15,
      y = high * lift,
      sides = detail ? 12 : 24,
      head = [0, y, 0.02];
    within(into, 'wood', own, builder => builder.box(0, 0, 0, wide, 0.028, deep, C(base)));
    within(into, 'iron', own, builder => {
      const { plate, casing } = metalBench(builder, own, body),
        steel = metalBench(builder, own, STEEL);
      steel.plate([0, 0.028, -deep * 0.4], [0, high, -deep * 0.33], 0.05, 0.03);
      plate([0, y + 0.02, -deep * 0.37], [0, y + 0.02, 0], 0.06, 0.05);
      casing([-0.055, y - 0.02, -deep * 0.44], [0.055, y + 0.07, -deep * 0.29], { ease: 0.006 });
      turnedAt(builder, head, [[0.022, -0.12], [0.026, -0.085], [0.05, -0.07], [0.075, -0.02], [0.085, 0.02], [0.085, 0.06], [0.07, 0.08], [0.066, 0.2], [0.05, 0.25], [0, 0.262]], { sides }, C(body)); // prettier-ignore
      turnedAt(builder, new Matrix4().makeRotationZ(-Math.PI / 2).setPosition(0.055, y + 0.02, -deep * 0.36), [[0.024, 0], [0.024, 0.02], [0, 0.022]], { sides: 14 }, C(OWN.knob)); // prettier-ignore
      plate([-wide * 0.3, 0.032, -deep * 0.02], [-wide * 0.3, 0.032, deep * 0.4], 0.018, 0.004);
      plate([-wide * 0.3, 0.032, -deep * 0.02], [wide * 0.3, 0.032, -deep * 0.02], 0.018, 0.004);
    });
    within(into, 'cloth', own, builder => builder.box(0.01, 0.028, deep * 0.19, wide * 0.55, 0.0015, deep * 0.38, C(OWN.photo)));
    return { board: standAt(own, [0, 0.03, 0], wide, deep), lens: standAt(own, [0, y - 0.12, 0.02]) };
  },
);
