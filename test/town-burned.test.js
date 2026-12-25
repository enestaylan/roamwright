import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BURNED_DEFAULTS,
  BURNED_RUIN_HEIGHT,
  BURNED_WALL_SHADE,
  burnHouse,
  createHouseKit,
  createNoise,
  createTownHouses,
  createUnitShapes,
  kitScorched,
  mulberry32,
} from '../index.js';

const shapes = createUnitShapes();
const pitched = {
  style: 'stone',
  render: [0x8a8478, 0x958f82],
  storeys: [1, 3],
  shops: 0.2,
  lit: 0.3,
  pitched: { hip: 0.3, dome: 0.1, chimney: 1, timber: 0.5 },
};
const lots = count =>
  Array.from({ length: count }, (_, i) => ({
    u: (i % 6) * 16,
    v: Math.floor(i / 6) * 18,
    du: 0,
    dv: 1,
    w: 7 + (i % 4),
    d: 8 + (i % 3),
    faces: i % 2 ? 'street' : 'lane',
    district: 'default',
    around: [
      [0, -1],
      [0, -1],
      [0, -1],
      [0, -1],
    ],
  }));
// raiseHouses with a world as small as it needs: the specs of the houses it raised.
const raise = style => {
  const K = { f: { world: (u, v) => [u, v] }, Y: () => 0, G: () => 0, sp: null };
  const houses = createTownHouses({ addBox: () => {}, styles: { default: style } });
  return houses.raiseHouses(K, mulberry32(5), lots(48), { add: () => 1 }, { add: () => {} }).houses;
};

test('a burned house is decided by its own seed, and about the share asked of them burn to a shell', () => {
  const spec = seed => ({ seed, h: 8, col: [0.6, 0.55, 0.5], pitched: true, form: 'gable', chim: true, litP: 0.3 });
  for (let seed = 0; seed < 20; seed++)
    assert.deepEqual(burnHouse(spec(seed), { share: 0.4 }), burnHouse(spec(seed), { share: 0.4 }), 'the same seed burns the same');
  const ruined = share => {
    let n = 0;
    for (let seed = 0; seed < 2000; seed++) if (burnHouse(spec(seed * 7919), { share }).ruin === 0) n++;
    return n / 2000;
  };
  assert.ok(Math.abs(ruined(0.3) - 0.3) < 0.04, `three in ten burn to shells (${ruined(0.3)})`);
  assert.ok(Math.abs(ruined(BURNED_DEFAULTS.share) - BURNED_DEFAULTS.share) < 0.04, '`true` takes the defaults');
  assert.equal(ruined(0), 0, 'none when none are asked');
  assert.equal(burnHouse(spec(3), true).litP, 0, 'no burned house has a lit window');
});

test('a shell is lower, darker and roofless far off, and a standing house is scorched; a courtyard house keeps its form', () => {
  const houses = createTownHouses({ styles: { default: pitched } });
  const rng = mulberry32(31);
  let shells = 0;
  let scorched = 0;
  for (let i = 0; i < 80; i++) {
    const s = houses.shapeHouse({ w: 6 + (i % 7), d: 7 + (i % 5), faces: i % 2 ? 'street' : 'lane', district: 'default' }, rng);
    s.seed = (rng() * 1e9) | 0;
    const was = structuredClone(s);
    burnHouse(s, { share: 0.4 });
    assert.equal(s.litP, 0);
    assert.deepEqual([s.w, s.d, s.seed, s.n], [was.w, was.d, was.seed, was.n], 'its lot and storeys are kept');
    if (s.ruin === 0) {
      shells++;
      assert.ok(s.h < was.h && s.col.every((c, k) => c < was.col[k]), 'a shell is lower and charred');
      assert.ok(!s.chim && s.form === 'flat' && !s.extra, 'a shell has no chimney nor roof');
      const far = [];
      houses.farHouse({ add: kind => (far.push(kind), far.length) }, s, 0, 0, 0, 0);
      assert.deepEqual(far, ['box', 'box'], 'far off, a shell is its walls and the ash inside them');
    } else {
      scorched++;
      assert.ok(s.h === was.h && s.form === was.form && s.extra === 'scorched', 'a standing house keeps its height and wears soot');
      const far = [];
      houses.farHouse({ add: kind => (far.push(kind), far.length) }, s, 0, 0, 0, 0);
      if (s.form === 'dome') assert.ok(!s.charred && s.rc[0] < was.rc[0], 'a dome is blackened');
      else assert.ok(s.charred && !far.includes('eaves') && !far.includes('pyr'), 'no roof is left on it far off');
    }
  }
  assert.ok(shells > 10 && scorched > 10);
  const court = burnHouse({ seed: 2, h: 9, col: [0.7, 0.6, 0.5], court: [4, 4], up: [1], litP: 0.3 }, { share: 0 });
  const spared = burnHouse({ seed: 2, h: 9, col: [0.7, 0.6, 0.5], form: 'gable', pitched: true, litP: 0.3 }, { share: 0, spared: 1 });
  assert.ok(!spared.extra && !spared.charred && spared.litP === 0, 'a house the fire never reached stands whole, unlit');
  assert.ok(!court.extra && court.court && court.litP === 0, 'a courtyard house stands as it was, unlit');
});

