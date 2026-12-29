/**
 * Vertex-coloured stone stain skins: lays a subdivided skin slightly proud of a masonry face, shaded from a stain colour
 * (soot, guano, damp or moss) at its core to the underlying stone colour at its faded edges so the stone's own texture
 * runs through without decals or extra shader programs. Includes helpers for staining wall runs, tower faces and wall
 * stretches near perched points. Worker-safe.
 *
 * ```js
 * stainTowerFaces(into, mulberry32(9), { u: 0, v: 0, topY: 24, width: 9, stoneColor: [0.4, 0.37, 0.32], stainColor: [0.1, 0.1, 0.09] });
 * ```
 *
 * @level matter
 * @need streaks of soot, damp or droppings running down a tower or a wall
 * @module
 */

const ACROSS = [-1, -0.5, 0, 0.5, 1]; // columns across half-width
const UP = [0, 0.45, 1]; // rows from foot to top

/**
 * Default options for {@link stainSkin}.
 */
export const STAIN_SKIN_DEFAULTS = Object.freeze({
  off: 0.03,
  sides: true,
  dark: 0.2,
  down: false,
});

/**
 * Lays a vertex-coloured stain skin on a vertical stone face in a town's `(u, v)` frame (`z = -v`), writing its
 * triangles into `builder.raw`.
 * @param {{ raw: Function }} builder - Target geometry builder exposing `raw(x, y, z, nx, ny, nz, r, g, b)`.
 * @param {object} options
 * @param {number[]} options.stone - Underlying face colour, linear `[r, g, b]`.
 * @param {number[]} options.stain - Stain colour at full strength, linear `[r, g, b]`.
 * @param {number} options.u - The centre of the skin's lower edge along `u`, metres.
 * @param {number} options.v - The centre of the skin's lower edge along `v`, metres.
 * @param {number} options.du - Unit direction along the face (`u` component).
 * @param {number} options.dv - Unit direction along the face (`v` component).
 * @param {number} options.outU - Unit outward normal of the face (`u` component).
 * @param {number} options.outV - Unit outward normal of the face (`v` component).
 * @param {number} options.y0 - Foot elevation of the skin, metres.
 * @param {number} options.width - Width along the face, metres.
 * @param {number} options.height - Height of the skin, metres.
 * @param {number} [options.off=0.03] - Offset proud of the face along the normal, metres.
 * @param {boolean|number} [options.sides=true] - `true` fades both sides, `1` or `-1` fades one end only, `false` neither.
 * @param {number} [options.dark=0.2] - Share of the stone colour kept where the stain is strongest.
 * @param {boolean} [options.down=false] - `true` makes the stain strongest at the top and fading down; `false` strongest at the foot.
 * @returns {void}
 */
export function stainSkin(
  builder,
  {
    stone,
    stain,
    u,
    v,
    du,
    dv,
    outU,
    outV,
    y0,
    width,
    height,
    off = STAIN_SKIN_DEFAULTS.off,
    sides = STAIN_SKIN_DEFAULTS.sides,
    dark = STAIN_SKIN_DEFAULTS.dark,
    down = STAIN_SKIN_DEFAULTS.down,
  },
) {
  const at = (i, j) => {
    const a = (ACROSS[i] * width) / 2;
    const pu = u + du * a + outU * off;
    const pv = v + dv * a + outV * off;
    const c = ACROSS[i];
    const fade = Math.max(sides === true ? Math.abs(c) : Math.max(0, (sides || 0) * c), down ? 1 - UP[j] : UP[j]);
    const shade = dark + (1 - dark) * fade * fade;
    const mix = 1 - shade;
    return [
      pu,
      y0 + UP[j] * height,
      -pv,
      stone[0] * shade + stain[0] * mix,
      stone[1] * shade + stain[1] * mix,
      stone[2] * shade + stain[2] * mix,
    ];
  };
  // The town frame maps z = -v, so a face turned toward +u by +v winds the opposite way.
  const flip = du * outV - dv * outU > 0;
  const put = q => builder.raw(q[0], q[1], q[2], outU, 0, -outV, q[3], q[4], q[5]);
  for (let i = 0; i < ACROSS.length - 1; i++) {
    for (let j = 0; j < UP.length - 1; j++) {
      const p00 = at(i, j);
      const p10 = at(i + 1, j);
      const p11 = at(i + 1, j + 1);
      const p01 = at(i, j + 1);
      for (const q of flip ? [p00, p11, p10, p00, p01, p11] : [p00, p10, p11, p00, p11, p01]) put(q);
    }
  }
}

