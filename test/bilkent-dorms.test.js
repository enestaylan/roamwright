import assert from 'node:assert/strict';
import test from 'node:test';
import { groundAround } from '../geometry/premises/around-house.js';
import { readBuilding, readOuterDoors } from '../geometry/premises/building-plan.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { layFlight } from '../geometry/ground/outdoor-flight.js';
import { campusGround } from '../examples/bilkent/ground.js';
import { laidPlans } from '../examples/bilkent/buildings.js';
import { shellPlan, baysOf } from '../geometry/premises/shell-plan.js';
import { plantedBeds } from '../geometry/land/planted-beds.js';
import { rowHouses } from '../examples/bilkent/dorms/row.js';
import { bars, yurt75, yurt76 } from '../examples/bilkent/dorms/single.js';
import { DORMITORIES } from '../examples/bilkent/dorms/index.js';
import { readMapLine } from '../geometry/maps/map-features.js';
import { WAYS_HERE } from '../examples/bilkent/dorms/life.js';
import { isClear, worldOf } from '../examples/bilkent/dorms/clear.js';
import { PLAIN, RAISED } from '../examples/bilkent/outskirts.js';
import { insidePolygon } from '../math/plane/polygon.js';

test('a footing and a cellar shift door and bay storeys together', () => {
  const house = shellPlan({
    outline: [
      [0, 0],
      [0, 8],
      [12, 8],
      [12, 0],
    ],
    foot: 2,
    cellars: 1,
    storeys: [{ height: 3 }, { height: 4 }],
    bays: baysOf(1, [['gate', 4, 8, 1]]),
    looks: { gate: { storeys: [-1, 0] } },
    doors: [[6, 7]],
  });
  assert.equal(house.storeys[0].height, 2);
  assert.deepEqual(house.fronts[0].storeys, [1, 2]);
  assert.deepEqual(
    house.storeys.map(row => row.rooms.doors.length),
    [0, 0, 1],
  );
  assert.equal(house.storeys[2].rooms.doors[0].barred, true);
});
let land;
const grounds = () => (land ??= layCountry(campusGround(laidPlans)));

// Sample at 5 cm intervals to catch a single riser or the lip of an apron.
function checkWalk(ground, plan, line, rise, street = false) {
  for (let i = 1; i < line.length; i++) {
    const [x, z] = worldOf(plan, line[i - 1]),
      [endX, endZ] = worldOf(plan, line[i]),
      n = Math.ceil(Math.hypot(endX - x, endZ - z) * 20);
    let last = ground.heightAt(x, z);
    for (let j = 1; j <= n; j++) {
      const px = x + ((endX - x) * j) / n,
        pz = z + ((endZ - z) * j) / n,
        here = ground.heightAt(px, pz),
        where = `${plan.name} at ${px}, ${pz}`;
      assert.ok(Math.abs(here - last) < rise, `${where} jumps from ${last} to ${here}`);
      const surface = ground.surfaceAt(px, pz),
        atRoad = street && Math.hypot(px - endX, pz - endZ) < 1.5;
      assert.ok(
        ['flags', 'granite', 'cloth'].includes(surface) || (atRoad && ['asphalt', 'marking'].includes(surface)),
        `${where} on ${surface}`,
      );
      last = here;
    }
  }
}

function checkSills(ground, plan) {
  for (const { from, to, length, holes } of readBuilding(plan).fronts) {
    const dx = (to[0] - from[0]) / length,
      dz = (to[1] - from[1]) / length;
    for (const { kind, u0, u1, v0 } of holes) {
      if (kind !== 'window' || v0 >= 3.3) continue;
      for (const u of [u0, u1]) {
        const [x, z] = worldOf(plan, [from[0] + dx * u - dz * 0.25, from[1] + dz * u + dx * 0.25]);
        assert.ok(ground.heightAt(x, z) < plan.y + v0, `${plan.name} buried sill at ${x}, ${z}`);
      }
    }
  }
}

