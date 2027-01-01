// Every building of the campus (examples/bilkent/buildings), furnished, with what stands around it: all of it is built, a visitor goes in and out by each of its doors, walking and flying, and is held by its
// outer walls on every storey; only over the rail of a terrace or of an open gallery, or into a court, one flies. A file laid into that folder is tried too; nothing is to be told here.
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import test from 'node:test';

import { CityFaces } from '../geometry/builder/city-surface.js';
import { workedHeights } from '../geometry/ground/ground-heights.js';
import { layGround } from '../geometry/ground/laid-ground.js';
import { groundAround, layAround } from '../geometry/premises/around-house.js';
import { buildOutside } from '../geometry/premises/building-outside.js';
import { groundUnder, readBuilding } from '../geometry/premises/building-plan.js';
import { doorsOut } from '../geometry/premises/doors-out.js';
import { DOOR_STUFFS, hangDoor } from '../geometry/premises/hung-ways.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { furnishRows } from '../geometry/rooms/furnish.js';
import { startRoom } from '../geometry/rooms/room-frame.js';
import { insidePolygon } from '../math/plane/polygon.js';
import { createDoorRevolving } from '../motion/rooms/door-revolving.js';
import { EYE, goTo, visit } from './visit-building.js';

const FOLDER = new URL('../examples/bilkent/buildings/', import.meta.url),
  BEFORE = 1.1, // metres before a door, and behind it, between which one goes
  APART = 2.3, // metres from one try at a wall to the next
  RUN = 1.5, // metres one runs up to it
  BESIDE = 1, // metres from the edge of a door within which one may slip in by it
  DEEP = -90; // where the land lies under a house
const listed = value => (Array.isArray(value) ? value : [value]);

// Whether a place lies on one of the bridges that lead away from the house.
const onBridge = ({ bridges = [] }, [x, z]) =>
  bridges.some(({ from: [ax, az], to: [bx, bz], wide = 2.4 }) => {
    const [dx, dz] = [bx - ax, bz - az],
      share = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - ax - dx * share, z - az - dz * share) < wide / 2 + 0.3;
  });

// How far a place is from the middle of one of the ways through a door.
const toWay = (door, { off }, [x, z]) => Math.hypot(door.x + door.ax * off - x, door.z + door.az * off - z);

