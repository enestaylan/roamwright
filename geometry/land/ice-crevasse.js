/**
 * Glacial ice crevasse cut through an ice sheet ({@link buildIceCrevasse}): opposing sheer walls
 * with horizontal compressed-ice strata bands, basal undercut and optional crystalline cavern pillars,
 * wind-carved rim lips merging into the surrounding ice sheet, dark wet floor, and arched snow bridges
 * spanning narrow reaches with walkable deck records. Emits 3-channel skin tuples `[frost, band, crack]`
 * compatible with `rendering/land/ice-material.js` (or plain linear RGB when `plainColor` is set). Worker-safe.
 *
 * ```js
 * buildIceCrevasse({ solid: into }, { pts: [[-35, -4], [-10, 3], [15, -3], [35, 4]] });
 * ```
 *
 * @level part
 * @need a deep crack through a glacier, with bridges of ice over it
 * @module
 */

import { mulberry32 } from '../../math/numbers/random.js';
import { clamp, lerp, sstep, TAU } from '../../math/numbers/scalar.js';
import { defaultValueNoise } from '../builder/defaults.js';
import { computeGridNormals, emitGridCell } from './ice-cliff.js';
import { addRampDeck } from '../ground/ramp-deck.js';
import { C, TRS, defaultUnitShapes } from '../builder/primitives.js';

/** Default ice crevasse proportions (metres) and band/cavern parameters. */
export const ICE_CREVASSE_DEFAULTS = Object.freeze({
  width: 14,
  depth: 17,
  sheetReach: 22,
  step: 2,
  wallRows: 12,
  paneSide: 1,
  paneDepth: 2.2,
  sheetCols: 4,
  bands: 7,
  undercut: 2.1,
  bury: 1.0,
  bridgeWidth: 3.4,
  bridgeArch: 1.3,
  bridgeThick: 1.15,
  bridgeDrop: 0.6,
  pillars: true,
  pillarCount: 10,
  floorColor: 0x2a3336,
});

// Resamples a polyline `[x, z]` at uniform spacing `step`, returning chainage, position, tangent and left normal.
function sampleCrevasseLine(pts, step) {
  const segs = [];
  let total = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i],
      b = pts[i + 1],
      len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 1e-6) continue;
    segs.push({ a, b, len, ux: (b[0] - a[0]) / len, uz: (b[1] - a[1]) / len, s0: total, s1: total + len });
    total += len;
  }
  const count = Math.max(2, Math.ceil(total / step)),
    samples = [];
  for (let k = 0; k <= count; k++) {
    const along = (k / count) * total;
    let seg = segs[segs.length - 1];
    for (let i = 0; i < segs.length; i++) {
      if (along <= segs[i].s1 + 1e-9) {
        seg = segs[i];
        break;
      }
    }
    const t = clamp(along - seg.s0, 0, seg.len);
    samples.push({
      s: along,
      t: total > 0 ? along / total : 0,
      x: seg.a[0] + seg.ux * t,
      z: seg.a[1] + seg.uz * t,
      ux: seg.ux,
      uz: seg.uz,
      nx: -seg.uz,
      nz: seg.ux,
    });
  }
  // Smooth tangents & normals across polyline bends so the outer ice-sheet apron never folds over itself
  const smooth = samples.map((sp, i) => {
    const prev = samples[Math.max(0, i - 2)],
      next = samples[Math.min(samples.length - 1, i + 2)],
      dx = next.x - prev.x,
      dz = next.z - prev.z,
      len = Math.hypot(dx, dz) || 1,
      ux = dx / len,
      uz = dz / len;
    return { ...sp, ux, uz, nx: -uz, nz: ux };
  });
  return { total, samples: smooth };
}

/**
 * Evaluates horizontal strata-band skin channels `[frost, band, crack]` for an ice crevasse wall.
 * @param {number} s - Distance along crevasse in metres.
 * @param {number} yFrac - Normalized height from cavern floor (`0`) to top lip (`1`).
 * @param {number} bands - Number of compressed glacial strata layers.
 * @param {(x: number, z: number, salt: number) => number} vnoise - 2D noise sampler.
 * @returns {[number, number, number]} Ice material skin tuple `[frost, band, crack]`.
 */
