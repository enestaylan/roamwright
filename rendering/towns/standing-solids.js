/**
 * What nobody flies into in the spaces of a world: its great rocks and its buildings, each kept in the registry of solids
 * (`motion/solids/keep-out.js`) for as long as its space stands. A rock is taken as filled, by distances baked from its mesh
 * (`motion/solids/solid-field.js`); a building stops a flyer with its own drawn faces (`motion/solids/solid-shell.js`), so its doors, gates and courts are
 * open. Walkers have their own walls and floors on all of them.
 *
 * ```js
 * import * as THREE from 'three';
 * import { createKeepOut } from 'roamwright/motion/solids/keep-out.js';
 * import { createStandingSolids, markSolid } from 'roamwright/rendering/towns/standing-solids.js';
 *
 * const wall = markSolid(new THREE.Mesh(geometry, material));
 * scene.add(wall);
 * const { keepOutOfMarked, release } = createStandingSolids({ solids: createKeepOut(), isIn: space => space === 'vale' });
 * keepOutOfMarked('vale', scene);
 * release('vale'); // when its space goes
 * ```
 *
 * @level place
 * @need rocks and buildings that nobody flies into, for as long as their space stands
 * @module
 */
import { bakeSolidField, createSolidField } from '../../motion/solids/solid-field.js';
import { bakeSolidShell, createSolidShell } from '../../motion/solids/solid-shell.js';
import { standsInScene } from '../gpu/stands.js';

const CELL = 3; // metres between two points of a rock's baked distances

/**
 * A mesh's corners as they stand in the world, and which three make a face.
 * @param {THREE.Mesh} mesh
 * @returns {{ position: Float32Array, index: Uint16Array | Uint32Array | null }}
 */
export function facesInWorld(mesh) {
  mesh.updateWorldMatrix(true, false);
  const { attributes, index } = mesh.geometry,
    from = attributes.position,
    toWorld = mesh.matrixWorld.elements,
    position = new Float32Array(from.count * 3);
  for (let i = 0; i < from.count; i++) {
    const x = from.getX(i),
      y = from.getY(i),
      z = from.getZ(i);
    for (let axis = 0; axis < 3; axis++)
      position[i * 3 + axis] = toWorld[axis] * x + toWorld[4 + axis] * y + toWorld[8 + axis] * z + toWorld[12 + axis];
  }
  return { position, index: index && index.array.slice(0, index.count) };
}

/**
 * Marks a mesh whose faces stop who flies (walls and roofs, a heap of stone or earth) for `keepOutOfMarked`.
 * @param {THREE.Mesh} mesh With the stones among it, where they are drawn apart (`geometry/stones/loose-stones.js`).
 * @returns {THREE.Mesh} The same.
 */
export function markSolid(mesh) {
  for (const one of [mesh, ...mesh.children]) one.userData.solid = true;
  return mesh;
}

/**
 * @param {object} options
 * @param {{ add: (solid: object) => () => void }} options.solids The registry, by `createKeepOut`.
 * @param {(space: string) => boolean} options.isIn Whether the visitor is in a space.
 * @param {(job: 'rock' | 'building', input: object, here: () => any) => Promise<any>} [options.bake] Bakes on a worker, by `bakeSolidField` or
 *   `bakeSolidShell`, or by calling `here`; here unless given.
 * @returns {object} `stand(space, solid, shown)` keeps flyers of a space out of one solid while `shown` says it is there. `keepOutOfRock(space,
 *   mesh, shown)`: out of the rock a mesh is, filled down to its foot. `keepOutOfBuildings(space, meshes, holder)`: out of walls and roofs, given
 *   as `facesInWorld` gives them, while what they are drawn in is shown. `keepOutOfMarked(space, group)`: out of all that is marked in a group.
 *   These three are called as the meshes are made and stand where they will stay, before the card takes their arrays, and promise when
 *   they stop anyone. `release(space)` takes a space's solids away.
 */
export function createStandingSolids({ solids, isIn, bake = async (_job, _input, here) => here() }) {
  const standing = new Map(); // a space's id: what takes its solids away again, while it stands
  const heldBy = space => standing.get(space) ?? standing.set(space, []).get(space);

  function stand(space, solid, shown = () => true) {
    heldBy(space).push(solids.add({ ...solid, flightOnly: true, active: () => isIn(space) && shown() }));
  }

  async function keepOutOfRock(space, mesh, shown) {
    const input = { ...facesInWorld(mesh), cell: CELL, openBelow: true },
      held = heldBy(space),
      field = await bake('rock', input, () => bakeSolidField(input));
    if (standing.get(space) === held) stand(space, createSolidField(field), shown); // it may be gone by now
  }

  async function keepOutOfBuildings(space, meshes, holder) {
    const input = { meshes: meshes.filter(mesh => mesh?.position.length > 0).map(({ position, index }) => ({ position, index })) };
    if (!input.meshes.length) return;
    const held = heldBy(space),
      shell = await bake('building', input, () => bakeSolidShell(input));
    if (shell && standing.get(space) === held) stand(space, createSolidShell(shell), () => standsInScene(holder));
  }

  function keepOutOfMarked(space, group) {
    const marked = [];
    group.traverse(mesh => {
      if (mesh.userData.solid && mesh.geometry.attributes.position.array) marked.push(facesInWorld(mesh));
    });
    return keepOutOfBuildings(space, marked, group);
  }

  function release(space) {
    for (const away of standing.get(space) ?? []) away();
    standing.delete(space);
  }

  return { stand, keepOutOfRock, keepOutOfBuildings, keepOutOfMarked, release };
}
