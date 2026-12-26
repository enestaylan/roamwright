/** The open country round a town: its farmsteads and their tracks, its field walls, the grass over it and the ground that grows over again. */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { OPEN_GRASS, createOpenGrass } from '../geometry/plants/open-grass.js';
import { planFarmsteads } from '../geometry/towns/farmstead-plan.js';
import { paddocksKeepOff } from '../geometry/towns/paddock-plan.js';
import { indexRoads } from '../geometry/towns/road-index.js';
import { createHash, mulberry32 } from '../math/numbers/random.js';
import { createRegrowth } from '../rendering/plants/regrowth.js';
import { createFieldWalls } from '../rendering/towns/field-walls.js';
import { describe, it } from 'node:test';
import { createOpenCountry, layOpenCountry } from '../geometry/land/open-country.js';
import { createWildCountry } from '../geometry/land/wild-country.js';
import { IRRIGATED_FIELDS, createIrrigatedFields } from '../geometry/plants/irrigated-fields.js';
import { colourOpenCountry, sheetSlope } from '../geometry/land/open-country-colour.js';
import { createFieldHedges } from '../geometry/land/field-hedges.js';
import { wildCountryDrawnGLSL, wildCountryGLSL, wildCountryMapGLSL } from '../rendering/land/wild-country-surface.js';
import { createNoise } from '../math/numbers/noise.js';

const road = { w: 5, pts: [[-300, 0], [300, 0]] }, // prettier-ignore
  noise = (x, z, seed) => 0.5 + 0.5 * Math.sin(x * 1.9 + z * 2.3 + seed);

test('a farm stands where it is dry, level and free, looks to its road and has a track down to it', () => {
  const sites = [
      { x: 0, z: 90 },
      { x: 40, z: 20 }, // too near the road
      { x: 200, z: 90 }, // in the water
      { x: -200, z: 90, held: true },
    ],
    country = { roads: [road], ground: () => 3, wet: x => x > 150 },
    { farms, tracks, bare } = planFarmsteads(sites, { ...country, taken: ({ held }) => held });
  assert.deepEqual([farms.length, tracks.length, bare.length], [1, 1, 1]);
  assert.ok(Math.abs(Math.cos(farms[0].angle) + 1) < 0.02, 'it looks down to the road');
  const { pts, w } = tracks[0];
  assert.ok(Math.abs(pts[0][1] - 78.5) < 0.3 && Math.abs(pts[2][1]) < 1e-9 && w < road.w);
  assert.equal(planFarmsteads(sites, { ...country, ground: x => x * 0.2 }).farms.length, 0, 'none on a slope');
  assert.equal(
    planFarmsteads([{ x: 0, z: 90 }], { ...country, wet: (x, z) => z > 20 && z < 40 }).tracks.length,
    0,
    'no track through water',
  );
  assert.equal(planFarmsteads(sites, { ...country, roads: [] }).farms.length, 0);
});

test('paddocks leave a town’s own ground, a yard and its track alone', () => {
  const frame = { u: x => x - 100, v: (x, z) => z },
    kept = paddocksKeepOff({
      ...{ frame, keep: [[-10, 0], [10, 0], [10, 20], [-10, 20]] }, // prettier-ignore
      ...{ yards: [{ x: 0, z: 0 }], tracks: [{ pts: [[0, 0], [0, 80]] }] }, // prettier-ignore
    });
  assert.deepEqual(
    [kept(100, 10), kept(100, 40), kept(20, 0), kept(30, 0), kept(4, 60), kept(8, 60)],
    [true, false, true, false, true, false],
  );
});

