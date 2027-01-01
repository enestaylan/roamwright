import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';

import { readBuilding } from '../geometry/premises/building-plan.js';
import { setDown } from '../geometry/premises/set-down.js';
import { createSpaces } from '../motion/solids/spaces.js';
import { createWorldComers, keepWith } from '../motion/visitor/world-comers.js';
import { drawDoor } from '../rendering/premises/drawn-door.js';
import { WALK_IN } from '../rendering/premises/walk-in-building.js';
import { createWalkInKit } from '../rendering/premises/walk-in-kit.js';
import { createWalkInRooms } from '../rendering/premises/walk-in-rooms.js';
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
    workers = createPool({ startWorkers: () => [port1], idleMs: 1e6 }),
    jobs = Object.fromEntries(Object.entries(worldJobs()).map(([job, work]) => [job, input => (asked.push(job), work(input))]));
  t.after(() => workers.setIdleMs(0)); // or it waits for work, and the test's process with it
  port1.terminate = () => port1.close();
  attachWorker({ port: port2, jobs });
  keepWith(worldGroup, comers);
  return {
    ...{ worldGroup, comers, asked, workers },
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

test('who is set down before a window finds the rooms behind it, and for whoever walks up its picture gives way softly', async t => {
  const world = worldOf(t),
    premises = standWorldPremises(world, { plans: [{ ...SMALL_HOUSE, name: 'House', at: [0, 0] }] }),
    [house] = premises.buildings,
    eye = { x: 10, y: 1.7, z: 20 };
  await premises.ready;
  const [, , before, fading] = house.group.children.filter(({ isMesh }) => isMesh),
    facesOf = mesh => (mesh.visible ? mesh.geometry.drawRange.count / 6 : 0);
  function draw() {
    premises.update(1 / 60);
    world.comers.follow(1 / 60, world.camera.position);
    return frame();
  }
  world.camera.position.set(10, 1.7, 700);
  world.camera.updateMatrixWorld();
  await draw();
  const drawing = setInterval(draw, 4);
  await world.comers.readyBefore({ ...eye, look: { x: 10, z: 0 } });
  clearInterval(drawing);
  world.camera.position.set(eye.x, eye.y, eye.z);
  world.camera.updateMatrixWorld();
  await draw();
  const seenThrough = facesOf(before);
  assert.ok(seenThrough > 0, 'one sees into it in the first frame');
  assert.equal(facesOf(fading), 0, 'and nothing fades');
  // who comes on foot from where its windows are painted
  for (let z = 60; z >= 20; z -= 0.25) {
    world.camera.position.set(10, 1.7, z);
    world.camera.updateMatrixWorld();
    await draw();
    if (facesOf(before)) break;
  }
  assert.ok(facesOf(fading) >= facesOf(before), 'the picture is there still');
  const { material } = fading;
  let last = material.opacity;
  for (let i = 0; i < 40; i++) {
    await draw();
    assert.ok(last - material.opacity < 0.1, 'little by little');
    last = material.opacity;
  }
  assert.equal(facesOf(fading), 0);
  premises.dispose();
});

test('who jumps into a house stands in a furnished room, on whatever floor and however long the workers are at other work', async t => {
  const world = worldOf(t),
    premises = standWorldPremises(world, { plans: [{ ...SMALL_HOUSE, name: 'House', at: [0, 0] }] }),
    [house] = premises.buildings,
    office = { x: 3, y: 3.4 + 1.7, z: 10 },
    furnished = [];
  await premises.ready;
  world.camera.position.set(10, 1.7, 700);
  function draw() {
    world.camera.updateMatrixWorld();
    premises.update(1 / 60);
    world.comers.follow(1 / 60, world.camera.position);
  }
  draw();
  const run = world.workers.run;
  world.workers.run = async (job, input, ...how) => {
    await new Promise(resolve => setTimeout(resolve, 900)); // longer than anybody waits before a house
    const made = await run(job, input, ...how);
    if (job === 'room furniture') furnished.push(input.id);
    return made;
  };
  const drawing = setInterval(draw, 4);
  assert.ok(world.comers.isWithin(office) && !world.comers.isWithin({ ...office, y: 40 }) && !world.comers.isWithin({ ...office, z: 20 }));
  await world.comers.readyBefore({ ...office, look: { x: 3, y: office.y, z: 0 } });
  clearInterval(drawing);
  world.camera.position.set(office.x, office.y, office.z);
  world.camera.lookAt(3, office.y, 0);
  draw();
  assert.ok(house.told.within && house.told.seen > 0);
  const { id } = house.whole().rooms.find(({ name }) => name === 'office');
  assert.ok(furnished.includes(id), `furnished are ${furnished}, one stands in ${id}`);
  premises.dispose();
});

test('an opening upstairs starts the light during loading and uses it again in the first frame', async t => {
  const world = worldOf(t);
  world.camera.position.set(3, 5.1, 10);
  world.camera.lookAt(0, 5.1, 10);
  const premises = standWorldPremises(world, { plans: [SMALL_HOUSE, { ...SMALL_HOUSE, at: [300, 0] }] }),
    [house, other] = premises.buildings,
    jobs = () => world.asked.filter(job => job === 'room light').length;
  t.after(() => premises.dispose());
  await premises.ready;
  await house.settle();
  const first = jobs();
  assert.ok(first > 0, 'the room starts before the first draw');
  assert.ok(!('walls' in other.building), 'a distant house stays closed');
  await world.comers.readyBefore({ x: 3, y: 5.1, z: 10, look: { x: 0, y: 5.1, z: 10 } });
  await house.settle();
  assert.equal(jobs(), first, 'the same view needs no further bake');
});

test('the first view waits for its own light, even without seats, and never for its neighbour or an earlier visit', async t => {
  const { workers, camera, worldGroup } = worldOf(t),
    plan = {
      ...SMALL_HOUSE,
      cellars: 0,
      storeys: [
        {
          height: 3,
          rooms: {
            cut: 'x',
            at: [10],
            parts: [
              { name: 'empty', doors: [{ at: [5, 12] }] },
              { name: 'office', use: 'office', doors: [{ at: [15, 12] }] },
            ],
          },
        },
      ],
    },
    building = readBuilding(plan),
    upload = Promise.withResolvers(),
    sent = Promise.withResolvers(),
    kit = createWalkInKit({
      workers,
      mirrored: null,
      toCard() {
        sent.resolve();
        return upload.promise;
      },
    }),
    stands = new THREE.Group(),
    seated = Promise.withResolvers(),
    shown = new Set(),
    rooms = createWalkInRooms({
      building,
      plan,
      kit,
      stands,
      parent: worldGroup,
      far: WALK_IN,
      yieldFrame: async () => {},
      house: {
        frame: { cos: 1, sin: 0 },
        told: {},
        hold() {},
        prismsOf: solids => solids,
        onSeats: { come: seated.resolve, changed() {} },
        glaze(canSee) {
          shown.clear();
          for (const { id } of building.cells) if (canSee(id)) shown.add(id);
        },
      },
    });
  t.after(() => {
    rooms.dispose();
    kit.dispose();
  });
  t.after(upload.resolve);
  function holdLight() {
    const started = Promise.withResolvers(),
      release = Promise.withResolvers();
    const bake = kit.bakeWorker;
    kit.bakeWorker = async (...args) => {
      kit.bakeWorker = bake;
      const made = await bake(...args);
      started.resolve();
      await release.promise;
      return made;
    };
    t.after(release.resolve);
    return { started: started.promise, finish: release.resolve };
  }
  function face(eye) {
    camera.position.set(...eye);
    camera.lookAt(eye[0], eye[1], 0);
    camera.updateMatrixWorld();
  }
  function ready(eye) {
    face(eye);
    return rooms.readyFor(camera, eye);
  }
  function draw(eye, away) {
    face(eye);
    rooms.update(4, { camera, bodies: [] }, { eye, away, isNear: away < 50, coming: null, hasLeapt: true });
  }
  const empty = [5, 1.6, 8],
    office = [15, 1.6, 8],
    window = [5, 1.6, 14],
    first = holdLight();
  assert.equal(ready(empty), false);
  await first.started;
  draw(window, 2);
  assert.equal(shown.size, 0, 'the pane stays painted while the bare walls wait for light');
  assert.equal(ready(empty), false, 'an empty room also needs light');
  draw([10, 1.6, 300], 288);
  const next = holdLight();
  ready(empty);
  await next.started;
  first.finish();
  await new Promise(setImmediate); // let the first visit's completion run
  assert.equal(ready(empty), false, 'the former room cannot open its replacement');
  next.finish();
  await rooms.settle();
  const adjacent = holdLight(),
    hurry = workers.hurry,
    run = workers.run;
  let urgent = false,
    priority = false,
    uploaded = false,
    refused = false;
  workers.hurry = ask =>
    hurry(() => {
      urgent = true;
      try {
        return ask();
      } finally {
        urgent = false;
      }
    });
  workers.run = (job, ...args) => {
    if (job === 'room light') {
      priority ||= urgent;
      if (uploaded && !refused) {
        refused = true;
        return Promise.reject(new Error('work declined'));
      }
    }
    return run(job, ...args);
  };
  ready(office);
  await sent.promise;
  await new Promise(setImmediate);
  assert.ok(priority, 'the walls go first on the workers while the chairs are sent to the card');
  assert.equal(ready(office), false);
  await adjacent.started;
  uploaded = true;
  upload.resolve();
  await seated.promise;
  await new Promise(setImmediate);
  assert.ok(refused, 'the fittings start before the walls finish, with the page taking a refused job');
  assert.equal(ready(office), false, 'the chairs alone are not enough');
  assert.ok(ready(empty), 'the hidden neighbour does not hold the visitor');
  adjacent.finish();
  await rooms.settle();
  assert.ok(ready(office));
  draw(window, 2);
  assert.ok(shown.has(building.rooms[0].cell));
  const officeMeshes = stands.getObjectByName('office').children.filter(mesh => mesh.geometry.attributes.aInteriorSky);
  assert.ok(officeMeshes.length > 1);
  for (const { geometry } of officeMeshes) {
    for (const name of ['aInteriorSky', 'aInteriorLamp']) assert.ok(geometry.attributes[name].version > 0, name);
  }
});

test('a door is lit over some frames as it would be at once, and what comes later than the next light is let go', async () => {
  const building = readBuilding(SMALL_HOUSE),
    door = building.doors.find(({ name }) => name === 'beside'),
    materials = new Proxy({}, { get: () => new THREE.MeshBasicMaterial() }),
    light = { bounds: { x0: 6, x1: 14, y0: 0, y1: 3.4, z0: 0, z1: 12 }, occluders: [], windows: [], lamps: [{ x: 10, y: 3, z: 8 }] },
    [now, soon] = [0, 1].map(() => drawDoor({ door, building, materials })),
    lampsOf = ({ group }) => {
      const all = [];
      group.traverse(({ geometry }) => all.push(...(geometry?.getAttribute('aInteriorLamp')?.array ?? [])));
      return all;
    },
    how = { yieldFrame: frame };
  now.lightBy([light, light]);
  const first = soon.lightSoon([light, light], how),
    before = lampsOf(soon);
  assert.ok(before.length > 0 && before.every(value => value > 0), 'it is not dark meanwhile');
  const second = soon.lightSoon([light, light], how);
  await Promise.all([first, second]);
  assert.deepEqual(lampsOf(soon), lampsOf(now));
});

test('a wall of a turned house faces the way it is turned, however its direction was rounded', () => {
  const normal = Int8Array.from([1, 2, 3, 4].flatMap(() => [112, 0, -61, 0])),
    { normal: turned } = setDown({ position: new Float32Array(12), normal, faces: 1 }, { at: [0, 0], y: 0, turn: Math.atan2(-61, 112) });
  assert.deepEqual([...turned.slice(0, 4)], [127, 0, 0, 0]);
});
