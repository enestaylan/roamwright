/**
 * A walled arid-land burial ground built into a town pass: low perimeter wall with gate posts,
 * rows of stone-kerbed graves (some wind-scoured open with exposed skeletons, others under intact
 * or broken slabs with standing, leaning or fallen headstones), house tombs along the back side,
 * scattered bones between rows, and wind-driven sand banked against the walls. Worker-safe.
 * @module
 */
import { dim } from '../math/color.js';
import { GB } from './builder.js';
import { C, TRS, defaultUnitShapes } from './primitives.js';
import { createTombProps } from './prop-tombs.js';

/** Layout, material and draw-distance defaults for {@link createTownCemetery}. */
export const TOWN_CEMETERY_DEFAULTS = Object.freeze({
  row: 4,
  plot: 2.3,
  graveWidth: 0.9,
  graveDepth: 2.1,
  opened: 0.62,
  path: 2.6,
  wallHeight: 1.5,
  wallThickness: 0.7,
  gateHalf: 2.2,
  sand: Object.freeze([0.84, 0.74, 0.56]),
  hollow: Object.freeze([0.5, 0.43, 0.33]),
  seenFrom: 600,
});

/**
 * Creates a walled cemetery builder bound to shared unit shapes, geometry builder and tomb/bone
 * prop builders.
 * @param {object} [options]
 * @param {object} [options.shapes] Shared unit shapes (requires `sph`).
 * @param {Function} [options.color] sRGB hex -> linear RGB helper (defaults to `C`).
 * @param {Function} [options.transform] Matrix helper (defaults to `TRS`).
 * @param {typeof GB} [options.Builder] GeometryBuilder constructor.
 * @param {Function} options.houseTomb Builds a house tomb `(K, R, x, y, z, size, yaw, wallHex)`.
 * @param {Function} options.skeleton Builds a skeleton `(gb, R, x, y, z, yaw, scatter)`.
 * @param {Partial<typeof TOWN_CEMETERY_DEFAULTS>} [options.defaults]
 * @returns {{ cemetery: (K: object, R: () => number, c?: object) => void, cemeteryWall: Function, grave: Function }}
 */