export function crevasseWallSkin(s, yFrac, bands, vnoise) {
  const warp = 0.28 * (vnoise(s * 0.06, yFrac * 2.2, 811) - 0.5),
    strataWave = Math.sin((yFrac + warp) * bands * TAU),
    band = clamp(0.18 + 0.72 * sstep(0.15, 0.75, strataWave * 0.5 + 0.5), 0, 1),
    // Frosted snow crust near top lip, clearer blue-green ice lower down
    frost = clamp(0.08 + 0.86 * sstep(0.74, 0.99, yFrac) + 0.22 * vnoise(s * 0.14, yFrac * 5, 812), 0, 1),
    crack = clamp(0.85 * sstep(0.54, 0.82, vnoise(s * 0.21, yFrac * 1.4, 813)) * sstep(0.95, 0.15, yFrac), 0, 1);
  return [frost, band, crack];
}

// Builds a single arched snow bridge wedged between both opposing crevasse walls at chainage `s`.
function buildSnowBridge(snow, sample, halfW, topY, br, decks, vnoise) {
  const bridgeWidth = br.width ?? ICE_CREVASSE_DEFAULTS.bridgeWidth,
    arch = br.arch ?? ICE_CREVASSE_DEFAULTS.bridgeArch,
    thick = br.thick ?? ICE_CREVASSE_DEFAULTS.bridgeThick,
    drop = br.drop ?? ICE_CREVASSE_DEFAULTS.bridgeDrop,
    span = halfW * 2 + 2.4, // wedged 1.2 m into each opposing ice wall
    uCols = 10,
    vRows = 4,
    grid = [];

  for (let i = 0; i <= uCols; i++) {
    const u = i / uCols, // 0..1 across crevasse (-side to +side)
      across = (u - 0.5) * span,
      toRim = (u - 0.5) * 2, // -1..1
      pinch = 1 - 0.26 * (1 - toRim * toRim), // slightly waisted at mid-span like a wind-scoured snow bridge
      crown = arch * (1 - toRim * toRim),
      col = [];
    for (let r = 0; r <= vRows; r++) {
      // Row index wraps from -ux to +ux so the cross product faces upward across the snow bridge crown
      const v = r / vRows,
        angle = v * Math.PI,
        along = -Math.cos(angle) * (bridgeWidth * 0.5 * pinch),
        edgeY = r === 0 || r === vRows ? -thick * 0.55 : Math.sin(angle) * 0.32,
        rough = 0.16 * (vnoise(sample.s + along * 0.4, across * 0.35, 841) - 0.5),
        wx = sample.x + sample.nx * across + sample.ux * along,
        wz = sample.z + sample.nz * across + sample.uz * along,
        wy = topY - drop + crown + edgeY + rough,
        skin = [0.94 - 0.1 * Math.abs(toRim), 0.14, 0.05];
      col.push([[wx, wy, wz], skin]);
    }
    grid.push(col);
  }
  computeGridNormals(grid);
  const origin = { x: 0, z: 0 };
  for (let i = 0; i < uCols; i++) {
    for (let r = 0; r < vRows; r++) emitGridCell(snow, origin, grid, i, r);
  }

  // Side fascia walls & underside vault soffit closing the snow bridge solidly from above and below
  const soffit = [];
  for (let i = 0; i <= uCols; i++) {
    const u = i / uCols,
      across = (u - 0.5) * span,
      tn = (u - 0.5) * 2,
      pinch = 1 - 0.26 * (1 - tn * tn),
      crown = arch * (1 - tn * tn),
      botY = topY - drop + crown - thick * (0.65 + 0.45 * tn * tn),
      lipY = topY - drop + crown - thick * 0.55,
      col = [];
    for (const [edge, yVal] of [
      [1, lipY],
      [1, botY],
      [-1, botY],
      [-1, lipY],
    ]) {
      const along = edge * (bridgeWidth * 0.5 * pinch),
        wx = sample.x + sample.nx * across + sample.ux * along,
        wz = sample.z + sample.nz * across + sample.uz * along;
      col.push([
        [wx, yVal, wz],
        [0.58, 0.32, 0.2],
      ]);
    }
    soffit.push(col);
  }
  computeGridNormals(soffit);
  for (let i = 0; i < uCols; i++) {
    for (let r = 0; r < 3; r++) emitGridCell(snow, origin, soffit, i, r);
  }

  // Two walkable ramp decks meeting at the snow-bridge crown
  const midY = topY - drop + arch + 0.22,
    endY = topY - drop + 0.18,
    world = (u, v) => [u, v],
    ax = sample.x - sample.nx * (span * 0.48),
    az = sample.z - sample.nz * (span * 0.48),
    bx = sample.x + sample.nx * (span * 0.48),
    bz = sample.z + sample.nz * (span * 0.48);
  addRampDeck(decks, world, { u0: ax, v0: az, u1: sample.x, v1: sample.z, y0: endY, y1: midY, width: bridgeWidth * 0.72, endOverlap: 0.4 });
  addRampDeck(decks, world, { u0: sample.x, v0: sample.z, u1: bx, v1: bz, y0: midY, y1: endY, width: bridgeWidth * 0.72, endOverlap: 0.4 });

  return { s: sample.s, x: sample.x, z: sample.z, span, crownY: midY, width: bridgeWidth };
}

