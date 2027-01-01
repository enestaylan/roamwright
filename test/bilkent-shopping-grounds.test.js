// The two shopping centres, the park and the crossing between them, on the finished ground.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BUILDINGS, laidPlans } from '../examples/bilkent/buildings.js';
import { park } from '../examples/bilkent/ankuva/park.js';
import { campusGround } from '../examples/bilkent/ground.js';
import { PLAIN, RAISED } from '../examples/bilkent/outskirts.js';
import { GRASS_LITTER } from '../geometry/builder/city-surface.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { readMapLine } from '../geometry/maps/map-features.js';
import { placesAlong } from '../math/plane/along-line.js';
import { insidePolygon } from '../math/plane/polygon.js';
import { groundOf } from '../examples/bilkent/center/place.js';
import { loadingDoors } from '../examples/bilkent/center/service.js';
import { bankTrees } from '../examples/bilkent/center/planting.js';
import { centerGrounds } from '../examples/bilkent/center/grounds.js';
import { carsInBays, solidsOfCars } from '../rendering/vehicles/street-traffic-view.js';
import { createSight } from './seen-ground.js';

const groundPlan = campusGround(laidPlans),
  campus = layCountry(groundPlan);

test('the whole Center footprint, including the annex, stays clear of trees and plain buildings', () => {
  const outline = BUILDINGS.center.default.outline.map(([x, z]) => groundOf.onMap(x, z));
  for (const { x, z } of centerGrounds.trees) assert.ok(!insidePolygon(outline, x, z), `tree at ${x}, ${z}`);
  for (const { way, points } of PLAIN) {
    if (RAISED.has(way)) continue;
    assert.ok(!points.some(([x, z]) => insidePolygon(outline, x, z)), `overlapping way ${way}`);
  }
});

test('paint in all four car parks is cut flush with the asphalt', () => {
  const { areas } = centerGrounds,
    pavement = areas.find(area => area.surface === 'asphalt');
  for (const area of areas) {
    if (area.surface === 'marking') assert.equal(area.rise, pavement.rise);
  }
});

test('every marked space in the Center car park is available to the cars, clear of the crossing and trolley return', () => {
  const { areas } = centerGrounds,
    bays = centerGrounds.bays.filter(bay => bay.lot === 'center'),
    lot = areas.find(({ surface, points }) => surface === 'asphalt' && points).points,
    stripes = areas
      .filter(({ surface, line }) => surface === 'marking' && line && insidePolygon(lot, ...line[0]))
      .map(({ line: [[left, z], [right, end]] }) => {
        assert.equal(z, end);
        assert.ok(Math.abs(Math.abs(left - right) - 5) < 0.001);
        return { x: (left + right) / 2, z };
      }),
    spaces = stripes.filter(({ x, z }) => stripes.some(other => other.x === x && Math.abs(other.z - z - 2.55) < 0.001));
  assert.equal(spaces.length, 211);
  assert.equal(spaces.length, bays.length);
  for (const { x, z } of spaces)
    assert.ok(
      bays.some(bay => Math.abs(bay.z - z - 1.275) < 0.001 && Math.abs(bay.x - x) < 0.001),
      `no cars beside ${x}, ${z}`,
    );
  for (const { x, z, yaw } of bays) {
    assert.ok(Math.abs(Math.cos(yaw)) < 0.001);
    assert.ok(x < 796 || x > 806 || z > -1562, 'crossing');
    assert.ok(Math.abs(x - 815.75) > 2.55 || Math.abs(z + 1555.3) > 2.5, 'trolley return');
    for (const dx of [-2.5, 2.5])
      for (const dz of [-1.275, 1.275]) assert.ok(insidePolygon(lot, x + dx, z + dz), `off the asphalt at ${x}, ${z}`);
  }
});

