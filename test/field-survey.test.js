import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createNoise } from '../math/numbers/noise.js';
import { mulberry32 } from '../math/numbers/random.js';
import { createFieldSurvey, FIELD_USE } from '../geometry/towns/field-survey.js';
import { LAND_TRAIL_MARKS, boundsOverlap, createLandTrails, rasterizeTrailMarks } from '../geometry/land/land-trails.js';
import { createTrailMarks, trailMarksGLSL } from '../rendering/land/land-trail-surface.js';

describe('createFieldSurvey', () => {
  const { vnoise } = createNoise(42);

  function makeSurvey() {
    const stamped = [];
    const survey = createFieldSurvey({
      noise: vnoise,
      road: () => 40,
      river: () => 50,
      height: () => 18,
      clear: () => true,
      stamp: (path, radius, grid) => {
        stamped.push([path.length, radius]);
        grid.fill(radius * 0.5);
      },
      random: mulberry32,
    });
    return { survey, stamped };
  }

  it('bends and unbends coordinates accurately', () => {
    const { survey } = makeSurvey();
    const bent = [0, 0];
    const back = [0, 0];
    for (const [x, z] of [
      [0, 0],
      [120, -85],
      [-240, 310],
    ]) {
      survey.bend(x, z, bent);
      survey.unbend(bent[0], bent[1], back);
      assert.ok(Math.hypot(back[0] - x, back[1] - z) < 0.05, 'unbend recovers original land point');
    }
  });

  it('plans parcels, yards, tracks and ditches and draws field maps', () => {
    const { survey, stamped } = makeSurvey();
    const fields = { x: -120, z: -120, w: 240, d: 240, scale: 2, parcels: [], yards: [], tracks: [], ditches: [] };
    const farmland = {
      seed: 100,
      areas: [{ x: -80, z: -80, dx: [55, 60, 50], dz: [50, 55, 50], slant: 0.04 }],
      yards: [{ x: 10, z: 10, angle: 0.3, road: 0, bend: [25, 25] }],
      roads: [
        {
          fine: [
            [40, 0],
            [40, 40],
            [40, 80],
          ],
        },
      ],
    };
    survey.plan(fields, farmland, [], 64);
    assert.equal(fields.parcels.length, 9);
    assert.equal(fields.yards.length, 1);
    assert.equal(fields.tracks.length, 1);
    assert.equal(fields.ditchD.length, 64);
    assert.ok(stamped.length >= fields.ditches.length);

    survey.layOut(fields);
    survey.draw(fields);
    assert.equal(survey.maps(fields).length, 3);
    assert.ok(
      fields.data.some(v => v > 0),
      'field map has non-zero coverage',
    );
    assert.ok(
      fields.lots.some(v => v > 0),
      'lots map has non-zero entries',
    );
    assert.ok(
      fields.bend.some(v => v !== 0),
      'bend map populated',
    );

    // Yard and track helpers report inside vs outside properly
    assert.ok(survey.yardAt(fields, 10, 10) > 0.9);
    assert.equal(survey.yardAt(fields, -90, -90), 0);
    assert.ok(survey.trackAt(fields, 25, 25, 10) < 3);

    // Sampling parcel points yields valid lots matching parcel use
    const lotOut = [0, 0, 0, 0];
    let visited = 0;
    for (const parcel of fields.parcels) {
      survey.points(fields, parcel, 8, 8, 1, mulberry32(7), (x, z, lot) => {
        visited++;
        assert.equal(lot[0], parcel.use);
        assert.ok(survey.cleared(fields, x, z) || lot[1] <= 30 / 255);
      });
    }
    assert.ok(visited > 20, 'parcelPoints visits farmed points');
    assert.ok(survey.lot(fields, 10, 10, lotOut) !== null);
    assert.equal(lotOut[0], FIELD_USE.yard);
    assert.equal(survey.lot(fields, 5000, 5000, lotOut), null);
  });
});

describe('createLandTrails', () => {
  const { vnoise } = createNoise(17);

  it('plans braided trails, washes, site clearance and forgets grids cleanly', () => {
    let stampCalls = 0;
    const trails = createLandTrails({
      noise: vnoise,
      stamp: (path, radius, grid) => {
        stampCalls++;
        assert.ok(path.length >= 2);
        grid[0] = Math.min(grid[0], radius * 0.25);
      },
    });
    assert.equal(trails.washDistance(), null);
    trails.plan({
      washes: [
        [
          [0, 0],
          [30, 10],
          [60, 20],
        ],
      ],
      trails: [
        [
          [-40, 0],
          [0, 20],
          [40, 15],
        ],
      ],
      sites: [[100, 100]],
      gridLength: 32,
    });
    assert.equal(trails.paths.washes.length, 1);
    assert.equal(trails.paths.trails.length, 3, 'one main trail plus two braided strands');
    assert.equal(stampCalls, 4);
    assert.equal(trails.washDistance().length, 32);
    assert.equal(trails.trailDistance().length, 32);
    assert.equal(trails.cover().length, 64);
    assert.equal(trails.clear(100, 100), false);
    assert.equal(trails.clear(0, 0), true);
    assert.ok(Math.abs(trails.siteDistance(100, 110) - 10) < 1e-6);

    const marks = trails.rasterizeMarks({
      bounds: { x0: -60, z0: -20, x1: 80, z1: 40 },
      road: () => 50,
      river: () => 50,
    });
    assert.equal(marks.data.length, marks.width * marks.height * 2);
    assert.ok(
      marks.data.some((v, i) => i % 2 === 0 && v < 255),
      'trails stamped into R channel',
    );
    assert.ok(
      marks.data.some((v, i) => i % 2 === 1 && v < 255),
      'washes stamped into G channel',
    );

    // Near a road, marks fade out to 255.
    const faded = rasterizeTrailMarks({
      paths: trails.paths,
      bounds: { x0: -60, z0: -20, x1: 80, z1: 40 },
      road: () => 0,
      river: () => 50,
      siteDistance: trails.siteDistance,
    });
    assert.ok(
      faded.data.every(v => v === 255),
      'road clearance suppresses nearby marks',
    );

    const surface = createTrailMarks({ bounds: { x0: -60, z0: -20, x1: 80, z1: 40 } });
    assert.equal(surface.reaches(-70, -30, -65, -25), false);
    assert.equal(surface.reaches(-50, 0, 10, 10), true);
    assert.equal(boundsOverlap({ x0: -60, z0: -20, x1: 80, z1: 40 }, 80, 0, 100, 10), false);
    const tex = surface.bake({ paths: trails.paths, road: () => 50, river: () => 50, siteDistance: trails.siteDistance });
    assert.equal(surface.uniforms.tex.value, tex);
    assert.equal(surface.uniforms.rect.value.x, -60);
    assert.equal(surface.uniforms.rect.value.y, -20);
    assert.ok(surface.glsl.includes(`mark.g * ${LAND_TRAIL_MARKS.reach.wash.toFixed(1)}`));
    assert.ok(trailMarksGLSL({ reach: { trail: 6, wash: 12 } }).includes('mark.r * 6.0'));

    const deferred = createTrailMarks({ bounds: {}, prepareGrain: 'loadGrain(mark);' }).glsl;
    assert.equal(deferred.match(/textureLod\(uPlain/g).length, 1);
    assert.ok(deferred.indexOf('loadGrain(mark)') > deferred.indexOf('vec2 mark ='));

    trails.forget();
    assert.equal(trails.washDistance(), null);
    assert.equal(trails.trailDistance(), null);
    assert.equal(trails.cover(), null);
  });
});
