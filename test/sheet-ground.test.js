import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { groundMesh, groundRingsMesh } from '../rendering/land/ground-meshes.js';
import { createGroundLight } from '../rendering/land/ground-light.js';
import { borderLook, outerCountryGLSL, outerIceGLSL } from '../rendering/land/sheet-edge.js';
import { LAID_MESH, createSheetGround } from '../rendering/land/sheet-ground.js';
import { createStreetAtlas } from '../rendering/land/town-streets.js';
import { createCloudField } from '../rendering/sky/cloud-field.js';
import { WATER_LAYER, WATER_ORDER, waterMesh } from '../rendering/water/water-meshes.js';
import { waterPlane } from '../rendering/water/water-material.js';
import { assertBalanced, assertUniformsGiven, programOf } from './ground-program.js';

const clouds = createCloudField(),
  value = given => ({ value: given }),
  sheet = { x0: 0, z0: 0, spacing: 10, stride: 3, rows: 3 };

const kitOf = () =>
  createSheetGround({
    slots: 2,
    shared: { uTime: value(0), uNight: value(0), uDamp: value(0), uDust: value(0), uHorizonLight: value(new THREE.Vector4()) },
    light: createGroundLight({ uniforms: { uGroundLift: value(0.2) } }),
    clouds: { uniforms: clouds.uniforms, shadeGLSL: clouds.shadowGLSL },
    seaBed: { tone: [0.18, 0.27, 0.22], beach: [0.7, 0.6, 0.4], weed: [0.1, 0.16, 0.1] },
  });

const LOOKS = {
  plain: {},
  green: { tones: { streetSand: [0.6, 0.5, 0.3], footEarth: [0.2, 0.16, 0.1] }, flags: { weathered: true }, wet: 0.4 },
  bedded: { beddedStone: [0.3, 0.2, 0.1], flags: { dust: 0.3 } },
  snowy: { snowy: true, openPlain: true, beach: [0.3, 0.4, 0.3] },
};

test('every look of a sheet has a whole program of its own that reads only what it is given', () => {
  const ground = kitOf(),
    uniforms = ground.uniformsOf(sheet, { waterLevel: 1, wind: [3, 4] }),
    texts = new Set();
  for (const [key, look] of Object.entries(LOOKS)) {
    const material = ground.material(uniforms, { key, grain: null, ...look }),
      program = programOf(material);
    assertUniformsGiven(program);
    assertBalanced(program.fragmentShader);
    assert.equal(material.customProgramCacheKey(), `sheet-ground-${key}`);
    texts.add(program.fragmentShader);
  }
  assert.equal(texts.size, Object.keys(LOOKS).length);
});

test('a mesh laid on a sheet shares its program and its maps, and is told from it by a uniform', () => {
  const ground = kitOf(),
    uniforms = ground.uniformsOf(sheet, { waterLevel: 1, wind: [1, 0] }),
    [own, wall] = ['sheet', 'wall'].map(laid => programOf(ground.material(uniforms, { key: 'a', grain: null, laid })));
  assert.equal(own.fragmentShader, wall.fragmentShader);
  assert.equal(own.uniforms.uTint, wall.uniforms.uTint);
  assert.deepEqual(wall.uniforms.uLaid.value.toArray(), LAID_MESH.wall);
  assert.deepEqual(own.uniforms.uLaid.value.toArray(), LAID_MESH.sheet);
});

test("a sheet's uniforms know its place, its wind and its dunes", () => {
  const ground = kitOf(),
    { uWind, uLandR, uDesert, uRim } = ground.uniformsOf(sheet, { waterLevel: 1, wind: [3, 4] });
  assert.ok(uWind.value.distanceTo(new THREE.Vector2(0.6, 0.8)) < 1e-9);
  assert.deepEqual(uLandR.value.toArray(), [-5, -5, 1 / 30, 1 / 30]);
  assert.equal(uDesert.value.w, 0);
  assert.equal(uRim.value, 0);
  const inner = ground.uniformsOf(sheet, {
    waterLevel: 1,
    wind: [1, 0],
    isInner: true,
    dunes: { z: 7, within: [2, 9], tone: [255, 0, 0] },
  });
  assert.deepEqual(inner.uDesert.value.toArray(), [7, 2, 9, 1]);
  assert.equal(inner.uDesertTone.value.r, 1);
  assert.equal(inner.uRim.value, 1);
});