test('field walls are stones near by, a ridge from afar, and in the way of whoever walks there', () => {
  const parent = new THREE.Group(),
    material = new THREE.MeshBasicMaterial(),
    feet = [],
    { wall, finish } = createFieldWalls({
      ...{ parent, ground: () => 2, random: mulberry32(4), stone: material, far: material, drain: material, near: 50 },
      collide: foot => feet.push(foot),
    });
  wall([0, 0], [4.5, 0], 1.1);
  wall([400, 0], [404.5, 0], 1.1);
  const cells = finish();
  assert.deepEqual([feet.length, cells.length], [2, 2]);
  for (const { group, far, range } of cells)
    assert.ok(group.isInstancedMesh && group.count > 10 && far.isMesh && range > 50 && range < 120);
});

function grown(country, tufts = 60) {
  const tuftAt = createOpenGrass({
      ...{ noise, ground: () => 5, depth: () => -9 },
      coverAt: (x, z, out) => Object.assign(out, [0.1, 0.4, 0, 0]),
      colorAt: (x, z, out) => Object.assign(out, [90, 110, 60]),
      ...country,
    }),
    chance = mulberry32(5),
    stood = [];
  for (let i = 0; i < tufts; i++)
    for (let k = 0; k < tufts; k++) {
      const tuft = { among: null, x: i, z: k };
      if (tuftAt(i, k, chance(), chance(), i, k, tuft, 0.36)) stood.push(tuft);
    }
  return stood;
}

test('grass stands on open ground and keeps off what is bare, wet, trodden or too high', () => {
  const meadow = grown({});
  assert.ok(meadow.length > 1500, `${meadow.length} tufts`);
  for (const { y, wide, tall, r, g, b } of meadow) assert.ok([y, wide, tall, r, g, b].every(Number.isFinite) && y === 4.97 && tall > 0);
  assert.ok(grown({ bare: x => x < 30 }).every(({ x }) => x >= 30));
  for (const none of [{ depth: () => 0.5 }, { clearOf: () => 0 }, { ceiling: 4 }]) assert.equal(grown(none).length, 0);
});

test('a steppe’s grass is thinner and drier, and gives out on its hardpan', () => {
  const [meadow, steppe] = [grown({}), grown({ look: OPEN_GRASS.steppe })].map(all => all.filter(({ plant }) => plant !== 'litter')),
    dry = all => all.reduce((sum, tuft) => sum + tuft.dry, 0) / all.length;
  assert.ok(steppe.length < meadow.length * 0.8 && dry(steppe) > dry(meadow) && steppe.every(({ plant }) => plant === 'bunch'));
  assert.equal(grown({ look: OPEN_GRASS.steppe, coverAt: (x, z, out) => Object.assign(out, [0, 0.4, 0.6, 0]) }).length, 0);
});

test('weed, ferns and flowers come where the country says', () => {
  const setOut = (ix, iz, cell, spot) => Object.assign(spot, { x: ix, z: iz, own: 0.5, turn: 0 }) && ix % 9 === 0;
  assert.ok(grown({ setOut, floorAt: () => 'moss' }).some(({ plant }) => plant === 'moss'));
  assert.ok(grown({ setOut, depth: () => -0.1, weedAt: () => 'strandline' }).every(({ plant }) => plant === 'strandline'));
  assert.ok(grown({ flowerAt: ground => (ground === 'fair' ? 'daisy' : null) }).some(({ among }) => among === 'daisy'));
});

test('a camp’s ground is bare while it stands and is laid again as it comes and goes', () => {
  const index = indexRoads([]),
    laid = [],
    camp = { strips: [{ w: 10, pts: [[0, 0], [20, 0]] }] }, // prettier-ignore
    settle = createRegrowth({ index, patch: { refresh: (...box) => laid.push(box) }, groups: [camp], margin: 2 });
  assert.equal(index(10, 0, 1), false);
  settle(() => true);
  assert.equal(index(10, 0, 1), true);
  settle(() => true);
  assert.deepEqual(laid, [[-7, -7, 27, 7]], 'once, not again while nothing has changed');
  settle(() => false);
  assert.deepEqual([index(10, 0, 1), laid.length], [false, 2]);
});
