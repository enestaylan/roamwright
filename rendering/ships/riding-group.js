/**
 * What stands aboard something that rides and goes with it: the great bow on a fore deck, casks, a lookout's basket. Built in the frame of the
 * ship, in a group that takes her matrix each frame, instead of being moved piece by piece.
 *
 * ```js
 * import { Group, Matrix4 } from 'three';
 * import { createRidingGroup } from 'roamwright/rendering/ships/riding-group.js';
 *
 * const matrix = new Matrix4();
 * const { group, ride } = createRidingGroup(scene, matrix, 'The Gull rigging'); // `matrix` is where she rides
 * group.add(new Group());
 * ride(); // each frame, after her matrix was set
 * ```
 *
 * @level part
 * @need things of my own standing on a ship, a cart or a lift that ride with it
 * @module
 */
import { Group } from 'three';

/**
 * @param {import('three').Object3D} parent What it is drawn in, whose metres the matrix is told in.
 * @param {import('three').Matrix4} matrix Where it is, kept by whoever moves it; the group holds the very same one.
 * @param {string} [name=''] The group's.
 * @returns {{ group: Group, ride: () => void }} The group to fill, and what says that the matrix is another.
 */
export function createRidingGroup(parent, matrix, name = '') {
  const group = new Group();
  group.name = name;
  group.matrixAutoUpdate = false;
  group.matrix = matrix;
  parent.add(group);
  return {
    group,
    ride() {
      group.matrixWorldNeedsUpdate = true;
    },
  };
}
