/**
 * Build revolved vessels, hooped stave tankards, curved handles, and carved tabletop pieces for a geometry builder.
 * @module
 */

const TAU = Math.PI * 2;

function deterministicHash(indexA, indexB, seed) {
  const value = Math.sin(indexA * 127.1 + indexB * 311.7 + seed * 74.7) * 43758.5453123;
  return value - Math.floor(value);
}

function rotateYaw(x, y, z, cosYaw, sinYaw, origin, out) {
  out[0] = origin[0] + x * cosYaw + z * sinYaw;
  out[1] = origin[1] + y;
  out[2] = origin[2] - x * sinYaw + z * cosYaw;
}

/**
 * Revolve a 2D `[radius, y]` profile around a vertical axis into triangles with smooth or faceted stave normals.
 * When `wallThickness` is positive, an open rim lip and darkened interior cavity are generated automatically.
 *
 * @param {Pick<import('./builder.js').GB, 'raw'>} builder - Destination geometry builder.
 * @param {ReadonlyArray<ReadonlyArray<number>>} profile - Ordered `[radius, height]` rings from base to rim (metres).
 * @param {{
 *   origin?: ReadonlyArray<number>,
 *   yaw?: number,
 *   segments?: number,
 *   wallThickness?: number,
 *   staves?: boolean,
 *   seed?: number,
 *   interiorShade?: number,
 *   hoops?: ReadonlyArray<ReadonlyArray<number>>,
 *   color: ArrayLike<number> | ((ringRatio: number, angleRatio: number) => ArrayLike<number>)
 * }} options - Placement, tessellation, optional hollow wall thickness, stave faceting, and linear RGB colour.
 * @example
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { revolveProfile } from 'roamwright/geometry/lathed-vessel.js';
 *
 * const pottery = new GeometryBuilder();
 * revolveProfile(pottery, [[0, 0], [0.08, 0], [0.12, 0.14], [0.07, 0.26], [0.09, 0.3]], {
 *   wallThickness: 0.012,
 *   color: [0.52, 0.34, 0.22],
 * });
 * ```
 */