// Pillars of ice or salt under the overhang at the foot of the walls.
function basalPillars({ opts, rng, samples, wallHalfAt, groundAt, pillarGb, shapes }) {
  if (opts.pillars && opts.pillarCount > 0) {
    for (let k = 0; k < opts.pillarCount; k++) {
      const frac = lerp(0.12, 0.88, (k + 0.25 + rng() * 0.5) / opts.pillarCount),
        idx = Math.min(samples.length - 1, Math.floor(frac * (samples.length - 1))),
        sp = samples[idx],
        side = k % 2 === 0 ? 1 : -1,
        half = wallHalfAt(sp, side, 0.08) - (0.3 + rng() * 0.7),
        px = sp.x + sp.nx * half * side,
        pz = sp.z + sp.nz * half * side,
        py = groundAt(sp.x, sp.z) - opts.depth - 0.4,
        pieceRadius = 0.35 + rng() * 0.42,
        pieceHeight = opts.depth * (0.32 + rng() * 0.28),
        yaw = rng() * TAU,
        tilt = (rng() - 0.5) * 0.06;
      pillarGb.add(
        shapes.taper ?? shapes.cyl6,
        [0.55, 0.35, 0.28],
        TRS(px, py, pz, pieceRadius * 2, pieceHeight, pieceRadius * 2, yaw, tilt),
      );
      pillarGb.add(
        shapes.cone16 ?? shapes.taper,
        [0.62, 0.28, 0.2],
        TRS(
          px + Math.sin(yaw) * Math.sin(tilt) * pieceHeight,
          py + Math.cos(tilt) * pieceHeight - 0.04,
          pz + Math.cos(yaw) * Math.sin(tilt) * pieceHeight,
          pieceRadius * 1.19,
          0.9 + rng() * 0.8,
          pieceRadius * 1.19,
          yaw,
          tilt,
        ),
      );
    }
  }
}

// The dark wet floor between the feet of the two walls.
function crevasseFloor({ opts, samples, wallHalfAt, groundAt, vnoise, emitSurface, floor }) {
  const floorCol = C(opts.floorColor),
    floorGrid = [];
  for (let i = 0; i < samples.length; i++) {
    const sp = samples[i],
      lHalf = wallHalfAt(sp, -1, 0) + 1.2,
      rHalf = wallHalfAt(sp, 1, 0) + 1.2,
      baseY = groundAt(sp.x, sp.z) - opts.depth,
      col = [];
    for (let r = 0; r <= 3; r++) {
      const u = r / 3,
        off = lerp(rHalf, -lHalf, u),
        fx = sp.x + sp.nx * off,
        fz = sp.z + sp.nz * off,
        bump = 0.35 * (vnoise(fx * 0.25, fz * 0.25, 835) - 0.5),
        shade = 0.8 + 0.35 * vnoise(fx * 0.18, fz * 0.18, 836);
      col.push([
        [fx, baseY + bump, fz],
        [floorCol[0] * shade, floorCol[1] * shade, floorCol[2] * shade],
      ]);
    }
    floorGrid.push(col);
  }
  emitSurface(floor, floorGrid, -1);
}

