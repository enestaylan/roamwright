/**
 * What cloth is woven, cut and sewn with: a loom that stands on the floor with its warp and what is woven of it, a dress form with a half-made garment pinned to
 * it, a sewing machine, rolls of cloth on end, cones of yarn.
 *
 * ```js
 * import { clothRolls, tailorsForm, floorLoom, sewingMachine, yarnCones } from 'roamwright/geometry/props/textile-parts.js';
 *
 * floorLoom(into, { wide: 1.5, warp: 0xe5dcc8, wefts: [0x8a3b2a, 0x2f4f6a] });
 * tailorsForm(into, { draped: 0xf0ece0 }); // a first fitting in plain cotton
 * sewingMachine(into, { body: 0x2f3034 });
 * ```
 *
 * @level part
 * @need a weaver's or a tailor's room: loom, dress form, sewing machine, cloth and yarn
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { joinersBench, standAt, within } from './craft.js';
import { STEEL, metalBench } from './sheet-metal.js';
import { sidesFor } from '../meshes/round-sides.js';
import { turned, turnedAt } from './turned.js';
import { Matrix4 } from 'three';

// The colours of what is small on them and nobody tells.
const OWN = Object.freeze({ heddle: 0xd9d9d4, tape: 0xe0bd3e, tube: 0xb79a72, spool: 0xd8cdb8 });

const YARNS = [0x9c3b2c, 0x2d5570, 0xd2a23a, 0xe9e2d0, 0x3f6b4d, 0x6b4a6a, 0x2a2b30],
  // the upright turned to lie along x
  across = (x, y, z) => new Matrix4().makeRotationZ(-Math.PI / 2).setPosition(x, y, z);

/** A loom for the floor: two frames, its beams, the harnesses with their heddles, the reed, the warp over all and the cloth woven so far; treadles below. Joints: `cloth`, `station`. */
export const floorLoom = definePart(
  'floorLoom',
  {
    wide: [1.4, 0.6, 4, 'm'],
    deep: [1.25, 0.8, 3, 'm'],
    high: [1.55, 0.9, 3, 'm'],
    wood: [0xb98d5c],
    warp: [0xe6dec9],
    wefts: [YARNS],
    harnesses: [4, 2, 16],
    wear: [0.4, 0, 1],
  },
  (into, own) => {
    const { wide, deep, high, wood, warp, wefts, harnesses, seed, detail } = own,
      random = mulberry32(seed * 37 + 5),
      [x, z] = [wide / 2, deep / 2],
      breast = 0.86,
      inner = wide - 0.24,
      middle = -deep * 0.06;
    within(into, 'wood', own, builder => {
      const { board } = joinersBench(builder, own, wood),
        roller = (y, along, radius) => turnedAt(builder, across(-x, y, along), [[radius, 0], [radius, wide]], { sides: sidesFor(radius, detail) }, C(wood)); // prettier-ignore
      for (const a of [-1, 1]) {
        for (const [along, top] of [[z - 0.05, breast], [-z + 0.05, breast], [middle, high]]) board([a * (x - 0.04), 0, along], [a * (x - 0.04), top, along], 0.07, 0.07); // prettier-ignore
        for (const y of [0.14, breast - 0.1]) board([a * (x - 0.04), y, -z + 0.05], [a * (x - 0.04), y, z - 0.05], 0.05, 0.09);
        board([a * (x - 0.1), high - 0.05, middle + 0.24], [a * (x - 0.1), 0.42, middle + 0.24], 0.035, 0.05); // the beater hangs from above
      }
      board([-x, high, middle], [x, high, middle], 0.09, 0.05);
      board([-x + 0.1, breast + 0.12, middle + 0.24], [x - 0.1, breast + 0.12, middle + 0.24], 0.04, 0.05);
      board([-x + 0.1, breast - 0.06, middle + 0.24], [x - 0.1, breast - 0.06, middle + 0.24], 0.06, 0.05);
      roller(breast, z - 0.05, 0.04);
      roller(breast, -z + 0.05, 0.04);
      roller(0.5, z - 0.14, 0.055);
      roller(0.42, -z + 0.12, 0.075);
      const step = 0.034;
      for (let i = 0; i < harnesses; i++) {
        const [along, up] = [middle - 0.02 - i * step, (i % 2 ? 0.035 : -0.035) + 0.01 * random()];
        for (const y of [breast + 0.19, breast - 0.19])
          board([-x + 0.1, y + up, along], [x - 0.1, y + up, along], 0.012, 0.026, { step: Infinity });
      }
      for (let i = 0; i < harnesses + 2; i++) {
        const u = (i - (harnesses + 1) / 2) * 0.09;
        board([u, 0.2 - (i % 3) * 0.045, z - 0.22], [u, 0.1, -z + 0.2], 0.055, 0.02, { step: Infinity });
      }
    });
    if (detail < 2)
      within(into, 'cloth', own, builder => {
        // the warp, as bands of threads with gaps between them, over the back beam through the heddles to where it is woven
        const many = detail ? 24 : 60,
          fell = middle + 0.32,
          each = inner / many,
          thread = C(warp);
        for (let i = 0; i < many; i++) {
          const u = -inner / 2 + (i + 0.5) * each,
            up = i % 2 ? 0.03 : -0.03;
          const strip = (from, to) => {
            const [dy, dz] = [to[0] - from[0], to[1] - from[1]];
            builder.box(u, (from[0] + to[0]) / 2, (from[1] + to[1]) / 2, each * 0.34, 0.0012, Math.hypot(dy, dz), thread, 0, -Math.atan2(dy, dz)); // prettier-ignore
          };
          strip([breast + 0.04, -z + 0.05], [breast + 0.03 + up, middle - 0.06]);
          strip([breast + 0.03 + up, middle - 0.06], [breast + 0.04, fell]);
          for (let k = 0; k < 2; k++)
            builder.box(u, breast - 0.17, middle - 0.02 - (k * 2 + (i % 2)) * 0.034, 0.0012, 0.36, 0.0012, C(OWN.heddle));
        }
        // what is woven, in stripes, over the breast beam and down to its roller
        let along = fell;
        const woven = z - 0.05 - fell;
        for (let i = 0; along < z - 0.055; i++) {
          const long = Math.min(z - 0.05 - along, 0.012 + 0.05 * random()),
            tone = C(wefts[Math.floor(random() * wefts.length)]);
          builder.box(0, breast + 0.039, along + long / 2, inner, 0.003, long, tone);
          builder.box(0, breast - 0.31 + ((along - fell) / woven) * 0.29, z - 0.012, inner, (long / woven) * 0.29, 0.003, tone);
          along += long;
        }
      });
    within(into, 'iron', own, builder => {
      const { plate } = metalBench(builder, own, STEEL);
      if (detail < 2) for (let u = -inner / 2; u <= inner / 2; u += detail ? 0.06 : 0.02) plate([u, breast - 0.03, middle + 0.24], [u, breast + 0.1, middle + 0.24], 0.0012, 0.008); // prettier-ignore
    });
    return {
      cloth: standAt(own, [0, breast + 0.042, z - 0.12], inner, 0.2),
      station: standAt(own, [0, 0, z + 0.34], undefined, undefined, { turn: Math.PI }),
    };
  },
);

