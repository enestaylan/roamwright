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
import { readBuilding } from '../../geometry/premises/building-plan.js';
import { CLOSED_CELL, closedSquares } from '../../geometry/premises/closed-squares.js';
import { createPrismField } from '../../motion/solids/prism-field.js';
import { addHouses } from '../../motion/solids/house-solids.js';
import { cityMesh } from '../towns/city-mesh.js';
import { drawAround } from './drawn-around.js';

const REACH = 160; // metres from a house at which the canopies, letters and lamps around it are built, and stay

/**
 * Stands them.
 *
 * @param {object} o
 * @param {object[]} o.plans Each as `readBuilding` takes it, with a door to the open, which stays shut. What one tells as `around` stands before it, as before a house one walks into; its steps, ramps and
 *   paving are laid with the ground (`groundAround`).
 * @param {ReturnType<import('./walk-in-kit.js').createWalkInKit>} o.kit Of it are `outside` and `painted` taken.
 * @param {THREE.Object3D} o.parent
 * @param {ReturnType<import('../../motion/solids/spaces.js').createSpaces>} [o.spaces] The walker's, to be told their walls and roofs.
 * @param {number} [o.cell=160] The side of the squares whose houses are one mesh, metres.
 * @param {ReturnType<import('../../geometry/premises/closed-squares.js').beginClosedHouses>} [o.begun] What the page's workers have begun to build of the same plans, in the same squares: the
 *   page then builds only what none of them could. All is made here, at once, unless given.
 * @param {object} [o.list] The world's own kinds of things, for what stands around them. @param {number} [o.reach=160] Metres from a house at which that is built.
 * @returns {{ group: THREE.Group, houses: { name: string, points: number[][], y0: number, y1: number }[], ready: Promise<void>, update: (camera: THREE.Camera) => void, dispose: () => void }} `houses` as `addHouses` takes them, their
 *   outlines in the world; `ready` once all stand; `update`, once a frame, has built what is around the houses one comes near to.
 */
export function standClosedHouses({ plans, kit, parent, spaces = null, cell = CLOSED_CELL, begun = null, list, reach = REACH }) {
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
        const mesh = cityMesh(parts, material);
        mesh.castShadow = parts === walls;
        mesh.matrixAutoUpdate = false;
        group.add(mesh);
      }
      houses.push(...own);
      if (spaces) takeAway.push(addHouses(spaces, own));
    }
  }
  const beside = plans
    .filter(({ around, plain }) => around && !plain)
    .map(plan => {
      const building = readBuilding(plan),
        { at, y, turn, outline } = building,
        matrix = new THREE.Matrix4().makeRotationY(turn).setPosition(at[0], y, at[1]),
        middle = outline.reduce(([x, z], point) => [x + point[0] / outline.length, z + point[1] / outline.length], [0, 0]),
        where = new THREE.Vector3(middle[0], 0, middle[1]).applyMatrix4(matrix),
        round = Math.max(...outline.map(([x, z]) => Math.hypot(x - middle[0], z - middle[1])));
      return { where, round, begin: () => drawRound(building, plan.around, matrix) };
    });
  const drawnRound = [];
  function drawRound(building, around, matrix) {
    const { y } = building,
      drawn = drawAround({ building, around, kit, matrix, list, yieldFrame: kit.turns?.join() }),
      corner = new THREE.Vector3(),
      hold = solids => {
        if (!spaces || !solids.length) return;
        const prisms = createPrismField(
          solids.map(({ points, y0, y1, ...more }) => ({
            ...more,
            points: points.map(([x, z]) => (corner.set(x, 0, z).applyMatrix4(matrix), [corner.x, corner.z])),
            ...{ y0: y0 + y, y1: y1 + y },
          })),
        );
        takeAway.push(spaces.addOverhead(prisms), spaces.solids.add(prisms));
      };
    drawnRound.push(drawn);
    group.add(drawn.group);
    hold(drawn.solids);
    drawn.stands(hold);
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
    update({ matrixWorld: { elements } }) {
      for (let i = beside.length; i--; ) {
        const { where, round, begin } = beside[i];
        if (Math.hypot(where.x - elements[12], where.y - elements[13], where.z - elements[14]) - round > reach) continue;
        beside.splice(i, 1);
        begin();
        return; // one a frame
      }
    },
    dispose() {
      isGone = true;
      for (const undo of takeAway) undo?.();
      for (const drawn of drawnRound) drawn.dispose();
      for (const mesh of group.children) mesh.geometry.dispose();
      group.removeFromParent();
    },
  };
}
