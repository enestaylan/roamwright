import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as THREE from 'three';
import { createNoise } from '../math/numbers/noise.js';
import { createHash, mulberry32 } from '../math/numbers/random.js';
import { GB } from '../geometry/builder/builder.js';
import { geometryOf } from '../geometry/meshes/geometry-view.js';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { createFieldSurvey } from '../geometry/towns/field-survey.js';
import { drystoneStone, planDrystoneWall } from '../geometry/towns/drystone-wall.js';
import { planFieldBoundaries } from '../geometry/towns/farm-boundaries.js';
import { meshFarmCells, scatterFarmLots } from '../rendering/towns/farm-cells.js';
import { planFarmLife, ploughSite } from '../geometry/towns/farm-life.js';
import { createStook } from '../geometry/props/prop-stook.js';
import { ploughGear } from '../geometry/props/prop-plough.js';
import { FARM_HAYSTACK, FARM_STONE_PILE, buildHaystacks, buildStonePile } from '../geometry/towns/farm-props.js';

describe('drystone walls and farm boundaries', () => {
  const { vnoise, fbm } = createNoise(21);
  const hash2 = createHash(21);

  it('builds a bedded stone geometry and plans wall courses', () => {
    const stone = drystoneStone();
    assert.ok(stone.attributes.position.count > 0);
    assert.ok(stone.attributes.normal.count === stone.attributes.position.count);
    assert.ok(stone.attributes.color.count === stone.attributes.position.count);

    const planned = planDrystoneWall([0, 0], [8, 0], 1.0, mulberry32(5), { ground: () => 12 });
    assert.ok(planned.stones.length > 0 && planned.stones.length % 16 === 0);
    assert.equal(planned.tints.length / 3, planned.stones.length / 16);
    assert.equal(planned.foot.x, 4);
    assert.equal(planned.foot.z, 0);
  });

  it('plans boundaries, meshes farm cells, and plans/scatters farm life', () => {
    const survey = createFieldSurvey({
      noise: vnoise,
      road: () => 40,
      river: () => 50,
      height: () => 15,
      clear: () => true,
      stamp: () => {},
      random: mulberry32,
    });
    const fields = { x: -160, z: -160, w: 320, d: 320, scale: 2, parcels: [], yards: [], tracks: [], ditches: [] };
    survey.plan(
      fields,
      {
        seed: 55,
        areas: [{ x: -120, z: -120, dx: [60, 60, 60, 60], dz: [60, 60, 60, 60], slant: 0.02 }],
        yards: [],
        roads: [],
      },
      [],
      64,
    );
    survey.layOut(fields);
    survey.draw(fields);

    const feet = [];
    const { cells, trees, wall } = planFieldBoundaries({
      fields,
      survey,
      ground: () => 15,
      valid: () => true,
      hash: hash2,
      random: mulberry32(9),
      collide: foot => feet.push(foot),
    });
    assert.ok(trees.length > 0, 'generates hedges and/or orchard trees');
    assert.ok(cells.size > 0, 'gathers walls/ditches into cells');
    wall([0, 0], [4, 0], 1.0);
    assert.ok(feet.length > 0);

    const parent = new THREE.Group();
    const cover = [];
    const mat = new THREE.MeshStandardMaterial();
    meshFarmCells({
      cells,
      stone: drystoneStone(),
      stoneMaterial: mat,
      farMaterial: mat,
      ditchMaterial: mat,
      parent,
      cover,
    });
    assert.ok(parent.children.length > 0);
    assert.ok(cover.length > 0);

    const { lots, herds } = planFarmLife({ fields, survey, random: mulberry32(11) });
    assert.ok(lots.size > 0, 'plans stooks, haycocks and herds');
    assert.ok(herds.length > 0);
    for (const { build, x, z, animals } of herds) {
      assert.ok(build === 'cow' || build === 'sheep');
      assert.ok(animals.length && animals.every(a => a.length === 6 && Math.hypot(a[0] - x, a[2] - z) < 200));
    }

    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const shapes = Object.fromEntries(['stook', 'haycock'].map(id => [id, { near: boxGeo, far: boxGeo }]));
    const lifeCover = [];
    scatterFarmLots({ lots, shapes, material: mat, ground: () => 15, parent, cover: lifeCover });
    assert.equal(lifeCover.length, lots.size);

    const site = ploughSite(survey, fields, () => 15, [0, 0]);
    if (site) {
      assert.ok(Number.isFinite(site.x) && Number.isFinite(site.z) && Number.isFinite(site.yaw));
    }
  });

  it('builds stook and plough gear geometry', () => {
    const stook = createStook({
      sheaf: (b, rng, stalk) => b.box(0, 0.5, 0, 0.2, 1, 0.2, stalk),
    });
    const near = stook(mulberry32(3), false);
    const far = stook(mulberry32(3), true);
    assert.ok(near.attributes.position.count > 0);
    assert.ok(far.attributes.position.count > 0);

    const shapes = createUnitShapes();
    const b = new GB();
    ploughGear(b, mulberry32(4), shapes);
    const gear = geometryOf(b.parts(true));
    assert.ok(gear.attributes.position.count > 0);
  });

  it('builds farmyard haystacks and stone piles deterministically', () => {
    const shapes = createUnitShapes();
    const hayA = new GB(),
      hayB = new GB();
    buildHaystacks(hayA, mulberry32(19), { noise: vnoise, box: shapes.box });
    buildHaystacks(hayB, mulberry32(19), { noise: vnoise, box: shapes.box });
    const partsA = hayA.parts(true),
      partsB = hayB.parts(true);
    assert.deepEqual(partsA.position, partsB.position);
    assert.ok(partsA.position.length > FARM_HAYSTACK.count * FARM_HAYSTACK.columns * FARM_HAYSTACK.rows * 18);

    const stones = new GB();
    buildStonePile(stones, mulberry32(23), { rock: shapes.rock });
    assert.equal(stones.stones.length, FARM_STONE_PILE.count * 2);
    assert.ok(stones.parts(true).position.length > FARM_STONE_PILE.count * 40 * 9);
  });
});
