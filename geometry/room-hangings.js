/**
 * Wall hangings, curtains, banners, and cloak pegs for procedural rooms: pleated tapestries on metal rods (intact, torn, or
 * pulled down onto the floor), heavy doorway curtains, standing pole banners, framed wall banners, and pegged cloaks. Built
 * into a room started with `startRoom` (`room-frame.js`), in its frame.
 * @module
 */

import { dim } from '../math/color.js';
import { createHash } from '../math/random.js';
import { C, createFigureUnitShapes, createUnitShapes } from './primitives.js';
import { bar, put, shape } from './room-frame.js';

const IRON = [0.05, 0.045, 0.04],
  OAK = 0x4e3a28,
  WOOD = 0x3a2a1e,
  PLINTH = 0x9c988c,
  FIELD = 0x6a2424,
  BORDER = 0x8a7040,
  CURTAIN = 0x4a1e1c,
  CLOAK = [0.22, 0.2, 0.17],
  BANNER_FIELD = 0x2a3a5a,
  BANNER_INNER = 0x3a4c6e,
  BANNER_EMBLEM = [0.55, 0.42, 0.18];

const toLinear = tone => (Array.isArray(tone) ? tone : C(tone));

/**
 * Makes a room's hanging and cloth-dressing builders.
 * @param {object} [options]
 * @param {object} [options.shapes] - The unit shapes (`createUnitShapes`).
 * @param {(i: number, j: number, salt: number) => number} [options.hash] - Seeded hash in `[0, 1)`.
 * @returns {{ wallHanging: Function, curtain: Function, poleBanner: Function, wallBanner: Function, wallPegs: Function }}
 */
