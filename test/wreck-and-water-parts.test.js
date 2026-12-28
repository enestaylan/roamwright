// What a wreck leaves on the water and what touches a pool: wreckage afloat, a hole stove in a hull, raked sand, a current through a gap, rings,
// drops and what covers a hand; and a ship in a storm of chains.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Object3D, Vector3 } from 'three';
import { GB } from '../geometry/builder/builder.js';
import { createHouseKit } from '../geometry/towns/house-kit.js';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { flotsam } from '../geometry/props/flotsam-parts.js';
import { rakedSand } from '../geometry/props/raked-sand.js';
import { stoveHole } from '../geometry/ships/stove-hull.js';
import { createShipAtSea, shipStops } from '../motion/ships/ship-at-sea.js';
import { createChainStorm } from '../rendering/props/chain-storm.js';
import { createFallingDrops } from '../rendering/effects/falling-drops.js';
import { coverHand } from '../rendering/people/covered-hand.js';
import { createRaceSheet } from '../rendering/water/race-sheet.js';
import { createWaterRings } from '../rendering/water/water-rings.js';

function madeBy(part, told) {
  const into = new GB();
  part(into, told);
  const { position } = into.parts(false),
    spans = [0, 1, 2].map(axis => {
      let [least, most] = [Infinity, -Infinity];
      for (let i = axis; i < position.length; i += 3) [least, most] = [Math.min(least, position[i]), Math.max(most, position[i])];
      return [least, most];
    });
  assert.ok(position.length && position.every(Number.isFinite));
  return { position, spans };
}

test('wreckage lies where it may, at the height of the water, and leaving one out moves no other', () => {
  const all = madeBy(flotsam, { wide: 40, deep: 30, count: 80, seed: 3 });
  assert.ok(all.spans[0][0] > -23 && all.spans[0][1] < 23 && all.spans[1][0] > -0.6 && all.spans[1][1] < 0.8);
  const open = madeBy(flotsam, { wide: 40, deep: 30, count: 80, seed: 3, keeps: (x, z, reach) => Math.abs(x) - reach > 4 });
  for (let i = 0; i < open.position.length; i += 3) assert.ok(Math.abs(open.position[i]) > 3.5, 'the channel is clear');
  const places = new Set();
  for (let i = 0; i < all.position.length; i += 3) places.add(all.position.slice(i, i + 3).join());
  for (let i = 0; i < open.position.length; i += 3) assert.ok(places.has(open.position.slice(i, i + 3).join()));
  assert.ok(madeBy(flotsam, { wide: 6, deep: 6, count: 20, groundAt: () => 2 }).spans[1][0] > 1.4);
});

test('a hole stove in a hull has its dark and its planks about its middle, sprung out of her side or driven in', () => {
  const houses = createHouseKit({ shapes: createUnitShapes() }),
    deepest = sprung => {
      const kit = houses.kitNew(),
        { through } = stoveHole(houses.site(kit, { seed: 2 }), { up: 1, wide: 4, high: 3, sprung });
      assert.ok(Math.abs(through.at.elements[13] - 1) < 1e-9 && through.wide === 4 && through.high === 3);
      const { position } = kit.wood.parts(false);
      let out = 0;
      for (let i = 2; i < position.length; i += 3) if (Math.abs(position[i]) > Math.abs(out)) out = position[i];
      return out;
    };
  assert.ok(deepest(0.4) > 0.2);
  assert.ok(deepest(-0.4) < -0.1);
});

test('raked sand lies in rings about its middle and on its floor alone', () => {
  const { position, spans } = madeBy(rakedSand, { from: 5, rings: 14, within: 8 });
  assert.ok(spans[0][1] <= 8.1 && spans[2][0] >= -8.1 && spans[1][0] >= 0 && spans[1][1] < 0.04);
  for (let i = 0; i < position.length; i += 3) assert.ok(Math.hypot(position[i], position[i + 2]) > 4.9);
});

test('the open sea is flat, and races and breaks towards the lip', () => {
  const sheet = createRaceSheet({ x: 308, lip: 1496, from: 1314, to: 1336, open: 9000 }),
    { position, aFlow } = sheet.attributes;
  let [calm, foam, high] = [0, 0, 0];
  for (let i = 0; i < position.count; i++) {
    if (position.getZ(i) < 1300) calm = Math.max(calm, Math.abs(position.getY(i)));
    else high = Math.max(high, position.getY(i));
    foam = Math.max(foam, aFlow.getZ(i));
  }
  assert.ok(calm === 0 && high > 0.2 && high < 0.4 && foam > 0.5);
});

