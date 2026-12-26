import assert from 'node:assert/strict';
import test from 'node:test';
import { SHELTER_RUNS, createCampShelters } from 'roamwright/geometry/towns/camp-shelters.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { C, createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createProps } from 'roamwright/geometry/props/props.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash, mulberry32 } from 'roamwright/math/numbers/random.js';

const shapes = createUnitShapes(),
  houseKit = createHouseKit({ shapes }),
  shelters = createCampShelters({ shapes });

// What a builder adds to a kit at its origin: the points of each kind, and its colours.
function built(build, seed = 1) {
  const kit = houseKit.kitNew();
  let back;
  houseKit.kitAt(kit, 0, 0, 0, 0, false, (B, R) => (back = build(B, R)), mulberry32(seed));
  const points = {},
    all = [];
  for (const [kind, gb] of Object.entries(kit)) {
    if (!gb?.count) continue;
    const { position } = gb.parts(false);
    points[kind] = [];
    for (let i = 0; i < position.length; i += 3) points[kind].push([position[i], position[i + 1], position[i + 2]]);
    all.push(...points[kind]);
  }
  assert.ok(all.length && all.flat().every(Number.isFinite));
  return { points, all, back, kit };
}
const span = (rows, axis) => [Math.min(...rows.map(v => v[axis])), Math.max(...rows.map(v => v[axis]))];

test('every shelter stands on its ground, and no two of a look are alike', () => {
  const { reedAwning, crumbledWall, ...plain } = shelters,
    looks = { ...plain, reedAwning: (B, R) => reedAwning(B, R, 4, 3), crumbledWall: (B, R) => crumbledWall(B, R, 2, 0.6) };
  for (const [name, build] of Object.entries(looks)) {
    const { all } = built(build);
    assert.ok(span(all, 1)[0] > -0.8 && span(all, 1)[0] < 0.2, `${name}: ${span(all, 1)}`);
    if (name === 'screenDwellingFar') continue; // one far form for all
    assert.notDeepEqual(all, built(build, 2).all, name);
  }
});

test('runs set end to end meet', () => {
  for (const [build, long] of [
    [shelters.awningBay, SHELTER_RUNS.awning],
    [(B, R) => shelters.crumbledWall(B, R, 2, 0.6), SHELTER_RUNS.wall],
    [shelters.stoneFence, SHELTER_RUNS.fence],
  ]) {
    const [from, to] = span(built(build).all, 0);
    assert.ok(to - from >= long - 0.35 && to - from < long + 1.6, `${to - from} of ${long}`);
  }
});

test('a wall is as thick and no higher than asked', () => {
  const { points } = built((B, R) => shelters.crumbledWall(B, R, 3, 0.8));
  assert.ok(Math.abs(span(points.wall, 2)[1] - 0.4) < 0.01);
  assert.ok(span(points.wall, 1)[1] <= 3.46);
});

test('a world gives colours of its own and keeps the rest', () => {
  const blue = createCampShelters({ shapes, tones: { canvas: [0x2040a0] } }),
    [r, , b] = C(0x2040a0),
    { color } = built(blue.awningBay).kit.cloth.parts(false);
  assert.ok(color[2] > color[0] * 4 && b > r);
  assert.deepEqual(built(blue.stoneFence).all, built(shelters.stoneFence).all);
});

test('a hearth is as wide as asked, lies where asked and says how far it bars the way', () => {
  const { hearthRing } = createProps({ houseKit, shapes, vnoise: createNoise(1).vnoise, hash: createHash(1) }),
    small = built((B, R) => hearthRing(B, R)),
    wide = built((B, R) => hearthRing(B, R, { scale: 2, live: false, at: [10, 3, -4], stones: B.stone }));
  assert.ok(small.points.rubble && !wide.points.rubble && wide.points.stone);
  assert.ok(Math.abs(wide.back - 2 * small.back) < 1e-9);
  const [from, to] = span(wide.all, 0);
  assert.ok(Math.abs((from + to) / 2 - 10) < 0.15 && to - from > 2.2 && to - from < 3.2);
  assert.ok(span(wide.all, 1)[0] > 2.7);
});

test('steep tents of a row are of nearly one size, as high as asked, and no two alike', () => {
  const { propTentSteep } = createProps({ houseKit, shapes, vnoise: createNoise(1).vnoise, hash: createHash(1) }),
    tops = [1, 2, 3, 4].map(seed => span(built((B, R) => propTentSteep(B, R, C(0x9a8a70), 3), seed).points.cloth, 1)[1]);
  assert.equal(new Set(tops).size, 4);
  for (const top of tops) assert.ok(top > 2.95 && top < 3.4, `${top}`);
});
