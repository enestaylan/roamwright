/** The looks a world tells for its people are the ones its rows may name, and its crowds are made with workers or without. */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { todaysCrowd } from '../geometry/people/crowd-today.js';
import { STAFF_LOOKS } from '../geometry/people/looks-staff.js';
import { STUDENT_LOOKS } from '../geometry/people/looks-students.js';
import { dressedPeople } from '../rendering/world/dressed-people.js';
import { worldData } from '../rendering/world/world-data.js';

const looks = [{ name: 'miller', does: ['walk'], wears: [{ cut: 'tunic', colour: 0x8c4b3a }] }],
  given = look => ({ name: 'The mill', people: { list: [{ x: 1, z: 2, look }], createCrowds: dressedPeople({ looks }) } });

test('a row names a look of the crowds its world gives, and no other', () => {
  assert.equal(dressedPeople({ looks }).looks[0][0], 'miller');
  assert.doesNotThrow(() => worldData(given('miller')));
  assert.throws(() => worldData(given('sapper')), /people\[0\] has the look "sapper", which is not one of: miller/);
});

test('without workers a crowd of the dressed is made whole, and has no heads of its own', () => {
  const createCrowds = dressedPeople({ looks, nearHeads: { count: 4, within: 12 } }),
    crowd = createCrowds({ scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera() });
  assert.equal(crowd.heads, null);
  assert.equal(createCrowds({ scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), workers: null }).heads, null);
  assert.doesNotThrow(() => crowd.build());
  assert.doesNotThrow(() => crowd.dispose());
});

test('a character is named by a row and met nowhere else', () => {
  const [guard] = STAFF_LOOKS.filter(({ name }) => name === 'guard'),
    { looks: names } = dressedPeople({ looks, characters: [guard] });
  assert.deepEqual(names.map(([name]) => name), ['miller', 'guard']); // prettier-ignore
  const { looks: made, pickLook } = todaysCrowd({ looks: STUDENT_LOOKS, characters: STAFF_LOOKS });
  assert.equal(made.length, STUDENT_LOOKS.length + STAFF_LOOKS.length);
  assert.ok(typeof pickLook !== 'function' || made[pickLook({}, {}, 3)]);
  // not even where the character walks as everybody does: a child of the houses nearby stays out of the lecture
  const { byRole } = todaysCrowd({ looks: STUDENT_LOOKS, characters: [{ ...guard, name: 'child', does: ['walk', 'juggle'] }] });
  assert.ok(!byRole.walk.includes('child') && !byRole.other.includes('child'));
  assert.deepEqual(new Set(byRole.juggle), new Set(['child']));
});

test('a crowd shares its light with the belongings drawn beside it', async () => {
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(),
    lit = new Set(),
    light = material => {
      lit.add(material);
      return material;
    },
    up = new THREE.Vector3(0, 1, 0);
  camera.position.set(0, 1, 4);
  camera.updateMatrixWorld();
  let frame = 0;
  const crowd = dressedPeople({ looks, light })({
    scene,
    camera,
    getFrame: () => frame,
    getTime: () => frame / 30,
    getLightDir: () => up,
  });
  const person = { ax: 0, az: 0, bx: 0, bz: 0, s: 1, ph: 0, sp: 0, bag: true };
  crowd.addCrowd([person], { tones: [0x8c4b3a], x: 0, z: 0, range: 60, kind: 'city' });
  crowd.build();
  for (const variant of crowd.batches.batches.variants) if (variant?.size) crowd.batches.wantLook(variant);
  await crowd.batches.raiseWantedLooks();
  const before = new Set(scene.children);
  for (; frame < 30; frame++) crowd.updateCrowds();
  const bags = scene.children.filter(mesh => !before.has(mesh) && mesh.isInstancedMesh);
  assert.equal(bags.filter(mesh => mesh.visible).length, 1);
  assert.ok(bags.every(mesh => lit.has(mesh.material) && mesh.material === bags[0].material));
  crowd.dispose();
});