test('rings spread and are gone; the oldest gives way', () => {
  const pond = new Object3D(),
    rings = createWaterRings({ parent: pond, count: 2, seconds: 2 });
  assert.equal(rings.mesh.visible, false);
  rings.spread(1, 0.4, 2);
  rings.update(1.5);
  assert.equal(rings.mesh.visible, true);
  rings.update(1);
  assert.equal(rings.mesh.visible, false);
  rings.spread(3, 0, 0);
  rings.clear();
  assert.equal(rings.mesh.visible, false);
});

test('a drop gathers where it is told, falls to the floor and gathers again', () => {
  const room = new Object3D(),
    drops = createFallingDrops({ parent: room, waits: [0.1] }),
    spot = new Vector3(),
    height = () => drops.mesh.instanceMatrix.array[13];
  drops.update(0.2, (_, out) => out.set(0, 1, 0), 0);
  assert.equal(drops.mesh.visible, false, 'none before they are begun');
  drops.start();
  let [asked, low, again] = [0, 1, false];
  for (let t = 0; t < 1.6; t += 1 / 60) {
    drops.update(1 / 60, (_, out) => (asked++, out.copy(spot.set(0.3, 1, 0))), 0);
    if (drops.mesh.visible) low = Math.min(low, height());
    if (low < 0.5 && drops.mesh.visible && height() > 0.99) again = true;
  }
  assert.ok(asked > 10 && low < 0.2 && low >= 0 && again);
  drops.stop();
  assert.equal(drops.mesh.visible, false);
});

test('what covers a hand hangs on its wrist, reaches past every finger and says where the tips are', () => {
  const wrist = new Object3D(),
    { group, tips } = coverHand({ wrist, material: null }),
    { position } = group.children[0].geometry.attributes;
  assert.equal(group.parent, wrist);
  assert.equal(tips.length, 5);
  let low = 0;
  for (let i = 0; i < position.count; i++) low = Math.min(low, position.getY(i));
  assert.ok(low < -0.14 && low > -0.24, `${low} m under the wrist`);
  assert.ok(tips.every(tip => tip.every(Number.isFinite)) && Math.min(...tips.map(tip => tip[1])) - low < 0.003);
});

test('a ship at sea carries who walks her deck, and none beside her', () => {
  const spec = { L: 12, beam: 3, draught: 1.6, masts: [{ z: -2 }] },
    ship = { group: new Object3D(), deckAt: () => 1.4, half: z => 3 * Math.sqrt(Math.max(0, 1 - (z / 12) ** 2)) },
    lies = createShipAtSea(ship, { spec, x: 40, z: 10, level: 0.5, sea: { open: 0 } });
  lies.update(3);
  assert.deepEqual(ship.group.position.toArray(), [40, 0.5, 10]);
  assert.ok(Math.abs(lies.deckHeight(41, 12, 3) - 1.9) < 1e-9 && lies.deckHeight(90, 12, 3) === null);
  lies.sea.open = 1.4;
  const heights = Array.from({ length: 40 }, (_, i) => lies.deckHeight(41, 12, i * 0.7));
  assert.ok(Math.max(...heights) - Math.min(...heights) > 0.05, 'she moves as the sea gets up');
  const stops = shipStops(ship, { spec, x: 40, z: 10 });
  assert.ok(stops.some(stop => stop.x === 40 && stop.z === 8) && stops.every(stop => Math.abs(stop.x - 40) < 3.2));
});

test('a storm of chains strikes over its arc while it rages, and is still before and after', () => {
  const struck = [],
    storm = createChainStorm({ faces: Math.PI / 2, arc: 0.5, near: 100, far: 200, level: 2, onStrike: at => struck.push([...at]) }),
    pass = (from, to) => {
      for (let t = from; t < to; t += 0.05) storm.update(t, 0.05);
    };
  pass(0, 3);
  assert.equal(struck.length, 0);
  storm.rage(3);
  pass(3, 12);
  assert.ok(struck.length > 12);
  for (const [x, y, z] of struck) {
    const out = Math.hypot(x, z);
    assert.ok(y === 2 && out >= 100 && out <= 200 && Math.abs(Math.atan2(z, x)) <= 0.5 + 1e-9, 'towards +x, within the arc');
  }
  storm.still();
  const before = struck.length;
  pass(12, 15);
  assert.ok(struck.length === before && !storm.chains.mesh.visible);
});
