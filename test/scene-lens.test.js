import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { createSceneShots } from '../rendering/scene-shots.js';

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
