import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createHash } from '../math/numbers/random.js';
import { createCastManager } from '../motion/films/cast-manager.js';
import { createCastStage } from '../rendering/films/cast-stage.js';
import { FIGURE_HEIGHT } from '../index.js';

// One actor at the square's middle, built and in a scene; the camera stands 10 m off and looks at it or away from it for
// `frames` frames of 1/60 s. Returns how many times it was posed and the time it was posed for in all.
async function posed(sight, { lookAt = true, frames = 8 } = {}) {
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.2, 1000),
    shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(90), 3));
  const stage = createCastStage({
    scene,
    buildFigure() {
      const group = new THREE.Group(),
        hi = new THREE.Mesh(shape, new THREE.MeshBasicMaterial());
      group.add(hi);
      return { group, hi, lo: null, kind: 'human', height: FIGURE_HEIGHT, nearBuilt: true };
    },
    buildNearBody: () => shape,
    warmShaders: () => Promise.resolve(),
    getWarmMaterials: () => null,
    handOver: { anyFrameDrawn: () => true, heldBytes: () => 0, countHanded: () => {}, frameFull: () => false },
    painted: () => Promise.resolve(),
  });
  const poses = { count: 0, time: 0 };
  let elapsed = 0;
  const cast = createCastManager({
    stage,
    camera,
    getElapsed: () => elapsed,
    getSpaceId: () => 'world',
    getSpace: () => ({ origin: { x: 0, z: 0 }, ground: () => 0 }),
    isSpaceBuilt: () => true,
    resolvePlace: () => ({ x: 0, z: 0 }),
    worldGround: () => 0,
    hash: createHash(12),
    motion: {
      applyActorLinks: () => {},
      clearActorLinks: () => {},
      faceTo: () => {},
      newMove: (_a, x, z, dur) => ({ x, z, dur }),
      poseActor: (_a, _i, dt) => {
        poses.count++;
        poses.time += dt;
      },
      setAfoot: () => {},
      takePose: () => {},
      travel: a => (a.y = 0),
    },
    sight,
  });
  cast.buildActors({ herald: { look: { h: 1 }, home: { at: 'square', d: [0, 0] } } });
  await cast.prepareCast(['herald']);
  const herald = cast.actors.herald;
  herald.inScene = true;
  camera.position.set(0, 1.7, 10);
  camera.lookAt(0, 1, lookAt ? 0 : 20);
  for (let k = 0; k < frames; k++) {
    elapsed += 1 / 60;
    cast.updateActors(1 / 60);
  }
  return { ...poses, x: herald.x, z: herald.z, drawn: herald.group.visible };
}

test('by default every seen actor is posed every frame, on screen or off', async () => {
  for (const lookAt of [true, false]) {
    const { count, time, drawn } = await posed({}, { lookAt });
    assert.equal(drawn, true);
    assert.equal(count, 8);
    assert.ok(Math.abs(time - 8 / 60) < 1e-9);
  }
});

test('an actor on screen is posed every frame whatever the sparing', async () => {
  const { count, time } = await posed({ offScreenPoseEvery: 4 }, { lookAt: true });
  assert.equal(count, 8);
  assert.ok(Math.abs(time - 8 / 60) < 1e-9);
});

test('an actor behind the camera is posed one frame in every, for the time of the frames it was spared', async () => {
  const { count, time, drawn } = await posed({ offScreenPoseEvery: () => 4 }, { lookAt: false, frames: 8 });
  assert.equal(drawn, true); // still drawn (its shadow, a mirror): only its posing is spared
  assert.equal(count, 2);
  // what it was owed is given to it when it is posed: over 8 frames, one less turn than it was owed at most
  assert.ok(time <= 8 / 60 + 1e-9 && time >= 5 / 60 - 1e-9, `posed for ${time}`);
});
