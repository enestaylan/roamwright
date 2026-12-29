/**
 * Structural subsidence for sinking buildings and leaning towers: settles a built geometry part by
 * depth, tilt axis and angle (in place on `GB` vertex and normal buffers), shears its masonry joint
 * against an upright neighbour into a stepped crack line with spalled rubble, raises a squeezed-ground
 * berm skirt pushed out around the footprint, and pools a ring of standing water returned as a
 * still-water order (`{ mesh, mat: 'pool', shadow: false }`). Worker-safe.
 *
 * ```js
 * const from = into.count; // what was built before stays as it is
 * into.box(10, 3, 0, 5, 6, 5, [0.3, 0.28, 0.25]);
 * settleBuilder(into, { pivot: [10, 0, 0], depth: 0.6, axis: [0, 1], angle: 0.08, from });
 * ```
 *
 * @level part
 * @need a house or a tower sunk and leaning, after it was built upright
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { clamp, lerp, TAU } from '../../math/numbers/scalar.js';
import { GB } from '../builder/builder.js';
import { C as defaultColor, TRS, defaultUnitShapes } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';

/** Default subsidence proportions (metres, radians) and weathered clay/water/stone sRGB hex colours. */
export const SUBSIDENCE_DEFAULTS = Object.freeze({
  depth: 1.4,
  angle: 0.08,
  axis: Object.freeze([1, 0]),
  skirtWidth: 2.6,
  skirtHeight: 0.68,
  skirtSink: 0.45,
  waterWidth: 1.7,
  waterDepth: 0.28,
  waterOffset: 0.08,
  crackSteps: 8,
  mudColor: 0x5d5344,
  wetMudColor: 0x413b31,
  waterColor: 0x2c4e50,
  crackColor: 0x161514,
  rubbleColor: 0x898072,
});

/**
 * Computes a 3x3 Rodrigues rotation matrix (row-major 9-element array) for tilting by `angle`
 * radians about a horizontal axis `[ax, az]` (normalized automatically).
 * @param {[number, number]} [axis=[1, 0]] - Horizontal rotation axis `[ax, az]` in XZ.
 * @param {number} [angle=0] - Tilt angle in radians.
 * @returns {number[]} Row-major 3x3 rotation matrix.
 */
export function subsidenceRotation(axis = SUBSIDENCE_DEFAULTS.axis, angle = 0) {
  const len = Math.hypot(axis[0] ?? 1, axis[1] ?? 0) || 1,
    kx = (axis[0] ?? 1) / len,
    kz = (axis[1] ?? 0) / len,
    c = Math.cos(angle),
    s = Math.sin(angle),
    t = 1 - c;
  // Horizontal axis k = (kx, 0, kz): simplified Rodrigues matrix
  return [t * kx * kx + c, s * kz, t * kx * kz, -s * kz, c, s * kx, t * kx * kz, -s * kx, t * kz * kz + c];
}

/**
 * Applies a subsidence settle (tilt about `axis` by `angle` around `pivot`, plus vertical drop `depth`)
 * to a single 3D point `[x, y, z]`.
 * @param {[number, number, number]} point - World/local point `[x, y, z]`.
 * @param {{ pivot?: [number, number, number], depth?: number, axis?: [number, number], angle?: number }} settle
 * @returns {[number, number, number]} Settled point `[x, y, z]`.
 */
export function settlePoint(point, { pivot = [0, 0, 0], depth = 0, axis = SUBSIDENCE_DEFAULTS.axis, angle = 0 } = {}) {
  const m = subsidenceRotation(axis, angle),
    dx = point[0] - pivot[0],
    dy = point[1] - pivot[1],
    dz = point[2] - pivot[2];
  return [
    pivot[0] + m[0] * dx + m[1] * dy + m[2] * dz,
    pivot[1] - depth + m[3] * dx + m[4] * dy + m[5] * dz,
    pivot[2] + m[6] * dx + m[7] * dy + m[8] * dz,
  ];
}

// Normalizes a builder collection (single GB, array of GBs, or kit map) into `[builder, startOffset]` pairs.
function builderEntries(builders, from = 0) {
  if (!builders) return [];
  const entries = [];
  if (typeof builders.count === 'number' && builders.positions) {
    entries.push([builders, typeof from === 'number' ? from : 0]);
    return entries;
  }
  if (Array.isArray(builders)) {
    for (let i = 0; i < builders.length; i++) {
      const b = builders[i];
      if (b && typeof b.count === 'number' && b.positions) {
        const start = Array.isArray(from) ? (from[i] ?? 0) : typeof from === 'number' ? from : 0;
        entries.push([b, start]);
      }
    }
    return entries;
  }
  for (const [key, b] of Object.entries(builders)) {
    if (b && typeof b.count === 'number' && b.positions) {
      const start = from && typeof from === 'object' ? (from[key] ?? 0) : typeof from === 'number' ? from : 0;
      entries.push([b, start]);
    }
  }
  return entries;
}

