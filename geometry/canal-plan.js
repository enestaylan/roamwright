/**
 * Canal footprints for town lots and excavation for the terrain bake.
 * Both passes run before the masonry, with no need for geometry builders.
 * @module
 */
import { lerp, sstep } from '../math/scalar.js';

/** Channel width, retaining wall and building setback in metres. */
export const CANAL_PLAN = Object.freeze({ width: 9, wallWidth: 1.15, margin: 1.5 });

/** Distance from the channel centreline to the first buildable ground. */
export function canalHalfWidth(canal) {
  return (
    canal.halfWidth ??
    (canal.width ?? CANAL_PLAN.width) / 2 +
      (canal.wallWidth ?? CANAL_PLAN.wallWidth) +
      (canal.towpath ?? 0) +
      (canal.margin ?? CANAL_PLAN.margin)
  );
}

/** Make a sampler of local ground elevation after digging a town's canal cuts. */
export function createCanalGround() {
  // Compile the cuts once per plan. Even a short run of canal would otherwise charge the entire
  // surrounding plain a projection onto every segment. Only points inside its bounds need the distance.
  const trenches = new WeakMap();
  return function canalGround(canals, u, v, h) {
    let cuts = trenches.get(canals);
    if (!cuts) {
      cuts = [];
      for (const { pts, width = CANAL_PLAN.width, cutY, overdig = 0 } of canals) {
        if (cutY == null) continue;
        const end = overdig + 0.5,
          half = width / 2 + end;
        for (let i = 1; i < pts.length; i++) {
          const [x, y] = pts[i - 1],
            [b, c] = pts[i],
            length = Math.hypot(b - x, c - y);
          if (!length) continue;
          cuts.push({
            x,
            y,
            du: (b - x) / length,
            dv: (c - y) / length,
            length,
            half,
            cutY,
            start: i === 1 ? end : half,
            finish: i === pts.length - 1 ? end : half,
            left: Math.min(x, b) - half,
            right: Math.max(x, b) + half,
            front: Math.min(y, c) - half,
            back: Math.max(y, c) + half,
          });
        }
      }
      trenches.set(canals, cuts);
    }
    const original = h;
    for (const c of cuts) {
      if (u < c.left || u > c.right || v < c.front || v > c.back || h <= c.cutY) continue;
      const x = u - c.x,
        y = v - c.y,
        along = x * c.du + y * c.dv,
        across = Math.abs(y * c.du - x * c.dv),
        past = Math.max(-along, along - c.length),
        distance = past > 0 ? Math.sqrt(past * past + across * across) : across,
        edge = Math.min(along + c.start, c.length + c.finish - along, c.half - distance);
      if (edge > 0) h = Math.min(h, lerp(original, c.cutY, sstep(0, 1, edge)));
    }
    return h;
  };
}