test('both malls share the parked cars across four lots with room around the trees and lamps', () => {
  const { bays, taken, trees, lamps, benches } = centerGrounds,
    cars = carsInBays(bays, { heightAt: campus.heightAt, seed: 5, taken }),
    lots = Map.groupBy(bays, bay => bay.lot);
  assert.equal(lots.size, 4);
  assert.equal(cars.length, 81);
  for (const { points } of solidsOfCars(cars))
    for (const [x, z] of points) assert.ok(['asphalt', 'marking'].includes(campus.surfaceAt(x, z)), `car over the kerb at ${x}, ${z}`);
  for (const [name, spaces] of lots) {
    const parked = cars.filter(({ x, z }) => spaces.some(bay => Math.hypot(bay.x - x, bay.z - z) < 0.6));
    assert.ok(parked.length >= 0.25 * spaces.length && parked.length <= 0.4 * spaces.length, name);
    for (const { x, z, yaw } of spaces) {
      assert.equal(campus.surfaceAt(x, z), 'asphalt', name);
      // Include empty bays. The side of a parked car can reach a path or a bed even when its centre is clear.
      for (const u of [-0.98, 0.98])
        for (const v of [-2.45, 2.45]) {
          const surface = campus.surfaceAt(x + v * Math.sin(yaw) + u * Math.cos(yaw), z + v * Math.cos(yaw) - u * Math.sin(yaw));
          assert.ok(['asphalt', 'marking'].includes(surface), `${name} bay at ${x}, ${z} over ${surface}`);
        }
    }
  }
  for (const { x, z } of [...trees, ...lamps, ...benches]) assert.equal(campus.surfaceAt(x, z), 'grass', [x, z].join());
});

test('the two drives round the planted loop, the angled ranks and the way to the crossing stay open', () => {
  const road = (x, z) => assert.equal(campus.surfaceAt(x, z), 'asphalt', `drive at ${x}, ${z}`);
  for (let z = -1523; z <= -1483; z++) {
    assert.equal(campus.surfaceAt(638.5, z), 'grass');
    for (const x of [627.4, 649.4]) for (const dx of [-2.85, 0, 2.85]) road(x + dx, z);
  }
  for (let x = 553; x < 598; x++) for (const dz of [-8.2, 8.2]) road(x, -1658 - ((x - 554) * 1.5) / 43.6 + dz);
  for (let x = 696; x <= 755; x++) road(x, -1548);
  for (let x = 756; x <= 798; x++) for (const z of [-1537, -1534, -1532]) road(x, z);
  for (let x = 760; x <= 905; x += 4) road(x, -1726);
  for (let z = -1559; z < -1507; z++) {
    assert.equal(campus.surfaceAt(803, z), 'setts');
    if (z < -1539 || z > -1530) assert.equal(campus.surfaceAt(769, z), 'setts');
  }
  for (let i = 0; i < 8; i++) assert.equal(campus.surfaceAt(799 + i * 0.95, -1566.8), 'marking');
  for (const { surface, line } of centerGrounds.areas) {
    if (surface !== 'marking' || !line) continue;
    const [[x, z], [u, v]] = line;
    for (const t of [0.01, 0.5, 0.99])
      assert.equal(campus.surfaceAt(x + (u - x) * t, z + (v - z) * t), 'marking', `buried divider at ${x}, ${z}`);
  }
});

test('the crossing has two dropped kerbs and each loading shutter opens onto paving all the way to the drive', () => {
  for (const x of [801.5, 803, 804.5])
    for (let z = -1577; z < -1556; z += 0.1) {
      assert.notEqual(campus.surfaceAt(x, z), 'grass');
      assert.ok(Math.abs(campus.heightAt(x, z) - campus.heightAt(x, z - 0.1)) < 0.03, `lip at ${x}, ${z}`);
    }
  for (const { thing, places } of loadingDoors) {
    if (thing !== 'shopFront') continue;
    for (const [u, v, facing] of places) {
      let distance = 1;
      for (; distance <= 13; distance += 0.5) {
        const at = groundOf.onMap(u + distance * Math.sin(facing), v + distance * Math.cos(facing));
        const surface = campus.surfaceAt(...at);
        if (surface === 'asphalt') break;
        assert.equal(surface, 'setts', `gap at ${at}`);
      }
      assert.ok(distance <= 13, `no drive before shutter at ${u}, ${v}`);
    }
  }
});

