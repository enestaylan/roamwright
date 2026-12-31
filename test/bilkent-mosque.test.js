// A rising approach west of the gallery, a level walk beyond the drive and trees rooted in the four court beds.
import assert from 'node:assert/strict';
import test from 'node:test';

import { plans } from '../examples/bilkent/buildings.js';
import mosque, { around, trees } from '../examples/bilkent/buildings/mosque.js';
import { TOMB_WALK, TOMB_WALK_FROM } from '../examples/bilkent/data/mosque-garden.js';
import { campusGround, isSoil } from '../examples/bilkent/ground.js';
import { IN_MOSQUE } from '../examples/bilkent/life/mosque.js';
import { COURT } from '../examples/bilkent/mosque/court.js';
import { gardens } from '../examples/bilkent/mosque/gardens.js';
import { garden, onMap, rise, SITE } from '../examples/bilkent/mosque/site.js';
import { standingOn } from '../examples/bilkent/standing.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { fitRoom } from '../geometry/premises/room-fittings.js';
import { rectangleCorners, rectanglesOverlap } from '../math/plane/rectangles.js';
import { readIndoors } from '../motion/towns/people-indoors.js';

const ground = campusGround(plans),
  land = layCountry(ground),
  floor = (x, z) => land.heightAt(...onMap(x, z)) - SITE.y,
  paving = (x, z) => land.surfaceAt(...onMap(x, z));

test('the long walk climbs to the stops, with the seats and lamps on the bank', () => {
  const faults = [];
  for (let up = 2; up <= 88; up += 2) {
    const at = garden(0, up);
    if (Math.abs(floor(...at) - rise(up)) > 0.07 || paving(...at) !== 'setts') faults.push([up, floor(...at), paving(...at)]);
  }
  for (let up = 18; up <= 84; up += 2) {
    const at = garden(14 + (13 * (up - 12.5)) / 83.5, up);
    if (Math.abs(floor(...at) - rise(up)) > 0.07 || paving(...at) !== 'setts')
      faults.push(['second walk', up, floor(...at), paving(...at)]);
  }
  for (const { line, y = 0 } of gardens.walls)
    for (const point of line) if (Math.abs(floor(...point) - y) > 0.05) faults.push(['seat or screen', point, floor(...point), y]);
  for (const { thing, places, y = 0 } of gardens.things)
    if (thing === 'pathLamp')
      for (const point of places) if (Math.abs(floor(...point) - y) > 0.025) faults.push(['lamp', point, floor(...point), y]);
  assert.deepEqual(faults, []);
});

test('both sides of the planted strip lead over the dark joints to the level octagon', () => {
  for (const z of [TOMB_WALK - 1.5, TOMB_WALK + 1.5]) {
    for (let x = TOMB_WALK_FROM + 0.2; x <= 82; x += 0.25) {
      assert.ok(['flags', 'granite'].includes(paving(x, z)), [x, z, paving(x, z)].join());
      assert.ok(Math.abs(floor(x, z)) < (x < 60 ? 0.05 : 0.01), `${x}, ${z}`); // it falls a little to the lane it begins at
    }
    for (let i = 0; i < 10; i++) assert.equal(paving(TOMB_WALK_FROM + 1.4 + 2.6 * i, z), 'granite');
  }
  assert.equal(paving(66, TOMB_WALK), 'soil');
  assert.equal(paving(84, TOMB_WALK), 'flags');
});

test('one ash in each court planter and all the garden trees clear of paving', () => {
  const standing = standingOn({ surfaceAt: land.surfaceAt, groundAt: land.heightAt }, ground.roads),
    stems = standing.trees,
    at = (x, z) => {
      let hits = 0;
      for (let i = 0; i < stems.length; i += 5) if (Math.hypot(x - stems[i], z - stems[i + 2]) < 0.15) hits++;
      return hits;
    },
    beds = around.things.find(row => row.thing === 'planter' && row.of === 'polished').places;
  assert.equal(beds.length, 4);
  for (const [u, v] of beds) assert.equal(at(...onMap(u, v)), 1);
  const faults = [];
  for (const { kind, places } of trees)
    for (const [x, z] of places) {
      if (at(...onMap(x, z)) !== 1 || (kind !== 'ash' && !isSoil(paving(x, z)))) faults.push([kind, x, z, paving(x, z)]);
    }
  assert.deepEqual(faults, []);
});

