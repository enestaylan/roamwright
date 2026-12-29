/**
 * Procedural catenary-sagged canvas sheets and grounded contact-occlusion helpers for static geometry builders.
 * Pure typed-array math with zero Three.js dependency so Web Workers and Node tests can call it directly.
 *
 * ```js
 * const corners = [[-2, 2.6, -1.5], [2, 2.6, -1.5], [2, 2.1, 1.5], [-2, 2.1, 1.5]];
 * catenaryCanvas(into, corners, { sag: 0.2, color: [0.62, 0.55, 0.42] });
 * contactShadowPad(into, { width: 4, depth: 3 }); // the ground under it is darker
 * ```
 *
 * @level part
 * @need a canvas roof or an awning that sags between four corners
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { clamp, lerp, TAU } from '../../math/numbers/scalar.js';
import { CLOTH_HOLD, clothTag } from './cloth-tags.js';
import { sampleSurface } from '../shapes/sampled-surface.js';

function panelNoise(index, seed) {
  const raw = Math.sin(index * 127.1 + seed * 311.7) * 43758.5453123;
  return raw - Math.floor(raw);
}

function bilinearPoint(corners, u, v, out) {
  const [topLeft, topRight, bottomRight, bottomLeft] = corners;
  const topX = lerp(topLeft[0], topRight[0], u);
  const topY = lerp(topLeft[1], topRight[1], u);
  const topZ = lerp(topLeft[2], topRight[2], u);
  const bottomX = lerp(bottomLeft[0], bottomRight[0], u);
  const bottomY = lerp(bottomLeft[1], bottomRight[1], u);
  const bottomZ = lerp(bottomLeft[2], bottomRight[2], u);
  out[0] = lerp(topX, bottomX, v);
  out[1] = lerp(topY, bottomY, v);
  out[2] = lerp(topZ, bottomZ, v);
  return out;
}

function sheetNormal(corners, out) {
  const [topLeft, topRight, , bottomLeft] = corners;
  const ux = topRight[0] - topLeft[0];
  const uy = topRight[1] - topLeft[1];
  const uz = topRight[2] - topLeft[2];
  const vx = bottomLeft[0] - topLeft[0];
  const vy = bottomLeft[1] - topLeft[1];
  const vz = bottomLeft[2] - topLeft[2];
  const nx = vy * uz - vz * uy;
  const ny = vz * ux - vx * uz;
  const nz = vx * uy - vy * ux;
  const length = Math.hypot(nx, ny, nz) || 1;
  out[0] = nx / length;
  out[1] = ny / length;
  out[2] = nz / length;
  return out;
}

/**
 * Append a subdivided canvas sheet stretched between four corner anchors `[topLeft, topRight, bottomRight, bottomLeft]`.
 * Applies natural gravity catenary sag, optional wind/pressure belly, scalloped tension along edges, and stitched panel
 * seam darkening encoded in vertex colours.
 *
 * @param {Pick<import('../builder/builder.js').GB, 'raw'>} builder - Destination geometry builder.
 * @param {Array<ArrayLike<number>>} corners - Four `[x, y, z]` anchors in `[topLeft, topRight, bottomRight, bottomLeft]` order.
 * @param {{
 *   columns?: number,
 *   rows?: number,
 *   sag?: number,
 *   edgeSagU?: number,
 *   edgeSagV?: number,
 *   ridgeSag?: number,
 *   sagDir?: ArrayLike<number>,
 *   belly?: number,
 *   bellyDir?: ArrayLike<number>,
 *   scallopU?: number,
 *   scallopV?: number,
 *   scallopCountU?: number,
 *   scallopCountV?: number,
 *   panelsU?: number,
 *   panelsV?: number,
 *   seamDarken?: number,
 *   panelVariation?: number,
 *   hemDarken?: number,
 *   reefBands?: number[],
 *   reefDarken?: number,
 *   seed?: number,
 *   color: ArrayLike<number> | ((u: number, v: number) => ArrayLike<number>),
 *   sharp?: boolean,
 *   flip?: boolean,
 *   back?: boolean | ArrayLike<number>,
 * }} options - Subdivision, sag, tension scalloping, panel seam shading, and linear RGB colour options. With `sharp` the colour is taken at
 *   the middle of each cell, so stripes of two cloths end at their seam and do not run into each other.
 */
