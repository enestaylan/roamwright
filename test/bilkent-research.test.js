// On the research blocks only the exteriors and the way up to each door are open to the visitor.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { BUILDINGS } from '../examples/bilkent/buildings.js';
import { closedPlans } from '../examples/bilkent/bodies.js';
import { RESEARCH } from '../examples/bilkent/data/research.js';
import { entrances } from '../examples/bilkent/life/entrances.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { standClosedHouses } from '../rendering/premises/closed-houses.js';

test('the west steps of NANOTAM and the north steps of UNAM lead to the closed doors marked on the campus', () => {
  const closed = closedPlans(Object.keys(BUILDINGS));
  for (const [file, nx, nz] of [
    ['nanotam', -1, 0],
    ['su', 0, -1],
  ]) {
    const plan = RESEARCH[file],
      { at, turn, doors } = readBuilding(plan),
      [door] = doors,
      entry = entrances.find(({ house }) => house.file === file),
      flight = plan.around.flights[0];
    assert.ok(closed.includes(plan));
    assert.equal(doors.length, 1);
    assert.ok(door.isOuter && door.barred);
    assert.ok(door.nx * nx + door.nz * nz > 0.99);
    // The leaf is centred within the wall. The map runs along its outside face.
    const across = door.x + (nx * door.wall.thick) / 2,
      along = door.z + (nz * door.wall.thick) / 2,
      x = at[0] + across * Math.cos(turn) + along * Math.sin(turn),
      z = at[1] - across * Math.sin(turn) + along * Math.cos(turn);
    assert.ok(Math.hypot(x - entry.x, z - entry.z) < 0.1);
    assert.equal(flight.y1, door.y);
    for (const [u, w] of [flight.from, flight.to]) {
      assert.ok(Math.abs((u - door.x) * nz - (w - door.z) * nx) < 0.01);
      assert.ok((u - door.x) * nx + (w - door.z) * nz > 0);
    }
  }
});

test('both centres draw their facades, signs and roof fittings without rooms', async () => {
  const material = new THREE.MeshBasicMaterial(),
    kit = { outside: material, painted: material, inside: new Proxy({}, { get: () => material }), turns: { join: () => async () => {} } },
    camera = new THREE.PerspectiveCamera(),
    plans = Object.values(RESEARCH),
    row = standClosedHouses({ plans, kit, parent: new THREE.Group() });
  row.update(camera, Infinity);
  await row.settled();
  for (const { name } of plans) {
    const outside = row.group.getObjectByName('around ' + name),
      bounds = new THREE.Box3().setFromObject(outside);
    assert.ok(bounds.max.y > 24 && Number.isFinite(bounds.max.y), name);
  }
  assert.equal(row.group.children.filter(child => child.name.startsWith('door ')).length, 2);
  row.dispose();
  material.dispose();
});
