/**
 * Projection and scissor fitting for planar water reflection: visible-cell rectangles, sphere culling and target sizing.
 * @module
 */

const WAVE_X = 0.1,
  WAVE_Y = 0.16,
  IN_FRONT = 0.05,
  MASK_CELLS_MOST = 4096;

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

  // Whether a sphere can show in the mirror: its picture bounded generously, so a sphere near the camera or plane always counts.
  function sphereShows(elements, x, y, z, radius) {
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
    return mirror.cam.shows(
      left / (left < 0 ? nearest : farthest),
      low / (low < 0 ? nearest : farthest),
      right / (right > 0 ? nearest : farthest),
      high / (high > 0 ? nearest : farthest),
    );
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
        const r = cellRectCount * 4;
        cellRects[r] = ax;
        cellRects[r + 1] = ay;
        cellRects[r + 2] = bx;
        cellRects[r + 3] = by;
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

  return { findWaterPart, partPixels, fitToPart, sizeMirror, sphereShows, rectCount: () => cellRectCount };
}
