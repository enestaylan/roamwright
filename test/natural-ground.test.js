import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { COUNTRIES, createNaturalCover, paintNaturalCover } from '../geometry/land/natural-cover.js';
import { createNoise } from '../math/numbers/noise.js';
import { createHash } from '../math/numbers/random.js';
import { createNaturalGround } from '../rendering/land/natural-ground.js';
import { createOpenGrass, OPEN_GRASS } from '../geometry/plants/open-grass.js';
import { growGrass } from '../rendering/plants/grass-about.js';

const mean = (cover, x0, z0, side = 20) => {
  const sum = [0, 0, 0, 0],
    here = [];
  for (let i = 0; i < 100; i++)
    cover.at(x0 + ((i % 10) / 10) * side, z0 + (Math.floor(i / 10) / 10) * side, here).forEach((share, k) => (sum[k] += share / 100));
  return sum;
};

test('each country lies as it says, and rows of data lie softly over it', () => {
  for (const country of Object.keys(COUNTRIES)) {
    const [dry] = mean(createNaturalCover({ country }), 0, 0, 400);
    assert.ok(Math.abs(dry - COUNTRIES[country].dry) < 0.25, `${country}: ${dry}`);
  }
  const cover = createNaturalCover({
    areas: [
      { x: 0, z: 0, radius: 10, soft: 4, worn: 1 },
      { points: [[40, -20], [80, -20], [80, 20], [40, 20]], dry: 1, stony: 1 }, // prettier-ignore
    ],
    ways: [{ line: [[-60, 30], [60, 30]], width: 2 }], // prettier-ignore
  });
  assert.equal(cover.at(0, 0, [])[3], 1);
  assert.equal(cover.at(0, 30, [])[3], 1);
  assert.equal(cover.at(-40, -40, [])[3], 0);
  assert.deepEqual(cover.at(60, 0, []).filter((_, i) => i === 0 || i === 2), [1, 1]); // prettier-ignore
  const edge = [...Array(40)].map((_, i) => cover.at(8 + i * 0.2, 0, [])[3]);
  assert.ok(edge.filter(share => share > 0.05 && share < 0.95).length > 8, 'it wears out over metres, not at a line');
});

test('the border of an area strays in bays when it is told to, as far as told and no farther', () => {
  const field = { points: [[-200, 0], [200, 0], [200, 200], [-200, 200]], soft: 4, dry: 1, damp: 0 }, // prettier-ignore
    borderOf = more => {
      const { at } = createNaturalCover({ country: 'lawn', areas: [{ ...field, ...more }] });
      // for each place along it, where one is half way over
      return Array.from(
        { length: 76 },
        (_, i) => Array.from({ length: 121 }, (_, k) => k * 0.5 - 30).find(z => at(i * 5 - 188, z, [])[0] > 0.6) ?? 99,
      );
    },
    reach = line => Math.max(...line) - Math.min(...line),
    [plain, strayed] = [borderOf({}), borderOf({ strays: 14 })];
  assert.ok(reach(plain) < 7, `${reach(plain)} m`);
  assert.ok(reach(strayed) > 14 && Math.max(...strayed.map(Math.abs)) < 14 + 7, `${reach(strayed)} m`);
  // in long bays, not in teeth
  assert.ok(
    strayed.slice(1).every((z, i) => Math.abs(z - strayed[i]) < 9),
    strayed.join(' '),
  );
});

test('an area brings the tones of its own soil, and they go over into the country', () => {
  const needles = 0x8a5a3c,
    given = { country: 'lawn', areas: [{ x: 0, z: 0, radius: 10, soft: 4, dry: 1, damp: 0, tones: { straw: needles } }] },
    cover = createNaturalCover(given),
    [red, , blue] = cover.colorAt(0, 0, []);
  assert.deepEqual([red, blue], [0x8a, 0x3c]);
  const plain = createNaturalCover({ ...given, areas: given.areas.map(({ tones: _, ...row }) => row) });
  assert.deepEqual(cover.colorAt(40, 40, []), plain.colorAt(40, 40, []), 'beyond it the country keeps its own');
  const reds = [...Array(30)].map((_, i) => cover.colorAt(7 + i * 0.25, 0, [])[0]);
  assert.ok(new Set(reds).size > 8, `it changes over metres: ${reds}`);
  assert.throws(() => createNaturalCover({ areas: [{ x: 0, z: 0, radius: 3, tones: 0x8a5a3c }] }), /tones/);
});

test('a way brings the tone of its own earth, and leaves the ground beside it as it is', () => {
  const way = { line: [[-20, 0], [20, 0]], width: 2, soft: 1 }, // prettier-ignore
    [plain, pale] = [{}, { tones: { earth: 0xe0c8a0 } }].map(own => createNaturalCover({ country: 'steppe', ways: [{ ...way, ...own }] })),
    toneAt = (cover, z) => cover.colorAt(3, z, [0, 0, 0]).slice(0, 3);
  toneAt(pale, 0).forEach((share, i) => assert.ok(Math.abs(share - [0xe0, 0xc8, 0xa0][i]) < 3, `${toneAt(pale, 0)}`)); // a few stones lie in it
  assert.notDeepEqual(toneAt(plain, 0), toneAt(pale, 0));
  assert.deepEqual(toneAt(plain, 9), toneAt(pale, 9));
});

