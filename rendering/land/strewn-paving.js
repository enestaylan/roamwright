/**
 * Draws what lies on paving people use (`strewPaving`): leaves, gum, cigarette ends and scraps as they lie, stains as films that darken the stone under them.
 *
 * ```js
 * import { createStrewnPaving } from 'roamwright/rendering/land/strewn-paving.js';
 *
 * const strewn = createStrewnPaving({ groundAt: () => 0, leaves: [{ x: 0, z: 0, reach: 4, count: 150 }] });
 * scene.add(strewn.group);
 * createStrewnPaving({ groundAt: () => 0, weeds: [{ line: [[-900, 9], [900, 9]], each: 0.3 }], square: 50, seenTo: 90 }); // along a whole road
 * ```
 *
 * @level whole
 * @need a square, a pavement or a yard that is used: leaves, gum, scraps and stains on its paving
 * @module
 */
import * as THREE from 'three';
import { geometryOf } from '../../geometry/meshes/geometry-view.js';
import { inSquares, strewPaving } from '../../geometry/ground/strewn-paving.js';
import { KEPT_BEYOND } from '../../math/numbers/kept-in-reach.js';

// Flat on the ground, or nearly: lit as the paving is. Colours and normals are bytes, and the page keeps none of it once the card has it.
const shapeOf = ({ position, color, index }, size) => {
  const count = position.length / 3,
    normal = new Int8Array(count * 4);
  for (let i = 0; i < count; i++) normal[i * 4 + 1] = 127;
  return geometryOf({
    ...{ position, normal, index: count < 65536 ? Uint16Array.from(index) : index },
    color: size === 4 ? color : padded(color),
  });
};
const padded = color => {
  const bytes = new Uint8Array((color.length / 3) * 4).fill(255);
  for (let i = 0; i < color.length; i++) bytes[Math.floor(i / 3) * 4 + (i % 3)] = Math.min(255, Math.round(color[i] * 255));
  return bytes;
};

/**
 * @param {object} o As `strewPaving` takes it, or `strewn`, what it gave back (a worker may have made it).
 * @param {number} [o.square=0] Metres of the squares it is drawn in, for what lies over a wide place; 0 draws it as one.
 * @param {number} [o.seenTo=Infinity] And how far off such a square is still drawn, metres from its middle.
 * @param {(material: THREE.Material) => THREE.Material} [o.lit] What puts its things under the lamps of a street, so that they are not black there by night: `putUnderLamps`
 *   (rendering/light/lamp-light.js) with the town's uniforms.
 * @returns {{ group: THREE.Group, count: number, dispose: () => void }} `count` is how many things lie there.
 */
export function createStrewnPaving({ strewn, square = 0, seenTo = Infinity, lit = material => material, ...o }) {
  const { things, films, count } = strewn ?? strewPaving(o),
    group = new THREE.Group(),
    held = [];
  if (films.index.length) {
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), // prettier-ignore
      mesh = new THREE.Mesh(shapeOf(films, 4), material);
    mesh.name = 'strewn films';
    mesh.renderOrder = -1;
    mesh.receiveShadow = true;
    held.push(mesh);
  }
  if (things.index.length) {
    const material = lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }));
    for (const { x = 0, z = 0, ...part } of square ? inSquares(things, square) : [things]) {
      const mesh = Object.assign(new THREE.Mesh(shapeOf(part, 3), material), { name: 'strewn things' });
      mesh.receiveShadow = true;
      held.push(mesh);
      if (seenTo === Infinity) mesh.position.set(x, 0, z);
      else {
        const near = new THREE.LOD().addLevel(mesh).addLevel(new THREE.Object3D(), seenTo, KEPT_BEYOND);
        near.position.set(x, part.position[1], z);
        mesh.position.y = -part.position[1];
        group.add(near);
      }
    }
  }
  const loose = held.filter(({ parent }) => !parent);
  if (loose.length) group.add(...loose);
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
