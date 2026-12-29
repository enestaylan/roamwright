/**
 * Worked agricultural plots around an arid or warm-climate town or village: mud-walled irrigated
 * beds with central water channel and fallow rows, stone-kerbed threshing floors with straw heaps
 * and threshing board, and circular cut-thorn livestock pens (near limbs and far silhouette).
 * Worker-safe (no DOM or WebGL).
 *
 * ```js
 * const { threshingFloor } = createTownFields();
 * threshingFloor(createKitFrame().kitNew(), mulberry32(5), 7.5);
 * ```
 *
 * @level place
 * @need small walled fields, threshing floors and thorn pens at the edge of a dry town
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { pickR } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { C, TRS, defaultUnitShapes, stick as defaultStick } from '../builder/primitives.js';

/** Default palette and dimensions for {@link createTownFields}. */
export const TOWN_FIELDS_DEFAULTS = Object.freeze({
  mud: Object.freeze([0xa88c68, 0x9c8160, 0xb09672, 0x937a5a]),
  soil: Object.freeze([0.15, 0.1, 0.065]),
  straw: 0xc8a85a,
  plotWall: 1.35,
  gap: 2.4,
  leaf: Object.freeze([0x4c6838, 0x5c7842, 0x3e582e]),
  earth: 0xa8916c,
});

const VEGETABLES = ['onion', 'cabbage', 'bean', 'gourd'];

/**
 * Adds a weathered mud-brick wall run from `(x0, z0)` to `(x1, z1)` in roughly 2 m panels.
 * @param {object} gb Geometry builder.
 * @param {() => number} random Seeded random stream.
 * @param {object} options
 * @param {number} options.x0
 * @param {number} options.z0
 * @param {number} options.x1
 * @param {number} options.z1
 * @param {number} options.height Nominal height, metres.
 * @param {number[]} options.color Linear RGB colour.
 */
export function mudRun(gb, random, { x0, z0, x1, z1, height, color }) {
  const len = Math.hypot(x1 - x0, z1 - z0),
    n = Math.max(1, Math.round(len / 2.1)),
    yaw = Math.atan2(-(z1 - z0), x1 - x0);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    gb.box(
      x0 + (x1 - x0) * t,
      -0.45,
      z0 + (z1 - z0) * t,
      len / n + 0.06,
      height + 0.45 + (random() - 0.5) * 0.35,
      0.45 + (i % 2) * 0.03, // no two lengths flush where they go into each other
      dim(color, 0.86 + random() * 0.16),
      yaw,
    );
  }
}

/**
 * Creates field-plot, threshing-floor and thorn-pen builders bound to shared shapes, colour/pick
 * helpers, tilled-soil hook and palette.
 * @param {object} [options]
 * @param {object} [options.shapes] Unit shapes (`cyl16`, `rock`, `dome`, `prism`).
 * @param {Function} [options.color] sRGB hex -> linear RGB helper (defaults to `C`).
 * @param {Function} [options.transform] Matrix helper (defaults to `TRS`).
 * @param {Function} [options.stick] Stick/limb builder.
 * @param {Function} [options.pick] Random array picker `(R, list) => item`.
 * @param {Function} [options.kitTilled] Marks tilled earth rectangles on a house/town kit.
 * @param {number[]} [options.leafPalette] sRGB crop foliage hex palette.
 * @param {number} [options.earthColor] sRGB beaten-earth hex for threshing floors.
 * @returns {{ mudRun: typeof mudRun, fieldPlot: Function, threshingFloor: Function, thornPen: Function }}
 */
