// Houses that nobody goes into: a few meshes for many, their walls told to the walker.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { beginClosedHouses, closedJobs, closedSquares } from '../geometry/premises/closed-squares.js';
import { createSpaces } from '../motion/solids/spaces.js';
import { standClosedHouses } from '../rendering/premises/closed-houses.js';

const shed = (name, x, z, door = [6, 8]) => ({
  ...{ name, at: [x, z], outline: [[0, 0], [0, 8], [12, 8], [12, 0]] }, // prettier-ignore
  storeys: [{ height: 3.4, rooms: { name: 'store', doors: [{ at: door, wide: 1.8, barred: true }] } }],
});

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

test('what is told round a shut house stands once one comes near to it, and bars the way', () => {
  const paint = () => new THREE.MeshBasicMaterial(),
    kit = { outside: paint(), painted: paint(), inside: { cloth: paint(), wood: paint(), iron: paint(), glass: paint() } },
    spaces = createSpaces({ ground: () => 0 }),
    around = { porches: [{ outline: [[4, 8], [4, 10], [8, 10], [8, 8]], under: 2.6, thick: 0.3, surface: 'concrete', colour: 0xffffff, piers: { places: [[4.4, 9.6]], size: [0.4, 0.4] } }] }, // prettier-ignore
    plans = [{ ...shed('A', 0, 0), around }, shed('B', 40, 0)],
    { group, update, dispose } = standClosedHouses({ plans, kit, parent: new THREE.Group(), spaces, reach: 50 }),
    camera = new THREE.PerspectiveCamera(),
    look = x => {
      camera.position.set(x, 1.7, 0);
      camera.updateMatrixWorld();
      update(camera);
      return group.children.length;
    },
    before = group.children.length,
    walls = spaces.overheads.length;
  assert.equal(look(300), before);
  assert.equal(look(40), before + 1);
  assert.equal(look(40), before + 1); // once
  assert.ok(spaces.overheads.length > walls);
  const porch = group.getObjectByName('around A');
  assert.equal(look(68), before + 1); // past reach but still close
  assert.equal(look(300), before);
  assert.equal(spaces.overheads.length, walls);
  assert.equal(look(40), before + 1);
  assert.notEqual(group.getObjectByName('around A'), porch);
  dispose();
  assert.equal(spaces.overheads.length, 0);
});

test('the nearest porch in view comes before its neighbours and the one behind the eye', () => {
  const kit = { outside: new THREE.MeshBasicMaterial(), painted: new THREE.MeshBasicMaterial() },
    plans = [50, 20, -15].map(z => ({ ...shed(String(z), -6, -z), around: {} })),
    camera = new THREE.PerspectiveCamera(),
    { group, update, dispose } = standClosedHouses({ plans, kit, parent: new THREE.Group() });
  for (const z of [20, 50, -15]) {
    update(camera);
    assert.equal(group.children.at(-1).name, `around ${z}`);
  }
  dispose();
});

test('the dark lining of a shut house stays under the roof of its lower wing', () => {
  const body = [[0, 0], [0, 8], [12, 8], [12, 0]], // prettier-ignore
    wing = [[0, 0], [0, 8], [24, 8], [24, 0]], // prettier-ignore
    rooms = { name: 'rooms', doors: [{ at: [6, 8], wide: 1.8, barred: true }] },
    [{ walls }] = closedSquares([{ name: 'House', at: [0, 0], outline: wing, storeys: [{ height: 3, rooms }, ...['one', 'two'].map(name => ({ height: 3, outline: body, rooms: { name } }))] }]); // prettier-ignore
  let highest = 0;
  for (let i = 0; i < walls.position.length; i += 3) if (walls.position[i] > 13) highest = Math.max(highest, walls.position[i + 1]);
  assert.ok(highest > 3 && highest < 4.5, `${highest} m`);
});

test('a closed square joins only the occupied corners and bounds them after placement', () => {
  const plans = [shed('A', 15, 27), { ...shed('B', 60, 85), y: 9, turn: -0.4 }],
    [both] = closedSquares(plans),
    singles = plans.map(plan => closedSquares([plan])[0]);
  for (const key of ['walls', 'panes']) {
    const body = both[key],
      [a, b] = singles.map(square => square[key]);
    assert.equal(body.faces, a.faces + b.faces);
    for (const [name, width] of Object.entries({ position: 3, normal: 4, paint: 4, along: 2, kind: 4 })) {
      assert.equal(body[name].length, body.faces * 4 * width);
      assert.deepEqual(body[name].subarray(0, a[name].length), a[name]);
      assert.deepEqual(body[name].subarray(a[name].length), b[name]);
    }
    const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(body.position, 3));
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    const { boundingBox: box, boundingSphere: sphere } = geometry;
    assert.deepEqual(body.box, [...box.min.toArray(), ...box.max.toArray()]);
    assert.deepEqual(body.sphere, [...sphere.center.toArray(), sphere.radius]);
  }
});
