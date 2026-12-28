// Soot on the walls of burned houses.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../math/numbers/random.js';
import { sootOnHouses } from '../rendering/towns/burned-houses.js';

test('soot lies a finger off the walls of a house that is turned, none over its parapet, and fades at its edges', () => {
  const house = { x: 20, y: 3, z: -8, w: 9, d: 6, h: 6, rot: 0.7 },
    { geometry } = sootOnHouses([house], { random: mulberry32(4), noise: () => 0.5 }),
    { position, color } = geometry.attributes;
  assert.ok(position.count > 300);
  assert.equal(color.itemSize, 4);
  let clear = 0;
  for (let i = 0; i < position.count; i++) {
    const [dx, dz] = [position.getX(i) - house.x, position.getZ(i) - house.z],
      u = Math.abs(dx * Math.cos(house.rot) - dz * Math.sin(house.rot)) - house.w / 2,
      v = Math.abs(dx * Math.sin(house.rot) + dz * Math.cos(house.rot)) - house.d / 2,
      y = position.getY(i) - house.y;
    assert.ok(Math.max(u, v) > 0 && Math.max(u, v) < 0.06, `${u} ${v}`);
    assert.ok(y > -0.1 && y <= house.h + 0.001, `${y}`);
    if (color.getW(i) < 0.01) clear++;
  }
  assert.ok(clear > position.count * 0.1);
});