/**
 * Scatters rising or falling stain skins along a list of wall face runs `[u0, v0, du, dv, nu, nv, len]`, with an
 * optional continuous foot-band along a subset of faces (such as soot blackened along the inner foot of burned walls).
 * @param {{ raw: Function }} builder - Target geometry builder.
 * @param {() => number} rng - Seeded random stream in `[0, 1)`.
 * @param {(u: number, v: number) => number} ground - Ground elevation sampler in `(u, v)` metres.
 * @param {object} options
 * @param {number[]} options.wallColor - Underlying wall colour, linear `[r, g, b]`.
 * @param {number[]} options.stainColor - Stain colour, linear `[r, g, b]`.
 * @param {Array<[number, number, number, number, number, number, number]>} options.faces - Wall face runs `[u0, v0, du, dv, nu, nv, len]`.
 * @param {number} [options.step=7] - Nominal spacing between stain candidates along a face, metres.
 * @param {number} [options.odds=0.45] - Probability that a candidate site receives a stain.
 * @param {[number, number]} [options.width=[3, 8]] - Minimum and maximum stain width, metres.
 * @param {[number, number]} [options.height=[3, 7.9]] - Minimum and maximum stain height, metres.
 * @param {number} [options.sink=0.3] - Metres the skin's foot extends below `ground(u, v)`.
 * @param {object} [options.skin] - Extra {@link stainSkin} options for the scattered plumes.
 * @param {((u: number, v: number, du: number, dv: number) => boolean) | null} [options.skip=null] - Predicate returning true where stains are omitted (e.g. gate openings).
 * @param {object | null} [options.foot=null] - Optional continuous foot-band configuration `{ faces, step, height, sink, skin, laid }`.
 * @returns {void}
 */
export function stainWallFaces(
  builder,
  rng,
  ground,
  {
    wallColor,
    stainColor,
    faces,
    step = 7,
    odds = 0.45,
    width = [3, 8],
    height = [3, 7.9],
    sink = 0.3,
    skin = STAIN_SKIN_DEFAULTS,
    skip = null,
    foot = null,
  },
) {
  for (const [u0, v0, du, dv, outU, outV, len] of faces) {
    for (let a = step / 2; a < len; a += step * (0.7 + rng() * 0.6)) {
      const u = u0 + du * a;
      const v = v0 + dv * a;
      if (rng() > odds || (skip && skip(u, v, du, dv))) continue;
      stainSkin(builder, {
        stone: wallColor,
        stain: stainColor,
        u,
        v,
        du,
        dv,
        outU,
        outV,
        y0: ground(u, v) - sink,
        width: width[0] + rng() * (width[1] - width[0]),
        height: height[0] + rng() * (height[1] - height[0]),
        ...skin,
      });
    }
  }
  if (!foot) return;
  const fFaces = foot.faces ?? faces;
  const fStep = foot.step ?? 6;
  const fH = foot.height ?? [2.2, 3.6];
  const fSink = foot.sink ?? sink;
  const fSkin = foot.skin ?? { off: 0.02, sides: false, dark: 0.05 };
  for (const face of fFaces) {
    const [u0, v0, du, dv, outU, outV, len] = face;
    const laid = a => a > 0 && a < len && !(foot.skip && foot.skip(u0 + du * a, v0 + dv * a, du, dv, face, a));
    for (let a = fStep / 2; a < len; a += fStep) {
      const u = u0 + du * a;
      const v = v0 + dv * a;
      const high = fH[0] + rng() * (fH[1] - fH[0]);
      const back = !laid(a - fStep);
      const on = !laid(a + fStep);
      const sides = back && on ? true : back ? -1 : on ? 1 : false;
      if (laid(a))
        stainSkin(builder, {
          stone: wallColor,
          stain: stainColor,
          u,
          v,
          du,
          dv,
          outU,
          outV,
          y0: ground(u, v) - fSink,
          width: fStep,
          height: high,
          ...fSkin,
          sides,
        });
    }
  }
}

