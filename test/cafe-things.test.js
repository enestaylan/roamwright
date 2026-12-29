/** The things of a coffee house: each stands on its joint, within the room it says it takes, looks outward, and is plainer from afar. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { GeometryBuilder } from '../index.js';
import { C } from '../geometry/builder/primitives.js';
import { CAFE } from '../geometry/props/cafe-kinds.js';
import { softBox } from '../geometry/props/soft-box.js';
import { buildThing } from '../geometry/props/thing-kinds.js';

const built = (name, words = {}) => {
  const into = new GeometryBuilder(),
    joints = buildThing(into, name, words),
    geometry = into.build();
  return {
    joints,
    position: geometry.getAttribute('position').array,
    normal: geometry.getAttribute('normal').array,
    index: geometry.index?.array,
  };
};

// The share of its triangles whose corners look the way the triangle does.
function outward({ position, normal, index }) {
  const many = index?.length ?? position.length / 3,
    at = (list, i) => [0, 1, 2].map(axis => list[(index ? index[i] : i) * 3 + axis]);
  let [good, all] = [0, 0];
  for (let i = 0; i < many; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => at(position, i + k)),
      [u, v] = [b, c].map(to => to.map((value, axis) => value - a[axis])),
      cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
      size = Math.hypot(...cross);
    if (size < 1e-9) continue;
    const looks = [0, 1, 2].reduce((sum, k) => sum + at(normal, i + k).reduce((dot, value, axis) => dot + value * cross[axis], 0), 0);
    all += size;
    if (looks > 0) good += size;
  }
  return good / all;
}

test('each is whole near and far, looks outward and keeps within its room', () => {
  for (const [name, { takesRoom, usual = {} }] of Object.entries(CAFE)) {
    const near = built(name, { detail: 0 }),
      far = built(name, { detail: 2 }),
      { position } = near;
    assert.ok(position.length && position.every(Number.isFinite), name);
    assert.ok(far.position.length <= near.position.length, `${name} is no plainer from afar`);
    assert.ok(outward(near) > 0.97, `${name}: ${outward(near).toFixed(3)} of it looks outward`);
    if (!takesRoom) continue;
    const room = takesRoom(usual),
      span = axis => Math.max(...position.filter((_, i) => i % 3 === axis)) - Math.min(...position.filter((_, i) => i % 3 === axis));
    assert.ok(span(0) < room.wide + 0.16 && span(2) < room.deep + 0.16 && span(1) < room.high + 0.05, `${name}: ${[0, 1, 2].map(span)} in ${JSON.stringify(room)}`); // prettier-ignore
  }
});

test('a sofa has a seat for each, a stove a fire while it is lit', () => {
  assert.equal(built('sofa', { seats: 3 }).joints.sofa.seats.length, 3);
  assert.ok(built('hoodedStove').joints.stove.flame);
  assert.equal(built('hoodedStove', { lit: false }).joints.stove.flame, undefined);
});

test('a menu board says what it is told', () => {
  const says = [['ESPRESSO', ['Flat white', '165'], ['Türk kahvesi', '110']]];
  assert.ok(built('menuBoard', { panels: 1, says }).position.length > built('menuBoard', { panels: 1, says: [[]] }).position.length + 300);
});

test('shelves bear a name over each stretch, and only then stand higher', () => {
  const tops = says => {
    const { position } = built('displayShelves', { wide: 1.8, high: 2, bays: 0.9, goods: null, says });
    return Math.max(...position.filter((_, i) => i % 3 === 1));
  };
  assert.ok(tops(null) < 2.05 && tops(['TEA', 'COFFEE']) > 2.15);
  const count = says => built('displayShelves', { wide: 1.8, bays: 0.9, goods: null, says }).position.length;
  assert.ok(count(['TEA', 'COFFEE']) > count(['TEA', null]) && count(['TEA', null]) > count(null));
});

test('shelves stand on cupboards where they are told to, and nothing of them reaches out of their place', () => {
  const { position } = built('displayShelves', { wide: 1.8, high: 2.2, deep: 0.36, cupboards: 0.8, bays: 0.9, goods: null }),
    bare = built('displayShelves', { wide: 1.8, high: 2.2, deep: 0.36, bays: 0.9, goods: null }).position,
    of = (list, axis) => list.filter((_, i) => i % 3 === axis);
  assert.ok(position.length > bare.length);
  assert.ok(Math.max(...of(position, 2)) < 0.4 && Math.min(...of(position, 1)) > -1e-6);
  assert.ok(Math.abs(Math.max(...of(position, 1)) - Math.max(...of(bare, 1))) < 1e-6);
});

test('a soft body has no sharp edge', () => {
  const into = new GeometryBuilder();
  softBox(into, [0, 0, 0], [0.7, 0.2, 0.6], { crown: 0.03 }, C(0x808080));
  const { array } = into.build().getAttribute('position'),
    top = Math.max(...array.filter((_, i) => i % 3 === 1));
  assert.ok(Math.abs(top - 0.23) < 1e-6);
  const corner = array.some((_, i) => i % 3 === 0 && Math.abs(array[i]) > 0.34 && Math.abs(array[i + 2]) > 0.29);
  assert.ok(!corner, 'its corners are round');
});

test('the warning triangle can stand alone on a sign without lettering', () => {
  const bare = built('wetFloorSign', { text: '' }),
    symbol = built('wetFloorSign', { text: '', warns: true }),
    both = built('wetFloorSign', { warns: true });
  assert.ok(bare.position.length < symbol.position.length);
  assert.ok(symbol.position.length < both.position.length);
});
