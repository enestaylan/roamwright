/**
 * Projection and scissor fitting for planar water reflection: visible-cell rectangles, sphere culling and target sizing.
 *
 * ```js
 * const lowest = waterClipY(new THREE.Matrix4().setPosition(0, 3, 0).elements, 1); // what lies under it is not drawn
 * ```
 *
 * @level matter
 * @need a water mirror that draws only the part of the picture where water is
 * @module
 */

import * as THREE from 'three';
import { boxOf } from '../../geometry/meshes/geometry-view.js';

const WAVE_X = 0.1,
  WAVE_Y = 0.16,
  IN_FRONT = 0.05,
  WATER_CLIP_MARGIN = 0.25,
  MASK_CELLS_MOST = 4096,
  BOX_EDGES = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7],
  _bx = new Float64Array(8),
  _by = new Float64Array(8),
  _bw = new Float64Array(8),
  _instanceBox = new Float64Array(6);

/**
 * Updates a reused local-space `mesh.userData.mirrorBox` from the translations of the first `count` instances,
 * padded by `pad` metres on each axis, so dynamic `frustumCulled = false` instanced meshes can be mirror-mask culled.
 *
 * @param {THREE.InstancedMesh} mesh
 * @param {number} count
 * @param {number} pad
 */
export function updateInstanceMirrorBox(mesh, count, pad) {
  if (!count) return;
  const bounds = boxOf(mesh.instanceMatrix.array, _instanceBox, 16, 12, count),
    box = (mesh.userData.mirrorBox ??= new THREE.Box3());
  box.min.set(bounds[0] - pad, bounds[1] - pad, bounds[2] - pad);
  box.max.set(bounds[3] + pad, bounds[4] + pad, bounds[5] + pad);
}

/**
 * Whether a column-major 4x4 matrix has an identity upper-left 3x3 (pure translation or identity).
 *
 * @param {ArrayLike<number>} e The matrix's 16 numbers.
 */
const isUnrotated = e =>
  e[0] === 1 && e[1] === 0 && e[2] === 0 && e[4] === 0 && e[5] === 1 && e[6] === 0 && e[8] === 0 && e[9] === 0 && e[10] === 1;

/**
 * World-to-local lower Y clip height for an unrotated mesh under a water plane, or `-Infinity` if inapplicable.
 *
 * @param {ArrayLike<number>} matrixElements The mesh's matrix, 16 numbers.
 * @param {number | undefined} waterLevel The water's height, metres; undefined where there is none.
 * @returns {number} The height in the mesh's own measure, metres.
 */
export function waterClipY(matrixElements, waterLevel) {
  return waterLevel !== undefined && isUnrotated(matrixElements) ? waterLevel - WATER_CLIP_MARGIN - matrixElements[13] : -Infinity;
}

/**
 * Whether a bounding sphere at `(x, y, z)` with `radius` can overlap any unmasked tile reported by `shows`.
 *
 * @param {ArrayLike<number>} elements The mirror camera's view and projection, 16 numbers.
 */
export function sphereShowsFor(shows, elements, x, y, z, radius) {
  const w = elements[3] * x + elements[7] * y + elements[11] * z + elements[15],
    wSpan = radius * Math.hypot(elements[3], elements[7], elements[11]),
    nearest = w - wSpan;
  if (nearest <= IN_FRONT) return true;
  const cx = elements[0] * x + elements[4] * y + elements[8] * z + elements[12],
    cy = elements[1] * x + elements[5] * y + elements[9] * z + elements[13],
    xSpan = radius * Math.hypot(elements[0], elements[4], elements[8]),
    ySpan = radius * Math.hypot(elements[1], elements[5], elements[9]),
    farthest = w + wSpan,
    left = cx - xSpan,
    right = cx + xSpan,
    low = cy - ySpan,
    high = cy + ySpan;
  return shows(
    left / (left < 0 ? nearest : farthest),
    low / (low < 0 ? nearest : farthest),
    right / (right > 0 ? nearest : farthest),
    high / (high > 0 ? nearest : farthest),
  );
}

/**
 * Whether an axis-aligned box transformed by column-major clip matrix `elements` can overlap any unmasked tile
 * reported by `shows(x0, y0, x1, y1)` in clip coordinates (-1..1). Projects all 8 corners without allocating.
 *
 * @param {(x0: number, y0: number, x1: number, y1: number) => boolean} shows Mask tile overlap test.
 * @param {ArrayLike<number>} elements Column-major 4x4 clip matrix (`projection * view * model`).
 * @param {number} minX
 * @param {number} minY
 * @param {number} minZ
 * @param {number} maxX
 * @param {number} maxY
 * @param {number} maxZ
 * @returns {boolean}
 */
