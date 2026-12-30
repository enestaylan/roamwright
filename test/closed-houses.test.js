// Houses that nobody goes into: a few meshes for many, their walls told to the walker.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { beginClosedHouses, closedJobs } from '../geometry/premises/closed-squares.js';
import { createSpaces } from '../motion/solids/spaces.js';
import { standClosedHouses } from '../rendering/premises/closed-houses.js';

const shed = (name, x, z, door = [6, 8]) => ({
  ...{ name, at: [x, z], outline: [[0, 0], [0, 8], [12, 8], [12, 0]] }, // prettier-ignore
  storeys: [{ height: 3.4, rooms: { name: 'store', doors: [{ at: door, wide: 1.8, barred: true }] } }],
});
import { createWorldComers } from '../rendering/world/world-comers.js';

test('houses near one another are one mesh a material, far ones others, and each one bars the way', () => {
  const kit = { outside: new THREE.MeshBasicMaterial(), painted: new THREE.MeshBasicMaterial() },
    parent = new THREE.Group(),
    spaces = createSpaces({ ground: () => 0 }),
    plans = [shed('A', 10, 10), shed('B', 40, 10), shed('C', 900, 10)],
    { group, houses, dispose } = standClosedHouses({ plans, kit, parent, spaces }),
    walls = group.children.filter(({ material }) => material === kit.outside);
  assert.equal(walls.length, 2);
  assert.deepEqual(
    houses.map(({ name }) => name),
    ['A', 'B', 'C'],
  );
  assert.ok(houses.every(({ y0, y1 }) => y1 > y0 + 3));
  assert.deepEqual(houses[2].points[0].map(Math.round), [900, 10]);
  dispose();
  assert.equal(parent.children.length, 0);
});

test('one goes up the steps to the door of a closed house', () => {
  const kit = { outside: new THREE.MeshBasicMaterial(), painted: new THREE.MeshBasicMaterial() },
    spaces = createSpaces({ ground: () => 0 }),
    steps = { kind: 'doorSteps', x: 6, y: 1, z: 8, ax: 1, az: 0, drop: 1, deep: 1.5, wide: 2.4 },
    { dispose } = standClosedHouses({ plans: [{ ...shed('A', 0, 0), y: 1, fittings: [steps] }], kit, parent: new THREE.Group(), spaces }),
    highest = (x, z, feet) => Math.max(0, ...spaces.overheads.map(({ ground }) => ground?.(x, z, feet + 0.4) ?? -Infinity));
  let feet = 0;
  for (let z = 12; z > 8.5; z -= 0.1) {
    const next = highest(6, z, feet);
    assert.ok(next >= feet && next - feet < 0.2, `a step of ${next - feet}`);
    feet = next;
  }
  assert.ok(Math.abs(feet - 0.98) < 1e-6);
  assert.equal(highest(9, 9, 0), 0); // beside them is the ground
  dispose();
  assert.equal(spaces.overheads.length, 0);
});

test('the bars of the windows are bodies of their own, which are not drawn from afar', () => {
  const kit = { outside: new THREE.MeshBasicMaterial(), painted: new THREE.MeshBasicMaterial() },
    front = { windows: { every: 3, width: 1.2, sill: 0.9, head: 2.2, panes: [2, 2], bar: 0.06 } },
    { group } = standClosedHouses({ plans: [{ ...shed('A', 0, 0), front }], kit, parent: new THREE.Group() }),
    [near] = group.children.filter(({ isLOD }) => isLOD),
    [bars] = near.children,
    camera = new THREE.PerspectiveCamera();
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(bars);
  assert.ok(box.min.x > -0.5 && box.max.x < 12.5, 'where the house stands');
  for (const [away, isSeen] of [
    [60, true],
    [400, false],
  ]) {
    camera.position.set(0, 2, away);
    camera.updateMatrixWorld();
    near.update(camera);
    assert.equal(bars.visible, isSeen);
  }
});

test('who stands inside a closed house sees dark walls, not the backs of its windows in the air', () => {
  const kit = { outside: new THREE.MeshBasicMaterial(), painted: new THREE.MeshBasicMaterial() },
    { group } = standClosedHouses({ plans: [shed('A', 0, 0)], kit, parent: new THREE.Group(), spaces: createSpaces({ ground: () => 0 }) });
  group.updateMatrixWorld(true);
  for (const way of [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 0, 1],
    [0, 0, -1],
  ])
    // prettier-ignore
    for (const height of [1, 2.4]) {
      const [hit] = new THREE.Raycaster(new THREE.Vector3(6, height, 4), new THREE.Vector3(...way)).intersectObject(group, true);
      assert.ok(hit && hit.distance < 6.1, `nothing ${way} at ${height} m`);
    }
});

test('a closed house leaves the terrace outside its upper storey clear', () => {
  const kit = { outside: new THREE.MeshBasicMaterial(), painted: new THREE.MeshBasicMaterial() },
    plan = shed('Tower', 0, 0);
  plan.storeys.push({ height: 3, rooms: { name: 'work' } });
  plan.storeys.push({ height: 4, outline: [[2, 2], [2, 6], [10, 6], [10, 2]], rooms: { name: 'loft' } }); // prettier-ignore
  const { houses, group, dispose } = standClosedHouses({ plans: [plan], kit, parent: new THREE.Group() });
  assert.deepEqual(
    houses.map(({ y0, y1 }) => [y0, y1]),
    [
      [0, 6.4],
      [6.4, 10.4],
    ],
  );
  assert.equal(Math.min(...houses[1].points.map(([x]) => x)), 2);
  group.updateMatrixWorld(true);
  const out = new THREE.Raycaster(new THREE.Vector3(1, 8, 4), new THREE.Vector3(-1, 0, 0));
  assert.equal(out.intersectObject(group, true).length, 0);
  dispose();
});