test('the gate and both tiers of court piers share light grey concrete before the sky lights them', () => {
  const north = Math.min(...mosque.outline.map(([, z]) => z)),
    gate = around.walls.find(wall => wall.openings && wall.line[0][1] < north),
    upper = mosque.fronts.find(front => front.near[1] === COURT.north && front.storeys.includes(1)).wall,
    colour = mosque.style.rail.courtColour,
    channels = [colour >> 16, (colour >> 8) & 255, colour & 255];
  assert.ok(Math.min(...channels) >= 192 && Math.max(...channels) - Math.min(...channels) <= 6);
  for (const face of [gate, upper, ...around.colonnades]) {
    assert.equal(face.surface, 'concrete');
    assert.equal(face.colour, colour);
  }
});

test('every group crosses between the court beds and straight through the splayed main door', () => {
  const house = readBuilding({ ...mosque, at: [0, 0], turn: 0, y: 0 }),
    door = house.doors.find(({ name }) => name === 'main'),
    groups = readIndoors(house, IN_MOSQUE).filter(({ floor }) => floor === 0);
  assert.ok(groups.length);
  for (const { ways } of groups) {
    const approach = ways.filter(({ line }) => line.some(([x, z]) => Math.abs(x) < 7 && z < door.z && z > -47));
    assert.ok(approach.some(({ line }) => line.some(([x, z]) => x === door.x && z === door.z)));
    for (const { line, width } of approach) for (const [x] of line) assert.ok(Math.abs(x - door.x) + width / 2 < door.wide / 2);
  }
});

test('eight ridges carry the ceiling and the chandelier meets the glass crown', () => {
  const house = readBuilding(mosque),
    { lantern } = house.rooms.find(room => room.name === 'high hall'),
    hall = house.rooms.find(room => room.name === 'hall'),
    fittings = hall.told.things,
    chandelier = fittings.find(row => row.thing === 'ringChandelier'),
    ridges = fittings
      .filter(row => row.thing === 'foldedPier' && row.fold > 0)
      .flatMap(({ places, deep, high }) =>
        places.map(([x, z, yaw]) => [x + (Math.sin(yaw) * deep) / 2, hall.y + high, z + (Math.cos(yaw) * deep) / 2]),
      );
  assert.equal(ridges.length, 8);
  for (const [x, y, z] of lantern.rings[0])
    assert.ok(
      ridges.some(([a, b, c]) => Math.hypot(a - x, b - y, c - z) < 0.01),
      `no pier under ${x},${y},${z}`,
    );
  assert.ok(lantern.at.every((value, axis) => Math.abs(chandelier.places[0][axis] - value) < 0.001));
  assert.ok(Math.abs(chandelier.y + hall.y - lantern.top) < 0.01);
  assert.ok(chandelier.narrows < 0 && chandelier.rings === 3);
});

test('the prayer walls are solid behind the slots and their stone panels carry both reliefs', () => {
  const house = readBuilding(mosque),
    walls = house.walls.filter(wall => ['hall', 'high hall'].includes(house.rooms[wall.a].name) && wall.kind === 'outer'),
    things = house.rooms.find(room => room.name === 'hall').told.things,
    panels = things.find(row => row.thing === 'foldedPier' && row.fold === 0),
    frames = things.find(row => row.thing === 'shopSign'),
    reliefs = things.find(row => row.thing === 'starRoundel');
  assert.ok(walls.some(wall => wall.front.holes.some(hole => hole.backed)));
  assert.ok(walls.every(wall => !wall.holes.some(hole => hole.kind === 'window')));
  assert.equal(reliefs.places.length, 2);
  for (const [i, [x, z, yaw]] of panels.places.entries()) {
    const [u, v, turn] = frames.places[i],
      [a, b, angle] = reliefs.places[i];
    assert.equal(turn, yaw);
    assert.equal(angle, yaw);
    assert.ok(Math.hypot(u - x, v - z) <= panels.deep / 2);
    assert.ok(Math.abs(Math.hypot(a - u, b - v) - frames.deep) < 0.001);
    assert.ok(Math.abs(reliefs.y - frames.y - frames.high / 2) < 0.001);
    assert.ok(reliefs.wide < Math.min(frames.wide, frames.high) - 2 * frames.frame);
  }
});

