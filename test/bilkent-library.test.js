import assert from 'node:assert/strict';
import test from 'node:test';
import { plans } from '../examples/bilkent/buildings.js';
import { campusSigns } from '../examples/bilkent/signs.js';
import { isPlantedHere } from '../examples/bilkent/green/planting.js';
import { groundBearing } from '../geometry/towns/feet-on-ground.js';
import { campusGround } from '../examples/bilkent/ground.js';
import { crossing, libraryA, libraryB } from '../examples/bilkent/data/library.js';
import { places, views } from '../examples/bilkent/place.js';
import { createWorldSearchIndex } from '../runtime/search/world-search.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { groundAround } from '../geometry/premises/around-house.js';
import { doorsOut } from '../geometry/premises/doors-out.js';
import { hangDoor } from '../geometry/premises/hung-ways.js';
import { placesOf } from '../motion/towns/chair-parties.js';
import { EYE, goTo, visit } from './visit-building.js';

const [a, b] = [libraryA, libraryB].map(block => plans.find(plan => plan.name === block.name));

for (const plan of [a, b])
  test(plan.name + ' has an approach at street level and a separate first-floor crossing', () => {
    const bridge = { ...crossing, y: crossing.y + a.y - plan.y },
      { building, actor, land } = visit(plan, { ...plan.around, bridges: [bridge] });
    const ways = doorsOut(plan, { houses: plans });
    assert.equal(ways.length, plan === a ? 2 : 1);
    assert.ok(ways.every(door => Math.abs(door.y - plan.y) < 0.001));
    assert.equal(building.lifts.length, 1);
    assert.equal(building.lifts[0].stops.length, plan.storeys.length);
    if (plan === a) {
      const bays = building.fronts.flatMap(front => front.holes).filter(hole => hole.kind === 'window' && Math.abs(hole.v0 - 0.08) < 0.001);
      assert.equal(bays.length, 10);
      for (const hole of bays) {
        assert.ok(Math.abs(hole.v1 - 3) < 0.001, 'head at ' + hole.v1);
        assert.deepEqual(hole.panes, [1, 5]);
      }
      const fascia = plan.around.porches[0],
        sign = plan.around.things.find(row => row.thing === 'wallName');
      assert.equal(sign.letters.text, 'KÜTÜPHANE');
      assert.ok(sign.y > fascia.under && sign.y + sign.letters.high < fascia.under + fascia.thick);
      assert.ok(Math.abs(sign.places[0][1] - crossing.from[1] - crossing.wide / 2) < 0.005);
    }
    if (plan === b) {
      assert.equal(building.rooms.filter(room => /^group\d+$/.test(room.name)).length, 17);
    }
    for (const name of ['main', 'bridge']) {
      const door = building.doors.find(d => d.name === name);
      assert.ok(door && !door.barred, name);
      assert.ok(hangDoor(door, building).moving.length, name);
      const { x, z, y, nx, nz } = door,
        before = name === 'bridge' ? [0.9, 2.1] : [x + nx * 2, z + nz * 2],
        behind = plan === a ? [-7.6, 2.1] : name === 'bridge' ? [11.65, 2.1] : [11.65, 17.8];
      assert.ok(Math.abs(y - (name === 'bridge' ? bridge.y : 0)) < 0.001);
      land.y = 0;
      actor.place(...before, 0);
      actor.player.y = EYE + y;
      for (const goal of [behind, before]) {
        assert.ok(goTo(actor, goal), name + ' stopped at ' + [actor.player.x, actor.player.y, actor.player.z]);
        assert.ok(Math.abs(actor.player.y - EYE - y) < 0.08, name + ' floor');
      }
    }
  });

test('the side ramp from the walk under the bridge and the eight south steps join the same landing', () => {
  const land = layCountry(campusGround(plans)),
    flights = groundAround(b, b.around).flights;
  assert.equal(flights.length, 2);
  const faults = [];
  for (const {
    from: [x, z],
    to: [u, v],
    y0,
    y1,
    isRamp,
    steps,
  } of flights) {
    assert.equal(y1, b.y);
    if (isRamp) assert.equal(y0, a.y);
    else assert.equal(steps, 8);
    const length = Math.hypot(u - x, v - z),
      dx = (u - x) / length,
      dz = (v - z) / length;
    for (const side of [-0.58, 0.58]) {
      const at = (d, y) => {
        const actual = land.heightAt(x + dx * d - dz * side, z + dz * d + dx * side);
        if (Math.abs(actual - y) > 0.06) faults.push({ isRamp, side, d, y, actual });
      };
      at(-0.24, y0);
      if (isRamp) for (const t of [0.1, 0.5, 0.9]) at(length * t, y0 + (y1 - y0) * t);
      else for (let i = 1; i <= steps; i++) at((length * (i - 0.5)) / steps, y0 + ((y1 - y0) * i) / steps);
      at(length + 0.24, y1);
    }
  }
  assert.deepEqual(faults, []);
});

