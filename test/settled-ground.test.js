import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { FAR_GRAIN_GLSL, groundGrainGLSL } from '../rendering/land/ground-grain.js';
import { createCampGround } from '../rendering/land/camp-ground.js';
import { createGroundLight } from '../rendering/land/ground-light.js';
import { bakeGroundMask, fieldMapUniforms, groundField, groundMap, patchGroundMap } from '../rendering/land/ground-maps.js';
import { TRAIL_GRAIN, createTrailMarks } from '../rendering/land/land-trail-surface.js';
import { createSettledGround } from '../rendering/land/settled-ground.js';
import { groundBumpGLSL } from '../rendering/land/terrain-rock.js';
import { lakeShore } from '../rendering/water/shore-shaders.js';
import { createCloudField } from '../rendering/sky/cloud-field.js';
import { assertUniformsGiven, assertBalanced, programOf } from './ground-program.js';

const clouds = createCloudField(),
  texel = () => groundMap(new Uint8Array(4), 1, 1);

const plainGround = (parts = {}) =>
  createSettledGround({
    size: 1000,
    grain: texel(),
    cover: { map: texel(), points: 101 },
    weather: { uniforms: { ...clouds.uniforms, uTime: { value: 0 }, uDamp: { value: 0 } }, shadeGLSL: clouds.packedShadowGLSL },
    light: createGroundLight({ uniforms: { uGroundLift: { value: 0.2 } } }),
    horizonLight: { value: new THREE.Vector4() },
    ...parts,
  });

const newCamp = () =>
  createCampGround({ town: { x: 0, z: 0, r: 60 }, camp: { x: 0, z: 160, r: 50 }, tents: { from: -40, every: 5, rows: [-14, 14] } });

const everyPart = () => ({
  rock: { above: [9, 15] },
  fields: {
    glsl: 'diffuseColor.rgb *= textureLod(uLots, fu, 0.0).rgb + textureLod(uFieldBend, fu, 0.0).r * uFieldBendRange + uWindDrift.x;',
    above: 2,
    uniforms: {
      ...fieldMapUniforms({
        x: -100, z: -100, scale: 2, width: 2, height: 2, data: new Uint8Array(16), lots: new Uint8Array(16),
        bend: new Uint8Array(2), bendWidth: 1, bendHeight: 1, bendRange: 3,
      }), // prettier-ignore
      uWindDrift: { value: new THREE.Vector2() },
    },
  },
  trails: createTrailMarks({ bounds: { x0: -50, z0: -50, x1: 50, z1: 50 }, prepareGrain: TRAIL_GRAIN }),
  town: {
    paved: bakeGroundMask({ x: -10, z: -10, width: 20, depth: 20, step: 1 }, () => 1),
    above: 3,
    avenues: { along: [4], across: [{ x: 2, lean: 0.1 }] },
  },
  camp: newCamp(),
  shore: lakeShore({ level: 2, open: '1.0 - cm' }),
  lamps: { uLampMap: { value: null }, uLampR: { value: new THREE.Vector4() }, uNight: { value: 0 }, uGas: { value: new THREE.Color() } },
});

test('a ground of grain and cover alone reads no uniform it is not given', () => {
  const program = programOf(plainGround().material);
  assertUniformsGiven(program);
  assertBalanced(program.fragmentShader);
  for (const absent of ['uTownMap', 'uFields', 'uCampLanes', 'uLampMap', 'shoreDamp'])
    assert.ok(!program.fragmentShader.includes(absent), absent);
});

test('each region is compiled into the programs of the pieces that reach it, and each program reads only what it is given', () => {
  const ground = plainGround(everyPart()),
    { material } = ground;
  assert.equal(ground.materialFor(), material);
  assert.equal(ground.materialFor({ fields: false }), material);
  const keys = new Set();
  for (const fields of [false, true])
    for (const trails of [false, true])
      for (const camp of [false, true]) {
        const own = ground.materialFor({ fields, trails, camp }),
          program = programOf(own);
        assert.equal(own, ground.materialFor({ fields, trails, camp }), 'one material for the same regions');
        assert.deepEqual(
          [fields, trails, camp],
          ['GROUND_FIELDS', 'GROUND_TRAILS', 'GROUND_CAMP'].map(name => name in (own.defines ?? {})),
        );
        assertUniformsGiven(program);
        assertBalanced(program.fragmentShader);
        keys.add(own.customProgramCacheKey());
      }
  assert.equal(keys.size, 8);
  assertUniformsGiven(programOf(ground.bed));
  assert.ok('LAKE_BED' in ground.bed.defines);
});

test('a region the world did not give asks for no program', () => {
  const ground = plainGround();
  assert.equal(ground.materialFor({ fields: true, trails: true, camp: true }), ground.material);
});

test('the plain past the border is two materials, drawn with the country, and the far one reads no lamp', () => {
  const asked = [],
    country = { glsl: '', step: '\n// the country\n', uniforms: {}, drawWith: material => asked.push(material) },
    ground = plainGround({ country }),
    [near, far] = ground.past();
  assert.deepEqual(asked, [near, far]);
  assert.ok('GROUND_PAST' in near.defines);
  const { fragmentShader } = programOf(far);
  assert.ok(fragmentShader.includes('#define GROUND_FAR'));
  assert.ok(fragmentShader.includes(FAR_GRAIN_GLSL));
  assert.ok(!/\bNUM_POINT_LIGHTS\b/.test(fragmentShader));
  assertUniformsGiven(programOf(far));
});

