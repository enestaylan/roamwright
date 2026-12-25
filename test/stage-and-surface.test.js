import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createCameraImpulse } from '../rendering/camera/camera-track.js';
import { createDepthOfField } from '../rendering/picture/dof.js';
import { DEFAULT_GARMENT_KINDS, garmentShader } from '../rendering/materials/garment-material.js';
import { DEFAULT_HAIR_LOOK, hairShader } from '../rendering/materials/hair-strands.js';
import { createStageLights } from '../rendering/camera/stage-lights.js';
import { groundDustGradient, surfaceMicroRoughness } from '../rendering/materials/surface-projection.js';

test('surface micro-roughness and ground dust gradient emit clean GLSL snippets', () => {
  const micro = surfaceMicroRoughness({ height: 'gH', strength: '0.16' });
  const dust = groundDustGradient({ height: 'baseHeight' });
  const warmDust = groundDustGradient({ height: 'baseHeight', dustTint: [0.42, 0.36, 0.28] });
  assert.match(micro, /roughnessFactor = clamp/);
  assert.match(dust, /contactBand/);
  assert.match(dust, /dustBand/);
  assert.match(warmDust, /vec3\(0\.42, 0\.36, 0\.28\)/);
  assert.throws(() => groundDustGradient(), TypeError);
});

test('garmentShader and hairShader accept caller-supplied kinds, wear tints, and hair look', () => {
  const stages = garmentShader({
    scale: 2.2,
    kinds: DEFAULT_GARMENT_KINDS.slice(0, 3),
    wear: { dustTint: [0.35, 0.32, 0.29], spatterTint: [0.12, 0.02, 0.02] },
    leatherKind: -1,
    mailKind: -1,
    plateKind: -1,
  });
  assert.match(stages.declarations, /uniform vec4 uActorWear/);
  assert.match(stages.color, /vec3\(0\.35, 0\.32, 0\.29\)/);
  assert.match(stages.color, /vec3\(0\.12, 0\.02, 0\.02\)/);
  assert.doesNotMatch(stages.color, /kind < 3\.5/);
  assert.match(stages.emissive, /totalEmissiveRadiance/);

  const glossy = hairShader({ rough: 0.35, sheen: [5, 16] });
  assert.match(glossy.sheen, /0\.3500/);
  assert.match(glossy.strands, /smoothstep\(5\.0000, 16\.0000/);
  assert.equal(DEFAULT_HAIR_LOOK.rough, 0.5);
});

test('stage lights cast warm flickering bounce and rim from nearby practical flames', () => {
  const fill = new THREE.SpotLight();
  const rim = new THREE.SpotLight();
  const bounce = new THREE.PointLight();
  const fire = {
    position: new THREE.Vector3(2, 1.4, -1.5),
    intensity: 8,
    on: true,
    color: new THREE.Color(0xff9f4a),
  };
  const rig = createStageLights({ fill, rim, bounce, fire });
  const lens = new THREE.Vector3(0, 1.7, 4);
  const subject = new THREE.Vector3(0, 1.5, 0);
  rig.update(lens, subject, true, 0.05, 1 / 60);
  assert.ok(bounce.intensity > 0.05, 'practical flame beside subject illuminates bounce light');
  assert.ok(rim.color.r > rim.color.b * 0.85, 'nearby practical flame warms the night rim tint');
});

test('camera impulse decays cleanly and depth of field racks smoothly between speakers', () => {
  const impulse = createCameraImpulse();
  const p = new THREE.Vector3(0, 2, 5);
  const l = new THREE.Vector3(0, 1.5, 0);
  impulse.trigger(0.9, 4);
  impulse.apply(1 / 60, p, l);
  assert.notEqual(p.x, 0);
  for (let k = 0; k < 240; k++) impulse.apply(1 / 60, p, l);
  const rest = p.clone();
  impulse.apply(1 / 60, p, l);
  assert.ok(p.distanceTo(rest) < 1e-5);

  const planar = createCameraImpulse({ tremorWeight: 0.6, axisWeights: [1, 0, 0] });
  const p2 = new THREE.Vector3(0, 2, 5);
  const l2 = new THREE.Vector3(0, 1.5, 0);
  planar.setTremor(1);
  planar.apply(1 / 60, p2, l2);
  assert.notEqual(p2.x, 0);
  assert.equal(p2.y, 2);
  assert.equal(p2.z, 5);

  const { dof, focusOn } = createDepthOfField({ rackRate: 6 });
  focusOn(2.4, 10, { snap: true });
  assert.equal(dof.focus, 2.4);
  focusOn(5.0, 11, { dt: 0.05 });
  assert.ok(dof.focus > 2.4 && dof.focus < 5.0, 'focus racks smoothly instead of snapping inside a continuous shot');
});
