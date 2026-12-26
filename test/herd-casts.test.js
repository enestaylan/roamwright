import assert from 'node:assert/strict';
import test from 'node:test';
import { mulberry32 } from '../math/numbers/random.js';
import { castArrays } from '../rendering/animals/animal-cattle-cast.js';
import { herdArrays } from '../rendering/animals/animal-herd-cast.js';
import { grazeHerd } from '../motion/herds/herd-graze.js';
import { tablePoint } from '../motion/bodies/pose-table.js';
import { troopArrays } from '../rendering/animals/animal-troop-cast.js';
import { HORSE_HERD } from '../rendering/animals/crowd-herd.js';
import { maxOf } from './skin-checks.js';

test('herds, farm beasts and a column are cast as arrays with nothing passed', () => {
  const random = Math.random;
  Math.random = mulberry32(5);
  try {
    const levels = [
      { skin: 0, cell: 0, from: 0 },
      { skin: 1, cell: 0.1, from: 40 },
    ];
    for (const build of ['hen', 'camel', 'pack camel', 'horse', 'sheep']) {
      const herd = herdArrays({
        build,
        coat: build === 'horse' ? 0x6a4630 : null,
        speed: 1,
        moments: 4,
        rests: build === 'hen' ? ['peck', 'settle'] : null,
        look: null,
        size: 1,
        levels,
      });
      assert.equal(herd.levels.length, 2, build);
    }
    // a cur and a cat as a street's crowd asks for them: four levels, the nearest drawing four of a herd at full detail, and their rests
    for (const breed of ['streetDog', 'cat']) {
      const cat = breed === 'cat';
      const herd = herdArrays({
        build: breed,
        coat: breed,
        speed: cat ? 0.5 : 1.3,
        moments: 8,
        rests: cat ? ['sit', 'lie'] : ['sniff', 'sit', 'lie'],
        look: { kind: 'hound', breed, h: 1, c1: 0xc8b090, c2: 0x8a7050 },
        size: cat ? 0.3 : 0.355,
        levels: [
          { skin: 2, cell: 0, from: 0, most: 4 },
          { skin: 0, cell: 0, from: 5, most: 12 },
          { skin: 1, cell: 0, from: 12 },
          { skin: 1, cell: 0.14, from: 28 },
        ],
      });
      assert.equal(herd.levels.length, 4, breed);
      assert.equal(herd.levels[0].most, 4, `${breed}: the nearest level draws four of a herd at once`);
      assert.ok(herd.levels[0].aTag.length > herd.levels[1].aTag.length, `${breed}: finest level has more points than middle`);
      assert.ok(
        herd.levels.every(level => level.rows.rests.length === (cat ? 2 : 3) && level.rows.walk[1] === 8),
        `${breed}: its rests and eight moments of its walk`,
      );
    }
    const farm = castArrays({ build: 'cow', casts: [[false, 2]] });
    assert.ok(farm.length > 0);
    const heights = cast => cast.position.filter((_, i) => i % 3 === 1),
      low = cast => heights(cast).reduce((m, v) => (v < m ? v : m), Infinity),
      high = cast => maxOf(heights(cast)),
      [standing, grazing, fallen] = castArrays({
        build: 'ox',
        casts: [
          [false, 2],
          [true, 2],
          [false, 2, true],
        ],
      });
    for (const [grazing, lod] of [
      [false, 2],
      [false, 1],
      [false, 0],
      [true, 2],
      [true, 0],
    ]) {
      const cast = castArrays({ build: 'ox', casts: [[grazing, lod]] })[0];
      assert.ok(
        Object.values(cast).every(array => array.length > 0 && array.every(Number.isFinite)),
        `an ox cast ${grazing ? 'grazing' : 'standing'}, lod ${lod}`,
      );
    }
    assert.ok(high(grazing) < high(standing), 'a grazing beast`s head is lower');
    assert.ok(low(fallen) > 0.1, 'a dead beast`s legs go out level over the ground');
    for (const q of [0, 1, 2]) {
      const column = troopArrays({
          beast: 'horse',
          q,
          paces: [
            [1.6, 8],
            [3.6, 8],
            [7, 8],
          ],
        }),
        oxen = troopArrays({ beast: 'ox', q, paces: [[1.1, 8]] });
      assert.equal(column.paces.length, 3, `a column of horses at detail ${q} walks, trots and gallops`);
      assert.equal(oxen.paces.length, 1, `a column of oxen at detail ${q} walks`);
      assert.ok(
        [...column.paces, ...oxen.paces].every(pace => pace.count === 8 && pace.stride > 0),
        'eight moments of each pace, and how far one stride carries',
      );
      assert.equal(column.table.data.length / 2 >= column.table.vertices * 26, true, 'standing, fallen and three paces in one table');
      assert.equal(column.rises.length, 26, 'and how high its back stands in each');
      assert.equal(column.fallen, 1);
      assert.equal(oxen.fallen, -1, 'an ox is never cast fallen');
    }
  } finally {
    Math.random = random;
  }
});

test('a herd of horses is drawn finest beside the visitor and ever lighter beyond, and lies down on the ground', t => {
  const chance = t.mock.method(Math, 'random');
  // three moods in which a horse swishes its tail far aside
  for (const mood of [0.007, 0.132, 0.386]) {
    chance.mock.mockImplementation(() => mood);
    const herd = herdArrays({ build: 'horse', coat: 0x6a4630, speed: 1.3, moments: 2, look: null, size: 1, ...HORSE_HERD }),
      points = herd.levels.map(level => level.aTag.length);
    assert.ok(points[0] > 3 * points[1] && points[1] > 2 * points[2], `each level lighter than the last: ${points}`);
    for (const level of herd.levels.slice(0, 3)) {
      const [first, count] = level.rows.rests[1],
        heights = pose => Array.from({ length: level.table.vertices }, (_, i) => tablePoint(level.table, pose, i)[1]),
        standing = heights(first),
        lying = heights(first + count - 1),
        low = lying.reduce((least, y) => Math.min(least, y), Infinity);
      assert.ok(maxOf(lying) < 0.85 * maxOf(standing), 'it is down');
      assert.ok(low > -0.08, `and not in the ground: ${low}`);
    }
  }
});

test('a round lets its beast lie only where it does not graze', () => {
  const rng = mulberry32(5),
    rounds = grazeHerd(rng, { count: 60, x: 0, z: 0 });
  let lies = 0,
    grazes = 0;
  rounds.forEach(g =>
    g.legs.forEach(leg => {
      if (leg.rest !== 1) {
        if (leg.graze) grazes++;
        return assert.equal(leg.settle, undefined);
      }
      lies++;
      assert.ok(leg.graze && leg.settle > 2, 'it takes its time to lie down');
    }),
  );
  assert.ok(lies > 5 && grazes > 3 * lies, `${lies} halts lying, ${grazes} grazing`);
});
