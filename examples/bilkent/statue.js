/** The founder in bronze: an elderly man in a suit, his right hand on the books that lie on a pillar beside him. @module */
import * as THREE from 'three';
import { todaysGarments } from 'roamwright/geometry/people/wardrobe-today.js';
import { createPerson } from 'roamwright/rendering/people/person.js';
import { STANDS } from './things.js';
import { STATUE } from './square.js';

const TALL = 3, // metres
  MAN = 1.75, // of the figure that is enlarged
  HAND = [0.42, 0.9, 0.12]; // where his right one lies, on the books, in that figure's metres

const LOOK = {
  ...{ seed: 5, age: 72, size: 1, build: 1.2, hairStyle: 'short' },
  wears: [
    { cut: 'shoes', colour: 0x5b5a52 },
    { cut: 'trousers', colour: 0x5b5a52, wide: 1.12 },
    { cut: 'buttoned shirt', colour: 0x5b5a52 },
    { cut: 'blazer', colour: 0x5b5a52 },
  ],
};

/**
 * Sets the bronze upon the slab of its plinth (`things.js`), looking north over the square.
 * @param {THREE.Object3D} parent What it is added to.
 * @returns {THREE.Group} The figure with its pillar and books.
 */
export function raiseStatue(parent) {
  const bronze = new THREE.MeshStandardMaterial({ color: 0x8b8674, roughness: 0.48, metalness: 0.3 }),
    person = createPerson(LOOK, { material: bronze, head: () => ({ flesh: bronze, hair: bronze }), kinds: todaysGarments() }),
    { group } = person,
    whole = new THREE.Group(),
    scale = TALL / MAN,
    add = (geometry, x, y, z) => {
      const mesh = new THREE.Mesh(geometry, bronze);
      mesh.position.set(x, y, z);
      mesh.castShadow = mesh.receiveShadow = true;
      whole.add(mesh);
      return mesh;
    };
  person.move('reach', { to: HAND, hand: 'right' });
  person.update(60);
  group.scale.multiplyScalar(scale);
  group.traverse(each => (each.castShadow = true));
  // the pillar at his right side with the books on it; he looks along +z before he is turned
  add(new THREE.BoxGeometry(0.42, 1.32, 0.42), -0.72, 0.66, 0.08);
  add(new THREE.BoxGeometry(0.5, 0.09, 0.62), -0.72, 1.365, 0.14);
  add(new THREE.BoxGeometry(0.46, 0.08, 0.56), -0.71, 1.45, 0.12);
  whole.add(group);
  whole.position.set(STATUE.x, STANDS, STATUE.z);
  whole.rotation.y = Math.PI; // to the north
  parent.add(whole);
  return whole;
}
