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
import { cardOnly } from '../../geometry/rooms/card-only.js';
import { CLOSED_CELL, closedSquares } from '../../geometry/premises/closed-squares.js';
import { addHouses } from '../../motion/solids/house-solids.js';
import { createPrismField } from '../../motion/solids/prism-field.js';
import { cityMesh } from '../towns/city-mesh.js';
import { drawAround } from './drawn-around.js';

const REACH = 160, // metres from the house at which canopies, letters and lamps are built
  FORGET = 1.5; // a wider circle on the way out keeps a turn at the edge from rebuilding them

const FINE_SEEN = 110; // metres past a square of houses to which the bars of its windows and railings are drawn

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
 * @param {object} [o.list] The world's own kinds of things, for what stands around them. @param {number} [o.reach=160] Metres from a house at which that is built. Beyond one and a half times that distance it is released.
 * @returns {{ group: THREE.Group, houses: { name: string, points: number[][], y0: number, y1: number }[], ready: Promise<void>, update: (camera: THREE.Camera) => void, dispose: () => void }} `houses` as `addHouses` takes them, their
 *   outlines in the world; `ready` once all stand; `update`, once a frame, has built what is around the houses one comes near to.
 */
export function standClosedHouses({ plans, kit, parent, spaces = null, cell = CLOSED_CELL, begun = null, list, reach = REACH }) {
  const group = new THREE.Group(),
    houses = [],
    held = [],
    takeAway = [];
  let isGone = false;
  parent.add(group);
  function meshOf(parts, material, name) {
    const mesh = Object.assign(cityMesh(parts, material), { name });
    held.push(cardOnly(mesh.geometry, { isOwn: true }));
    return mesh;
  }
  function stand(squares) {
    if (isGone) return;
    for (const { walls, panes, fine, houses: own, steps } of squares) {
      for (const parts of fine) {
        const [x, y, z, r] = parts.sphere,
          mesh = meshOf(parts, kit.outside, 'bars of closed houses'),
          near = new THREE.LOD().addLevel(mesh).addLevel(new THREE.Object3D(), FINE_SEEN + r);
        mesh.castShadow = false;
        mesh.position.set(-x, -y, -z);
        near.position.set(x, y, z);
        group.add(near);
      }
      for (const [parts, material] of [
        [walls, kit.outside],
        [panes, kit.painted],
      ]) {
        if (!parts) continue;
        const mesh = meshOf(parts, material, parts === walls ? 'closed houses' : 'their panes');
        mesh.castShadow = parts === walls;
        mesh.matrixAutoUpdate = false;
        group.add(mesh);
      }
      houses.push(...own);
      if (!spaces) continue;
      takeAway.push(addHouses(spaces, own));
      if (!steps.length) continue;
      const field = createPrismField(steps);
      takeAway.push(spaces.addOverhead(field), spaces.solids.add(field));
    }
  }
  const beside = plans
    .filter(({ around, plain }) => around && !plain)
    .map(plan => {
      const { at = [0, 0], y = 0, turn = 0, outline } = plan,
        matrix = new THREE.Matrix4().makeRotationY(turn).setPosition(at[0], y, at[1]),
        middle = outline.reduce(([x, z], point) => [x + point[0] / outline.length, z + point[1] / outline.length], [0, 0]),
        where = new THREE.Vector3(middle[0], 0, middle[1]).applyMatrix4(matrix),
        round = Math.max(...outline.map(([x, z]) => Math.hypot(x - middle[0], z - middle[1])));
      return { bounds: new THREE.Sphere(where, round), plan, matrix, release: null };
    });
  const eye = new THREE.Vector3(),
    view = new THREE.Frustum(),
    projection = new THREE.Matrix4();
  function drawRound(building, around, matrix) {
    const undo = [],
      { y } = building,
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
        undo.push(spaces.addOverhead(prisms), spaces.solids.add(prisms));
      };
    group.add(drawn.group);
    hold(drawn.solids);
    drawn.stands(hold);
    return () => {
      drawn.dispose();
      for (const remove of undo) remove();
    };
  }
  let ready = Promise.resolve();
  if (begun)
    ready = Promise.all(
      begun.shares.map(async (work, share, all) => {
        stand((await work) ?? closedSquares(plans, { cell: begun.cell, share, of: all.length }));
        all[share] = null; // its arrays are the meshes' now
      }),
    ).then(() => {});
  else stand(closedSquares(plans, { cell }));
  return {
    ...{ group, houses, ready },
    update(camera) {
      if (isGone || !beside.length) return;
      eye.setFromMatrixPosition(camera.matrixWorld);
      view.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      // One new approach per frame. Work behind the visitor gets a turn once the view is ready.
      let next = null,
        least = Infinity;
      for (let i = 0; i < beside.length; i++) {
        const item = beside[i],
          distance = item.bounds.distanceToPoint(eye);
        if (item.release) {
          if (distance > reach * FORGET) {
            item.release();
            item.release = null;
          }
          continue;
        }
        if (distance > reach) continue;
        const cost = Math.max(0, distance) + (view.intersectsSphere(item.bounds) ? 0 : reach);
        if (cost < least) {
          least = cost;
          next = item;
        }
      }
      if (next) next.release = drawRound(readBuilding(next.plan), next.plan.around, next.matrix);
    },
    dispose() {
      isGone = true;
      for (const undo of takeAway) undo?.();
      for (const item of beside) item.release?.();
      beside.length = 0;
      for (const geometry of held) geometry.dispose();
      group.removeFromParent();
    },
  };
}
