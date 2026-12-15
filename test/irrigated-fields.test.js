import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as THREE from 'three';
import { createNoise } from '../math/noise.js';
import { createHash } from '../math/random.js';
import { createIrrigatedFields, IRRIGATED_FIELDS } from '../geometry/irrigated-fields.js';
import { DEFAULT_CROP_STANDS, FARM_CROPS, createCropPlacer } from '../geometry/farm-crops.js';
import { createIrrigatedFieldSurface } from '../rendering/irrigated-field-surface.js';

describe('createIrrigatedFields', () => {
  const { vnoise } = createNoise(13);
  const hash2 = createHash(13);
  const irrigated = createIrrigatedFields({ noise: vnoise, hash: hash2 });

  const cityFrame = {
    x: 0,
    z: 0,
    yaw: 0,
    plan: { half: 120, depth: 180 },
    u: x => x,
    v: (_, z) => -z,
  };

  it('finds parcels outside city walls and along rivers, and inverts planToLand', () => {
    const f = irrigated.fieldsAt(50, -450, [cityFrame], Infinity);
    assert.ok(f.best > 0.5, 'within city field reach');
    assert.ok(IRRIGATED_FIELDS.uses.some(([name]) => name === f.use));
    assert.ok(f.width > 0);

    // planToLand should map the current bent plan point back to (50, -450)
    const back = [0, 0];
    irrigated.planToLand(f.a, f.b, 50, -450, back);
    assert.ok(Math.hypot(back[0] - 50, back[1] + 450) < 0.05, 'planToLand inverts bend at sampled point');

    // palmSquares returns integer grid range inside the parcel
    const sq = [0, 0, 0, 0];
    irrigated.palmSquares(sq);
    assert.ok(sq[1] >= sq[0] && sq[3] >= sq[2]);

    // workOn attenuates k and net as could drops to zero
    const fullK = irrigated.workOn(1);
    const zeroK = irrigated.workOn(0);
    assert.equal(zeroK, 0);
    assert.ok(fullK >= 0);

    // River fields apply even far from cities
    const rf = irrigated.fieldsAt(2500, 2500, [cityFrame], 80);
    assert.ok(rf.best > 0.9, 'river strip active near river');
    assert.equal(rf.seed, IRRIGATED_FIELDS.riverSeed);
  });

  it("brings a town's fields as close to its walls as its plan's fieldsFrom says", () => {
    // 100 m out past the front wall (v = -z < 0 lies before it): short of the default start, within a closer one
    assert.equal(irrigated.fieldsAt(0, 100, [cityFrame], Infinity).best, 0);
    const near = { ...cityFrame, plan: { ...cityFrame.plan, fieldsFrom: [40, 80] } };
    assert.ok(irrigated.fieldsAt(0, 100, [near], Infinity).best > 0.9);
    assert.equal(irrigated.fieldsAt(0, 20, [near], Infinity).best, 0);
  });

  it("limits a town's field reach to its plan's fieldsReach", () => {
    // 400 m out past the back wall (v = -z = 580, out = 400): inside default reach, outside a tighter reach
    assert.ok(irrigated.fieldsAt(0, -580, [cityFrame], Infinity).best > 0.9);
    const tight = { ...cityFrame, plan: { ...cityFrame.plan, fieldsReach: [160, 260] } };
    assert.equal(irrigated.fieldsAt(0, -580, [tight], Infinity).best, 0);
    // 200 m out (v = 380): still worked under the tighter reach
    assert.ok(irrigated.fieldsAt(0, -380, [tight], Infinity).best > 0.3);
  });

  it('evaluates garden beds deterministically', () => {
    irrigated.fieldsAt(50, -450, [cityFrame], Infinity);
    const bed = irrigated.gardenBed();
    assert.ok(bed === -1 || (bed >= 0 && bed <= 1));
  });
});

describe("a land's own fields (fieldsAt's grid)", () => {
  const { vnoise } = createNoise(13);
  const irrigated = createIrrigatedFields({ noise: vnoise, hash: createHash(13) });
  const far = [{ x: 0, z: 0, yaw: 0, plan: { half: 120, depth: 180 }, u: x => x, v: (_, z) => -z }];

  it('lays parcels on the rivers grid where no city or river reaches, only when the land asks', () => {
    assert.equal(irrigated.fieldsAt(9000, 9000, far, Infinity).best, 0, 'no fields far from cities and rivers without a grid');
    const f = irrigated.fieldsAt(9000, 9000, far, Infinity, true);
    assert.equal(f.best, 1);
    const river = irrigated.fieldsAt(9000, 9000, far, 0);
    assert.deepEqual(f.axes, river.axes, "the land's fields run on the rivers' grid");
    assert.equal(f.seed, river.seed);
    assert.equal(irrigated.workOn(0), 0, 'the land says how far each place is worked');
  });

  it("leaves a city's reach as it was", () => {
    const a = { ...irrigated.fieldsAt(50, -450, far, Infinity) },
      b = { ...irrigated.fieldsAt(50, -450, far, Infinity, true) };
    assert.equal(b.best, a.best);
    assert.equal(b.seed, a.seed);
  });

  it('tells the shader through uFieldGrid', () => {
    const surface = createIrrigatedFieldSurface({}),
      readers = { windDrift: { value: new THREE.Vector2() }, sky: { value: new THREE.Color() } };
    assert.ok(surface.pars.includes('uniform float uFieldGrid;'));
    assert.ok(surface.fields.includes('uFieldGrid > 0.5'));
    assert.equal(surface.uniforms([], readers).uFieldGrid.value, 0);
    assert.equal(surface.uniforms([], { ...readers, grid: true }).uFieldGrid.value, 1);
  });

  it("dries a rain-fed land's canals and basins through uFieldRainfed", () => {
    const surface = createIrrigatedFieldSurface({}),
      readers = { windDrift: { value: new THREE.Vector2() }, sky: { value: new THREE.Color() } };
    assert.ok(surface.pars.includes('uniform float uFieldRainfed;'));
    assert.ok(surface.fields.includes('gWater = fWater * fNet * fSeen * fWet;'));
    assert.ok(surface.paint.includes('(1.0 - uFieldRainfed)'));
    assert.equal(surface.uniforms([], readers).uFieldRainfed.value, 0);
    assert.equal(surface.uniforms([], { ...readers, rainfed: true }).uFieldRainfed.value, 1);
  });
});