test('the stepped row keeps each sign and approach with its own house', () => {
  const ground = grounds();
  for (const [i, house] of rowHouses.entries()) {
    const { name, around, y } = house,
      plan = DORMITORIES.find(p => p.name === name),
      { flights } = groundAround(plan, plan.around),
      [approach] = flights,
      [door] = readOuterDoors(plan).doors.filter(d => d.isOuter && !d.barred),
      sill = door.z - door.wall.thick / 2,
      [x] = worldOf(plan, [door.x, sill]),
      [way, ...links] = around.ways,
      [start, end] = way.line;
    assert.equal(around.things.find(t => t.thing === 'wallName').letters.text, String(71 + i));
    assert.ok(approach.from[0] > approach.to[0] && approach.to[0] > x, name);
    assert.equal(approach.y1, y);
    assert.equal(y, [33.32, 34.61, 36.15, 38.2][i]);
    assert.deepEqual(
      flights.map(f => f.steps ?? 0),
      [[9], [3, 3], [0], [7]][i],
    );
    assert.equal(Math.sign(approach.y0 - y), i < 2 ? -1 : 1);
    assert.deepEqual(worldOf(plan, start).slice(0, 2), approach.from);
    assert.equal(end[1], [-26.4, -16.75, -27.65, -33.6][i]);
    assert.equal(isClear(...worldOf(plan, [door.x, sill - 1]).slice(0, 2)), false, name);
    for (const flight of flights.filter(f => !f.isRamp)) {
      for (const { points, y: top } of layFlight(flight).treads()) {
        const centre = [0, 1].map(axis => points.reduce((sum, p) => sum + p[axis], 0) / points.length);
        assert.ok(Math.abs(ground.heightAt(...centre) - top) < 0.01, name);
      }
    }
    if (name === '74. Yurt') {
      for (const across of [7.65, 15.1]) {
        const bank = worldOf(plan, [across, -18.9]).slice(0, 2);
        assert.equal(ground.surfaceAt(...bank), 'flags', 'no trees among the students at the rails');
        assert.ok(Math.abs(ground.heightAt(...bank) - approach.y0) < 0.01);
      }
    }
    // Stay to either side of the centre rail and allow the kerb at the street.
    for (const off of [-1.1, 1.1]) {
      const across = door.x + off,
        landing = [across, start[1]];
      assert.ok(Math.abs(ground.heightAt(...worldOf(plan, [across, sill - 0.05])) - y) < 0.01, name);
      checkWalk(ground, plan, [[across, sill - 0.05], landing], approach.isRamp ? 0.05 : 0.19);
      checkWalk(ground, plan, [landing, [across, end[1]]], 0.19, i !== 1);
    }
    for (const { line } of links) checkWalk(ground, plan, line, 0.08);
    checkSills(ground, plan);
  }
});
test('the integral and detached wings share four exposed stair gables', () => {
  const stairs = [yurt75, yurt76, ...bars].flatMap(h => h.around.things.filter(t => t.thing === 'spiralFireStair'));
  assert.equal(stairs.length, 4);
  assert.ok(stairs.every(s => s.floors === 4 && s.places.length === 1));
  assert.deepEqual(
    [yurt75, yurt76].map(h => h.roof.parts.length),
    [2, 1],
  );
});
test('a bent hedge leaves the path open and plants the corner once', () => {
  const beds = plantedBeds({
    hedges: [
      {
        kind: 'privet',
        line: [
          [0, 0],
          [2, 0],
          [2, 2],
        ],
        every: 1,
        size: 1,
      },
    ],
    isClear: x => x !== 1,
  });
  assert.deepEqual(
    beds.map(({ x, z }) => [x, z]),
    [
      [0, 0],
      [2, 0],
      [2, 1],
    ],
  );
});

test('no plain house of the map still stands where a dormitory is built', () => {
  const middle = points => [0, 1].map(axis => points.reduce((sum, point) => sum + point[axis] / points.length, 0)),
    built = DORMITORIES.map(plan => ({ name: plan.name, points: plan.outline.map(point => worldOf(plan, point).slice(0, 2)) })),
    twice = PLAIN.filter(({ way }) => !RAISED.has(way)).flatMap(({ name = 'a house', points }) =>
      built
        .filter(plan => insidePolygon(plan.points, ...middle(points)) || insidePolygon(points, ...middle(plan.points)))
        .map(plan => `${name} in ${plan.name}`),
    );
  assert.deepEqual(twice, []);
});

test('the paving continues under each recessed porch to the doors of the single rooms', () => {
  const ground = grounds();
  for (const house of [yurt75, yurt76]) {
    const plan = DORMITORIES.find(({ name }) => name === house.name),
      [porch] = plan.around.porches,
      [[right, street], [, sill], [left]] = porch.outline;
    for (const across of [right + 0.35, (left + right) / 2, left - 0.35]) {
      checkWalk(
        ground,
        plan,
        [
          [across, street - 0.35],
          [across, sill - 0.05],
        ],
        0.05,
      );
      assert.ok(Math.abs(ground.heightAt(...worldOf(plan, [across, sill - 0.05])) - plan.y) < 0.01, house.name);
    }
  }
});

test('the outdoor walks at the residences meet each landing without crossing a drop', () => {
  const ground = grounds(),
    faults = [];
  for (const { line } of WAYS_HERE) {
    const points = readMapLine(line);
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i - 1],
        dx = points[i][0] - x,
        dz = points[i][1] - z,
        count = Math.ceil(Math.hypot(dx, dz) * 10);
      let last = ground.heightAt(x, z);
      for (let j = 1; j <= count; j++) {
        const px = x + (dx * j) / count,
          pz = z + (dz * j) / count,
          high = ground.heightAt(px, pz);
        if (!(Math.abs(high - last) < 0.19)) {
          faults.push([px, pz, last, high].map(v => v.toFixed(2)).join(' '));
          break;
        }
        last = high;
      }
    }
  }
  assert.deepEqual(faults, []);
});
