/**
 * Shade trees of courtyards, gardens, estates and village greens: the caller's own grown trees, planted one by one where a builder
 * asked, each turned, stretched and tinted its own way.
 *
 * ```js
 * const cells = [];
 * const { buildShadeTrees } = createShadeTrees({ ground: groundAt, group: worldGroup, material: () => material, standColourDrift: () => [1, 1, 1], addCell: cell => cells.push(cell) });
 * const lime = { near: new THREE.ConeGeometry(0.4, 1), far: new THREE.ConeGeometry(0.4, 1, 5), impostor: null }; // a metre tall
 * buildShadeTrees([[0, 0, 7], [12, 4, 9]], [{ upTo: 20, scale: 1, models: [lime] }]); // x, z and how tall
 * ```
 *
 * @level part
 * @need single shade trees in courtyards, gardens and on a village green
 * @module
 */

import * as THREE from 'three';
import { TAU } from '../../math/numbers/scalar.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TRS } from '../../geometry/builder/primitives.js';
import { instancedTwin } from '../../geometry/builder/instances.js';

const CELL = 120; // metres: trees are drawn in squares of this size, so those off screen are skipped and far ones take their light version

/**
 * The shade trees bound to a world's ground, group and level of detail.
 * @param {object} options
 * @param {Function} options.ground - `ground(x, z)`: the ground's height in metres, for a tree planted without one.
 * @param {THREE.Object3D} options.group - Where the trees' meshes are added.
 * @param {Function} options.material - Returns the material every tree is drawn with, asked when the first are planted.
 * @param {Function} options.standColourDrift - The kit's stand drift (`createPlantTints`).
 * @param {Function} options.addCell - Takes each cell of trees, `{ mesh, lo, impostor, cx, cy, cz, r }`, for a level of detail.
 * @param {number} [options.cellSize=120] - The side of a square of trees, metres.
 * @returns {{buildShadeTrees: Function}} `buildShadeTrees(planted, kinds)`: stands the trees planted, `[x, z, size, y?]` each, and
 *   hands their cells to `addCell`. A tree is of the first of `kinds`, `{ upTo, scale, models }`, whose `upTo` its size does not
 *   pass; `scale` is what a size of 1 makes of the kind's models, `{ near, far, impostor }` each, dealt out among the trees.
 */
export function createShadeTrees({ ground, group, material, standColourDrift, addCell, cellSize = CELL }) {
  function buildShadeTrees(planted, kinds) {
    if (!planted.length) return;
    const drawn = material(),
      rng = mulberry32(7741),
      cells = new Map(),
      tint = new THREE.Color(),
      drift = [1, 1, 1];
    for (const [x, z, size, y] of planted) {
      const at = kinds.findIndex(kind => size <= kind.upTo),
        kind = kinds[at],
        form = Math.floor(rng() * kind.models.length),
        key = [Math.floor(x / cellSize), Math.floor(z / cellSize), at, form].join();
      if (!cells.has(key)) cells.set(key, { model: kind.models[form], trees: [] });
      const full = size * kind.scale;
      cells.get(key).trees.push([x, z, full, y ?? ground(x, z), rng() * TAU, 0.9 + 0.25 * rng(), rng(), 0.92 + 0.16 * rng()]);
    }
    for (const { model, trees } of cells.values()) {
      const near = new THREE.InstancedMesh(model.near, drawn, trees.length);
      trees.forEach(([x, z, size, y, turn, tall, light, warm], i) => {
        standColourDrift(x, z, light, drift);
        near.setMatrixAt(i, TRS(x, y - 0.1, z, size, size * tall, size, turn));
        near.setColorAt(i, tint.setRGB(drift[0] * (0.94 + warm * 0.06), drift[1], drift[2] * 0.93));
      });
      near.computeBoundingSphere();
      if (near.geometry.boundingBox || near.geometry.attributes?.position?.array) near.computeBoundingBox();
      const far = instancedTwin(model.far, drawn, near);
      far.visible = false;
      for (const mesh of [near, far]) {
        mesh.castShadow = mesh === near;
        mesh.receiveShadow = true;
        mesh.matrixAutoUpdate = false;
        group.add(mesh);
      }
      const { center, radius } = near.boundingSphere;
      addCell({ mesh: near, lo: far, impostor: model.impostor, cx: center.x, cy: center.y, cz: center.z, r: radius });
    }
  }
  return { buildShadeTrees };
}

/**
 * The kinds `buildShadeTrees` takes, from a wood's own shapes: each kind by which of the wood's forms it is.
 *
 * @param {{ form: number, upTo: number, scale: number }[]} kinds Each: its form, up to what size a tree is one of these, and what a size of 1 is over it.
 * @param {{ near: object[][], far: object[][], impostor: object[][] }} shapes The wood's models, by form and variant.
 * @returns {object[]}
 */
export const kindsOfForms = (kinds, { near, far, impostor }) =>
  kinds.map(({ form, ...kind }) => ({
    ...kind,
    models: near[form].map((model, i) => ({ near: model, far: far[form][i], impostor: impostor[form][i] })),
  }));
