/**
 * Worked agricultural plots around an arid or warm-climate town or village: mud-walled irrigated
 * beds with central water channel and fallow rows, stone-kerbed threshing floors with straw heaps
 * and threshing board, and circular cut-thorn livestock pens (near limbs and far silhouette).
 * Worker-safe (no DOM or WebGL).
 * @module
 */
import { dim } from '../math/color.js';
import { TAU } from '../math/scalar.js';
import { C, TRS, defaultUnitShapes, stick as defaultStick } from './primitives.js';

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

const defaultPick = (R, list) => list[(R() * list.length) | 0];

/**
 * Adds a weathered mud-brick wall run from `(x0, z0)` to `(x1, z1)` in roughly 2 m panels.
 * @param {object} gb Geometry builder.
 * @param {() => number} R Seeded random stream.
 * @param {number} x0
 * @param {number} z0
 * @param {number} x1
 * @param {number} z1
 * @param {number} h Nominal height, metres.
 * @param {number[]} col Linear RGB colour.
 */
export function mudRun(gb, R, x0, z0, x1, z1, h, col) {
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
      h + 0.45 + (R() - 0.5) * 0.35,
      0.45,
      dim(col, 0.86 + R() * 0.16),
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
  pick = defaultPick,
  kitTilled = () => {},
  leafPalette = TOWN_FIELDS_DEFAULTS.leaf,
  earthColor = TOWN_FIELDS_DEFAULTS.earth,
} = {}) {
  const { mud, soil, straw: STRAW, plotWall: PLOT_WALL, gap: GAP } = TOWN_FIELDS_DEFAULTS;

  function fieldPlot(kit, R, w, d, plant) {
    const col = color(pick(R, mud), 0.05, R),
      hw = w / 2,
      hd = d / 2,
      side = (w - GAP) / 2;
    mudRun(kit.wall, R, -hw, -hd, hw, -hd, PLOT_WALL, col);
    mudRun(kit.wall, R, -hw, -hd, -hw, hd, PLOT_WALL, col);
    mudRun(kit.wall, R, hw, -hd, hw, hd, PLOT_WALL, col);
    mudRun(kit.wall, R, -hw, hd, -hw + side, hd, PLOT_WALL, col);
    mudRun(kit.wall, R, hw - side, hd, hw, hd, PLOT_WALL, col);
    kit.cloth.box(0, -0.14, 0, w - 0.9, 0.16, d - 0.9, dim(soil, 1.45));
    kit.cloth.box(0, -0.1, 0, 0.55, 0.13, d - 1.2, dim(soil, 0.6));
    for (let z = -hd + 1.6; z < hd - 1.4; z += 1.5) {
      const fallow = R() < 0.18,
        crop = color(pick(R, leafPalette), 0.12, R);
      for (const s of [-1, 1]) {
        const x0 = s * 0.7,
          x1 = s * (hw - 0.9),
          mid = (x0 + x1) / 2,
          len = Math.abs(x1 - x0);
        kit.cloth.box(mid, -0.1, z, len, 0.15, 1.05, fallow ? dim(soil, 1.3) : soil);
        kitTilled(kit, mid, 0.06, z, len, 1.05);
        if (fallow) continue;
        for (let x = Math.min(x0, x1) + 0.4; x < Math.max(x0, x1) - 0.3; x += 0.55 + R() * 0.2) {
          const sz = 0.32 + R() * 0.24;
          plant('crop', dim(crop, 0.85 + R() * 0.3), transform(x, -0.04, z + (R() - 0.5) * 0.3, sz, sz * (0.8 + R() * 0.6), sz, R() * TAU));
        }
      }
    }
    const palms = [];
    for (let x = -hw + 2.5; x < hw - 2; x += 6 + R() * 3) palms.push([x + (R() - 0.5), -hd + 1.6]);
    for (const s of [-1, 1]) for (let z = -hd + 7; z < hd - 3; z += 7 + R() * 3) if (R() < 0.7) palms.push([s * (hw - 1.6), z]);
    return palms;
  }

  function threshingFloor(kit, R, r) {
    const earth = color(earthColor, 0.04, R),
      straw = color(STRAW, 0.06, R);
    kit.wall.add(shapes.cyl16, earth, transform(0, -0.4, 0, r * 2, 0.55, r * 2));
    kit.cloth.add(shapes.cyl16, dim(straw, 1.05), transform(0, 0.14, 0, r * 1.5, 0.02, r * 1.5));
    for (let i = 0, n = Math.round(r * 3.4); i < n; i++) {
      const a = (i / n) * TAU + (R() - 0.5) * 0.1,
        s = 0.45 + R() * 0.25;
      kit.stone.add(shapes.rock, color(0x9a8a70, 0.12, R), transform(Math.cos(a) * r, 0.02, Math.sin(a) * r, s, s * 0.7, s, R() * TAU));
    }
    kit.cloth.add(shapes.dome, straw, transform(r * 0.35, 0.1, -r * 0.2, 2.6, 1.5, 2.2, R() * TAU));
    kit.cloth.add(shapes.dome, dim(straw, 0.92), transform(-r * 0.3, 0.1, r * 0.25, 1.4, 0.6, 1.6, R() * TAU));
    kit.wood.box(-r * 0.55, 0.3, -r * 0.45, 1.1, 0.12, 2, color(0x6a5238, 0.08, R), 0.4, 0.5);
  }

  function thornPen(gb, R, sp, x, z, far = false) {
    const pieces = far ? 11 : 22;
    for (let i = 1; i < pieces; i++) {
      const a = (i / pieces) * TAU,
        px = x + Math.cos(a) * 6.5,
        pz = z + Math.sin(a) * 6.5;
      const tone = color(0x76634e, 0.14, R),
        h = 0.88 + R() * 0.28,
        tilt = R() * 0.3,
        y = sp.ground(px, pz),
        c = Math.cos(a),
        s = Math.sin(a),
        point = (along, out, up) => [px - s * along + c * out, y + up, pz + c * along + s * out];
      if (far) {
        gb.add(shapes.prism, tone, transform(px, y - 0.08, pz, 3.9, h * 0.73, 0.66, -a + Math.PI / 2, tilt));
        continue;
      }
      stick(gb, point(-0.55, -0.05, -0.1), point(-0.42, 0.08, h), 0.105, tone);
      for (let j = 0; j < 4; j++) {
        const side = j % 2 ? 1 : -1,
          up = 0.12 + 0.15 * j,
          start = point(-1.05 * side, -0.2 + j * 0.1, up),
          fork = point(0.13 * side, 0.09 * side, up + 0.13),
          end = point(side, 0.18 * side, up + tilt + 0.13);
        stick(gb, start, fork, 0.09, tone);
        stick(gb, fork, end, 0.067, dim(tone, 1.08));
        stick(gb, fork, point(0.64 * side, -0.22 * side, up + 0.42), 0.045, dim(tone, 1.16));
      }
    }
  }

  return { mudRun, fieldPlot, threshingFloor, thornPen };
}
