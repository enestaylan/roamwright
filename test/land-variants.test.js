import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createLandMaterial } from '../rendering/land/land-material.js';
import {
  landMaterialVariant,
  patchLandMaterial,
  withoutPointLights,
  withoutPointLightShadows,
} from '../rendering/materials/land-variants.js';

// What Three hands onBeforeCompile for a standard material.
const standardShader = () => ({
  uniforms: {},
  vertexShader: THREE.ShaderLib.standard.vertexShader,
  fragmentShader: THREE.ShaderLib.standard.fragmentShader,
});
// The steps a material's build-up has run, in order, read off the mark each one left on a line of its own.
const marksOf = shader => [...shader.fragmentShader.matchAll(/^\s*\/\/ (\w+)$/gm)].map(match => match[1]);

test('a program with no point light has its shadow chunks put in with none, and nothing else changed', () => {
  const text = 'a\n#include <common>\nb\n#include <lights_fragment_begin>\nc #include <common>\n#include <shadowmap_pars_fragment>',
    shader = { vertexShader: 'v\n#include <common>', fragmentShader: text },
    program = withoutPointLightShadows(shader);
  assert.equal(program, shader, 'the same shader');
  assert.equal(program.vertexShader, 'v\n#include <common>', 'a part that reads no point light shadow is as it was');
  assert.equal(
    program.fragmentShader,
    'a\n#include <common>\nb\n' +
      THREE.ShaderChunk.lights_fragment_begin.replaceAll('NUM_POINT_LIGHT_SHADOWS', '0') +
      '\nc #include <common>\n' +
      THREE.ShaderChunk.shadowmap_pars_fragment.replaceAll('NUM_POINT_LIGHT_SHADOWS', '0'),
  );
  for (const chunk of ['lights_fragment_begin', 'shadowmap_pars_fragment']) {
    assert.ok(THREE.ShaderChunk[chunk].includes('NUM_POINT_LIGHT_SHADOWS'));
    assert.ok(!program.fragmentShader.includes(THREE.ShaderChunk[chunk]), `${chunk}'s own text, which reads them, is gone`);
  }
  assert.ok(!program.fragmentShader.includes('NUM_POINT_LIGHT_SHADOWS'), 'no count is left to be written in');
});

