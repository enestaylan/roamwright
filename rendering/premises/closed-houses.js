/**
 * Buildings that stand closed: only their outsides, out of the same plans as those one walks into (`createWalkInBuilding`), with a painted room behind
 * every window. Many of them are a few draws, for what lies near one another is one mesh.
 *
 * ```js
 * import { standClosedHouses } from 'roamwright/rendering/premises/closed-houses.js';
 * import { createWalkInKit } from 'roamwright/rendering/premises/walk-in-kit.js';
 *
 * const kit = createWalkInKit({ mirrored: skyTexture }),
 *   shed = {
 *     name: 'Shed',
 *     at: [30, -12],
 *     outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
 *     storeys: [{ height: 3.4, rooms: { name: 'store', doors: [{ at: [6, 8], wide: 1.8, barred: true }] } }],
 *   };
 * standClosedHouses({ plans: [shed], kit, parent: scene });
 * ```
 *
 * @level world
 * @need buildings of a plan's kind that nobody goes into: neighbours, a skyline of a campus, what is not told from within yet
 * @module
 */
import * as THREE from 'three';
import { releaseArray } from '../../geometry/meshes/geometry-view.js';
import { CLOSED_CELL, closedSquares } from '../../geometry/premises/closed-squares.js';
import { addHouses } from '../../motion/solids/house-solids.js';
import { cityMesh } from '../towns/city-mesh.js';

/**
 * Stands them.
 *
 * @param {object} o
 * @param {object[]} o.plans Each as `readBuilding` takes it, with a door to the open, which stays shut.
 * @param {ReturnType<import('./walk-in-kit.js').createWalkInKit>} o.kit Of it are `outside` and `painted` taken.
 * @param {THREE.Object3D} o.parent
 * @param {ReturnType<import('../../motion/solids/spaces.js').createSpaces>} [o.spaces] The walker's, to be told their walls and roofs.
 * @param {number} [o.cell=160] The side of the squares whose houses are one mesh, metres.
 * @param {ReturnType<import('../../geometry/premises/closed-squares.js').beginClosedHouses>} [o.begun] What the page's workers have begun to build of the same plans, in the same squares: the
 *   page then builds only what none of them could. All is made here, at once, unless given.
 * @returns {{ group: THREE.Group, houses: { name: string, points: number[][], y0: number, y1: number }[], ready: Promise<void>, dispose: () => void }} `houses` as `addHouses` takes them, their
 *   outlines in the world; `ready` once all stand.
 */
export function standClosedHouses({ plans, kit, parent, spaces = null, cell = CLOSED_CELL, begun = null }) {
  const group = new THREE.Group(),
    houses = [],
    takeAway = [];
  let isGone = false;
  parent.add(group);
  function stand(squares) {
    if (isGone) return;
    for (const { walls, panes, houses: own } of squares) {
      for (const [parts, material] of [
        [walls, kit.outside],
        [panes, kit.painted],
      ]) {
        if (!parts) continue;
        const mesh = cityMesh(parts, material),
          { attributes, index } = mesh.geometry;
        // they never change: the card alone holds them
        for (const each of [...Object.values(attributes), index]) each.onUpload(releaseArray);
        mesh.castShadow = parts === walls;
        mesh.matrixAutoUpdate = false;
        group.add(mesh);
      }
      houses.push(...own);
      if (spaces) takeAway.push(addHouses(spaces, own));
    }
  }
  let ready = Promise.resolve();
  if (begun)
    ready = Promise.all(
      begun.shares.map(async (work, share) =>
        stand((await work) ?? closedSquares(plans, { cell: begun.cell, share, of: begun.shares.length })),
      ),
    ).then(() => {});
  else stand(closedSquares(plans, { cell }));
  return {
    ...{ group, houses, ready },
    dispose() {
      isGone = true;
      for (const undo of takeAway) undo?.();
      for (const mesh of group.children) mesh.geometry.dispose();
      group.removeFromParent();
    },
  };
}
