import assert from 'node:assert/strict';
import test from 'node:test';
import { createRoomKit, passageAt } from '../index.js';

// A stair cut down northwards from a landing, levelling into a wider mouth with a niche either side, then a lower tunnel on.
const STATIONS = [
  { x: 0, z: 0, floor: 12, half: 0.8, height: 2.3 },
  { x: 0, z: -2, floor: 12, half: 0.8, height: 2.3 },
  { x: 0, z: -20, floor: 0, half: 0.8, height: 2.3, steps: 50, damp: 0.3 },
  { x: 0, z: -28, floor: 0, half: 1.5, height: 2.6, damp: 1 },
  { x: 0, z: -40, floor: 0, half: 0.75, height: 1.9, damp: 0.6 },
];
const NICHES = [
  { along: 24, side: -1, sill: 0.6, wide: 1.2, high: 0.9, deep: 0.55 },
  { along: 25, side: 1, sill: 0.5, wide: 1.4, high: 1.0, deep: 0.5 },
];

function build() {
  const kit = createRoomKit(),
    R = kit.startRoom('hewn', { x: 100, z: 50 });
  kit.hewnPassage(R, { stations: STATIONS, niches: NICHES, closed: { end: true } });
  return R;
}

// Each triangle of a builder: its three corners and its face's normal (not normalised).
function* triangles(gb) {
  const { position } = gb.parts(false);
  for (let i = 0; i < position.length; i += 9) {
    const p = [0, 3, 6].map(k => [position[i + k], position[i + k + 1], position[i + k + 2]]),
      u = [0, 1, 2].map(k => p[1][k] - p[0][k]),
      v = [0, 1, 2].map(k => p[2][k] - p[0][k]);
    yield { p, n: [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]] };
  }
}

test('passageAt finds the floor, the width and the height along the stations', () => {
  const top = passageAt(STATIONS, 0.3, -1);
  assert.equal(top.floor, 12);
  assert.ok(Math.abs(top.across - 0.3) < 1e-9, 'positive to the right walking on (east, walking north)');
  const mid = passageAt(STATIONS, 0, -11);
  assert.ok(Math.abs(mid.floor - 6) < 1e-9, 'half way down the stair');
  assert.ok(Math.abs(mid.along - 11) < 1e-9);
  assert.ok(Math.abs(passageAt(STATIONS, 0, -24).half - 1.15) < 1e-9, 'widening into the mouth');
  assert.equal(passageAt(STATIONS, 1.2, -11), null, 'beside the stair is rock');
  assert.ok(passageAt(STATIONS, 1.2, -11, 0.5), 'unless a margin is given');
  assert.equal(passageAt(STATIONS, 0, 3), null, 'nor behind its first station');
});

test('a hewn passage is sound geometry, its rock facing into it', () => {
  const R = build(),
    stone = R.B.rock,
    { position, normal, color } = stone.parts(false);
  assert.ok(position.length > 0 && position.length % 9 === 0);
  for (const array of [position, normal, color]) for (const v of array) assert.ok(Number.isFinite(v));
  let walls = 0,
    inward = 0,
    floors = 0,
    up = 0;
  for (const { p, n } of triangles(stone)) {
    const cx = (p[0][0] + p[1][0] + p[2][0]) / 3 - 100,
      cy = (p[0][1] + p[1][1] + p[2][1]) / 3,
      cz = (p[0][2] + p[1][2] + p[2][2]) / 3 - 50,
      at = passageAt(STATIONS, 0, cz);
    if (!at || cz < -39 || cz > -0.5) continue;
    if (Math.abs(cx) > at.half * 0.8 && cy > at.floor + 0.4 && cy < at.floor + at.height * 0.6 && Math.abs(n[1]) < 0.3 * Math.hypot(...n)) {
      walls++;
      if (n[0] * -Math.sign(cx) > 0) inward++;
    }
    if (cz < -21 && Math.abs(cx) < at.half * 0.5 && Math.abs(cy - at.floor) < 0.2) {
      floors++;
      if (n[1] > 0) up++;
    }
  }
  assert.ok(walls > 200, `walls sampled: ${walls}`);
  assert.ok(inward / walls > 0.9, `walls facing in: ${inward} of ${walls}`);
  assert.ok(floors > 20 && up / floors > 0.95, `floor facing up: ${up} of ${floors}`);
});

test('niches are cut back into the walls, and the rock round the passage blocks light and bars the way', () => {
  const R = build(),
    { position } = R.B.rock.parts(false);
  let deepest = 0;
  for (let i = 0; i < position.length; i += 3) {
    const x = position[i] - 100,
      y = position[i + 1],
      z = position[i + 2] - 50;
    if (Math.abs(z + 2 + 18 + 4) < 0.5 && y > 0.7 && y < 1.4) deepest = Math.max(deepest, -x - 1.15);
  }
  assert.ok(deepest > 0.35, `the left niche reaches ${deepest.toFixed(2)} m back`);
  assert.ok(R.occluders.length >= 4 * 19, 'blocks of rock every two metres');
  assert.equal(R.solid.length, 2 * (STATIONS.length - 1) + 1, 'both walls and the closed end');
  assert.ok(Math.abs(R.solid[0].z - 9.8) < 1e-9, 'the end barrier starts where the passage ends');
  assert.notEqual(R.solid[5].rot, R.solid[3].rot, 'the barrier turns with the widening wall');
  // fifty steps, each a box of twelve triangles
  assert.ok(position.length / 9 > 50 * 12);
});

test('passageAt fills the object it is given', () => {
  const out = {},
    got = passageAt(STATIONS, 0, -30, 0, out);
  assert.equal(got, out);
  assert.equal(out.floor, 0);
  assert.equal(out.segment, 3);
});

test('the closed end meets the floor across the full passage and faces the walker', () => {
  const floorJoin = [...triangles(build().B.rock)].find(
    ({ p }) => p.every(v => v[2] <= 10) && p.some(v => v[0] < 99.5 && v[1] < 0) && p.some(v => v[0] > 100.5 && v[1] < 0),
  );
  assert.ok(floorJoin && floorJoin.n[2] > 0);
});