// Both walls of the crevasse, sheer and banded, and the broken ice sheet that leads up to each.
function iceWalls({ sheetRows, into, opts, samples, wallHalfAt, rimHeight, wallPoint, vnoise, groundAt, emitSurface, solid }) {
  for (const side of [-1, 1]) {
    const grid = [],
      rows = sheetRows ? [] : null,
      sheet = into.sheet || rows ? [] : null,
      pane = into.pane && side === opts.paneSide ? [] : null;
    for (const sample of samples) {
      const col = [],
        rimHalf = wallHalfAt(sample, side, 1),
        rimY = rimHeight(sample, side);
      const front = pane ? [] : null;
      if (pane) pane.push(front);
      for (let r = 0; r <= opts.wallRows; r++) {
        const f = r / opts.wallRows,
          point = wallPoint(sample, side, f, rimY),
          skin = crevasseWallSkin(sample.s, f, opts.bands, vnoise);
        if (front) {
          // Most of the frost and sediment lies in the older ice behind the clear layer.
          front.push([point.slice(), [skin[0] * 0.36, skin[1] * 0.12, skin[2] * 0.28]]);
          const depth = side * opts.paneDepth * sstep(0, 0.14, Math.min(f, 1 - f, sample.t, 1 - sample.t));
          point[0] += sample.nx * depth;
          point[2] += sample.nz * depth;
        }
        col.push([point, skin]);
      }
      // Surrounding snow-crusted ice sheet rolling away from the crevasse rim
      const apron = sheet ? [] : col;
      if (sheet) sheet.push(apron);
      for (let c = sheet ? 0 : 1; c <= opts.sheetCols; c++) {
        const f = c / opts.sheetCols,
          dist = rimHalf + f * opts.sheetReach,
          wx = sample.x + sample.nx * dist * side,
          wz = sample.z + sample.nz * dist * side,
          swell = 0.65 * (vnoise(wx * 0.07, wz * 0.07, 831) - 0.5) * f,
          wy = groundAt(wx, wz) + swell;
        if (rows) apron.push([wx, wy, wz]);
        else apron.push([[wx, wy, wz], sheet && opts.sheetSkin ? opts.sheetSkin(wx, wz) : [0.92, 0.14, 0.04]]);
      }
      grid.push(col);
    }

    emitSurface(solid, grid, side);
    if (rows) sheetRows.push(sheet);
    else if (sheet) emitSurface(into.sheet, sheet, side);
    if (pane) emitSurface(into.pane, pane, side);
  }
}

