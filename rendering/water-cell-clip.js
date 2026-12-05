import { Vector4 } from 'three';

// Cuts the outline in `from` (count points) to the side of one clip plane where a * x + b * y + c * w + e >= 0, into `to`.
function cutOutline(from, count, to, a, b, c, e = 0) {
  let kept = 0,
    px = from[(count - 1) * 3],
    py = from[(count - 1) * 3 + 1],
    pw = from[(count - 1) * 3 + 2],
    pd = a * px + b * py + c * pw + e;
  for (let i = 0; i < count; i++) {
    const x = from[i * 3],
      y = from[i * 3 + 1],
      w = from[i * 3 + 2],
      d = a * x + b * y + c * w + e;
    if (d >= 0 !== pd >= 0) {
      const t = pd / (pd - d);
      to[kept * 3] = px + (x - px) * t;
      to[kept * 3 + 1] = py + (y - py) * t;
      to[kept * 3 + 2] = pw + (w - pw) * t;
      kept++;
    }
    if (d >= 0) {
      to[kept * 3] = x;
      to[kept * 3 + 1] = y;
      to[kept * 3 + 2] = w;
      kept++;
    }
    px = x;
    py = y;
    pw = w;
    pd = d;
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
      const c = corner
        .set(baseX + (k === 1 || k === 2 ? sizeOfCell : 0), level, baseZ + (k > 1 ? sizeOfCell : 0), 1)
        .applyMatrix4(viewMatrix);
      const outside = (c.w < minimumW ? 1 : 0) | (c.x < -c.w ? 2 : 0) | (c.x > c.w ? 4 : 0) | (c.y < -c.w ? 8 : 0) | (c.y > c.w ? 16 : 0);
      outsideAny |= outside;
      outsideAll &= outside;
      outlineA[k * 3] = c.x;
      outlineA[k * 3 + 1] = c.y;
      outlineA[k * 3 + 2] = c.w;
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