test('both malls meet the road and the west lawn on level landings with a rail on each side', () => {
  const steps = groundPlan.flights.filter(
    ({ from: [x, z] }) =>
      (x > 480 && x < 515 && (Math.abs(z + 1538) < 1 || Math.abs(z + 1545) < 1)) || (x > 658 && x < 680 && Math.abs(z + 1579) < 1),
  );
  assert.equal(steps.length, 8);
  for (const { from, to, y0, y1, rail } of steps) {
    const outward = Math.sign(to[0] - from[0]) * 0.1;
    assert.deepEqual(rail.at, [0, 1]);
    assert.ok(Math.abs(campus.heightAt(from[0] - outward, from[1]) - y0) < 0.02);
    assert.ok(Math.abs(campus.heightAt(to[0] + outward, to[1]) - y1) < 0.02);
  }
  const street = campus.heightAt(670, -1579);
  for (let x = 663; x < 678; x += 0.1) assert.ok(Math.abs(campus.heightAt(x, -1579) - street) < 0.03, 'kerb at ' + x);
  for (const start of [665, 671]) {
    const across = Array.from({ length: 50 }, (_, i) => campus.surfaceAt(start + i / 10, -1579));
    assert.ok(across.filter(surface => surface === 'marking').length > 10, 'zebra on each carriageway');
  }
  for (const [x, z] of [
    [694, -1481],
    [698, -1479],
    [689, -1476],
  ])
    assert.equal(campus.areaAt(x, z)?.group, 'paving', 'gap inside the splitter island');
});

test('both stepped walks meet the park paths, the round court, the terrace and the crossing', () => {
  const walk = (line, rise = 0.03) => {
    let last;
    for (const { x, z } of placesAlong(line, 0.1)) {
      const y = campus.heightAt(x, z);
      assert.ok(['setts', 'granite', 'flags'].includes(campus.surfaceAt(x, z)), `break at ${x}, ${z}`);
      if (last !== undefined) assert.ok(Math.abs(last - y) < rise, `lip at ${x}, ${z}`);
      last = y;
    }
  };
  for (const x of [518, 525]) {
    for (const dx of [-1.35, 0, 1.35])
      walk([
        [x + dx, -1538],
        [x + dx, -1582],
      ]);
    for (let i = 0; i < 6; i++) {
      const z = -1569.8 + i * 3.8;
      assert.equal(campus.surfaceAt(x, z), 'granite');
      assert.equal(campus.surfaceAt(x, z + 1.9), 'setts');
    }
  }
  // At the west end the second flight is reached by a turn off the first landing.
  walk(readMapLine('472,-1537.4 525,-1538'), 0.151);
  walk(readMapLine('472,-1537.4 478,-1537.4 478,-1544.4 525,-1545'), 0.151);
  walk(readMapLine('518,-1572 545,-1572 545,-1582 656,-1584 657,-1579 659,-1579'));
  walk(readMapLine('525,-1538 540.5,-1538 541,-1544 544,-1560 577,-1561.4 602,-1568 602,-1554 663.6,-1554 663.6,-1579'));
});

test('the park beds hold the chestnuts and shrubs, the benches stand level and the paths miss the white blocks', () => {
  const blocks = PLAIN.filter(
    ({ way, points }) => !RAISED.has(way) && points.some(([x, z]) => x > 430 && x < 590 && z > -1630 && z < -1480),
  );
  assert.ok(blocks.length);
  for (const { line, width, surface } of park.walks) {
    if (!line || surface !== 'setts') continue;
    for (const { x, z, yaw } of placesAlong(line, 0.5)) {
      for (const side of [-0.5, 0, 0.5]) {
        const u = x + side * width * Math.cos(yaw),
          v = z - side * width * Math.sin(yaw);
        assert.ok(!blocks.some(({ points }) => insidePolygon(points, u, v)), `wall across walk at ${u}, ${v}`);
      }
    }
  }
  for (const kind of ['chestnut', 'juniper']) {
    assert.ok(park.trees.some(tree => tree.kind === kind && tree.x > 520 && tree.x < 523 && tree.z > -1570 && tree.z < -1547));
    assert.ok(park.trees.some(tree => tree.kind === kind && tree.x > 483 && tree.x < 514 && tree.z > -1543 && tree.z < -1540));
  }
  const bins = park.fittings.flatMap(({ at }) => readMapLine(at).map(([x, z]) => ({ x, z })));
  for (const { x, z, looks } of park.benches) {
    const feet = [];
    for (const u of [-0.9, 0.9])
      for (const v of [-0.28, 0.28])
        feet.push(campus.heightAt(x + u * Math.cos(looks) + v * Math.sin(looks), z - u * Math.sin(looks) + v * Math.cos(looks)));
    assert.ok(Math.max(...feet) - Math.min(...feet) < 0.02, `uneven seat at ${x}, ${z}`);
    for (const other of [...bins, ...park.trees, ...park.lamps])
      assert.ok(Math.hypot(other.x - x, other.z - z) > 1.8, `blocked seat at ${x}, ${z}`);
  }
});

