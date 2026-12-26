/**
 * The shapes of water a planar reflection is offered (`createPlanarReflection`'s `registerWater`): where a body of water lies,
 * sampled as the points weighed for its share of the view and the cells the mirror is drawn over. A world gives each body's
 * outline (a height grid, a sea's test, a lake's ellipse, a river's line, a rectangle, or the water sheets of a space) and adds
 * its own tuning (id, uniforms, materials, fades and priorities) to what these return.
 *
 * ```js
 * const pond = sampleLake({ x: 0, z: 0, rx: 60, rz: 40, level: 4 }, (x, z) => 4 - 3 * (1 - Math.hypot(x / 60, z / 40)));
 * ```
 *
 * @level part
 * @need a sea, a lake or a river as a mirror is told of it
 * @module
 */
import * as THREE from 'three';
import { clamp } from '../../math/numbers/scalar.js';

/** Defaults of the sampling, in metres or in shares of a lake's radii. */
export const WATER_BODY_DEFAULTS = Object.freeze({
  /** Metres a point must lie under a lake's or a rectangle's level to be its water (a shore's damp edge is not). */
  wetMargin: 0.02,
  /** A lake is sampled out to this share of its radii, round the ellipse it is drawn in. */
  lakeReach: 1.25,
  /** Points past this share of a lake's radii are not its water. */
  lakeKeep: 1.22,
  /** The camera is over a lake inside this share of its radii. */
  lakeInside: 1.05,
  /** Every `riverStride`th point of a river's line is sampled. */
  riverStride: 6,
  /** Metres between the points of a river's line. */
  riverPointSpacing: 4,
  /** A river this wide or wider is sampled at its two sides too. */
  riverWideAt: 24,
  /** A water sheet narrower than this on both sides is not offered the mirror. */
  sheetMinSpan: 12,
});

const RIVER_CELL_LEAST = 16, // metres: the smallest square a river's water is reckoned in
  RIVER_CELL_SHARE = 0.4, // of its width: the side of a broader river's squares
  RIVER_WET_STEPS = 4, // a square past a river's own width is looked at so many steps a side for water
  RIVER_WET_MARGIN = 0.3, // metres over the level that ground may lie and still be wetted
  RIVER_BANK = 4; // metres past its half width that a river's water may lie at least: a bank wanders

/**
 * The corners (x, z) of every square cell of a height grid in which water shows: a cell is wet when any of its sample points
 * lies under the water level.
 * @param {object} options
 * @param {number} options.half Metres from the grid's middle (at the origin) to its edge.
 * @param {number} options.cellSize Metres a side of a cell.
 * @param {number} options.subsamples Sample points to a side of a cell, its corners included.
 * @param {(x: number, z: number) => number} options.heightAt The ground's height in metres.
 * @param {number} options.level The water's level in metres.
 * @returns {Float32Array} Pairs of cell corners, lowest x and z.
 */
export function wetGridCells({ half, cellSize, subsamples, heightAt, level }) {
  const cells = [],
    step = cellSize / subsamples;
  for (let x = -half; x < half; x += cellSize) {
    for (let z = -half; z < half; z += cellSize) {
      let wet = false;
      for (let i = 0; i <= subsamples && !wet; i++) {
        for (let j = 0; j <= subsamples && !wet; j++) {
          wet = heightAt(x + i * step, z + j * step) < level;
        }
      }
      if (wet) cells.push(x, z);
    }
  }
  return new Float32Array(cells);
}

/**
 * A sea round a square land: points every `sampleStep` metres and cells of `cellSize` metres where `isWater` says the sea lies,
 * from `margin` metres outside the land's square to as far beyond it. A cell is the sea's when its middle or a corner is.
 * @param {object} options
 * @param {number} options.x0 The land's square's lowest x, in metres.
 * @param {number} options.z0 The land's square's lowest z, in metres.
 * @param {number} options.size Metres a side of the land's square.
 * @param {number} options.margin Metres of sea outside the square that count.
 * @param {number} options.sampleStep Metres between the sample points.
 * @param {number} options.cellSize Metres a side of a cell.
 * @param {number} options.level The sea's level in metres.
 * @param {(x: number, z: number) => boolean} options.isWater Whether the sea lies at (x, z).
 * @returns {object|null} `{ bounds, samplePoints, patchArea, waterCells, cellSize }`, or null where no sea was found.
 */
