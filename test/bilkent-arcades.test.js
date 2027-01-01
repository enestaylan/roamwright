/** Check the actual placements after turning each room to its gallery and fitting round its corners. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import ankuva from '../examples/bilkent/buildings/ankuva.js';
import center from '../examples/bilkent/buildings/center.js';
import { around } from '../examples/bilkent/center/outside.js';
import { hangDoor } from '../geometry/premises/hung-ways.js';
import { createDoorSliding } from '../motion/rooms/door-sliding.js';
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

test('the six food hall kitchens and the simit shop fit their hot serving line with heat lamps', () => {
  const mall = readBuilding(center);
  for (const name of [...Array.from({ length: 6 }, (_, i) => `foodHallBack${i + 1}`), 'street2Front2']) {
    const room = mall.rooms.find(r => r.name === name);
    const counters = fitted(mall, room).fits.flatMap(fit => fit.marks.filter(mark => mark.name === 'warmCounter'));
    assert.equal(counters.length, 1, name);
    const { lamps } = counters[0].told;
    assert.ok(lamps.dome > 0 && lamps.glow >> 16 > (lamps.glow & 255), name);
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

test('all seven mall entrances open from either side with clear glass at eye height', () => {
  for (const [plan, widths] of [
    [ankuva, [2.2, 2.2, 2.2, 2.2]],
    [center, [2.8, 3, 3, 3.5]],
  ]) {
    const house = readBuilding(plan),
      doors = house.doors.filter(door => door.b === null);
    assert.equal(doors.length, plan === ankuva ? 4 : 3);
    assert.deepEqual(doors.flatMap(door => door.ways.map(way => Number(way.wide.toFixed(2)))).sort(), widths);
    for (const door of doors) {
      assert.equal(door.kind, 'sliding');
      assert.equal(door.look.handle, 'none');
      assert.equal(door.look.color, door.glazed.frame);
      assert.equal(door.glazed.up[0], door.high);
      const { moving } = hangDoor(door, house);
      assert.equal(moving.length, door.ways.length * 2);
      for (const { motion, parts } of moving) {
        const { x, y, z, nx, nz } = motion;
        assert.ok(parts.clear.count > 0);
        assert.equal(y, house.y + door.y);
        for (const side of [-1, 1]) {
          const slide = createDoorSliding(motion),
            actor = { x: x + side * nx, y: y + 1.65, z: z + side * nz, vx: -side * nx, vz: -side * nz, radius: 0.32 };
          assert.ok(slide.bars(x, z, actor.radius));
          for (let frame = 0; frame < 45; frame++) slide.step(1 / 60, [actor]);
          assert.equal(slide.angle, 1);
          assert.ok(!slide.bars(x, z, actor.radius));
        }
      }
    }
  }
});

test('the entrance lettering rests on the rightmost blind panel of the coloured front', () => {
  const house = readBuilding(center),
    door = house.doors.find(row => row.glazed?.tints);
  const { glazed, ax, az, nx, nz } = door,
    sign = around.things.find(row => row.text === 'GİRİŞ');
  const [[x, z]] = sign.places,
    dx = x - door.x,
    dz = z - door.z,
    along = dx * ax + dz * az,
    out = dx * nx + dz * nz;
  assert.ok(Math.abs(along - 6.75) < 0.02, String(along));
  assert.ok(Math.abs(out - 0.018) < 0.005, String(out));
  assert.ok(glazed.blind.includes(1) && sign.y > door.high && sign.y + sign.high < door.high + glazed.up[1]);
  assert.equal(glazed.tints.layout.flat().length, 50);
  assert.equal(glazed.tints.layout[0][0], 3);
  assert.ok(!door.isTurned && nz > 0.99);
});

test('a bench along a restaurant wall is told inside its room, so that it is not moved away from its tables', () => {
  const mall = readBuilding(center),
    held = [];
  for (const room of mall.rooms)
    for (const { thing, wide, deep, places } of room.told.things ?? []) {
      if (thing !== 'paddedBench' || !deep) continue;
      held.push(room.name);
      const floor = buildCell(
        mall,
        mall.cells.find(cell => cell.rooms.includes(room)),
      )
        .floors.get(room.id)
        .flat();
      for (const [x, z, yaw] of places) {
        const isAlongZ = Math.abs(Math.sin(yaw)) > 0.5,
          [halfX, halfZ] = isAlongZ ? [deep / 2, wide / 2] : [wide / 2, deep / 2];
        for (const [at, half, axis] of [
          [x, halfX, 0],
          [z, halfZ, 1],
        ]) {
          const across = floor.map(point => point[axis]);
          assert.ok(at - half >= Math.min(...across) - 0.02 && at + half <= Math.max(...across) + 0.02, `${room.name} ${at}`);
        }
      }
    }
  assert.ok(new Set(held).size >= 6);
});