export function revolveProfile(builder, profile, options) {
  if (!profile || profile.length < 2) return;
  const origin = options.origin ?? [0, 0, 0],
    yaw = options.yaw ?? 0,
    cosYaw = Math.cos(yaw),
    sinYaw = Math.sin(yaw),
    segments = Math.max(5, Math.round(options.segments ?? 16)),
    wallThickness = Math.max(0, options.wallThickness ?? 0),
    staves = !!options.staves,
    seed = options.seed ?? 1,
    interiorShade = options.interiorShade ?? 0.42,
    colorOption = options.color,
    hasSampler = typeof colorOption === 'function';

  // Assemble full ring list: outer profile from base to rim, plus optional rim lip and inner cavity.
  const rings = [];
  for (let i = 0; i < profile.length; i++) {
    rings.push([Math.max(0, profile[i][0]), profile[i][1], 1]);
  }
  if (wallThickness > 0) {
    const rim = profile[profile.length - 1],
      innerRimRadius = Math.max(0.002, rim[0] - wallThickness);
    rings.push([innerRimRadius, rim[1], 0.86]);
    for (let i = profile.length - 2; i >= 1; i--) {
      const ringRadius = Math.max(0.002, profile[i][0] - wallThickness),
        ringY = Math.max(profile[0][1] + wallThickness, profile[i][1]);
      rings.push([ringRadius, ringY, interiorShade]);
    }
    rings.push([0, profile[0][1] + wallThickness, interiorShade * 0.85]);
  }

  const ringCount = rings.length,
    pointA = [0, 0, 0],
    pointB = [0, 0, 0],
    pointC = [0, 0, 0],
    pointD = [0, 0, 0],
    normalA = [0, 1, 0],
    normalB = [0, 1, 0],
    normalC = [0, 1, 0],
    normalD = [0, 1, 0];

  // Precompute per-ring slope normals along the profile curve.
  const radialSlope = new Float64Array(ringCount),
    verticalSlope = new Float64Array(ringCount);
  for (let i = 0; i < ringCount; i++) {
    const prev = rings[Math.max(0, i - 1)],
      next = rings[Math.min(ringCount - 1, i + 1)],
      dr = next[0] - prev[0],
      dy = next[1] - prev[1],
      len = Math.hypot(dr, dy) || 1;
    // Outward normal in meridian plane for contour (r(s), y(s)): (dy, -dr) / len.
    radialSlope[i] = dy / len;
    verticalSlope[i] = -dr / len;
  }

  for (let i = 0; i < ringCount - 1; i++) {
    const [r0, y0, shade0] = rings[i],
      [r1, y1, shade1] = rings[i + 1];
    if (r0 < 1e-6 && r1 < 1e-6) continue;
    const ringRatio = i / Math.max(1, profile.length - 1);
    for (let seg = 0; seg < segments; seg++) {
      const a0 = (seg / segments) * TAU,
        a1 = ((seg + 1) / segments) * TAU,
        midA = ((seg + 0.5) / segments) * TAU,
        s0 = Math.sin(a0),
        c0 = Math.cos(a0),
        s1 = Math.sin(a1),
        c1 = Math.cos(a1);

      const staveShade = staves ? 0.88 + 0.22 * deterministicHash(seg, 3, seed) : 1,
        baseColor = hasSampler ? colorOption(Math.min(1, ringRatio), (seg + 0.5) / segments) : colorOption,
        tone0 = [baseColor[0] * shade0 * staveShade, baseColor[1] * shade0 * staveShade, baseColor[2] * shade0 * staveShade],
        tone1 = [baseColor[0] * shade1 * staveShade, baseColor[1] * shade1 * staveShade, baseColor[2] * shade1 * staveShade];

      rotateYaw(s0 * r0, y0, c0 * r0, cosYaw, sinYaw, origin, pointA);
      rotateYaw(s1 * r0, y0, c1 * r0, cosYaw, sinYaw, origin, pointB);
      rotateYaw(s1 * r1, y1, c1 * r1, cosYaw, sinYaw, origin, pointC);
      rotateYaw(s0 * r1, y1, c0 * r1, cosYaw, sinYaw, origin, pointD);

      if (staves) {
        const sm = Math.sin(midA),
          cm = Math.cos(midA),
          dr = r1 - r0,
          dy = y1 - y0,
          len = Math.hypot(dr, dy) || 1,
          nr = dy / len,
          ny = -dr / len,
          wx = sm * nr * cosYaw + cm * nr * sinYaw,
          wz = -sm * nr * sinYaw + cm * nr * cosYaw;
        normalA[0] = normalB[0] = normalC[0] = normalD[0] = wx;
        normalA[1] = normalB[1] = normalC[1] = normalD[1] = ny;
        normalA[2] = normalB[2] = normalC[2] = normalD[2] = wz;
      } else {
        const nr0 = radialSlope[i],
          ny0 = verticalSlope[i],
          nr1 = radialSlope[i + 1],
          ny1 = verticalSlope[i + 1];
        normalA[0] = s0 * nr0 * cosYaw + c0 * nr0 * sinYaw;
        normalA[1] = ny0;
        normalA[2] = -s0 * nr0 * sinYaw + c0 * nr0 * cosYaw;

        normalB[0] = s1 * nr0 * cosYaw + c1 * nr0 * sinYaw;
        normalB[1] = ny0;
        normalB[2] = -s1 * nr0 * sinYaw + c1 * nr0 * cosYaw;

        normalC[0] = s1 * nr1 * cosYaw + c1 * nr1 * sinYaw;
        normalC[1] = ny1;
        normalC[2] = -s1 * nr1 * sinYaw + c1 * nr1 * cosYaw;

        normalD[0] = s0 * nr1 * cosYaw + c0 * nr1 * sinYaw;
        normalD[1] = ny1;
        normalD[2] = -s0 * nr1 * sinYaw + c0 * nr1 * cosYaw;
      }

      if (r0 > 1e-6) {
        builder.raw(pointA[0], pointA[1], pointA[2], normalA[0], normalA[1], normalA[2], tone0[0], tone0[1], tone0[2]);
        builder.raw(pointB[0], pointB[1], pointB[2], normalB[0], normalB[1], normalB[2], tone0[0], tone0[1], tone0[2]);
        builder.raw(pointC[0], pointC[1], pointC[2], normalC[0], normalC[1], normalC[2], tone1[0], tone1[1], tone1[2]);
      }
      if (r1 > 1e-6) {
        builder.raw(pointA[0], pointA[1], pointA[2], normalA[0], normalA[1], normalA[2], tone0[0], tone0[1], tone0[2]);
        builder.raw(pointC[0], pointC[1], pointC[2], normalC[0], normalC[1], normalC[2], tone1[0], tone1[1], tone1[2]);
        builder.raw(pointD[0], pointD[1], pointD[2], normalD[0], normalD[1], normalD[2], tone1[0], tone1[1], tone1[2]);
      }
    }
  }

  if (options.hoops) {
    const baseY = profile[0][1],
      topY = profile[profile.length - 1][1],
      spanY = Math.max(1e-4, topY - baseY);
    for (let h = 0; h < options.hoops.length; h++) {
      const [yRatio, bandHeight, proud, rColor, gColor, bColor] = options.hoops[h],
        hoopY = baseY + yRatio * spanY,
        radius = sampleProfileRadius(profile, hoopY) + proud;
      revolveProfile(
        builder,
        [
          [radius - proud * 0.6, hoopY - bandHeight * 0.5],
          [radius, hoopY - bandHeight * 0.35],
          [radius, hoopY + bandHeight * 0.35],
          [radius - proud * 0.6, hoopY + bandHeight * 0.5],
        ],
        {
          origin,
          yaw,
          segments,
          staves,
          seed: seed + 19 + h,
          color: [rColor, gColor, bColor],
        },
      );
    }
  }
}

