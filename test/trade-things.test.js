/** Barrels, crates and a market stall: what is drawn of them, and how they stand on a street. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4 } from 'three';
import { GB } from '../geometry/builder/builder.js';
import { cutBuilderCells } from '../geometry/builder/builder-cells.js';
import { catenaryCanvas } from '../geometry/cloth/catenary-canvas.js';
import { standOnGround } from '../geometry/props/on-ground.js';
import { buildThing } from '../geometry/props/thing-kinds.js';
import { standThings } from '../geometry/props/things-on-set.js';

const triangles = (name, options) => {
  const into = new GB(),
    joints = buildThing(into, name, options);
  return { drawn: into.drawn / 3, joints, into };
};

test('a crate that is shut draws nothing of its inside, one that is open does, and goods stand in it', () => {
  const shut = triangles('crate'),
    open = triangles('crate', { case: { shut: false } });
  assert.ok(open.drawn > shut.drawn * 1.2, `${open.drawn} beside ${shut.drawn}`);
});

test('a barrel across the street is of plain staves, a fraction of one at hand', () => {
  const [near, across, far] = [0, 1, 2].map(detail => triangles('barrel', { detail }).drawn);
  assert.ok(near > across * 3 && across > far, `${near}, ${across}, ${far}`);
});

test('a stall has its counter at the height it is told, its awning over it and goods on it', () => {
  const { joints } = triangles('stall', { wide: 3, frame: { counter: 0.9 } });
  assert.ok(Math.abs(joints.counter.top.at.elements[13] - 0.9) < 0.01);
  assert.ok(joints.frame.eaves.at.elements[13] > 1.9);
  assert.ok(joints.goods.places.length >= 3);
  for (const { at } of joints.goods.places) assert.ok(Math.abs(at.elements[13] - 0.9) < 0.02 && Math.abs(at.elements[12]) < 1.5);
});

test('what stands in a street has its shade under it, but not on a cart that has been thrown over', () => {
  const kit = () => ({ wood: new GB(), cloth: new GB(), trim: new GB(), stain: new GB() }),
    [stood, carried, thrown] = [kit(), kit(), kit()];
  standOnGround(stood, 'barrel', { x: 3 });
  standOnGround(carried, 'barrel', { shade: false });
  for (const builder of Object.values(thrown)) builder.M = new Matrix4().makeRotationZ(1.4);
  standOnGround(thrown, 'barrel');
  assert.ok(stood.stain.count > 0);
  assert.deepEqual([carried.stain.count, thrown.stain.count], [0, 0]);
});

test('goods in two streets are parts of their own, so that a town left out of the picture leaves each out by itself', () => {
  for (const name of ['barrel', 'crate', 'lyingSack', 'stall', 'brazier', 'cookfire', 'wallTent']) {
    const into = new GB();
    into.pb = [];
    for (const x of [0, 300, 40]) buildThing(into, name, { detail: 1, at: new Matrix4().makeTranslation(x, 0, 0) });
    for (const { sphere, small } of cutBuilderCells(into, 80, 0.75))
      assert.ok(sphere[3] < 60, `${name}: a cell of ${small ? 'small' : 'large'} parts is ${sphere[3].toFixed(0)} m about`);
  }
});

test('what a street has many of holds few triangles there', () => {
  for (const [name, most] of Object.entries({ barrel: 180, crate: 120, lyingSack: 180, brazier: 470, wallTent: 480, stall: 2800 })) {
    const { drawn } = triangles(name, { detail: 1 });
    assert.ok(drawn <= most, `${name}: ${drawn} triangles, at most ${most}`);
  }
});

test('sharp stripes have one colour each to their edges', () => {
  const into = new GB(),
    corners = [[0, 1, 0], [2, 1, 0], [2, 1, 1], [0, 1, 1]]; // prettier-ignore
  catenaryCanvas(into, corners, {
    columns: 8,
    rows: 2,
    sag: 0.05,
    sharp: true,
    color: u => (Math.floor(u * 4) % 2 ? [1, 0, 0] : [0, 0, 1]),
  });
  const { color } = into.parts(false);
  for (let i = 0; i < color.length; i += 9) assert.deepEqual([...color.slice(i, i + 3)], [...color.slice(i + 3, i + 6)]);
});

test('a canvas over a market place has two slopes from its ridge down to the eaves, and is open underneath', () => {
  const { joints, into } = triangles('marketShade', { wide: 6, deep: 3.6, high: 2.4, frame: { sunk: 0.3, rise: 0.6 } }),
    shape = into.build();
  shape.computeBoundingBox();
  assert.equal(joints.frame.slopes.length, 2);
  for (const { rise, wide } of joints.frame.slopes) assert.deepEqual([rise, wide], [0.6, 3.6]);
  assert.ok(shape.boundingBox.min.y > -0.31 && shape.boundingBox.max.y < 3.2);
});

test('a grill has its fire inside and its skewers across the rim, as many as there is room for', () => {
  const { joints } = triangles('grill', { wide: 1.8, high: 0.7 });
  assert.ok(joints.hearth.inside.at.elements[13] < 0.6 && Math.abs(joints.hearth.rim.at.elements[13] - 0.7) < 1e-9);
  assert.ok(joints.food.places.length >= 8);
  for (const { at } of joints.food.places) assert.ok(Math.abs(at.elements[12]) < 0.8 && Math.abs(at.elements[13] - 0.7) < 1e-6);
  const meat = triangles('skewer', { fruit: null, pieces: 0 }).drawn;
  assert.ok(triangles('skewer').drawn > meat * 3);
});

test('things stand on a set from rows, on the ground under each, and stop a visitor where they say so', () => {
  const kit = { wood: new GB(), cloth: new GB(), trim: new GB(), stone: new GB() },
    solid = [],
    set = { Y: x => x * 0.1, build: act => void act(kit, () => 0.5), block: row => void solid.push(row) },
    [table, jug] = standThings(set, [
      { kind: 'table', x: 4, z: 1, turn: 0.3, stops: [0.8, 0.4], told: { high: 0.74 } },
      { kind: 'jug', x: 4, z: 1, up: 0.74 },
    ]);
  assert.ok(Math.abs(table.board.top.at.elements[13] - 1.14) < 1e-6);
  assert.ok(Object.values(jug).length > 0 && kit.wood.count > 0 && kit.cloth.count > 0);
  assert.deepEqual(solid, [{ x: 4, z: 1, hx: 0.8, hz: 0.4, rot: 0.3 }]);
});

test('cloth let fall has the color it is told', () => {
  const tones = cloth => [...triangles('droppedCloth', { cloth }).into.parts(false).color];
  assert.notDeepEqual(tones(0x885941), tones(0x3a5a8a));
});
