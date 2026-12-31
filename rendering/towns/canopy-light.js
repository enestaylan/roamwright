/**
 * The daylight reaching paving through the gaps between crowns. The sun casts its own moving shadows. The smaller share of sky
 * overhead goes into the ground's existing sky channel once, while the land tiles are still on the CPU.
 *
 * ```js
 * import { CityFaces, SURFACE } from 'roamwright/geometry/builder/city-surface.js';
 * import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';
 * import { shadePaving } from 'roamwright/rendering/towns/canopy-light.js';
 *
 * const faces = new CityFaces();
 * faces.use(SURFACE.setts, [0.32, 0.33, 0.34]);
 * faces.ground([[2,0,8], [4,0,8], [2,0,6], [4,0,6]], [[0,0], [2,0], [0,2], [2,2]]);
 * const tile = cityMesh(faces);
 * const trees = new Float32Array([3, 0, 7, 1, 0.5]); // one tree at 3,7
 * shadePaving([tile], { trees, crowns: [{ foot: 3, top: 10, reach: 4 }] });
 * ```
 *
 * @level place
 * @need the difference between a paved walk under avenues of trees and a square under a single tree
 * @module
 */
import { SURFACE, SURFACES } from '../../geometry/builder/city-surface.js';
import { cellKey } from '../../math/plane/cell-key.js';
import { TREE_NUMBERS } from '../../geometry/maps/map-woods.js';

const PAVING = [SURFACE.setts, SURFACE.flags, SURFACE.granite, SURFACE.precast, SURFACE.concrete, SURFACE.stone];

// Approximate a crown by the sphere of its leafy spread. Its projected area in the sky falls as distance squared,
// and a horizontal surface sees that area foreshortened by the cosine. Fade out grazing light at the edge of the search.
function skyBelow(trees, crowns, opacity) {
  const cells = new Map(),
    cell = x => Math.floor(x / 12);
  for (let i = 0; i < trees.length; i += TREE_NUMBERS) {
    const crown = crowns[Math.min(crowns.length - 1, Math.floor(trees[i + 4] * crowns.length))];
    if (!crown) continue;
    const scale = trees[i + 3],
      height = (scale * (crown.foot + crown.top)) / 2,
      radius = scale * (crown.reach + (crown.size ? (crown.size[0] + crown.size[1]) / 4 : 0));
    if (!(height > 0 && radius > 0)) continue;
    // File each tree once per square it reaches, so a paved corner asks only its own square.
    const x = trees[i],
      z = trees[i + 2],
      extent = height * 2,
      tree = { x, z, height, area: radius * radius };
    for (let u = cell(x - extent); u <= cell(x + extent); u++)
      for (let v = cell(z - extent); v <= cell(z + extent); v++) {
        const key = cellKey(u, v),
          near = cells.get(key);
        if (near) near.push(tree);
        else cells.set(key, [tree]);
      }
  }
  return (x, z) => {
    const near = cells.get(cellKey(cell(x), cell(z)));
    if (!near) return 1;
    let open = 1,
      largest = 0,
      sum = 0;
    for (const tree of near) {
      const d2 = (x - tree.x) ** 2 + (z - tree.z) ** 2,
        h2 = tree.height ** 2;
      if (d2 < 4 * h2) {
        const r2 = d2 + h2,
          projected = (tree.area / r2) * (tree.height / Math.sqrt(r2));
        const hidden = opacity * Math.min(1, projected) * Math.min(1, (4 - d2 / h2) / 3);
        open *= 1 - hidden;
        sum += hidden;
        largest = Math.max(largest, hidden);
      }
    }
    // In the open, sunlit surroundings return much of the light lost to the nearest crown. Fade that
    // allowance away as neighbouring crowns intercept a quarter of the sky around it.
    const sides = Math.max(0, 1 - 4 * (sum - largest));
    return open + (1 - open) * 0.7 * sides;
  };
}

/**
 * Call once on laid ground before its first draw. Trees and tile vertices share the same x,z frame.
 * @param {Iterable<import('three').Object3D> | { eachTile: Function }} tiles A world's `land` (`createLaidLand`), whose tiles may still be coming, or meshes.
 * @param {object} options
 * @param {ArrayLike<number>} options.trees Rows as for standPlaceTrees, five numbers per tree.
 * @param {Array<{foot:number, top:number, reach:number, size?:number[]} | undefined>} options.crowns Tree crowns in drawing order, metres before scaling. Leave open forms undefined.
 * @param {number} [options.opacity=0.85] Fraction of the projected sky intercepted by leaves, 0 to 1.
 * @param {number[]} [options.surfaces] Surface numbers to receive the shade, by default the hard paving of walks and squares.
 */
export function shadePaving(tiles, { trees, crowns, opacity = 0.85, surfaces = PAVING }) {
  if (!trees.length || !opacity) return;
  const sky = skyBelow(trees, crowns, opacity);
  function shade({ geometry }) {
    const { position, aKind: kind } = geometry?.attributes ?? {};
    if (!kind) return;
    for (let i = 0; i < kind.count; i++) {
      if (!surfaces.includes(kind.getX(i) % SURFACES)) continue;
      kind.setW(i, Math.round(kind.getW(i) * sky(position.getX(i), position.getZ(i))));
    }
  }
  if (tiles.eachTile) tiles.eachTile(shade);
  else for (const tile of tiles) shade(tile);
}
