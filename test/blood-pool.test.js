import assert from 'node:assert/strict';
import test from 'node:test';
import { POOL_PLANE, createBloodPool, createNoise } from '../index.js';

test('blood pool builds deterministic RGBA pixels, shares one texture per factory, and sets floor render state', () => {
  const prevDoc = globalThis.document;
  const buffers = [];
  globalThis.document = {
    createElement() {
      return {
        width: 0,
        height: 0,
        getContext() {
          return {
            createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
            putImageData: img => buffers.push(img.data),
          };
        },
      };
    },
  };
  try {
    const factory = createBloodPool({ tfbm: createNoise(7).tfbm, size: 64 });
    const gloss = factory.bloodPoolMaterial(0.14);
    const dull = factory.bloodPoolMaterial(0.65);
    const mesh = factory.bloodPool();
    assert.equal(buffers.length, 1, 'texture is computed lazily once per factory');
    assert.equal(gloss.map, dull.map);
    assert.equal(mesh.geometry, POOL_PLANE);
    assert.equal(mesh.renderOrder, 3);
    assert.equal(gloss.roughness, 0.14);
    assert.equal(dull.roughness, 0.65);
    assert.equal(gloss.depthWrite, false);
    assert.equal(gloss.polygonOffset, true);

    // Centre pixel is deep opaque crimson; far corner is transparent.
    const data = buffers[0];
    const center = (32 * 64 + 32) * 4;
    assert.ok(data[center] > data[center + 1] * 3, 'red channel dominates at pool centre');
    assert.ok(data[center + 3] > 200, 'pool centre is opaque');
    assert.equal(data[3], 0, 'outer corner is transparent');

    // Second factory with same seed produces identical pixels.
    createBloodPool({ tfbm: createNoise(7).tfbm, size: 64 }).bloodMap();
    assert.deepEqual(buffers[1], buffers[0]);
  } finally {
    globalThis.document = prevDoc;
  }
});