/**
 * Lays vertical stain streaks running down all four faces of a rectangular tower from `topY`, offsetting overlapping
 * streaks slightly per face so they never z-fight.
 * @param {{ raw: Function }} builder - Target geometry builder.
 * @param {() => number} rng - Seeded random stream in `[0, 1)`.
 * @param {object} options
 * @param {number} options.u - Tower centre along `u`, metres.
 * @param {number} options.v - Tower centre along `v`, metres.
 * @param {number} options.topY - Elevation where the streaks start (e.g. under a corbel course), metres.
 * @param {number} options.width - Tower face width along `u`, metres.
 * @param {number[]} options.stoneColor - Tower stone colour, linear `[r, g, b]`.
 * @param {number[]} options.stainColor - Streak stain colour, linear `[r, g, b]`.
 * @param {number} [options.depth=width] - Tower depth along `v`, metres.
 * @param {[number, number]} [options.count=[2, 4]] - Minimum and maximum streaks per face.
 * @param {[number, number]} [options.widthRange=[1.4, 3.6]] - Streak width range, metres.
 * @param {[number, number]} [options.heightRange=[6, 26]] - Streak length range (biased toward shorter runs), metres.
 * @param {number} [options.off=0.05] - Initial normal offset for the first streak on each face, metres.
 * @param {number} [options.offStep=0.02] - Additional normal offset per subsequent streak on the same face, metres.
 * @param {number} [options.dark=0.1] - Share of the stone colour kept at streak peak.
 * @param {boolean} [options.down=true] - `true` fades downward from `topY`.
 * @returns {void}
 */
export function stainTowerFaces(
  builder,
  rng,
  {
    u,
    v,
    topY,
    width,
    stoneColor,
    stainColor,
    depth = width,
    count = [2, 4],
    widthRange = [1.4, 3.6],
    heightRange = [6, 26],
    off = 0.05,
    offStep = 0.02,
    dark = 0.1,
    down = true,
  },
) {
  for (const [outU, outV] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const faceOut = outU !== 0 ? width : depth;
    const faceSpan = outU !== 0 ? depth : width;
    for (let i = 0, n = count[0] + ((rng() * (count[1] - count[0] + 1)) | 0); i < n; i++) {
      const wide = widthRange[0] + rng() * (widthRange[1] - widthRange[0]);
      const high = heightRange[0] + rng() * rng() * (heightRange[1] - heightRange[0]);
      const a = (rng() - 0.5) * (faceSpan - wide);
      const fu = u + outU * (faceOut / 2) - outV * a;
      const fv = v + outV * (faceOut / 2) + outU * a;
      stainSkin(builder, {
        stone: stoneColor,
        stain: stainColor,
        u: fu,
        v: fv,
        du: -outV,
        dv: outU,
        outU,
        outV,
        y0: topY - high,
        width: wide,
        height: high,
        off: off + i * offStep,
        dark,
        down,
      });
    }
  }
}

