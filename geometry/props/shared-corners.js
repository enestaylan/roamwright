/**
 * Writes the faces of a shape into a builder with the corners they share kept once, so that light runs smoothly over an eased edge and a
 * board of many faces holds fewer corners than a plain box.
 *
 * ```js
 * writeSheet(into, [[0, 1, 0], [1, 1, 0], [1, 1, 0.1], [0, 1, 0.1]], [0, 1, 0], [0.4, 0.3, 0.2]); // seen from both sides
 * ```
 *
 * @level matter
 * @need a plank or a tile with softly lit edges and few corners
 * @module
 */

/**
 * Adds a sheet of four corners to those of a shape.
 *
 * @param {number[][]} corners The shape's corners so far, as `writeShared` takes them; `triangles` likewise.
 * @param {number[]} triangles
 * @param {number[][]} points `[x, y, z]` metres, one after another, counter-clockwise as they are seen.
 * @param {number[] | number[][]} normal The way it faces, or each corner's where it is one piece of a bent face.
 * @param {number | number[]} [tone=1] How bright it is, or its own colour.
 */
export function addSheet(corners, triangles, points, normal, tone = 1) {
  const first = corners.length;
  for (const [i, point] of points.entries()) corners.push([...point, ...(normal[0].length ? normal[i] : normal), tone]);
  triangles.push(first, first + 1, first + 2, first, first + 2, first + 3);
}

/**
 * Writes a shape's corners and the triangles between them. A builder that will be cut into cells (`pb`) or keeps its triangles `apart` takes no shared corners, and gets
 * each triangle's own.
 *
 * @param {import('../builder/builder.js').GB} builder The builder.
 * @param {number[][]} corners `[x, y, z, nx, ny, nz, tone]` each: where it is, which way it faces, and how bright its colour is; a linear
 *   colour in place of the brightness is that corner's own. An eighth is its tag (`tv`): how a cloth gives in the wind there.
 * @param {number[]} triangles Which corners, three to a triangle, counter-clockwise as it is seen.
 * @param {number[]} color Linear colour.
 */
export function writeShared(builder, corners, triangles, color) {
  const [red, green, blue] = color,
    own = builder.tv,
    write = ([x, y, z, nx, ny, nz, tone, tag = own]) => {
      builder.tv = tag;
      if (tone.length) builder.raw(x, y, z, nx, ny, nz, tone[0], tone[1], tone[2]);
      else builder.raw(x, y, z, nx, ny, nz, red * tone, green * tone, blue * tone);
    };
  if (builder.pb) builder.endPart(); // each shape is a part of its own: the cells of a town are cut between them
  if (builder.pb || builder.apart || !builder.triangles) for (const corner of triangles) write(corners[corner]);
  else {
    // a corner that only a hidden face had is not kept
    const first = builder.count / 3,
      kept = new Array(corners.length).fill(-1);
    let count = 0;
    for (const corner of triangles) kept[corner] = 0;
    for (const [i, corner] of corners.entries())
      if (!kept[i]) {
        kept[i] = count++;
        write(corner);
      }
    builder.triangles(
      first,
      triangles.map(corner => kept[corner]),
    );
  }
  if (builder.pb) builder.endPart();
  builder.tv = own;
}

/**
 * Writes what `write` draws with every corner that is wholly alike kept once: a smooth sheet looks as it did and holds a fifth as much.
 *
 * @param {import('../builder/builder.js').GB} builder The builder it goes into.
 * @param {(sheet: { raw: Function, tv: number }) => void} write Draws triangles with `raw(x, y, z, nx, ny, nz, r, g, b)`, as `creasedSheet` and
 *   `sampleSurface` do.
 */
export function weld(builder, write) {
  const corners = [],
    triangles = [],
    known = new Map();
  write({
    tv: builder.tv,
    raw(x, y, z, nx, ny, nz, r, g, b) {
      const key = x * 911.3 + y * 5237.7 + z * 27.1 + nx * 1.7 + ny * 0.31 + nz * 0.073 + r + g * 3.3 + b * 7.9,
        like = known.get(key),
        [px, py, pz, pnx, pny, pnz, [pr, pg, pb], tag] = corners[like] ?? NONE;
      if (tag === this.tv && px === x && py === y && pz === z && pnx === nx && pny === ny && pnz === nz && pr === r && pg === g && pb === b)
        return void triangles.push(like);
      known.set(key, corners.length);
      triangles.push(corners.length);
      corners.push([x, y, z, nx, ny, nz, [r, g, b], this.tv]);
    },
  });
  writeShared(builder, corners, triangles, WHITE);
}

const NONE = [NaN, 0, 0, 0, 0, 0, []],
  WHITE = [1, 1, 1];

/**
 * Writes a thin sheet between four corners that is seen from both its sides: a slat, a strip of cloth, the wall of a bin.
 *
 * @param {import('../builder/builder.js').GB} builder The builder.
 * @param {number[][]} corners Its four corners, `[x, y, z]` metres, counter-clockwise as one looks at its front.
 * @param {number[]} normal The way its front faces.
 * @param {number[]} color Linear colour.
 * @param {number} [tone=1] How bright its front is; its back is a little darker.
 */
export function writeSheet(builder, corners, [nx, ny, nz], color, tone = 1) {
  const both = [1, -1].flatMap(side => corners.map(point => [...point, nx * side, ny * side, nz * side, side > 0 ? tone : tone * 0.94]));
  writeShared(builder, both, [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6], color);
}
