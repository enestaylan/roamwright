/** A small world's houses from rows: every form and style stands from a plain row, and a wrong word is told. */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { nearestOnLine } from '../math/plane/along-line.js';
import { coneRoof, drumWall } from '../geometry/towns/house-parts.js';
import { millSail, windTurned } from '../geometry/towns/mill-parts.js';
import { HOME_FORMS, HOME_STYLES, planHomes } from '../geometry/towns/home-rows.js';
import { createBuildingStuffs } from '../rendering/towns/building-stuffs.js';
import { createKindList, defineKind } from '../runtime/kinds/kinds.js';
import { createStreetSurfaces } from '../rendering/land/street-surfaces.js';
import { standHomes } from '../rendering/world/world-homes.js';

const ground = () => 0,
  plan = (houses, more) => planHomes({ houses, ground, ...more });

for (const form of HOME_FORMS)
  test(`a ${form} from a plain row, in every style, stands within its measures`, () => {
    for (const style of Object.keys(HOME_STYLES)) {
      const parent = new THREE.Group();
      standHomes({ parent, homes: plan([{ x: 0, z: 0, w: 12, d: 10, form, style }]) });
      const size = new THREE.Box3().setFromObject(parent).getSize(new THREE.Vector3());
      assert.ok(size.x > 8 && size.x < 18 && size.z > 8 && size.z < 18 && size.y > 4, `${style}: ${size.toArray()}`);
    }
  });

test('a courtyard house has its court open to the sky, a small one none', () => {
  const [wide, small] = plan([10, 6].map(d => ({ x: 0, z: 0, w: 12, d, form: 'courtyard' })));
  assert.ok(wide.court[0] < wide.w / 2 && wide.court[1] < wide.d / 2);
  assert.equal(small.court, undefined);
});

test('a form that is not there is told in one line', () => {
  assert.throws(() => plan([{ x: 0, z: 0, form: 'igloo' }]), /form.*igloo.*gable/);
});

test("the colours of streets, windows and sea are a world's to choose", () => {
  const { cobbles, earth, verge } = createStreetSurfaces({ earth: 0x112233 });
  assert.deepEqual(
    [cobbles.tone, earth.tone, verge].map(colour => colour.getHex()),
    [0xa39a88, 0x112233, 0x74794c],
  );
  const streets = createStreetSurfaces();
  assert.equal(streets.ruts, streets.ruts); // painted once
  assert.ok(streets.ruts.material.isMaterial);
  const stuffs = createBuildingStuffs(),
    { uLampTint, uNight } = stuffs.uniforms,
    { light } = standHomes({ parent: new THREE.Group(), homes: plan([{ x: 0, z: 0, w: 12, d: 10 }]), lamplight: 0x99ccff, stuffs });
  assert.ok(uLampTint.value.b > uLampTint.value.r, 'a colder light than that of oil');
  light(0.7);
  assert.equal(uNight.value, 0.7);
});

test('a kind of house of the world’s own is laid out as the form it names', () => {
  const kinds = createKindList(),
    row = { x: 0, z: 0, seed: 5 };
  defineKind('house', 'beacon', { title: 'Beacon', form: 'tower' }, { list: kinds });
  defineKind('house', 'great beacon', { form: 'beacon' }, { list: kinds });
  defineKind('house', 'cloister', { form: 'courtyard' }, { list: kinds });
  const [tower, beacon, great, cloister] = plan(
    ['tower', 'beacon', 'great beacon', 'cloister'].map(form => ({ ...row, form, ...(form === 'cloister' && { w: 14, d: 14 }) })),
    { kinds },
  );
  for (const own of [beacon, great]) assert.deepEqual({ ...own, form: 'tower' }, tower);
  assert.equal(cloister.court.length, 2);
});

test('a tower is higher than it is wide from a plain row, and a row that says its measures has them', () => {
  for (const form of ['tower', 'round']) {
    const [plain, told] = planHomes({ houses: [{ x: 0, z: 0, form }, { x: 0, z: 0, form, storeys: 2, w: 9 }], ground: () => 0 }); // prettier-ignore
    assert.ok(plain.h > plain.w * 1.4, form);
    assert.deepEqual([told.n, told.w], [2, 9]);
  }
});

test('the sails of a mill in a small world turn with its wind, and houses without any cost nothing in a frame', () => {
  const kinds = createKindList(),
    parent = new THREE.Group(),
    recipe = {
      walls: { part: drumWall },
      roof: { part: coneRoof, on: 'walls.eaves' },
      sails: { part: millSail, on: 'roof.axle' },
    };
  defineKind('house', 'mill', { recipe, moves: { sails: windTurned() } }, { list: kinds });
  const row = { x: 4, z: 0, w: 7, d: 7, form: 'mill' },
    { meshes, update } = standHomes({ parent, homes: plan([row, { ...row, x: 30 }], { kinds }), kinds }),
    sails = [];
  parent.traverse(each => each.isInstancedMesh && sails.push(each));
  assert.ok(sails.length > 0 && sails.every(({ count }) => count === 2), 'both mills are one draw for each material');
  assert.ok(!meshes.some(mesh => sails.includes(mesh)));
  const [{ instanceMatrix }] = sails,
    before = [...instanceMatrix.array];
  update(2);
  assert.notDeepEqual([...instanceMatrix.array], before);
  const still = new THREE.Group();
  standHomes({ parent: still, homes: plan([{ x: 0, z: 0, w: 12, d: 10 }]) }).update(2);
  still.traverse(each => assert.ok(!each.isInstancedMesh));
});

test('a place beside a line knows how far along it lies and which way is out', () => {
  const near = nearestOnLine([[0, 0], [10, 0], [10, 10]], 12, 4); // prettier-ignore
  assert.deepEqual([near.x, near.z, near.away, near.along, near.long], [10, 4, 2, 14, 20]);
  assert.ok(near.aside[0] === -1 && Math.abs(near.aside[1]) < 1e-12);
});
