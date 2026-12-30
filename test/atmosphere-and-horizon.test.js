import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { bakeHorizonAngles, horizonSteps } from '../geometry/land/horizon-angles.js';
import { sampleAtmosphereHorizon } from '../rendering/sky/atmosphere.js';
import { createFogFarClipper } from '../rendering/sky/fog-far.js';
import { sightRanges } from '../rendering/world/world-places.js';
import { CLIP_FADE, installHeightHaze } from '../rendering/sky/height-haze.js';
import { patchGroundPhotographicLight } from '../rendering/materials/surface-light.js';

test('bakeHorizonAngles encodes steep east ridge occlusion and inverts .w channels for default-zero compatibility', () => {
  const stride = 33,
    rows = 33,
    spacing = 10,
    heights = new Float32Array(stride * rows);

  // Raise a tall mountain wall on the east (+X, sector 0) while leaving west (-X, sector 4) flat.
  for (let j = 0; j < rows; j++) {
    for (let i = 20; i < stride; i++) {
      heights[j * stride + i] = 180;
    }
  }

  const packed = bakeHorizonAngles(heights, stride, rows, spacing, { coarse: 1 });
  assert.equal(packed.length, stride * rows * 8);

  const centerIdx = (16 * stride + 14) * 8;
  const eastAngle = packed[centerIdx + 0] / 255;
  const westAngle = packed[centerIdx + 4] / 255;
  const southWestRaw = packed[centerIdx + 3]; // flat -> 0 -> inverted to 255

  assert.ok(eastAngle > 0.55, `expected steep east horizon, got ${eastAngle}`);
  assert.equal(westAngle, 0);
  assert.equal(southWestRaw, 255);
});

test('sampleAtmosphereHorizon warms toward a low sun and cools on the anti-solar horizon', () => {
  const params = {
    sunDir: new THREE.Vector3(0.98, 0.18, 0).normalize(),
    zenith: new THREE.Color(0.1, 0.27, 0.68),
    horizon: new THREE.Color(0.95, 0.64, 0.34),
    sunCol: new THREE.Color(1.0, 0.52, 0.2),
    day: 1,
    low: 0.85,
    dusk: 0.45,
  };
  const sunward = sampleAtmosphereHorizon(1, 0, params, new THREE.Color());
  const antiSolar = sampleAtmosphereHorizon(-1, 0, params, new THREE.Color());

  assert.ok(sunward.r > antiSolar.r * 1.6);
  assert.ok(antiSolar.b / antiSolar.r > sunward.b / sunward.r);
});

test('installHeightHaze and patchGroundPhotographicLight wire shared atmosphere and ground lift cleanly', () => {
  const haze = installHeightHaze({ nearFreeMetres: 35 });
  try {
    haze.setHaze(
      new THREE.Vector3(0.7, 0.2, 0.7),
      12,
      { fall: 1 / 40, floor: 0.3 },
      new THREE.Color(0.1, 0.25, 0.65),
      new THREE.Color(1.0, 0.6, 0.3),
      1,
      0,
      0,
      2000,
      { day: 1, low: 0.7, dusk: 0.3, dust: 0, nearFree: 35 },
    );
    assert.equal(haze.hazeData[19], Math.fround(0.3));
    assert.equal(haze.hazeData[23], 35);
    assert.equal(haze.hazeData[27], 1);
    assert.ok(THREE.ShaderChunk.fog_fragment.includes('atmosphereTransmittance'));

    haze.setHaze(
      new THREE.Vector3(0.7, 0.2, 0.7),
      12,
      { fall: 1 / 40, floor: 0.3 },
      new THREE.Color(0.1, 0.25, 0.65),
      new THREE.Color(1.0, 0.6, 0.3),
      1,
      0,
      0,
      0,
      { day: 1, low: 0.7, dusk: 0.3, dust: 0, nearFree: 35, floor: 0.16 },
    );
    assert.equal(haze.hazeData[19], Math.fround(0.16));
    assert.equal(haze.hazeData[15], 0);

    const shader = {
      uniforms: {},
      vertexShader: '#include <common>\nvoid main() {}',
      fragmentShader: '#include <common>\n#include <lights_physical_fragment>\n#include <lights_fragment_begin>',
    };
    const uLift = { value: 0.32 };
    patchGroundPhotographicLight(shader, { uGroundLift: uLift }, { horizonExpr: 'vHorizonSun' });
    assert.equal(shader.uniforms.uGroundLift, uLift);
    assert.ok(shader.fragmentShader.includes('material.specularColor *='));
    assert.ok(shader.fragmentShader.includes('liftTerm'));
  } finally {
    haze.dispose();
  }
});

