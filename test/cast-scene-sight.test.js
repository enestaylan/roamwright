import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createHash } from '../math/numbers/random.js';
import { createCastManager } from '../motion/films/cast-manager.js';
import { createCastStage } from '../rendering/films/cast-stage.js';
import { FIGURE_HEIGHT } from '../index.js';

// One actor, built near, called into a scene; the camera then stands `metres` off along z, and `read` tells what is drawn.
async function sceneActorDrawn(sight, distances, read = herald => (herald.hi.visible ? 'near' : 'far'), look = { h: 1 }) {
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(68, 16 / 9, 0.2, 1000),
    geometry = corners => {
      const shape = new THREE.BufferGeometry();
      shape.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(corners * 3), 3));
      return shape;
    };
  const stage = createCastStage({
    scene,
    buildFigure(look, _seed, near) {
      const group = new THREE.Group(),
        hi = new THREE.Mesh(near ? geometry(60) : new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()),
        lo = new THREE.Mesh(geometry(30), new THREE.MeshBasicMaterial());
      hi.visible = near;
      lo.visible = !near;
      hi.castShadow = lo.castShadow = true;
      group.add(hi, lo);
      return { group, hi, lo, kind: 'human', height: FIGURE_HEIGHT, nearBuilt: !!near };
    },
    buildNearBody: () => geometry(60),
    warmShaders: () => Promise.resolve(),
    getWarmMaterials: () => null,
    handOver: { anyFrameDrawn: () => true, heldBytes: () => 0, countHanded: () => {}, frameFull: () => false },
    painted: () => Promise.resolve(),
  });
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
      poseActor: () => {},
      setAfoot: () => {},
      takePose: () => {},
      travel: a => (a.y = 0),
    },
    sight,
  });
  cast.buildActors({ herald: { look, home: { at: 'square', d: [0, 0] } } });
  await cast.prepareCast(['herald']);
  const herald = cast.actors.herald;
  herald.inScene = true;
  const drawn = [];
  for (const metres of distances) {
    camera.position.set(0, 1.7, metres);
    elapsed += 1;
    cast.updateActors(0.016);
    drawn.push(read(herald));
  }
  return drawn;
}

test('by default a scene draws its whole cast near, however far off', async () => {
  assert.deepEqual(await sceneActorDrawn({}, [10, 60, 200]), ['near', 'near', 'near']);
});

test('given a scene body range, an actor in a scene is drawn far beyond it and near again within it, with slack between', async () => {
  // out at 60 m, back in at 32 m (inside the leave edge but not the enter edge: still far), then at 25 m
  assert.deepEqual(await sceneActorDrawn({ sceneBodyRange: [30, 34] }, [10, 33, 60, 32, 25]), ['near', 'near', 'far', 'far', 'near']);
  // a preset's range read each frame, given as a function; none while it gives none
  assert.deepEqual(await sceneActorDrawn({ sceneBodyRange: () => [30, 34] }, [10, 60]), ['near', 'far']);
  assert.deepEqual(await sceneActorDrawn({ sceneBodyRange: () => null }, [10, 60]), ['near', 'near']);
  // a single number enters there and leaves an eighth further; Infinity is all of it near
  assert.deepEqual(await sceneActorDrawn({ sceneBodyRange: 24 }, [10, 26, 28, 25, 23]), ['near', 'near', 'far', 'far', 'near']);
  assert.deepEqual(await sceneActorDrawn({ sceneBodyRange: Infinity }, [10, 200]), ['near', 'near']);
});

test('given a cast distance, an actor beyond it draws into no shadow map, and casts again within it', async () => {
  const casting = herald => [herald.hi.castShadow, herald.lo.castShadow].join();
  assert.deepEqual(await sceneActorDrawn({}, [10, 200], casting), ['true,true', 'true,true']);
  assert.deepEqual(await sceneActorDrawn({ castWithin: () => 30 }, [10, 60, 20], casting), ['true,true', 'false,false', 'true,true']);
});

test('a look given its own sight is drawn that far in a scene, past the scene radius every other figure keeps to', async () => {
  const shown = herald => (herald.group.visible ? 'shown' : 'hidden');
  assert.deepEqual(await sceneActorDrawn({}, [300, 600, 900], shown), ['shown', 'hidden', 'hidden']);
  assert.deepEqual(await sceneActorDrawn({}, [300, 600, 900], shown, { h: 1, sight: 800 }), ['shown', 'shown', 'hidden']);
});
