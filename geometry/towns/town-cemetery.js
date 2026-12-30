/**
 * A walled arid-land burial ground built into a town pass: low perimeter wall with gate posts,
 * rows of stone-kerbed graves (some wind-scoured open with exposed skeletons, others under intact
 * or broken slabs with standing, leaning or fallen headstones), house tombs along the back side,
 * scattered bones between rows, and wind-driven sand banked against the walls. Worker-safe.
 *
 * ```js
 * const plan = { yaw: 0, half: 100, depth: 200, wall: 0xb0a088, gates: [] },
 *   town = createCityFortification().cityKit({ id: 'town', decks: [], grid: new Map(), ground: groundAt }, townFrame({ id: 'town', plan, x: 0, z: 0, water: 0 }));
 * const { cemetery } = createTownCemetery();
 * cemetery(town, mulberry32(42), { u: 0, v: 60, w: 36, d: 28 });
 * ```
 *
 * @level place
 * @need a walled graveyard with headstones and tombs, some of them open
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { GB } from '../builder/builder.js';
import { C, TRS, defaultUnitShapes } from '../builder/primitives.js';
import { createTombProps } from '../props/prop-tombs.js';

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
 * @param {Function} options.houseTomb Builds a house tomb `(kit, random, x, y, z, size, yaw, wallHex)`.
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

  function cemeteryWall(kit, random, place) {
    const halfWide = place.w / 2,
      halfDeep = place.d / 2,
      col = color(kit.p.wall),
      stretch = (u0, v0, u1, v1) => {
        const len = Math.hypot(u1 - u0, v1 - v0),
          ang = Math.atan2(v1 - v0, u1 - u0),
          middleU = (u0 + u1) / 2,
          middleV = (v0 + v1) / 2,
          y = kit.Y(middleU, middleV);
        kit.stone.box(
          middleU,
          y - 0.6,
          -middleV,
          len + cfg.wallThickness - 0.03, // at a corner its end lies inside the other wall's face
          cfg.wallHeight + 0.6,
          cfg.wallThickness,
          dim(col, 0.9 + random() * 0.06),
          ang,
        );
        kit.stone.box(
          middleU,
          y + cfg.wallHeight,
          -middleV,
          len + cfg.wallThickness + 0.1,
          0.14,
          cfg.wallThickness + 0.16,
          dim(col, 1.04),
          ang,
        );
        kit.solid(middleU, middleV, len / 2 + cfg.wallThickness / 2, cfg.wallThickness / 2, ang);
      };
    stretch(place.u - halfWide, place.v - halfDeep, place.u + halfWide, place.v - halfDeep);
    stretch(place.u - halfWide, place.v - halfDeep, place.u - halfWide, place.v + halfDeep);
    stretch(place.u + halfWide, place.v - halfDeep, place.u + halfWide, place.v + halfDeep);
    stretch(place.u - halfWide, place.v + halfDeep, place.u - cfg.gateHalf, place.v + halfDeep);
    stretch(place.u + cfg.gateHalf, place.v + halfDeep, place.u + halfWide, place.v + halfDeep);
    for (const s of [-1, 1]) {
      const u = place.u + s * (cfg.gateHalf + 0.4),
        y = kit.Y(u, place.v + halfDeep);
      kit.stone.box(u, y - 0.5, -(place.v + halfDeep), 1, cfg.wallHeight + 1.4, 1, dim(col, 0.96));
      kit.stone.box(u, y + cfg.wallHeight + 0.9, -(place.v + halfDeep), 1.2, 0.2, 1.2, dim(col, 1.05));
    }
  }

  function grave(kit, small, random, u, v, opened) {
    const y = kit.Y(u, v),
      stone = k => dim(color(kit.p.wall, 0.07, random), k),
      width = cfg.graveWidth,
      depth = cfg.graveDepth;
    for (const side of [-1, 1]) {
      const n = 2 + (random() < 0.5 ? 1 : 0);
      for (let k = 0; k < n; k++)
        if (random() > 0.12)
          small.box(
            u + (side * width) / 2,
            y - 0.12,
            -(v - depth / 2 + ((k + 0.5) * depth) / n),
            0.15 + random() * 0.05,
            0.24 + random() * 0.1,
            depth / n - 0.06,
            stone(0.84 + random() * 0.12),
            (random() - 0.5) * 0.12,
            (random() - 0.5) * 0.1,
          );
      if (random() > 0.12)
        small.box(
          u,
          y - 0.12,
          -(v + (side * depth) / 2),
          width + 0.1,
          0.26 + random() * 0.08,
          0.16,
          stone(0.86 + random() * 0.1),
          (random() - 0.5) * 0.1,
        );
    }
    if (random() < opened) {
      small.box(u, y - 0.03, -v, width - 0.12, 0.04, depth - 0.12, dim(cfg.hollow, 0.9 + random() * 0.2));
      buildSkeleton(small, random, u, y + 0.02, -(v + depth / 2 - 0.08), 0, random() < 0.45 ? 0.12 + random() * 0.45 : 0.02);
    } else if (random() < 0.8) {
      const broken = random() < 0.3;
      small.box(u, y + 0.1, -v, width + 0.06, 0.16, broken ? depth * 0.55 : depth + 0.06, stone(1), (random() - 0.5) * 0.06);
      if (broken) small.box(u + 0.1, y + 0.02, -(v - depth * 0.3), width, 0.14, depth * 0.42, stone(0.94), 0.3, 0.12);
    }
    if (random() < 0.6) {
      const h = 0.7 + random() * 0.5,
        lean = (random() - 0.5) * 0.35,
        turn = (random() - 0.5) * 0.3,
        at = -(v + depth / 2 + 0.25);
      if (random() < 0.2) small.box(u + 0.3, y - 0.04, at - h / 2, 0.5, 0.14, h, stone(0.92), turn + 0.4);
      else {
        small.box(u, y - 0.3, at, 0.5, h + 0.3, 0.15, stone(0.95), turn, lean);
        small.box(u, y + h - 0.02, at - Math.sin(lean) * h, 0.36, 0.14, 0.13, stone(0.98), turn, lean);
      }
    }
  }

  function cemetery(kit, random, place = kit.p.cemetery) {
    const opened = place.opened ?? cfg.opened,
      small = new Builder(),
      halfWide = place.w / 2,
      halfDeep = place.d / 2,
      v0 = place.v - halfDeep + 9,
      v1 = place.v + halfDeep - 4;
    small.M = kit.grey.M;
    cemeteryWall(kit, random, place);
    for (let v = v0; v < v1; v += cfg.row)
      for (let u = place.u - halfWide + 2.4; u < place.u + halfWide - 2; u += cfg.plot) {
        if (Math.abs(u - place.u) < cfg.path || random() < 0.07) continue;
        grave(kit, small, random, u + (random() - 0.5) * 0.2, v + (random() - 0.5) * 0.3, opened);
      }
    for (let u = place.u - halfWide + 6; u < place.u + halfWide - 4; u += 9 + random() * 4) {
      const s = 2.8 + random() * 1.4,
        v = place.v - halfDeep + 4;
      buildHouseTomb(kit, random, u, kit.Y(u, v), -v, s, Math.PI, kit.p.wall);
      kit.solid(u, v, s * 0.55, s * 0.55);
    }
    for (let k = 0; k < Math.round((place.w * place.d * opened) / (260 * cfg.opened)); k++) {
      const u = place.u + (random() - 0.5) * (place.w - 6),
        v = place.v + (random() - 0.5) * (place.d - 12);
      buildSkeleton(small, random, u, kit.Y(u, v) + 0.02, -v, random() * 6.3, 0.9);
    }
    for (let k = 0; k < 10; k++) {
      const along = random(),
        west = k % 3 === 0,
        u = west ? place.u - halfWide + 1.6 : place.u - halfWide + along * place.w,
        v = west ? place.v - halfDeep + along * place.d : place.v - halfDeep + 1.6;
      kit.rock.add(
        shapes.sph,
        dim(cfg.sand, 0.94 + random() * 0.1),
        transform(u, kit.Y(u, v) - 0.35, -v, west ? 2.2 : 5 + random() * 3, 0.8 + random() * 0.4, west ? 5 + random() * 3 : 2.2),
      );
    }
    const [x, z] = kit.f.world(place.u, place.v);
    kit.orders.push({ mesh: small, mat: 'stone', shadow: false, seen: { x, z, range: cfg.seenFrom } });
  }

  return { cemetery, cemeteryWall, grave };
}
