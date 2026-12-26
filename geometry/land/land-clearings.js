/**
 * Ground a land keeps as it is. {@link createClearings} holds circles round the places a world's story uses (a scene's
 * ground, a landmark), which whatever spreads over the land keeps off: fields, runoff. {@link createLineClearings} holds
 * strips along lines the same way: roads, with their banks and ditches, which the rain's wear is taken off again
 * (`layBack` in erosion.js). {@link createRainRule} says how far rain may wear each point of a land (the mask `erosion.js`
 * takes): only its higher ground, back from the shore, clear of rivers, of the land's edge, of the clearings, and of
 * everything a land has laid out there.
 *
 * Plain arithmetic, the same on a page and in a worker; nothing here allocates once the clearings are set.
 *
 * ```js
 * const clearings = createClearings({ fade: 60 });
 * clearings.set([[0, 0, 40]]); // forty metres about the well
 * clearings.clearOf(70, 0); // half way back to what covers the land
 * ```
 *
 * @level part
 * @need places a land keeps as they are, off which its fields and its rain stay
 * @module
 */

import { sstep } from '../../math/numbers/scalar.js';
import { nearestPathPoint, pathBox, pathSections } from '../ground/path-field.js';
import { mostOf, UNWORN } from './land-site.js';

/**
 * @typedef {object} Clearings
 * @property {(list: [number, number, number][]) => void} set - Takes the clearings, each as [x, z, radius in metres].
 * @property {(x: number, z: number) => number} clearOf - How far a place lies clear of every clearing: 0 within one, 1 past its fade.
 */

/**
 * Make a land's clearings. A page and each of its workers hold their own, set from the same list.
 * @param {object} [options]
 * @param {number} [options.fade=80] - Metres past a clearing's radius over which what it keeps off comes back.
 * @returns {Clearings}
 */
export function createClearings({ fade = 80 } = {}) {
  let clearings = new Float64Array(0); // x, z and metres of each, one after another: every point asks them all
  function set(list) {
    clearings = Float64Array.from(list.flat());
  }
  function clearOf(x, z) {
    let clear = 1;
    for (let i = 0; i < clearings.length; i += 3) {
      const far = clearings[i + 2] + fade,
        dx = x - clearings[i],
        dz = z - clearings[i + 1];
      if (dx < far && dx > -far && dz < far && dz > -far) clear = Math.min(clear, sstep(far - fade, far, Math.sqrt(dx * dx + dz * dz)));
    }
    return clear;
  }
  return { set, clearOf };
}

/**
 * @typedef {object} LineClearings
 * @property {(list: { line: [number, number][], clear: number }[]) => void} set - Takes the lines, each with the metres to
 * either side of it that are kept whole.
 * @property {(x: number, z: number) => number} clearOf - How far a place lies clear of every line: 0 within its strip, 1 past the fade.
 */

/**
 * Make a land's clearings along lines: the strips its roads are laid in, where the ground stays as it was built.
 * @param {object} [options]
 * @param {number} [options.fade=22] - Metres past a strip over which what it keeps off comes back.
 * @returns {LineClearings}
 */
export function createLineClearings({ fade = 22 } = {}) {
  const near = { d: 0, t: 0, side: 1 };
  let strips = [];
  function set(list) {
    strips = list
      .filter(({ line }) => line.length > 1)
      .map(({ line, clear }) => ({ line, clear, box: pathBox(line), sections: pathSections(line) }));
  }
  function clearOf(x, z) {
    let clear = 1;
    for (let i = 0; i < strips.length && clear > 0; i++) {
      const strip = strips[i];
      if (nearestPathPoint(strip, x, z, strip.clear + fade, near)) clear = Math.min(clear, sstep(strip.clear, strip.clear + fade, near.d));
    }
    return clear;
  }
  return { set, clearOf };
}