export function createRoomHangings({ shapes: U = createUnitShapes(), hash = createHash() } = {}) {
  const cloakShape = U.cloak ?? createFigureUnitShapes().cloak;
  /**
   * A pleated cloth tapestry hung from a metal rod along a wall: along `x` (`axis: 'x'`, facing into the room from `side` `-1`
   * north or `1` south) or along `z` (`axis: 'z'`, `side` `-1` west or `1` east). Supports intact, `torn` (sagging from one
   * end), or `pulledDown` (crumpled on the floor under its empty rod) states.
   *
   * @param {object} R - The room.
   * @param {number} x - Middle X of the hanging (or wall-offset X when `axis === 'z'`), metres.
   * @param {number} z - Wall-offset Z (or middle Z when `axis === 'z'`), metres.
   * @param {object} [o]
   * @param {'x'|'z'} [o.axis='x'] - Wall run axis.
   * @param {number} [o.side=-1] - Wall side (`-1` north/west, `1` south/east).
   * @param {number} [o.top=4.45] - Height of the hanging's top edge, metres.
   * @param {number} [o.height=1.7] - Hanging height, metres.
   * @param {number} [o.width=2.2] - Hanging width along the wall, metres.
   * @param {number|number[]} [o.field=0x6a2424] - Field colour (sRGB hex or linear RGB).
   * @param {number|number[]} [o.border=0x8a7040] - Edge border, trim and device colour.
   * @param {number[]} [o.rodColor] - Linear RGB of the hanging rod and brackets (iron by default).
   * @param {number} [o.strips=12] - Pleat strip count.
   * @param {number} [o.fold=0.035] - Alternating pleat depth, metres.
   * @param {boolean} [o.torn=false] - Sagging free at one end.
   * @param {boolean} [o.pulledDown=false] - Crumpled on the floor under the empty rod.
   * @param {boolean} [o.bands=true] - Draw top and bottom horizontal trim bands when intact.
   * @param {number} [o.fringe=16] - Bottom fringe count when intact (`0` for none).
   * @param {object|false} [o.device] - Central diamond emblem `{ outer, inner, y?, innerY? }` (pass `false` for none).
   * @param {number|null} [o.bracketWall=null] - Wall-side Z (for `axis: 'x'`) or X (for `axis: 'z'`) for rod brackets; omit for none.
   * @param {number} [o.rodOverhang=0.12] - Metres the rod extends past each side of the cloth.
   * @param {number} [o.rodLift=0.02] - Height of the rod above `top`, metres.
   * @param {number} [o.seed=0] - Seed for subtle field shade jitter.
   * @param {number} [o.salt=9811] - Hash salt for field shade jitter.
   * @param {number} [o.floorWall=0] - Crumpled pile Z offset (`side * (HZ - 0.7)`) when `pulledDown` is true.
   */
  function wallHanging(R, x, z, o = {}) {
    const axis = o.axis ?? 'x',
      side = o.side ?? -1,
      top = o.top ?? 4.45,
      h = o.height ?? 1.7,
      w = o.width ?? 2.2,
      baseField = toLinear(o.field ?? FIELD),
      gold = toLinear(o.border ?? BORDER),
      rodCol = o.rodColor ?? IRON,
      strips = o.strips ?? 12,
      fold = o.fold ?? 0.035,
      torn = !!o.torn,
      overhang = o.rodOverhang ?? 0.12,
      rodLift = o.rodLift ?? 0.02;

    if (o.pulledDown) {
      const pileZ = o.pileZ ?? z - side * 0.34;
      for (let i = 0; i < 6; i++)
        shape(R.B.cloth, R, U.sph, dim(baseField, 0.8 + 0.06 * i), x - 0.8 + i * 0.32, 0, pileZ - side * (i % 2) * 0.25, 0.5, 0.18, 0.6, i);
      shape(R.B.metal, R, U.cyl, rodCol, x - w / 2 - overhang, top + rodLift, z, 0.05, w + 2 * overhang, 0.05, 0, 0, -Math.PI / 2);
      return;
    }

    if (axis === 'z') {
      const inward = -side,
        foot = top - h;
      for (let k = 0; k < strips; k++) {
        const s = -w / 2 + ((k + 0.5) / strips) * w;
        put(
          R.B.cloth,
          R,
          x + inward * (k % 2) * fold,
          foot,
          z + s,
          0.025,
          h,
          w / strips + 0.004,
          k === 0 || k === strips - 1 ? gold : dim(baseField, 0.95 + 0.08 * (k % 2)),
        );
      }
      if (o.device !== false) {
        const dev = o.device ?? { outer: 0.8, inner: 0.5, y: foot + 0.8, innerY: foot + 0.95 };
        put(R.B.cloth, R, x + inward * 0.04, dev.y, z, 0.02, dev.outer, dev.outer, gold, 0, Math.PI / 4);
        put(R.B.cloth, R, x + inward * 0.05, dev.innerY, z, 0.02, dev.inner, dev.inner, dim(baseField, 0.7), 0, Math.PI / 4);
      }
      shape(R.B.metal, R, U.cyl, rodCol, x, top + rodLift, z - w / 2 - overhang, 0.05, w + 2 * overhang, 0.05, 0, Math.PI / 2);
      return;
    }

    const field = o.varyField === false ? baseField : dim(baseField, 0.9 + 0.12 * hash(o.seed ?? 0, 1, o.salt ?? 9811)),
      lean = torn ? side * 0.32 : 0;
    for (let k = 0; k < strips; k++) {
      const s = -w / 2 + ((k + 0.5) / strips) * w,
        pleat = (k % 2) * fold,
        drop = torn ? (s + w / 2) * 0.32 : 0;
      put(
        R.B.cloth,
        R,
        x + s,
        top - h - drop,
        z - side * pleat,
        w / strips + 0.004,
        h,
        0.025,
        dim(k === 0 || k === strips - 1 ? gold : field, 0.92 + 0.1 * (k % 2)),
        0,
        0,
        lean * 0.15,
      );
    }
    if (!torn) {
      if (o.bands !== false) {
        put(R.B.cloth, R, x, top - 0.16, z - side * 0.04, w, 0.12, 0.02, gold);
        put(R.B.cloth, R, x, top - h, z - side * 0.04, w, 0.12, 0.02, gold);
      }
      if (o.device !== false) {
        const dev = o.device ?? { outer: 0.42, inner: 0.22 };
        put(R.B.cloth, R, x, top - h * 0.62, z - side * 0.045, dev.outer, dev.outer, 0.02, dim(gold, 0.95), 0, 0, Math.PI / 4);
        put(R.B.cloth, R, x, top - h * 0.62 + 0.09, z - side * 0.05, dev.inner, dev.inner, 0.02, dim(field, 0.7), 0, 0, Math.PI / 4);
      }
      const fringe = o.fringe ?? 16;
      for (let k = 0; k < fringe; k++)
        put(R.B.cloth, R, x - w / 2 + ((k + 0.5) / fringe) * w, top - h - 0.09, z, 0.03, 0.1, 0.02, dim(gold, 0.8));
    }
    shape(R.B.metal, R, U.cyl, rodCol, x - w / 2 - overhang, top + rodLift, z, 0.05, w + 2 * overhang, 0.05, 0, 0, -Math.PI / 2);
    if (o.bracketWall !== undefined && o.bracketWall !== null) {
      for (const s of [-1, 1]) put(R.B.metal, R, x + s * (w / 2 + 0.05), top - 0.04, o.bracketWall, 0.04, 0.12, 0.36, rodCol);
    }
  }

  /**
   * A heavy pleated cloth curtain hanging from a metal rod over a doorway or passage.
   *
   * @param {object} R - The room.
   * @param {number} x - Curtain X position, metres.
   * @param {number} y - Foot height, metres.
   * @param {number} z - Curtain middle Z (or wall-offset Z when `axis === 'x'`), metres.
   * @param {object} [o]
   * @param {'z'|'x'} [o.axis='z'] - Direction the curtain spans.
   * @param {number} [o.height=3.02] - Curtain height, metres.
   * @param {number} [o.folds=9] - Number of deep vertical folds.
   * @param {number} [o.step=0.165] - Spacing between folds, metres.
   * @param {number} [o.foldWidth=0.19] - Width of each fold strip, metres.
   * @param {number} [o.foldDepth=0.06] - Alternating forward depth of folds, metres.
   * @param {number} [o.thick=0.05] - Cloth strip thickness, metres.
   * @param {number|number[]} [o.tone=0x4a1e1c] - Cloth colour (sRGB hex or linear RGB).
   * @param {number[]} [o.rodColor] - Rod linear RGB (iron by default).
   * @param {number} [o.rodOffset=0.02] - Forward rod offset from curtain plane, metres.
   * @param {number} [o.rodLen=1.6] - Rod length, metres.
   */
  function curtain(R, x, y, z, o = {}) {
    const axis = o.axis ?? 'z',
      h = o.height ?? 3.02,
      folds = o.folds ?? 9,
      step = o.step ?? 0.165,
      foldW = o.foldWidth ?? 0.19,
      foldD = o.foldDepth ?? 0.06,
      thick = o.thick ?? 0.05,
      col = toLinear(o.tone ?? CURTAIN),
      rodCol = o.rodColor ?? IRON,
      rodOffset = o.rodOffset ?? 0.02,
      rodLen = o.rodLen ?? (folds - 1) * step + 0.28,
      half = ((folds - 1) * step) / 2;
    for (let k = 0; k < folds; k++) {
      const s = -half + k * step,
        colK = dim(col, 0.8 + 0.14 * (k % 2));
      if (axis === 'z') put(R.B.cloth, R, x + (k % 2) * foldD, y, z + s, thick, h, foldW, colK);
      else put(R.B.cloth, R, x + s, y, z + (k % 2) * foldD, foldW, h, thick, colK);
    }
    if (axis === 'z') shape(R.B.metal, R, U.cyl, rodCol, x + rodOffset, y + h + 0.02, z - rodLen / 2, 0.04, rodLen, 0.04, 0, Math.PI / 2);
    else shape(R.B.metal, R, U.cyl, rodCol, x - rodLen / 2, y + h + 0.02, z + rodOffset, 0.04, rodLen, 0.04, 0, 0, -Math.PI / 2);
  }

  /**
   * A standing banner on a stone plinth, wooden pole, finial, and crossbar, with pleated cloth and an optional diamond device.
   *
   * @param {object} R - The room.
   * @param {number} x - Plinth middle X, metres.
   * @param {number} y - Floor height under plinth, metres.
   * @param {number} z - Plinth middle Z, metres.
   * @param {object} [o]
   * @param {number|number[]} [o.field=0x6a2424] - Cloth field colour.
   * @param {number|number[]} [o.device=0x8a7040] - Diamond emblem and finial colour.
   * @param {number|number[]} [o.wood=0x3a2a1e] - Pole and crossbar colour.
   * @param {number|number[]} [o.plinth=0x9c988c] - Plinth stone colour.
   * @param {boolean} [o.solid=true] - Register a floor collision bar.
   */
  function poleBanner(R, x, y, z, o = {}) {
    const field = toLinear(o.field ?? FIELD),
      gold = toLinear(o.device ?? BORDER),
      wood = toLinear(o.wood ?? WOOD),
      plinth = toLinear(o.plinth ?? PLINTH);
    put(R.B.polished, R, x, y, z, 0.36, 0.12, 0.36, dim(plinth, 0.8));
    shape(R.B.wood, R, U.cyl, dim(wood, 0.8), x, y + 0.12, z, 0.06, 3.6, 0.06);
    shape(R.B.metal, R, U.cone6, dim(gold, 1.1), x, y + 3.72, z, 0.1, 0.24, 0.1);
    put(R.B.wood, R, x, y + 3.4, z, 0.04, 0.04, 0.9, dim(wood, 0.8));
    for (let k = 0; k < 5; k++)
      put(
        R.B.cloth,
        R,
        x + (k % 2) * 0.02,
        y + 1.7,
        z - 0.36 + k * 0.18,
        0.025,
        1.7 - (k === 2 ? 0.25 : 0),
        0.19,
        dim(field, 0.82 + 0.08 * (k % 2)),
      );
    put(R.B.cloth, R, x + 0.015, y + 2.6, z, 0.03, 0.34, 0.34, dim(gold, 0.85), 0, 0, Math.PI / 4);
    if (o.solid !== false) bar(R, x, z, 0.2, 0.2);
  }

  /**
   * A flat framed wall banner with an optional round metal emblem (for a council wall or ceremonial hall).
   *
   * @param {object} R - The room.
   * @param {number} x - Wall-plane X, metres.
   * @param {number} y - Bottom height of the banner, metres.
   * @param {number} z - Middle Z, metres.
   * @param {object} [o]
   * @param {number} [o.height=3.4] - Outer banner height, metres.
   * @param {number} [o.width=1.9] - Outer banner width, metres.
   * @param {number} [o.side=1] - Wall side (`1` east wall facing `-x`, `-1` west wall facing `+x`).
   * @param {number|number[]} [o.field=0x2a3a5a] - Outer border cloth colour.
   * @param {number|number[]} [o.inner=0x3a4c6e] - Inner field cloth colour.
   * @param {number[]|false} [o.emblem] - Linear RGB of the circular metal emblem (`false` for none).
   * @param {number} [o.emblemSize=0.9] - Emblem diameter, metres.
   * @param {number} [o.emblemY] - Emblem height, metres (`y + height * 0.56` by default).
   */
  function wallBanner(R, x, y, z, o = {}) {
    const h = o.height ?? 3.4,
      w = o.width ?? 1.9,
      inward = -(o.side ?? 1),
      field = toLinear(o.field ?? BANNER_FIELD),
      inner = toLinear(o.inner ?? BANNER_INNER);
    put(R.B.cloth, R, x, y, z, 0.03, h, w, field);
    put(R.B.cloth, R, x + inward * 0.01, y + 0.15, z, 0.03, h - 0.3, w - 0.3, inner);
    if (o.emblem !== false) {
      const em = o.emblem ?? BANNER_EMBLEM,
        size = o.emblemSize ?? 0.9,
        ey = o.emblemY ?? y + 1.9;
      shape(R.B.metal, R, U.cyl16, em, x + inward * 0.03, ey, z, size, 0.03, size, 0, 0, Math.PI / 2);
    }
  }

  /**
   * A row of wooden pegs set into a wall, with an optional hanging cloak and satchel/bag.
   *
   * @param {object} R - The room.
   * @param {number} x - Peg X position, metres.
   * @param {number} y - Peg height, metres.
   * @param {number} z - First peg Z position, metres.
   * @param {object} [o]
   * @param {number} [o.count=4] - Number of pegs.
   * @param {number} [o.step=-0.3] - Spacing along Z between pegs, metres.
   * @param {number|number[]} [o.tone=0x4e3a28] - Peg wood colour.
   * @param {object|false} [o.cloak] - Hanging cloak `{ x?, y?, z?, size?: [sx, sy, sz], tone?, yaw? }` (`false` for none).
   * @param {object|null} [o.bag=null] - Optional hanging bag `{ x, y, z, size: [sx, sy, sz], tone }`.
   */
  function wallPegs(R, x, y, z, o = {}) {
    const count = o.count ?? 4,
      step = o.step ?? -0.3,
      wood = toLinear(o.tone ?? OAK);
    for (let k = 0; k < count; k++) put(R.B.wood, R, x, y, z + k * step, 0.12, 0.04, 0.04, wood);
    if (o.cloak !== false) {
      const c = o.cloak ?? {},
        [sx, sy, sz] = c.size ?? [0.4, 1.1, 0.22],
        col = toLinear(c.tone ?? CLOAK);
      shape(R.B.cloth, R, cloakShape, col, c.x ?? x + 0.14, c.y ?? y + 0.02, c.z ?? z + step, sx, sy, sz, c.yaw ?? Math.PI / 2);
    }
    if (o.bag) {
      const b = o.bag,
        [sx, sy, sz] = b.size ?? [0.22, 0.4, 0.14];
      shape(R.B.cloth, R, U.sph, toLinear(b.tone), b.x, b.y, b.z, sx, sy, sz);
    }
  }

  return { wallHanging, curtain, poleBanner, wallBanner, wallPegs };
}