export function sampleSea({ x0, z0, size, margin, sampleStep, cellSize, level, isWater }) {
  const samples = [],
    cells = [];
  let minX = Infinity,
    maxX = -Infinity,
    minZ = Infinity,
    maxZ = -Infinity;
  const startX = x0 - margin,
    endX = x0 + size + margin,
    startZ = z0 - margin,
    endZ = z0 + size + margin;

  for (let x = startX; x <= endX; x += sampleStep) {
    for (let z = startZ; z <= endZ; z += sampleStep) {
      if (!isWater(x, z)) continue;
      samples.push(x, z);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
  }
  if (!samples.length) return null;

  const halfCell = cellSize * 0.5;
  for (let x = startX; x < endX; x += cellSize) {
    for (let z = startZ; z < endZ; z += cellSize) {
      if (
        isWater(x + halfCell, z + halfCell) ||
        isWater(x, z) ||
        isWater(x + cellSize, z) ||
        isWater(x, z + cellSize) ||
        isWater(x + cellSize, z + cellSize)
      ) {
        cells.push(x, z);
      }
    }
  }

  return {
    bounds: new THREE.Box3(
      new THREE.Vector3(minX - cellSize, level - 1, minZ - cellSize),
      new THREE.Vector3(maxX + cellSize, level + 1, maxZ + cellSize),
    ),
    samplePoints: new Float32Array(samples),
    patchArea: sampleStep * sampleStep,
    waterCells: new Float32Array(cells),
    cellSize,
  };
}

/**
 * A lake in an ellipse: points on a grid as fine as a quarter of its smaller radius (6 to 32 metres) where the ground lies under
 * its level, inside the ellipse a little grown, each the middle of a cell.
 * @param {object} lake
 * @param {number} lake.x The ellipse's middle, x in metres.
 * @param {number} lake.z The ellipse's middle, z in metres.
 * @param {number} lake.rx Its radius along x, in metres.
 * @param {number} lake.rz Its radius along z, in metres.
 * @param {number} lake.level The lake's level in metres.
 * @param {(x: number, z: number) => number} heightAt The ground's height in metres.
 * @param {object} [options] Shares and margins (`wetMargin`, `lakeReach`, `lakeKeep`, `lakeInside`) of {@link WATER_BODY_DEFAULTS}.
 * @returns {object|null} `{ bounds, samplePoints, patchArea, waterCells, cellSize, cameraInside }`, or null where it is dry.
 */
export function sampleLake(lake, heightAt, options = {}) {
  const { wetMargin, lakeReach, lakeKeep, lakeInside } = { ...WATER_BODY_DEFAULTS, ...options };
  const step = clamp(Math.round(Math.min(lake.rx, lake.rz) / 4), 6, 32);
  const reachX = lake.rx * lakeReach,
    reachZ = lake.rz * lakeReach;
  const samples = [],
    cells = [];
  for (let x = lake.x - reachX; x <= lake.x + reachX; x += step) {
    for (let z = lake.z - reachZ; z <= lake.z + reachZ; z += step) {
      if (Math.hypot((x - lake.x) / lake.rx, (z - lake.z) / lake.rz) > lakeKeep) continue;
      if (heightAt(x, z) < lake.level - wetMargin) {
        samples.push(x, z);
        cells.push(x - step * 0.5, z - step * 0.5);
      }
    }
  }
  if (!samples.length) return null;

  return {
    bounds: new THREE.Box3(
      new THREE.Vector3(lake.x - reachX, lake.level - 1, lake.z - reachZ),
      new THREE.Vector3(lake.x + reachX, lake.level + 1, lake.z + reachZ),
    ),
    samplePoints: new Float32Array(samples),
    patchArea: step * step,
    waterCells: new Float32Array(cells),
    cellSize: step,
    cameraInside: cp => Math.hypot((cp.x - lake.x) / lake.rx, (cp.z - lake.z) / lake.rz) < lakeInside,
  };
}

// The level of the point of a river's track [x, z, level, ...] nearest (x, z) of `position`.
function nearestTrackLevel(track, position) {
  let bestDistSq = Infinity;
  let bestLevel = track[2];
  for (let i = 0; i < track.length; i += 3) {
    const dx = track[i] - position.x,
      dz = track[i + 1] - position.z;
    const dSq = dx * dx + dz * dz;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestLevel = track[i + 2];
    }
  }
  return bestLevel;
}

