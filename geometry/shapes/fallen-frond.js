/**
 * A dry palm frond lying on the ground, for a builder. Worker-safe.
 *
 * ```js
 * fallenPalmFrond(into, 2.4, 0.4, [0.42, 0.32, 0.16]);
 * ```
 *
 * @level part
 * @need dry palm fronds lying under the palms
 * @module
 */

/**
 * Adds a fallen pinnate frond centred on the builder's ground origin, its midrib pointing along local +z.
 * Each pair of dry leaflets folds out from the raised rib and tapers back towards the tip.
 * @param {import('../builder/builder.js').GB} builder - Static vertex-colour batch in the leaf's frame.
 * @param {number} length - Length of the leaf in metres.
 * @param {number} halfWidth - Greatest distance of a leaflet tip from the midrib, in metres.
 * @param {number[]} color - Linear RGB of the dry leaf.
 */
export function fallenPalmFrond(builder, length, halfWidth, color) {
  const pairs = 15;
  const station = t => {
    const spread = Math.sin(Math.PI * (0.045 + t * 0.955)) ** 0.8;
    return { x: halfWidth * 0.15 * Math.sin(t * Math.PI * 1.4), y: 0.035 + spread * 0.08, z: (t - 0.5) * length, spread };
  };
  const vertex = (x, y, z, shade) => builder.raw(x, y, z, 0, 1, 0, color[0] * shade, color[1] * shade, color[2] * shade);
  let base = station(0);
  for (let i = 0; i < pairs; i++) {
    const t = i / pairs,
      next = station((i + 1) / pairs);
    const rib = 0.003 + 0.009 * (1 - t),
      tipRib = rib - 0.009 / pairs;
    // A pale continuous midrib holds the blades even where a pair has torn away.
    vertex(base.x - rib, base.y, base.z, 1.3);
    vertex(next.x - tipRib, next.y, next.z, 1.3);
    vertex(next.x + tipRib, next.y, next.z, 1.1);
    vertex(base.x - rib, base.y, base.z, 1.3);
    vertex(next.x + tipRib, next.y, next.z, 1.1);
    vertex(base.x + rib, base.y, base.z, 1.1);
    for (const side of [-1, 1]) {
      const curl = 0.83 + 0.17 * Math.sin(i * 3.7 + side * length);
      const tip = [base.x + side * halfWidth * base.spread * curl, 0.025 + 0.045 * curl, base.z + length * 0.18 * base.spread];
      vertex(base.x, base.y, base.z, 0.96);
      if (side < 0) vertex(...tip, 0.7 + 0.2 * curl);
      vertex(base.x + (next.x - base.x) * 0.74, base.y + (next.y - base.y) * 0.74, base.z + (next.z - base.z) * 0.74, 1.04);
      if (side > 0) vertex(...tip, 0.85 + 0.15 * curl);
    }
    base = next;
  }
}