test('a patch reaches the ground and the variants made before it', () => {
  const ground = plainGround(everyPart()),
    variant = ground.materialFor({ camp: true });
  ground.patch(shader => (shader.fragmentShader += '\n// patched'), '-patched');
  for (const material of [ground.material, variant]) {
    assert.ok(programOf(material).fragmentShader.endsWith('// patched'));
    assert.ok(material.customProgramCacheKey().includes('-patched'));
  }
});

test('the matte light drops the fine relief, as the program is built', () => {
  let isMatte = false;
  const uniforms = { uGroundLift: { value: 0.2 }, uEnvSky: { value: null }, uEnvGround: { value: null } },
    ground = plainGround({
      light: createGroundLight({
        uniforms,
        matte: () => isMatte,
        skyOpenness: shader =>
          (shader.fragmentShader = shader.fragmentShader.replace(
            '#include <common>',
            '#include <common>\nfloat skyOpen(vec3 n) { return 1.0; }',
          )),
      }),
    });
  assert.ok(programOf(ground.material).fragmentShader.includes(groundBumpGLSL));
  isMatte = true;
  assert.ok(!programOf(ground.material).fragmentShader.includes(groundBumpGLSL));
});

test("the grain's border lies at half the land's size", () => {
  assert.ok(groundGrainGLSL({ half: 750 }).includes('- 750.0)'));
});

test("a camp's lanes are baked as distances about its middle, and its marks count only where they lie", () => {
  const camp = newCamp(),
    half = THREE.DataUtils.fromHalfFloat;
  camp.marks.lanes[0].set(-20, 0, 20, 0);
  camp.marks.laneWidths[0] = 2;
  camp.bake();
  const { uCampLanes, uCampLanesR, uCampWidths, uCampScars } = camp.uniforms,
    { data, width, height } = uCampLanes.value.image,
    read = (x, z) => {
      const { x: left, y: top, z: across, w: down } = uCampLanesR.value,
        i = Math.floor((x - left) * across * width),
        j = Math.floor((z - top) * down * height);
      return half(data[(j * width + i) * 4]);
    };
  assert.ok(Math.abs(read(0, 160) + 2) < 0.2, 'two metres within the edge on its middle line');
  assert.ok(Math.abs(read(0, 163) - 1) < 0.2, 'a metre past the edge');
  assert.equal(read(0, 200), 64, 'nothing far off');
  assert.equal(uCampWidths.value.magFilter, THREE.NearestFilter);
  assert.equal(uCampScars.value, null, 'no map of scars where nothing burnt');
  assert.ok(camp.reaches(-10, -10, 10, 10));
  assert.ok(!camp.reaches(400, 400, 500, 500));
  camp.marks.scars[0].set(5, 5, 4, 1);
  camp.bake();
  assert.ok(uCampScars.value);
});

test('maps of bytes stay bytes, maps of fractions go to the card as half floats, and a map waits until it is baked', () => {
  const bytes = groundMap(new Uint8Array([7]), 1, 1, { channels: 1 }),
    fractions = groundMap(new Float32Array([0.5, 2]), 1, 1, { channels: 2 });
  assert.equal(bytes.type, THREE.UnsignedByteType);
  assert.equal(fractions.type, THREE.HalfFloatType);
  assert.deepEqual(Array.from(fractions.image.data, THREE.DataUtils.fromHalfFloat), [0.5, 2]);
  assert.equal(groundMap(new Uint8Array(4), 1, 1, { isBaked: false }).version, 0);
  assert.equal(groundMap(new Uint8Array(4), 1, 1, { kept: true }).onUpdate, null);
});

test('a mask holds the share at the middle of each texel, between nought and one', () => {
  const { texture, rect } = bakeGroundMask({ x: 0, z: 0, width: 4, depth: 2, step: 1 }, (x, z) => (z > 1 ? 5 : x - 1));
  assert.deepEqual(Array.from(texture.image.data), [0, 127, 255, 255, 255, 255, 255, 255]);
  assert.deepEqual(rect.toArray(), [0, 0, 0.25, 0.5]);
});

test('a field writes only the texels within the bounds asked', () => {
  const field = groundField({ x0: 0, z0: 0, x1: 4, z1: 4 }, 1, [9]);
  let count = 0;
  field.near(1, 1, 2, 2.5, (texel, x, z) => {
    count++;
    field.data[texel] = x + z;
  });
  assert.equal(count, 4);
  assert.equal(field.data[6], 2);
  assert.equal(field.data[0], 9);
});

test('a patch is written at its place on the map', () => {
  const calls = [];
  patchGroundMap(
    { copyTextureToTexture: (...given) => calls.push(given) },
    'map',
    { left: 3, top: 5, width: 1, height: 1 },
    new Uint8Array(4),
  );
  assert.equal(calls[0][1], 'map');
  assert.deepEqual(calls[0][3].toArray(), [3, 5]);
});
