import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createPlanarReflection } from '../rendering/planar-reflection.js';
import { createMockRenderer, makeUniforms } from './reflection-mock.js';

const LEVEL = 0,
  FADE = [2000, 2600];
const grid = (x0, x1, z0, z1, step) => {
  const points = [];
  for (let x = x0; x <= x1; x += step) for (let z = z0; z >= z1; z -= step) points.push(x, z);
  return points;
};
const seaPass = (groundAt, samplePoints, extra = {}) => {
  const camera = new THREE.PerspectiveCamera(65, 1.6, 0.25, 6000),
    renderer = createMockRenderer(),
    pass = createPlanarReflection({ camera, renderer, scene: new THREE.Scene(), drawnSize: () => [800, 500] }),
    uniforms = makeUniforms(0);
  camera.position.set(0, 15, 0);
  camera.lookAt(0, 0, -700);
  const body = pass.registerWater({
    id: 'sea',
    space: 'land',
    level: LEVEL,
    bounds: { minX: -200, maxX: 200, minZ: -1000, maxZ: -400 },
    samplePoints,
    patchArea: extra.patchArea ?? 2500,
    fadeDistance: extra.fadeDistance ?? FADE,
    altitudeFade: [260, 430],
    uniforms,
    groundAt,
    ...extra.spec,
  });
  const renders = () => renderer.calls.filter(call => call.kind === 'render').length;
  return { pass, body, uniforms, renders };
};

test('water far away behind a hill beside the eye is out of view, its ground read once a bearing a frame', () => {
  let reads = 0;
  // flat shore, and a hill 280 to 420 m out: higher than the line from an eye 15 m up to water 700 m away
  const groundAt = (x, z) => {
    reads++;
    const d = Math.hypot(x, z);
    return d > 280 && d < 420 ? 30 : -4;
  };
  const { pass, uniforms, renders } = seaPass(groundAt, grid(-200, 200, -500, -900, 50));
  pass.renderMirror({ activeSpace: 'land', frame: 1 });
  assert.equal(pass.mirror.owner, null, 'nothing of the sea can be seen');
  assert.equal(uniforms.uReflOn.value, 0);
  assert.equal(renders(), 0, 'the pass is not drawn');
  const samples = 9 * 9,
    bearings = new Set();
  for (let x = -200; x <= 200; x += 50)
    for (let z = -500; z >= -900; z -= 50) bearings.add(Math.floor(((Math.atan2(z, x) + Math.PI) * 360) / (2 * Math.PI)));
  assert.ok(reads <= bearings.size * 16, `${reads} reads for ${bearings.size} bearings, not ${samples * 5} for the samples`);
  assert.ok(bearings.size < samples, 'the samples share bearings');
  assert.ok(reads > bearings.size, 'each bearing is read outward');
  // The same shore without the hill is in view, and what was read is read again for the new frame.
  reads = 0;
  pass.unregisterWater('sea');
  const open = seaPass(
    () => {
      reads++;
      return -4;
    },
    grid(-200, 200, -500, -900, 50),
  );
  open.pass.renderMirror({ activeSpace: 'land', frame: 1 });
  assert.equal(open.pass.mirror.ownerId, 'sea');
  assert.ok(open.uniforms.uReflOn.value > 0.9);
  assert.equal(open.renders(), 1);
  assert.ok(reads > 0);
  pass.dispose();
  open.pass.dispose();
});

test('water nearer than the far reads keeps its own line of sight', () => {
  let reads = 0;
  const groundAt = () => {
    reads++;
    return 0;
  };
  // a pond 30 to 80 m out, four patches of it in view: each has the ground read five times along its own line
  const { pass } = seaPass(groundAt, [-5, -50, 5, -50, -5, -80, 5, -80], {
    patchArea: 100,
    spec: { level: 0.5 },
  });
  pass.renderMirror({ activeSpace: 'land', frame: 1 });
  assert.equal(pass.mirror.ownerId, 'sea');
  // once for the eye's own clearance over the ground, then five times along each line
  assert.equal(reads, 1 + 4 * 5);
  // the pond behind its own bank 12 to 20 m out, 14 m high, from an eye 15 m above it: hidden
  reads = 0;
  pass.unregisterWater('sea');
  const hidden = seaPass(
    (_x, z) => {
      reads++;
      return z < -12 && z > -20 ? 14 : 0;
    },
    [-5, -50, 5, -50, -5, -80, 5, -80],
    { patchArea: 100, spec: { level: 0.5 } },
  );
  hidden.pass.renderMirror({ activeSpace: 'land', frame: 1 });
  assert.equal(hidden.pass.mirror.owner, null);
  assert.equal(hidden.renders(), 0);
  pass.dispose();
  hidden.pass.dispose();
});

test('water that covers less than a hundredth of a percent of the view is not looked for', () => {
  const far = seaPass(() => -4, [0, -4000], { patchArea: 10000, fadeDistance: [3000, 5000], altitudeFade: [260, 430] });
  far.pass.renderMirror({ activeSpace: 'land', frame: 1 });
  assert.equal(far.pass.mirror.owner, null, 'a hectare of water four kilometres out is under the share');
  assert.equal(far.renders(), 0);
  const near = seaPass(() => -4, [0, -700], { patchArea: 10000, fadeDistance: [3000, 5000], altitudeFade: [260, 430] });
  near.pass.renderMirror({ activeSpace: 'land', frame: 1 });
  assert.equal(near.pass.mirror.ownerId, 'sea', 'the same water at 700 m is over it');
  assert.equal(near.renders(), 1);
  far.pass.dispose();
  near.pass.dispose();
});

test("the pass is not drawn when none of the water's cells meet the frame", () => {
  const camera = new THREE.PerspectiveCamera(65, 1.6, 0.25, 6000),
    renderer = createMockRenderer(),
    pass = createPlanarReflection({ camera, renderer, scene: new THREE.Scene(), drawnSize: () => [800, 500] }),
    uniforms = makeUniforms(0);
  camera.position.set(0, 4, 0);
  camera.lookAt(0, 0, -20);
  // the sample lies within the margin past the frame's right edge and is near, so it counts; its cell lies wholly beyond it
  const body = pass.registerWater({
    id: 'channel',
    space: 'land',
    level: 0,
    bounds: { minX: 15, maxX: 40, minZ: -40, maxZ: -15 },
    samplePoints: [21.5, -20],
    patchArea: 400,
    waterCells: new Float32Array([40, -25]),
    cellSize: 10,
    fadeDistance: [2000, 2600],
    altitudeFade: [260, 430],
    uniforms,
    groundAt: () => -4,
  });
  pass.renderMirror({ activeSpace: 'land', frame: 1 });
  assert.equal(renderer.calls.filter(call => call.kind === 'render').length, 0, 'nothing on screen can look the reflection up');
  assert.equal(pass.mirror.on, false);
  assert.equal(uniforms.uReflOn.value, 0);
  // a cell that meets the frame has the pass drawn
  body.waterCells = new Float32Array([14, -25]);
  delete body._cells;
  pass.renderMirror({ activeSpace: 'land', frame: 2 });
  assert.equal(renderer.calls.filter(call => call.kind === 'render').length, 1);
  assert.ok(uniforms.uReflOn.value > 0.9);
  pass.dispose();
});
