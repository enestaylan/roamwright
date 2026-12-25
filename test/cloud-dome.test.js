import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createCloudDome } from '../rendering/sky/cloud-dome.js';
import { createCloudField } from '../rendering/sky/cloud-field.js';

const FINE = { size: 64, frames: 4, steps: 12, most: 24, light: 3, first: 0.05, grow: 1.9, fine: 1 },
  COARSE = { size: 32, frames: 4, steps: 8, most: 12, light: 2, first: 0.1, grow: 1.6, fine: 0 };

// A dome on a renderer that notes what it draws; a program is compiled when `compile()` says so.
function domeOf() {
  const drawn = [],
    asked = [],
    compiles = [];
  let target = null;
  const renderer = {
      autoClear: true,
      getRenderTarget: () => target,
      getActiveCubeFace: () => 0,
      getActiveMipmapLevel: () => 0,
      setRenderTarget: into => (target = into),
      compileAsync: mesh => (asked.push(mesh.material.defines.STEPS), new Promise(resolve => compiles.push(resolve))),
      render: scene => drawn.push({ size: target.width, rows: target.scissor.w, steps: scene.children[0].material.defines.STEPS }),
    },
    field = createCloudField();
  field.uniforms.uCloudField.value = { version: 1 };
  field.billows.value = { version: 1 };
  const dome = createCloudDome({ renderer, field, warmProgram: () => Promise.resolve() }),
    light = new THREE.Vector3(0, 1, 0);
  return {
    dome,
    drawn,
    asked,
    async compile() {
      for (const done of compiles.splice(0)) done();
      await new Promise(resolve => setImmediate(resolve));
    },
    frames(count) {
      drawn.length = 0;
      for (let i = 0; i < count; i++) dome.update(0.05, light, 0.4, i, 1, 'land');
      return drawn;
    },
  };
}

test('the first map is drawn whole at the level set, and the next a band at a time', () => {
  const { dome, frames } = domeOf();
  dome.setDetail(FINE);
  const drawn = frames(5);
  assert.deepEqual(drawn[0], { size: 64, rows: 64, steps: 12 });
  assert.equal(drawn.length, 5);
  assert.ok(drawn.slice(1).every(d => d.rows < 40));
});

test('another level changes nothing on show until its program is ready, and then comes in a band at a time', async () => {
  const { dome, compile, frames } = domeOf();
  dome.setDetail(FINE);
  await compile();
  frames(3);
  assert.equal(dome.isAtLevel(), true);
  dome.setDetail(COARSE);
  assert.ok(
    frames(40).every(d => d.steps === 12 && d.size === 64 && d.rows < 40),
    'still compiling: drawn on as it was',
  );
  assert.equal(dome.isAtLevel(), false);
  await compile();
  const drawn = [...frames(40)];
  assert.equal(dome.isAtLevel(), true);
  assert.ok(
    drawn.every(d => d.rows < 40),
    'never a whole map in one frame',
  );
  assert.deepEqual(drawn.at(-1).size, 32);
  assert.ok(drawn.every(d => (d.size === 32) === (d.steps === 8)));
  assert.equal(dome.uniforms.uDome.value.image.width, 32);
  assert.equal(dome.uniforms.uDomeNext.value.image.width, 32);
});

test('a level asked for and taken back before it was ready leaves the maps alone', async () => {
  const { dome, compile, frames } = domeOf();
  dome.setDetail(FINE);
  await compile();
  frames(3);
  dome.setDetail(COARSE);
  dome.setDetail(FINE);
  await compile();
  assert.ok(frames(40).every(d => d.size === 64));
  await dome.dispose();
});

test('levels prepared while the world loads are compiled then, once each, and change nothing on show', async () => {
  const { dome, asked, compile, frames } = domeOf();
  dome.setDetail(FINE);
  const prepared = dome.prepare([FINE, COARSE]);
  dome.prepare([COARSE]);
  assert.deepEqual(asked, [12, 8]);
  await compile();
  await prepared;
  assert.ok(frames(40).every(d => d.steps === 12 && d.size === 64));
  dome.setDetail(COARSE);
  await compile();
  assert.equal(frames(40).at(-1).steps, 8);
  await dome.dispose();
});