/**
 * Settles geometry already emitted into one or more `GB` builders in place (sinking by `depth` and
 * tilting by `angle` around horizontal `axis` through `pivot`), updating positions, float normals and
 * compact `normalBytes` without allocating extra geometry buffers.
 *
 * Passing `from` (a scalar offset or per-key map of `builder.count` recorded before building a part)
 * settles only that wing or tower inside a shared kit.
 *
 * @param {object | object[]} builders - A `GB`, an array of `GB`s, or a kit map `{ stone, wood, ... }`.
 * @param {object} [options]
 * @param {[number, number, number]} [options.pivot=[0, 0, 0]] - Pivot `[x, y, z]` in metres.
 * @param {number} [options.depth=SUBSIDENCE_DEFAULTS.depth] - Vertical settle depth in metres.
 * @param {[number, number]} [options.axis=SUBSIDENCE_DEFAULTS.axis] - Horizontal tilt axis `[ax, az]`.
 * @param {number} [options.angle=SUBSIDENCE_DEFAULTS.angle] - Tilt angle in radians.
 * @param {number | number[] | Record<string, number>} [options.from=0] - Starting scalar index in each builder.
 * @returns {{ verticesMoved: number, rotation: number[] }}
 */
export function settleBuilder(
  builders,
  {
    pivot = [0, 0, 0],
    depth = SUBSIDENCE_DEFAULTS.depth,
    axis = SUBSIDENCE_DEFAULTS.axis,
    angle = SUBSIDENCE_DEFAULTS.angle,
    from = 0,
  } = {},
) {
  const rotation = subsidenceRotation(axis, angle),
    px = pivot[0],
    py = pivot[1],
    pz = pivot[2],
    entries = builderEntries(builders, from);
  let verticesMoved = 0;

  for (const [b, start] of entries) {
    const pos = b.positions,
      nrm = b.normals,
      normalBytes = b.normalBytes,
      hasBytes = normalBytes && normalBytes.length >= b.count,
      begin = Math.max(0, Math.min(b.count, start));
    for (let i = begin; i + 2 < b.count; i += 3) {
      const dx = pos[i] - px,
        dy = pos[i + 1] - py,
        dz = pos[i + 2] - pz;
      pos[i] = px + rotation[0] * dx + rotation[1] * dy + rotation[2] * dz;
      pos[i + 1] = py - depth + rotation[3] * dx + rotation[4] * dy + rotation[5] * dz;
      pos[i + 2] = pz + rotation[6] * dx + rotation[7] * dy + rotation[8] * dz;

      const nx = nrm[i],
        ny = nrm[i + 1],
        nz = nrm[i + 2],
        rnx = rotation[0] * nx + rotation[1] * ny + rotation[2] * nz,
        rny = rotation[3] * nx + rotation[4] * ny + rotation[5] * nz,
        rnz = rotation[6] * nx + rotation[7] * ny + rotation[8] * nz;
      nrm[i] = rnx;
      nrm[i + 1] = rny;
      nrm[i + 2] = rnz;
      if (hasBytes) {
        normalBytes[i] = Math.round(clamp(rnx, -1, 1) * 127);
        normalBytes[i + 1] = Math.round(clamp(rny, -1, 1) * 127);
        normalBytes[i + 2] = Math.round(clamp(rnz, -1, 1) * 127);
      }
      verticesMoved++;
    }
  }

  return { verticesMoved, rotation };
}