test('a baked sheet is packed into its maps once', () => {
  const ground = kitOf(),
    uniforms = ground.uniformsOf(sheet, { waterLevel: 1, wind: [1, 0] }),
    baked = {
      ...sheet,
      colors: new Uint8Array(27).fill(9),
      mineral: new Uint8Array(9).fill(128),
      normals: new Float32Array(27).fill(1),
      cover: new Uint8Array(36),
      tel: new Uint8Array(9),
      worked: new Uint8Array(18).fill(3),
    };
  assert.equal(ground.fill(uniforms, baked), true);
  assert.deepEqual(Array.from(uniforms.uTint.value.image.data.subarray(0, 4)), [9, 9, 9, 128]);
  assert.deepEqual(Array.from(uniforms.uSlope.value.image.data.subarray(0, 4)), [255, 255, 3, 3]);
  assert.equal(ground.fill(uniforms, baked), false);
});

test("the look of a border is its dry ground's, without fields or sea", () => {
  const points = {
      stride: 2,
      heights: new Float32Array(4).fill(20),
      colors: new Uint8Array(12).fill(255),
      cover: new Uint8Array(16).fill(255),
    },
    look = borderLook(points, { waterLevel: 0 });
  assert.deepEqual(look.toArray().map(v => +v.toFixed(3)), [1, 1, 1, 1]); // prettier-ignore
  assert.equal(borderLook({ ...points, heights: new Float32Array(4) }, { waterLevel: 0 }), null);
  assert.equal(borderLook({ ...points, worked: new Uint8Array(8).fill(1) }, { waterLevel: 0 }), null);
});

test('ice lies over the country past the edge only where there is some', () => {
  const bands = { farmsTo: [26, 48], woodsTo: [90, 170] };
  assert.ok(outerCountryGLSL({ ...bands, hasIce: true }).includes('outerIce('));
  assert.ok(!outerCountryGLSL({ ...bands, hasIce: false }).includes('outerIce('));
  assertBalancedText(outerIceGLSL({ x: 1, z: 2.5, r: 30, tone: [0.7, 0.8, 0.9] }));
});
const assertBalancedText = text => assert.equal(text.split('{').length, text.split('}').length);

test("a town's lanterns go out where its atlas has a dark plan of it, and a town past the last slot is left out", () => {
  const { uniforms, lay, light } = createStreetAtlas(1),
    town = { f: { x: 1, z: 2, yaw: 0 }, half: 50, width: 100, depth: 80, x0: 0, darkX0: 100 };
  lay({ image: { width: 200, height: 80 } }, [town, town]);
  assert.deepEqual(uniforms.uStreetF.value[0].toArray(), [1, 2, 1, 0]);
  assert.deepEqual(uniforms.uStreetA.value[0].toArray(), [0, 0, 0.5, 1]);
  light(0, false);
  assert.equal(uniforms.uStreetA.value[0].x, 0.5);
  light(0, true);
  assert.equal(uniforms.uStreetA.value[0].x, 0);
  light(1, false); // no such town: nothing changes
});

test('ground and water meshes never move, and lie on their own layers and orders', () => {
  const arrays = {
      position: new Float32Array(9),
      normal: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]),
      uv: new Float32Array(6),
      index: new Uint16Array([0, 1, 2]),
    },
    material = new THREE.Material(),
    laid = groundMesh(arrays, material, { name: 'ditch', castShadow: true });
  assert.equal(laid.name, 'ditch');
  assert.ok(laid.castShadow && laid.receiveShadow && !laid.matrixAutoUpdate);
  const rings = groundRingsMesh({ ...arrays, color: new Float32Array(9), index: [0, 1, 2, 2, 1, 0], nearCount: 3 }, [material, material]);
  assert.deepEqual(rings.geometry.groups.map(({ start, count, materialIndex }) => [start, count, materialIndex]), [[0, 3, 0], [3, 3, 1]]); // prettier-ignore
  const lake = waterMesh(waterPlane(4, 4), material, { x: 1, y: 2, z: 3 });
  assert.equal(lake.layers.mask, 1 << WATER_LAYER);
  assert.equal(lake.renderOrder, WATER_ORDER.still);
  assert.deepEqual(new THREE.Vector3().setFromMatrixPosition(lake.matrix).toArray(), [1, 2, 3]);
});