/**
 * Builds a glacial crevasse cut through an ice sheet into `into`. Supply a separate clear-ice
 * `pane` builder for a wall with visible inclusions. The sampler follows the exposed skin,
 * with opaque ice recessed behind it and meeting it again along the edges.
 *
 * @param {object} into - Destination geometry builders: `{ solid, snow?, floor?, pillars?, pane?, sheet? }`.
 * @param {object} [options]
 * @param {Array<[number, number]>} [options.pts] - Centreline polyline `[x, z]` in metres (defaults to a 72 m S-curve).
 * @param {number | ((s: number, t: number) => number)} [options.width=ICE_CREVASSE_DEFAULTS.width] - Crevasse width in metres (or function of chainage).
 * @param {number} [options.depth=ICE_CREVASSE_DEFAULTS.depth] - Wall drop from top sheet to floor in metres.
 * @param {number} [options.sheetReach=ICE_CREVASSE_DEFAULTS.sheetReach] - Surrounding ice-sheet apron width beyond each rim, metres.
 * @param {(x: number, z: number) => number[]} [options.sheetSkin] - Vertex colours for a separate `into.sheet` apron, sampled in world coordinates.
 * @param {boolean} [options.sheetRows=false] - Hand the apron back as row strips (`sheetRows`) instead of building it, for a
 *   world that lays it in its own ground's shader (as `earthRowArrays` takes them), so it reads as the land round it.
 * @param {-1 | 1} [options.paneSide=1] - Wall to back with clear ice when a pane builder is supplied.
 * @param {number} [options.paneDepth=2.2] - Depth of clear ice in metres.
 * @param {number} [options.step=ICE_CREVASSE_DEFAULTS.step] - Longitudinal sampling step in metres.
 * @param {number} [options.bands=ICE_CREVASSE_DEFAULTS.bands] - Number of horizontal ice strata bands on the walls.
 * @param {number | ((s: number, side: number, yFrac: number) => number)} [options.undercut=ICE_CREVASSE_DEFAULTS.undercut] - Depth in metres of the basal cut or a wall recess by chainage, side and height fraction (0 at the foot, 1 at the rim). Return zero at the rim.
 * @param {(x: number, z: number) => number} [options.groundAt] - Ice-sheet surface elevation `(x, z) => y` (defaults to `0`).
 * @param {Array<{ s: number, width?: number, arch?: number, thick?: number, drop?: number }>} [options.bridges=[]] - Snow bridges spanning the crevasse.
 * @param {boolean} [options.pillars=true] - Scatter crystalline basal pillars along the cavern walls.
 * @param {number} [options.pillarCount=ICE_CREVASSE_DEFAULTS.pillarCount] - Number of basal pillars.
 * @param {number} [options.seed=37] - Deterministic PRNG seed.
 * @param {object} [options.shapes] - Unit shapes (`defaultUnitShapes()`).
 * @returns {{
 *   totalLength: number,
 *   bridges: object[],
 *   decks: object[],
 *   wallSampleAt: (s: number, side: -1 | 1, yFrac: number) => { x: number, y: number, z: number, nx: number, nz: number, ang: number },
 *   sheetRows: number[][][][] | null,
 * }} `sheetRows`, when asked for: one strip a side, a row of `[x, y, z]` points from the rim outward at each sample.
 */
