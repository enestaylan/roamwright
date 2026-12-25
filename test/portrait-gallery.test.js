import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createPortraitGallery, framePortrait } from '../rendering/pages/portrait-gallery.js';

test('a portrait is framed by its kind’s view, from the ground or from the head', () => {
  const group = new THREE.Group(),
    head = new THREE.Object3D(),
    camera = new THREE.PerspectiveCamera(20, 1, 0.05, 80),
    actor = { group, height: 3, rig: { bones: { head } } },
    ahead = new THREE.Vector3();
  group.scale.setScalar(2);
  head.position.set(0, 1, 0.5);
  group.add(head);

  assert.equal(framePortrait(actor, camera, undefined), false);
  assert.equal(framePortrait({ group, height: 3 }, camera, { eye: [0, 0, 1], look: [0, 0, 0], from: 'head' }), false);
  assert.equal(framePortrait(actor, camera, { eye: [1, 2, 3], look: [0, 2, 0] }), true);
  assert.deepEqual(camera.position.toArray(), [2, 4, 6]);
  assert.equal(framePortrait(actor, camera, { eye: [0, 0, 1], look: [0, 0, 0], unit: 'height', from: 'head' }), true);
  assert.deepEqual(camera.position.toArray(), [0, 2, 4]);
  assert.ok(camera.getWorldDirection(ahead).distanceTo(new THREE.Vector3(0, 0, -1)) < 1e-6);
});

test('a fetch of painted portraits that failed is asked for again', async () => {
  let asked = 0;
  const gallery = createPortraitGallery({
    renderer: {},
    loadFaces: async () => {
      if (!asked++) throw new Error('offline');
      return { FACES: { smith: 'AAAA' }, FACE_OF: { journeyman: 'smith' } };
    },
    withActor: async () => '',
    painted: async () => {},
  });
  assert.equal(await gallery.portraitOf('smith', () => true), '');
  assert.equal(gallery.hasPortraits(), false);
  assert.equal(await gallery.portraitOf('journeyman', () => true), 'data:image/webp;base64,AAAA');
  assert.equal(gallery.hasPortraits(), true);
  assert.equal(gallery.paintedPortrait('nobody'), '');
  assert.equal(asked, 2);
});

test('a card on screen waits for the painted pictures: only who has none is photographed', async () => {
  const before = { window: globalThis.window, document: globalThis.document };
  let seen, arrive;
  globalThis.window = {
    IntersectionObserver: class {
      constructor(tell) {
        seen = tell;
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  };
  globalThis.document = { createElement: () => ({ style: {} }) };
  try {
    const photographed = [],
      shown = {};
    const card = id => ({
      dataset: { portrait: id },
      className: 'face',
      style: { cssText: '' },
      isConnected: true,
      getClientRects: () => [1],
      replaceWith: picture => (shown[id] = picture.src),
    });
    const gallery = createPortraitGallery({
        renderer: {},
        loadFaces: () => new Promise(done => (arrive = () => done({ FACES: { smith: 'AAAA' }, FACE_OF: {} }))),
        withActor: async id => {
          photographed.push(id);
          return 'data:photo';
        },
        painted: async () => {},
      }),
      cards = [card('smith'), card('stranger')],
      settle = () => new Promise(done => setTimeout(done, 5));
    gallery.observePortraits({ querySelectorAll: () => cards });
    seen(cards.map(target => ({ target, isIntersecting: true })));
    await settle();
    assert.deepEqual(photographed, [], 'nobody is photographed while the pictures are on their way');
    arrive();
    await settle();
    assert.deepEqual(photographed, ['stranger']);
    assert.deepEqual(shown, { smith: 'data:image/webp;base64,AAAA', stranger: 'data:photo' });
  } finally {
    Object.assign(globalThis, before);
  }
});