test('a far plane drawn in by the fog clipper is handed to the haze, which fades the world out before it', () => {
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 30000),
    clipper = createFogFarClipper(camera),
    haze = installHeightHaze();
  try {
    assert.equal(clipper.clip(), 0);
    clipper.set({ extinction: 2.5, min: 1800, max: 5000 });
    camera.position.set(0, 600, 0);
    clipper.update({ flyable: true, waterLevel: 0, ground: () => 0 }, { density: 0.0002 });
    assert.equal(clipper.clip(), 5000);
    haze.setClip(clipper.clip());
    assert.equal(haze.hazeData[32], 3900, 'the fade begins at 78 % of the way');
    assert.ok(THREE.ShaderChunk.fog_fragment.includes('uHaze[8].x'));
    assert.ok(THREE.ShaderChunk.fog_pars_fragment.includes('uHaze[9]'));
    clipper.update({ flyable: false }, { density: 0.0002 });
    assert.equal([clipper.clip(), camera.far].join(), '0,30000');
    haze.setClip();
    assert.ok(haze.hazeData[32] > 1e8, 'nothing fades');
  } finally {
    haze.dispose();
  }
});

test('horizon steps follow the grid spacing out to the reach, and are used when no steps are given', () => {
  const fine = horizonSteps(2),
    coarse = horizonSteps(10, { reach: 500, count: 6 });
  assert.equal(fine.length, 15);
  assert.equal(fine[0], 8);
  assert.equal(fine.at(-1), 740);
  assert.ok(fine.every((step, i) => i === 0 || step > fine[i - 1]));
  assert.deepEqual([coarse[0], coarse.length, coarse.at(-1)], [40, 6, 500]);
  const heights = new Float32Array(33 * 33).map((_, k) => (k % 33) * 3);
  assert.deepEqual(bakeHorizonAngles(heights, 33, 33, 5), bakeHorizonAngles(heights, 33, 33, 5, { steps: horizonSteps(5) }));
});

test('a lookout keeps the summit clear of the phone fade through the drift and releases the range on departure', () => {
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 9800),
    clipper = createFogFarClipper(camera),
    fog = { density: 0.0001 },
    place = { name: 'Summit', sight: [3460, -20, -4520] },
    view = { place: place.name, eye: [10, 90, 0] },
    lookouts = sightRanges([place], [view], () => 30),
    space = { flyable: true, lookouts };
  clipper.set({ max: 5000, step: 100 });
  assert.equal(lookouts[0].y, 120);
  const at = (x, y = 120) => {
    camera.position.set(x, y, 0);
    clipper.update(space, fog);
    return camera.far;
  };
  const held = at(10);
  assert.ok(held * CLIP_FADE[0] > lookouts[0].distance + 10);
  assert.equal(at(0), held);
  assert.ok(at(70) > 5000 && camera.far < held);
  assert.equal(at(130), 5000);
  space.lookouts = sightRanges([{ ...place, sight: [10000, 120, 0] }], [{ ...view, level: 0 }], () => 30);
  assert.equal(space.lookouts[0].y, 90);
  assert.equal(at(10, 90), 9800);
  clipper.set(null);
  assert.equal(camera.far, 9800);
});