export function catenaryCanvas(builder, corners, options) {
  if (!Array.isArray(corners) || corners.length !== 4) {
    throw new RangeError('catenaryCanvas expects four [x, y, z] corner anchors');
  }
  const columns = Math.max(1, Math.round(options.columns ?? 8));
  const rows = Math.max(1, Math.round(options.rows ?? 6));
  const sag = options.sag ?? 0.12;
  const edgeSagU = options.edgeSagU ?? 0.25;
  const edgeSagV = options.edgeSagV ?? 0.15;
  const ridgeSag = options.ridgeSag ?? 0;
  const sagDir = options.sagDir ?? [0, -1, 0];
  const belly = options.belly ?? 0;
  const scallopU = options.scallopU ?? 0;
  const scallopV = options.scallopV ?? 0;
  const scallopCountU = Math.max(1, Math.round(options.scallopCountU ?? 1));
  const scallopCountV = Math.max(1, Math.round(options.scallopCountV ?? 1));
  const panelsU = Math.max(1, Math.round(options.panelsU ?? 1));
  const panelsV = Math.max(1, Math.round(options.panelsV ?? 1));
  const seamDarken = clamp(options.seamDarken ?? 0.14, 0, 0.7);
  const panelVariation = clamp(options.panelVariation ?? 0.06, 0, 0.35);
  const hemDarken = clamp(options.hemDarken ?? 0.08, 0, 0.6);
  const reefBands = options.reefBands ?? null;
  const reefDarken = clamp(options.reefDarken ?? 0.12, 0, 0.6);
  const seed = options.seed ?? 17;
  const baseColor = options.color;
  const colorIsFn = typeof baseColor === 'function';
  const flip = !!options.flip;
  const back = options.back ?? false;

  const bellyAxis = options.bellyDir ? [options.bellyDir[0], options.bellyDir[1], options.bellyDir[2]] : sheetNormal(corners, [0, 1, 0]);
  const bellyLen = Math.hypot(bellyAxis[0], bellyAxis[1], bellyAxis[2]) || 1;
  bellyAxis[0] /= bellyLen;
  bellyAxis[1] /= bellyLen;
  bellyAxis[2] /= bellyLen;

  const sagLen = Math.hypot(sagDir[0], sagDir[1], sagDir[2]) || 1;
  const sagX = sagDir[0] / sagLen;
  const sagY = sagDir[1] / sagLen;
  const sagZ = sagDir[2] / sagLen;

  // Approximate horizontal and vertical edge directions for inward tension scalloping.
  const [topLeft, topRight, bottomRight, bottomLeft] = corners;
  const widthVec = [
    (topRight[0] - topLeft[0] + bottomRight[0] - bottomLeft[0]) * 0.5,
    (topRight[1] - topLeft[1] + bottomRight[1] - bottomLeft[1]) * 0.5,
    (topRight[2] - topLeft[2] + bottomRight[2] - bottomLeft[2]) * 0.5,
  ];
  const heightVec = [
    (bottomLeft[0] - topLeft[0] + bottomRight[0] - topRight[0]) * 0.5,
    (bottomLeft[1] - topLeft[1] + bottomRight[1] - topRight[1]) * 0.5,
    (bottomLeft[2] - topLeft[2] + bottomRight[2] - topRight[2]) * 0.5,
  ];
  const widthLen = Math.hypot(widthVec[0], widthVec[1], widthVec[2]) || 1;
  const heightLen = Math.hypot(heightVec[0], heightVec[1], heightVec[2]) || 1;
  const unitU = [widthVec[0] / widthLen, widthVec[1] / widthLen, widthVec[2] / widthLen];
  const unitV = [heightVec[0] / heightLen, heightVec[1] / heightLen, heightVec[2] / heightLen];

  const pointScratch = [0, 0, 0];
  const pointAt = (u, v) => {
    bilinearPoint(corners, u, v, pointScratch);
    const arcU = Math.sin(u * Math.PI);
    const arcV = Math.sin(v * Math.PI);

    // Natural catenary approximation: hangs between corner anchors and deepens toward the unsupported center.
    const drop = sag * (arcU * arcV + edgeSagU * arcU * (1 - arcV) + edgeSagV * arcV * (1 - arcU)) + ridgeSag * arcU * (1 - v);
    pointScratch[0] += sagX * drop;
    pointScratch[1] += sagY * drop;
    pointScratch[2] += sagZ * drop;

    if (belly !== 0) {
      const puff = belly * arcU * Math.sin(Math.min(1, v * 1.12) * Math.PI * 0.78);
      pointScratch[0] += bellyAxis[0] * puff;
      pointScratch[1] += bellyAxis[1] * puff;
      pointScratch[2] += bellyAxis[2] * puff;
    }

    // Scalloped tension pulls the free side and foot edges slightly inward between corner lashings.
    if (scallopU !== 0) {
      const pull = scallopU * Math.abs(Math.sin(v * Math.PI * scallopCountU));
      const sideBias = 1 - 2 * u; // +1 on left edge (pulls toward +U), -1 on right edge (pulls toward -U)
      pointScratch[0] += unitU[0] * pull * sideBias;
      pointScratch[1] += unitU[1] * pull * sideBias;
      pointScratch[2] += unitU[2] * pull * sideBias;
    }
    if (scallopV !== 0) {
      const pull = scallopV * Math.abs(Math.sin(u * Math.PI * scallopCountV)) * v;
      pointScratch[0] -= unitV[0] * pull;
      pointScratch[1] -= unitV[1] * pull;
      pointScratch[2] -= unitV[2] * pull;
    }

    return pointScratch;
  };

  // Blend vertex colours so stitched seams, panel shading, and reef bands read cleanly without extra geometry.
  const seamHalfU = 0.5 / Math.max(columns, 1);
  const seamHalfV = 0.5 / Math.max(rows, 1);
  const colorAt = (u, v) => {
    const rawColor = colorIsFn ? baseColor(u, v) : baseColor;
    let shade = 1;

    if (panelsU > 1) {
      const panelPos = u * panelsU;
      const panelIndex = Math.min(panelsU - 1, Math.floor(panelPos));
      shade *= 1 + (panelNoise(panelIndex, seed) - 0.5) * 2 * panelVariation;
      if (seamDarken > 0 && u > 0.001 && u < 0.999) {
        const distToSeam = Math.abs(panelPos - Math.round(panelPos)) / panelsU;
        if (distToSeam <= seamHalfU * 0.85) {
          const weight = 1 - distToSeam / (seamHalfU * 0.85);
          shade *= 1 - seamDarken * weight;
        }
      }
    }

    if (panelsV > 1) {
      const rowPos = v * panelsV;
      const rowIndex = Math.min(panelsV - 1, Math.floor(rowPos));
      shade *= 1 + (panelNoise(rowIndex + 37, seed) - 0.5) * panelVariation;
      if (seamDarken > 0 && v > 0.001 && v < 0.999) {
        const distToSeam = Math.abs(rowPos - Math.round(rowPos)) / panelsV;
        if (distToSeam <= seamHalfV * 0.85) {
          const weight = 1 - distToSeam / (seamHalfV * 0.85);
          shade *= 1 - seamDarken * 0.85 * weight;
        }
      }
    }

    if (reefBands && reefBands.length > 0 && reefDarken > 0) {
      for (let i = 0; i < reefBands.length; i++) {
        const dist = Math.abs(v - reefBands[i]);
        if (dist <= seamHalfV * 1.1) {
          shade *= 1 - reefDarken * (1 - dist / (seamHalfV * 1.1));
          break;
        }
      }
    }

    if (hemDarken > 0) {
      // Subtle darkening near the lower hem where dust and shadow gather.
      shade *= 1 - hemDarken * v * v;
    }

    return [clamp(rawColor[0] * shade, 0, 1), clamp(rawColor[1] * shade, 0, 1), clamp(rawColor[2] * shade, 0, 1)];
  };

  // How far it gives in a gust, by place: most in its middle, some along its free edges, nothing at its corners.
  const give = options.give ?? Math.min(0.05, Math.abs(sag) * 0.4);
  const tag =
    options.tag ??
    ((u, v) => {
      const arcU = Math.sin(u * Math.PI),
        arcV = Math.sin(v * Math.PI);
      return clothTag(CLOTH_HOLD.stretched, give * (arcU * arcV + 0.45 * arcU * (1 - arcV) + 0.3 * arcV * (1 - arcU)));
    });
  sampleSurface(builder, columns, rows, pointAt, colorAt, { blend: !options.sharp, flip, back, tag });
}

