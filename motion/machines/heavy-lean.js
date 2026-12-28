/**
 * Leans what is heavy about its foot or its edge, as a scene tells it: a tower that groans, sinks and hangs over before it falls, a slab that people heave
 * over against a wall. How fast it goes is the caller's: rows of a cue (`createSetMotion`), its own weight (`createTopple`, motion/physics/topple.js) or
 * the hands that push it.
 *
 * ```js
 * import { Group, Mesh, BoxGeometry, Vector3 } from 'three';
 * import { createEdgeTurn, createFootLean } from 'roamwright/motion/machines/heavy-lean.js';
 *
 * const tower = new Mesh(new BoxGeometry(4, 12, 4).translate(30, 6, 8)), // built where it stands
 *   lean = createFootLean(tower, { axis: new Vector3(0, 0, 1) });
 * lean(0.07, 0.3); // a little toward -x, its foot 0.3 m down
 * lean(0); // upright again
 *
 * const carried = new Group(), // what the scene moves
 *   slab = new Group(), // its far edge at its origin, the slab before it
 *   turn = createEdgeTurn(carried, slab, { half: 1.5 });
 * carried.position.z -= 0.75; // its middle is half-way to the edge
 * console.log(turn()); // 0.5: and it stands half over on that edge, which has not moved
 * ```
 *
 * @level part
 * @need a wall or a tower that leans before it falls, or a slab, a lid or a door that is heaved over on its edge
 * @module
 */
import { Matrix4, Vector3 } from 'three';
import { clamp } from '../../math/numbers/scalar.js';

/**
 * Leans a mesh that was built where it stands, not about its own origin.
 *
 * @param {import('three').Mesh} mesh It is posed by its matrix from the first lean on.
 * @param {object} options
 * @param {Vector3} options.axis The level line it leans about, of length 1, in the frame of its geometry: a lean over 0 turns it about that as the right hand's
 *   fingers curl.
 * @param {Vector3} [options.foot] A point of that line, the middle of its underside if not said.
 * @returns {(lean: number, sunk?: number) => void} Sets it so many radians over and so many metres down, counted from how it was built.
 */
export function createFootLean(mesh, { axis, foot }) {
  if (!foot) {
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const { min, max } = mesh.geometry.boundingBox;
    foot = new Vector3((min.x + max.x) / 2, min.y, (min.z + max.z) / 2);
  }
  mesh.updateMatrix();
  const built = mesh.matrix.clone(),
    toFoot = new Matrix4().makeTranslation(-foot.x, -foot.y, -foot.z),
    turned = new Matrix4();
  return (lean, sunk = 0) => {
    turned
      .makeRotationAxis(axis, lean)
      .setPosition(foot.x, foot.y - sunk, foot.z)
      .multiply(toFoot);
    mesh.matrixAutoUpdate = false;
    mesh.matrix.multiplyMatrices(built, turned);
    mesh.matrixWorldNeedsUpdate = true;
  };
}

/**
 * Turns a slab over on its far edge as its middle is moved toward that edge along -z, so that a scene has only to say where the middle goes and the edge
 * itself stays where it lies.
 *
 * @param {import('three').Object3D} carried What the scene moves; the slab lies as it was laid while `carried` stands where it is now, or at `from`.
 * @param {import('three').Object3D} slab A child of it, whose far edge is at its own origin, the slab reaching from there to +z.
 * @param {object} options
 * @param {number} options.half Metres from its middle to that edge.
 * @param {number} [options.from] Where its middle lies at first, the place of `carried` along z.
 * @param {number} [options.turns=1.6] Radians it has gone over when its middle is above the edge: a little over a quarter turn leans on the wall behind.
 * @param {number} [options.rises=0] How the ground runs under it, metres for a metre: up toward the far edge.
 * @param {number} [options.falls=0] And up toward +x.
 * @returns {() => number} Poses it as `carried` stands, and says how far over it is, 0 to 1. Call it in each frame it may move in.
 */
export function createEdgeTurn(carried, slab, { half, from = carried.position.z, turns = 1.6, rises = 0, falls = 0 }) {
  const [tip, roll] = [Math.atan(rises), Math.atan(falls)];
  let last = NaN,
    share = 0;
  return () => {
    if (carried.position.z === last) return share;
    last = carried.position.z;
    share = clamp((from - last) / half, 0, 1);
    slab.position.set(0, rises * half, from - last - half);
    slab.rotation.set(tip - turns * share, 0, roll, 'ZXY');
    return share;
  };
}