// Samples a closed perimeter curve around either a circular tower footprint or a rounded-corner rectangle.
function footprintPerimeter(footprint, steps) {
  const cx = footprint.x ?? 0,
    cz = footprint.z ?? 0,
    yaw = footprint.yaw ?? 0,
    cos = Math.cos(yaw),
    sin = Math.sin(yaw),
    pts = [];

  if (footprint.radius != null) {
    const r = footprint.radius;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * TAU,
        nx = Math.cos(a),
        nz = Math.sin(a);
      pts.push({ x: cx + nx * r, z: cz + nz * r, nx, nz });
    }
    return pts;
  }

  const halfWide = (footprint.width ?? 10) * 0.5,
    halfDeep = (footprint.depth ?? 10) * 0.5,
    // Superellipse (p = 4) follows rectangular footprints closely while rounding corners cleanly for clay berms
    pow = 0.25;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * TAU,
      cs = Math.cos(a),
      sn = Math.sin(a),
      lx = Math.sign(cs) * Math.pow(Math.abs(cs), pow) * halfWide,
      lz = Math.sign(sn) * Math.pow(Math.abs(sn), pow) * halfDeep,
      wx = cx + lx * cos + lz * sin,
      wz = cz - lx * sin + lz * cos,
      // Outward normal in XZ
      nlx = (Math.sign(cs) * Math.pow(Math.abs(cs), 1 - pow)) / halfWide,
      nlz = (Math.sign(sn) * Math.pow(Math.abs(sn), 1 - pow)) / halfDeep,
      nwx = nlx * cos + nlz * sin,
      nwz = -nlx * sin + nlz * cos,
      nlen = Math.hypot(nwx, nwz) || 1;
    pts.push({ x: wx, z: wz, nx: nwx / nlen, nz: nwz / nlen });
  }
  return pts;
}

// Builds a stepped sheared crack line and spalled masonry debris along a joint between the settled part and an upright neighbour.
function buildShearJoint(stone, joint, settle, groundAt, opts, rng, color, shapes) {
  const near = joint.a,
    far = joint.b,
    dx = far[0] - near[0],
    dz = far[1] - near[1],
    len = Math.hypot(dx, dz);
  if (len < 0.2) return 0;
  const ux = dx / len,
    uz = dz / len,
    nx = -uz,
    nz = ux,
    ang = Math.atan2(-uz, ux),
    height = joint.height ?? 8,
    steps = Math.max(4, joint.steps ?? opts.crackSteps),
    crackCol = color(opts.crackColor),
    rubbleCol = color(joint.stoneColor ?? opts.rubbleColor),
    stepH = height / steps;

  let maxGap = 0;
  for (const end of [near, far]) {
    const gy = groundAt(end[0], end[1]),
      topSettled = settlePoint([end[0], gy + height, end[1]], settle),
      gap = Math.hypot(topSettled[0] - end[0], topSettled[1] - (gy + height), topSettled[2] - end[1]);
    if (gap > maxGap) maxGap = gap;
  }

  // Dark stepped crack fissure along both exterior faces of the sheared wall joint
  const midX = (near[0] + far[0]) * 0.5,
    midZ = (near[1] + far[1]) * 0.5,
    baseY = groundAt(midX, midZ);
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps,
      y0 = baseY + i * stepH,
      widen = 0.14 + Math.min(0.85, maxGap * 0.45) * t,
      jag = (rng() - 0.5) * 0.32;
    // Deep recessed dark fissure bar visible on both sides of the sheared joint
    stone.box(midX + nx * jag, y0, midZ + nz * jag, len + 0.18, stepH + 0.03, widen, crackCol, ang);
    // Jagged broken masonry teeth clinging to either lip of the crack
    for (const face of [-1, 1]) {
      const fx = midX + ux * (len * 0.48) * face + nx * (jag + (rng() - 0.5) * 0.16),
        fz = midZ + uz * (len * 0.48) * face + nz * (jag + (rng() - 0.5) * 0.16),
        toothW = 0.35 + rng() * 0.45;
      stone.box(fx, y0, fz, toothW, stepH * 0.86, widen + 0.24, dim(rubbleCol, 0.82 + rng() * 0.24), ang + (rng() - 0.5) * 0.12);
    }
  }

  // Spalled masonry rubble fallen at both ends of the sheared crack
  const rubbleCount = Math.max(4, Math.round(len * 0.6));
  for (let k = 0; k < rubbleCount; k++) {
    const side = k % 2 === 0 ? 1 : -1,
      rx = midX + ux * (len * 0.45 + rng() * 0.8) * side + nx * (rng() - 0.5) * 1.4,
      rz = midZ + uz * (len * 0.45 + rng() * 0.8) * side + nz * (rng() - 0.5) * 1.4,
      ry = groundAt(rx, rz);
    stone.add(
      shapes.rock ?? shapes.box,
      dim(rubbleCol, 0.78 + rng() * 0.3),
      TRS(rx, ry - 0.08, rz, 0.35 + rng() * 0.55, 0.22 + rng() * 0.35, 0.35 + rng() * 0.55, rng() * TAU, rng() * 0.6, rng() * 0.6),
    );
  }

  return maxGap;
}

