/**
 * The sculptor figures and their gear are built with: rings lofted round a path and shapes sculpted over a sphere, tagged as
 * garments (`garment-tags.js`) so that the figure's material weaves cloth, leather and plate. What is in the builder's
 * `tagCol` (the skin) is tagged 1; a colour the builder's `tags` names keeps its tag; else the loft's crease, of its kind.
 * One shared instance: `setCoarseness(level)` sets how coarse every loft and sculpt is cut until it is set again.
 *
 * ```js
 * loft(into, 0, 0, 0, [[1.1, 0.2, 0.14, 0, 0, [0.2, 0.1, 0.05], 0, 0, 1], [1.4, 0.24, 0.16, 0, 0, [0.2, 0.1, 0.05], 0, 0, 1]], 16); // rings from the waist up: height, half its breadth and depth
 * ```
 *
 * @level matter
 * @need cloth, leather or armour of my own shaped round somebody's body
 * @module
 */
import { createSculptor } from '../shapes/sculpt.js';
import { sstep } from '../../math/numbers/scalar.js';
import { garmentTag } from '../bodies/garment-tags.js';

const sculptor = createSculptor({
  vertexTag(builder, ring, angle, options, tag) {
    if (!builder.tagCol) return tag;
    const color = ring[5];
    if (color === builder.tagCol) return 1;
    return builder.tags?.get(color) ?? (options.crease ? garmentTag(options.crease(ring[0], angle, ring), options.kind) : tag);
  },
});
/** Rings joined into a surface along a path, tagged for the figure's material (`createSculptor` of sculpt.js says what a ring holds). */
const { loft } = sculptor;
/** A sphere pushed into form by a shape function, such as {@link capFn} gives, and tagged like a loft. */
const { sculptMesh } = sculptor;
/** Sets how coarse every later loft and sculpt is cut: 0 in full, 1 half as fine, 2 for the smallest figures on the screen. */
const { setCoarseness } = sculptor;

/**
 * A cap that sits over the skull (hair, a helmet, a hood, a beard), as a sculpt shape function `(d, o, ch)`.
 * @param {number} rx - Its half breadth (metres), or with `opt.skull` how far out from the skull it lies, as a share.
 * @param {number} ry - Its half height, likewise.
 * @param {number} rz - Its half depth, likewise.
 * @param {object} options
 * @param {number} options.noise - How strongly its surface is grained (0 smooth).
 * @param {number} [options.ahead=0] - How far forward it is moved (metres).
 * @param {number} [options.lower=0] - How much further it reaches below the head's middle, as a share.
 * @param {Function|null} [options.margin=null] - `(x, y, z)` below 0 sinks the cap under the skin there, so that its edge is a clean line.
 * @param {{grain?: number, k?: Function, skull?: Function}|null} [options.strands=null] - grain: 0 strands falling from the crown, 1 combed
 *   back, 2 curls; k(x, y, z) swells or grooves the shape; skull: the shape function it lies over.
 * @returns {Function} The shape function.
 */
function capFn(rx, ry, rz, { noise, ahead = 0, lower = 0, margin = null, strands = null }) {
  const grain = (strands && strands.grain) || 0,
    grainShape = (strands && strands.k) || null, // grain: 0 strands falling from the crown, 1 combed back, 2 curls; k(x,y,z) swells or grooves the shape
    skull = (strands && strands.skull) || null; // the cap lies over this skull, and rx, ry, rz say how far out from it, instead of being its radii
  return (direction, out, channels) => {
    const x = direction.x,
      y = direction.y,
      z = direction.z;
    const n = !noise
      ? 0
      : grain === 2
        ? Math.sin(x * 17 + y * 5) * Math.sin(z * 15 - y * 9) + 0.5 * Math.sin(y * 21 + x * 13 + z * 7)
        : grain === 1
          ? Math.sin(x * 24 + Math.sin(z * 3) * 0.8) * 0.6 + Math.sin(x * 9 - y * 4) * 0.4
          : Math.sin(x * 11 + y * 7) * Math.sin(z * 9 - y * 5) * 0.5 + Math.sin(Math.atan2(x, z) * 23 + y * 6) * 0.5;
    const k =
      (1 + noise * (skull ? Math.max(0, 0.5 + 0.5 * n) : n)) *
      (margin ? 0.84 + 0.16 * sstep(-0.1, 0.03, margin(x, y, z)) : 1) *
      (grainShape ? grainShape(x, y, z) : 1);
    if (skull) {
      skull(direction, out);
      out.set(out.x * rx * k, out.y * ry * k * (y < 0 ? 1 + lower : 1), out.z * rz * k + ahead);
    } else out.set(x * rx * k, y * ry * k * (y < 0 ? 1 + lower : 1), z * rz * (z < 0 ? 1.08 : 1) * k + ahead);
    channels[0] = 0;
    channels[1] = !noise
      ? 1
      : grain === 1
        ? 0.8 + 0.34 * (Math.sin(x * 52 + Math.sin(z * 4 + y * 3) * 1.2) * 0.5 + 0.5)
        : grain === 2
          ? 0.72 + 0.44 * (Math.sin(x * 33 + y * 19) * Math.sin(z * 31 - y * 23) * 0.5 + 0.5)
          : 0.8 + 0.34 * (Math.sin(Math.atan2(x, z) * 38 + y * 14) * 0.5 + 0.5);
  };
}
/**
 * A long-muzzled head (a reptile's, a great fish's), as a sculpt shape function `(d, o, ch)`.
 * @param {number} wd - Half its breadth (metres).
 * @param {number} ht - Half its height.
 * @param {number} len - Half its length.
 * @param {number} muz - How much longer its muzzle is drawn out, as a share.
 * @returns {Function} The shape function.
 */
function snoutFn(wd, ht, len, muz) {
  return (d, o, ch) => {
    const m = sstep(0.1, 0.95, d.z);
    o.set(d.x * wd * (1 - 0.5 * m), d.y * ht * (1 - 0.42 * m) - ht * 0.18 * m, d.z * len * (1 + muz * m));
    ch[0] = m * (d.y < -0.15 ? 1 : 0);
    ch[1] = 1;
  };
}
export { capFn, loft, sculptMesh, setCoarseness, snoutFn };
