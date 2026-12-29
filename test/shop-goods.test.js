// Wares for windows and screens: each stands on the ground, about a metre high, whole and of its own colours.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { SHOP_GOODS, shopGood } from '../geometry/props/shop-goods.js';
import { screenGood } from '../rendering/props/screen-goods.js';

const KINDS = Object.keys(SHOP_GOODS);

test('each ware stands on the ground at the middle, no larger than its picture', () => {
  for (const kind of KINDS) {
    const geometry = shopGood(kind),
      { position, normal, color, shine } = geometry.attributes;
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox;
    assert.ok(min.y > -0.01 && max.y <= 1.05 && max.y > 0.5, `${kind} is ${min.y} to ${max.y} high`);
    assert.ok(max.x - min.x < 1.2 && Math.abs(max.x + min.x) < 0.15, `${kind} is ${min.x} to ${max.x} wide`);
    for (const { array, count } of [position, normal, color, shine]) {
      assert.equal(count, position.count);
      assert.ok(array.every(Number.isFinite), `${kind} has a corner that is no number`);
    }
    assert.ok(position.count < 45000, `${kind} has ${position.count} corners`);
  }
});

test('a ware takes the colours it is told, and one that is not there is refused', () => {
  const colours = { colour: 0x2040ff, second: 0x20ff40 },
    { array } = shopGood('scent', colours).attributes.color,
    has = hex => {
      const { r, g, b } = new THREE.Color(hex);
      return array.some((_, i) => i % 3 === 0 && Math.hypot(array[i] - r, array[i + 1] - g, array[i + 2] - b) < 1e-5);
    };
  assert.ok(has(colours.colour) && has(colours.second));
  assert.throws(() => shopGood('dragon'), /There is no ware of the kind 'dragon'/);
});

test('before a camera it swings to and fro, or goes round', () => {
  const swinging = screenGood('ring', { turned: 0.2, swings: 0.5 }),
    round = screenGood('burger', { swings: 0 }),
    turns = [];
  for (let seconds = 0; seconds < 30; seconds++) {
    swinging.update(seconds);
    turns.push(swinging.object.rotation.y);
  }
  assert.ok(Math.min(...turns) >= -0.3 && Math.max(...turns) <= 0.7 && Math.max(...turns) - Math.min(...turns) > 0.8);
  round.update(20);
  assert.ok(round.object.rotation.y > Math.PI);
  assert.equal(swinging.object.material, round.object.material);
});
