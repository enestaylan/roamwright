import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { releaseArray, retainUploadedArrays } from '../geometry/meshes/geometry-view.js';
import { shaderCutVariants } from '../rendering/measure/perf-probe-cuts.js';
import { measureNearVertexOutputs, vertexOutputCuts } from '../rendering/measure/perf-probe-vertices.js';
import {
  captureMainPassMeshes,
  measureTriangleDensity,
  meshCensusName,
  projectTriangleDensity,
} from '../rendering/measure/perf-probe-vertices-density.js';

function surface() {
  const material = new THREE.MeshStandardMaterial();
  material.onBeforeCompile = shader => {
    const declarations = 'varying vec3 vL; varying vec3 vLN; varying vec3 vHalf; varying float vSeed; varying vec2 vCW; varying float vWy;';
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${declarations}`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${declarations}`);
  };
  return material;
}

function compiled(key, stage) {
  const cut = vertexOutputCuts().find(row => row[1] === key)?.[2];
  assert.ok(cut, `known cut ${key}`);
  const [copy] = shaderCutVariants([new THREE.Mesh(undefined, surface())], key, cut),
    shader = {
      vertexShader: THREE.ShaderLib.physical.vertexShader,
      fragmentShader: THREE.ShaderLib.physical.fragmentShader,
      uniforms: {},
    };
  copy.onBeforeCompile(shader, null);
  return shader[stage];
}

test('position outputs are demoted in both stages and view position is reconstructed from the fragment coordinates', () => {
  const vertex = compiled('position', 'vertexShader'),
    fragment = compiled('position', 'fragmentShader');
  assert.doesNotMatch(vertex, /varying vec3 vViewPosition/);
  assert.match(vertex, /^vec3 vViewPosition;/m);
  assert.doesNotMatch(fragment, /varying vec3 vViewPosition/);
  assert.match(fragment, /uniform mat4 probeViewFromClip/);
  assert.match(fragment, /vViewPosition = -probeViewPosition\(\)/);
  assert.match(fragment, /gl_FragCoord\.z \* 2\.0 - 1\.0/);
});

