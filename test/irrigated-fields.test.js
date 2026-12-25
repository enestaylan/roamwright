import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as THREE from 'three';
import { createNoise } from '../math/numbers/noise.js';
import { createHash } from '../math/numbers/random.js';
import { createIrrigatedFields, IRRIGATED_FIELDS } from '../geometry/plants/irrigated-fields.js';
import { DEFAULT_CROP_STANDS, FARM_CROPS, createCropPlacer } from '../geometry/plants/farm-crops.js';
import { measureOutline, traceZero } from '../geometry/ground/outline-measure.js';
import { createIrrigatedFieldSurface } from '../rendering/land/irrigated-field-surface.js';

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

  it("ends a town's fields round its corners, not in a square, on the page and in the shader alike", () => {
    // as far out past the front as past the side: within reach off either wall, but not off the corner between them
    const out = 640,
      { half } = cityFrame.plan;
    assert.ok(irrigated.fieldsAt(0, out, [cityFrame], Infinity).best > 0.5, 'off the front wall');
    assert.ok(irrigated.fieldsAt(half + out, -90, [cityFrame], Infinity).best > 0.5, 'off the side wall');
    // the edge itself, traced round the town, has no corner and no long straight reach
    const edge = traceZero((x, z) => irrigated.fieldsAt(x, z, [cityFrame], Infinity).best - 0.5, { x0: -1300, z0: -1400, size: 2600 }, 10)
      .filter(({ closed }) => closed)
      .sort((a, b) => b.points.length - a.points.length)[0];
    const { run, crossings } = measureOutline(edge.points, { give: 12 });
    assert.ok(run < 320, `its longest straight run is ${Math.round(run)} m of a town ground 2 km across`);
    assert.equal(crossings, 0);
    const past = Math.max(...edge.points.map(([x, z]) => Math.min(Math.abs(x) - half, Math.max(-z - 180, z))));
    assert.ok(past < 720, `the far corner of its fields lies ${Math.round(past)} m off both walls, short of the ${out} m and more off one`);
    const { fields } = createIrrigatedFieldSurface({});
    assert.ok(fields.includes('length(past)') && fields.includes('reach.y + w, away)'), 'the shader measures as the page does');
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
  it('works a parcel by its middle, and place by place where something stands on the middle', () => {
    let worked = 0;
    for (let i = 0; i < 40; i++) {
      irrigated.fieldsAt(9000 + i * 97, 9000, far, Infinity, true);
      const open = irrigated.workOn(1, 1);
      assert.equal(irrigated.workOn(1, 0), open, 'a wood on its middle takes nothing from the field beside it');
      assert.equal(irrigated.workOn(0, 0), 0, 'and is no field itself');
      assert.ok(irrigated.workOn(1, 0.05) <= open, 'a farm thins out by whole parcels');
      if (open > 0.5) worked++;
    }
    assert.ok(worked > 15, `${worked}`);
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
    });
    assert.equal(rings, FARM_CROPS.rings);
    for (const [i, tone] of [0.1, 0.5, 0.9].entries()) assert.equal(standOf({ use: 'crop', work: -1, tone }), DEFAULT_CROP_STANDS.crop[i]);
    assert.equal(standOf({ use: 'ripe', work: -1, tone: 0.2 }), DEFAULT_CROP_STANDS.ripe[0]);
    assert.equal(standOf({ use: 'ripe', work: -1, tone: 0.99 }), DEFAULT_CROP_STANDS.ripe[1]);
    assert.equal(standOf({ use: 'ripe', work: 2 }), DEFAULT_CROP_STANDS.cut);
    assert.equal(standOf({ use: 'tilled', work: 2 }), null);
    assert.equal(standOf({ use: 'tilled', work: -1 }), DEFAULT_CROP_STANDS.old);

    const tuft = { x: 0, z: 0, y: 0, wide: 1, tall: 1, r: 1, g: 1, b: 1, plant: 'grass' };
    let placed = 0,
      snapped = 0,
      ears = 0;
    for (let z = -700; z <= -380; z += 13)
      for (let x = -220; x <= 220; x += 13) {
        tuft.x = x;
        tuft.z = z;
        tuft.plant = 'grass';
        if (cropAt(x, z, 0.5, 0.1, x, z, tuft, 0.45)) {
          placed++;
          assert.ok(Math.abs(tuft.y - (5 - FARM_CROPS.sink)) < 1e-9);
          if (tuft.x !== x || tuft.z !== z) snapped++;
          if (tuft.plant === 'corn') ears++;
        }
      }
    assert.ok(placed > 50, 'places tufts across irrigated parcels');
    assert.ok(snapped > 10, 'snaps close grain tufts onto drilled rows');
    assert.ok(ears > 0, 'corn stands on ripe parcels');
  });

  it("sets a garden's plants out in rows, each in one cell of the grid", () => {
    const { cropAt } = createCropPlacer({
        fieldAt: (x, z) => irrigated.fieldsAt(x, z, [cityFrame], Infinity),
        gardenBed: () => irrigated.gardenBed(),
        ground: () => 5,
      }),
      planted = [],
      cell = FARM_CROPS.rings[0].cell;
    for (let iz = -1500; iz < -850; iz++)
      for (let ix = -450; ix < 450; ix++) {
        const tuft = { plant: 'grass', x: (ix + 0.5) * cell, z: (iz + 0.5) * cell };
        if (cropAt(tuft.x, tuft.z, 0.5, 0.1, ix, iz, tuft, cell) && tuft.plant === 'cabbage') planted.push([tuft.x, tuft.z, tuft.whole]);
      }
    assert.ok(planted.length > 40, `${planted.length} cabbages`);
    assert.ok(planted.every(([, , whole]) => whole));
    // all but a few, whose place lies on the line between two cells, stand once
    planted.sort((a, b) => a[0] - b[0]);
    let twice = 0;
    for (let i = 0; i < planted.length; i++)
      for (let j = i + 1; j < planted.length && planted[j][0] - planted[i][0] < 0.3; j++)
        if (Math.hypot(planted[j][0] - planted[i][0], planted[j][1] - planted[i][1]) < 0.3) twice++;
    assert.ok(twice < planted.length * 0.015, `${twice} of ${planted.length} stand twice`);
  });
});