test('the map and Turkish and English searches lead to the same approach beneath the bridge', () => {
  const view = views.find(view => view.name === 'library-door'),
    entrance = places.find(place => place.name === view.place),
    index = createWorldSearchIndex(
      places.map(place => ({
        ...place,
        aliases: [place.called, ...(place.aliases ?? [])].filter(Boolean),
        id: place.name,
        spots: [place],
      })),
    ),
    [x, z] = placesOf(a)(...crossing.from);
  // The pin is on the outside face. The leaves hang halfway through the wall.
  assert.ok(Math.hypot(x - entrance.x, z - entrance.z) < 0.1);
  const door = doorsOut(a, { houses: plans }).find(way => Math.hypot(way.x - x, way.z - z) < 0.2);
  assert.ok(door);
  assert.equal(entrance.called, 'Library');
  const { eye, look } = view;
  assert.ok(Math.hypot(eye[0] - door.x, eye[2] - door.z) < 10);
  assert.ok(Math.hypot(look[0] - door.x, look[2] - door.z) < 1);
  for (const word of ['Library', 'Bilkent Library', 'Kütüphane', 'kutuphane girisi'])
    assert.equal(index.search(word).matches[0].id, entrance.name, word);
});

test('a reader can go from the main entrance through the reference aisle to both ends of the drum', () => {
  const { actor, building } = visit(a, a.around);
  actor.place(-7.6, 2.1, 0);
  actor.player.y = EYE;
  const walk = (x, z) => {
    assert.ok(goTo(actor, [x, z], { seconds: 14 }), 'stopped at ' + [actor.player.x, actor.player.z] + ' going to ' + [x, z]);
    assert.ok(Math.abs(actor.player.y - EYE) < 0.05);
  };
  const door = building.doors.find(d => Math.abs(d.y) < 0.01 && Math.abs(d.x + 20.5) < 0.01 && Math.abs(d.z - 1.9) < 0.01);
  assert.ok(door);
  walk(-27.9, door.z);
  walk(-34.6, door.z);
  walk(-27.9, door.z);
  for (const z of [-17, 21]) {
    walk(-27.9, z);
    walk(-27.9, door.z);
  }
});

test('the entrance gates, displays and counters leave a way to both library wings', () => {
  const { actor, building } = visit(a, a.around);
  actor.place(-3.4, 2.1, 0);
  actor.player.y = EYE;
  const study = building.rooms.find(room => room.name === 'accessible');
  assert.equal(study.storey, a.cellars);
  const door = building.doors.find(d => Math.abs(d.y) < 0.01 && Math.abs(d.z + 22.4) < 0.01);
  assert.ok(door && door.wide >= 1.1);
  // The two standing terminals occupy the edge of the north passage. Return through it to the low counter.
  for (const goal of [
    [-11.6, 2.1],
    [-11.6, door.z],
    [-16.6, door.z],
    [-11.6, door.z],
    [-11.6, 6.5],
    [-14.55, 6.5],
    [-14.55, 9.8],
    [-11.6, 9.8],
    [-11.6, 16.9],
    [-16, 16.9],
  ]) {
    assert.ok(goTo(actor, goal, { seconds: 15 }), 'stopped at ' + [actor.player.x, actor.player.z] + ' going to ' + goal);
    assert.ok(Math.abs(actor.player.y - EYE) < 0.05);
  }
});

test('the clay bands have a blind wall over the south bay and the folded screens leave the panes clear', () => {
  const { building } = visit(b, b.around);
  const screens = building.fronts.filter(f => f.words.piers);
  assert.equal(screens.length, 2);
  for (const { words, holes } of screens) {
    const { at, width } = words.piers;
    for (const hole of holes) {
      assert.ok(at.every(u => hole.u1 <= u - width / 2 || hole.u0 >= u + width / 2));
      if (hole.kind === 'window' && hole.u1 - hole.u0 < 1) assert.equal(hole.panes[0], 2);
    }
  }
  const south = screens.find(f => f.words.reliefs);
  const [relief] = south.words.reliefs;
  assert.ok(south.holes.some(h => h.kind === 'door' && h.u0 < 8 && h.u1 > 8));
  for (const { line, width = 0.12 } of relief.runs) {
    const left = relief.left + Math.min(...line.map(p => p[0])) - width / 2,
      right = relief.left + Math.max(...line.map(p => p[0])) + width / 2;
    assert.ok(south.holes.every(h => h.v1 < relief.bottom || h.u0 > right || h.u1 < left));
  }
});

