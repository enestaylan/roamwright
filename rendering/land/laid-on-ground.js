/**
 * Things that lie on the ground wherever they are shown, for a film or a play that puts them down where the land has none: beds of rock,
 * rubble or ash whose every vertex follows the ground, and stones each set at the ground's height under it.
 *
 * ```js
 * import { mulberry32 } from 'roamwright/math/numbers/random.js';
 * import { groundBed } from 'roamwright/geometry/land/ground-bed.js';
 * import { layOnGround } from 'roamwright/rendering/land/laid-on-ground.js';
 *
 * const ash = groundBed({ rings: 5, sides: 20, reach: [3, 3], random: mulberry32(2), rise: () => 0.03, tint: () => [0.1, 0.1, 0.1] }),
 *   prop = layOnGround([ash], { material, groundAt });
 * prop.position.set(12, groundAt(12, 4), 4);
 * prop.userData.tick();
 * ```
 *
 * What is built anew wherever it is shown, for it depends on the lie of the ground there, is `laidWhereShown`; a list of things each set on the
 * ground under it, `thingsOnGround` of `rendering/land/things-on-ground.js`.
 *
 * @level part
 * @need a patch of rock, rubble or ash, or a few boulders, put down on any ground for as long as they are shown
 * @module
 */
import * as THREE from 'three';

/**
 * Has `lay(x, y, z)` run when `group` has been moved since the last tick.
 *
 * @param {THREE.Object3D} group
 * @param {(x: number, y: number, z: number) => void} lay Told where it now stands.
 * @returns {THREE.Object3D} The group, with its `userData.tick`.
 */
export function whenMoved(group, lay) {
  const at = new THREE.Vector3(NaN, NaN, NaN);
  group.userData.tick = () => {
    if (group.position.equals(at)) return;
    at.copy(group.position);
    lay(at.x, at.y, at.z);
  };
  return group;
}

/** Several beds in one: their arrays one after another. */
function joined(beds) {
  const total = key => beds.reduce((sum, bed) => sum + bed[key].length, 0),
    all = { position: new Float32Array(total('position')), color: new Float32Array(total('color')), rise: new Float32Array(total('rise')) },
    index = [];
  let from = 0;
  for (const bed of beds) {
    for (const key of ['position', 'color']) all[key].set(bed[key], from * 3);
    all.rise.set(bed.rise, from);
    for (const vertex of bed.index) index.push(vertex + from);
    from += bed.rise.length;
  }
  return { ...all, index };
}

/**
 * A mesh laid on the ground: `userData.tick`, to be called while it is shown, sets each vertex over the ground under it whenever the prop
 * has been moved.
 *
 * @param {import('../../geometry/land/ground-bed.js').Bed[]} beds - What it is made of (`groundBed`, `strewShards`).
 * @param {object} options
 * @param {THREE.Material} options.material
 * @param {(x: number, z: number) => number} options.groundAt - The ground's height, metres.
 * @param {{ share: Float32Array, colorAt: (x: number, z: number, out: number[]) => void, gain?: number, hue?: number }} [options.fade] - Lets it run
 *   out into the ground instead of ending on it in a line: how far each vertex takes the ground's own colour (0 none of it), what writes
 *   that colour (linear RGB), and what makes it come out in this material as the ground is drawn: `gain` times as bright, `hue` times as
 *   strong a colour.
 * @returns {THREE.Group}
 */
export function layOnGround(beds, { material, groundAt, fade }) {
  const { position, color, rise, index } = joined(beds),
    geometry = new THREE.BufferGeometry(),
    group = new THREE.Group(),
    mesh = new THREE.Mesh(geometry, material),
    own = fade && color.slice(),
    under = [0, 0, 0];
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
  geometry.setIndex(index);
  mesh.receiveShadow = true;
  group.add(mesh);

  function takeGroundColor(x, z) {
    const { share, colorAt, gain = 1, hue = 1 } = fade;
    for (let v = 0; v < share.length; v++) {
      if (!(share[v] > 0)) continue;
      colorAt(x + position[v * 3], z + position[v * 3 + 2], under);
      const grey = (under[0] + under[1] + under[2]) / 3;
      for (let i = v * 3, c = 0; c < 3; i++, c++) color[i] = own[i] + ((grey + (under[c] - grey) * hue) * gain - own[i]) * share[v];
    }
    geometry.attributes.color.needsUpdate = true;
  }

  return whenMoved(group, (x, y, z) => {
    for (let v = 0; v < rise.length; v++) position[v * 3 + 1] = groundAt(x + position[v * 3], z + position[v * 3 + 2]) - y + rise[v];
    if (fade) takeGroundColor(x, z);
    geometry.attributes.position.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
  });
}

/**
 * Keeps `things`, children of `group`, at the ground's height each under itself, by the group's `userData.tick`.
 *
 * @param {THREE.Object3D} group
 * @param {THREE.Object3D[]} things
 * @param {(x: number, z: number) => number} groundAt - The ground's height, metres.
 * @returns {THREE.Object3D} The group.
 */
export function keepOnGround(group, things, groundAt) {
  return whenMoved(group, (x, y, z) => {
    for (const { position } of things) position.y = groundAt(x + position.x, z + position.z) - y;
  });
}

/**
 * What is laid out anew wherever it is shown: a camp, the dead under a cliff, a herd at rest, each at the height of the ground there.
 *
 * @param {THREE.Group} group
 * @param {(ground: (x: number, z: number) => number, group: THREE.Group) => { update?: () => void, dispose?: () => void } | void} lay Puts it into the
 *   empty group: `ground` gives the ground's height over the group's own at a place of the group. What it returns is updated each tick, and disposed of before
 *   it is laid again.
 * @param {(x: number, z: number) => number} groundAt The ground's height, metres.
 * @param {() => string} [land] The name of the land it is shown in: it is laid anew in another.
 * @returns {THREE.Group} The group, with its `userData.tick`.
 */
export function laidWhereShown(group, lay, groundAt, land = () => '') {
  let place = null,
    laid = null;
  group.userData.tick = () => {
    const { x, y, z } = group.position,
      here = `${land()}:${x}:${y}:${z}`;
    if (place !== here) {
      place = here;
      laid?.dispose?.();
      group.clear();
      laid = lay((dx, dz) => groundAt(x + dx, z + dz) - y, group);
    } else laid?.update?.();
  };
  return group;
}