export function buildIceCrevasse(into, options = {}) {
  const opts = { ...ICE_CREVASSE_DEFAULTS, ...options },
    solid = into.solid ?? into,
    snow = into.snow ?? solid,
    floor = into.floor ?? solid,
    pillarGb = into.pillars ?? solid,
    groundAt = opts.groundAt ?? (() => 0),
    vnoise = opts.noise ?? defaultValueNoise(),
    rng = mulberry32(opts.seed ?? 37),
    shapes = opts.shapes ?? defaultUnitShapes(),
    pts = opts.pts ?? [
      [-36, -6],
      [-14, 3],
      [12, -4],
      [36, 5],
    ],
    widthFn = typeof opts.width === 'function' ? opts.width : () => opts.width,
    { total, samples } = sampleCrevasseLine(pts, opts.step),
    origin = { x: 0, z: 0 },
    decks = [],
    builtBridges = [];

  // Evaluates wall horizontal offset from crevasse centreline (includes taper at ends, noise and basal undercut)
  const wallHalfAt = (sample, side, yFrac) => {
    const endTaper = sstep(0, 0.08, sample.t) * sstep(1, 0.92, sample.t),
      baseHalf = widthFn(sample.s, sample.t) * 0.5 * (0.25 + 0.75 * endTaper),
      wallJag = 1.35 * (vnoise(sample.s * 0.09, yFrac * 3.1 + side * 7.3, 821) - 0.5),
      ledge = 0.45 * Math.sin(yFrac * opts.bands * TAU) * (1 - yFrac),
      basalCut =
        typeof opts.undercut === 'function'
          ? opts.undercut(sample.s, side, yFrac)
          : opts.undercut * Math.pow(clamp(1 - yFrac * 2.2, 0, 1), 1.6);
    return Math.max(1.2, baseHalf + wallJag + ledge + basalCut);
  };

  const rimHeight = (sp, side) => {
    const offset = wallHalfAt(sp, side, 1) * side;
    return groundAt(sp.x + sp.nx * offset, sp.z + sp.nz * offset);
  };
  const wallPoint = (sp, side, fraction, top) => {
    const offset = wallHalfAt(sp, side, fraction) * side;
    return [sp.x + sp.nx * offset, lerp(top - opts.depth - opts.bury, top, fraction), sp.z + sp.nz * offset];
  };

  const emitSurface = (builder, grid, side) => {
    // Row order sets the winding towards the opening on both sides.
    if (side > 0) for (const col of grid) col.reverse();
    computeGridNormals(grid);
    for (let i = 0; i < grid.length - 1; i++) {
      for (let r = 0; r < grid[i].length - 1; r++) emitGridCell(builder, origin, grid, i, r);
    }
  };

  // Build both opposing sheer banded ice walls + surrounding fractured ice sheet aprons
  const sheetRows = opts.sheetRows ? [] : null;
  iceWalls({ sheetRows, into, opts, samples, wallHalfAt, rimHeight, wallPoint, vnoise, groundAt, emitSurface, solid });

  // Close the tapered ends on the exact edge rows. Even the narrowest tip still has
  // finite width, so without these faces a viewer down on the floor sees out of the ice.
  for (const sample of [samples[0], samples[samples.length - 1]]) {
    const ends = [-1, 1].map(side => {
      const col = [],
        rimY = rimHeight(sample, side);
      for (let r = 0; r <= opts.wallRows; r++) {
        const f = r / opts.wallRows;
        col.push([wallPoint(sample, side, f, rimY), crevasseWallSkin(sample.s, f, opts.bands, vnoise)]);
      }
      return col;
    });
    emitSurface(solid, ends, sample.s === 0 ? 1 : -1);
  }

  // Dark wet cavern/seabed floor spanning between the lower wall bases (+rHalf -> -lHalf faces upward +Y)
  crevasseFloor({ opts, samples, wallHalfAt, groundAt, vnoise, emitSurface, floor });

  // Optional crystalline basal ice/salt pillars tucked under the undercut cavern ledges
  basalPillars({ opts, rng, samples, wallHalfAt, groundAt, pillarGb, shapes });

  // Build arched snow bridges spanning requested chainages
  for (const br of opts.bridges ?? []) {
    const targetS = clamp(br.s, 0, total);
    let best = samples[0];
    for (const sp of samples) if (Math.abs(sp.s - targetS) < Math.abs(best.s - targetS)) best = sp;
    const halfW = (wallHalfAt(best, -1, 0.92) + wallHalfAt(best, 1, 0.92)) * 0.5,
      topY = groundAt(best.x, best.z);
    builtBridges.push(buildSnowBridge(snow, best, halfW, topY, br, decks, vnoise));
  }

  // Match emitGridCell's triangle diagonal, reversed on the positive wall. Reconstruct just three
  // vertices per placement so callers can keep the sampler without retaining the two mesh grids.
  const wallSampleAt = (s, side = 1, yFrac = 0.5) => {
    const last = samples.length - 1,
      column = clamp(s / total, 0, 1) * last,
      i = Math.min(Math.floor(column), last - 1),
      row = clamp(side < 0 ? yFrac : 1 - yFrac, 0, 1) * opts.wallRows,
      r = Math.min(Math.floor(row), opts.wallRows - 1),
      u = column - i,
      v = row - r,
      f0 = (side < 0 ? r : opts.wallRows - r) / opts.wallRows,
      f1 = (side < 0 ? r + 1 : opts.wallRows - r - 1) / opts.wallRows,
      left = samples[i],
      right = samples[i + 1],
      y0 = rimHeight(left, side),
      y1 = rimHeight(right, side),
      a = wallPoint(left, side, f0, y0),
      c = wallPoint(right, side, f1, y1),
      b = u > v ? wallPoint(right, side, f0, y1) : wallPoint(left, side, f1, y0),
      axis = k => a[k] * (1 - Math.max(u, v)) + b[k] * Math.abs(u - v) + c[k] * Math.min(u, v),
      dx = lerp(left.ux, right.ux, u),
      dz = lerp(left.uz, right.uz, u),
      scale = side / Math.hypot(dx, dz);
    return { x: axis(0), y: axis(1), z: axis(2), nx: dz * scale, nz: -dx * scale, ang: Math.atan2(dx, dz) };
  };

  return { totalLength: total, bridges: builtBridges, decks, wallSampleAt, sheetRows };
}