test('the drum keeps all four ribbons while the stair curves stay blind', () => {
  const { building } = visit(a, a.around);
  const arc = building.fronts.filter(f => f.words.fins);
  assert.equal(arc.length, 48);
  for (const front of arc) {
    assert.deepEqual([...new Set(front.holes.map(h => h.storey))].sort(), [1, 2, 3, 4]);
    const {
      at: [centre],
      width,
    } = front.words.fins;
    assert.ok(centre - width / 2 >= 0.02);
    assert.ok(front.holes.every(h => h.u0 > centre + width / 2 && h.v0 >= front.levels[h.storey] + front.words.bands.high - 1e-5));
  }
  const stairs = building.fronts.filter(f => f.length < 0.7 && Math.abs(f.from[1]) >= 28);
  assert.equal(stairs.length, 32);
  assert.ok(stairs.every(f => !f.holes.length));
});

test('the library name is read in both languages from the walk and the whole stone stands in soil', () => {
  const { surfaceAt, heightAt } = layCountry(campusGround(plans));
  const signs = campusSigns({
    isFree: (x, z) => !isPlantedHere(x, z) && surfaceAt(x, z) === 'soil',
    isOnRoad: () => false,
    isWay: () => true,
    crossings: [],
  });
  const stones = signs.filter(s => s.kind === 'nameStone');
  assert.equal(stones.length, 1);
  const { text, under, x, z, ax, az, wide, deep } = groundBearing({ heightAt })(stones[0]);
  assert.deepEqual([text, under], ['KÜTÜPHANE', 'LIBRARY']);
  assert.ok(isPlantedHere(x, z));
  for (const u of [-wide / 2, wide / 2])
    for (const v of [-deep, 0]) assert.equal(surfaceAt(x + ax * u - az * v, z + az * u + ax * v), 'soil');
});

// A walk through one door after another on a floor of a block, then to the far ends of its last room.
const strolls = [
  [a, 1, 'landing', ['gallery'], [[-12.9, 4.1], [-6.1, 4.1]]],
  [a, 1, 'landing', ['inalcik', 'inalcikStudy'], []],
  [a, 1, 'landing', ['yucel'], []],
  [a, 3, 'landing', ['studyHall'], [[-27.4, 1.9], [-34.8, 1.9], [-27.4, 1.9]]],
  [a, 3, 'administration', ['librarian'], []],
  [a, 4, 'landing', ['stacks'], [[-27.6, 1.9], [-35, 1.9]]],
  [a, 4, 'landing', ['silent'], [[-5, 11], [-5, 3.4]]],
  [b, 0, 'link', ['early'], [[10.9, -24.9], [36, -24.9]]],
  [b, 1, 'link', ['general'], [[10.9, -24.9], [36, -24.9]]],
  [b, 2, 'link', ['art'], [[14.6, -24.9], [14.6, -28]]],
  [b, 3, 'link', ['humanities'], [[10.9, -24.9], [36, -24.9]]],
  [b, 3, 'group2', ['multimedia', 'group8'], []],
  [b, 3, 'wc', ['multimedia', 'mediaCafe'], []],
]; // prettier-ignore

for (const plan of [a, b])
  test('the upper floors and the cellar of ' + plan.name + ' are walked from their doors to the far ends', () => {
    const { actor, building } = visit(plan, plan.around);
    for (const [, storey, first, rooms, goals] of strolls.filter(([of]) => of === plan)) {
      const roomOf = name => building.rooms.find(room => room.storey === storey && room.name === name);
      let from = roomOf(first),
        isPlaced = false;
      const go = (goal, where) => {
        assert.ok(goTo(actor, goal, { seconds: 25 }), where + ' stopped at ' + [actor.player.x, actor.player.z] + ' going to ' + goal);
        assert.ok(Math.abs(actor.player.y - EYE - from.y) < 0.05, where);
      };
      for (const name of rooms) {
        const to = roomOf(name),
          door = building.doors.find(({ a: one, b: other }) => [one, other].sort().join() === [from.id, to.id].sort().join());
        assert.ok(door, `${from.name} has no door to ${name}`);
        const side = door.a === from.id ? 1 : -1,
          by = metres => [door.x + door.nx * side * metres, door.z + door.nz * side * metres];
        if (!isPlaced) {
          actor.place(...by(-0.9), 0);
          actor.player.y = EYE + from.y;
          isPlaced = true;
        } else go(by(-0.9), name);
        go(by(0.9), name);
        from = to;
      }
      for (const goal of goals) go(goal, from.name);
    }
  });

test('each group room looks into the hall through the windows beside its door', () => {
  const { building } = visit(b, b.around),
    groups = building.rooms.filter(room => /^group\d+$/.test(room.name));
  for (const room of groups) {
    const walls = building.walls.filter(
      wall => (wall.a === room.id || wall.b === room.id) && wall.holes.some(hole => hole.kind === 'pane'),
    );
    assert.equal(walls.length, 1, room.name);
  }
});
