import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createUnseenMoment } from '../rendering/picture/unseen-moment.js';

test('a fast turn and a cut hide a change; standing, walking and a slow look round do not', () => {
  const camera = new THREE.PerspectiveCamera(),
    isUnseen = createUnseenMoment({ camera });
  let now = 0;
  const frame = (degrees, metres = 0) => {
    camera.rotation.y += (degrees * Math.PI) / 180;
    camera.position.x += metres;
    return isUnseen((now += 16));
  };
  assert.equal(frame(0), false, 'the first frame has nothing before it');
  assert.equal(frame(0), false);
  assert.equal(frame(0, 0.1), false);
  assert.equal(frame(0.2), false);
  assert.equal(frame(1), true);
  assert.equal(frame(0, 40), true, 'a cut');
  now += 5000;
  assert.equal(frame(50), false, 'nobody asked for long: the turn may have been slow');
});