test('the prayer rows follow the carpet and leave room for a full bow downstairs and in the gallery', () => {
  const house = readBuilding({ ...mosque, at: [0, 0], turn: 0, y: 0 }),
    carpet = house.rooms.find(room => room.name === 'hall').told.floor,
    [field, stripe] = carpet.stripes.wide,
    pitch = field + stripe,
    stays = readIndoors(house, IN_MOSQUE)
      .flatMap(group => group.stays)
      .filter(stay => stay.rite?.name === 'prostrations');
  assert.equal(carpet.stripes.along, 'x');
  assert.ok(Math.abs(pitch - 1.2) < 1e-6);
  for (const room of house.rooms.filter(room => ['hall', 'back', 'gallery', "women's room"].includes(room.name))) {
    assert.deepEqual(room.told.floor, carpet);
    const rows = IN_MOSQUE.filter(row => row.room === room.name && row.stays);
    if (!rows.length) continue;
    const spots = stays.flatMap(stay => stay.spots).filter(spot => spot.y === room.y),
      count = rows.flatMap(row => row.stays).flatMap(stay => stay.spots).length,
      within = buildCell(
        house,
        house.cells.find(cell => cell.id === room.cell),
      ).floors.get(room.id),
      { solids } = fitRoom(house, room, within, { detail: 2 }),
      niche = room.told.things.find(row => row.thing === 'wallNiche');
    assert.equal(spots.length, count);
    assert.ok(count >= rows.reduce((total, row) => total + (row.many ?? 1), 0));
    for (const { x, z, yaw } of spots) {
      assert.ok(Math.abs(z / pitch - Math.round(z / pitch)) < 1e-6 && yaw === 0);
      // Allow 30 cm to either side, 25 behind the ankles and 105 ahead for the forehead.
      const place = rectangleCorners(x, z + 0.4, 0.6, 1.3, yaw);
      for (const { points, y0, y1 } of solids) {
        if (y0 > room.y + 2 || y1 <= room.y + 0.04 || !rectanglesOverlap(place, points)) continue;
        // The collision box spans the opening. The imam bows into its clear centre.
        assert.ok(
          niche &&
            Math.abs(x) + 0.3 < niche.wide / 2 &&
            points.every(([u]) => Math.abs(Math.abs(u) - niche.wide / 2 - niche.margin) < 0.001),
          `blocked at ${x},${z}`,
        );
        assert.ok(z + 1.05 < niche.places[0][1] - niche.hollow - 0.05);
      }
    }
  }
});

test('the gallery looks down the clear centre of the hall between the minbar and reading desk', () => {
  const rooms = mosque.storeys.flatMap(storey => storey.rooms),
    hall = rooms.find(room => room.name === 'hall'),
    gallery = rooms.find(room => room.name === 'gallery'),
    fitting = name => hall.things.find(row => row.thing === name),
    niche = fitting('wallNiche'),
    steps = fitting('speakingSteps'),
    rings = fitting('ringChandelier'),
    lattice = gallery.things.find(row => row.thing === 'frettedScreen');
  assert.equal(niche.arch, 'flat');
  assert.ok(niche.head > 0 && niche.tiers && niche.splay > 0);
  assert.ok(lattice.places.every(([x]) => Math.abs(x) > lattice.wide / 2));
  assert.ok(steps.places[0][0] < -niche.wide / 2 - niche.margin);
  assert.ok(fitting('lectern').places[0][0] > niche.wide / 2 + niche.margin);
  assert.ok(rings.y - rings.drop > niche.high && rings.y - rings.drop > steps.steps * 0.2 + steps.canopy);
});
