/**
 * The corners of a surface's faces, each once: where faces of one stuff lie side by side they meet in the same corners, and the card then holds, and moves, less than half of them. What is drawn is the
 * same to the last bit, for only corners that are alike in everything are taken as one.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { sharedCorners } from 'roamwright/geometry/builder/shared-corners.js';
 * import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';
 *
 * const faces = new CityFaces(); // … with what is built into it
 * scene.add(cityMesh(sharedCorners(faces.parts()), material));
 * ```
 *
 * @level matter
 * @need a wide surface of many small faces that weighs less on the card
 * @module
 */
import { quadIndices } from '../meshes/quad-parts.js';

const PER = { position: 3, normal: 1, paint: 1, along: 2, kind: 1 }; // words of four bytes to a corner

/**
 * For a worker: it takes a moment for each thousand faces.
 *
 * @param {ReturnType<import('./city-surface.js').CityFaces['parts']>} parts The faces, four corners to each.
 * @returns {object} The same with every corner once and an `index`, as `cityMesh` takes it; `faces` counts what it did.
 */
export function sharedCorners(parts) {
  const corners = parts.faces * 4,
    size = 2 ** Math.ceil(Math.log2(corners * 1.5 + 1)),
    table = new Int32Array(size).fill(-1), // which corner lies where
    from = new Int32Array(corners), // of each kept corner, which it was
    one = new Int32Array(corners), // of each corner, which kept one it is
    words = Object.entries(PER).map(([name, wide]) => {
      const { buffer, byteOffset } = parts[name];
      return { name, wide, given: new Int32Array(buffer, byteOffset, corners * wide) };
    });
  const isSame = (a, b) =>
    words.every(({ wide, given }) => {
      for (let i = 0; i < wide; i++) if (given[a * wide + i] !== given[b * wide + i]) return false;
      return true;
    });
  let kept = 0;
  for (let corner = 0; corner < corners; corner++) {
    let hash = 0;
    for (const { wide, given } of words)
      for (let i = 0; i < wide; i++) hash = Math.imul(hash ^ given[corner * wide + i], 0x9e3779b1) ^ (hash >>> 15);
    let slot = (hash ^ (hash >>> 16)) & (size - 1);
    while (table[slot] >= 0 && !isSame(from[table[slot]], corner)) slot = (slot + 1) & (size - 1);
    if (table[slot] < 0) {
      table[slot] = kept;
      from[kept++] = corner;
    }
    one[corner] = table[slot];
  }
  const index = new (kept > 65535 ? Uint32Array : Uint16Array)(quadIndices(parts.faces).map(corner => one[corner]));
  const shared = { ...parts, index };
  for (const { name, wide, given } of words) {
    const to = new Int32Array(kept * wide);
    for (let corner = 0; corner < kept; corner++) for (let i = 0; i < wide; i++) to[corner * wide + i] = given[from[corner] * wide + i];
    shared[name] = new parts[name].constructor(to.buffer);
  }
  return shared;
}
