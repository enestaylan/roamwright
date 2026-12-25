import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createPlanarReflection } from '../rendering/mirrors/planar-reflection.js';
import { squaresOver } from '../rendering/mirrors/planar-reflection-options.js';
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

test('planar reflection culls flat wide meshes outside the water mask using boundingBox and scissored clears stay tight', () => {
  const camera = new THREE.PerspectiveCamera(65, 1.6, 0.25, 6000),
    renderer = createMockRenderer(),
    scene = new THREE.Scene(),
    pass = createPlanarReflection({ camera, renderer, scene, drawnSize: () => [800, 500] }),
    uniforms = makeUniforms(0);
  camera.position.set(0, 40, 0);
  camera.lookAt(0, 0, -400);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();

  // Water only on the far left (-x), none on the right (+x).
  pass.registerWater({
    id: 'bay',
    space: 'land',
    level: 0,
    bounds: { minX: -500, maxX: -100, minZ: -600, maxZ: -150 },
    samplePoints: grid(-450, -150, -200, -550, 50),
    waterCells: new Float32Array([-300, -400, -220, -400]),
    cellSize: 80,
    patchArea: 2500,
    fadeDistance: [2000, 2600],
    altitudeFade: [260, 430],
    uniforms,
    groundAt: () => -4,
  });

  // Wide flat mesh on the right (+x) whose bounding sphere would leak across x=0, and a submerged mesh below y=0.
  const farRight = new THREE.Mesh(new THREE.BoxGeometry(200, 4, 200), new THREE.MeshBasicMaterial());
  farRight.geometry.computeBoundingBox();
  farRight.geometry.computeBoundingSphere();
  farRight.position.set(220, 2, -350);
  farRight.updateMatrixWorld();

  const submerged = new THREE.Mesh(new THREE.BoxGeometry(100, 4, 100), new THREE.MeshBasicMaterial());
  submerged.geometry.computeBoundingBox();
  submerged.geometry.computeBoundingSphere();
  submerged.position.set(-250, -5, -350);
  submerged.updateMatrixWorld();

  const aboveBay = new THREE.Mesh(new THREE.BoxGeometry(40, 20, 40), new THREE.MeshBasicMaterial());
  aboveBay.geometry.computeBoundingBox();
  aboveBay.geometry.computeBoundingSphere();
  aboveBay.position.set(-250, 10, -350);
  aboveBay.updateMatrixWorld();

  // Dynamic frustumCulled=false mesh carrying userData.mirrorBox on the right side is also culled.
  const dynamicCrowd = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
  dynamicCrowd.frustumCulled = false;
  dynamicCrowd.userData.mirrorBox = new THREE.Box3(new THREE.Vector3(200, 0, -360), new THREE.Vector3(240, 4, -320));
  dynamicCrowd.updateMatrixWorld();

  // Foreground mesh straddling the camera near plane (z = -60..+40) low on the ground (y = 0..4) projects far below the bay mask.
  const foreground = new THREE.Mesh(new THREE.BoxGeometry(80, 4, 100), new THREE.MeshBasicMaterial());
  foreground.geometry.computeBoundingBox();
  foreground.geometry.computeBoundingSphere();
  foreground.position.set(0, 2, -10);
  foreground.updateMatrixWorld();

  scene.add(farRight, submerged, aboveBay, dynamicCrowd, foreground);
  const seenInMirror = {};
  const origRender = renderer.render;
  renderer.render = (s, c) => {
    seenInMirror.farRight = farRight.visible;
    seenInMirror.submerged = submerged.visible;
    seenInMirror.aboveBay = aboveBay.visible;
    seenInMirror.dynamicCrowd = dynamicCrowd.visible;
    seenInMirror.foreground = foreground.visible;
    origRender(s, c);
  };

  pass.renderMirror({ activeSpace: 'land', frame: 1 });
  assert.equal(seenInMirror.farRight, false, 'flat mesh on right is culled by tight AABB against left bay mask');
  assert.equal(seenInMirror.submerged, false, 'mesh wholly below water level is culled');
  assert.equal(seenInMirror.aboveBay, true, 'mesh standing above the bay stays visible in the mirror');
  assert.equal(seenInMirror.dynamicCrowd, false, 'frustumCulled=false mesh with mirrorBox outside mask is culled');
  assert.equal(seenInMirror.foreground, false, 'near-plane-straddling foreground box below water strip is culled via edge clipping');
  assert.equal(farRight.visible, true, 'culled meshes are restored after the mirror pass');
  assert.equal(submerged.visible, true);
  assert.equal(dynamicCrowd.visible, true);
  assert.equal(foreground.visible, true);

  // Second consecutive partial frame clears via scissor rather than full-target clear.
  let secondClearScissored = null;
  const origClear = renderer.clear;
  renderer.clear = () => {
    secondClearScissored = pass.mirror.rt.scissorTest;
    origClear();
  };
  pass.renderMirror({ activeSpace: 'land', frame: 2 });
  assert.equal(secondClearScissored, true, 'consecutive partial reflection frames use scissored dirty-rect clear');
  pass.dispose();
});

test('a stretch of water told by its squares is drawn while it is in the picture, and not while the eye looks away', () => {
  const stretch = { x0: -500, x1: 500, z0: 10, z1: 200 },
    squares = squaresOver(stretch, 48);
  let [least, most] = [Infinity, -Infinity];
  for (let i = 0; i < squares.length; i += 2) [least, most] = [Math.min(least, squares[i + 1]), Math.max(most, squares[i + 1] + 48)];
  assert.ok(squares.length === 2 * 21 * 4 && least === 10 && most >= 200);

  const camera = new THREE.PerspectiveCamera(50, 1.6, 0.25, 3000),
    renderer = createMockRenderer(),
    uniforms = makeUniforms(0),
    pass = createPlanarReflection({
      camera,
      renderer,
      scene: new THREE.Scene(),
      drawnSize: () => [800, 500],
      waterCells: () => squares,
      cellSize: 48,
    }),
    rendersLooking = z => {
      const before = renderer.calls.filter(({ kind }) => kind === 'render').length;
      camera.position.set(0, 30, 0);
      camera.lookAt(0, 20, z);
      camera.updateMatrixWorld();
      pass.renderPlane(uniforms, -4, 1, false, 1);
      return renderer.calls.filter(({ kind }) => kind === 'render').length - before;
    };
  assert.equal(rendersLooking(100), 1);
  assert.equal(uniforms.uReflOn.value, 1);
  assert.equal(rendersLooking(-100), 0);
  assert.equal(uniforms.uReflOn.value, 0);
});