/**
 * Applies subsidence to a building wing or leaning tower:
 * 1. Optionally settles vertices & normals in `target.builders` in place (`settleBuilder`),
 * 2. Optionally builds a sheared masonry crack line against an upright neighbour (`joint`),
 * 3. Builds a squeezed-ground clay/mud berm skirt pushed outward around `footprint` (`skirt`), and
 * 4. Builds a standing-water ring pooling in the subsided hollow (`water`), pushed to `target.orders`
 *    as `{ mesh: water, mat: 'pool', shadow: false }` (reusing the still-water shader with no new program).
 *
 * The same call works for a sinking building wing (rectangular footprint + `joint`) and a leaning tower
 * (circular or square footprint, `joint: null`).
 *
 * @param {object} target - Builders and order sink: `{ builders?, from?, ground?, stone?, water?, orders?, Builder? }`.
 * @param {object} options
 * @param {{ x: number, z: number, width?: number, depth?: number, yaw?: number, radius?: number }} options.footprint - Footprint of the settling part in metres.
 * @param {number} [options.depth=SUBSIDENCE_DEFAULTS.depth] - Vertical settle depth in metres.
 * @param {[number, number]} [options.axis=SUBSIDENCE_DEFAULTS.axis] - Horizontal tilt axis `[ax, az]`.
 * @param {number} [options.angle=SUBSIDENCE_DEFAULTS.angle] - Tilt angle in radians.
 * @param {[number, number, number]} [options.pivot] - Optional explicit pivot `[x, y, z]` (defaults to footprint centre on ground).
 * @param {(x: number, z: number) => number} [options.groundAt] - Terrain height sampler `(x, z) => y`.
 * @param {{ a: [number, number], b: [number, number], height?: number, steps?: number, stoneColor?: number } | null} [options.joint=null] - Neighbour joint seam to shear.
 * @param {boolean | object} [options.skirt=true] - Squeezed clay/mud berm options (`width`, `height`, `mudColor`, `wetMudColor`).
 * @param {boolean | object} [options.water=true] - Standing-water ring options (`width`, `depth`, `levelOffset`, `waterColor`).
 * @param {number} [options.seed=29] - Seed for organic berm/rubble variation.
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] - sRGB hex to linear colour.
 * @param {object} [options.shapes] - Unit shapes (`defaultUnitShapes()`).
 * @returns {{ pivot: [number, number, number], rotation: number[], verticesMoved: number, jointGap: number, water: object | null }}
 */
