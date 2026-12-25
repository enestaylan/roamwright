/**
 * Flat shapes from their outlines, lying on the ground or on a wall in one shape: a cast shadow drawn by hand, a stain, a burn, a pool, the dark
 * of an opening. Each outline may bend inward, and has a height of its own, so that one lies over another.
 *
 * ```js
 * import { DoubleSide, Mesh, MeshBasicMaterial } from 'three';
 * import { laidOutlines, raggedRing } from 'roamwright/geometry/shapes/laid-outlines.js';
 *
 * const black = new MeshBasicMaterial({ color: 0x140e10, transparent: true, opacity: 0.55, depthWrite: false });
 * const shadow = new Mesh(laidOutlines([[[0, 0], [0.4, -0.1], [0.5, 0.2], [0.1, 0.1]]], { up: 0.012 }), black);
 * const burn = new Mesh(laidOutlines([raggedRing(0.2, { seed: 4 })]), black);
 * ```
 *
 * @level part
 * @need a stain, a burn, a pool or a drawn shadow of any outline on the ground
 * @module
 */
import { BufferGeometry, Float32BufferAttribute, ShapeUtils, Vector2 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';

/**
 * Lays the shapes.
 *
 * @param {number[][][]} outlines Each its corners in order, either way round: `[x, z]` metres on the ground, or `[x, y]` with `stands`.
 * @param {object} [options] Metres.
 * @param {number} [options.up=0] How far over the ground, or before the wall, the first lies.
 * @param {number} [options.each=0] And each after it over the one before.
 * @param {boolean} [options.stands=false] They stand upright and look to +z, in place of lying and looking up.
 * @returns {BufferGeometry} With its places and which way they look.
 */
export function laidOutlines(outlines, { up = 0, each = 0, stands = false } = {}) {
  const places = [],
    normals = [],
    index = [];
  outlines.forEach((outline, layer) => {
    const from = places.length / 3,
      over = up + layer * each,
      corners = outline.map(([a, b]) => new Vector2(a, stands ? b : -b)); // the ground's z runs down the page
    for (const [a, b] of outline) {
      places.push(...(stands ? [a, b, over] : [a, over, b]));
      normals.push(0, stands ? 0 : 1, stands ? 1 : 0);
    }
    for (const [a, b, c] of ShapeUtils.triangulateShape(corners, [])) {
      const turnsLeft = ShapeUtils.area([corners[a], corners[b], corners[c]]) > 0;
      index.push(from + a, ...(turnsLeft ? [from + b, from + c] : [from + c, from + b]));
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(places, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setIndex(index);
  return geometry;
}

/**
 * The outline of what burned, dripped or tore: round, and nowhere quite.
 *
 * @param {number} radius Metres.
 * @param {object} [options]
 * @param {number} [options.points=18]
 * @param {number} [options.ragged=0.18] How far in and out it strays, a share of its radius.
 * @param {number} [options.seed=1]
 * @returns {number[][]} `[x, z]` metres.
 */
export function raggedRing(radius, { points = 18, ragged = 0.18, seed = 1 } = {}) {
  const chance = mulberry32(seed);
  return Array.from({ length: points }, (_, i) => {
    const angle = (i / points) * TAU,
      reach = radius * (1 + (chance() - 0.5) * 2 * ragged);
    return [Math.cos(angle) * reach, Math.sin(angle) * reach];
  });
}