test('shadow outputs are demoted inside the stock chunks and their coordinates are rebuilt per fragment', () => {
  const vertex = compiled('shadows', 'vertexShader'),
    fragment = compiled('shadows', 'fragmentShader');
  for (const name of [
    'vSunShadowWorldPosition',
    'vSunShadowWorldNormal',
    'vDirectionalShadowCoord',
    'vPointShadowCoord',
    'vSpotLightCoord',
  ]) {
    assert.doesNotMatch(vertex, new RegExp(`varying\\s+vec[234]\\s+${name}`), name);
    assert.doesNotMatch(fragment, new RegExp(`varying\\s+vec[234]\\s+${name}`), name);
  }
  assert.match(fragment, /uniform mat4 directionalShadowMatrix/);
  assert.match(fragment, /vDirectionalShadowCoord\[ i \] = directionalShadowMatrix\[ i \] \* shadowWorldPosition/);
  assert.match(fragment, /vec4 worldPosition = vec4\(cameraPosition/);
});

test('normal, tangent, fog and UV outputs are removed from their stock declarations', () => {
  assert.doesNotMatch(compiled('normal', 'vertexShader'), /varying vec3 vNormal/);
  assert.match(compiled('normal', 'fragmentShader'), /vNormal = normalize\(cross\(dFdx\(vViewPosition\)/);
  assert.doesNotMatch(compiled('tangent', 'vertexShader'), /varying vec3 vTangent|varying vec3 vBitangent/);
  assert.match(compiled('tangent', 'fragmentShader'), /getTangentFrame/);
  assert.doesNotMatch(compiled('fog', 'vertexShader'), /varying float vFogDepth/);
  assert.match(compiled('fog', 'fragmentShader'), /vFogDepth = vViewPosition\.z/);
  const uvMaterial = new THREE.MeshStandardMaterial({ map: new THREE.Texture() }),
    cut = vertexOutputCuts().find(row => row[1] === 'uvs')[2],
    [copy] = shaderCutVariants([new THREE.Mesh(undefined, uvMaterial)], 'uvs', cut),
    shader = {
      vertexShader: THREE.ShaderLib.physical.vertexShader,
      fragmentShader: THREE.ShaderLib.physical.fragmentShader,
      uniforms: {},
    };
  copy.onBeforeCompile(shader, null);
  assert.doesNotMatch(shader.vertexShader, /varying vec2 vMapUv/);
  assert.doesNotMatch(shader.fragmentShader, /varying vec2 vMapUv/);
  assert.match(shader.fragmentShader, /vMapUv = vec2\(0\.0\)/);
});

test('vertex colour is demoted and initialised inside its existing feature guard', () => {
  const vertex = compiled('colour', 'vertexShader'),
    fragment = compiled('colour', 'fragmentShader');
  assert.doesNotMatch(vertex, /varying vec[34] vColor/);
  assert.doesNotMatch(fragment, /varying vec[34] vColor/);
  assert.match(fragment, /vec4 vColor = vec4\(1\.0\)/);
});

test('projected surface outputs are demoted and pinned without a zero normal', () => {
  const vertex = compiled('projection', 'vertexShader'),
    fragment = compiled('projection', 'fragmentShader');
  for (const name of ['vL', 'vLN', 'vHalf', 'vSeed', 'vCW', 'vWy']) {
    assert.doesNotMatch(vertex, new RegExp(`varying\\s+(?:vec[234]|float)\\s+${name}\\s*;`), name);
    assert.doesNotMatch(fragment, new RegExp(`varying\\s+(?:vec[234]|float)\\s+${name}\\s*;`), name);
  }
  assert.match(fragment, /vLN = vec3\(0\.0, 1\.0, 0\.0\)/);
  assert.match(fragment, /vHalf = vec3\(1000\.0\)/);
});

function densityGeometry() {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [-1, -1, -5, 1, -1, -5, 0, 1, -5, -0.001, -0.001, -5, 0.001, -0.001, -5, 0, 0.001, -5, -1, -1, 1, 1, -1, 1, 0, 1, 1],
      3,
    ),
  );
  return geometry;
}

test('the density census counts projected area, near-clipped triangles and off-screen bounds', () => {
  const camera = new THREE.PerspectiveCamera(90, 1, 1, 100);
  camera.updateMatrixWorld();
  const mesh = new THREE.Mesh(densityGeometry(), new THREE.MeshBasicMaterial());
  mesh.updateMatrixWorld();
  const row = projectTriangleDensity(mesh, camera, { width: 100, height: 100 });
  assert.equal(row.triangles, 3);
  assert.equal(row.onScreen, 2);
  assert.equal(row.subpixel, 1);
  assert.equal(row.clipped, 1);
  assert.ok(row.width > 10 && row.height > 10);
  const away = new THREE.Mesh(densityGeometry(), new THREE.MeshBasicMaterial());
  away.position.x = 1000;
  away.updateMatrixWorld();
  const off = projectTriangleDensity(away, camera, { width: 100, height: 100 });
  assert.equal(off.onScreen, 0);
  assert.equal(off.width * off.height, 0);
});

test('the census names repeated meshes uniquely and measures their transformed centre distance', () => {
  const group = new THREE.Group();
  group.name = 'outer ward';
  const mesh = new THREE.Mesh(densityGeometry(), new THREE.MeshBasicMaterial());
  mesh.name = 'roof';
  mesh.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(1, 2, 3), 5);
  mesh.position.set(4, 5, 6);
  group.add(mesh);
  group.updateMatrixWorld(true);
  const camera = new THREE.PerspectiveCamera(90, 1, 1, 100);
  camera.position.set(1, 1, 1);
  camera.updateMatrixWorld();
  const row = projectTriangleDensity(mesh, camera, { width: 100, height: 100 });
  assert.ok(Math.abs(row.distance - Math.sqrt(116)) < 1e-10);
  assert.deepEqual(row.centre, [5, 7, 9]);
  assert.equal(meshCensusName(mesh, 4), `#4 outer ward/roof (Mesh object ${mesh.id}, geometry ${mesh.geometry.id}, roof)`);
});

test('the main-pass capture records only the held camera and restores the renderer', async () => {
  const camera = new THREE.PerspectiveCamera(),
    otherCamera = new THREE.PerspectiveCamera(),
    mesh = new THREE.Mesh(densityGeometry(), new THREE.MeshBasicMaterial()),
    calls = [];
  const renderer = {
    renderBufferDirect(view, _scene, _geometry, _material, object) {
      calls.push([view, object]);
    },
  };
  const original = renderer.renderBufferDirect,
    drawn = await captureMainPassMeshes(renderer, camera, async () => {
      renderer.renderBufferDirect(camera, null, null, null, mesh);
      renderer.renderBufferDirect(otherCamera, null, null, null, new THREE.Mesh());
    });
  assert.equal(drawn.size, 1);
  assert.ok(drawn.has(mesh));
  assert.equal(renderer.renderBufferDirect, original);
  assert.equal(calls.length, 2);
});

test('GPU-only positions are read back once with the previous array-buffer binding restored', () => {
  const buffer = {},
    previous = {},
    gl = {
      BYTE: 1,
      UNSIGNED_BYTE: 2,
      SHORT: 3,
      UNSIGNED_SHORT: 4,
      INT: 5,
      UNSIGNED_INT: 6,
      FLOAT: 7,
      ARRAY_BUFFER: 8,
      ARRAY_BUFFER_BINDING: 9,
      getParameter: () => previous,
      bindBuffer: (_target, value) => (bound = value),
      getBufferSubData: (_target, _offset, array) => array.set([-1, -1, -5, 1, -1, -5, 0, 1, -5]),
    };
  let bound = previous;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.GLBufferAttribute(buffer, gl.FLOAT, 3, 4, 3));
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial()),
    camera = new THREE.PerspectiveCamera(90, 1, 1, 100);
  camera.updateMatrixWorld();
  const row = projectTriangleDensity(mesh, camera, { width: 100, height: 100, scratch: null, renderer: { getContext: () => gl } });
  assert.equal(row.onScreen, 1);
  assert.equal(bound, previous);
});

