/** What stands planted before a door, trays on some tables and not on others, and a mirror where there is a builder for it. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { GB } from '../geometry/builder/builder.js';
import { clippedPlant, planter } from '../geometry/props/planter-parts.js';
import { buildThing } from '../geometry/props/thing-kinds.js';
import { startRoom } from '../geometry/rooms/room-frame.js';
import { furnishRoom } from '../geometry/rooms/room-uses.js';

const pointsOf = builder => {
    const { array } = builder.build().attributes.position;
    return Array.from({ length: array.length / 3 }, (_, i) => [array[i * 3], array[i * 3 + 1], array[i * 3 + 2]]);
  },
  build = (part, words) => {
    const into = Object.fromEntries(['stone', 'wood', 'clay', 'leaf', 'metal'].map(stuff => [stuff, new GB()]));
    return { joints: part(into, words), into };
  };

test('the earth lies within its box or its bowl, under the rim', () => {
  for (const words of [
    { wide: 2.4, deep: 0.9, high: 0.7 },
    { wide: 1, round: true, foot: 0.45, rim: 0.04 },
    { wide: 0.5, deep: 0.2, high: 0.18, wall: 0.01, rim: 0.02, of: 'wood' },
  ]) {
    const { into, joints } = build(planter, words),
      [width, depth] = [words.wide / 2, (words.round ? words.wide : words.deep) / 2];
    for (const [x, y, z] of pointsOf(into.clay)) assert.ok(Math.abs(x) < width && Math.abs(z) < depth && y < (words.high ?? 0.5) - 0.02);
    assert.ok(joints.soil.wide < words.wide && joints.soil.at.elements[13] < (words.high ?? 0.5));
  }
});

test('a plant keeps to the size it is clipped to, whatever its shape, and each shape is its own', () => {
  const sizes = ['ball', 'cone', 'column', 'box', 'spiral'].map(shape => {
    const points = pointsOf(build(clippedPlant, { shape, high: 1.6, wide: 0.8, stem: 0.2 }).into.leaf),
      far = Math.max(...points.map(([x, , z]) => Math.hypot(x, z))),
      [low, high] = [Math.min, Math.max].map(most => most(...points.map(([, y]) => y)));
    assert.ok(far < (shape === 'box' ? 0.62 : 0.48) && low > 0.12 && high < 1.68, `${shape}: ${far}, ${low} to ${high}`);
    return points.reduce((sum, [x, , z]) => sum + Math.hypot(x, z), 0) / points.length;
  });
  assert.equal(new Set(sizes.map(size => size.toFixed(2))).size, sizes.length);
  assert.throws(() => build(clippedPlant, { shape: 'swan' }), /no shape "swan"/);
});

test('a clipped hedge carries leaves across its top and grows no longer shoots in a longer box', () => {
  for (const [wide, deep] of [
    [4, 0.7],
    [0.7, 4],
    [8, 0.7],
  ]) {
    const words = { shape: 'box', wide, deep, stem: 0, high: 0.5, long: 0.08, shaggy: 0.22, seed: 123 };
    const leaves = pointsOf(build(clippedPlant, words).into.leaf);
    assert.ok(leaves.some(([x, y, z]) => y > words.high && Math.abs(x) < wide * 0.3 && Math.abs(z) < deep * 0.3));
    assert.ok(leaves.every(([x, , z]) => Math.abs(x) < wide / 2 + 0.1 && Math.abs(z) < deep / 2 + 0.1));
  }
});

test('a meal stands on some of many tables, the same ones each time', () => {
  const laid = share => {
    const use = [{ thing: 'table', along: [0.5, 0.5], rows: [5, 6], aisle: 1, bears: [['plate', 0, 0]], laid: share }];
    return furnishRoom(startRoom('hall', { x: 0, z: 0 }), use, { wide: 12, deep: 12, seed: 5 }).placed.filter(
      ({ thing }) => thing === 'plate',
    ).length;
  };
  const tables = laid(undefined);
  assert.ok(tables > 15 && laid(0) === 0 && laid(1) === tables);
  assert.ok(laid(0.4) > tables * 0.15 && laid(0.4) < tables * 0.7);
  assert.equal(laid(0.4), laid(0.4));
});

test('a mirror is written for itself where somebody draws it, and as something polished where nobody does', () => {
  const into = names => Object.fromEntries(names.map(name => [name, new GB()])),
    known = into(['stone', 'metal', 'polished', 'cloth', 'mirror']),
    plain = into(['stone', 'metal', 'polished', 'cloth']);
  for (const each of [known, plain]) buildThing(each, 'washbasins', {});
  assert.ok(known.mirror.count > 0);
  assert.equal(plain.polished.count, known.polished.count + known.mirror.count);
});
