import assert from 'node:assert/strict';
import test from 'node:test';
import { createCraftYards, GeometryBuilder, mulberry32 } from '../index.js';

const yards = createCraftYards();
const builders = () => ({
  wood: new GeometryBuilder(),
  stone: new GeometryBuilder(),
  trim: new GeometryBuilder(),
  cloth: new GeometryBuilder(),
});
// Builds one part with a fixed seed; returns what it reports, its builders' arrays and the y and z bounds of each builder.
function build(part, options) {
  const B = builders(),
    out = yards[part](B, mulberry32(7), options),
    parts = {},
    bounds = {};
  for (const [kind, b] of Object.entries(B)) {
    const p = b.parts();
    parts[kind] = p;
    if (!p?.position?.length) continue;
    const box = { y: [Infinity, -Infinity], z: [Infinity, -Infinity], x: [Infinity, -Infinity] };
    for (let i = 0; i < p.position.length; i += 3)
      for (const [axis, k] of [
        ['x', 0],
        ['y', 1],
        ['z', 2],
      ]) {
        box[axis][0] = Math.min(box[axis][0], p.position[i + k]);
        box[axis][1] = Math.max(box[axis][1], p.position[i + k]);
      }
    bounds[kind] = box;
  }
  return { out, parts, bounds };
}

test('every part builds the same geometry for the same seed', () => {
  for (const part of ['slipway', 'timberStack', 'logPile', 'sawTrestle', 'logRaft', 'dryingRack']) {
    const options = part === 'slipway' ? { hull: {} } : undefined;
    assert.deepEqual(build(part, options), build(part, options), part);
  }
});

test('a slipway runs down into the water from its head, and carries her hull above its ramp', () => {
  const length = 36,
    drop = 4.2,
    bare = build('slipway', { length, drop }),
    { bounds, out } = build('slipway', { length, drop, hull: { length: 24 } });
  assert.ok(Math.abs(out.pitch - Math.atan2(drop, length)) < 1e-9);
  assert.ok(bounds.stone.y[0] < -drop + 0.1, 'the ramp reaches its foot under the water');
  assert.ok(bounds.stone.z[1] > length - 1 && bounds.stone.z[0] > -1.5, 'the ramp runs from its head to its foot along +z');
  assert.ok(bounds.wood.y[1] > 3.5, 'the hull stands over the ramp');
  assert.ok(bounds.wood.y[1] > bare.bounds.wood.y[1] + 2, 'a slip with no hull is only its ramp, ways and posts');
});

test('a hull in frame narrows to her ends and her ribs rise to her sheer', () => {
  const { out } = build('hullInFrame', { length: 20, beam: 6, depth: 3 });
  assert.ok(out.halfBreadth(0.5) > 2.9 && out.halfBreadth(0.5) <= 3);
  assert.ok(out.halfBreadth(0.05) < out.halfBreadth(0.25) && out.halfBreadth(0.95) < out.halfBreadth(0.75));
  const [x0, y0] = out.side(0.5, 0),
    [x1, y1] = out.side(0.5, 1);
  assert.equal(x0, 0);
  assert.equal(y0, 0);
  assert.ok(Math.abs(x1 - 3) < 1e-9 && Math.abs(y1 - 3) < 1e-9, 'amidships her side reaches her half-beam at her depth');
});

test('a timber stack and a log pile reach the heights they report, on the ground', () => {
  for (const part of ['timberStack', 'logPile', 'sawTrestle']) {
    const { out, bounds } = build(part);
    assert.ok(Math.abs(bounds.wood.y[1] - out.height) < 0.2, `${part} top ${bounds.wood.y[1]} against ${out.height}`);
    assert.ok(bounds.wood.y[0] > -0.4, `${part} stands on its ground`);
  }
});

test('a raft rides half under the water and a rack holds what it reports', () => {
  const raft = build('logRaft', { logs: 7, girth: 0.6 });
  assert.ok(raft.bounds.wood.y[0] < -0.2 && raft.bounds.wood.y[1] > 0.3, 'the logs cross the water line');
  assert.ok(Math.abs(raft.out.width - 4.2) < 1e-9);
  const fish = build('dryingRack', { length: 8, full: 1 }),
    hides = build('dryingRack', { length: 8, hung: 'hides', full: 1 });
  assert.ok(fish.out.hung > 100, `${fish.out.hung} fish hung`);
  assert.ok(
    fish.bounds.cloth.y[1] <= fish.out.height + 0.01 && fish.bounds.cloth.y[0] > 0.6,
    'fish hang below their rails, clear of the ground',
  );
  assert.equal(hides.out.hung, 3);
  assert.equal(build('dryingRack', { full: 0 }).out.hung, 0);
});