/**
 * Append a low vertex-darkened contact-occlusion skirt hugging the base of a prop (barrel, crate, chest, tent, or post)
 * so its lower edge seats firmly into sand, wood, or stone with natural ambient occlusion.
 *
 * @param {Pick<import('../builder/builder.js').GB, 'raw'>} builder - Destination geometry builder.
 * @param {{
 *   x?: number,
 *   y?: number,
 *   z?: number,
 *   shape?: 'round' | 'rect',
 *   radiusX?: number,
 *   radiusZ?: number,
 *   width?: number,
 *   depth?: number,
 *   doorway?: number,
 *   height?: number,
 *   flare?: number,
 *   segments?: number,
 *   yaw?: number,
 *   color: ArrayLike<number>,
 *   bottomFactor?: number,
 * }} options - Footprint shape, dimensions in metres, the breadth left open in the middle of a rectangle's front (+z), base darkening multiplier, and upper linear RGB colour.
 */
export function contactShadowSkirt(builder, options) {
  const cx = options.x ?? 0;
  const cy = options.y ?? 0;
  const cz = options.z ?? 0;
  const shape = options.shape ?? 'round';
  const height = Math.max(0.005, options.height ?? 0.08);
  const flare = Math.max(0, options.flare ?? 0.02);
  const yaw = options.yaw ?? 0;
  const cosYaw = Math.cos(yaw);
  const sinYaw = Math.sin(yaw);
  const topColor = options.color;
  const bottomFactor = clamp(options.bottomFactor ?? 0.44, 0.05, 1);
  const bottomColor = dim(topColor, bottomFactor);

  const ring = [];
  if (shape === 'rect') {
    const halfWidth = Math.max(0.01, (options.width ?? (options.radiusX ?? 0.5) * 2) * 0.5);
    const halfDepth = Math.max(0.01, (options.depth ?? (options.radiusZ ?? halfWidth) * 2) * 0.5);
    ring.push(
      [-halfWidth, halfDepth, -1, 1],
      ...(options.doorway ? [-1, 1].map(side => [(side * options.doorway) / 2, halfDepth, 0, 1]) : []),
      [halfWidth, halfDepth, 1, 1],
      [halfWidth, -halfDepth, 1, -1],
      [-halfWidth, -halfDepth, -1, -1],
    );
  } else {
    const segments = Math.max(6, Math.round(options.segments ?? 12));
    const rx = Math.max(0.01, options.radiusX ?? (options.width ?? 0.6) * 0.5);
    const rz = Math.max(0.01, options.radiusZ ?? (options.depth ?? rx * 2) * 0.5);
    for (let i = 0; i < segments; i++) {
      // Step counter-clockwise when viewed from +Y so every skirt face winds outward.
      const angle = -(i / segments) * TAU;
      const ca = Math.cos(angle);
      const sa = Math.sin(angle);
      ring.push([ca * rx, sa * rz, ca, sa]);
    }
  }

  const rotatePoint = (lx, lz) => [cx + lx * cosYaw + lz * sinYaw, cz - lx * sinYaw + lz * cosYaw];
  const count = ring.length;

  for (let i = 0; i < count; i++) {
    if (options.doorway && i === 1) continue;
    const [ax, az, anx, anz] = ring[i];
    const [bx, bz, bnx, bnz] = ring[(i + 1) % count];
    const aOutLen = Math.hypot(anx, anz) || 1;
    const bOutLen = Math.hypot(bnx, bnz) || 1;
    const [aTopX, aTopZ] = rotatePoint(ax, az);
    const [bTopX, bTopZ] = rotatePoint(bx, bz);
    const [aBotX, aBotZ] = rotatePoint(ax + (anx / aOutLen) * flare, az + (anz / aOutLen) * flare);
    const [bBotX, bBotZ] = rotatePoint(bx + (bnx / bOutLen) * flare, bz + (bnz / bOutLen) * flare);

    const edgeX = bTopX - aTopX;
    const edgeZ = bTopZ - aTopZ;
    let nx = -edgeZ;
    let nz = edgeX;
    const nLen = Math.hypot(nx, nz) || 1;
    nx /= nLen;
    nz /= nLen;
    // Ensure face normals point outward away from the prop center.
    if (nx * ((aTopX + bTopX) * 0.5 - cx) + nz * ((aTopZ + bTopZ) * 0.5 - cz) < 0) {
      nx = -nx;
      nz = -nz;
    }
    const ny = 0.25;
    const normDiv = Math.hypot(nx, ny, nz) || 1;
    nx /= normDiv;
    const nyUnit = ny / normDiv;
    nz /= normDiv;

    // Emit outward-facing quad with darkened foot and smooth blend to prop colour at the upper edge.
    builder.raw(aBotX, cy, aBotZ, nx, nyUnit, nz, bottomColor[0], bottomColor[1], bottomColor[2]);
    builder.raw(bBotX, cy, bBotZ, nx, nyUnit, nz, bottomColor[0], bottomColor[1], bottomColor[2]);
    builder.raw(bTopX, cy + height, bTopZ, nx, nyUnit, nz, topColor[0], topColor[1], topColor[2]);

    builder.raw(aBotX, cy, aBotZ, nx, nyUnit, nz, bottomColor[0], bottomColor[1], bottomColor[2]);
    builder.raw(bTopX, cy + height, bTopZ, nx, nyUnit, nz, topColor[0], topColor[1], topColor[2]);
    builder.raw(aTopX, cy + height, aTopZ, nx, nyUnit, nz, topColor[0], topColor[1], topColor[2]);
  }
}