function sampleProfileRadius(profile, targetY) {
  for (let i = 0; i < profile.length - 1; i++) {
    const y0 = profile[i][1],
      y1 = profile[i + 1][1];
    if ((targetY >= y0 && targetY <= y1) || (targetY <= y0 && targetY >= y1)) {
      const t = Math.abs(y1 - y0) > 1e-6 ? (targetY - y0) / (y1 - y0) : 0;
      return profile[i][0] + (profile[i + 1][0] - profile[i][0]) * t;
    }
  }
  return profile[profile.length - 1][0];
}

/**
 * Sweep a curved strap or loop handle along `[radiusOffset, y]` points in the vessel's `+Z` half-plane.
 *
 * @param {Pick<import('./builder.js').GB, 'raw'>} builder - Destination geometry builder.
 * @param {ReadonlyArray<number>} origin - Vessel base `[x, y, z]` in builder space.
 * @param {number} yaw - Rotation around `+Y` in radians.
 * @param {ReadonlyArray<ReadonlyArray<number>>} spine - Ordered `[radialZ, heightY]` handle spine points.
 * @param {number} tubeRadius - Handle cross-section radius in metres.
 * @param {ArrayLike<number>} color - Linear RGB colour `[r, g, b]`.
 * @param {number} [sides=6] - Radial sides around the handle tube.
 */
export function vesselHandle(builder, origin, yaw, spine, tubeRadius, color, sides = 6) {
  if (!spine || spine.length < 2) return;
  const cosYaw = Math.cos(yaw),
    sinYaw = Math.sin(yaw),
    rings = [],
    ringNormals = [];
  for (let i = 0; i < spine.length; i++) {
    const prev = spine[Math.max(0, i - 1)],
      next = spine[Math.min(spine.length - 1, i + 1)],
      tz = next[0] - prev[0],
      ty = next[1] - prev[1],
      tLen = Math.hypot(tz, ty) || 1,
      // Normal in the (Y, Z) handle plane perpendicular to tangent:
      ny = -tz / tLen,
      nz = ty / tLen,
      taper = 1 - 0.18 * Math.sin((i / (spine.length - 1)) * Math.PI),
      ring = [],
      norms = [];
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * TAU,
        ca = Math.cos(a),
        sa = Math.sin(a),
        // Cross-section basis: +X (width) and (0, ny, nz) (in-plane normal), flattened slightly like a strap handle.
        lx = sa * tubeRadius * 1.15 * taper,
        ly = spine[i][1] + ca * ny * tubeRadius * 0.85 * taper,
        lz = spine[i][0] + ca * nz * tubeRadius * 0.85 * taper,
        wp = [0, 0, 0],
        wn = [0, 0, 0];
      rotateYaw(lx, ly, lz, cosYaw, sinYaw, origin, wp);
      wn[0] = sa * cosYaw + ca * nz * sinYaw;
      wn[1] = ca * ny;
      wn[2] = -sa * sinYaw + ca * nz * cosYaw;
      const nLen = Math.hypot(wn[0], wn[1], wn[2]) || 1;
      wn[0] /= nLen;
      wn[1] /= nLen;
      wn[2] /= nLen;
      ring.push(wp);
      norms.push(wn);
    }
    rings.push(ring);
    ringNormals.push(norms);
  }
  for (let i = 0; i < rings.length - 1; i++) {
    const r0 = rings[i],
      r1 = rings[i + 1],
      n0 = ringNormals[i],
      n1 = ringNormals[i + 1];
    for (let k = 0; k < sides; k++) {
      const k1 = (k + 1) % sides,
        a = r0[k],
        b = r0[k1],
        c = r1[k1],
        d = r1[k],
        na = n0[k],
        nb = n0[k1],
        nc = n1[k1],
        nd = n1[k];
      builder.raw(a[0], a[1], a[2], na[0], na[1], na[2], color[0], color[1], color[2]);
      builder.raw(b[0], b[1], b[2], nb[0], nb[1], nb[2], color[0], color[1], color[2]);
      builder.raw(c[0], c[1], c[2], nc[0], nc[1], nc[2], color[0], color[1], color[2]);

      builder.raw(a[0], a[1], a[2], na[0], na[1], na[2], color[0], color[1], color[2]);
      builder.raw(c[0], c[1], c[2], nc[0], nc[1], nc[2], color[0], color[1], color[2]);
      builder.raw(d[0], d[1], d[2], nd[0], nd[1], nd[2], color[0], color[1], color[2]);
    }
  }
}