// A trunk from hip to neck: `[half its breadth, height, half its depth over that]`, for a form 1 m from hem to neck.
const TRUNK = [[0.155, 0, 0.72], [0.178, 0.1, 0.72], [0.176, 0.17, 0.72], [0.15, 0.28, 0.72], [0.123, 0.37, 0.76], [0.13, 0.44, 0.76], [0.155, 0.54, 0.78], [0.166, 0.6, 0.78], [0.168, 0.66, 0.7], [0.176, 0.71, 0.6], [0.15, 0.755, 0.6], [0.09, 0.785, 0.74], [0.058, 0.81, 0.95], [0.055, 0.87, 0.95]]; // prettier-ignore

/** A tailor's form on its stand, bare or with a garment pinned round it, a tape about its neck. Joint: `neck`. */
export const tailorsForm = definePart(
  'tailorsForm',
  {
    size: [1, 0.4, 1.6],
    foot: [0.86, 0.2, 1.5, 'm'], // how high its hem hangs
    cloth: [0xd9cdb6],
    draped: [null], // the colour of what is pinned to it; null for a bare one
    long: [0.5, 0.05, 1.2, 'm'], // how far that falls below the waist
    wood: [0x6a4a30],
  },
  (into, own) => {
    const { size, foot, cloth, draped, long, wood, seed, detail } = own,
      random = mulberry32(seed * 19 + 4),
      sides = detail ? 14 : 30,
      phase = random() * 6,
      flat = 0.74,
      profile = TRUNK.map(([half, y]) => [half * size, foot + y * size]);
    within(into, 'cloth', own, builder => {
      turned(builder, [[0, foot, 0.5], ...profile], { sides, flat }, C(cloth));
      if (detail < 2)
        for (const angle of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) // the seams of its panels
          for (let i = 1; i + 1 < profile.length - 2; i++) {
            const [[r, y], [next, up]] = [profile[i], profile[i + 1]];
            builder.box(Math.sin(angle) * (r + next) * 0.501, (y + up) / 2, Math.cos(angle) * (r + next) * 0.501 * flat, 0.003, up - y, 0.003, C(cloth).map(v => v * 0.6), angle); // prettier-ignore
          }
      if (draped !== null) {
        const waist = foot + 0.37 * size,
          hem = Math.max(0.06, waist - long),
          folds = (angle, y) =>
            1 + Math.max(0, (waist - y) / (waist - hem)) * (0.1 * Math.sin(angle * 9 + phase) + 0.05 * Math.sin(angle * 5 + phase * 2));
        turned(builder, [[(0.2 + long * 0.22) * size, hem, 0.86], [(0.19 + long * 0.12) * size, (hem + waist) / 2, 0.95], [0.186 * size, waist - 0.1, 1], [0.131 * size, waist], ...profile.slice(5, 10).map(([r, y]) => [r + 0.007, y])], { sides: sides * 2, flat, drawn: folds }, C(draped)); // prettier-ignore
        turned(builder, [[0.134 * size, waist - 0.016, 0.8], [0.136 * size, waist], [0.134 * size, waist + 0.016, 0.8]], { sides, flat }, C(draped).map(v => v * 0.7)); // prettier-ignore
      }
      // a tape round its neck, its ends hanging before it
      const yellow = C(OWN.tape);
      for (const side of [-1, 1]) builder.box(side * 0.06 * size, foot + 0.62 * size, 0.137 * size, 0.012, 0.28 * size + 0.05 * side, 0.002, yellow, 0, -0.14); // prettier-ignore
      turned(builder, [[0.064 * size, foot + 0.795 * size], [0.068 * size, foot + 0.803 * size], [0.063 * size, foot + 0.81 * size]], { sides, flat: 0.95 }, yellow); // prettier-ignore
    });
    within(into, 'wood', own, builder => {
      const top = foot + 0.87 * size;
      turned(builder, [[0.056 * size, top], [0.05 * size, top + 0.012], [0.014, top + 0.022], [0.02, top + 0.045], [0, top + 0.062]], { sides: sidesFor(0.056, detail) }, C(wood)); // prettier-ignore
      turned(
        builder,
        [
          [0.024, 0.13],
          [0.03, 0.17],
          [0.016, 0.24],
          [0.016, foot],
        ],
        { sides: sidesFor(0.03, detail) },
        C(wood),
      );
      const { board } = joinersBench(builder, { seed, detail, wear: 0.3 }, wood);
      for (let i = 0; i < 3; i++) {
        const angle = 0.5 + (i * Math.PI * 2) / 3;
        board([Math.sin(angle) * 0.02, 0.17, Math.cos(angle) * 0.02], [Math.sin(angle) * 0.24, 0.016, Math.cos(angle) * 0.24], 0.034, 0.026, { step: Infinity }); // prettier-ignore
      }
    });
    return { neck: standAt(own, [0, foot + 0.87 * size, 0]) };
  },
);

