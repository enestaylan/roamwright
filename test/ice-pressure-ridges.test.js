import assert from 'node:assert/strict';
import test from 'node:test';
import { buildPressureRidgeBlocks as fromBarrel } from '../geometry/index.js';
import { buildPressureRidgeBlocks } from '../geometry/ice-shards.js';
import { mulberry32 } from '../math/random.js';

// A builder that keeps every vertex it is given, as flat arrays.
function keeper() {
  const out = { position: [], skin: [] };
  return {
    out,
    raw: (x, y, z, nx, ny, nz, r, g, b) => {
      out.position.push(x, y, z);
      out.skin.push(nx, ny, nz, r, g, b);
    },
  };
}
const flatGround = () => 2;
const VERTICES_PER_BLOCK = 36; // six faces of two triangles, each vertex given once
const WALL_HALF = 2.5, // metres either side of its fault a wall stands in (the builder's default)
  BAND = 16; // metres of scattered shards beside it (the builder's default)
// The middle of each block a keeper was given.
const centres = builder => {
  const pts = [];
  for (let i = 0; i < builder.out.position.length; i += VERTICES_PER_BLOCK * 3) {
    let x = 0,
      z = 0;
    for (let k = 0; k < VERTICES_PER_BLOCK; k++) {
      x += builder.out.position[i + k * 3];
      z += builder.out.position[i + k * 3 + 2];
    }
    pts.push([x / VERTICES_PER_BLOCK, z / VERTICES_PER_BLOCK]);
  }
  return pts;
};
// How far a point lies from a polyline in the plane.
const offCourse = (pts, [x, z]) => {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1],
      [bx, bz] = pts[i];
    const dx = bx - ax,
      dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
};
const faults = [
  { from: [0, 0], to: [0, 400], bend: 0.2 },
  { from: [300, -100], to: [120, 300], bend: 0.15 },
  { from: [-200, -300], to: [200, -200], bend: 0.12 },
];
const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-9;

test('each pressure ridge wanders about its own fault, pinned at both ends, or lies straight when asked', () => {
  assert.equal(fromBarrel, buildPressureRidgeBlocks);
  const { faults: courses } = buildPressureRidgeBlocks(faults, keeper(), { x: 0, z: 0 }, flatGround, mulberry32(7));
  assert.equal(courses.length, faults.length);
  for (const [i, course] of courses.entries()) {
    const { from, to, bend } = faults[i];
    const chord = Math.hypot(to[0] - from[0], to[1] - from[1]);
    assert.ok(Math.abs(course.length - chord) < 1e-9);
    assert.ok(near(course.pts[0], from) && near(course.pts.at(-1), to), 'pinned at both ends');
    const alongX = (to[0] - from[0]) / chord,
      alongZ = (to[1] - from[1]) / chord;
    let far = 0;
    for (const [x, z] of course.pts) far = Math.max(far, Math.abs((x - from[0]) * alongZ - (z - from[1]) * alongX));
    assert.ok(far > 0.05 * chord, `ridge ${i} wanders (${far.toFixed(1)} m of ${chord} m)`);
    assert.ok(far <= bend * chord + 1e-6, 'and never past its bend');
  }
  const straight = buildPressureRidgeBlocks([{ from: [0, 0], to: [100, 0], bend: 0 }], keeper(), { x: 0, z: 0 }, flatGround, mulberry32(1));
  for (const [x, z] of straight.faults[0].pts) assert.ok(Math.abs(z) < 1e-9 && x >= 0 && x <= 100);
});

test('a ridge stands in a broken wall on its fault with shards scattered beside it, and breaks up towards its end', () => {
  const builder = keeper();
  const run = buildPressureRidgeBlocks([{ from: [0, 0], to: [0, 400], bend: 0.2 }], builder, { x: 0, z: 0 }, flatGround, mulberry32(11));
  const placed = centres(builder);
  assert.equal(placed.length, run.blocks);
  assert.ok(run.blocks > 150 && run.blocks < 400, `${run.blocks} blocks`);
  const course = run.faults[0].pts;
  let inWall = 0;
  for (const p of placed) {
    const off = offCourse(course, p);
    assert.ok(off <= WALL_HALF + BAND + 1e-6, `a block lies ${off.toFixed(1)} m from its fault`);
    if (off <= WALL_HALF) inWall++;
  }
  assert.ok(inWall / placed.length > 0.25, 'more than a quarter stand in the wall');
  assert.ok(inWall / placed.length < 0.6, 'and the rest are scattered about it');
  // the solids are whole slabs near the start of the fault and none where it has broken up
  assert.ok(run.solids.length > 5);
  const shares = run.solids.map(({ z }) => z / 400);
  const mean = shares.reduce((a, b) => a + b, 0) / shares.length;
  assert.ok(mean < 0.45, `mean share along the fault ${mean.toFixed(2)}`);
  assert.ok(Math.max(...shares) < 0.9, 'no solid slab where the ridge has broken up');
  const reach = 0.2 * 400 + WALL_HALF + BAND; // the course's widest swing and the band beside it
  for (const { x, z, r } of run.solids)
    assert.ok(r >= 3 * 0.47 - 1e-9 && Math.abs(x) <= reach && z > -reach && z < 400 + reach, 'a whole slab lies along its fault');
});

test('a place that holds nothing gets no block, and the blocks stand on the ground', () => {
  const clearing = [0, 200]; // on the fault's straight line, halfway along
  const builder = keeper();
  const { blocks, solids } = buildPressureRidgeBlocks(
    [{ from: [0, 0], to: [0, 400], bend: 0 }],
    builder,
    { x: 1000, z: -50 },
    flatGround,
    mulberry32(5),
    { holdAt: (x, z) => (Math.hypot(x - clearing[0], z - clearing[1]) < 24 ? 0 : 1) },
  );
  const pos = builder.out.position;
  assert.ok(blocks > 100);
  for (let i = 0; i < pos.length; i += 3) {
    assert.ok(Math.hypot(pos[i] - 1000 - clearing[0], pos[i + 2] + 50 - clearing[1]) > 24 - 8, 'no vertex deep inside the clearing');
    assert.ok(Number.isFinite(pos[i + 1]) && pos[i + 1] > 2 - 0.36 * 7 - 4, 'at the ground it stands on');
  }
  assert.ok(solids.length > 0);
  for (const { x, z } of solids)
    assert.ok(Math.abs(x - 1000) <= WALL_HALF + BAND && z > -50 && z < 350, 'solids come back in world metres');
});

test('the same seed lays the same ridge twice, and a fault with no length lays nothing', () => {
  const lay = () => {
    const builder = keeper();
    buildPressureRidgeBlocks(faults, builder, { x: 40, z: -900 }, flatGround, mulberry32(3));
    return builder.out;
  };
  const a = lay(),
    b = lay();
  assert.deepEqual(a.position, b.position);
  assert.deepEqual(a.skin, b.skin);
  assert.ok(a.position.length > VERTICES_PER_BLOCK * 3 * 300);
  assert.ok(a.position.every(Number.isFinite) && a.skin.every(Number.isFinite));
  const none = buildPressureRidgeBlocks([{ from: [5, 5], to: [5.2, 5] }], keeper(), { x: 0, z: 0 }, flatGround, mulberry32(3));
  assert.equal(none.blocks, 0);
  assert.equal(none.solids.length, 0);
  assert.equal(none.faults[0].length, 0);
});
