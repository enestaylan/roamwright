// What a wreck leaves on the water and what touches a pool: wreckage afloat, a hole stove in a hull, raked sand, a current through a gap, rings,
// drops and what covers a hand; and a ship in a storm of chains.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Object3D, Vector3 } from 'three';
import { GB } from '../geometry/builder/builder.js';
import { createHouseKit } from '../geometry/towns/house-kit.js';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { flotsam } from '../geometry/props/flotsam-parts.js';
import { headHeap } from '../geometry/props/head-heap.js';
import { rakedSand } from '../geometry/props/raked-sand.js';
import { shipLines } from '../geometry/ships/ship-lines.js';
import { onHullSide, stoveHole } from '../geometry/ships/stove-hull.js';
import { mulberry32 } from '../math/numbers/random.js';
import { placesApart } from '../math/plane/apart.js';
import { createShipAtSea, shipStops } from '../motion/ships/ship-at-sea.js';
import { layDarkMouths } from '../rendering/land/dark-mouths.js';
import { createChainStorm } from '../rendering/props/chain-storm.js';
import { createFallingDrops } from '../rendering/effects/falling-drops.js';
import { coverHand } from '../rendering/people/covered-hand.js';
import { createRaceSheet } from '../rendering/water/race-sheet.js';
import { createStarWater } from '../rendering/water/star-water.js';
import { createWaterRings } from '../rendering/water/water-rings.js';

