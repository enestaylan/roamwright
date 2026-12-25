import assert from 'node:assert/strict';
import test from 'node:test';
import { GeometryBuilder, buildQuarryBenches, buildQuarryDrift, createQuarryDriftRoof, createWorkedField, mulberry32 } from '../index.js';

const dust = () => [0.48, 0.41, 0.32];

test('quarry benches follow the drawn ground and share fallen rock across benches', async () => {
  const unitRock = {};
  const pit = {
    cx: 5,
    cz: -3,
    rx: 46,
    rz: 44,
    floor: 2,
    bench: 6,
    benches: 2,
    points: 128,
    rockCount: 16,
    ground(x, z) {
      const distance = Math.hypot(x - 5, z + 3);
      return distance < 29 ? 2 : distance < 38 ? 8 : 14;
    },
    dust,
    bed: 2,
    tones: [0xa99c84, 0xc0b193],
    capTone: 0xc5b69e,
    seed: 45,
    rock: unitRock,
  };
  const near = new GeometryBuilder();
  const far = new GeometryBuilder();
  let copies = 0;
  let yielded = 0;
  const rocks = {
    add(rock, _colour, matrix) {
      assert.equal(rock, unitRock);
      const [, y] = matrix.elements.slice(12, 15);
      assert.ok(y > 0 && y < 14);
      copies++;
    },
  };
  const breathe = async () => yielded++;
  await buildQuarryBenches(pit, near, rocks, { rng: mulberry32(15), breathe });
  assert.equal(copies, pit.benches * pit.rockCount * 2);
  assert.ok(yielded > pit.benches * 2, 'yields within benches as well as between them');

  const farRandom = mulberry32(15);
  const start = farRandom.state();
  await buildQuarryBenches(pit, far, rocks, { rng: farRandom, breathe, far: true });
  assert.equal(farRandom.state(), start, 'the far faces place no fallen blocks');
  assert.ok(near.count > far.count && far.count > 500);
  const positions = near.parts(false).position;
  assert.ok(
    positions.some((height, i) => i % 3 === 1 && height > 12),
    'the upper bench reaches the rim',
  );
});

test('quarry drift closes before rising ground and shades its inner floor into darkness', () => {
  const roof = createQuarryDriftRoof({ half: 3, height: 4.5, round: 2, ragged: 0, seed: 7, noise: () => 0.5 });
  assert.equal(roof(0, 0), 4.5);
  assert.equal(roof(3, 0), 0);
  assert.equal(roof(-2, 0), roof(2, 0));

  const face = new GeometryBuilder();
  const ground = x => (x < 12 ? 2 : 9);
  buildQuarryDrift(face, { x: 3, z: 8, dx: 1, dz: 0, floor: 2, roof }, { ground, spacing: 1, lip: 0.4, depth: 14, tone: 0x9e897a });
  const { position, color, index } = face.parts(false);
  const xCoordinates = position.filter((_, i) => i % 3 === 0);
  const last = Math.max(...xCoordinates);
  assert.ok(Math.min(...xCoordinates) < 3 && last > 10 && last < 12);
  assert.ok(index.length > 100);
  assert.ok(color[0] > color[xCoordinates.indexOf(last) * 3] * 10, 'the floor fades from the lip to the closed end');

  const shallow = new GeometryBuilder();
  buildQuarryDrift(
    shallow,
    { x: 3, z: 8, dx: 1, dz: 0, floor: 2, roof },
    {
      ground,
      spacing: 0.5,
      lip: 0.4,
      depth: 2,
      tone: 0x9e897a,
      sill: [0.02, 0.06],
    },
  );
  const shallowPositions = shallow.parts(false).position;
  assert.equal(Math.max(...shallowPositions.filter((_, i) => i % 3 === 0)), 5);
  assert.ok(Math.abs(shallowPositions[1] - 2.02) < 1e-6, 'the floor starts at the configured sill');
});

test('field ridges stay inside the tilled end and reuse the same mound geometry', () => {
  const field = createWorkedField({
    bounds: { x0: 0, x1: 22, z0: 0, z1: 5 },
    spacing: 1.4,
    frontAt: () => 16,
    earthTones: [0x887350, 0x967b56],
    furrowTone: 0x574331,
  });
  const shapes = new Set();
  let runs = 0;
  const earth = {
    add(shape, _colour, matrix) {
      shapes.add(shape);
      const [x, , z] = matrix.elements.slice(12, 15);
      assert.ok(x > 0 && x < 16.6 && z > 0);
      runs++;
    },
  };
  field.buildRidges(earth, { Y: (x, z) => x * 0.02 + z * 0.003 }, mulberry32(61));
  field.buildRidges(earth, { Y: () => 0 }, mulberry32(62));
  assert.ok(runs > 35);
  assert.equal(shapes.size, 1);
});

test('field buildRidges with breathe matches synchronous output and yields per row', async () => {
  const field = createWorkedField({
    bounds: { x0: 0, x1: 22, z0: 0, z1: 5 },
    spacing: 1.4,
    frontAt: () => 16,
    earthTones: [0x887350, 0x967b56],
    furrowTone: 0x574331,
  });
  const syncOps = [],
    asyncOps = [];
  const sink = list => ({ add: (_shape, colour, matrix) => list.push([...colour, ...matrix.elements]) });
  field.buildRidges(sink(syncOps), { Y: (x, z) => x * 0.02 + z * 0.003 }, mulberry32(61));
  let breaths = 0;
  await field.buildRidges(sink(asyncOps), { Y: (x, z) => x * 0.02 + z * 0.003 }, mulberry32(61), async () => void breaths++);
  assert.ok(breaths >= 3);
  assert.deepEqual(asyncOps, syncOps);
});