for (const file of readdirSync(FOLDER).filter(name => name.endsWith('.js'))) {
  const { default: plans, around: rounds } = await import(new URL(file, FOLDER));
  listed(plans).forEach((plan, which) => {
    const around = listed(rounds)[which] ?? {};
    test(`${plan.name}: it is built, inside, outside and around`, () => {
      const alone = { ...plan, at: [0, 0], y: 0, turn: 0 },
        building = readBuilding(alone),
        outside = buildOutside(building),
        stands = layAround(building, around),
        [faces, panes] = [new CityFaces(), new CityFaces({ panes: true })],
        room = startRoom('around', { x: 0, z: 0 }, { surfaces: DOOR_STUFFS });
      stands.build(faces, panes);
      furnishRows(room, stands.things);
      for (const { text } of stands.things) if (text) assert.ok(room.B.metal.count > 0, text);
      const { areas, flights, grades } = groundAround(alone, around),
        ground = layGround({
          ...{ rect: { x0: -120, z0: -120, x1: 120, z1: 120 }, areas, flights, holes: [groundUnder(alone)] },
          heightAt: workedHeights({ heightAt: () => -0.5, grades }),
        });
      assert.ok(outside.faces.faces > 0 && ground.tiles().some(tile => tile.faces.faces > 0));
      for (const cell of building.cells) if (!cell.isSky) assert.ok(buildCell(building, cell).floors.size > 0);
      for (const door of building.doors) {
        assert.equal(door.glazed?.color, undefined, `${door.name}: use glazed.frame for bars or look.color for the whole entrance`);
        assert.ok(hangDoor(door, building));
      }
      for (const door of doorsOut(plan))
        for (const { x, z, wide, high } of door.leaves)
          assert.ok([x, z, wide, high].every(Number.isFinite), 'entrance lights have a position and size');
    });

    test(`${plan.name}: one goes in and out by every door, walking and flying`, () => {
      const { building, land, actor } = visit(plan, around),
        faults = [];
      for (const door of building.doors.filter(({ barred, lift }) => !barred && !lift)) {
        // (one rides a lift in lifts.test.js)
        const { y, nx, nz, name, kind, a, b } = door,
          { off } = door.ways.reduce((best, way) => (Math.abs(way.off) < Math.abs(best.off) ? way : best)), // of a wide glass front, where its leaves are
          [x, z] = [door.x + door.ax * off, door.z + door.az * off],
          [outer, inner] = [1, -1].map(side => [x + nx * BEFORE * side, z + nz * BEFORE * side]);
        land.y = door.isOuter ? y : DEEP;
        for (const fly of [false, true]) {
          const turning = kind === 'revolving' && !fly ? createDoorRevolving(hangDoor(door, building).moving[0].motion) : undefined;
          actor.place(...outer, 0);
          actor.player.y = y + EYE;
          const isThrough = [inner, outer].every(point => goTo(actor, point, { fly, turning }));
          if (isThrough && Math.abs(actor.player.y - y - EYE) < 0.3) continue;
          const { player } = actor,
            sides = [a, b].map(id => building.rooms[id]?.name ?? 'out').join(' and ');
          faults.push(`${fly ? 'flying' : 'walking'}, ${name ?? 'the door'} between ${sides} at ${x.toFixed(1)}, ${z.toFixed(1)}, ${y} m up: ends ${(player.x - x).toFixed(1)}, ${(player.y - EYE - y).toFixed(1)}, ${(player.z - z).toFixed(1)} from it`); // prettier-ignore
        }
      }
      assert.deepEqual(faults, []);
    });

    test(`${plan.name}: its outer walls hold whoever runs or flies at them`, () => {
      const { building, field, land, actor } = visit(plan, around),
        { fronts, storeys, doors, outline, rooms, walls } = building,
        faults = [];
      let tries = 0;
      for (const front of fronts) {
        const { from, to, length, number } = front;
        const [ax, az] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
        for (let along = 0.5; along < length; along += APART) {
          const [x, z] = [from[0] + ax * along, from[1] + az * along],
            start = [x - az * RUN, z + ax * RUN];
          if (onBridge(around, start)) continue; // it would run along within
          if (
            [0.4, 1].some(share => insidePolygon(outline, x - az * RUN * share, z + ax * RUN * share)) ||
            doors.some(door => door.isOuter && door.ways.some(way => toWay(door, way, [x, z]) < way.wide / 2 + BESIDE))
          )
            continue;
          // by a door one may slip round the corner it is at, or a porch roof fills the place on another storey
          const isByDoor = doors.some(door => door.isOuter && Math.hypot(door.x - x, door.z - z) < 4);
          if (isByDoor && length - along < 0.5) continue;
          for (const { y, outline: own } of storeys) {
            if (!insidePolygon(own, x + az * 0.6, z - ax * 0.6)) continue; // this storey stands back from there
            // or has no wall there, but rises over another part of the house
            if (!walls.some(wall => wall.front === front && wall.y === y && along >= wall.u0 && along <= wall.u0 + wall.length)) continue;
            const isOpen = rooms.some(
              room =>
                room.y === y &&
                (room.isSky || room.told.openFront) &&
                room.parts.some(part => insidePolygon(part, x + az * 0.6, z - ax * 0.6)),
            );
            for (const fly of isOpen ? [false] : [false, true]) {
              land.y = y;
              actor.place(...start, 0);
              actor.player.y = y + EYE;
              if (isByDoor && !field.clear(start[0], start[1], y, 0.3)) continue;
              goTo(actor, [x + az * RUN, z - ax * RUN], { fly, seconds: 1 });
              tries++;
              const off = (z - actor.player.z) * -ax + (x - actor.player.x) * az;
              if (off < 0.15) faults.push(`${fly ? 'flying' : 'walking'}, front ${number} at ${x.toFixed(1)}, ${z.toFixed(1)}, ${y} m up: ${off.toFixed(2)} m before it`); // prettier-ignore
            }
          }
        }
      }
      assert.ok(tries > 20, `${tries} tries`);
      assert.deepEqual(faults, []);
    });
  });
}
