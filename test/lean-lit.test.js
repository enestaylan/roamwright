import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createLeanLit, leanLightBlock, leanLitFragment } from '../rendering/light/lean-lit.js';

const STANDARD = THREE.ShaderLib.standard.fragmentShader;
const LAMBERT = THREE.ShaderLib.lambert.fragmentShader;
const count = (text, part) => text.split(part).length - 1;

// A material patched as world surfaces are: a finish after the stock emissive step, a relief after the stock normal maps and a
// lighting patch of its own where the physical light begins.
function patchedMaterial(key = 'surface') {
  const material = new THREE.MeshStandardMaterial();
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + dFdx(vViewPosition));')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(0.1);')
      .replace('#include <lights_physical_fragment>', 'OWN_LIGHT\n#include <lights_physical_fragment>');
  };
  return material;
}

function compiled(material) {
  const shader = {
    uniforms: {},
    vertexShader: THREE.ShaderLib.standard.vertexShader,
    fragmentShader: STANDARD,
  };
  material.onBeforeCompile(shader, null);
  return shader;
}

test('the lean block lights by sun, sky and lamps, finishes the colour and returns', () => {
  const block = leanLightBlock();
  assert.match(block, /getHemisphereLightIrradiance/);
  assert.match(block, /leanSunShadow\(\)/);
  assert.match(block, /pointLights\[ i \]/);
  assert.match(block, /#include <tonemapping_fragment>[\s\S]*#include <fog_fragment>[\s\S]*return;/);
  assert.doesNotMatch(block, /BRDF_GGX|envMap/);
  assert.match(leanLightBlock({ shadow: 'full' }), /sunShadow\(\)/);
  assert.doesNotMatch(leanLightBlock({ shadow: 'none' }), /Shadow\(\)/);
  assert.doesNotMatch(leanLightBlock({ localLights: false }), /pointLights/);
  assert.doesNotMatch(leanLightBlock({ fog: false }), /fog_fragment/);
  assert.match(leanLightBlock({ environment: true }), /uLeanEnvSky/);
  assert.match(leanLightBlock({ translucency: 0.3 }), /leanBack \* 0\.30/);
  assert.throws(() => leanLightBlock({ shadow: 'soft' }), RangeError);
});

test('the rewrite puts the lean block before the stock light and keeps the colour and finish ahead of it', () => {
  const text = leanLitFragment(STANDARD);
  const lean = text.indexOf('vec3 irradiance = ambientLightColor'),
    stock = text.indexOf('#include <lights_physical_fragment>');
  assert.ok(lean > text.indexOf('#include <emissivemap_fragment>'));
  assert.ok(lean < stock);
  assert.ok(text.indexOf('float leanSunShadow()') < text.indexOf('void main()'));
  // without relief the normal is set back once the material's normal additions have run
  assert.ok(text.indexOf('vec3 leanGeometryNormal = normal;') < text.indexOf('#include <normal_fragment_maps>'));
  assert.ok(text.indexOf('normal = leanGeometryNormal;') < text.indexOf('#include <clearcoat_normal_fragment_begin>'));
  assert.equal(count(leanLitFragment(STANDARD, { relief: true }), 'leanGeometryNormal'), 0);
  assert.equal(count(leanLitFragment(STANDARD, { environment: true }), 'uniform vec3 uLeanEnvSky, uLeanEnvGround;'), 1);
  assert.equal(leanLitFragment(LAMBERT), LAMBERT);
});

test('an adopted material is drawn by its own program until the switch is on, and by the lean one with a key of its own', () => {
  const sky = { value: new THREE.Color(0.2, 0.3, 0.4) },
    ground = { value: new THREE.Color(0.1, 0.1, 0.1) };
  const lean = createLeanLit({ environment: { sky, ground } });
  const material = lean.adopt(patchedMaterial());
  assert.equal(lean.adopt(material), material);
  assert.equal(material.customProgramCacheKey(), 'surface');
  // Unpatched standard materials keep Three's stock cache key while the lean switch is off.
  const stock = new THREE.MeshStandardMaterial();
  const stockKey = stock.customProgramCacheKey();
  lean.adopt(stock);
  assert.equal(stock.customProgramCacheKey(), stockKey);
  const own = compiled(material).fragmentShader;
  assert.doesNotMatch(own, /leanSunShadow/);
  assert.match(own, /OWN_LIGHT/);

  const versionBefore = material.version;
  assert.equal(lean.set(true), true);
  assert.equal(lean.set(true), false);
  assert.ok(material.version > versionBefore);
  assert.equal(material.customProgramCacheKey(), 'surface' + lean.key);
  const shader = compiled(material);
  // the material's finish runs before the lean block, its own light after the lean block's return
  const text = shader.fragmentShader;
  assert.ok(text.indexOf('totalEmissiveRadiance += vec3(0.1);') < text.indexOf('vec3 irradiance = ambientLightColor'));
  assert.ok(text.indexOf('return;') < text.indexOf('OWN_LIGHT'));
  assert.equal(shader.uniforms.uLeanEnvSky, sky);
  assert.equal(shader.uniforms.uLeanEnvGround, ground);

  lean.set(false);
  assert.equal(material.customProgramCacheKey(), 'surface');
  // Three keeps the uniforms of the program compiled last: the material's own holds the sky too, for when the lean one is drawn again.
  assert.equal(compiled(material).uniforms.uLeanEnvSky, sky);
});

test('a lambert material is left as it is, and set marks the materials drawn under its roots', () => {
  const lean = createLeanLit();
  const lambert = new THREE.MeshLambertMaterial();
  assert.equal(lean.adopt(lambert), lambert);
  assert.equal(lambert.onBeforeCompile, THREE.Material.prototype.onBeforeCompile);
  const variant = new THREE.MeshStandardMaterial(),
    root = new THREE.Group();
  root.add(new THREE.Mesh(new THREE.BufferGeometry(), variant));
  const before = variant.version;
  lean.set(true, [root]);
  assert.ok(variant.version > before);
  assert.equal(lean.enabled(), true);
  assert.throws(() => createLeanLit({ shadow: 'soft' }), RangeError);
});

test("set changes the lean program's parts and lets a role keep its own program", () => {
  const lean = createLeanLit(),
    [person, wall] = ['figure', 'built'].map(role => {
      const material = new THREE.MeshStandardMaterial();
      material.customProgramCacheKey = () => role;
      return lean.adopt(material, { role });
    });
  lean.set(true);
  const plain = lean.key;
  assert.equal(lean.set(true, [], { relief: true, own: ['figure'] }), true);
  assert.equal(lean.set(true, [], { relief: true, own: ['figure'] }), false);
  assert.equal(person.customProgramCacheKey(), 'figure', 'people keep their own light');
  assert.equal(wall.customProgramCacheKey(), 'built' + lean.key);
  assert.notEqual(lean.key, plain);
  assert.ok(!compiled(wall).fragmentShader.includes('leanGeometryNormal'), 'the relief stays');
  assert.equal(lean.set(true), true, 'what is not named is as the switch was made');
  assert.equal(lean.key, plain);
  assert.equal(person.customProgramCacheKey(), 'figure' + plain);
});

test('plainColor strips map_fragment only when leanLit is active and parts the program key', () => {
  const lean = createLeanLit();
  const mat = new THREE.MeshStandardMaterial();
  mat.customProgramCacheKey = () => 'crowd-surface';
  mat.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb *= vec3(0.5);');
  };
  lean.adopt(mat, { plainColor: true });
  const offShader = {
    fragmentShader: '#include <clipping_planes_pars_fragment>\n#include <map_fragment>\n#include <lights_physical_fragment>',
    uniforms: {},
  };
  mat.onBeforeCompile(offShader, null);
  assert.ok(offShader.fragmentShader.includes('vec3(0.5)'), 'map patch stays when lean is off');
  assert.equal(mat.customProgramCacheKey(), 'crowd-surface');

  lean.set(true);
  const onShader = {
    vertexShader: '',
    fragmentShader: '#include <clipping_planes_pars_fragment>\n#include <map_fragment>\n#include <lights_physical_fragment>',
    uniforms: {},
  };
  mat.onBeforeCompile(onShader, null);
  assert.ok(!onShader.fragmentShader.includes('vec3(0.5)'), 'map patch omitted when lean and plainColor are active');
  assert.ok(mat.customProgramCacheKey().endsWith(':plain'), 'plainColor parts the program cache key');
});