/**
 * Lays stain streaks down both faces of the outline wall segment nearest each point in `points` (such as weathering or
 * bird roost streaks concentrated on the parapet stretch closest to a tower).
 * @param {{ raw: Function }} builder - Target geometry builder.
 * @param {() => number} rng - Seeded random stream in `[0, 1)`.
 * @param {(u: number, v: number) => number} ground - Ground elevation sampler in `(u, v)` metres.
 * @param {object} options
 * @param {Array<{ a: [number, number], b: [number, number] }>} options.outline - Wall outline segments.
 * @param {Array<{ u: number, v: number }>} options.points - Source points `[u, v]` or `{ u, v }` to project onto the nearest wall segment.
 * @param {number[]} options.wallColor - Underlying wall colour, linear `[r, g, b]`.
 * @param {number[]} options.stainColor - Streak colour, linear `[r, g, b]`.
 * @param {number} [options.wallHeight=8.4] - Wall top height above ground, metres.
 * @param {number} [options.wallThickness=3] - Wall thickness, metres.
 * @param {number} [options.reach=30] - Half-span along the wall segment from the nearest point, metres.
 * @param {number} [options.step=3.2] - Spacing between candidate positions along the wall, metres.
 * @param {number} [options.odds=0.6] - Peak streak probability at the nearest point.
 * @param {[number, number]} [options.widthRange=[1.6, 3.4]] - Streak width range, metres.
 * @param {[number, number]} [options.heightRange=[1.2, 3.6]] - Peak streak height range, metres.
 * @param {number} [options.margin=2] - End clearance kept from segment corners, metres.
 * @param {number} [options.off=0.04] - Offset proud of the wall face, metres.
 * @param {number} [options.dark=0.15] - Share of the wall colour kept at streak peak.
 * @param {boolean} [options.down=true] - `true` fades downward from the wall head.
 * @param {((u: number, v: number) => boolean) | null} [options.skip=null] - Predicate returning true where streaks are omitted (e.g. near gates).
 * @returns {void}
 */
export function stainWallNearPoints(
  builder,
  rng,
  ground,
  {
    outline,
    points,
    wallColor,
    stainColor,
    wallHeight = 8.4,
    wallThickness = 3,
    reach = 30,
    step = 3.2,
    odds = 0.6,
    widthRange = [1.6, 3.4],
    heightRange = [1.2, 3.6],
    margin = 2,
    off = 0.04,
    dark = 0.15,
    down = true,
    skip = null,
  },
) {
  for (const pt of points) {
    const pu = Array.isArray(pt) ? pt[0] : pt.u;
    const pv = Array.isArray(pt) ? pt[1] : pt.v;
    let best = null;
    for (const { a, b } of outline) {
      const du = b[0] - a[0];
      const dv = b[1] - a[1];
      const len = Math.hypot(du, dv);
      const t = Math.max(0, Math.min(len, ((pu - a[0]) * du + (pv - a[1]) * dv) / len));
      const d = Math.hypot(a[0] + (du / len) * t - pu, a[1] + (dv / len) * t - pv);
      if (!best || d < best.d) best = { a, du: du / len, dv: dv / len, len, t, d };
    }
    if (!best) continue;
    const { a, du, dv, len, t } = best;
    for (let s = Math.max(margin, t - reach); s < Math.min(len - margin, t + reach); s += step) {
      const wallU = a[0] + du * s;
      const wallV = a[1] + dv * s;
      if (skip && skip(wallU, wallV)) continue;
      const near = 1 - Math.abs(s - t) / reach;
      for (const out of [1, -1]) {
        if (rng() > odds * (0.4 + 0.6 * near)) continue;
        const wide = widthRange[0] + rng() * (widthRange[1] - widthRange[0]);
        const high = (heightRange[0] + rng() * (heightRange[1] - heightRange[0])) * (0.5 + 0.5 * near);
        const outU = dv * out;
        const outV = -du * out;
        const fu = wallU + outU * (wallThickness / 2);
        const fv = wallV + outV * (wallThickness / 2);
        stainSkin(builder, {
          stone: wallColor,
          stain: stainColor,
          u: fu,
          v: fv,
          du,
          dv,
          outU,
          outV,
          y0: ground(wallU, wallV) + wallHeight - high,
          width: wide,
          height: high,
          off,
          dark,
          down,
        });
      }
    }
  }
}
