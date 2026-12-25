import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { createSceneShots } from '../rendering/camera/scene-shots.js';

test('scripted lenses keep the standing defaults and can frame small players at their height', () => {
  const space = { id: 'plain', ground: () => 2 };
  const camera = new PerspectiveCamera(40, 1.8);
  const shots = createSceneShots({ camera, getSpace: () => space });
  const director = { A: { x: 0, y: 2, z: 0 }, t: 0, p: new Vector3(), l: new Vector3(), rig: camera.clone(), blend: 1 };
  const event = { cam: [[0, 0, 0.1, 2, 0, 0.3, 0]] };
  shots.shoot(director, event, 0);
  assert.equal(camera.position.y, 3.45);
  assert.equal(director.l.y, 2.9);
  shots.shoot(director, { ...event, lensFloor: 0.25, aimFloor: 0.35 }, 0);
  assert.equal(camera.position.y, 2.25);
  assert.equal(director.l.y, 2.35);
  space.lowLens = true;
  shots.shoot(director, event, 0);
  assert.ok(camera.position.y < 2.25);
  assert.equal(director.l.y, 2.3);
});

test('deliberate low camera rows lower the default lens and aim floors to 0.4 m without leaking across cuts', () => {
  const space = { id: 'plain', ground: () => 2 };
  const camera = new PerspectiveCamera(40, 1.8);
  const shots = createSceneShots({ camera, getSpace: () => space });
  const director = { A: { x: 0, y: 2, z: 0 }, t: 0, p: new Vector3(), l: new Vector3(), rig: camera.clone(), blend: 1 };
  const event = {
    cam: [
      [0, 0, 0.9, 2, 0, 0.5, 0, 1, 0, 'low'],
      [2, 0, 0.1, 2, 0, 0.2, 0, 1, 0, 'low'],
      [4, 0, 0.9, 2, 0, 0.5, 0, 1],
    ],
  };
  director.t = 0;
  shots.shoot(director, event, 0);
  assert.ok(Math.abs(camera.position.y - (2 + 0.9 + Math.sin(1) * 0.1)) < 1e-6);
  assert.equal(director.l.y, 2.5);

  // Even marked low, an eye near or under ground still clamps to ground + 0.4 m.
  director.t = 2;
  shots.shoot(director, event, 0);
  assert.equal(camera.position.y, 2.4);
  assert.equal(director.l.y, 2.4);

  // After a hard cut to an unmarked row, standing defaults (1.45 m / 0.9 m) apply again.
  director.t = 4;
  shots.shoot(director, event, 0);
  assert.equal(camera.position.y, 3.45);
  assert.equal(director.l.y, 2.9);
});