test('the dark walls of a house with an inward corner meet there', () => {
  const kit = { outside: new THREE.MeshBasicMaterial(), painted: new THREE.MeshBasicMaterial() },
    bent = { ...shed('L', 0, 0, [4, 16]), outline: [[0, 0], [0, 16], [8, 16], [8, 8], [12, 8], [12, 0]] }, // prettier-ignore
    { group } = standClosedHouses({ plans: [bent], kit, parent: new THREE.Group(), spaces: createSpaces({ ground: () => 0 }) });
  group.updateMatrixWorld(true);
  const misses = Array.from({ length: 720 }, (_, i) => (i * Math.PI) / 360).filter(angle => {
    const way = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    return !new THREE.Raycaster(new THREE.Vector3(4, 0.5, 4), way).intersectObject(group, true).length;
  });
  assert.deepEqual(misses, []);
});

test('the bars of windows are made where somebody is, and are nowhere else', async () => {
  const kit = { outside: new THREE.MeshBasicMaterial(), painted: new THREE.MeshBasicMaterial() },
    plans = [shed('A', 10, 10), shed('B', 900, 10)],
    jobs = closedJobs(() => plans),
    comers = createWorldComers(),
    begun = beginClosedHouses({ run: async (name, how) => jobs[name](how) }, 2),
    { group, ready } = standClosedHouses({ plans, kit, parent: new THREE.Group(), begun, comers }),
    barsAt = async x => {
      for (let i = 0; i < 5; i++) {
        comers.follow(1, { x, y: 1.7, z: 0 });
        await new Promise(setImmediate);
      }
      return group.children
        .filter(({ name, visible }) => visible && name === 'bars of closed houses')
        .map(mesh => Math.round(mesh.geometry.boundingSphere.center.x / 100));
    };
  await ready;
  assert.deepEqual(await barsAt(0), [0]);
  assert.deepEqual(await barsAt(450), []);
  assert.deepEqual(await barsAt(880), [9]);
});

test('the same houses stand whether the page builds them, its workers do, or some of those fail', async () => {
  const kit = { outside: new THREE.MeshBasicMaterial(), painted: new THREE.MeshBasicMaterial() },
    plans = [shed('A', 10, 10), { ...shed('B', 40, 10), turn: 0.4 }, shed('C', 900, 10), shed('D', -700, 40)],
    jobs = closedJobs(() => plans),
    pool = failing => ({ run: async (name, how) => (failing(how) ? Promise.reject(new Error('gone')) : jobs[name](how)) }),
    told = async begun => {
      const { group, houses, ready } = standClosedHouses({ plans, kit, parent: new THREE.Group(), begun });
      await ready;
      const corners = [];
      group.traverse(({ geometry }) => geometry && corners.push(geometry.attributes.position.array.reduce((sum, value) => sum + value, 0)));
      return [houses.map(({ name }) => name).sort(), corners.map(Math.round).sort((a, b) => a - b)];
    },
    here = await told();
  assert.equal(here[0].length, 4);
  assert.deepEqual(
    await told(
      beginClosedHouses(
        pool(() => false),
        3,
      ),
    ),
    here,
  );
  assert.deepEqual(
    await told(
      beginClosedHouses(
        pool(({ share }) => share === 1),
        3,
      ),
    ),
    here,
  );
});

test('a closed house keeps its door in the walls and brings only fittings into reach', async () => {
  const material = new THREE.MeshBasicMaterial(),
    kit = { outside: material, painted: material, inside: new Proxy({}, { get: () => material }), turns: { join: () => async () => {} } },
    camera = new THREE.PerspectiveCamera(),
    parent = new THREE.Group(),
    spaces = createSpaces({ ground: () => 0 }),
    plan = {
      ...shed('Shop', 30, 20),
      y: 2,
      turn: Math.PI / 2,
      around: { things: [{ thing: 'doorCanopy', wide: 3, high: 3, deep: 2, places: [[6, 8, 0]] }] },
    },
    row = standClosedHouses({ plans: [plan], kit, parent, spaces, reach: 40 }),
    walls = row.group.children.slice(),
    visit = (x, scale) => {
      camera.position.set(x, 4, 14);
      camera.updateMatrixWorld();
      row.update(camera, scale);
    };
  visit(200);
  await row.settled();
  assert.deepEqual(row.group.children, walls);
  visit(41);
  visit(200);
  await row.settled();
  assert.deepEqual(row.group.children, walls);
  visit(41);
  await row.settled();
  const canopy = row.group.getObjectByName('around Shop');
  assert.equal(row.group.children.length, walls.length + 1);
  const bounds = new THREE.Box3().setFromObject(canopy);
  assert.ok(bounds.max.x > 39 && bounds.max.y > 4.9 && Math.abs(bounds.getCenter(new THREE.Vector3()).z - 14) < 0.1);
  let freed = false;
  canopy.children[0].geometry.addEventListener('dispose', () => {
    freed = true;
  });
  visit(200);
  assert.ok(freed);
  assert.deepEqual(row.group.children, walls);
  visit(200, Infinity);
  await row.settled();
  assert.ok(row.group.getObjectByName('around Shop')?.children.length);
  visit(200, 1);
  assert.deepEqual(row.group.children, walls);
  visit(41);
  await row.settled();
  assert.ok(row.group.getObjectByName('around Shop')?.children.length);
  row.dispose();
  assert.equal(parent.children.length, 0);
  material.dispose();
});