test('what a worker paints is what the sampler says, and the tone follows it', () => {
  const data = { country: 'steppe', areas: [{ x: 0, z: 0, radius: 6, worn: 1, stony: 0 }], seed: 4 },
    map = paintNaturalCover({ cover: data, span: 32, texels: 16 }),
    cover = createNaturalCover(data),
    at = 4 * (8 * 16 + 8);
  assert.deepEqual(
    [...map.slice(at, at + 4)],
    cover.at(1, 1, []).map(share => Math.round(share * 255)),
  );
  const { earth } = COUNTRIES.steppe.tones;
  assert.deepEqual(cover.colorAt(0, 0, []).map(Math.round), [earth >> 16, (earth >> 8) & 255, earth & 255]);
});

test('a row or a country that is wrong is told in one line', () => {
  assert.throws(() => createNaturalCover({ country: 'moon' }), /no country "moon".*heath/);
  assert.throws(() => createNaturalCover({ areas: [{ worn: 1 }] }), /areas\[0\] has neither/);
  assert.throws(() => createNaturalCover({ ways: [{ width: 2 }] }), /ways\[0\] has no/);
});

test('ground is painted anew where a world has since built, and the last asked for holds', async () => {
  const ground = createNaturalGround({ span: 64, texels: 32 });
  assert.equal(ground.cover().at(5, 5, [])[3], 0);
  await Promise.all([ground.paint(), ground.paint([{ x: 5, z: 5, radius: 4, worn: 1 }])]);
  assert.equal(ground.cover().at(5, 5, [])[3], 1);
});

test('every country bears its grass, in colours that are numbers', () => {
  const hash = createHash(3),
    { vnoise: noise } = createNoise(5),
    tuft = {};
  for (const country of Object.keys(COUNTRIES)) {
    const { at: coverAt, colorAt, grass } = createNaturalCover({ country }),
      tuftAt = createOpenGrass({ look: OPEN_GRASS[grass], noise, ground: () => 2, depth: () => -9, coverAt, colorAt });
    let blades = 0;
    for (let i = 0; i < 2500; i++) {
      const [x, z] = [(i % 50) * 3, Math.floor(i / 50) * 3];
      if (!tuftAt(x, z, hash(x, z, 1), hash(x, z, 2), x, z, tuft, 0.36)) continue;
      assert.ok(tuft.r > 0 && tuft.g > 0 && tuft.b > 0, `${country} at ${x}, ${z}: ${tuft.r}`);
      if (tuft.plant !== 'litter') blades++;
    }
    assert.ok(blades > (country === 'waste' ? 200 : 900), `${country}: ${blades} of 2500 cells`);
  }
});

test('grass stands on the country and not where it is worn or closed', () => {
  const camera = new THREE.PerspectiveCamera(),
    ground = createNaturalGround({ areas: [{ x: 0, z: 0, radius: 200, worn: 1 }] }),
    count = options => {
      const parent = new THREE.Group(),
        grass = growGrass({ parent, camera, groundAt: () => 0, ...options });
      camera.position.set(0, 1.7, 0);
      for (let i = 0; i < 40; i++) grass.update(i / 60);
      grass.tread(1, 1, 0.3);
      grass.update(1);
      grass.batch.choose(camera);
      const stands = grass.batch.chosen().length;
      grass.dispose();
      return stands;
    };
  const meadow = count({ cover: createNaturalGround().cover });
  assert.ok(meadow > 0);
  assert.equal(count({ cover: ground.cover }), 0);
  assert.equal(count({ cover: createNaturalGround().cover, clearAt: () => false }), 0);
});

test('cover held at points far apart has no border finer than they are', () => {
  const steepest = held => {
    const cover = createNaturalCover({ areas: [{ x: 0, z: 0, radius: 10, soft: 0.2, worn: 1 }], held });
    let most = 0;
    for (let x = 6; x < 14; x += 0.1) most = Math.max(most, Math.abs(cover.at(x + 0.1, 0, [])[3] - cover.at(x, 0, [])[3]) / 0.1);
    return most;
  };
  assert.ok(steepest(2) < 1, 'over two metres it is never crossed between two points');
  assert.ok(steepest(0) > steepest(2) * 1.5);
});

test('a strip nobody mows stands tall in a lawn, and passes softly into what is cut', () => {
  const cover = createNaturalCover({ country: 'lawn', unmown: [{ line: [[-50, 0], [50, 0]], width: 4, soft: 1 }] }), // prettier-ignore
    tuftAt = createOpenGrass({
      look: OPEN_GRASS.lawn,
      noise: createNoise(3).vnoise,
      ground: () => 0,
      depth: () => -5,
      coverAt: cover.at,
      colorAt: cover.colorAt,
      unmownAt: cover.unmownAt,
    }),
    tallAt = z => {
      const heights = Array.from({ length: 60 }, (_, i) => {
        const tuft = {};
        return tuftAt(i * 1.3 - 40, z, 0.5, 0.3, i, 0, tuft, 0.36) ? tuft.tall : 0;
      });
      return heights.reduce((sum, one) => sum + one, 0) / heights.length;
    };
  assert.equal(cover.unmownAt(0, 0), 1);
  assert.equal(cover.unmownAt(0, 9), 0);
  assert.equal(createNaturalCover({ country: 'lawn' }).unmownAt(0, 0), 0);
  assert.ok(tallAt(0) > 3 * tallAt(9));
});
