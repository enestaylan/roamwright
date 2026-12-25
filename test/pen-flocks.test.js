import assert from 'node:assert/strict';
import test from 'node:test';
import { CrowdFigure } from '../motion/crowds/crowd-figure.js';
import { headAtHalt } from '../motion/herds/crowd-herd.js';
import { followRoutine } from '../motion/crowds/crowd-routine.js';
import { penFlocks } from '../motion/herds/pen-flocks.js';
import { registerCrowd } from '../rendering/people/crowd-register.js';

const pen = (x, z, n) => ({
  x,
  z,
  animals: Array.from({ length: n }, (_, i) => [
    x + (i % 3) * 2,
    9,
    z + Math.floor(i / 3) * 2,
    i,
    0.9 + i * 0.01,
    i % 2 ? 0x5a4a3c : 0xe6dfcc,
  ]),
});

test('the beasts of many pens make a few herds, each beast at home in its place', () => {
  const crowds = penFlocks([pen(0, 0, 9), pen(40, 10, 9), pen(3000, 0, 4)], { roam: 0.4, reach: 200 });
  assert.deepEqual(
    crowds.map(crowd => crowd.list.length),
    [18, 4],
  );
  const [near] = crowds,
    homes = [...pen(0, 0, 9).animals, ...pen(40, 10, 9).animals],
    at = {};
  assert.ok(near.range >= 200 + 20 && near.range < 260, 'drawn from its reach beyond its furthest beast');
  let down = 0,
    lying = 0,
    walking = 0,
    seen = 0;
  near.list.forEach((spec, i) => {
    const beast = new CrowdFigure(spec);
    for (let t = 0; t < 600; t += 1.7) {
      assert.ok(followRoutine(beast, t, at, headAtHalt));
      assert.ok(Math.hypot(at.x - homes[i][0], at.z - homes[i][2]) <= 0.4 + 1e-9, 'it keeps to its place');
      seen++;
      if (at.speed > 0) walking++;
      else if (at.rest) lying++;
      else if (at.head > 0.5) down++;
    }
  });
  assert.ok(down / seen > 0.3 && lying / seen > 0.05 && walking > 0, `grazing ${down}, lying ${lying}, walking ${walking} of ${seen}`);
  assert.ok(new Set(near.list.map(beast => beast.ph)).size === near.list.length, 'no two in step');
});

test('a beast with a coat of its own wears it in its crowd', () => {
  const [{ list, x, z, range }] = penFlocks([pen(0, 0, 4)]),
    crowd = registerCrowd([], list, { tones: [], x, z, range, kind: 'herd', beasts: {} });
  assert.deepEqual(
    crowd.list.map(beast => beast.c1.getHex()),
    [0xe6dfcc, 0x5a4a3c, 0xe6dfcc, 0x5a4a3c],
  );
});

test('a soldier wears a tone of his troop, whatever horse he has the number of', () => {
  const tones = [0x6a5a48, 0x4b5150],
    crowd = registerCrowd(
      [],
      [0, 60, 96].map(coat => ({ ax: 0, az: 0, bx: 0, bz: 0, coat })),
      { tones, x: 0, z: 0, range: 10, kind: 'trooper' },
    );
  for (const { c1 } of crowd.list) assert.ok(c1.r > 0 && c1.g > 0, `a blue out of nowhere: ${c1.getHexString()}`);
});