/** A sewing machine on its bed, a piece under its foot. Joint: `needle`. */
export const sewingMachine = definePart(
  'sewingMachine',
  {
    wide: [0.42, 0.2, 0.9, 'm'],
    body: [0xe8e7e0],
    trim: [0x2f5f73],
    cloth: [0x7a3a4c],
    threads: [YARNS],
  },
  (into, own) => {
    const { wide, body, trim, cloth, threads, seed, detail } = own,
      deep = wide * 0.42,
      high = wide * 0.72,
      [left, right] = [-wide / 2, wide / 2],
      ease = { ease: detail ? 0 : 0.014 };
    within(into, 'polished', own, builder => {
      const { casing } = metalBench(builder, own, body),
        accent = metalBench(builder, own, trim);
      casing([left, 0, -deep / 2], [right, wide * 0.17, deep / 2], ease);
      casing([right - wide * 0.27, wide * 0.17, -deep * 0.34], [right, high, deep * 0.34], ease);
      casing([left + wide * 0.04, high - wide * 0.24, -deep * 0.3], [right - wide * 0.2, high, deep * 0.3], ease);
      casing([left + wide * 0.04, high - wide * 0.36, -deep * 0.28], [left + wide * 0.24, high - wide * 0.2, deep * 0.28], ease);
      accent.casing([left + wide * 0.32, high - wide * 0.19, deep * 0.29], [right - wide * 0.3, high - wide * 0.05, deep * 0.315], {
        ease: 0.002,
      });
      turnedAt(builder, across(right, high - wide * 0.16, 0), [[wide * 0.1, 0], [wide * 0.1, 0.02], [wide * 0.07, 0.028], [0, 0.028]], { sides: sidesFor(0.04, detail) }, C(trim)); // prettier-ignore
      if (detail < 2) for (let i = 0; i < 3; i++) turnedAt(builder, new Matrix4().makeRotationX(Math.PI / 2).setPosition(right - wide * 0.07, wide * (0.27 + i * 0.13), deep * 0.34), [[0.013, 0], [0.012, 0.008], [0, 0.009]], { sides: 12 }, C(trim)); // prettier-ignore
    });
    within(into, 'iron', own, builder => {
      const { plate } = metalBench(builder, own, STEEL),
        x = left + wide * 0.14;
      plate([x, wide * 0.18, 0], [x, high - wide * 0.34, 0], 0.005, 0.005);
      plate([x, wide * 0.176, -0.012], [x, wide * 0.176, 0.022], 0.016, 0.003);
      plate([right - wide * 0.34, high, -deep * 0.1], [right - wide * 0.34, high + 0.055, -deep * 0.1], 0.004, 0.004);
    });
    within(into, 'cloth', own, builder => {
      const tone = C(threads[seed % threads.length]);
      turned(builder, [[0.014, high + 0.004, 0.8], [0.015, high + 0.008], [0.012, high + 0.042], [0.014, high + 0.046, 0.8], [0, high + 0.046]], { sides: 12, at: [right - wide * 0.34, 0, -deep * 0.1] }, tone); // prettier-ignore
      // the piece that is being sewn, down over the edge before it
      const y = wide * 0.172;
      turned(builder, [[wide * 0.3, y, 0.9], [wide * 0.24, y + 0.006], [wide * 0.1, y + 0.003], [0, y + 0.004]], { sides: 20, flat: 0.62, at: [left + wide * 0.16, 0, deep * 0.12], drawn: angle => 1 + 0.13 * Math.sin(angle * 5 + seed) + 0.08 * Math.sin(angle * 3) }, C(cloth)); // prettier-ignore
    });
    return { needle: standAt(own, [left + wide * 0.14, wide * 0.18, 0]) };
  },
);

