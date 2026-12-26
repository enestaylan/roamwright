/** What the sand gives back: the bones of ships and the footings of a town, over uneven ground, and stones laid on a bank's side. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { GB } from '../geometry/builder/builder.js';
import { bankRows } from '../geometry/land/earth-rows.js';
import { rowsHeight } from '../geometry/land/earth-forms.js';
import { standing } from '../geometry/props/craft.js';
import { strewnRows } from '../geometry/props/strewn-rows.js';
import { holeMouth } from '../geometry/towns/earthwork-parts.js';
import { shipBones } from '../geometry/towns/ship-bones.js';
import { planBaredTown } from '../geometry/towns/bared-town.js';
import { wallFeet, wornPaving } from '../geometry/props/footing-parts.js';

function made(write) {
  const into = new GB(),
    joints = write(into),
    { position } = into.parts(false),
    places = [];
  for (let i = 0; i < position.length; i += 3) places.push([position[i], position[i + 1], position[i + 2]]);
  assert.ok(places.length > 0 && places.flat().every(Number.isFinite));
  return { joints, places };
}
const slope = (x, z) => 0.2 * x - 0.05 * z,
  most = (places, axis) => Math.max(...places.map(place => place[axis])),
  least = (places, axis) => Math.min(...places.map(place => place[axis]));

test('a wreck lies along z in the ground it is on, and rolls over on her side as far as she is told', () => {
  const { places, joints } = made(into => shipBones(into, { long: 20, heel: 0, broken: 0, missing: 0, fallen: 0, seed: 3 }));
  assert.ok(most(places, 2) - least(places, 2) > 19 && most(places, 2) - least(places, 2) < 26, 'as long as she was');
  assert.ok(most(places, 0) - least(places, 0) < 7.5, 'and no broader');
  assert.ok(most(places, 1) > 2 && least(places, 1) > -1.6);
  assert.equal(joints.solids.length, 1);
  const over = made(into => shipBones(into, { long: 20, heel: 0.6, broken: 0, missing: 0, fallen: 0, seed: 3 })).places;
  assert.ok(most(over, 0) + least(over, 0) > 1, 'over to the right');
});

test('the more of a wreck has gone, the less is drawn of her, and far off less again', () => {
  const size = told => made(into => shipBones(into, { long: 16, seed: 5, ...told })).places.length;
  assert.ok(size({ broken: 0.8, missing: 0.4, planked: 0.1 }) < size({ broken: 0, missing: 0, planked: 0.9 }));
  assert.ok(size({ detail: 2 }) < size({ detail: 1 }) && size({ detail: 1 }) < size({}));
  assert.throws(() => shipBones(new GB(), { ribs: 4 }), /no "ribs"/);
});

test('the feet of walls follow the ground, stand no higher than they are told, and turn a corner without a gap', () => {
  const lines = [[[-4, -3], [4, -3], [4, 3]]], // prettier-ignore
    { places } = made(into => wallFeet(into, { lines, gone: 0, high: [0.3, 0.5], sunk: 0.2, groundAt: slope }));
  for (const [x, y, z] of places) {
    const over = y - slope(x, z);
    assert.ok(over < 0.55 && over > -0.3, `${over} over the ground`);
  }
  assert.ok(most(places, 0) >= 4.25 && least(places, 2) <= -3.2, 'the corner is filled');
  assert.throws(() => wallFeet(new GB(), {}), /lines/);
  const turned = made(into => wallFeet(into, { lines, gone: 0, sunk: 0.2, at: standing(30, slope(30, 5), 5, 1), groundAt: slope })).places;
  for (const [x, y, z] of turned) assert.ok(Math.abs(y - slope(x, z)) < 0.6, 'where its frame is turned too');
});

test('every face of a footing is wound the way it looks', () => {
  const into = new GB();
  wallFeet(into, { lines: [[[0, 0], [5, 3]]], gone: 0 }); // prettier-ignore
  const { position, normal, index } = into.parts(true),
    corner = (list, i) => new Vector3(list[3 * i], list[3 * i + 1], list[3 * i + 2]);
  assert.ok(index.length > 60);
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => corner(position, index[i + k])),
      out = b.sub(a).cross(c.sub(a));
    assert.ok(out.dot(corner(normal, index[i])) > 0);
  }
});

test('an old floor keeps off what stands on it, and is round where it is told', () => {
  const floor = told => made(into => wornPaving(into, { wide: 12, seed: 2, ...told })).places,
    round = floor({ round: 1, crumbled: 0, keeps: (x, z) => Math.hypot(x, z) > 3, groundAt: slope });
  for (const [x, y, z] of round) {
    assert.ok(Math.hypot(x, z) > 2 && Math.hypot(x, z) < 7, `${x} ${z}`);
    assert.ok(Math.abs(y - slope(x, z)) < 0.35);
  }
  assert.ok(floor({ gone: 0.6 }).length < floor({ gone: 0 }).length / 2);
});

test('a bared town keeps to its ground, its main street and the places left for something else, and is the same again', () => {
  const told = { from: [-120, 90], to: [120, -90], ways: [{ x: 10, wide: 12 }], spares: [[-80, 0]], keeps: x => x < 100, seed: 4 },
    town = planBaredTown(told);
  assert.deepEqual(town, planBaredTown(told));
  const walls = [...town.houses, ...town.great];
  assert.ok(walls.length > 60 && town.great.length > 0 && town.beds.length > 0 && town.bridges.length > 0);
  for (const line of walls)
    for (const [x, z] of line) {
      assert.ok(x >= -120 && x <= 100 && Math.abs(z) <= 90, 'inside');
      assert.ok(Math.abs(x - 10) >= 6, 'off the main street');
      assert.ok(Math.hypot(x + 80, z) > 5, 'off the spared place');
    }
  assert.equal(town.banks.length, 2 * town.beds.length);
  assert.equal(planBaredTown({ ...told, canal: 0 }).beds.length, 0);
});

test('stones are laid on the side of a bank as high as it is there, and on the ground beside it', () => {
  const rows = bankRows({ line: [[0, 0], [60, 0]], ground: () => 0, crown: 4, height: 3, flank: 6 }); // prettier-ignore
  assert.ok(Math.abs(rowsHeight(rows, 30, 0) - 3) < 0.3);
  assert.equal(rowsHeight(rows, 30, 40), null);
  const laid = strewnRows({ kind: 'rock', count: 40, along: [[10, 0], [50, 0]], from: 3, to: 7, over: (x, z) => rowsHeight(rows, x, z) ?? 0, up: -0.1 }); // prettier-ignore
  for (const { x, z, up } of laid) assert.ok(up > -0.4 && up < 3 && (Math.abs(z) < 4 ? up > 1 : true), `${x} ${z} ${up}`);
  assert.ok(strewnRows({ kind: 'rock', count: 2 }).every(row => !('up' in row)));
});

test('footings of one stone keep its hue from block to block, some lighter than others', () => {
  const into = new GB();
  wallFeet(into, { lines: [[[0, 0], [30, 0]]], stone: 0xb09c7e, mottled: 0 }); // prettier-ignore
  const { color } = into.parts(false),
    [red, blue] = [[], []];
  for (let i = 0; i < color.length; i += 3) (red.push(color[i]), blue.push(color[i] / color[i + 2]));
  assert.ok(Math.max(...red) - Math.min(...red) > 0.01 * Math.max(...red));
  assert.ok(Math.max(...blue) - Math.min(...blue) < 0.06 * Math.max(...blue), 'as much as a byte of colour rounds');
});

test('a wide hole keeps its dark a little over the ground, however that rises and falls within it', () => {
  const groundAt = (x, z) => 0.12 * Math.sin(x * 0.9) * Math.cos(z * 0.8),
    { places } = made(into => holeMouth(into, { wide: 9, round: 0, lip: 0.12, groundAt })),
    inside = places.filter(([x, , z]) => Math.max(Math.abs(x), Math.abs(z)) < 3.6);
  assert.ok(inside.every(([x, y, z]) => y > groundAt(x, z) + 0.02 && y < groundAt(x, z) + 0.12));
  for (const r of [1, 2, 3])
    assert.ok(
      inside.some(([x, , z]) => Math.abs(Math.max(Math.abs(x), Math.abs(z)) - r) < 0.6),
      `a ring at ${r}`,
    );
});
