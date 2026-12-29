// On the research blocks only the exteriors and the way up to each door are open to the visitor.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { BUILDINGS } from '../examples/bilkent/buildings.js';
import science, { around as scienceCourt } from '../examples/bilkent/buildings/sa.js';
import { closedPlans } from '../examples/bilkent/bodies.js';
import { RESEARCH } from '../examples/bilkent/data/research.js';
import { entrances } from '../examples/bilkent/life/entrances.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { groundAround, layAround } from '../geometry/premises/around-house.js';
import { insidePolygon } from '../math/plane/polygon.js';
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

test('the flue stands on its apron clear of the plant house, with equipment inside the walled yard', () => {
  const plan = RESEARCH.nanotam,
    { around, at, turn, y } = plan,
    { solids, things } = layAround(readBuilding(plan), around),
    { grades } = groundAround(plan, around),
    stack = things.find(row => row.thing === 'ventHood' && !row.hood),
    [[x, z]] = stack.places;
  assert.ok(stack.y + stack.high > 15);
  for (let i = 0; i < 12; i++) {
    const angle = (i * Math.PI) / 6,
      u = x + (Math.cos(angle) * stack.wide) / 2,
      v = z + (Math.sin(angle) * stack.wide) / 2,
      east = at[0] + u * Math.cos(turn) + v * Math.sin(turn),
      south = at[1] - u * Math.sin(turn) + v * Math.cos(turn);
    assert.ok(grades.some(grade => grade.y === y + stack.y && insidePolygon(grade.points, east, south)));
    assert.ok(!insidePolygon(plan.outline, u, v));
    assert.ok(!solids.some(solid => solid.y1 > stack.y && insidePolygon(solid.points, u, v)));
  }
  const plant = things.filter(row => row.thing === 'roofUnit' && row.y < 0);
  assert.equal(plant.length, 2);
  for (const unit of plant)
    for (const [east, south] of unit.places)
      assert.ok(solids.some(solid => solid.floor && solid.y1 === unit.y && insidePolygon(solid.points, east, south)));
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
    if (name === RESEARCH.nanotam.name) assert.ok(Math.abs(bounds.max.y - 30.76) < 0.01);
  }
  assert.equal(row.group.children.filter(child => child.name.startsWith('door ')).length, 2);
  row.dispose();
  material.dispose();
});

test('the science bridge ends against a closed panel without entering the lab block or the covered walk', () => {
  const plan = RESEARCH.su,
    building = readBuilding(plan),
    bridge = scienceCourt.bridges.find(row => row.name === 'to SU'),
    [x, z] = bridge.to,
    atEnd = offset => {
      const u = x * Math.cos(science.turn) + (z + offset) * Math.sin(science.turn) + science.at[0] - plan.at[0],
        v = -x * Math.sin(science.turn) + (z + offset) * Math.cos(science.turn) + science.at[1] - plan.at[1];
      return [u * Math.cos(plan.turn) - v * Math.sin(plan.turn), u * Math.sin(plan.turn) + v * Math.cos(plan.turn)];
    },
    low = science.y + bridge.y - plan.y,
    high = low + bridge.high;
  for (const shift of [-bridge.wide / 2, 0, bridge.wide / 2]) {
    const [east, south] = atEnd(shift);
    assert.ok(insidePolygon(plan.outline, east, south));
    assert.ok(!insidePolygon(plan.outline, east + 0.1, south));
    assert.ok(!plan.around.porches.some(porch => insidePolygon(porch.outline, east, south)));
    const face = building.fronts.find(
      ({ from, to, storeys }) => storeys.includes(0) && from[1] > south && to[1] < south && Math.abs(from[0] - east) < 0.1,
    );
    const along = face.from[1] - south;
    assert.ok(!face.holes.some(({ u0, u1, v0, v1 }) => u0 < along && u1 > along && v0 < high && v1 > low));
  }
});

test('the two roof levels support eight vents and the north walk is paved beneath its posts and pots', () => {
  const plan = RESEARCH.su,
    { around } = plan,
    { solids, things } = layAround(readBuilding(plan), around),
    [apron] = around.aprons,
    [shed, ...ribs] = around.porches,
    onDeck = (x, z, y) => solids.some(row => row.floor && Math.abs(row.y1 - y) < 1e-6 && insidePolygon(row.points, x, z)),
    vents = things.filter(row => row.thing === 'ventHood');
  assert.equal(vents.flatMap(row => row.places).length, 8);
  assert.equal(new Set(vents.map(row => row.y)).size, 2);
  for (const { y, places } of vents)
    for (const [x, z] of places) {
      assert.ok(insidePolygon(plan.storeys.at(-1).outline, x, z));
      assert.equal(onDeck(x, z, y), y > 24.01);
    }
  assert.equal(shed.y, apron.y);
  for (const [x, z] of shed.piers.places) {
    assert.ok(insidePolygon(apron.outline, x, z));
    assert.ok(insidePolygon(shed.outline, x, z));
    assert.ok(!insidePolygon(plan.outline, x, z));
  }
  for (const { at } of apron.covers) assert.ok(insidePolygon(apron.outline, ...at));
  for (const { y, places } of things.filter(row => row.thing === 'plantBowl'))
    for (const [x, z] of places) assert.ok(y === apron.y ? insidePolygon(apron.outline, x, z) : onDeck(x, z, y));
  for (const rib of ribs) {
    const [[x, z]] = rib.piers.places;
    if (rib.y > 0) assert.ok(onDeck(x, z, rib.y));
    assert.ok(onDeck(x, z, rib.y + rib.under + rib.thick));
  }
});
