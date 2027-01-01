// Whoever sits, leans or queues is drawn once what they do so at stands, and comes into view with it.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createPlacesLaid } from '../motion/visitor/places-laid.js';
import { createWorldComers, keepWith } from '../motion/visitor/world-comers.js';
import { createCrowdSystem } from '../rendering/people/crowd-system.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { drawAround } from '../rendering/premises/drawn-around.js';
import { createWalkInBuilding } from '../rendering/premises/walk-in-building.js';
import { createWalkInKit } from '../rendering/premises/walk-in-kit.js';

const DINER = {
  name: 'Diner', at: [100, 0], turn: Math.PI / 2,
  outline: [[0, 0], [0, 8], [10, 8], [10, 0]],
  storeys: [{ height: 3, rooms: { name: 'room', doors: [{ at: [5, 8], wide: 1 }], things: [{ thing: 'chair', places: [[3, 3, 0]] }] } }],
  around: { things: [{ thing: 'chair', places: [[5, 12, 0], [2, 12, 0]] }] },
}; // prettier-ignore
const inWorld = ([x, z]) => ({ x: 100 + z, z: -x }); // the plan's metres, turned a quarter
const turns = () => new Promise(resolve => setTimeout(resolve, 2));

test('who sits before a house or in it is drawn with their chair and not before, and who walks by is always drawn', async () => {
  const parent = new THREE.Group(),
    comers = createWorldComers(),
    camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 900);
  keepWith(parent, comers);
  const onTheWay = []; // to the card
  const kit = createWalkInKit({ mirrored: new THREE.Texture(), toCard: () => new Promise(resolve => onTheWay.push(resolve)) }),
    house = createWalkInBuilding({ plan: DINER, kit, parent }),
    crowds = createCrowdSystem({
      ...{ scene: parent, camera },
      looks: [['plain', { person: {}, garb: 'tunic', hairStyle: 'long' }]], // (one body to make)
      byRole: { other: ['plain'] },
      ...{ getTime: () => 0, getLightDir: () => new THREE.Vector3(0, 1, 0), getSpace: () => ({ id: 'world', ground: () => 0 }) },
    }),
    [outside, inside, onGrass] = [[5, 12], [3, 3], [5, 30]].map(at => ({ ...inWorld(at), settled: 1, role: 'sit', yaw: 0 })), // prettier-ignore
    people = [outside, inside, onGrass].map(({ x, z, ...rest }) => ({ ...rest, x, z, ax: x, az: z, dir: 0, ground: 0, home: 1 }));
  crowds.addCrowd(people, { tones: [0x8c4b3a], x: 100, z: 0, range: 300, kind: 'plain' });
  crowds.build();
  camera.position.set(inWorld([5, 20]).x, 1.7, inWorld([5, 20]).z);
  camera.lookAt(inWorld([5, 0]).x, 1, inWorld([5, 0]).z);
  camera.updateMatrixWorld();
  const frame = () => {
      comers.follow(1 / 60, camera.position);
      house.update(1 / 60, { camera });
      crowds.updateCrowds();
      return crowds.crowds[0].list.map(({ share }) => share);
    },
    chairs = () => house.group.getObjectByName('around Diner').children.filter(({ visible }) => visible).length;
  assert.deepEqual(frame(), [0, 0, 1], 'nobody sits on nothing; the grass is there');
  while (!onTheWay.length) {
    await turns();
    frame();
  }
  assert.equal(chairs(), 0);
  assert.equal(frame()[0], 0, 'made is not laid');
  let began = 0;
  for (let i = 0; i < 400 && Math.min(...frame()) < 1; i++) {
    for (const arrive of onTheWay.splice(0)) arrive();
    await turns();
    const [share] = frame();
    if (share > 0 && share < 1) began++;
    if (share > 0) assert.ok(chairs() > 0, 'never without the chair');
  }
  assert.ok(began > 5, 'over some frames, not at a blow');
  assert.deepEqual(frame(), [1, 1, 1]);
  await turns();
  for (let i = 0; i < 9; i++) comers.places.slot(); // others come in after them by the same shares
  assert.deepEqual(frame(), [1, 1, 1], 'who has come stays');
  crowds.dispose();
  house.dispose();
});

test('of what is let go nobody is left behind sitting, and more things than have a share of their own come at once', () => {
  const places = createPlacesLaid(),
    bench = places.wait({ x: 4, z: 4, radius: 2 }),
    { changes } = places;
  bench.come();
  assert.equal(places.shareAt(4, 0, 4), 1);
  bench.again();
  assert.equal(places.shareAt(4, 0, 4), 0);
  assert.equal(places.shareAt(8, 0, 4), 1);
  assert.ok(places.changes > changes);
  const slots = Array.from({ length: 9 }, () => places.slot());
  assert.ok(slots[0] && slots.at(-1) === null);
  places.free(slots[0]);
  assert.ok(places.slot());
});

test('while all workers are busy the page lays the chairs round a house itself', { timeout: 20000 }, async () => {
  const building = readBuilding(DINER),
    material = new THREE.MeshBasicMaterial(),
    kit = { outside: material, clear: material, inside: new Proxy({}, { get: () => material }), furnisher: () => new Promise(() => {}) },
    around = drawAround({ building, around: DINER.around, kit, matrix: new THREE.Matrix4(), yieldFrame: turns });
  let barring = null;
  await around.stands(solids => (barring = solids));
  assert.ok(barring.length && around.group.children.length);
  around.dispose();
});

test('the walls of a room take some frames while nobody waits for them, and none to one who stands in the house', t => {
  let clock = 0;
  t.mock.method(performance, 'now', () => (clock += 2)); // a page on which each piece of work takes long
  const parent = new THREE.Group(),
    camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 900),
    kit = createWalkInKit({ mirrored: new THREE.Texture() }),
    framesFrom = at => {
      const house = createWalkInBuilding({ plan: DINER, kit, parent }),
        hasRoom = () => house.group.getObjectByName('room') !== undefined;
      camera.position.set(inWorld(at).x, 1.7, inWorld(at).z);
      camera.lookAt(inWorld([5, 0]).x, 1, inWorld([5, 0]).z);
      camera.updateMatrixWorld();
      let frames = 0;
      while (!hasRoom() && frames < 200) {
        house.update(1 / 60, { camera });
        frames++;
      }
      house.dispose();
      return frames;
    };
  const outside = framesFrom([5, 14]);
  assert.ok(outside > 3 && outside < 60, `${outside} frames`);
  assert.equal(framesFrom([5, 6]), 1);
});
