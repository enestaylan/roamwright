/**
 * Loads dragged over the ground on chains behind whatever pulls them: a log behind a horse, a sledge's stones, a carcass, a boat's anchor. Each lies on its own underside, rocks
 * from side to side with the way it has come, and stands on the ground under it, however that slopes.
 *
 * ```js
 * import * as THREE from 'three';
 * import { createDraggedLoads } from 'roamwright/rendering/props/dragged-loads.js';
 *
 * const horse = new THREE.Group(),
 *   log = new THREE.CylinderGeometry(0.2, 0.25, 2, 10).rotateX(Math.PI / 2),
 *   drawn = createDraggedLoads({ parent: horse, geometry: log, material: new THREE.MeshStandardMaterial({ color: 0x5a4632 }), many: 1, hitch: [0.3, 1, -0.6] });
 * // each frame, once the horse stands where it is going
 * drawn.drag(horse.position.x, horse.position.z, (x, z) => 0);
 * ```
 *
 * Metres in the puller's own frame, which faces +z.
 *
 * @level whole
 * @need something dragged on a chain behind a horse, a cart or a person
 * @module
 */
import * as THREE from 'three';
import { TAU } from '../../math/numbers/scalar.js';
import { createHangingChain } from './hanging-chain.js';

const LEAP = 4, // metres in a frame that nobody walks: whoever was set down elsewhere has dragged nothing there
  LEAST = 0.24, // metres to a radian of rocking, at least
  APART = 1.3, // radians from one load's rocking to the next one's
  LOOKED = 24; // rolls to either side that the underside is worked out for

/**
 * The points a load can lie on as it rocks, looked at from behind.
 * @param {THREE.BufferGeometry} geometry About its middle.
 * @param {number} rock How far it rolls to either side, radians.
 * @returns {number[][]} `[x, y]` of each, from one side to the other.
 */
export function undersideOf(geometry, rock) {
  const { position } = geometry.attributes,
    points = [];
  for (let k = -LOOKED; k <= LOOKED; k++) {
    const roll = (rock * k) / LOOKED,
      [sin, cos] = [Math.sin(roll), Math.cos(roll)];
    let lowest = -Infinity,
      at = 0;
    for (let i = 0; i < position.count; i++) {
      const down = -position.getX(i) * sin - position.getY(i) * cos;
      if (down > lowest) [lowest, at] = [down, i];
    }
    const point = [position.getX(at), position.getY(at)],
      last = points.at(-1);
    if (!last || last[0] !== point[0] || last[1] !== point[1]) points.push(point);
  }
  return points;
}

/**
 * @typedef {object} DraggedLoads
 * @property {THREE.Mesh[]} loads
 * @property {(x: number, z: number, groundAt: (x: number, z: number) => number) => void} drag Moves them once the puller stands at `x`, `z` in the world this frame. It makes
 *   nothing new.
 * @property {() => void} dispose Takes them and their chains away. The material stays its owner's.
 */

/**
 * Makes them.
 *
 * @param {object} options
 * @param {THREE.Object3D} options.parent Whatever pulls them.
 * @param {THREE.BufferGeometry} options.geometry One load, facing +z; it is moved to lie about its middle.
 * @param {THREE.Material} options.material
 * @param {number} [options.many=2] How many there are, on either side in turn.
 * @param {number} [options.aside=0] How far to its side each lies.
 * @param {number} [options.behind=2.5] How far behind the first is.
 * @param {number} [options.trail=0] And each next one behind that.
 * @param {number} [options.sway=0.1] How far one slides outward as it rolls.
 * @param {number} [options.turn=0] How far its front is turned out to its side, radians.
 * @param {number} [options.rock=0.6] How far it rolls to either side, radians.
 * @param {number[]} [options.hitch] Where the chain is fastened on the puller, on the right.
 * @param {number[]} [options.held] Where it is fastened on the load: shares of half its breadth, height and length.
 * @param {object} [options.chain] As `createHangingChain` takes it: `links`, `sag`, `material` …
 * @returns {DraggedLoads}
 */
export function createDraggedLoads({
  parent,
  geometry,
  material,
  many = 2,
  aside = 0,
  behind = 2.5,
  trail = 0,
  sway = 0.1,
  turn = 0,
  rock = 0.6,
  hitch = [0.4, 1, -0.6],
  held = [0, 0, 1],
  chain: links = {},
}) {
  geometry.computeBoundingBox();
  const middle = geometry.boundingBox.getCenter(new THREE.Vector3()),
    half = geometry.boundingBox.getSize(new THREE.Vector3()).multiplyScalar(0.5);
  geometry.translate(-middle.x, -middle.y, -middle.z);
  const contacts = undersideOf(geometry, rock),
    loads = Array.from({ length: many }, () => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    }),
    chain = createHangingChain({ links: 32, sag: [0.07, 0.26, 0.025], ...links, parent, spans: many }),
    point = new THREE.Vector3(),
    perRadian = Math.max(2 * half.y, LEAST);
  let phase = 0,
    [lastX, lastZ] = [null, 0];
  function lay(load, i, scale, groundAt) {
    const side = i % 2 ? 1 : -1,
      roll = side * rock * Math.sin(phase + i * APART),
      [sin, cos] = [Math.sin(roll), Math.cos(roll)];
    load.rotation.set(0, side * turn, roll, 'YXZ');
    load.position.set(side * (aside + sway * sin), 0, -behind - i * trail);
    point.copy(load.position);
    parent.localToWorld(point);
    let lift = 0;
    for (const [x, y] of contacts) lift = Math.max(lift, -x * sin - y * cos);
    point.y = groundAt(point.x, point.z) + scale * lift;
    parent.worldToLocal(point);
    load.position.copy(point);
    chain.from.set(side * hitch[0], hitch[1], hitch[2]);
    chain.to
      .set(side * half.x * held[0], half.y * held[1], half.z * held[2])
      .applyEuler(load.rotation)
      .add(load.position);
    chain.addSpan();
  }
  return {
    loads,
    drag(x, z, groundAt) {
      const come = lastX === null ? 0 : Math.hypot(x - lastX, z - lastZ);
      [lastX, lastZ] = [x, z];
      if (come < LEAP) phase = (phase + come / perRadian) % TAU;
      parent.updateWorldMatrix(true, false);
      const scale = point.setFromMatrixColumn(parent.matrixWorld, 1).length();
      chain.begin();
      for (let i = 0; i < many; i++) lay(loads[i], i, scale, groundAt);
      chain.finish();
    },
    dispose() {
      for (const load of loads) load.removeFromParent();
      geometry.dispose();
      chain.dispose();
    },
  };
}
