/**
 * Draws what lies on paving people use (`strewPaving`): leaves, gum, cigarette ends and scraps as they lie, stains as films that darken the stone under them.
 *
 * ```js
 * import { createStrewnPaving } from 'roamwright/rendering/land/strewn-paving.js';
 *
 * const strewn = createStrewnPaving({ groundAt: () => 0, leaves: [{ x: 0, z: 0, reach: 4, count: 150 }] });
 * scene.add(strewn.group);
 * ```
 *
 * @level whole
 * @need a square, a pavement or a yard that is used: leaves, gum, scraps and stains on its paving
 * @module
 */
import * as THREE from 'three';
import { strewPaving } from '../../geometry/ground/strewn-paving.js';

const shapeOf = ({ position, color, index }, size) => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(color, size));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  // flat on the ground, or nearly: lit as the paving is
  geometry.setAttribute(
    'normal',
    new THREE.BufferAttribute(
      new Float32Array(position.length).map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  return geometry;
};

/**
 * @param {object} o As `strewPaving` takes it, or `strewn`, what it gave back (a worker may have made it).
 * @returns {{ group: THREE.Group, count: number, dispose: () => void }} `count` is how many things lie there.
 */
export function createStrewnPaving({ strewn, ...o }) {
  const { things, films, count } = strewn ?? strewPaving(o),
    group = new THREE.Group(),
    held = [];
  if (films.index.length) {
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), // prettier-ignore
      mesh = new THREE.Mesh(shapeOf(films, 4), material);
    mesh.renderOrder = -1;
    mesh.receiveShadow = true;
    held.push(mesh);
  }
  if (things.index.length) {
    const mesh = new THREE.Mesh(
      shapeOf(things, 3),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }),
    );
    mesh.receiveShadow = true;
    held.push(mesh);
  }
  if (held.length) group.add(...held);
  return {
    ...{ group, count },
    dispose() {
      group.removeFromParent();
      for (const { geometry, material } of held) {
        geometry.dispose();
        material.dispose();
      }
    },
  };
}
