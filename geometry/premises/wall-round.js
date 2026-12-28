/**
 * A stretch of wall round holes that may stand anywhere in it, whole or in small fields for a light that is told by the corner. Worker-safe.
 *
 * @level part
 * @module
 */

const HAIR = 1e-3; // metres

// The lines that part a stretch into pieces no longer than a step.
const partsOf = (from, to, step) => {
  const count = Number.isFinite(step) ? Math.max(1, Math.ceil((to - from) / step - 0.01)) : 1;
  return Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);
};

/**
 * Builds the wall, its frame and its stuff set.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces
 * @param {object} o
 * @param {number[]} o.across `[u0, u1]`, metres along it. @param {number[]} o.up `[v0, v1]`, metres up.
 * @param {{ u0: number, u1: number, v0: number, v1: number }[]} [o.holes=[]]
 * @param {number} [o.out=0] How far out of the frame it stands, metres.
 * @param {number} [o.step=Infinity] The longest side of one face, metres.
 */
export function wallRound(faces, { across: [u0, u1], up: [v0, v1], holes = [], out = 0, step = Infinity }) {
  const within = holes.filter(hole => hole.u1 > u0 && hole.u0 < u1 && hole.v1 > v0 && hole.v0 < v1),
    cuts = [...new Set([v0, v1, ...within.flatMap(hole => [Math.max(v0, hole.v0), Math.min(v1, hole.v1)])])].sort((a, b) => a - b),
    field = (left, low, right, high) => {
      if (right - left < HAIR) return;
      const [us, vs] = [partsOf(left, right, step), partsOf(low, high, step)];
      for (let k = 0; k + 1 < vs.length; k++) for (let i = 0; i + 1 < us.length; i++) faces.panel(us[i], vs[k], us[i + 1], vs[k + 1], out);
    };
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [low, high] = [cuts[i], cuts[i + 1]];
    if (high - low < HAIR) continue;
    const row = within.filter(hole => hole.v0 < high - HAIR && hole.v1 > low + HAIR).sort((a, b) => a.u0 - b.u0);
    let left = u0;
    for (const hole of row) {
      field(left, low, Math.min(hole.u0, u1), high);
      left = Math.max(left, hole.u1);
    }
    field(left, low, u1, high);
  }
}
