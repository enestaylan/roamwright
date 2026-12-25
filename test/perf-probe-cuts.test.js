import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { materialPartCuts, mediumBrdfCuts, shaderCutVariants } from '../rendering/measure/perf-probe-cuts.js';
import { measureNearMaterialParts } from '../rendering/measure/perf-probe-meshes.js';

// A material patched as the projected surface materials are: its colour stage in place of the stock map, a relief after the
// stock normal maps, and its own program key.
function patchedMaterial(key = 'surface') {
  const material = new THREE.MeshStandardMaterial();
  material.defines = { OWN: '' };
  material.userData.liveUniform = { value: new THREE.Vector4() };
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_fragment>', 'diffuseColor.rgb *= texture2D(uTex, vUv).rgb + texture2D( uTex , vUv, 2.0).rgb;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + dFdx(vUv.xyx));')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= 0.9;');
  };
  return material;
}

// The text a copy compiles with: its onBeforeCompile run over the stock physical shaders (the fragment's, or the vertex's).
function compiled(material, part = 'fragmentShader') {
  const shader = {
    fragmentShader: THREE.ShaderLib.physical.fragmentShader,
    vertexShader: THREE.ShaderLib.physical.vertexShader,
    uniforms: {},
  };
  material.onBeforeCompile(shader, null);
  return part === null ? shader : shader[part];
}

const cutNamed = key => materialPartCuts({ samplers: ['map', 'uTex'] }).find(row => row[1] === key)[2];

test('a cut copy keeps its original defines and patch, is keyed apart, and is made once for each material', () => {
  const shared = patchedMaterial(),
    other = patchedMaterial('other'),
    meshes = [new THREE.Mesh(undefined, shared), new THREE.Mesh(undefined, other), new THREE.Mesh(undefined, shared)],
    order = [],
    copies = shaderCutVariants(meshes, 'trial', {
      before: text => (order.push('before'), text),
      after: text => (order.push('after'), text.replace('normalize(normal + dFdx(vUv.xyx))', 'normal')),
      change: copy => (copy.defines.CUT = ''),
      compile(shader, copy) {
        order.push('compile');
        shader.uniforms.fromCopy = copy.defines.CUT;
      },
    });
  assert.equal(copies[0], copies[2], 'one copy for a shared material');
  assert.notEqual(copies[0], copies[1]);
  assert.deepEqual(copies[0].defines, { OWN: '', CUT: '' });
  assert.deepEqual(shared.defines, { OWN: '' }, 'the original keeps its own');
  assert.equal(copies[0].userData, shared.userData, 'live uniform wrappers in userData are not JSON-cloned');
  assert.equal(copies[0].customProgramCacheKey(), 'surface:trial');
  assert.equal(copies[1].customProgramCacheKey(), 'other:trial');
  const shader = compiled(copies[0], null),
    text = shader.fragmentShader;
  assert.deepEqual(order, ['before', 'after', 'compile']);
  assert.equal(shader.uniforms.fromCopy, '');
  assert.match(text, /texture2D\(uTex, vUv\)/, "the original's patch runs");
  assert.doesNotMatch(text, /dFdx/, 'and the after-cut over it');
});

