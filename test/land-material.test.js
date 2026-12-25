import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createLandMaterial, layShader, sheetTexture } from '../rendering/land/land-material.js';

// What Three hands onBeforeCompile for a standard material.
const standardShader = () => ({
  uniforms: {},
  vertexShader: THREE.ShaderLib.standard.vertexShader,
  fragmentShader: THREE.ShaderLib.standard.fragmentShader,
});

test('a layer takes the place of its hook, in the order the layers are given', () => {
  const text = 'a\n#include <common>\nb\n#include <map_fragment>\nc #include <common>';
  assert.equal(
    layShader(text, { common: '#include <common>\nfirst', map_fragment: 'second' }),
    'a\n#include <common>\nfirst\nb\nsecond\nc #include <common>',
    'only the first include of a hook is replaced, and a layer may keep the chunk it replaces',
  );
  assert.equal(layShader(text, { map_fragment: 'X #include <common>', common: 'Y' }), 'a\nY\nb\nX #include <common>\nc #include <common>');
  assert.equal(layShader(text, {}), text);
});

test("a ground's program is its layers laid into Three's standard shaders, then its steps; layers may be made as it is built", () => {
  const sheet = { uTint: { value: null } },
    order = [],
    material = createLandMaterial({
      parameters: { roughness: 0.9 },
      uniforms: [sheet, { uLight: { value: 2 } }],
      vertex: { begin_vertex: '#include <begin_vertex>\nvWorld = position;' },
      fragment: () => ({ common: '#include <common>\nuniform sampler2D uTint;', map_fragment: 'diffuseColor.rgb *= 0.5;' }),
      after: [shader => order.push(['first', shader.fragmentShader.includes('uTint')]), () => order.push(['second'])],
      cacheKey: 'test-ground',
    }),
    shader = standardShader();
  assert.equal(material.roughness, 0.9);
  assert.equal(material.metalness, 0);
  material.onBeforeCompile(shader, null);
  assert.ok(shader.vertexShader.includes('#include <begin_vertex>\nvWorld = position;'));
  assert.ok(!shader.fragmentShader.includes('#include <map_fragment>'));
  assert.ok(shader.fragmentShader.includes('diffuseColor.rgb *= 0.5;'));
  assert.deepEqual(order, [['first', true], ['second']], 'steps run after the layers, in order');
  assert.equal(shader.uniforms.uTint, sheet.uTint, 'a shared uniform is the same object');
  assert.equal(shader.uniforms.uLight.value, 2);
  assert.equal(material.customProgramCacheKey(), 'test-ground');
});

test('variants of one sheet share its uniforms, and a value set after they are made reaches both', () => {
  const sheet = { uDepth: { value: null } },
    ground = createLandMaterial({ uniforms: [sheet], fragment: { map_fragment: '' }, cacheKey: 'ground' }),
    laid = createLandMaterial({ uniforms: [sheet], fragment: { map_fragment: '' }, cacheKey: 'ground-laid' });
  Object.assign(sheet, { uDepth: { value: 'depth map' } });
  const a = standardShader(),
    b = standardShader();
  ground.onBeforeCompile(a, null);
  laid.onBeforeCompile(b, null);
  assert.equal(a.uniforms.uDepth, b.uniforms.uDepth);
  assert.equal(a.uniforms.uDepth.value, 'depth map');
  assert.notEqual(ground.customProgramCacheKey(), laid.customProgramCacheKey());
  assert.equal(a.fragmentShader, b.fragmentShader);
});

test("a sheet's map is a filtered, mipmapped texture of its own array, in sRGB only where it holds colour", () => {
  const sheet = { stride: 17, rows: 9 },
    data = new Uint8Array(17 * 9 * 4);
  const colour = sheetTexture(sheet, data, THREE.RGBAFormat, true),
    plain = sheetTexture(sheet, data, THREE.RGBAFormat);
  for (const texture of [colour, plain]) {
    assert.equal(texture.image.data, data, "the sheet's array, not a copy");
    assert.equal(texture.image.width, 17);
    assert.equal(texture.image.height, 9);
    assert.equal(texture.format, THREE.RGBAFormat);
    assert.equal(texture.minFilter, THREE.LinearMipmapLinearFilter);
    assert.equal(texture.magFilter, THREE.LinearFilter);
    assert.equal(texture.generateMipmaps, true);
    assert.equal(texture.version, 1, 'marked to be uploaded');
  }
  assert.equal(colour.colorSpace, THREE.SRGBColorSpace);
  assert.equal(plain.colorSpace, THREE.NoColorSpace);
});