test('a program with no point light counts none, in its chunks and in what was laid into it', () => {
  const laid = '#if NUM_POINT_LIGHTS > 0\nlamps\n#endif',
    { vertexShader, fragmentShader } = standardShader(),
    program = withoutPointLights({ vertexShader, fragmentShader: `${laid}\n${fragmentShader}` }),
    whole = program.vertexShader + program.fragmentShader;
  assert.ok(program.fragmentShader.startsWith('#if 0 > 0\nlamps'));
  assert.ok(!whole.includes('NUM_POINT_LIGHT'), 'no count is left to be written in');
  for (const [, name] of whole.matchAll(/#include <(\w+)>/g)) assert.ok(!THREE.ShaderChunk[name].includes('NUM_POINT_LIGHT'), name);
  assert.ok(program.fragmentShader.includes('NUM_DIR_LIGHTS'), 'the sun is as it was');
});

test("a regional variant is the ground's own program with its defines, known by its key, sharing the ground's uniforms, made once", () => {
  const sheet = { uDepth: { value: null } },
    ground = createLandMaterial({
      parameters: { roughness: 0.9, map: new THREE.Texture() },
      uniforms: [sheet],
      fragment: { map_fragment: 'diffuseColor.rgb *= 0.5;' },
      cacheKey: 'ground',
    }),
    near = landMaterialVariant(ground, ':near', { defines: { NEAR: '' } });
  assert.equal(landMaterialVariant(ground, ':near', { defines: { NEAR: '' } }), near, 'made the first time its key is asked for');
  assert.notEqual(landMaterialVariant(ground, ':far', { defines: { FAR: '' } }), near, 'another key is another material');
  assert.equal(near.customProgramCacheKey(), 'ground:near');
  assert.deepEqual(near.defines, { STANDARD: '', NEAR: '' });
  assert.equal(near.roughness, 0.9);
  assert.equal(near.map, ground.map, "the ground's own parameters are carried");
  const whole = standardShader(),
    variant = standardShader();
  ground.onBeforeCompile(whole, null);
  near.onBeforeCompile(variant, null);
  assert.equal(variant.fragmentShader, whole.fragmentShader, "the ground's layers are laid in it");
  assert.equal(variant.uniforms.uDepth, sheet.uDepth, "and the ground's uniforms are shared, not copied");
  assert.deepEqual(ground.defines, { STANDARD: '' }, 'the ground itself is left as it was');
});

test("a variant's own step runs last, after the ground's steps", () => {
  const ground = createLandMaterial({
      fragment: { map_fragment: '// layers' },
      after: [shader => (shader.fragmentShader += '\n// first'), () => {}],
      cacheKey: 'ground',
    }),
    plain = standardShader(),
    own = standardShader();
  ground.onBeforeCompile(plain, null);
  landMaterialVariant(ground, ':own', { after: shader => (shader.fragmentShader += '\n// last') }).onBeforeCompile(own, null);
  assert.deepEqual(marksOf(plain), ['layers', 'first']);
  assert.deepEqual(marksOf(own), ['layers', 'first', 'last']);
});

test('a patch laid into a ground after it is made reaches every variant made from it, and lets go the programs they had', () => {
  const ground = createLandMaterial({
      fragment: { map_fragment: '// layers' },
      after: [shader => (shader.fragmentShader += '\n// steps')],
      cacheKey: 'ground',
    }),
    early = landMaterialVariant(ground, ':early', { after: shader => (shader.fragmentShader += '\n// own') }),
    versions = [ground.version, early.version],
    letGo = [];
  for (const material of [ground, early]) material.addEventListener('dispose', () => letGo.push(material));
  patchLandMaterial(
    ground,
    shader => {
      shader.uniforms.uLate = { value: 1 };
      shader.fragmentShader += '\n// patch';
    },
    ':late',
  );
  assert.deepEqual(letGo, [ground, early], 'the ground and its variant let their programs go, once each');
  assert.ok(ground.version > versions[0] && early.version > versions[1], 'and are compiled afresh when next drawn');
  assert.equal(ground.customProgramCacheKey(), 'ground:late');
  assert.equal(early.customProgramCacheKey(), 'ground:late:early', "a variant's key is the ground's as it stands, and its own");
  const program = standardShader();
  early.onBeforeCompile(program, null);
  assert.deepEqual(marksOf(program), ['layers', 'steps', 'patch', 'own'], "the ground's steps, then the patch, then the variant's own");
  assert.equal(program.uniforms.uLate.value, 1, 'a uniform the patch adds reaches the variant');
  const late = landMaterialVariant(ground, ':made-after', { defines: { LATE: '' } }),
    after = standardShader();
  late.onBeforeCompile(after, null);
  assert.ok(after.fragmentShader.includes('// patch'), 'a variant made after the patch is built with it');
  assert.ok(!letGo.includes(late), 'a program that never was, is not let go');
});

test('any material takes a patch, with no variant or several: patches nest in the order they are laid', () => {
  const plain = new THREE.MeshStandardMaterial();
  plain.onBeforeCompile = shader => (shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'void main() {\n// base'));
  patchLandMaterial(plain, shader => (shader.fragmentShader += '\n// one'), ':one');
  patchLandMaterial(plain, shader => (shader.fragmentShader += '\n// two'), ':two');
  const shader = { uniforms: {}, fragmentShader: 'void main() {' };
  plain.onBeforeCompile(shader, null);
  assert.deepEqual(marksOf(shader), ['base', 'one', 'two']);
  assert.ok(plain.customProgramCacheKey().endsWith(':one:two'), 'each key follows the last');
});
