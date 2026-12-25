import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { WET_GROUND_READS, cityUniforms } from '../rendering/towns/city-material.js';
import { createWetStreetMirror } from '../rendering/towns/city-wet-mirror.js';

const mirrorOn = (width, height) => {
  const drawn = [],
    screen = { width, height },
    renderer = {
      shadowMap: {},
      getDrawingBufferSize: into => into.set(screen.width, screen.height),
      getRenderTarget: () => null,
      getActiveCubeFace: () => 0,
      getActiveMipmapLevel: () => 0,
      getClearAlpha: () => 1,
      getClearColor: into => into,
      setClearColor() {},
      setRenderTarget() {},
      clear() {},
      render: () => drawn.push(uniforms.uPlain.value),
    },
    camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 500),
    uniforms = cityUniforms(),
    scene = new THREE.Scene();
  camera.position.set(0, 1.7, 0);
  camera.updateMatrixWorld();
  const mirror = createWetStreetMirror({ renderer, scene, camera, uniforms, bounds: { x0: -96, x1: 96, back: -96, edge: 96 } });
  return { mirror, uniforms, drawn, screen };
};

test("a wet street's mirror is a share of the screen, and on a large one no wider than its film can show", () => {
  const { mirror, uniforms, drawn, screen } = mirrorOn(1600, 900),
    sizeOf = () => {
      const { width, height } = uniforms.uMirror.value.image;
      return [width, height];
    };
  mirror.draw(0, true, 0);
  assert.equal(uniforms.uMirrorOn.value, 1);
  assert.deepEqual(sizeOf(), [640, 360]);
  Object.assign(screen, { width: 3840, height: 2160 });
  mirror.size();
  mirror.draw(0, true, 1);
  assert.deepEqual(sizeOf(), [1152, 648]);
  assert.deepEqual(drawn, [1, 1], 'the town is drawn plain for it');
  assert.equal(uniforms.uPlain.value, 0);
  mirror.draw(0, false, 2);
  assert.equal(uniforms.uMirrorOn.value, 0);
});

test('the mirror knows how far beside a place the ground reads it', () => {
  const { bendAt, smear } = WET_GROUND_READS;
  // the farthest read of the shader, as a share of a picture two wide: across a tenth of `bendAt`, up and down that and the smear
  assert.ok(bendAt(0) * 0.1 >= 0.022 * (1 + 6 * 0.3) - 1e-9);
  assert.ok(smear >= 2 * 3 * 0.011);
  assert.ok(bendAt(100) < bendAt(0) / 5);
});