export function buildSubsidence(target, options) {
  const opts = { ...SUBSIDENCE_DEFAULTS, skirt: true, water: true, ...options },
    footprint = opts.footprint ?? { x: 0, z: 0, width: 10, depth: 10 },
    groundAt = opts.groundAt ?? (() => 0),
    color = opts.color ?? defaultColor,
    shapes = opts.shapes ?? defaultUnitShapes(),
    rng = mulberry32(opts.seed ?? 29),
    cx = footprint.x ?? 0,
    cz = footprint.z ?? 0,
    baseY = groundAt(cx, cz),
    pivot = opts.pivot ?? [cx, baseY, cz],
    settle = { pivot, depth: opts.depth, axis: opts.axis, angle: opts.angle };

  // 1. Settle any built geometry parts in place
  let verticesMoved = 0,
    rotation = subsidenceRotation(opts.axis, opts.angle);
  if (target.builders) {
    const res = settleBuilder(target.builders, { ...settle, from: target.from ?? 0 });
    verticesMoved = res.verticesMoved;
    rotation = res.rotation;
  }

  // Direction of heaviest downward tilt in XZ: point (0, 1, 0) rotated by `rotation` has XZ `(m[1], m[7])`
  const tiltDx = rotation[1],
    tiltDz = rotation[7],
    tiltMag = Math.hypot(tiltDx, tiltDz) || 1,
    lowDirX = tiltDx / tiltMag,
    lowDirZ = tiltDz / tiltMag;

  // 2. Sheared joint crack line against an upright neighbour
  const stone = target.stone ?? target.ground;
  let jointGap = 0;
  if (opts.joint && stone) {
    jointGap = buildShearJoint(stone, opts.joint, settle, groundAt, opts, rng, color, shapes);
  }

  // 3. Squeezed-ground clay/mud berm skirt pushed outward around the settling footprint
  const segs = 32,
    ring = footprintPerimeter(footprint, segs),
    skirtOpt = opts.skirt === true ? {} : opts.skirt,
    waterOpt = opts.water === true ? {} : opts.water,
    waterW = waterOpt ? (waterOpt.width ?? opts.waterWidth) : 0;

  if (skirtOpt && target.ground) {
    const skirtWidth = skirtOpt.width ?? opts.skirtWidth,
      skirtHeight = skirtOpt.height ?? opts.skirtHeight,
      mudCol = color(skirtOpt.mudColor ?? opts.mudColor),
      wetCol = color(skirtOpt.wetMudColor ?? opts.wetMudColor),
      innerOff = Math.max(0.35, waterW * 0.72),
      profileSteps = 5;

    // Precompute deterministic perimeter heave wobble so seam u=0 and u=1 close identically
    const wobble = ring.map(pt => {
      // Clay squeezes higher on the side the building leans into
      const leanBias = 0.72 + 0.56 * Math.max(0, pt.nx * lowDirX + pt.nz * lowDirZ);
      return leanBias * (0.82 + rng() * 0.36);
    });

    sampleSurface(
      target.ground,
      segs,
      profileSteps,
      (u, v) => {
        // Traverse perimeter in reverse (1 - u) so outward `v` produces upward (+Y) berm normals
        const idx = (segs - (Math.round(u * segs) % segs)) % segs,
          pt = ring[idx],
          heave = wobble[idx],
          dist = innerOff + v * skirtWidth,
          wx = pt.x + pt.nx * dist,
          wz = pt.z + pt.nz * dist,
          gy = groundAt(wx, wz),
          // Cross-section: tucked below water at inner lip (v=0), cresting in a squeezed berm at v~0.42, feathering into ground at v=1
          arch = Math.sin(v * Math.PI),
          crest = Math.pow(arch, 0.85) * skirtHeight * heave * clamp(opts.depth / 1.1, 0.45, 1.8),
          sinkEnd = v === 0 || v === 1 ? -opts.skirtSink : 0;
        return [wx, gy + crest + sinkEnd, wz];
      },
      (u, v) => {
        const wetShare = clamp(1 - v * 1.9, 0, 1);
        return [lerp(mudCol[0], wetCol[0], wetShare), lerp(mudCol[1], wetCol[1], wetShare), lerp(mudCol[2], wetCol[2], wetShare)];
      },
    );
  }

  // 4. Standing-water ring pooled around the subsided footing (still-water order, zero new shader/material)
  let water = null;
  if (waterOpt) {
    const Builder = target.Builder ?? GB;
    water = target.water ?? new Builder();
    if (!target.water && target.ground?.M) water.M = target.ground.M;
    const wCol = color(waterOpt.waterColor ?? opts.waterColor),
      wLevel = baseY + (waterOpt.levelOffset ?? opts.waterOffset),
      wDepth = waterOpt.depth ?? opts.waterDepth,
      innerInset = -0.35, // tucks slightly under the tilted wall so no dry gap ever appears
      outerReach = waterW + 0.35;

    for (let i = 0; i < segs; i++) {
      const a = ring[i],
        b = ring[(i + 1) % segs],
        aIn = [a.x + a.nx * innerInset, wLevel, a.z + a.nz * innerInset],
        aOut = [a.x + a.nx * outerReach, wLevel, a.z + a.nz * outerReach],
        bOut = [b.x + b.nx * outerReach, wLevel, b.z + b.nz * outerReach],
        bIn = [b.x + b.nx * innerInset, wLevel, b.z + b.nz * innerInset];
      // Flat upward-facing water surface quad (2 triangles, CCW from +Y)
      for (const p of [aIn, bOut, aOut, aIn, bIn, bOut]) {
        water.raw(p[0], p[1], p[2], 0, 1, 0, wCol[0], wCol[1], wCol[2]);
      }
      // Shallow water skirt dropping slightly below grade so steep terrain never leaks under the rim
      if (wDepth > 0 && target.ground) {
        const dark = dim(wCol, 0.55);
        for (const p of [aIn, bOut, aOut]) {
          target.ground.raw(p[0], wLevel - wDepth, p[2], 0, 1, 0, dark[0], dark[1], dark[2]);
        }
        for (const p of [aIn, bIn, bOut]) {
          target.ground.raw(p[0], wLevel - wDepth, p[2], 0, 1, 0, dark[0], dark[1], dark[2]);
        }
      }
    }
    if (target.orders && !target.water) {
      target.orders.push({ mesh: water, mat: 'pool', shadow: false });
    }
  }

  return { pivot, rotation, verticesMoved, jointGap, water };
}