function madeBy(part, told) {
  const into = new GB();
  part(into, told);
  const { position, normal } = into.parts(false),
    spans = [0, 1, 2].map(axis => {
      let [least, most] = [Infinity, -Infinity];
      for (let i = axis; i < position.length; i += 3) [least, most] = [Math.min(least, position[i]), Math.max(most, position[i])];
      return [least, most];
    });
  assert.ok(position.length && position.every(Number.isFinite));
  return { position, normal, spans };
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

test('a hole seen from afar has its planks ended square, at a fraction of the weight', () => {
  const houses = createHouseKit({ shapes: createUnitShapes() }),
    weight = told => {
      const kit = houses.kitNew();
      stoveHole(houses.site(kit, { seed: 2 }), { wide: 1.5, high: 0.4, strake: 0.09, ...told });
      return kit.wood.parts(false).position.length;
    };
  assert.ok(weight({ splinters: 0 }) < weight({}) / 4);
});

test('raked sand lies in rings about its middle and on its floor alone', () => {
  const { position, normal, spans } = madeBy(rakedSand, { from: 5, rings: 14, within: 8 });
  assert.ok(spans[0][1] <= 8.1 && spans[2][0] >= -8.1 && spans[1][0] >= 0 && spans[1][1] < 0.04);
  for (let i = 0; i < position.length; i += 3) assert.ok(Math.hypot(position[i], position[i + 2]) > 4.9);
  assert.ok(
    normal.every((value, i) => i % 3 !== 1 || value > 0),
    'it is seen from above',
  );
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

test('a place on a hull faces out of her side, upright along her planks, on either side and either way round', () => {
  const lines = shipLines({ L: 9, beam: 2, draught: 0.9, waist: 0.7, stern: 'pointed' });
  for (const side of [-1, 1])
    for (const turned of [false, true]) {
      const frame = onHullSide(lines, { along: 3, up: 0.6, side, turned }),
        [across, up, out, at] = [0, 1, 2, 3].map(column => new Vector3().setFromMatrixColumn(frame, column)),
        way = turned ? -1 : 1;
      assert.ok(Math.abs(frame.determinant() - 1) < 1e-9, 'not mirrored');
      assert.ok(Math.abs(across.y) < 0.4 && up.y > 0.5);
      assert.ok(out.x * side * way > 0.5 && at.x * side * way > 0.3, `out of side ${side}`);
      assert.ok(Math.abs(at.y - 0.6) < 1e-9 && Math.abs(at.z - 3 * way) < 1e-9);
    }
});

test('heads lie in a low heap, two eyes each, and the same heap for the same seed', () => {
  const shapes = createUnitShapes(),
    heap = seed => {
      const into = new GB(),
        eyes = headHeap(into, shapes, { count: 12, x: 5, z: -2, wide: 1.3, deep: 0.8, high: 0.4, seed });
      return { eyes, position: into.parts(false).position };
    },
    { eyes, position } = heap(4);
  assert.equal(eyes.length, 24);
  for (const { centre, forward, radius } of eyes) {
    assert.ok(Math.abs(centre[0] - 5) < 1.7 && Math.abs(centre[2] + 2) < 1.2 && centre[1] < 0.9 && radius > 0);
    assert.ok(Math.abs(Math.hypot(...forward) - 1) < 1e-6);
  }
  assert.deepEqual(heap(4).position, position);
  assert.notDeepEqual(heap(5).position, position);
});

test('things strewn apart keep their distance and their ground, and are fewer where there is no room', () => {
  const ground = { wide: 700, deep: 500, keeps: (x, z) => Math.hypot(x, z) > 50 },
    places = placesApart({ ...ground, count: 20, apart: 34, random: mulberry32(7) });
  assert.equal(places.length, 20);
  for (const [i, [x, z]] of places.entries()) {
    assert.ok(Math.abs(x) <= 350 && Math.abs(z) <= 250 && Math.hypot(x, z) > 50);
    for (const other of places.slice(0, i)) assert.ok(Math.hypot(other[0] - x, other[1] - z) >= 34);
  }
  assert.ok(placesApart({ ...ground, count: 200, apart: 200, random: mulberry32(7) }).length < 20);
});

test('star water is painted with as many stars as it is told and lit by nothing', () => {
  let stars = 0;
  const pen = {
    createRadialGradient: () => ({ addColorStop() {} }),
    fillRect() {},
    beginPath() {},
    arc: (x, y, radius) => void (stars += x >= 0 && x <= 256 && y >= 0 && y <= 256 && radius > 0),
    fill() {},
  };
  globalThis.document = { createElement: () => ({ getContext: () => pen }) };
  try {
    const water = createStarWater({ stars: 120, size: 256 });
    assert.ok(water.isMeshBasicMaterial && water.map && !water.fog && stars === 120);
  } finally {
    delete globalThis.document;
  }
});

test('the dark of a pit lies on the ground as that runs, looks up whichever way its corners go, and stays inside them', () => {
  const groundAt = (x, z) => 0.2 * x - 0.1 * z,
    square = [[0, 0], [6, 0], [6, 4], [0, 4]]; // prettier-ignore
  for (const outline of [square, square.toReversed()]) {
    const mesh = layDarkMouths(new Object3D(), [outline], { builder: new GB(), groundAt, up: 0.03 }),
      { position, normal } = mesh.geometry.attributes,
      index = mesh.geometry.index ?? { count: position.count, getX: i => i },
      corner = i => new Vector3().fromBufferAttribute(position, index.getX(i));
    for (let i = 0; i < position.count; i++) {
      const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
      assert.ok(Math.abs(y - groundAt(x, z) - 0.03) < 1e-5 && x > -1e-6 && x < 6 + 1e-6 && z > -1e-6 && z < 4 + 1e-6);
      assert.ok(normal.getY(i) > 0.9);
    }
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [corner(i), corner(i + 1), corner(i + 2)],
        up = b.sub(a).cross(c.sub(a)).y;
      assert.ok(up >= -1e-9, 'each face looks up');
    }
    assert.ok(mesh.material.transparent && !mesh.material.depthWrite && mesh.renderOrder === 3);
    const moved = layDarkMouths(new Object3D(), [outline], { builder: Object.assign(new GB(), { ox: 100, oy: 7, oz: -50 }), groundAt }),
      [from, to] = [mesh, moved].map(({ geometry }) => geometry.attributes.position);
    assert.deepEqual([to.getX(0) - from.getX(0), to.getZ(0) - from.getZ(0)], [100, -50], 'in the frame of its builder');
  }
});
