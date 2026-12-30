// The trees or walls round a courtyard take away some of the sky mirrored in the water.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Color, ShaderLib } from 'three';
import { CityFaces, COPING, SURFACE } from '../geometry/builder/city-surface.js';
import { beamsAlong, buildBeam } from '../geometry/ground/area-edges.js';
import { basinArea, roundOutline } from '../geometry/ground/basin.js';
import { layGround } from '../geometry/ground/laid-ground.js';
import { createBasinWater, createBasinWaterMaterial } from '../rendering/water/basin-water.js';

test('a garden bank beside a pool leaves the coping at the same height above water all round', () => {
  const pool = basinArea({ points: roundOutline(0, 0, 4), y: 2, rise: 0.4 }),
    ground = layGround({
      heightAt: () => 2,
      rect: { x0: -8, z0: -8, x1: 8, z1: 8 },
      areas: [{ points: roundOutline(4, 0, 2), y: 2.35, surface: 'grass', colour: 0x536340 }, pool.area],
    });
  assert.equal(ground.heightAt(4.1, 0), 2.35);
  for (const x of [-3.8, 3.8]) assert.ok(Math.abs(ground.heightAt(x, 0) - 2.4) < 1e-5);
});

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

test('one sheet has a colour and a clearness of its own, the others those of all', () => {
  const at = x => [[x, 0], [x + 4, 0], [x + 4, 4], [x, 4]], // prettier-ignore
    pond = basinArea({ points: at(0), y: 0, water: { color: 0x1d4b45, clear: 0.25 } }),
    pool = basinArea({ points: at(10), y: 0 }),
    { mesh, dispose } = createBasinWater({ basins: [pond, pool] }),
    hues = mesh.geometry.getAttribute('aHue'),
    { r, g, b } = new Color(0x1d4b45);
  [r, g, b, 0.8].forEach((value, i) => assert.ok(Math.abs(hues.array[i] - value) < 1e-6));
  assert.equal(hues.getW(hues.count - 1), 1);
  dispose();
  const plain = createBasinWater({ basins: [pool] });
  assert.equal(plain.mesh.geometry.getAttribute('aHue'), undefined);
  plain.dispose();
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
    beams = beamsAlong({ line: area.points, closed: true, width: edge.width, beyond: () => area, levels: () => [area.y, edge.y] }),
    faces = new CityFaces().use(SURFACE[edge.surface], [0.2, 0.2, 0.2], edge.wear, edge.seed);
  assert.equal(beams.length, points.length);
  assert.equal(edge.nose, 0.009);
  assert.equal(edge.seed, COPING);
  assert.ok(water.y < edge.y && water.y > 0);
  assert.equal(jets[0].y, water.y);
  for (const beam of beams) buildBeam(faces, beam, edge.nose);
  const { along } = faces.parts();
  assert.ok(along.length > 0);
  for (let i = 0; i < along.length; i += 2) assert.ok(Math.abs(along[i] - Math.round(along[i])) < 1e-5);
});

test('a cut for the ground below a coping stone does not split its joint pattern', () => {
  const line = [
    [0, 0],
    [0, 3],
    [3, 3],
    [3, 0],
  ];
  const beams = beamsAlong({
    line,
    closed: true,
    width: 0.2,
    beyond: () => line,
    levels: () => [0, 0.25],
    bends: () => [1],
  });
  assert.equal(beams.length, 8);
  for (const beam of beams) {
    const faces = new CityFaces().use(SURFACE.granite, [0.2, 0.2, 0.2], 0.4, COPING);
    buildBeam(faces, beam, 0.009, true);
    const { along } = faces.parts();
    const a = beam.starts / 3,
      b = (beam.starts + beam.length) / 3;
    for (let i = 0; i < along.length; i += 2) assert.ok(Math.min(Math.abs(along[i] - a), Math.abs(along[i] - b)) < 1e-5);
  }
});