/**
 * Strongest cover of axis-aligned elliptical patches at a point. Each patch has
 * centre x, z and positive radii rx, rz. The cover falls smoothly from 1 at the
 * inner radius multiplier to 0 at the outer one.
 * @param {{x:number,z:number,rx:number,rz:number}[]} patches
 * @param {number} x
 * @param {number} z
 * @param {number} inner
 * @param {number} outer
 * @returns {number}
 */
export function ellipticalCover(patches, x, z, inner, outer) {
  let cover = 0;
  for (const patch of patches) {
    const u = (x - patch.x) / patch.rx;
    if (Math.abs(u) >= outer) continue;
    const v = (z - patch.z) / patch.rz;
    if (Math.abs(v) >= outer) continue;
    const radius = Math.hypot(u, v);
    if (radius <= inner) return 1;
    cover = Math.max(cover, sstep(outer, inner, radius));
  }
  return cover;
}

/**
 * First ellipse whose scaled interior contains the point, in survey order.
 * An optional radius field supplies the local multiplier, bounded by outer.
 * Sample it once, only when an ellipse lies within reach of the point.
 * @param {{x:number,z:number,rx:number,rz:number}[]} patches
 * @param {number} x
 * @param {number} z
 * @param {number} outer
 * @param {(x:number,z:number)=>number} [radiusAt]
 */
export function firstEllipseAt(patches, x, z, outer, radiusAt) {
  let radius = radiusAt ? undefined : outer;
  for (const patch of patches) {
    const u = (x - patch.x) / patch.rx;
    if (Math.abs(u) >= outer) continue;
    const v = (z - patch.z) / patch.rz;
    if (Math.abs(v) >= outer) continue;
    radius ??= radiusAt(x, z);
    if (Math.hypot(u, v) < radius) return patch;
  }
}

/** Where rain may wear a land, each as [not at all, wholly], in metres unless said. */
export const RAIN_REACH = {
  /** Metres the land's higher ground raises the place. */
  relief: [1, 12],
  /** From the shore. */
  shore: [65, 160],
  /** From a river's bank. */
  river: [40, 90],
  /** From the land's edge. */
  edge: [35, 100],
  /** How far the place is kept (anything laid out there), 0 to 1: wholly worn below the first, not at all from the second. */
  kept: [0.02, 0.32],
  /** The ground must stand this far over the water that lies there. */
  over: 5,
};

/**
 * Make a land's rule for where rain wears it.
 * @param {object} options
 * @param {Clearings} options.clearings - The land's clearings, which rain keeps off.
 * @param {readonly string[]} [options.keeps=UNWORN] - The names, in the record of a place, of what rain leaves as it lies.
 * @param {Partial<typeof RAIN_REACH>} [options.reach] - Changes to {@link RAIN_REACH}.
 * @returns {(x: number, z: number, height: number, site: import('./land-site.js').LandSite, sheet: { x0: number, z0: number, size: number }) => number}
 * How far rain wears a place, 0 to 1: `height` its ground, `site` what the land found there (`land-site.js`), and `sheet` the
 * corner and side in metres of the land, whose edge is left whole.
 */
export function createRainRule({ clearings, keeps = UNWORN, reach = {} }) {
  const { relief, shore, river, edge: fromEdge, kept: keeping, over } = { ...RAIN_REACH, ...reach };
  return function rainInfluence(x, z, height, site, { x0, z0, size }) {
    if (site.relief < relief[0] || site.shore < shore[0] || height < site.water + over || site.riverD < river[0]) return 0;
    const kept = mostOf(site, keeps);
    if (kept >= keeping[1]) return 0;
    const edge = Math.min(x - x0, x0 + size - x, z - z0, z0 + size - z);
    return (
      sstep(relief[0], relief[1], site.relief) *
      sstep(shore[0], shore[1], site.shore) *
      sstep(river[0], river[1], site.riverD) *
      sstep(fromEdge[0], fromEdge[1], edge) *
      (1 - sstep(keeping[0], keeping[1], kept)) *
      clearings.clearOf(x, z)
    );
  };
}