test('a skinned mesh is censused at its skeleton pose rather than its bind pose', () => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, -5, 1, -1, -5, 0, 1, -5], 3));
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4));
  const bone = new THREE.Bone(),
    mesh = new THREE.SkinnedMesh(geometry, new THREE.MeshBasicMaterial());
  mesh.add(bone);
  mesh.bind(new THREE.Skeleton([bone]));
  bone.position.x = 1000;
  mesh.updateMatrixWorld(true);
  mesh.skeleton.update();
  const camera = new THREE.PerspectiveCamera(90, 1, 1, 100);
  camera.updateMatrixWorld();
  assert.equal(projectTriangleDensity(mesh, camera, { width: 100, height: 100 }).onScreen, 0);
  bone.position.x = 0;
  mesh.updateMatrixWorld(true);
  mesh.skeleton.update();
  assert.equal(projectTriangleDensity(mesh, camera, { width: 100, height: 100 }).onScreen, 1);
});

test('the asynchronous density census totals rows and yields between meshes', async () => {
  const camera = new THREE.PerspectiveCamera(90, 1, 1, 100);
  camera.updateMatrixWorld();
  const mesh = new THREE.Mesh(densityGeometry(), new THREE.MeshBasicMaterial());
  mesh.updateMatrixWorld();
  const delays = [];
  const result = await measureTriangleDensity([mesh, mesh], camera, 100, 100, {
    wait: async ms => delays.push(ms),
    drawn: new Set([mesh]),
    yieldMs: 60,
  });
  assert.equal(result.rows.length, 2);
  assert.equal(result.totals.triangles, 6);
  assert.equal(result.totals.onScreen, 4);
  assert.equal(result.totals.subpixel, 2);
  assert.equal(result.drawnTotals.triangles, 6);
  assert.equal(result.drawnTotals.onScreen, 4);
  assert.equal(result.drawnTotals.subpixel, 2);
  assert.equal(result.drawnTotals.clipped, 2);
  assert.ok(result.rows.every(row => row.drawn));
  assert.deepEqual(delays, [60, 60]);
});

test('the census-only selection never creates or swaps a material trial', async () => {
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(),
    geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, -5, 1, -1, -5, 0, 1, -5], 3));
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, surface());
  scene.add(mesh);
  const original = mesh.material;
  let turns = 0;
  const rows = await measureNearVertexOutputs(
    { byTurns: async () => turns++ },
    {
      renderer: { getDrawingBufferSize: target => target.set(100, 100) },
      scene,
      camera,
      tell: () => {},
      wait: async () => {},
      only: ['census'],
    },
  );
  assert.deepEqual(rows, []);
  assert.equal(turns, 0);
  assert.equal(mesh.material, original);
});

test('the vertex probe runs the control and selected cuts, then restores every original material', async () => {
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(),
    geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, -5, 1, -1, -5, 0, 1, -5], 3));
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, surface()),
    basic = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
  scene.add(mesh, basic);
  const basicMaterial = basic.material;
  retainUploadedArrays();
  const position = geometry.getAttribute('position');
  releaseArray.call(position);
  assert.ok(position.array, 'the opt-in census keeps its source positions');
  const original = mesh.material,
    viewport = [0, 0, 100, 100],
    renderer = {
      getDrawingBufferSize: target => target.set(100, 100),
      getContext: () => ({ VIEWPORT: 0, getParameter: () => viewport }),
      properties: { get: () => ({}) },
    };
  let turns = 0;
  const lines = await measureNearVertexOutputs(
    {
      byTurns: async (change, back) => {
        turns++;
        change();
        assert.notEqual(mesh.material, original);
        back();
        assert.equal(mesh.material, original);
        assert.equal(basic.material, basicMaterial, 'the Basic mesh is censused but never enters a Standard trial');
        return '60 against 60';
      },
    },
    { renderer, scene, camera, tell: () => {}, wait: async () => {}, only: ['fog', 'position'] },
  );
  assert.equal(turns, 3);
  assert.equal(lines.length, 3);
  assert.match(lines[0], /^a copy of itself/);
  assert.match(lines[1], /view and world-position/);
  assert.match(lines[2], /fog depth/);
  assert.equal(mesh.material, original);
  assert.equal(position.array, null, 'the retained upload is released when the probe ends');
});
