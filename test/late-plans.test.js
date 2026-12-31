import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';

import { setDown } from '../geometry/premises/set-down.js';
import { createSpaces } from '../motion/solids/spaces.js';
import { createWorldComers, keepWith } from '../motion/visitor/world-comers.js';
import { cityUniforms } from '../rendering/towns/city-material.js';
import { worldJobs } from '../rendering/world/world-jobs.js';
import { standWorldPremises } from '../rendering/world/world-premises.js';
import { createPool } from '../runtime/workers/pool.js';
import { attachWorker } from '../runtime/workers/worker.js';
import { SMALL_HOUSE } from './walk-in-plan.js';

const frame = () => new Promise(resolve => setTimeout(resolve, 0));

function worldOf(t) {
  const { port1, port2 } = new MessageChannel(),
    worldGroup = new THREE.Group(),
    comers = createWorldComers(),
    asked = [],
    jobs = Object.fromEntries(Object.entries(worldJobs()).map(([job, work]) => [job, input => (asked.push(job), work(input))]));
  t.after(() => port1.close());
  port1.terminate = () => port1.close();
  attachWorker({ port: port2, jobs });
  keepWith(worldGroup, comers);
  return {
    ...{ worldGroup, comers, asked, workers: createPool({ startWorkers: () => [port1], idleMs: 1 }) },
    spaces: createSpaces({ id: 'land', bound: 2000, ground: () => 0, ceiling: () => 60, waterLevel: -90 }),
    camera: new THREE.PerspectiveCamera(60, 1.6, 0.1, 5000),
    land: { uniforms: cityUniforms() },
    sky: {
      getHour: () => 12,
      env: { day: 1, horizon: new THREE.Color(0.5, 0.6, 0.7), zenith: new THREE.Color(0.1, 0.2, 0.5) },
    },
  };
}

test('the outside of a house comes from a worker, and the plan of its rooms is read for whoever comes near, before they are at the door', async t => {
  const world = worldOf(t),
    plans = [0, 900].map((x, i) => ({ ...SMALL_HOUSE, name: `House ${i}`, at: [x, 0] })),
    premises = standWorldPremises(world, { plans }),
    [near, far] = premises.buildings,
    isRead = ({ building }) => 'walls' in building;
  assert.equal(near.building, null, 'the page has read nothing');
  await premises.ready;
  assert.equal(world.asked.filter(job => job === 'house shell').length, 2);
  assert.ok(near.group.children.some(({ geometry }) => geometry?.index.count > 0));
  assert.ok(premises.doorOf({ x: 10, z: 6 }), 'its doors are known from afar');
  async function goTo(x, z) {
    world.camera.position.set(x, 1.7, z);
    premises.update(1 / 60);
    world.comers.follow(1 / 60, world.camera.position);
    await frame();
  }
  for (let i = 0; i < 20; i++) await goTo(10, 400);
  assert.ok(!isRead(near) && !isRead(far));
  let metres = Infinity;
  for (let z = 400; z > 14; z -= 0.5) {
    await goTo(10, z);
    if (metres === Infinity && isRead(near)) metres = z - 12;
  }
  assert.ok(metres > 60 && metres < 300, `read ${metres} m before the house`);
  assert.ok(near.doors.length > 0 && !isRead(far));
  for (let i = 0; i < 300 && !near.told.seen; i++) await goTo(10, 14);
  assert.ok(near.told.seen > 0, 'and one sees into it');
  premises.dispose();
});

test('a wall of a turned house faces the way it is turned, however its direction was rounded', () => {
  const normal = Int8Array.from([1, 2, 3, 4].flatMap(() => [112, 0, -61, 0])),
    { normal: turned } = setDown({ position: new Float32Array(12), normal, faces: 1 }, { at: [0, 0], y: 0, turn: Math.atan2(-61, 112) });
  assert.deepEqual([...turned.slice(0, 4)], [127, 0, 0, 0]);
});
