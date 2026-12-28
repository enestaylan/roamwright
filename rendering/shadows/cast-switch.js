/**
 * Casters that go into the sun's shadow map only while the quality level lets them: broad earth and a far camp, which a slow graphics card should
 * draw once and not again for the sun. A mesh follows the level as it changes; under a watched root so does what is hung there later.
 *
 * ```js
 * import { Group, Mesh } from 'three';
 * import { createCastSwitch } from 'roamwright/rendering/shadows/cast-switch.js';
 *
 * let high = true;
 * const switched = createCastSwitch({ casts: () => high }), hill = switched.mesh(new Mesh()), camp = switched.under(new Group());
 * high = false;
 * switched.changed(); // when the level has changed
 * console.log(hill.castShadow); // false
 * ```
 *
 * @level part
 * @need broad or far things that cast a shadow at the high levels only
 * @module
 */

/**
 * @param {object} options
 * @param {() => boolean} options.casts Whether the level lets them.
 * @returns {{ mesh: Function, under: Function, changed: () => void }} `mesh(mesh)` and `under(root)` give back what they were given; one under a root casts
 *   again as it was made to, one given by itself always.
 */
export function createCastSwitch({ casts }) {
  const made = new Map(), // a mesh, and whether it casts where it may
    watched = new WeakSet(),
    set = (mesh, may) => {
      if (made.has(mesh)) return;
      made.set(mesh, may);
      mesh.castShadow = may && casts();
    },
    take = root =>
      root.traverse(node => {
        if (node.isMesh) set(node, node.castShadow);
        if (watched.has(node)) return;
        watched.add(node);
        node.addEventListener('childadded', ({ child }) => take(child));
      });
  return {
    mesh(mesh) {
      set(mesh, true);
      return mesh;
    },
    under(root) {
      take(root);
      return root;
    },
    changed() {
      for (const [mesh, may] of made) mesh.castShadow = may && casts();
    },
  };
}