/**
 * Append a soft ground contact-shadow pad beneath a prop.
 * In `'uv'` mode (2 triangles), vertex colours encode `(u, v, pattern)` for alpha-blended decal shaders.
 * In `'shaded'` mode, emits a radial vertex-shaded pad darkening from `outerColor` at the rim to `innerColor` at the center.
 *
 * @param {Pick<import('../builder/builder.js').GB, 'raw'>} builder - Destination geometry builder.
 * @param {{
 *   x?: number,
 *   y?: number,
 *   z?: number,
 *   width?: number,
 *   depth?: number,
 *   yaw?: number,
 *   mode?: 'uv' | 'shaded',
 *   pattern?: number,
 *   segments?: number,
 *   innerColor?: ArrayLike<number>,
 *   outerColor?: ArrayLike<number>,
 * }} [options] - Pad position, footprint dimensions in metres, yaw in radians, and encoding mode.
 */
export function contactShadowPad(builder, options = {}) {
  const cx = options.x ?? 0;
  const cy = options.y ?? 0.015;
  const cz = options.z ?? 0;
  const halfWidth = Math.max(0.02, (options.width ?? 1.0) * 0.5);
  const halfDepth = Math.max(0.02, (options.depth ?? options.width ?? 1.0) * 0.5);
  const yaw = options.yaw ?? 0;
  const cosYaw = Math.cos(yaw);
  const sinYaw = Math.sin(yaw);
  const mode = options.mode ?? 'uv';

  const toWorld = (lx, lz) => [cx + lx * cosYaw + lz * sinYaw, cz - lx * sinYaw + lz * cosYaw];

  if (mode === 'uv') {
    const pattern = options.pattern ?? 1;
    const [ax, az] = toWorld(-halfWidth, halfDepth);
    const [bx, bz] = toWorld(halfWidth, halfDepth);
    const [cxp, czp] = toWorld(halfWidth, -halfDepth);
    const [dx, dz] = toWorld(-halfWidth, -halfDepth);

    builder.raw(ax, cy, az, 0, 1, 0, 0, 1, pattern);
    builder.raw(bx, cy, bz, 0, 1, 0, 1, 1, pattern);
    builder.raw(cxp, cy, czp, 0, 1, 0, 1, 0, pattern);

    builder.raw(ax, cy, az, 0, 1, 0, 0, 1, pattern);
    builder.raw(cxp, cy, czp, 0, 1, 0, 1, 0, pattern);
    builder.raw(dx, cy, dz, 0, 1, 0, 0, 0, pattern);
    return;
  }

  const segments = Math.max(6, Math.round(options.segments ?? 12));
  const innerColor = options.innerColor ?? [0.05, 0.045, 0.04];
  const outerColor = options.outerColor ?? [0.22, 0.2, 0.17];

  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * TAU;
    const a1 = ((i + 1) / segments) * TAU;
    const [x0, z0] = toWorld(Math.cos(a0) * halfWidth, Math.sin(a0) * halfDepth);
    const [x1, z1] = toWorld(Math.cos(a1) * halfWidth, Math.sin(a1) * halfDepth);

    // Counter-clockwise when viewed from +Y so the face normal points straight up.
    builder.raw(cx, cy, cz, 0, 1, 0, innerColor[0], innerColor[1], innerColor[2]);
    builder.raw(x1, cy, z1, 0, 1, 0, outerColor[0], outerColor[1], outerColor[2]);
    builder.raw(x0, cy, z0, 0, 1, 0, outerColor[0], outerColor[1], outerColor[2]);
  }
}