export function createTownFields({
  shapes = defaultUnitShapes(),
  color = C,
  transform = TRS,
  stick = defaultStick,
  pick = pickR,
  kitTilled = () => {},
  leafPalette = TOWN_FIELDS_DEFAULTS.leaf,
  earthColor = TOWN_FIELDS_DEFAULTS.earth,
} = {}) {
  const { mud, soil, straw: STRAW, plotWall: PLOT_WALL, gap: GAP } = TOWN_FIELDS_DEFAULTS;

  function fieldPlot(kit, random, width, depth, plant) {
    const col = color(pick(random, mud), 0.05, random),
      halfWide = width / 2,
      halfDeep = depth / 2,
      side = (width - GAP) / 2;
    mudRun(kit.wall, random, { x0: -halfWide, z0: -halfDeep, x1: halfWide, z1: -halfDeep, height: PLOT_WALL, color: col });
    mudRun(kit.wall, random, { x0: -halfWide, z0: -halfDeep, x1: -halfWide, z1: halfDeep, height: PLOT_WALL, color: col });
    mudRun(kit.wall, random, { x0: halfWide, z0: -halfDeep, x1: halfWide, z1: halfDeep, height: PLOT_WALL, color: col });
    mudRun(kit.wall, random, { x0: -halfWide, z0: halfDeep, x1: -halfWide + side, z1: halfDeep, height: PLOT_WALL, color: col });
    mudRun(kit.wall, random, { x0: halfWide - side, z0: halfDeep, x1: halfWide, z1: halfDeep, height: PLOT_WALL, color: col });
    kit.cloth.box(0, -0.14, 0, width - 0.9, 0.16, depth - 0.9, dim(soil, 1.45));
    kit.cloth.box(0, -0.1, 0, 0.55, 0.13, depth - 1.2, dim(soil, 0.6));
    for (let z = -halfDeep + 1.6; z < halfDeep - 1.4; z += 1.5) {
      const sown = random(),
        fallow = sown < 0.18,
        kind = VEGETABLES[Math.floor(((sown - 0.18) / 0.82) * VEGETABLES.length)], // a row to a kind
        crop = color(pick(random, leafPalette), 0.12, random);
      for (const s of [-1, 1]) {
        const x0 = s * 0.7,
          x1 = s * (halfWide - 0.9),
          mid = (x0 + x1) / 2,
          len = Math.abs(x1 - x0);
        kit.cloth.box(mid, -0.1, z, len, 0.15, 1.05, fallow ? dim(soil, 1.3) : soil);
        kitTilled(kit, mid, 0.06, z, len, 1.05);
        if (fallow) continue;
        for (let x = Math.min(x0, x1) + 0.4; x < Math.max(x0, x1) - 0.3; x += 0.55 + random() * 0.2) {
          const sz = 0.8 + random() * 0.35;
          plant(
            kind,
            dim(crop, 0.85 + random() * 0.3),
            transform(x, -0.02, z + (random() - 0.5) * 0.3, sz, sz * (0.85 + random() * 0.3), sz, random() * TAU),
          );
        }
      }
    }
    const palms = [];
    for (let x = -halfWide + 2.5; x < halfWide - 2; x += 6 + random() * 3) palms.push([x + (random() - 0.5), -halfDeep + 1.6]);
    for (const s of [-1, 1])
      for (let z = -halfDeep + 7; z < halfDeep - 3; z += 7 + random() * 3) if (random() < 0.7) palms.push([s * (halfWide - 1.6), z]);
    return palms;
  }

  function threshingFloor(kit, random, radius) {
    const earth = color(earthColor, 0.04, random),
      straw = color(STRAW, 0.06, random);
    kit.wall.add(shapes.cyl16, earth, transform(0, -0.4, 0, radius * 2, 0.55, radius * 2));
    kit.cloth.add(shapes.cyl16, dim(straw, 1.05), transform(0, 0.14, 0, radius * 1.5, 0.02, radius * 1.5));
    for (let i = 0, n = Math.round(radius * 3.4); i < n; i++) {
      const a = (i / n) * TAU + (random() - 0.5) * 0.1,
        s = 0.45 + random() * 0.25;
      kit.stone.add(
        shapes.rock,
        color(0x9a8a70, 0.12, random),
        transform(Math.cos(a) * radius, 0.02, Math.sin(a) * radius, s, s * 0.7, s, random() * TAU),
      );
    }
    kit.cloth.add(shapes.dome, straw, transform(radius * 0.35, 0.1, -radius * 0.2, 2.6, 1.5, 2.2, random() * TAU));
    kit.cloth.add(shapes.dome, dim(straw, 0.92), transform(-radius * 0.3, 0.1, radius * 0.25, 1.4, 0.6, 1.6, random() * TAU));
    kit.wood.box(-radius * 0.55, 0.3, -radius * 0.45, 1.1, 0.12, 2, color(0x6a5238, 0.08, random), 0.4, 0.5);
  }

  function thornPen(builder, random, space, x, z, far = false) {
    const pieces = far ? 11 : 22;
    for (let i = 1; i < pieces; i++) {
      const a = (i / pieces) * TAU,
        px = x + Math.cos(a) * 6.5,
        pz = z + Math.sin(a) * 6.5;
      const tone = color(0x76634e, 0.14, random),
        height = 0.88 + random() * 0.28,
        tilt = random() * 0.3,
        y = space.ground(px, pz),
        c = Math.cos(a),
        s = Math.sin(a),
        point = (along, out, up) => [px - s * along + c * out, y + up, pz + c * along + s * out];
      if (far) {
        builder.add(shapes.prism, tone, transform(px, y - 0.08, pz, 3.9, height * 0.73, 0.66, -a + Math.PI / 2, tilt));
        continue;
      }
      stick(builder, point(-0.55, -0.05, -0.1), point(-0.42, 0.08, height), 0.105, tone);
      for (let j = 0; j < 4; j++) {
        const side = j % 2 ? 1 : -1,
          up = 0.12 + 0.15 * j,
          start = point(-1.05 * side, -0.2 + j * 0.1, up),
          fork = point(0.13 * side, 0.09 * side, up + 0.13),
          end = point(side, 0.18 * side, up + tilt + 0.13);
        stick(builder, start, fork, 0.09, tone);
        stick(builder, fork, end, 0.067, dim(tone, 1.08));
        stick(builder, fork, point(0.64 * side, -0.22 * side, up + 0.42), 0.045, dim(tone, 1.16));
      }
    }
  }

  return { mudRun, fieldPlot, threshingFloor, thornPen };
}