export function boxShows(shows, elements, minX, minY, minZ, maxX, maxY, maxZ) {
  const xToX = elements[0],
    xToY = elements[1],
    xToW = elements[3],
    yToX = elements[4],
    yToY = elements[5],
    yToW = elements[7],
    zToX = elements[8],
    zToY = elements[9],
    zToW = elements[11],
    originX = elements[12],
    originY = elements[13],
    originW = elements[15];
  let x0 = Infinity,
    x1 = -Infinity,
    y0 = Infinity,
    y1 = -Infinity,
    inFront = 0;
  for (let i = 0; i < 8; i++) {
    const x = i & 1 ? maxX : minX,
      y = i & 2 ? maxY : minY,
      z = i & 4 ? maxZ : minZ,
      cx = xToX * x + yToX * y + zToX * z + originX,
      cy = xToY * x + yToY * y + zToY * z + originY,
      cornerW = xToW * x + yToW * y + zToW * z + originW;
    _bx[i] = cx;
    _by[i] = cy;
    _bw[i] = cornerW;
    if (cornerW > IN_FRONT) {
      inFront++;
      const inv = 1 / cornerW,
        nx = cx * inv,
        ny = cy * inv;
      if (nx < x0) x0 = nx;
      if (nx > x1) x1 = nx;
      if (ny < y0) y0 = ny;
      if (ny > y1) y1 = ny;
    }
  }
  if (!inFront) return false;
  if (inFront < 8) {
    // Box straddles w = IN_FRONT: clip the 12 edges to w = IN_FRONT so foreground boxes outside the water strip still cull.
    const invFront = 1 / IN_FRONT;
    for (let k = 0; k < 24; k += 2) {
      const a = BOX_EDGES[k],
        b = BOX_EDGES[k + 1],
        wa = _bw[a],
        wb = _bw[b];
      if (wa > IN_FRONT === wb > IN_FRONT) continue;
      const t = (IN_FRONT - wa) / (wb - wa),
        nx = (_bx[a] + (_bx[b] - _bx[a]) * t) * invFront,
        ny = (_by[a] + (_by[b] - _by[a]) * t) * invFront;
      if (nx < x0) x0 = nx;
      if (nx > x1) x1 = nx;
      if (ny < y0) y0 = ny;
      if (ny > y1) y1 = ny;
    }
  }
  return shows(x0, y0, x1, y1);
}

/**
 * Create projection/scissor helpers for one planar reflection pass.
 *
 * @param {object} options
 * @param {THREE.Camera} options.camera Viewer camera.
 * @param {object} options.mirror Shared reflection state, including `rt` and `cam.shows`.
 * @param {Function} options.projectCell Project one water cell to clip space.
 * @param {Float32Array} options.cellRects Padded visible-cell rectangles, shared with the mask builder.
 * @param {object} options.part Union of padded visible cells in clip space.
 * @param {object} options.fitted Last target-pixel-aligned projection bounds.
 * @param {Function} options.drawnSize Current drawing-buffer size in pixels.
 * @param {number} options.minSize Minimum reflection target side length in pixels.
 * @param {number} options.scale Reflection target scale relative to the drawing buffer.
 * @param {Function|null} options.bendAt Wave bend share at a distance, or null for full padding.
 * @param {number} options.smear Vertical padding that does not shrink with distance.
 * @returns {object} `findWaterPart`, `partPixels`, `fitToPart`, `sizeMirror`, `sphereShows` and `rectCount`.
 */