/** Rolls of cloth on end in a crate, or leaning together, each as thick as is left of it. */
export const clothRolls = definePart(
  'clothRolls',
  {
    wide: [0.8, 0.2, 4, 'm'],
    deep: [0.45, 0.15, 2, 'm'],
    high: [1.2, 0.3, 3, 'm'],
    cloths: [[0x7a3a4c, 0x2f4f6a, 0xd9c9a4, 0x3f6b4d, 0xc27a3a, 0x3a3a40, 0xe6e0d2, 0x8f8ba0]],
    wood: [0xb08a5c],
    box: [0.42, 0, 1, 'm'], // how high the crate round their feet is; 0 for none
  },
  (into, own) => {
    const { wide, deep, high, cloths, wood, box, seed, detail } = own,
      random = mulberry32(seed * 29 + 8);
    within(into, 'cloth', own, builder => {
      for (let x = -wide / 2 + 0.07, i = 0; x < wide / 2 - 0.05; i++) {
        const radius = Math.min(0.035 + 0.035 * random(), (wide / 2 - x) / 2),
          tall = high * (0.72 + 0.3 * random()),
          // those at the ends lean no further than the crate goes
          aside = Math.max((x + radius * 2 - wide / 2) / tall, Math.min((x + wide / 2) / tall, (random() - 0.5) * 0.1)),
          frame = new Matrix4().makeRotationZ(aside).multiply(new Matrix4().makeRotationX((random() - 0.6) * 0.12)),
          tone = C(cloths[Math.floor(random() * cloths.length)]);
        frame.setPosition(x + radius, 0.02, (random() - 0.5) * (deep - 0.2));
        turnedAt(builder, frame, [[radius * 0.96, 0, 0.8], [radius, 0.02], [radius, tall - 0.012], [radius * 0.94, tall, 0.9], [0.021, tall - 0.004, 0.75]], { sides: detail ? 10 : 20, drawn: angle => 1 + 0.05 * Math.exp(-(((angle + i) % 6.28) ** 2) * 20) }, tone); // prettier-ignore
        turnedAt(builder, frame, [[0.021, tall - 0.01], [0.021, tall + 0.03], [0.017, tall + 0.03, 0.6], [0.017, tall - 0.01, 0.3]], { sides: 10 }, C(OWN.tube)); // prettier-ignore
        x += radius * 2 + 0.006;
      }
    });
    if (box)
      within(into, 'wood', own, builder => {
        const { board } = joinersBench(builder, { seed, detail, wear: 0.6 }, wood),
          slats = Math.max(2, Math.round(box / 0.13));
        for (let i = 0; i < slats; i++) {
          const y = ((i + 0.5) / slats) * box;
          for (const s of [-1, 1]) {
            board([-wide / 2, y, (s * deep) / 2], [wide / 2, y, (s * deep) / 2], (box / slats) * 0.86, 0.016, { across: [0, 1, 0] });
            board([(s * wide) / 2, y, -deep / 2], [(s * wide) / 2, y, deep / 2], 0.016, (box / slats) * 0.86);
          }
        }
        for (const a of [-1, 1]) for (const b of [-1, 1]) board([a * (wide / 2 - 0.02), 0, b * (deep / 2 - 0.02)], [a * (wide / 2 - 0.02), box, b * (deep / 2 - 0.02)], 0.03, 0.03); // prettier-ignore
      });
    return { top: standAt(own, [0, high, 0], wide, deep) };
  },
);

