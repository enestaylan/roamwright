/**
 * Which part of a mirror one square of water shows, so that no more than that is drawn.
 *
 * @level matter
 * @module
 */

import { Vector4 } from 'three';

// Cuts the outline in `from` (count points) to the side of one clip plane where overX * x + overY * y + overW * w + constant >= 0, into `to`.
function cutOutline(from, count, to, overX, overY, overW, constant = 0) {
  let kept = 0,
    px = from[(count - 1) * 3],
    py = from[(count - 1) * 3 + 1],
    previousW = from[(count - 1) * 3 + 2],
    previousDistance = overX * px + overY * py + overW * previousW + constant;
  for (let i = 0; i < count; i++) {
    const x = from[i * 3],
      y = from[i * 3 + 1],
      pointW = from[i * 3 + 2],
      distance = overX * x + overY * y + overW * pointW + constant;
    if (distance >= 0 !== previousDistance >= 0) {
      const t = previousDistance / (previousDistance - distance);
      to[kept * 3] = px + (x - px) * t;
      to[kept * 3 + 1] = py + (y - py) * t;
      to[kept * 3 + 2] = previousW + (pointW - previousW) * t;
      kept++;
    }
    if (distance >= 0) {
      to[kept * 3] = x;
      to[kept * 3 + 1] = y;
      to[kept * 3 + 2] = pointW;
      kept++;
    }
    px = x;
    py = y;
    previousW = pointW;
    previousDistance = distance;
  }
  return kept;
}

/**
 * Project a square water cell onto the visible part of a mirror. The returned function takes the view-projection matrix,
 * water height, minimum world X and Z, and side length. It returns null outside the view or a reused rectangle in
 * normalized device coordinates. Only cells that straddle a clip plane need their polygon clipped.
 * @param {number} minimumW Minimum positive clip-space W accepted in front of the eye.
 */
export function createWaterCellClipper(minimumW) {
  const corner = new Vector4(),
    outlineA = new Float64Array(3 * 12),
    outlineB = new Float64Array(3 * 12);
  const bounds = { x0: 0, x1: 0, y0: 0, y1: 0 };
  return function projectCell(viewMatrix, level, baseX, baseZ, sizeOfCell) {
    // The cell cut to what the camera sees (in front of it and inside the picture's four edges): where only a corner of a
    // near cell shows, its other corners no longer stretch the part down the whole picture.
    let outsideAny = 0,
      outsideAll = 31;
    for (let k = 0; k < 4; k++) {
      const overW = corner
        .set(baseX + (k === 1 || k === 2 ? sizeOfCell : 0), level, baseZ + (k > 1 ? sizeOfCell : 0), 1)
        .applyMatrix4(viewMatrix);
      const outside =
        (overW.w < minimumW ? 1 : 0) |
        (overW.x < -overW.w ? 2 : 0) |
        (overW.x > overW.w ? 4 : 0) |
        (overW.y < -overW.w ? 8 : 0) |
        (overW.y > overW.w ? 16 : 0);
      outsideAny |= outside;
      outsideAll &= outside;
      outlineA[k * 3] = overW.x;
      outlineA[k * 3 + 1] = overW.y;
      outlineA[k * 3 + 2] = overW.w;
    }
    // A shared outside plane rejects the whole cell. Only cells crossing the view need the polygon clipper.
    if (outsideAll) return null;
    let count = 4,
      outline = outlineA;
    if (outsideAny) {
      count = cutOutline(outlineA, count, outlineB, 0, 0, 1, -minimumW); // in front of the camera
      if (count >= 3) count = cutOutline(outlineB, count, outlineA, 1, 0, 1); // x >= -w
      if (count >= 3) count = cutOutline(outlineA, count, outlineB, -1, 0, 1); // x <= w
      if (count >= 3) count = cutOutline(outlineB, count, outlineA, 0, 1, 1); // y >= -w
      if (count >= 3) count = cutOutline(outlineA, count, outlineB, 0, -1, 1); // y <= w
      if (count < 3) return null;
      outline = outlineB;
    }
    let ax = 1,
      bx = -1,
      ay = 1,
      by = -1;
    for (let k = 0; k < count; k++) {
      const w = outline[k * 3 + 2],
        x = outline[k * 3] / w,
        y = outline[k * 3 + 1] / w;
      if (x < ax) ax = x;
      if (x > bx) bx = x;
      if (y < ay) ay = y;
      if (y > by) by = y;
    }
    bounds.x0 = ax;
    bounds.x1 = bx;
    bounds.y0 = ay;
    bounds.y1 = by;
    return bounds;
  };
}