test("raiseHouses burns its houses after the town's stream is drawn, so every lot keeps its seed and place", () => {
  const plain = raise(pitched);
  const burned = raise({ ...pitched, burned: { share: 0.5 } });
  assert.equal(plain.length, burned.length);
  plain.forEach((s, i) => {
    const b = burned[i];
    assert.deepEqual([b.seed, b.x, b.z, b.rot, b.w, b.d], [s.seed, s.x, s.z, s.rot, s.w, s.d], `lot ${i} is where it was`);
    assert.equal(b.litP, 0);
  });
  assert.ok(burned.some(s => s.ruin === 0) && burned.some(s => s.extra === 'scorched'), 'shells and scorched houses both');
  assert.ok(
    plain.every(s => s.ruin !== 0 && !s.extra),
    'and none without the style',
  );
});

test('soot climbs from the openings of a scorched house, onto its stain alone', () => {
  const kit = createHouseKit({ shapes });
  assert.equal(kit.extras.scorched, kitScorched, 'the kit knows `scorched` by name, as a worker builds it');
  const spec = extra => ({
    x: 0,
    y: 0,
    z: 0,
    w: 9,
    d: 8,
    h: 7,
    rot: 0,
    form: 'gable',
    style: 'any',
    col: [0.6, 0.55, 0.5],
    rc: [0.4, 0.25, 0.2],
    seed: 7,
    rise: 3,
    n: 2,
    pitched: true,
    ...extra,
  });
  const built = extra => {
    const K = kit.kitNew();
    kit.genHouse(K, spec(extra));
    return Object.fromEntries(
      Object.entries(K)
        .filter(([, part]) => part?.parts)
        .map(([key, part]) => [key, part.parts(false).position]),
    );
  };
  const plain = built({});
  const scorched = built({ extra: 'scorched' });
  for (const key of Object.keys(plain))
    if (key === 'stain') assert.ok(scorched.stain.length > plain.stain.length, 'soot is drawn');
    else assert.deepEqual(scorched[key], plain[key], `${key} is untouched`);
  const ys = [];
  for (let i = plain.stain.length + 1; i < scorched.stain.length; i += 3) ys.push(scorched.stain[i]);
  assert.ok(
    Math.min(...ys) > 1 && Math.max(...ys) <= 7 + 1e-6,
    `soot sits between the first opening's head and the eaves (${Math.min(...ys)}, ${Math.max(...ys)})`,
  );
  assert.equal(BURNED_RUIN_HEIGHT, 0.75);
  assert.equal(BURNED_WALL_SHADE, 0.4);
});

test('a burned pitched roof is its rafters: no slope of tiles covers the house, near or far, and its own stream draws it', () => {
  const kit = createHouseKit({ shapes });
  const spec = extra => ({
    x: 0,
    y: 0,
    z: 0,
    w: 9,
    d: 12,
    h: 6,
    rot: 0,
    style: 'any',
    col: [0.6, 0.55, 0.5],
    rc: [0.4, 0.25, 0.2],
    seed: 7,
    rise: 3,
    n: 2,
    pitched: true,
    ...extra,
  });
  const built = extra => {
    const K = kit.kitNew();
    kit.genHouse(K, spec(extra));
    return Object.fromEntries(
      Object.entries(K)
        .filter(([, part]) => part?.parts)
        .map(([key, part]) => [key, [...part.parts(false).position]]),
    );
  };
  // the share of the house's plan a part's faces cover from above the wall heads
  const cover = position => {
    let area = 0;
    for (let i = 0; i < position.length; i += 9) {
      if (Math.max(position[i + 1], position[i + 4], position[i + 7]) < 6.1) continue;
      const [ax, az, bx, bz, cx, cz] = [0, 2, 3, 5, 6, 8].map(k => position[i + k]);
      area += Math.max(0, (bz - az) * (cx - ax) - (bx - ax) * (cz - az)) / 2;
    }
    return area / (9 * 12);
  };
  for (const form of ['gable', 'hip', 'tower']) {
    const whole = built({ form });
    const burned = built({ form, charred: true });
    assert.deepEqual(built({ form, charred: true }), burned, 'the same seed burns the same');
    if (form === 'gable') assert.ok(cover(whole.roof) > 0.9 && cover(burned.roof) < 0.3, `${form}: ${cover(burned.roof)}`);
    else assert.equal(burned.roof.length, 0, form);
    const timbers = burned.wood.filter((_, i) => i % 3 === 1 && burned.wood[i] > 6.5);
    assert.ok(timbers.length > 300, `${form}: rafters stand over the walls`);
    assert.ok(Math.max(...burned.wood.filter((_, i) => i % 3 === 1)) < 6 + 3 + 3.6, 'none over the ridge');
  }
});