/**
 * A river along its line: every `riverStride`th point sampled (and its two sides on a broad river), its level read at the point
 * of its line nearest the camera, and its water covered from bank to bank by the square cells of one grid. A river left partly
 * uncovered shows its reflection in blocks, with straight edges where a cell ends.
 * @param {object} river
 * @param {Array<[number, number]>} river.points Its line, [x, z] in metres, `riverPointSpacing` metres apart.
 * @param {number} river.width Metres across.
 * @param {number} [river.bankReach=0] Metres its water is laid past half its width on either side, for its banks to shape.
 * @param {(x: number, z: number) => number} [river.groundAt] Height of the ground: the squares past its own width in which no
 *   ground lies under its level are left out, or the mirror draws what stands on the bank for water that is not there.
 * @param {(t: number) => number} river.levelAt Its level in metres at a share `t` (0 at its first point, 1 at its last).
 * @param {object} [options] `riverStride`, `riverPointSpacing` and `riverWideAt` of {@link WATER_BODY_DEFAULTS}.
 * @returns {object|null} `{ level, bounds, samplePoints, patchArea, waterCells, cellSize }` (`level(position)` a function),
 *   or null for a line of fewer than two points.
 */
export function sampleRiver({ points, width, levelAt, bankReach = 0, groundAt = null }, options = {}) {
  const { riverStride, riverPointSpacing, riverWideAt } = { ...WATER_BODY_DEFAULTS, ...options };
  if (!points || points.length < 2) return null;
  const samples = [],
    track = [];
  const cellSize = Math.max(RIVER_CELL_LEAST, Math.round(width * RIVER_CELL_SHARE)),
    halfWidth = width * 0.5 + Math.max(RIVER_BANK, bankReach);
  let minX = Infinity,
    maxX = -Infinity,
    minZ = Infinity,
    maxZ = -Infinity,
    minY = Infinity,
    maxY = -Infinity;

  for (let i = 0; i < points.length; i += riverStride) {
    const [x, z] = points[i];
    const next = points[Math.min(i + 1, points.length - 1)];
    const prev = points[Math.max(i - 1, 0)];
    const tx = next[0] - prev[0],
      tz = next[1] - prev[1];
    const len = Math.hypot(tx, tz) || 1;
    const nx = -tz / len,
      nz = tx / len;
    const y = levelAt(i / (points.length - 1));
    track.push(x, z, y);
    samples.push(x, z);
    if (width >= riverWideAt) {
      const side = width * 0.28;
      samples.push(x + nx * side, z + nz * side, x - nx * side, z - nz * side);
    }
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }

  const trackArray = new Float32Array(track);
  const span = riverStride * riverPointSpacing;
  return {
    level: position => nearestTrackLevel(trackArray, position),
    bounds: new THREE.Box3(
      new THREE.Vector3(minX - width, minY - 1, minZ - width),
      new THREE.Vector3(maxX + width, maxY + 1, maxZ + width),
    ),
    samplePoints: new Float32Array(samples),
    patchArea: span * Math.max(width * 0.36, 10),
    waterCells: riverCells({ points, halfWidth, own: width * 0.5, size: cellSize, levelAt, groundAt }),
    cellSize,
  };
}

// The corners (x, z) of the grid's squares, `size` metres wide, that a band of `halfWidth` metres to either side of a line
// touches, each once. With `groundAt`, one that lies wholly past the river's `own` half width is taken only if it holds water.
function riverCells({ points, halfWidth, own, size, levelAt, groundAt }) {
  const taken = new Set(),
    dry = new Set(), // looked at and left out, so that the next point of the line does not look again
    cells = [];
  points.forEach(([x, z], i) => {
    const level = levelAt(i / (points.length - 1)),
      lastRow = Math.floor((z + halfWidth) / size);
    for (let row = Math.floor((z - halfWidth) / size); row <= lastRow; row++) {
      // how far the band reaches along this row: a round of `halfWidth` about the point, at the row's edge nearest it
      const off = Math.max(row * size - z, z - (row + 1) * size, 0),
        reach = Math.sqrt(Math.max(halfWidth * halfWidth - off * off, 0)),
        lastColumn = Math.floor((x + reach) / size);
      for (let column = Math.floor((x - reach) / size); column <= lastColumn; column++) {
        const key = `${column},${row}`;
        if (taken.has(key)) continue;
        const aside = Math.max(column * size - x, x - (column + 1) * size, 0);
        if (groundAt && Math.hypot(aside, off) > own) {
          if (dry.has(key)) continue;
          if (!holdsWater(groundAt, column * size, row * size, size, level)) {
            dry.add(key);
            continue;
          }
        }
        taken.add(key);
        cells.push(column * size, row * size);
      }
    }
  });
  return new Float32Array(cells);
}

// Whether ground lies under `level` anywhere in the square of side `size` from the corner (x, z).
function holdsWater(groundAt, x, z, size, level) {
  const step = size / RIVER_WET_STEPS;
  for (let i = 0; i <= RIVER_WET_STEPS; i++)
    for (let j = 0; j <= RIVER_WET_STEPS; j++) if (groundAt(x + i * step, z + j * step) < level + RIVER_WET_MARGIN) return true;
  return false;
}

