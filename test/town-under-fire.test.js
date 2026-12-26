// A small bay seen from above while its town burns: the light of far fires, the surf on its beach, a ground surveyed on uneven lines, the bed of its sea
// and the blood on its road.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createHeightfieldMesh } from '../geometry/land/heightfield.js';
import { raisedWaterDepth, readWaterDepth } from '../geometry/land/land-sheet.js';
import { createBloodPool } from '../rendering/effects/blood-pool.js';
import { createFarFires } from '../rendering/light/far-fires.js';
import { createBeachSurf } from '../rendering/water/beach-surf.js';
import { waterDepthMap } from '../rendering/water/depth-map.js';

const shaderOf = material => {
  const { vertexShader, fragmentShader } = THREE.ShaderLib.standard,
    shader = { uniforms: {}, vertexShader, fragmentShader };
  material.onBeforeCompile(shader, null);
  return shader;
};

test('far fires light a material over whatever patched it before, and flicker about their power', () => {
  const fires = createFarFires({ count: 2 }),
    material = new THREE.MeshStandardMaterial();
  material.onBeforeCompile = shader => (shader.uniforms.before = { value: 1 });
  const shader = shaderOf(fires.light(material)),
    at = shader.uniforms.uFires.value;
  assert.ok(shader.uniforms.before, 'the earlier patch still runs');
  assert.match(shader.fragmentShader, /uniform vec4 uFires\[2\]/);
  assert.match(shader.fragmentShader, /totalEmissiveRadiance \+= diffuseColor/);
  assert.equal(at[1].w, 0, 'out until it is set');
  fires.set(0, { x: 4, y: 9, z: -2, power: 8 });
  const seen = Array.from({ length: 200 }, (_, i) => (fires.flicker(i * 0.05), at[0].w));
  assert.ok(Math.min(...seen) > 0 && Math.max(...seen) <= 8 && Math.max(...seen) - Math.min(...seen) > 1);
  assert.equal(at[1].w, 0);
  assert.notEqual(material.customProgramCacheKey(), createFarFires({ count: 3 }).light(material.clone()).customProgramCacheKey());
});

test("a bay's surf lies on the water, knows its depth and reaches the beach alone", () => {
  const coast = x => 40 + 6 * Math.sin(x / 30),
    groundAt = (x, z) => (coast(x) - z) * 0.08,
    uniforms = { uTime: { value: 3 }, uNight: { value: 0 } },
    surf = createBeachSurf({ coast, groundAt, uniforms, level: 0.5, origin: { x: 1000, z: 0 } }),
    bay = new THREE.Group();
  assert.equal(surf.beachAt(0), 1);
  assert.equal(surf.beachAt(60), 0);
  surf.breakers(bay, [[-80, -20], [20, 60]]); // prettier-ignore
  assert.equal(bay.children.length, 2);
  const { position, aDepth } = bay.children[0].geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) - 1000;
    assert.ok(x > -80.01 && x < -19.99 && Math.abs(position.getY(i) - 0.52) < 1e-6);
    assert.ok(Math.abs(aDepth.getX(i) - (0.5 - groundAt(x, position.getZ(i)))) < 1e-4);
  }
  const sand = shaderOf(surf.sand(new THREE.MeshStandardMaterial()));
  assert.equal(sand.uniforms.uTime, uniforms.uTime, "the page's own clock");
  assert.match(sand.vertexShader, /attribute float aBeach/);
});

test('a heightfield runs on the lines it is given and carries more marks', () => {
  const lines = [[-500, 0, 4, 8, 500], [-300, 0, 10, 300]], // prettier-ignore
    { geometry } = createHeightfieldMesh({
      lines,
      heightAt: (x, z) => x * 0.01 + z * 0.02,
      colorAt: (x, y, z, up, out) => out.setRGB(up, 0, 0),
      marks: { aWet: (x, z, y) => y * 2 },
    }),
    { position, normal, aWet } = geometry.attributes;
  assert.equal(position.count, 20);
  assert.deepEqual([position.getX(7), position.getZ(7)], [4, 0]);
  assert.ok(Math.abs(aWet.getX(7) - 0.08) < 1e-6);
  for (let i = 0; i < normal.count; i++) assert.ok(normal.getY(i) > 0.99, 'faces up');
});

test("the open sea's bed has a swell, and its depth map covers whole texels", () => {
  const grid = { x0: 10, z0: -20, cols: 5, rows: 4, step: 2 },
    bytes = raisedWaterDepth({ ...grid, level: 3, ground: () => 1, sea: true });
  assert.ok(Math.abs(readWaterDepth(bytes, 7) - 2) < 0.05);
  assert.notEqual(bytes[7 * 4 + 3], raisedWaterDepth({ ...grid, level: 3, ground: () => 1 })[7 * 4 + 3], 'sea, not inland water');
  const { rect, corner } = waterDepthMap(bytes, grid);
  assert.deepEqual(corner, { x: 9, z: -21 });
  assert.ok(Math.abs(rect.x + 10 * rect.z - 0.1) < 1e-9, 'the first point is the middle of the first texel');
});

test('many pools of blood are one draw, each laid at its own size', () => {
  const before = globalThis.document;
  globalThis.document = {
    createElement: () => ({
      getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }),
    }),
  };
  try {
    const pools = createBloodPool({ size: 16 }).bloodPools([{ x: 1, y: 2, z: 3, wide: 4 }, { x: 9, y: 0, z: 0 }]), // prettier-ignore
      place = new THREE.Matrix4();
    pools.getMatrixAt(0, place);
    assert.equal(pools.count, 2);
    assert.deepEqual(new THREE.Vector3().setFromMatrixPosition(place).toArray(), [1, 2, 3]);
    assert.ok(Math.abs(new THREE.Vector3().setFromMatrixScale(place).x - 2) < 1e-6);
  } finally {
    globalThis.document = before;
  }
});