export function createWaterFit({ camera, mirror, projectCell, cellRects, part, fitted, drawnSize, minSize, scale, bendAt, smear }) {
  let cellRectCount = 0;

  const sphereShows = (elements, x, y, z, radius) => sphereShowsFor(mirror.cam.shows, elements, x, y, z, radius);

  const objectClip = new THREE.Matrix4(),
    boundingSphere = new THREE.Sphere(),
    dirtyRect = { valid: false, w: 0, h: 0, x0: 0, y0: 0, x1: 0, y1: 0 };

  function objectShows(object, viewProjection, waterLevel) {
    const box =
      object.userData?.mirrorBox ??
      (object.isSkinnedMesh ? null : object.isInstancedMesh ? object.boundingBox : (object.boundingBox ?? object.geometry?.boundingBox));
    if (box && !box.isEmpty()) {
      const clipY = waterClipY(object.matrixWorld.elements, waterLevel);
      if (box.max.y < clipY) return false;
      const minY = box.min.y < clipY ? clipY : box.min.y;
      objectClip.multiplyMatrices(viewProjection, object.matrixWorld);
      return boxShows(mirror.cam.shows, objectClip.elements, box.min.x, minY, box.min.z, box.max.x, box.max.y, box.max.z);
    }
    const bounds = object.boundingSphere ?? object.geometry?.boundingSphere;
    if (!bounds) return true;
    boundingSphere.copy(bounds).applyMatrix4(object.matrixWorld);
    const { center, radius } = boundingSphere;
    return sphereShows(viewProjection.elements, center.x, center.y, center.z, radius);
  }

  /** Whether a box standing in the world shows in the water: what of it lies above the surface, against the water's own mask. */
  function boxStands(box, viewProjection, waterLevel) {
    const { min, max } = box;
    if (max.y < waterLevel - WATER_CLIP_MARGIN) return false;
    return boxShows(
      mirror.cam.shows,
      viewProjection.elements,
      min.x,
      Math.max(min.y, waterLevel - WATER_CLIP_MARGIN),
      min.z,
      max.x,
      max.y,
      max.z,
    );
  }

  function resetDirtyRect() {
    dirtyRect.valid = false;
  }

  function clearTarget(renderer, target, sentinelColor, savedColor, clearAlpha, fittedPart) {
    if (fittedPart && dirtyRect.valid && dirtyRect.w === target.width && dirtyRect.h === target.height) {
      const px0 = target.scissor.x,
        py0 = target.scissor.y,
        px1 = px0 + target.scissor.z,
        py1 = py0 + target.scissor.w,
        ux0 = Math.max(0, Math.min(dirtyRect.x0, px0)),
        uy0 = Math.max(0, Math.min(dirtyRect.y0, py0)),
        ux1 = Math.min(target.width, Math.max(dirtyRect.x1, px1)),
        uy1 = Math.min(target.height, Math.max(dirtyRect.y1, py1));
      target.scissor.set(ux0, uy0, ux1 - ux0, uy1 - uy0);
      target.scissorTest = true;
      renderer.setRenderTarget(target);
      renderer.setClearColor(sentinelColor, 1);
      renderer.clear();
      renderer.setClearColor(savedColor, clearAlpha);
      target.scissor.set(px0, py0, px1 - px0, py1 - py0);
      dirtyRect.x0 = px0;
      dirtyRect.y0 = py0;
      dirtyRect.x1 = px1;
      dirtyRect.y1 = py1;
      return;
    }
    const px0 = target.scissor.x,
      py0 = target.scissor.y,
      width = target.scissor.z,
      height = target.scissor.w;
    target.scissorTest = false;
    if (!fittedPart) target.viewport.set(0, 0, target.width, target.height);
    renderer.setRenderTarget(target);
    renderer.setClearColor(sentinelColor, 1);
    renderer.clear();
    renderer.setClearColor(savedColor, clearAlpha);
    if (fittedPart) {
      target.scissor.set(px0, py0, width, height);
      target.scissorTest = true;
      dirtyRect.valid = true;
      dirtyRect.w = target.width;
      dirtyRect.h = target.height;
      dirtyRect.x0 = px0;
      dirtyRect.y0 = py0;
      dirtyRect.x1 = px0 + width;
      dirtyRect.y1 = py0 + height;
    } else {
      dirtyRect.valid = false;
    }
  }

  // Finds where the water can show in the mirror's picture (the union of its cells' rectangles, padded, in `part`) and
  // returns whether cells were given to find it by: a plane without cells can show anywhere, so its whole picture is drawn.
  function findWaterPart(viewMatrix, level, cells, sizeOfCell, maxRange) {
    cellRectCount = 0;
    if (!cells || !cells.length) return false;
    const camPos = camera.position;
    const maxRangeSq = maxRange > 0 ? maxRange * maxRange : Infinity;
    const halfCell = sizeOfCell * 0.5;
    let x0 = 1,
      x1 = -1,
      y0 = 1,
      y1 = -1;

    for (let cellOffset = 0; cellOffset < cells.length; cellOffset += 2) {
      const baseX = cells[cellOffset],
        baseZ = cells[cellOffset + 1];
      if (maxRangeSq < Infinity) {
        const dx = baseX + halfCell - camPos.x,
          dz = baseZ + halfCell - camPos.z;
        if (dx * dx + dz * dz > maxRangeSq) continue;
      }
      const cell = projectCell(viewMatrix, level, baseX, baseZ, sizeOfCell);
      if (!cell) continue;
      // The padding this cell's lookups can need: the waves' bend at its nearest point to the eye, and the smear.
      let padX = WAVE_X,
        padY = WAVE_Y;
      if (bendAt) {
        const nearX = Math.max(baseX, Math.min(camPos.x, baseX + sizeOfCell)) - camPos.x,
          nearZ = Math.max(baseZ, Math.min(camPos.z, baseZ + sizeOfCell)) - camPos.z,
          share = Math.max(0, Math.min(1, bendAt(Math.hypot(nearX, nearZ, camPos.y - level))));
        padX = WAVE_X * share;
        padY = Math.min(WAVE_Y, smear + WAVE_Y * share);
      }
      const ax = cell.x0 - padX,
        bx = cell.x1 + padX,
        ay = cell.y0 - padY,
        by = cell.y1 + padY;
      if (cellRectCount < MASK_CELLS_MOST) {
        const rectAt = cellRectCount * 4;
        cellRects[rectAt] = ax;
        cellRects[rectAt + 1] = ay;
        cellRects[rectAt + 2] = bx;
        cellRects[rectAt + 3] = by;
      }
      cellRectCount++;
      if (ax < x0) x0 = ax;
      if (bx > x1) x1 = bx;
      if (ay < y0) y0 = ay;
      if (by > y1) y1 = by;
    }
    part.x0 = Math.max(-1, x0);
    part.x1 = Math.min(1, x1);
    part.y0 = Math.max(-1, y0);
    part.y1 = Math.min(1, y1);
    return true;
  }

  const pixels = { px0: 0, px1: 0, py0: 0, py1: 0 };
  // The water's part on whole pixels of `target`: false when it meets the frame by less than a pixel, so nothing on screen
  // can look the reflection up.
  function partPixels(target) {
    const width = target.width,
      height = target.height;
    pixels.px0 = Math.floor(((part.x0 + 1) / 2) * width);
    pixels.px1 = Math.ceil(((part.x1 + 1) / 2) * width);
    pixels.py0 = Math.floor(((part.y0 + 1) / 2) * height);
    pixels.py1 = Math.ceil(((part.y1 + 1) / 2) * height);
    return pixels.px1 > pixels.px0 && pixels.py1 > pixels.py0;
  }

  // Fits the mirror camera's projection and scissor to `part` on whole target pixels so reflected texels stay aligned.
  function fitToPart(projection, target) {
    if (!partPixels(target)) return false;
    const { px0, px1, py0, py1 } = pixels,
      width = target.width,
      height = target.height,
      x0 = (2 * px0) / width - 1,
      x1 = (2 * px1) / width - 1,
      y0 = (2 * py0) / height - 1,
      y1 = (2 * py1) / height - 1,
      projectionElements = projection.elements;
    for (let col = 0; col < 16; col += 4) {
      projectionElements[col] = (2 * projectionElements[col] - (x0 + x1) * projectionElements[col + 3]) / (x1 - x0);
      projectionElements[col + 1] = (2 * projectionElements[col + 1] - (y0 + y1) * projectionElements[col + 3]) / (y1 - y0);
    }
    target.viewport.set(px0, py0, px1 - px0, py1 - py0);
    target.scissor.set(px0, py0, px1 - px0, py1 - py0);
    fitted.x0 = x0;
    fitted.x1 = x1;
    fitted.y0 = y0;
    fitted.y1 = y1;
    return true;
  }

  function sizeMirror() {
    const [width, height] = drawnSize();
    if (mirror.rt) mirror.rt.setSize(Math.max(minSize, Math.round(width * scale)), Math.max(minSize, Math.round(height * scale)));
  }

  return {
    findWaterPart,
    partPixels,
    fitToPart,
    sizeMirror,
    sphereShows,
    objectShows,
    boxStands,
    clearTarget,
    resetDirtyRect,
    rectCount: () => cellRectCount,
  };
}
