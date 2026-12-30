// The trees or walls round a courtyard take away some of the sky mirrored in the water.
import assert from 'node:assert/strict';
import test from 'node:test';
import { ShaderLib } from 'three';
import { CityFaces, COPING, SURFACE } from '../geometry/builder/city-surface.js';
import { beamsAlong, buildBeam } from '../geometry/ground/area-edges.js';
import { basinArea, roundOutline } from '../geometry/ground/basin.js';
import { createBasinWaterMaterial } from '../rendering/water/basin-water.js';

test('a sheltered pool dims the reflected sky alone and shares its shader with other sheltered pools', () => {
  const compile = material => {
    const { vertexShader, fragmentShader } = ShaderLib.standard,
      shader = { uniforms: {}, vertexShader, fragmentShader };
    material.onBeforeCompile(shader);
    return shader;
  };
  const open = createBasinWaterMaterial(),
    shaded = createBasinWaterMaterial({ skyShare: 0.25 }),
    enclosed = createBasinWaterMaterial({ skyShare: 0 }),
    shader = compile(shaded);
  assert.doesNotMatch(compile(open).fragmentShader, /uBasinSky/);
  assert.notEqual(shaded.customProgramCacheKey(), open.customProgramCacheKey());
  assert.equal(enclosed.customProgramCacheKey(), shaded.customProgramCacheKey());
  assert.equal(shader.uniforms.uBasinSky.value, 0.25);
  assert.equal(compile(enclosed).uniforms.uBasinSky.value, 0);
  assert.match(shader.fragmentShader, /uBasinSky\) \* reflectedLight\.indirectSpecular/);
  assert.match(shader.fragmentShader, /basinGlance/);
  for (const material of [open, shaded, enclosed]) material.dispose();
});

test('each curved coping stone has one joint down each mitre and the water and jet meet below its lip', () => {
  const points = roundOutline(0, 0, 2.3),
    { area, water, jets } = basinArea({
      points,
      y: 0,
      rise: 0.25,
      depth: 0.45,
      full: 0.62,
      rim: { width: 0.2, seed: COPING, nose: 0.009 },
      jets: [{ x: 0, z: 0 }],
    }),
    { edge } = area,
    beams = beamsAlong({ line: area.points, closed: true, width: edge.width, beyond: () => area, levels: () => [area.y, edge.rise] }),
    faces = new CityFaces().use(SURFACE[edge.surface], [0.2, 0.2, 0.2], edge.wear, edge.seed);
  assert.equal(beams.length, points.length);
  assert.equal(edge.nose, 0.009);
  assert.equal(edge.seed, COPING);
  assert.ok(water.y < edge.rise && water.y > 0);
  assert.equal(jets[0].y, water.y);
  for (const beam of beams) buildBeam(faces, beam, edge.nose);
  const { along } = faces.parts();
  assert.ok(along.length > 0);
  for (let i = 0; i < along.length; i += 2) assert.ok(Math.abs(along[i] - Math.round(along[i])) < 1e-5);
});
