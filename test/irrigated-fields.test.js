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

  it('evaluates garden beds deterministically', () => {
    irrigated.fieldsAt(50, -450, [cityFrame], Infinity);
    const bed = irrigated.gardenBed();
    assert.ok(bed === -1 || (bed >= 0 && bed <= 1));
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

    const u = surface.uniforms([{ x: 10, z: -20, yaw: 0.5, plan: { half: 80, depth: 120 } }], {
      windDrift: { value: new THREE.Vector2() },
      sky: { value: new THREE.Color(0x88aacc) },
    });
    assert.equal(u.uFieldCity.value.length, 4);
    assert.equal(u.uFieldCity.value[0].x, 10);
    assert.equal(u.uFieldCity.value[0].y, -20);
    assert.equal(u.uFieldCity.value[1].x, 1e9);
    assert.equal(u.uFieldPlan.value[0].x, 80);
    assert.equal(u.uFieldPlan.value[0].y, 120);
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
