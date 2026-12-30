/** Check the actual placements after turning each room to its gallery and fitting round its corners. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import ankuva from '../examples/bilkent/buildings/ankuva.js';
import center from '../examples/bilkent/buildings/center.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { fitRoom } from '../geometry/premises/room-fittings.js';
import { stretchesOf } from '../geometry/premises/inner-walls.js';

const fitted = (house, room) => {
  const cell = house.cells.find(cell => cell.rooms.includes(room));
  return fitRoom(house, room, buildCell(house, cell).floors.get(room.id), { detail: 1, isMarked: true, isStocked: true });
};

test('shop shelves back onto real walls or have stock on both faces', () => {
  const directions = new Set();
  for (const plan of [ankuva, center]) {
    const house = readBuilding(plan);
    for (const room of house.rooms) {
      if (!room.told.towards || !room.told.use) continue;
      const walls = stretchesOf(house, room).filter(w => w.isSolid);
      let islands = 0,
        racks = 0;
      for (const { matrix, builders, marks } of fitted(house, room).fits) {
        for (const { name, told, from, to } of marks) {
          if (name !== 'displayShelves') continue;
          directions.add(room.told.towards);
          if (told.sides === 2) {
            islands++;
            continue;
          }
          racks++;
          const points = [];
          for (let i = from.metal; i < to.metal; i++)
            points.push(new Vector3().fromArray(builders.metal.positions, i * 3).applyMatrix4(matrix));
          // Both ends of the back must meet the same face. A corner touching the next wall is insufficient.
          assert.ok(
            walls.some(({ frame: f, offset }) => {
              const edge = points.filter(({ x, z }) => Math.abs((x - f.x) * f.nx + (z - f.z) * f.nz - offset) < 0.09);
              const run = edge.map(({ x, z }) => x * f.ax + z * f.az);
              return Math.max(...run) - Math.min(...run) > (told.wide ?? 1.8) - 0.1;
            }),
            room.name,
          );
        }
      }
      if (room.name === 'engraver') assert.ok(islands >= 6);
      if (room.name === 'fashion') assert.ok(racks >= 20);
    }
  }
  assert.deepEqual(directions, new Set(['-x', '+x', '-z', '+z']));
});

test('the two entrance halls leave a broad way through and the dining rooms seat people near the court windows', () => {
  const hall = readBuilding(ankuva),
    mall = readBuilding(center);
  for (const name of ['west', 'east']) {
    const room = hall.rooms.find(r => r.name === name);
    const { seats, solids } = fitted(hall, room);
    const [x] = room.told.doors[0].at;
    assert.ok(seats.length >= 3);
    for (const solid of solids.filter(s => !s.floor && s.y1 > room.y + 0.08 && s.y0 < room.y + 2.1))
      assert.ok(
        solid.points.every(([u]) => Math.abs(x - u) > 2.4),
        name,
      );
  }
  for (const name of ['mickeys', 'bigChefs', 'arabica']) {
    const { seats } = fitted(
      mall,
      mall.rooms.find(r => r.name === name),
    );
    for (const at of [107, 122]) assert.ok(seats.filter(s => s.desk > 0 && Math.abs(s.z - at) < 3).length >= 4, name);
  }
});

test('the west street, market and Station have clear ways through the shop fronts', () => {
  const mall = readBuilding(center);
  const byName = name => mall.rooms.find(r => r.name === name);
  // Check both rooms. A shop front or its opposite furniture may belong to either.
  for (const [inside, outside, x0, z0, x1, z1] of [
    ['storesWest', 'street1', 12.35, 61, 14.25, 74],
    ['foodHall', 'street1', 7.8, 75, 8.7, 107.5],
    ['market7', 'street2', 32.95, 49.2, 33.85, 73],
    ['market8', 'street3', 65.5, 62, 66.5, 73],
    ['market9', 'street4', 91.5, 62, 92.5, 73],
    ['cinema', 'station', 211.8, 121, 220, 123],
  ]) {
    const rooms = [byName(inside), byName(outside)];
    assert.ok(
      mall.walls.some(w => w.kind === 'open' && rooms.every(r => w.a === r.id || w.b === r.id)),
      inside,
    );
    for (const room of rooms) {
      const { solids, seats } = fitted(mall, room);
      if (room.name === 'cinema' || room.name === 'storesWest') {
        assert.ok(room.told.lamps && seats.length >= 8, room.name);
      }
      for (const { floor, points, y0, y1 } of solids) {
        if (floor || y1 <= room.y + 0.08 || y0 > room.y + 2.1) continue;
        assert.ok(
          points.every(([x]) => x < x0) ||
            points.every(([x]) => x > x1) ||
            points.every(([, z]) => z < z0) ||
            points.every(([, z]) => z > z1),
          room.name,
        );
      }
    }
  }
});
