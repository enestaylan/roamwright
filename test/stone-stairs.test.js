import assert from 'node:assert/strict';
import test from 'node:test';
import { GB } from '../geometry/builder/builder.js';
import { STONE_STAIR_DEFAULTS, stoneStairFlight } from '../geometry/towns/stone-stairs.js';

test('stoneStairFlight builds grounded treads with cheek walls and collider callbacks', () => {
  assert.ok(Object.isFrozen(STONE_STAIR_DEFAULTS));
  const gb = new GB();
  const solids = [];
  const info = stoneStairFlight(gb, {
    from: [0, -10],
    to: [14, -10],
    width: 10,
    baseY: 4,
    topY: 8.5,
    footY: 3.6,
    maxRiser: 0.3,
    color: [0.55, 0.53, 0.49],
    cheeks: { width: 0.7, lift: 1.1, solid: (cx, cz, hw, hd) => solids.push([cx, cz, hw, hd]) },
  });
  assert.equal(info.steps, 15);
  assert.ok(Math.abs(info.riser - 0.3) < 1e-9);
  assert.equal(solids.length, 2);
  const geo = gb.build();
  // 15 treads + 2 cheek walls = 17 boxes x 36 vertices each
  assert.equal(geo.attributes.position.count, 17 * 36);
  const pos = geo.attributes.position.array;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 1; i < pos.length; i += 3) {
    minY = Math.min(minY, pos[i]);
    maxY = Math.max(maxY, pos[i]);
  }
  assert.ok(Math.abs(minY - 3.6) < 1e-5, 'every step seats down to footY');
  assert.ok(Math.abs(maxY - (8.5 + 1.1)) < 1e-5, 'cheek walls rise cheekLift above topY');
});

test('stoneStairFlight supports descending rotated flights without top step and per-step shading', () => {
  const gb = new GB();
  const info = stoneStairFlight(gb, {
    from: [0, 0],
    to: [0, -3],
    width: 6,
    baseY: 2,
    topY: 3.5,
    footY: 1.4,
    steps: 4,
    topStep: false,
    order: 'down',
    rot: 0.35,
    color: [0.5, 0.5, 0.5],
    shade: 1.02,
    shadeStep: -0.01,
  });
  assert.equal(info.steps, 4);
  assert.ok(Math.abs(info.riser - 0.3) < 1e-9, 'five risers for four treads when topStep is false');
  const geo = gb.build();
  assert.equal(geo.attributes.position.count, 4 * 36);
  // Highest tread sits one riser below topY
  const pos = geo.attributes.position.array;
  let maxY = -Infinity;
  for (let i = 1; i < pos.length; i += 3) maxY = Math.max(maxY, pos[i]);
  assert.ok(Math.abs(maxY - (3.5 - 0.3)) < 1e-5);
});

test('stoneStairFlight descending with topStep true spans topY down to baseY + riser with no zero-height tread', () => {
  const heights = [];
  const mock = { box: (_x, _y, _z, _w, h) => heights.push(Number(h.toFixed(6))) };
  stoneStairFlight(mock, {
    from: [0, 0],
    to: [1.2, 0],
    width: 1.6,
    baseY: 10,
    topY: 10.8,
    footY: 10,
    steps: 4,
    topStep: true,
    order: 'down',
    color: [0.5, 0.5, 0.5],
  });
  assert.deepEqual(heights, [0.8, 0.6, 0.4, 0.2]);
});
