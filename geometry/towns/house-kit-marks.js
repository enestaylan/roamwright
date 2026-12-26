/**
 * Weathering on a house kit's walls: stains run down from sills and eaves, soot above openings, wear and tilled earth on the ground,
 * all as see-through decals in the kit's `stain` builder. Each decal's vertex colour is not a colour: it carries (across, down,
 * pattern) for the material that draws the kit's stains. Worker-safe and stateless.
 *
 * ```js
 * const kit = createHouseKit({ shapes: createUnitShapes() }).kitNew();
 * kitWear(kit, 3, 2); // where boots have passed: three metres by two
 * kitTilled(kit, 1, 0.05, 6, 5, 1.2); // a bed of dug earth
 * ```
 *
 * @level matter
 * @need stains, soot and wear on walls and before doors
 * @module
 */

/**
 * A decal: a see-through quad lying just off a surface, written into a builder as two triangles.
 * @param {object} g - The builder (a kit's `stain`).
 * @param {number[]} a - Lower-left corner [x, y, z], in the builder's frame.
 * @param {number[]} b - Lower-right corner.
 * @param {number[]} c - Upper-right corner.
 * @param {number[]} d - Upper-left corner.
 * @param {number[]} n - The surface's normal.
 * @param {number} k - The pattern code the stain material reads (a byte as 0..1).
 */
export function kitDecal(g, a, b, c, d, n, k) {
  // corners: lower left, lower right, upper right, upper left
  g.raw(a[0], a[1], a[2], n[0], n[1], n[2], 0, 1, k);
  g.raw(b[0], b[1], b[2], n[0], n[1], n[2], 1, 1, k);
  g.raw(c[0], c[1], c[2], n[0], n[1], n[2], 1, 0, k);
  g.raw(a[0], a[1], a[2], n[0], n[1], n[2], 0, 1, k);
  g.raw(c[0], c[1], c[2], n[0], n[1], n[2], 1, 0, k);
  g.raw(d[0], d[1], d[2], n[0], n[1], n[2], 0, 0, k);
}
function wallMark(kit, put, u, w, startY, endY, out, pattern) {
  kitDecal(
    kit.stain,
    put.point(u - w / 2, endY, out),
    put.point(u + w / 2, endY, out),
    put.point(u + w / 2, startY, out),
    put.point(u - w / 2, startY, out),
    put.normal,
    pattern,
  );
}
const streakSeed = seed => (((seed % 1) + 1) % 1) * 0.48;
/**
 * A stain run down a wall from a ledge (a sill, an eave): runoff hangs from yTop and fades h metres below it.
 * @param {object} kit - A house kit's kit.
 * @param {Function} put - The wall's face placer (`facePut`).
 * @param {object} options
 * @param {number} options.u - Metres along the face from its middle.
 * @param {number} options.top - Height of the ledge, in metres.
 * @param {number} options.width - Width of the stain, in metres.
 * @param {number} options.height - Its length down the wall, in metres.
 * @param {number} options.seed - Any number: its fraction picks the streaks' pattern.
 */
export function kitStain(kit, put, { u, top, width, height, seed }) {
  wallMark(kit, put, u, width, top, top - height, 0.014, streakSeed(seed));
}
/**
 * Soot risen up a wall from an opening: from yBot it climbs h metres.
 * @param {object} kit - A house kit's kit.
 * @param {Function} put - The wall's face placer.
 * @param {object} options
 * @param {number} options.u - Metres along the face from its middle.
 * @param {number} options.bottom - Height of the opening's head, in metres.
 * @param {number} options.width - Width, in metres.
 * @param {number} options.height - Height it climbs, in metres.
 * @param {number} options.seed - Any number: its fraction picks the pattern.
 * @param {number} [options.out=0] - Extra metres off the wall (for a wall thicker than its face).
 */
export function kitSoot(kit, put, { u, bottom, width, height, seed, out = 0 }) {
  wallMark(kit, put, u, width, bottom, bottom + height, out + 0.016, 0.5 + streakSeed(seed));
}

const WEAR = 1; // the pattern the stain material draws as a blotch
/**
 * A soft, ragged blotch on a wall, darkest in its middle and fading to nothing at its edges: the smoke-black a fire left over
 * an opening, where the streaks of {@link kitSoot} alone read too thin.
 * @param {object} kit - A house kit's kit.
 * @param {Function} put - The wall's face placer.
 * @param {object} options
 * @param {number} options.u - Metres along the face from its middle.
 * @param {number} options.bottom - Height of its foot, in metres.
 * @param {number} options.width - Width, in metres.
 * @param {number} options.height - Height, in metres.
 */
export function kitSmudge(kit, put, { u, bottom, width, height }) {
  wallMark(kit, put, u, width, bottom + height, bottom, 0.02, WEAR);
}
/**
 * Wear lying on the ground about the frame's origin, turned with it: a soft dark blotch where boots and wheels pass.
 * @param {object} kit - A house kit's kit.
 * @param {number} w - Metres across (x).
 * @param {number} d - Metres deep (z).
 * @param {number} [y=0.03] - Height over the ground, in metres.
 */
export function kitWear(kit, w, d, y = 0.03) {
  const x = w / 2,
    z = d / 2;
  kitDecal(kit.stain, [-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z], [0, 1, 0], WEAR);
}
const TILLED = 252 / 255; // the pattern the stain material draws as tilled earth (a colour byte, between soot's codes and wear's)
/**
 * Tilled earth over a bed: furrows down its length and clods.
 * @param {object} kit - A house kit's kit.
 * @param {number} x - Middle of the bed in the frame, metres.
 * @param {number} y - Its height, metres.
 * @param {number} z - Its middle, metres.
 * @param {number} len - Its length down x, metres.
 * @param {number} w - Its width across z, metres.
 */
export function kitTilled(kit, x, y, z, len, w) {
  const x0 = x - len / 2,
    x1 = x + len / 2,
    z0 = z - w / 2,
    z1 = z + w / 2;
  kitDecal(kit.stain, [x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], [0, 1, 0], TILLED);
}