test("each part's cut takes out its part of a patched material and leaves the rest", () => {
  const original = patchedMaterial(),
    whole = compiled(original),
    copyOf = key => shaderCutVariants([new THREE.Mesh(undefined, original)], key, cutNamed(key))[0],
    cut = key => compiled(copyOf(key));
  assert.match(cut('flat'), /#include <clipping_planes_fragment>\ngl_FragColor = vec4\([^)]*\); return;/);
  assert.equal(compiled(copyOf('flat'), 'vertexShader'), THREE.ShaderLib.physical.vertexShader, 'its vertex work stays');
  assert.equal(cut('flat-position'), cut('flat'));
  assert.match(compiled(copyOf('flat-position'), 'vertexShader'), /#include <project_vertex>\nreturn;\n/);
  assert.match(cut('unlit'), /gl_FragColor = vec4\(diffuseColor\.rgb, 1\.0\); return;\n#include <roughnessmap_fragment>/);
  assert.doesNotMatch(cut('colourless'), /texture2D\(uTex/, 'the colour stage goes with what the material put in its place');
  assert.match(cut('colourless'), /dFdx/);
  const readless = cut('readless');
  assert.doesNotMatch(readless, /texture2D\(\s*uTex/, 'both reads of the colour texture made constant');
  assert.match(readless, /probeFlatRead\(uTex, vUv\).rgb \+ probeFlatRead\(uTex, vUv, 2\.0\)/);
  assert.match(readless, /vec4 probeFlatRead\(sampler2D s, vec2 uv, float bias\)/);
  assert.doesNotMatch(cut('unperturbed'), /dFdx|#include <normal_fragment_maps>/, 'the stock normal maps go, and the relief with them');
  const even = cut('even-roughness');
  assert.match(even, /float roughnessFactor = roughness;/, 'the roughness is still declared');
  assert.doesNotMatch(even, /roughnessFactor \*= 0\.9|#include <roughnessmap_fragment>/);
  assert.match(cut('direct-diffuse'), /vec3 specularBRDF = vec3\( 0\.0 \);/);
  assert.doesNotMatch(cut('direct-diffuse'), /#include <lights_physical_pars_fragment>/);
  assert.doesNotMatch(cut('unfinished'), /#include <emissivemap_fragment>/);
  assert.doesNotMatch(compiled(copyOf('vertex-unshadowed'), 'vertexShader'), /#include <shadowmap_vertex>/);
  assert.equal(cut('vertex-unshadowed'), whole, 'its fragment text stays');
  assert.equal(cut('uncut'), whole.replace(/\bdiscard\s*;/g, '{}'));
  assert.equal(copyOf('mediump').precision, 'mediump');
  assert.equal(cut('mediump'), whole, 'medium precision leaves the text as it is');
});

test('the near-material probe tells its programs, then reads each cut against the meshes as they are', async () => {
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(),
    geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
  geometry.computeBoundingSphere();
  const near = [new THREE.Mesh(geometry, patchedMaterial()), new THREE.Mesh(geometry, patchedMaterial())],
    ground = new THREE.Mesh(geometry, patchedMaterial()),
    grouped = new THREE.Mesh(geometry, [patchedMaterial(), patchedMaterial()]);
  ground.name = 'ground';
  scene.add(...near, ground, grouped);
  const told = [],
    worn = near.map(mesh => mesh.material),
    seen = [];
  const figures = await measureNearMaterialParts(
    {
      async byTurns(change, back) {
        change();
        seen.push(near.map(mesh => mesh.material !== worn[near.indexOf(mesh)]));
        back();
        return 'a figure';
      },
    },
    { renderer: null, scene, camera, tell: line => told.push(line), wait: async () => {} },
  );
  assert.equal(told[0], '2 near meshes of their own material, in 1 kinds of program');
  assert.equal(told[1], 'MeshStandardMaterial surface: 2 meshes, 2 triangles');
  assert.equal(figures.length, 1 + materialPartCuts().length + 4, 'the check, every cut and all four shared stand-ins');
  assert.match(figures.at(-1), /^in one shared unlit colour a figure$/);
  assert.match(figures[0], /^a copy of itself \(the check: the same\) a figure$/);
  assert.ok(
    seen.every(row => row.every(Boolean)),
    'every near mesh wears its copy in each turn',
  );
  near.forEach((mesh, at) => assert.equal(mesh.material, worn[at], 'and its own after'));
  const chosen = await measureNearMaterialParts(
    { byTurns: async () => 'a figure' },
    {
      renderer: null,
      scene,
      camera,
      tell: () => {},
      wait: async () => {},
      only: ['flat', 'shared-standard', 'shared-lambert', 'shared-unlit'],
    },
  );
  assert.deepEqual(
    chosen.map(line => line.replace(/ a figure$/, '')),
    [
      'a copy of itself (the check: the same)',
      'without any fragment work (0 shader texts cut)',
      'in one shared Standard material',
      'in one shared Lambert material',
      'in one shared unlit colour',
    ],
    'only the trials asked for, after the check',
  );
});

test('mediumBrdfCuts rewrites lean upward lighting, local-light removal, shadow taps, and unlit ceiling cleanly', () => {
  const cuts = new Map(mediumBrdfCuts().map(([, key, cut]) => [key, cut]));
  assert.equal(cuts.size, 15);
  const sample =
    '#include <shadowmap_pars_fragment>\n#include <lights_physical_pars_fragment>\n#include <normal_fragment_begin>\n#include <normal_fragment_maps>\n#include <roughnessmap_fragment>\n#include <emissivemap_fragment>\n#include <lights_fragment_begin>\n#include <lights_fragment_maps>\n#include <lights_fragment_end>\n#include <aomap_fragment>';
  const sunHemi = cuts.get('up-sun-hemi').after(sample);
  assert.ok(sunHemi.includes('getHemisphereLightIrradiance'));
  assert.ok(!sunHemi.includes('#include <fog_fragment>'));
  const sunHemiFog = cuts.get('up-sun-hemi-fog').after(sample);
  assert.ok(sunHemiFog.includes('#include <fog_fragment>'));
  const sunHemi1Sh = cuts.get('up-sun-hemi-1sh').after(cuts.get('up-sun-hemi-1sh').before(sample));
  assert.ok(sunHemi1Sh.includes('directionalShadowMap[ 0 ]'));
  assert.doesNotMatch(sunHemi1Sh, /vogelDiskSample\( 0, 5|tentBase/);
  const noLocal = cuts.get('no-local-loops').before(sample);
  assert.ok(!noLocal.includes('getPointLightInfo'));
  assert.ok(!noLocal.includes('getSpotLightInfo'));
  assert.ok(noLocal.includes('NUM_DIR_LIGHTS'));
  const noEmissive = cuts.get('no-emissive').before(sample);
  assert.ok(!noEmissive.includes('#include <emissivemap_fragment>'));
  assert.ok(noEmissive.includes('#include <lights_fragment_begin>'));
  const noLightEnd = cuts.get('no-light-end').before(sample);
  assert.ok(!noLightEnd.includes('#include <lights_fragment_end>'));
  assert.ok(!noLightEnd.includes('#include <aomap_fragment>'));
  const fast = cuts.get('fast-brdf').before(sample);
  assert.ok(fast.includes('RE_Direct_Fast'));
  assert.ok(!fast.includes('#include <lights_fragment_maps>'));
  const oneTap = cuts.get('fast-brdf-1sh').before(sample);
  assert.ok(oneTap.includes('texture( shadowMap, shadowCoord.xyz )'));
  assert.doesNotMatch(oneTap, /vogelDiskSample\( 0, 5|tentBase/);
  const slim = cuts.get('fast-brdf-slim').before(sample);
  assert.ok(!slim.includes('#include <normal_fragment_maps>'));
  const unlit = cuts.get('all-unlit').after(sample);
  assert.ok(unlit.includes('gl_FragColor = vec4(diffuseColor.rgb, diffuseColor.a); return;'));
  // the lean program's trials rewrite the stock template, each with its own parts
  const stock = THREE.ShaderLib.standard.fragmentShader;
  assert.match(cuts.get('lean').before(stock), /leanSunShadow\(\)[\s\S]*#include <fog_fragment>[\s\S]*return;/);
  const clear = cuts.get('lean-clear').before(stock);
  assert.doesNotMatch(clear.slice(clear.indexOf('vec3 irradiance = ambientLightColor'), clear.indexOf('return;')), /fog_fragment/);
  assert.match(cuts.get('lean-full').before(stock), /\*= sunShadow\(\)/);
  assert.doesNotMatch(cuts.get('lean-relief').before(stock), /leanGeometryNormal/);
});
