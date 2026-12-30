/**
 * A stretch of wall round holes that may stand anywhere in it, whole or in small fields for a light that is told by the corner. Worker-safe.
 *
 * @level part
 * @module
 */

import { skyShare } from '../builder/city-surface.js';

const HAIR = 1e-3, // metres
  BESIDE = 0.05; // metres to each side of a sill that its water runs too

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
 * @param {{ u0: number, u1: number, v0: number, v1: number, stain?: number, under?: object }[]} [o.holes=[]] A sill may add a stronger stain, 0 to 1, unless a panel stands under it.
 * @param {number} [o.out=0] How far out of the frame it stands, metres.
 * @param {number} [o.drip=0] How dirty the wall is under each hole, 0 to 1, where rain runs off its sill (`drip` of `CityFaces`).
 * @param {number} [o.floor] Where runoff ends above the foundation, by default the foot of the wall.
 * @param {number} [o.eave=0] Projection over the top of this stretch in metres. Its lip hides the sky close under it.
 * @param {number} [o.step=Infinity] The longest side of one face, metres.
 */
export function wallRound(faces, { across: [u0, u1], up: [v0, v1], holes = [], out = 0, drip = 0, floor = v0, eave = 0, step = Infinity }) {
  const within = holes.filter(hole => hole.u1 > u0 && hole.u0 < u1 && hole.v1 > v0 && hole.v0 < v1),
    cuts = [...new Set([v0, v1, ...within.flatMap(hole => [Math.max(v0, hole.v0), Math.min(v1, hole.v1)])])].sort((a, b) => a - b),
    field = (left, low, right, high) => {
      if (right - left < HAIR || high - low < HAIR) return;
      const [us, vs] = [partsOf(left, right, step), partsOf(low, high, step)];
      // Limit the penumbra even on a blank wall a whole storey high.
      const edge = v1 - 2 * eave;
      if (low + HAIR < edge && edge < high - HAIR)
        vs.splice(
          vs.findIndex(v => v >= edge),
          0,
          edge,
        );
      for (let k = 0; k + 1 < vs.length; k++) for (let i = 0; i + 1 < us.length; i++) faces.panel(us[i], vs[k], us[i + 1], vs[k + 1], out);
    },
    // Where lights are close the dry edge halfway between them serves both, without a third strip of wall.
    join = (a, b) => (a && b && !a.stain && !b.stain && b.u0 - a.u1 <= 1.8 ? (a.u1 + b.u0) / 2 : null),
    // Use the wall's own corners. A second skin catches light differently, even where its colour matches.
    runoff = (left, low, right, high, hole) => {
      const width = right - left;
      if (width < HAIR) return;
      const extra = hole.under ? 0 : (hole.stain ?? 0),
        tilt = Math.sin(hole.u0 * 12.9 + high * 78.2 + faces.seed),
        dark = Math.min(1, drip * (0.72 + 0.18 * tilt) + extra * (0.8 + 0.2 * Math.abs(tilt))),
        // One stream off centre, or two near the ends of a badly stained sill.
        centreOfSill = (hole.u0 + hole.u1) / 2 + tilt * (hole.u1 - hole.u0) * 0.25,
        first = extra ? 0.13 : Math.max(0.1, Math.min(0.9, (centreOfSill - left) / width)),
        last = extra ? 0.87 : first,
        foot = Math.min(high, Math.max(low, floor, high - (extra ? 0.45 + dark : 1.45))),
        seen = faces.seen;
      field(left, low, right, foot);
      if (high - foot < HAIR) return;
      faces.seen = (u, v) => {
        const t = (u - left) / width,
          flow = Math.max(0, Math.min(1, t / first, (1 - t) / (1 - last))),
          centre = extra ? 0.35 + 0.65 * Math.min(1, Math.abs(t - 0.5) / (0.5 - first)) : 1,
          strength = dark * centre * flow * ((v - foot) / (high - foot));
        return [strength, skyShare(faces.view, v) * faces.shade];
      };
      field(left, foot, left + first * width, high);
      if (extra) {
        field(left + first * width, foot, left + width / 2, high);
        field(left + width / 2, foot, left + last * width, high);
      }
      field(left + last * width, foot, right, high);
      faces.seen = seen;
    },
    // a stretch whose top is the sill of holes over it, in pieces: under each of them it is streaked
    streaked = (left, low, right, high) => {
      const over = drip
        ? within.filter(hole => Math.abs(hole.v0 - high) < HAIR && hole.u0 < right && hole.u1 > left).sort((a, b) => a.u0 - b.u0)
        : [];
      let from = left;
      for (const [i, hole] of over.entries()) {
        const begins = Math.max(from, join(over[i - 1], hole) ?? hole.u0 - BESIDE),
          ends = Math.min(right, join(hole, over[i + 1]) ?? hole.u1 + BESIDE);
        field(from, low, begins, high);
        runoff(begins, low, ends, high, hole);
        from = Math.max(from, ends);
      }
      field(from, low, right, high);
    };
  const view = faces.view;
  if (eave > HAIR) faces.view = { ...view, eave: { top: v1, out: eave } };
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [low, high] = [cuts[i], cuts[i + 1]];
    if (high - low < HAIR) continue;
    const row = within.filter(hole => hole.v0 < high - HAIR && hole.v1 > low + HAIR).sort((a, b) => a.u0 - b.u0);
    let left = u0;
    for (const hole of row) {
      streaked(left, low, Math.min(hole.u0, u1), high);
      left = Math.max(left, hole.u1);
    }
    streaked(left, low, u1, high);
  }
  faces.view = view;
}
