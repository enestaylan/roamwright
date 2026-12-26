import assert from 'node:assert/strict';
import test from 'node:test';
import { createTownCemetery, GeometryBuilder as GB, mulberry32, TOWN_CEMETERY_DEFAULTS } from '../index.js';
import { defaultUnitShapes } from '../geometry/builder/primitives.js';

function makeKit(cemetery) {
  return {
    p: { wall: 0xc8b89a, cemetery },
    stone: new GB(),
    grey: new GB(),
    rock: new GB(),
    f: { world: (u, v) => [u + 10, -v + 20] },
    Y: (u, v) => 2 + 0.01 * u - 0.005 * v,
    solids: [],
    solid(u, v, hx, hz, rot = 0) {
      this.solids.push({ u, v, hx, hz, rot });
    },
    orders: [],
  };
}

test('createTownCemetery builds walls, tombs, drifted sand and a distance-culled graves mesh', () => {
  const shapes = defaultUnitShapes();
  const { cemetery } = createTownCemetery({ shapes });
  const K = makeKit({ u: 0, v: 0, w: 36, d: 28 });
  cemetery(K, mulberry32(42));

  assert.ok(K.stone.parts().position.length > 0, 'perimeter walls and house tombs add stone geometry');
  assert.ok(K.rock.parts().position.length > 0, 'wind-driven sand banks add rock geometry');
  assert.ok(K.solids.length >= 6, 'perimeter stretches, gate posts and house tombs register solids');
  assert.equal(K.orders.length, 1, 'pushes one distance-culled order for graves and bones');
  const order = K.orders[0];
  assert.equal(order.mat, 'stone');
  assert.equal(order.shadow, false);
  assert.deepEqual(order.seen, { x: 10, z: 20, range: TOWN_CEMETERY_DEFAULTS.seenFrom });
  const gravePos = order.mesh.parts().position;
  assert.ok(gravePos.length > 0, 'graves, slabs, headstones and skeletons add geometry');
  for (let i = 0; i < gravePos.length; i++) {
    assert.ok(Number.isFinite(gravePos[i]), 'grave vertices are finite');
  }
});

test('createTownCemetery respects opened override and custom tomb/skeleton hooks', () => {
  let tombs = 0;
  let skeletons = 0;
  const { cemetery } = createTownCemetery({
    shapes: defaultUnitShapes(),
    houseTomb: () => {
      tombs++;
    },
    skeleton: () => {
      skeletons++;
    },
  });

  const closedK = makeKit({ u: 0, v: 0, w: 28, d: 22, opened: 0 });
  cemetery(closedK, mulberry32(7));
  assert.ok(tombs > 0, 'house tombs still built along back wall');
  assert.equal(skeletons, 0, 'opened: 0 produces no exposed or strewn skeletons');

  const openK = makeKit({ u: 0, v: 0, w: 28, d: 22, opened: 1 });
  cemetery(openK, mulberry32(7));
  assert.ok(skeletons > 10, 'opened: 1 exposes skeletons in graves and between rows');
});

test('createTownCemetery is deterministic for a fixed seed', () => {
  const shapes = defaultUnitShapes();
  const { cemetery } = createTownCemetery({ shapes });
  const a = makeKit({ u: 4, v: -6, w: 30, d: 24 });
  const b = makeKit({ u: 4, v: -6, w: 30, d: 24 });
  cemetery(a, mulberry32(99));
  cemetery(b, mulberry32(99));
  assert.deepEqual(a.stone.parts().position, b.stone.parts().position);
  assert.deepEqual(a.orders[0].mesh.parts().position, b.orders[0].mesh.parts().position);
});
