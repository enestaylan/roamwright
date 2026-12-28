/** Earth heaped, dug and grown over, and the planks one goes aboard by: how it lies on uneven ground and what it leaves room for. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { GB } from '../geometry/builder/builder.js';
import { boardSteps, gangplank } from '../geometry/props/boarding-parts.js';
import { standing, underOf } from '../geometry/props/craft.js';
import { blastPit, craterRim, dugTrench, earthBank, holeMouth } from '../geometry/towns/earthwork-parts.js';
import { antNest, sward } from '../geometry/props/ground-parts.js';
import { stones } from '../geometry/props/rock-parts.js';
import { buildThing } from '../geometry/props/thing-kinds.js';

function made(write) {
  const into = new GB(),
    joints = write(into),
    { position } = into.parts(false),
    places = [];
  for (let i = 0; i < position.length; i += 3) places.push([position[i], position[i + 1], position[i + 2]]);
  assert.ok(places.length > 0 && places.flat().every(Number.isFinite));
  return { joints, places, top: Math.max(...places.map(place => place[1])), low: Math.min(...places.map(place => place[1])) };
}
const near = (value, wanted, off, what) => assert.ok(Math.abs(value - wanted) <= off, `${what}: ${value}, not ${wanted}`),
  placeOf = ({ at }) => new Vector3().setFromMatrixPosition(at).toArray(),
  slope = (x, z) => 0.2 * x - 0.05 * z;

test('the ground under a part is told in the part its own frame, turned and moved as it is', () => {
  const at = standing(10, slope(10, 5), 5, Math.PI / 2), // its z runs along the world's x
    under = underOf({ at, groundAt: slope });
  near(under(0, 0), 0, 1e-9, 'nought at its joint');
  near(under(0, 3), 0.6, 1e-9, 'up the slope');
  assert.equal(underOf({})(4, 4), 0);
  near(underOf({ at, groundAt: true }, { groundAt: slope })(0, 3), 0.6, 1e-9, 'the ground its site knows');
  assert.equal(underOf({ at, groundAt: true }, {})(0, 3), 0, 'level where the site knows of none');
});

test('a bank stands over the ground along its line, whole where it is told of no gaps, its ends down to the ground', () => {
  const { places, joints, top } = made(into => earthBank(into, { line: [[0, 0], [60, 0]], high: 1.5, crown: 4, flank: 3 })); // prettier-ignore
  near(top, 1.5, 0.02, 'its crown');
  assert.deepEqual([joints.lengths.length, joints.gaps.length], [1, 0]);
  for (const [x, y] of places) if (x < -1 || x > 61) assert.ok(y < 0.01, 'no open end');
  assert.throws(() => earthBank(new GB(), {}), /line/);
});

test('a bank that was taken apart leaves lengths, and places in the gaps for what was spilled there', () => {
  const { places, joints } = made(
    into =>
    earthBank(into, { line: [[0, 0], [100, 40], [200, 20]], runs: [4, 6], gaps: [3, 4], step: 5, groundAt: slope, seed: 6 }), // prettier-ignore
  );
  assert.ok(joints.lengths.length > 3 && joints.gaps.length >= joints.lengths.length);
  for (const gap of joints.gaps) {
    const [gx, gy, gz] = placeOf(gap);
    near(gy, slope(gx, gz), 1e-6, 'on the ground');
    assert.ok(!places.some(([x, y, z]) => Math.hypot(x - gx, z - gz) < 1 && y > slope(x, z) + 1), 'nothing stands in a gap');
  }
});

test('the rim of a crater rises about an open middle, and its joint is there', () => {
  const { places, joints } = made(into => craterRim(into, { wide: 8, high: 1, base: 2, groundAt: slope, at: standing(3, slope(3, 1), 1) }));
  const over = ([x, y, z]) => y - slope(x, z),
    out = ([x, , z]) => Math.hypot(x - 3, z - 1);
  assert.ok(places.filter(place => out(place) < 1.4).length === 0, 'its floor is the ground');
  assert.ok(Math.max(...places.map(over)) > 0.8 && Math.max(...places.map(over)) < 1.3);
  assert.ok(
    places.filter(place => over(place) > 0.75).every(place => out(place) > 2.6 && out(place) < 5.4),
    'highest at its crest',
  );
  near(placeOf(joints.floor)[1], slope(3, 1), 1e-6, 'its joint');
});

test('a hole is as long as it is told, its lip over the ground and its dark no higher, with ground at both its sides', () => {
  const { places, joints, top } = made(into => holeMouth(into, { wide: 1, deep: 2, lip: 0.1 }));
  near(top, 0.1, 0.02, 'its lip');
  assert.ok(
    places.some(([x, y, z]) => Math.hypot(x, z) < 0.01 && y > 0 && y < 0.05),
    'the dark in it',
  );
  assert.equal(joints.beside.length, 2);
  assert.deepEqual(joints.beside.map(side => Math.sign(placeOf(side)[0])), [1, -1]); // prettier-ignore
  const oval = made(into => holeMouth(into, { wide: 1, deep: 2, round: 1 })).places,
    corner = list => list.filter(([x, , z]) => Math.abs(x) > 0.42 && Math.abs(z) > 0.85).length;
  assert.ok(corner(places) > corner(oval));
});

test('grass and an ants nest keep to the slope they are on', () => {
  const at = standing(6, slope(6, 2), 2, 0.8);
  for (const [x, y, z] of made(into => sward(into, { at, wide: 5, count: 40, high: 0.2, flowers: 0.5, groundAt: slope })).places)
    assert.ok(y - slope(x, z) > -0.08 && y - slope(x, z) < 0.36);
  const nest = made(into => antNest(into, { at, wide: 0.8, high: 0.2, runs: 3, reach: 2, groundAt: slope }));
  for (const [x, y, z] of nest.places) assert.ok(Math.abs(y - slope(x, z)) < 0.24);
  near(placeOf(nest.joints.mouth)[1], slope(6, 2) + 0.2, 0.08, 'its mouth');
});

test('a flower is as broad as its petals are told, whatever the height of the grass', () => {
  // all of them stand on one spot, so how far out they reach is their blades' reach or their petals'
  const reach = petal =>
    Math.max(
      ...made(into => sward(into, { wide: 0.02, count: 6, high: 0.05, full: 0.1, flowers: 1, petal })).places.map(([x, , z]) =>
        Math.hypot(x, z),
      ),
    );
  assert.ok(reach(0.2) > 0.19 && reach(0.2) < 0.23);
  assert.ok(reach(null) < 0.05);
});

test('a grave left to itself is grown over, and swept bare where its growth is left out', () => {
  const drawn = told => {
    const into = new GB();
    buildThing(into, 'grassyGrave', told);
    return into.drawn;
  };
  assert.ok(drawn({}) > drawn({ growth: null }) * 1.5);
});

test('stones thrown out of a place leave its middle bare', () => {
  const thrown = bare => made(into => stones(into, { wide: 20, count: 60, least: 0.6, most: 1, bare })).joints.places.map(placeOf),
    out = ([x, , z]) => Math.hypot(x, z);
  assert.ok(Math.min(...thrown(0.4).map(out)) >= 4 - 1e-6 && Math.min(...thrown(0).map(out)) < 4);
  assert.ok(Math.max(...thrown(0.4).map(out)) <= 10);
});

test('a plank goes from its foot to where it is told, and steps rise to their height', () => {
  const { joints, top } = made(into => gangplank(into, { to: [0, 1.4, -3.3], cleat: 0.04 }));
  assert.deepEqual(placeOf(joints.head), [0, 1.4, -3.3]);
  near(top, 1.42, 0.05, 'its head');
  const steps = made(into => boardSteps(into, { high: 0.9, steps: 3, tread: 0.3 }));
  near(steps.top, 0.9, 0.01, 'the highest');
  const levels = new Set(steps.places.filter(([x]) => Math.abs(x) > 0.4).map(([, y]) => Math.round(y * 10)));
  assert.ok([3, 6, 9].every(level => levels.has(level)));
});

test('a trench has a dark floor on the ground and its spoil beside it, on the side it is told', () => {
  const told = { line: [[0, 0], [12, 0], [20, 6]], wide: 2, bank: 1, high: 0.6, rough: 0, groundAt: slope }, // prettier-ignore
    { places, joints } = made(into => dugTrench(into, { ...told, spoil: 'right' })),
    over = ([x, y, z]) => y - slope(x, z),
    beside = side => places.filter(([x, , z]) => x > 2 && x < 9 && z * side > 1.1); // its right is towards +z as one goes along +x
  near(Math.max(...beside(1).map(over)), 0.62, 0.02, 'its spoil');
  assert.ok(Math.max(...beside(-1).map(over)) < 0.25, 'a low lip on the other side');
  assert.ok(
    places.filter(([x, , z]) => x > 2 && x < 9 && Math.abs(z) < 0.5).every(place => over(place) < 0.05),
    'its floor lies on the ground',
  );
  const [x, y, z] = placeOf(joints.floor);
  near(y, slope(x, z), 1e-6, 'its joint is on the ground');
  assert.throws(() => dugTrench(new GB(), {}), /line/);
});

test('what a blast has burned lies on the ground, goes under it at its edge, and is black in its middle', () => {
  const { places, joints } = made(into => blastPit(into, { wide: 12, high: 0.2, groundAt: slope }));
  assert.ok(places.filter(([x, , z]) => Math.hypot(x, z) < 1).every(([x, y, z]) => Math.abs(y - slope(x, z) - 0.2) < 0.02));
  assert.ok(places.some(([x, y, z]) => y < slope(x, z) - 0.1));
  assert.equal(joints.middle.wide, 12);
});