describe('createIrrigatedFieldSurface', () => {
  it('builds shader fragments and uniforms with defaults', () => {
    const surface = createIrrigatedFieldSurface({ prepareGrain: 'ensureGrain();' });
    assert.ok(surface.pars.includes('uFieldCity[4]'));
    assert.ok(surface.pars.includes('fieldHash'));
    assert.ok(surface.pars.includes('fieldHash4'));
    assert.ok(surface.pars.includes('fieldNoise2'));
    assert.ok(surface.fields.includes('fCover'));
    assert.ok(surface.fields.includes('ensureGrain();'));
    assert.ok(surface.fields.includes('if (fSeen > 0.0)'));
    assert.ok(surface.water.includes('gWater'));

    const u = surface.uniforms(
      [
        { x: 10, z: -20, yaw: 0.5, plan: { half: 80, depth: 120 } },
        { x: 500, z: 300, yaw: 0, plan: { half: 100, depth: 150, fieldsFrom: [60, 120], fieldsReach: [200, 290] } },
      ],
      {
        windDrift: { value: new THREE.Vector2() },
        sky: { value: new THREE.Color(0x88aacc) },
      },
    );
    assert.equal(u.uFieldCity.value.length, 4);
    assert.equal(u.uFieldCity.value[0].x, 10);
    assert.equal(u.uFieldCity.value[0].y, -20);
    assert.equal(u.uFieldCity.value[2].x, 1e9);
    assert.equal(u.uFieldPlan.value[0].x, 80);
    assert.equal(u.uFieldPlan.value[0].y, 120);
    assert.equal(u.uFieldPlan.value[0].z, IRRIGATED_FIELDS.from[0]);
    assert.equal(u.uFieldPlan.value[0].w, IRRIGATED_FIELDS.from[1]);
    assert.equal(u.uFieldPlan.value[1].z, 60);
    assert.equal(u.uFieldPlan.value[1].w, 120);
    assert.equal(u.uFieldReach.value[0].x, IRRIGATED_FIELDS.reach[0]);
    assert.equal(u.uFieldReach.value[0].y, IRRIGATED_FIELDS.reach[1]);
    assert.equal(u.uFieldReach.value[1].x, 200);
    assert.equal(u.uFieldReach.value[1].y, 290);
    assert.ok(surface.pars.includes('uniform vec4 uFieldPlan[4]'));
    assert.ok(surface.pars.includes('uniform vec2 uFieldReach[4]'));
    assert.ok(surface.fields.includes('smoothstep(uFieldPlan[i].z, uFieldPlan[i].w, outside)'));
  });
});

describe('createCropPlacer', () => {
  const { vnoise } = createNoise(13);
  const hash2 = createHash(13);
  const irrigated = createIrrigatedFields({ noise: vnoise, hash: hash2 });
  const cityFrame = {
    x: 0,
    z: 0,
    yaw: 0,
    plan: { half: 120, depth: 180 },
    u: x => x,
    v: (_, z) => -z,
  };

  it('places crop tufts with drilled row snapping, ears, verges, bunds and custom stands', () => {
    const { cropAt, standOf, rings } = createCropPlacer({
      fieldAt: (x, z) => irrigated.fieldsAt(x, z, [cityFrame], Infinity),
      gardenBed: () => irrigated.gardenBed(),
      ground: () => 5,
      ears: 35,
    });
    assert.equal(rings, FARM_CROPS.rings);
    assert.equal(standOf({ use: 'crop', work: -1 }), DEFAULT_CROP_STANDS.crop);
    assert.equal(standOf({ use: 'ripe', work: -1 }), DEFAULT_CROP_STANDS.ripe);
    assert.equal(standOf({ use: 'ripe', work: 2 }), DEFAULT_CROP_STANDS.cut);
    assert.equal(standOf({ use: 'tilled', work: 2 }), null);
    assert.equal(standOf({ use: 'tilled', work: -1 }), DEFAULT_CROP_STANDS.old);

    const tuft = { x: 0, z: 0, y: 0, wide: 1, tall: 1, r: 1, g: 1, b: 1, flower: 0 };
    let placed = 0,
      snapped = 0,
      ears = 0;
    for (let z = -700; z <= -380; z += 13)
      for (let x = -220; x <= 220; x += 13) {
        tuft.x = x;
        tuft.z = z;
        if (cropAt(x, z, 0.5, 0.1, x, z, tuft, 0.45)) {
          placed++;
          assert.ok(Math.abs(tuft.y - (5 - FARM_CROPS.sink)) < 1e-9);
          if (tuft.x !== x || tuft.z !== z) snapped++;
          if (tuft.flower === 35) ears++;
        }
      }
    assert.ok(placed > 50, 'places tufts across irrigated parcels');
    assert.ok(snapped > 10, 'snaps close grain tufts onto drilled rows');
    assert.ok(ears > 0, 'assigns ears on ripe grain parcels clear of edges');
  });
});
