import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { drawAhead } from '../rendering/loading/draw-ahead.js';
import { createWorldWarmup } from '../rendering/world/world-warmup.js';
import { createMockRenderer } from './reflection-mock.js';

// A card that links what it is given when `link` is called, and passes every fence at once.
function card() {
  const made = new Map(), // material -> its program
    drawn = [];
  let isLinked = false;
  const renderer = Object.assign(createMockRenderer(), {
    info: { programs: [], render: { calls: 0 } },
    shadowMap: { enabled: false },
    properties: { get: material => ({ programs: new Map([['', made.get(material)]].filter(([, program]) => program)) }) },
    getContext: () => ({
      fenceSync: () => ({}),
      flush() {},
      deleteSync() {},
      clientWaitSync: () => 0x911c,
      SYNC_GPU_COMMANDS_COMPLETE: 0x9117,
    }),
    ...{
      getViewport: out => out,
      getScissor: out => out,
      getScissorTest: () => false,
      setViewport() {},
      setScissor() {},
      setScissorTest() {},
    },
    compile(scene) {
      const materials = new Set();
      scene.traverse(({ material }) => {
        if (!material) return;
        materials.add(material);
        if (made.has(material)) return;
        const program = { id: made.size, isReady: () => isLinked, getUniforms: () => ({}), getAttributes: () => ({}) };
        made.set(material, program);
        renderer.info.programs.push(program);
      });
      return materials;
    },
    render: (scene, camera) => scene.traverseVisible(one => one.isMesh && one.layers.test(camera.layers) && drawn.push(one.material)),
  });
  return { renderer, made, drawn, link: () => (isLinked = true) };
}

const slab = () => new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());

test('what is sent ahead is linked at once and drawn when it is, unseen, and leaves the scene as it was', async () => {
  const { renderer, made, drawn, link } = card(),
    scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(),
    things = [slab(), slab()],
    materials = things.map(({ material }) => material),
    isMade = drawAhead({ renderer, scene, camera, things });
  assert.deepEqual([...made.keys()], materials, 'the page has not had to wait for that');
  assert.equal(drawn.length, 0);
  link();
  assert.equal(await isMade, 2);
  assert.deepEqual(drawn, materials);
  assert.equal(scene.children.length, 0);
});

test('nothing is drawn ahead of a picture that has been drawn', async () => {
  const { renderer, drawn, link } = card(),
    scene = new THREE.Scene();
  link();
  assert.equal(await drawAhead({ renderer, scene, camera: new THREE.PerspectiveCamera(), things: [slab()], isLate: () => true }), 0);
  assert.equal(drawn.length, 0);
});

test("a world's programs are asked for with its shadows, its passes, the mask of its shafts and the names over it", async () => {
  const asked = [],
    note =
      name =>
      (root, ...rest) => (asked.push([name, root?.name, rest.at(-1)?.name]), Promise.resolve()),
    named = name => Object.assign(new THREE.Scene().add(slab()), { name }),
    scene = named('world'),
    post = { on: true, sceneRT: { name: 'picture' }, maskScene: named('mask'), maskRT: { name: 'sky' } };
  let isGone = false;
  const programs = createWorldWarmup({
    ...{ scene, renderer: card().renderer, camera: new THREE.PerspectiveCamera() },
    picture: { materials: () => [], post, pipeline: { overlay: named('names') } },
    make: () => ({
      compiledPaced: note('things'),
      warmShadowPass: note('shadows'),
      warmPostPasses: note('passes'),
      dispose: () => (isGone = true),
    }),
  });
  await programs.all();
  assert.deepEqual(asked, [
    ['things', 'world', 'picture'],
    ['shadows', 'world', undefined],
    ['passes', undefined, undefined],
    ['things', 'mask', 'sky'],
    ['things', 'names', undefined],
  ]);
  // After the first picture, the same compiler prepares a change of quality.
  asked.length = 0;
  const linkLevel = programs.levels(new THREE.DirectionalLight());
  await linkLevel({ post: true, shadow: 1024 });
  assert.deepEqual(asked, [
    ['things', 'world', undefined],
    ['shadows', 'world', undefined],
  ]);
  programs.dispose();
  assert.ok(isGone);
});