export function createTownCemetery({
  shapes = defaultUnitShapes(),
  color = C,
  transform = TRS,
  Builder = GB,
  houseTomb,
  skeleton,
  defaults = TOWN_CEMETERY_DEFAULTS,
} = {}) {
  const cfg = { ...TOWN_CEMETERY_DEFAULTS, ...defaults };
  const tombFallback = !houseTomb || !skeleton ? createTombProps({ shapes }) : null;
  const buildHouseTomb = houseTomb ?? tombFallback.houseTomb;
  const buildSkeleton = skeleton ?? tombFallback.skeleton;

  function cemeteryWall(K, R, c) {
    const hw = c.w / 2,
      hd = c.d / 2,
      col = color(K.p.wall),
      stretch = (u0, v0, u1, v1) => {
        const len = Math.hypot(u1 - u0, v1 - v0),
          ang = Math.atan2(v1 - v0, u1 - u0),
          um = (u0 + u1) / 2,
          vm = (v0 + v1) / 2,
          y = K.Y(um, vm);
        K.stone.box(um, y - 0.6, -vm, len + cfg.wallThickness, cfg.wallHeight + 0.6, cfg.wallThickness, dim(col, 0.9 + R() * 0.06), ang);
        K.stone.box(um, y + cfg.wallHeight, -vm, len + cfg.wallThickness + 0.1, 0.14, cfg.wallThickness + 0.16, dim(col, 1.04), ang);
        K.solid(um, vm, len / 2 + cfg.wallThickness / 2, cfg.wallThickness / 2, ang);
      };
    stretch(c.u - hw, c.v - hd, c.u + hw, c.v - hd);
    stretch(c.u - hw, c.v - hd, c.u - hw, c.v + hd);
    stretch(c.u + hw, c.v - hd, c.u + hw, c.v + hd);
    stretch(c.u - hw, c.v + hd, c.u - cfg.gateHalf, c.v + hd);
    stretch(c.u + cfg.gateHalf, c.v + hd, c.u + hw, c.v + hd);
    for (const s of [-1, 1]) {
      const u = c.u + s * (cfg.gateHalf + 0.4),
        y = K.Y(u, c.v + hd);
      K.stone.box(u, y - 0.5, -(c.v + hd), 1, cfg.wallHeight + 1.4, 1, dim(col, 0.96));
      K.stone.box(u, y + cfg.wallHeight + 0.9, -(c.v + hd), 1.2, 0.2, 1.2, dim(col, 1.05));
    }
  }

  function grave(K, small, R, u, v, opened) {
    const y = K.Y(u, v),
      stone = k => dim(color(K.p.wall, 0.07, R), k),
      w = cfg.graveWidth,
      d = cfg.graveDepth;
    for (const side of [-1, 1]) {
      const n = 2 + (R() < 0.5 ? 1 : 0);
      for (let k = 0; k < n; k++)
        if (R() > 0.12)
          small.box(
            u + (side * w) / 2,
            y - 0.12,
            -(v - d / 2 + ((k + 0.5) * d) / n),
            0.15 + R() * 0.05,
            0.24 + R() * 0.1,
            d / n - 0.06,
            stone(0.84 + R() * 0.12),
            (R() - 0.5) * 0.12,
            (R() - 0.5) * 0.1,
          );
      if (R() > 0.12)
        small.box(u, y - 0.12, -(v + (side * d) / 2), w + 0.1, 0.26 + R() * 0.08, 0.16, stone(0.86 + R() * 0.1), (R() - 0.5) * 0.1);
    }
    if (R() < opened) {
      small.box(u, y - 0.03, -v, w - 0.12, 0.04, d - 0.12, dim(cfg.hollow, 0.9 + R() * 0.2));
      buildSkeleton(small, R, u, y + 0.02, -(v + d / 2 - 0.08), 0, R() < 0.45 ? 0.12 + R() * 0.45 : 0.02);
    } else if (R() < 0.8) {
      const broken = R() < 0.3;
      small.box(u, y + 0.1, -v, w + 0.06, 0.16, broken ? d * 0.55 : d + 0.06, stone(1), (R() - 0.5) * 0.06);
      if (broken) small.box(u + 0.1, y + 0.02, -(v - d * 0.3), w, 0.14, d * 0.42, stone(0.94), 0.3, 0.12);
    }
    if (R() < 0.6) {
      const h = 0.7 + R() * 0.5,
        lean = (R() - 0.5) * 0.35,
        turn = (R() - 0.5) * 0.3,
        at = -(v + d / 2 + 0.25);
      if (R() < 0.2) small.box(u + 0.3, y - 0.04, at - h / 2, 0.5, 0.14, h, stone(0.92), turn + 0.4);
      else {
        small.box(u, y - 0.3, at, 0.5, h + 0.3, 0.15, stone(0.95), turn, lean);
        small.box(u, y + h - 0.02, at - Math.sin(lean) * h, 0.36, 0.14, 0.13, stone(0.98), turn, lean);
      }
    }
  }

  function cemetery(K, R, c = K.p.cemetery) {
    const opened = c.opened ?? cfg.opened,
      small = new Builder(),
      hw = c.w / 2,
      hd = c.d / 2,
      v0 = c.v - hd + 9,
      v1 = c.v + hd - 4;
    small.M = K.grey.M;
    cemeteryWall(K, R, c);
    for (let v = v0; v < v1; v += cfg.row)
      for (let u = c.u - hw + 2.4; u < c.u + hw - 2; u += cfg.plot) {
        if (Math.abs(u - c.u) < cfg.path || R() < 0.07) continue;
        grave(K, small, R, u + (R() - 0.5) * 0.2, v + (R() - 0.5) * 0.3, opened);
      }
    for (let u = c.u - hw + 6; u < c.u + hw - 4; u += 9 + R() * 4) {
      const s = 2.8 + R() * 1.4,
        v = c.v - hd + 4;
      buildHouseTomb(K, R, u, K.Y(u, v), -v, s, Math.PI, K.p.wall);
      K.solid(u, v, s * 0.55, s * 0.55);
    }
    for (let k = 0; k < Math.round((c.w * c.d * opened) / (260 * cfg.opened)); k++) {
      const u = c.u + (R() - 0.5) * (c.w - 6),
        v = c.v + (R() - 0.5) * (c.d - 12);
      buildSkeleton(small, R, u, K.Y(u, v) + 0.02, -v, R() * 6.3, 0.9);
    }
    for (let k = 0; k < 10; k++) {
      const along = R(),
        west = k % 3 === 0,
        u = west ? c.u - hw + 1.6 : c.u - hw + along * c.w,
        v = west ? c.v - hd + along * c.d : c.v - hd + 1.6;
      K.rock.add(
        shapes.sph,
        dim(cfg.sand, 0.94 + R() * 0.1),
        transform(u, K.Y(u, v) - 0.35, -v, west ? 2.2 : 5 + R() * 3, 0.8 + R() * 0.4, west ? 5 + R() * 3 : 2.2),
      );
    }
    const [x, z] = K.f.world(c.u, c.v);
    K.orders.push({ mesh: small, mat: 'stone', shadow: false, seen: { x, z, range: cfg.seenFrom } });
  }

  return { cemetery, cemeteryWall, grave };
}
