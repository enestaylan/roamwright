import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { PLOUGHMAN_STANCE, createCrowdLifecycle, createFootShadows, createPloughTeam, mulberry32, posePloughman } from '../index.js';

test('createFootShadows culls past reach and fades smoothly with distance', () => {
  const scene = new THREE.Scene();
  const foot = createFootShadows({ scene, capacity: 16, reach: 40, fadeFrom: 0.7 });
  assert.equal(scene.children.length, 1);
  assert.equal(foot.mesh.name, 'Foot shade');
  assert.equal(foot.mesh.renderOrder, 2);

  foot.begin();
  foot.add(1, 0, 2, 1.2, 0, 1);
  foot.add(3, 0, 4, 1.0, 34 * 34, 1);
  foot.add(5, 0, 6, 1.0, 40 * 40, 1); // omitted
  foot.end();

  assert.equal(foot.mesh.geometry.instanceCount, 2);
  const intensities = foot.mesh.geometry.attributes.intensity.array;
  assert.equal(intensities[0], 1);
  assert.ok(intensities[1] > 0.1 && intensities[1] < 0.9, 'mid-fade intensity');
  assert.equal(foot.mesh.geometry.attributes.contact.array[3], Math.fround(0.6), 'half size radius');
  foot.dispose();
  assert.equal(scene.children.length, 0);
});

test('createPloughTeam and posePloughman build yoked oxen, plough gear and lazy ploughman', () => {
  const camera = new THREE.PerspectiveCamera();
  const oxen = new THREE.BoxGeometry(0.6, 1.2, 1.8);
  const built = [];
  const makePart = () => new THREE.Group();
  const buildFigure = (look, seed) => {
    built.push({ look, seed });
    return {
      group: new THREE.Group(),
      root: makePart(),
      armL: makePart(),
      armR: makePart(),
      foreL: makePart(),
      foreR: makePart(),
      legL: makePart(),
      legR: makePart(),
      shinR: makePart(),
      head: makePart(),
    };
  };
  const team = createPloughTeam({ oxen, random: mulberry32(42), camera, buildFigure, seenDistance: 100 });
  team.position.set(10, 0, 10);
  const [gear, pair] = team.children;
  assert.equal(pair.count, 2);

  // Too far: ploughman stays unbuilt.
  camera.position.set(200, 5, 10);
  gear.onBeforeRender();
  assert.equal(built.length, 0);

  // Within range: builds once and poses cleanly.
  camera.position.set(15, 2, 10);
  gear.onBeforeRender();
  gear.onBeforeRender();
  assert.equal(built.length, 1);
  assert.equal(team.children.length, 3);
  assert.equal(team.children[2].position.z, PLOUGHMAN_STANCE.z);

  // Direct posePloughman check.
  const direct = buildFigure({}, 9);
  posePloughman(direct);
  assert.equal(direct.armL.rotation.x, PLOUGHMAN_STANCE.armX);
  assert.equal(direct.legL.rotation.x, PLOUGHMAN_STANCE.legLX);
  oxen.dispose();
});

test('createCrowdLifecycle prepares far figures, bakes walks and batches crowds idempotently', async () => {
  const crowds = [];
  const events = [];
  let active = null;
  let resolveWalker;
  const walkerDone = new Promise(resolve => {
    resolveWalker = resolve;
  });
  const batchManager = {
    get batches() {
      return active;
    },
    setBatches(b) {
      active = b;
      events.push(['set', b.groupCount]);
    },
    bakeWalksOnce(fars) {
      events.push(['bake', fars.length]);
    },
    buildCrowdBatches(fars, all) {
      events.push(['build', fars.length, all.length]);
      return { groupCount: all.length };
    },
    walkerOrdered: () => walkerDone,
  };
  const lifecycle = createCrowdLifecycle({ batchManager, crowds, groundAt: () => 2 });
  const pending = lifecycle.prepareWhenReady();
  resolveWalker();
  await pending;
  assert.deepEqual(events, [['bake', 2]]);

  lifecycle.addCrowd([{ ax: 0, az: 0, bx: 4, bz: 0, sp: 1.1, ph: 0, s: 1 }], [0xaa5533], 0, 0, 90, 'city');
  lifecycle.batchCrowds();
  lifecycle.batchCrowds(); // idempotent when count matches
  assert.deepEqual(events, [
    ['bake', 2],
    ['bake', 2],
    ['build', 2, 1],
    ['set', 1],
  ]);
  lifecycle.addCrowd([{ ax: 1, az: 1, bx: 2, bz: 1, sp: 1, ph: 0, s: 1 }], [0xaa5533], 0, 0, 90, 'city', null, 'room');
  lifecycle.batchCrowds();
  assert.equal(lifecycle.releaseSpace('room'), 1);
  assert.equal(lifecycle.releaseSpace('room'), 0);
  assert.equal(crowds.length, 1);
  assert.deepEqual(events.slice(-4), [
    ['set', 2],
    ['bake', 2],
    ['build', 2, 1],
    ['set', 1],
  ]);
  lifecycle.clearFarFigures();
});