/** Cones of yarn standing in rows, some half used. */
export const yarnCones = definePart(
  'yarnCones',
  {
    wide: [0.7, 0.1, 4, 'm'],
    deep: [0.24, 0.1, 1, 'm'],
    yarns: [YARNS],
    gone: [0.15, 0, 1],
  },
  (into, own) => {
    const { wide, deep, yarns, gone, seed, detail } = own,
      random = mulberry32(seed * 43 + 6),
      each = 0.115;
    within(into, 'cloth', own, builder => {
      for (let k = 0; k < Math.max(1, Math.floor(deep / each)); k++)
        for (let x = -wide / 2 + each / 2; x < wide / 2 - each / 3; x += each) {
          if (random() < gone) continue;
          const fat = 0.55 + 0.45 * random(),
            at = [x + 0.012 * (random() - 0.5), 0, (k + 0.5) * each - (Math.floor(deep / each) * each) / 2 + 0.012 * (random() - 0.5)],
            [low, top] = [0.02 + 0.03 * fat, 0.017 + 0.012 * fat],
            tone = C(yarns[Math.floor(random() * yarns.length)]);
          turned(builder, [[0.03, 0, 0.6], [0.028, 0.012, 0.6], [0.018, 0.17, 0.7], [0, 0.17, 0.4]], { sides: 10, at }, C(OWN.spool)); // prettier-ignore
          const rings = detail ? 1 : 6,
            profile = [[low * 0.93, 0.016, 0.8]];
          for (let i = 0; i <= rings; i++)
            profile.push([low + (top - low) * (i / rings) + (i % 2 ? 0.0012 : 0), 0.024 + 0.116 * (i / rings), i % 2 ? 1 : 0.9]);
          turned(builder, [...profile, [0.016, 0.148, 0.75]], { sides: detail ? 10 : 16, at }, tone);
        }
    });
    return { top: standAt(own, [0, 0.17, 0], wide, deep) };
  },
);