test('the park lawn, chestnut beds and boulevard planting stop at the dry banks', () => {
  const cover = groundPlan.round.cover;
  for (const [x, z] of [
    [515, -1541],
    [505, -1532],
    [500, -1550],
    [712, -1499],
    [730, -1485],
    [745, -1468],
    [788, -1468],
  ]) {
    const at = [x, z].join();
    assert.equal(campus.surfaceAt(x, z), 'grass', at);
    assert.ok((campus.areaAt(x, z) ?? groundPlan.round.base).covered, at);
    const [red, green] = cover.colorAt(x, z, []);
    assert.ok(green > red && cover.at(x, z, [])[0] < 0.4, at);
  }
  for (const [x, z] of [
    [505, -1541],
    [521, -1565],
  ]) {
    assert.equal(campus.areaAt(x, z).seed, GRASS_LITTER.leaves);
    assert.ok(cover.at(x, z, [])[3] > 0.28);
  }
  for (const [x, z] of [
    [708, -1461],
    [702, -1448],
    [744, -1410],
    [430, -1538],
  ]) {
    assert.ok(cover.at(x, z, [])[0] > 0.55, [x, z].join());
  }
  assert.ok(
    bankTrees.some(tree => tree.x < 710),
    'the group by the west drive',
  );
  assert.ok(bankTrees.filter(tree => tree.x > 760).length > 10, 'the belt beside the boulevard');
  for (const tree of bankTrees) {
    const { x, z } = tree;
    assert.ok(centerGrounds.trees.includes(tree));
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4;
      assert.equal(campus.surfaceAt(x + 2 * Math.cos(angle), z + 2 * Math.sin(angle)), 'grass', [x, z].join());
    }
    assert.ok(Math.hypot(x - 685, z + 1548) > 6, 'leave the west drive open');
    assert.ok(Math.hypot(x - 759, z + 1458) > 10, 'leave the turn open');
  }
});

test('the two sunken car parks meet the bank even while the adjoining tile is still coarse', () => {
  // The long edges cross a tile boundary at x = 640. Look almost horizontally
  // from the asphalt into the exposed 13 cm step, so the top alone cannot hide a gap.
  const heightAt = (x, z) => (x + z) * 0.025,
    land = layCountry({
      size: 128,
      heightAt,
      round: { size: 4096, later: 200, cell: 16, fine: 4, ways: centerGrounds.areas },
    });
  const join = 640;
  for (const edge of [() => -1465, x => -1678 - ((x - 643) * 19) / 28]) {
    const tiles = [-1, 1].map(side => {
      const x = join + side,
        z = edge(x),
        tile = land.tiles.findIndex(({ x0, x1, z0, z1 }, i) => i >= land.first && x0 <= x && x < x1 && z0 <= z && z < z1);
      assert.ok(tile >= land.first);
      return [land.buildPlain(tile), land.buildTile(tile)];
    });
    for (const left of [0, 1])
      for (const right of [0, 1]) {
        const sight = createSight();
        sight.add(tiles[0][left], 'west');
        sight.add(tiles[1][right], 'east');
        for (const offset of [-2.5, -0.15, 0.15, 1]) {
          const x = join + offset,
            z = edge(x);
          for (const depth of [0.03, 0.065, 0.1]) {
            const eye = [x, heightAt(x, z) - depth, z - 0.4];
            assert.ok(sight.look(eye, [0, 0, 1], 0.6), `open edge at ${x}, ${z}, tiles ${left}/${right}`);
          }
        }
      }
  }
});

test('both flares of the shopping crossing close against the asphalt, even before the tile refines', () => {
  const land = layCountry({
      size: 128,
      heightAt: () => 0,
      round: { size: 4096, later: 200, cell: 16, fine: 4, ways: centerGrounds.areas },
    }),
    tile = land.tiles.findIndex(({ x0, x1, z0, z1 }, i) => i >= land.first && x0 <= 803 && x1 > 803 && z0 <= -1562 && z1 > -1562);
  for (const mesh of [land.buildPlain(tile), land.buildTile(tile)]) {
    const sight = createSight();
    sight.add(mesh, 'crossing');
    for (const [z, direction, half, flare] of [
      [-1562, 1, 1.6, 0.7],
      [-1572.8, -1, 2, 1],
    ]) {
      for (const side of [-1, 1]) {
        for (const t of [0.25, 0.5, 0.75]) {
          const x = 803 + side * (half + flare * t);
          assert.ok(sight.look([x, -0.115, z - direction * 0.1], [0, 0, direction], 0.2), `open crossing at ${x}, ${z}`);
        }
      }
    }
  }
});
