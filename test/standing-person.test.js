import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createPerson, headMaterials } from '../rendering/people/person.js';
import { standPerson } from '../rendering/people/standing-person.js';

globalThis.requestAnimationFrame ??= done => setTimeout(done, 0);
globalThis.cancelAnimationFrame ??= clearTimeout;

// What sends a shape to the card: here it only counts what it was given.
function stubRenderer() {
  let target = null;
  return {
    drawn: 0,
    autoClear: true,
    shadowMap: { autoUpdate: true, needsUpdate: false },
    getRenderTarget: () => target,
    setRenderTarget: next => (target = next),
    getActiveCubeFace: () => 0,
    getActiveMipmapLevel: () => 0,
    getViewport: out => out,
    setViewport() {},
    getScissor: out => out,
    setScissor() {},
    getScissorTest: () => false,
    setScissorTest() {},
    initTexture() {},
    render() {
      this.drawn++;
    },
  };
}

function worldOf(scene) {
  const worldGroup = scene.add(new THREE.Group()).children[0],
    added = [];
  return {
    ...{ scene, worldGroup, added, renderer: stubRenderer(), camera: new THREE.PerspectiveCamera() },
    workers: { asked: [], run: async function (job, words) { this.asked.push([job, words.name ?? words]); return { made: true }; } }, // prettier-ignore
    spaces: { solids: { add: solid => (added.push(solid), () => {}) }, addOverhead: () => () => {} },
    land: { groundAt: (x, z) => x + z },
  };
}

test('somebody stands in their place once a worker has built them, faces where they are told, and lets nobody through', async () => {
  const world = worldOf(new THREE.Scene()),
    given = [],
    keeper = standPerson(world, {
      name: 'keeper',
      make: bodies => (given.push(bodies), createPerson({ seed: 3 }, { detail: 1 })),
      at: { x: 4, z: -3, yaw: 1 },
      high: 1.7,
    });
  assert.equal(world.worldGroup.children.length, 0, 'not before they are built');
  keeper.update(0.1); // and nothing is asked of who is not there yet
  const { group } = await keeper.ready;
  // the workers paint what everybody's skin is drawn with, too
  assert.deepEqual(world.workers.asked, [['person bodies', 'keeper'], ['person skin', 'grain'], ['person skin', 'chart']]); // prettier-ignore
  assert.deepEqual(given, [{ made: true }]);
  assert.deepEqual([group.parent, ...group.position.toArray(), group.rotation.y], [world.worldGroup, 4, 1, -3, 1]);
  assert.ok(world.renderer.drawn > 0, 'their shapes went to the card before they were seen');
  const [post] = world.added;
  assert.ok(post.distance(4, 1.5, -3) < 0 && post.distance(4.6, 1.5, -3) > 0);
});

test('they turn to a visitor who comes near, and rest while nobody is within sight; with no room anybody may pass', async () => {
  const world = worldOf(new THREE.Scene()),
    keeper = standPerson(world, {
      name: 'keeper',
      make: () => createPerson({ seed: 3 }, { detail: 1 }),
      at: { x: 0, z: 0 },
      room: 0,
      seen: 20,
    }),
    { figure, group } = await keeper.ready,
    // how far to the east their face points, in the world
    faces = () => (group.updateMatrixWorld(true), figure.head.matrixWorld.elements[8]),
    after = (x, z) => {
      world.camera.position.set(x, 1.7, z);
      for (let i = 0; i < 90; i++) keeper.update(1 / 30);
      return faces();
    };
  assert.equal(world.added.length, 0);
  const still = faces();
  assert.equal(after(40, 40), still, 'too far off to be posed');
  const [east, west] = [after(2, 2), after(-2, 2)];
  assert.ok(east > 0.3 && west < -0.3, `${east} and ${west}`);
});

test('with several places they are where the visitor comes to, and change it only while nobody sees', async () => {
  const world = { ...worldOf(new THREE.Scene()), land: { groundAt: () => 0 } },
    { camera } = world,
    keeper = standPerson(world, {
      name: 'keeper',
      make: () => createPerson({ seed: 3 }, { detail: 1 }),
      at: [{ x: 0, z: 0 }, { x: 60, z: 0, yaw: 2 }], // prettier-ignore
    }),
    { group } = await keeper.ready,
    from = (x, z, [toX, toZ]) => {
      camera.position.set(x, 1.7, z);
      camera.lookAt(toX, 1.7, toZ);
      for (let i = 0; i < 20; i++) keeper.update(0.1);
      return group.position.x;
    };
  assert.equal(world.added.length, 2, 'nobody walks through either place');
  assert.equal(from(20, 5, [0, 0]), 0);
  assert.equal(from(35, 5, [0, 0]), 0, 'they are looked at');
  assert.equal(from(35, 5, [60, 0]), 0, 'the other place is looked at');
  assert.equal(from(35, 5, [35, 60]), 60, 'neither is');
  assert.equal(group.rotation.y, 2);
  assert.equal(from(20, 5, [60, 0]), 60, 'they are looked at there');
  assert.equal(from(-60, 0, [0, 0]), 0, 'the visitor was set down there');
});

test('by night they are lit by the lamps they stand beside', async () => {
  const world = worldOf(new THREE.Scene()),
    uNight = { value: 0 },
    head = headMaterials(),
    keeper = standPerson(world, {
      name: 'keeper',
      make: () => createPerson({ seed: 3 }, { head: () => head, material: new THREE.MeshStandardMaterial() }),
      at: { x: 0, z: 0 },
      lamps: { uniforms: { uNight }, beside: [{ x: 1, y: 3, z: 1 }] },
    }),
    lit = new Set();
  (await keeper.ready).group.traverse(({ material }) => material && lit.add(material.customProgramCacheKey().includes('beside-1-lamps')));
  assert.deepEqual([...lit], [true]);
});