// Whether water shows anywhere in the cell of half-width `half` round (x, z): at its middle or one of its corners.
function wetCell(groundAt, x, z, half, wet) {
  return (
    groundAt(x, z) < wet ||
    groundAt(x - half, z - half) < wet ||
    groundAt(x + half, z - half) < wet ||
    groundAt(x - half, z + half) < wet ||
    groundAt(x + half, z + half) < wet
  );
}

/**
 * Open water over a rectangle: points every `step` metres, each the middle of a cell, leaving out the cells where the ground
 * (when given) stands above the water at the middle and at every corner. Ground at the water's own level is the water: a space of
 * open sea answers so wherever nobody stands on a deck. A cell on a shore, its middle on the sand, is
 * kept: left out, the water off a beach would go unmirrored in cell-sized squares beside the mirrored water past them.
 * @param {object} options
 * @param {number} options.minX Lowest x of the rectangle, in metres.
 * @param {number} options.maxX Highest x, in metres.
 * @param {number} options.minZ Lowest z, in metres.
 * @param {number} options.maxZ Highest z, in metres.
 * @param {number} options.level The water's level in metres.
 * @param {number} [options.step=32] Metres between the points.
 * @param {((x: number, z: number) => number)|null} [options.groundAt=null] The ground's height in metres, if any shows through.
 * @param {number} [options.wetMargin] As {@link WATER_BODY_DEFAULTS}.
 * @returns {object|null} `{ bounds, samplePoints, patchArea, waterCells, cellSize }`, or null where no water shows.
 */
export function sampleRectangle({ minX, maxX, minZ, maxZ, level, step = 32, groundAt = null, wetMargin = WATER_BODY_DEFAULTS.wetMargin }) {
  const samples = [],
    cells = [];
  for (let x = minX; x <= maxX; x += step) {
    for (let z = minZ; z <= maxZ; z += step) {
      if (groundAt && !wetCell(groundAt, x, z, step * 0.5, level + wetMargin)) continue;
      samples.push(x, z);
      cells.push(x - step * 0.5, z - step * 0.5);
    }
  }
  if (!samples.length) return null;
  return {
    bounds: new THREE.Box3(new THREE.Vector3(minX, level - 1, minZ), new THREE.Vector3(maxX, level + 1, maxZ)),
    samplePoints: new Float32Array(samples),
    patchArea: step * step,
    waterCells: new Float32Array(cells),
    cellSize: step,
  };
}

/**
 * The water sheets among a group's children (meshes drawn with one of `materials`, not narrower than `minSpan` metres both
 * ways): each with its level and, where it lies within `reach` metres of (cx, cz), the rectangle of it there and a sampling
 * step of a twelfth of its narrower side (8 to 48 metres), ready for {@link sampleRectangle}.
 * @param {THREE.Object3D} group The space's group; only its direct children are read.
 * @param {THREE.Material[]} materials The water's materials.
 * @param {object} options
 * @param {number} options.cx The space's middle, x in metres.
 * @param {number} options.cz The space's middle, z in metres.
 * @param {number} options.reach Metres from the middle that count.
 * @param {number} [options.minSpan] As {@link WATER_BODY_DEFAULTS}' `sheetMinSpan`.
 * @returns {Array<{ mesh: THREE.Mesh, level: number, area: { minX: number, maxX: number, minZ: number, maxZ: number, step: number }|null }>}
 */
export function waterSheetsOf(group, materials, { cx, cz, reach, minSpan = WATER_BODY_DEFAULTS.sheetMinSpan }) {
  const sheets = [];
  const children = group.children;
  for (let i = 0; i < children.length; i++) {
    const child = children[i];
    if (!child.isMesh || !materials.includes(child.material)) continue;
    if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
    const bounds = child.geometry.boundingBox;
    if (!bounds) continue;
    const spanX = bounds.max.x - bounds.min.x,
      spanZ = bounds.max.z - bounds.min.z;
    if (spanX < minSpan && spanZ < minSpan) continue;

    const level = child.position.y + (bounds.min.y + bounds.max.y) * 0.5;
    const minX = Math.max(child.position.x + bounds.min.x, cx - reach),
      maxX = Math.min(child.position.x + bounds.max.x, cx + reach),
      minZ = Math.max(child.position.z + bounds.min.z, cz - reach),
      maxZ = Math.min(child.position.z + bounds.max.z, cz + reach);
    let area = null;
    if (maxX > minX && maxZ > minZ) {
      const narrower = Math.min(maxX - minX, maxZ - minZ);
      area = { minX, maxX, minZ, maxZ, step: clamp(Math.round(narrower / 12), 8, 48) };
    }
    sheets.push({ mesh: child, level, area });
  }
  return sheets;
}
