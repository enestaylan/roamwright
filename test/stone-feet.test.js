import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, InstancedMesh, Matrix4, MeshStandardMaterial } from 'three';
import { STONE_FEET, STONE_GATHERING, gatherAtStones, strewStoneFeet } from '../geometry/stones/stone-feet.js';
import { wornStone } from '../geometry/land/worn-stone.js';
import { mulberry32 } from '../math/numbers/random.js';

const slope = x => x * 0.3; // rises to the east
const stoneAt = (sizes, material = new MeshStandardMaterial()) => {
  const mesh = new InstancedMesh(wornStone(1, 3, { square: 2.6, long: 1, high: 0.7, deep: 0.8, wander: 0.1 }), material, sizes.length),
    group = new Group().add(mesh);
  sizes.forEach((s, i) => mesh.setMatrixAt(i, new Matrix4().makeScale(s, s, s).setPosition(i * 40, slope(i * 40), 0)));
  return group;
};
const places = mesh => Array.from({ length: mesh.count }, (_, i) => mesh.instanceMatrix.array.slice(i * 16, i * 16 + 16));

test('chips lie about the great stones alone, on the ground, the most of them downhill', () => {
  const group = stoneAt([4, 0.5, 3]),
    [chips, ...others] = strewStoneFeet(group, slope);
  assert.equal(others.length, 0);
  assert.equal(chips.parent, group);
  let down = 0;
  for (const m of places(chips)) {
    const [x, y, z] = m.slice(12, 15),
      size = Math.hypot(m[0], m[1], m[2]),
      near = [0, 80].map(at => Math.hypot(x - at, z));
    assert.ok(Math.min(...near) < 4 * STONE_FEET.reach[1], `a chip by no great stone, at ${x}`);
    assert.ok(Math.abs(y - slope(x)) < size * 0.5, 'a chip off the ground');
    if (x < (near[0] < near[1] ? 0 : 80)) down++;
  }
  assert.ok(down > chips.count / 2, `${down} of ${chips.count} downhill`);
});

test('no chips without great stones, none on a wall, and no more than are asked for', () => {
  assert.equal(strewStoneFeet(stoneAt([0.4, 0.6]), slope).length, 0);
  assert.equal(strewStoneFeet(stoneAt([4]), x => x * 3).length, 0);
  const [few] = strewStoneFeet(stoneAt(Array(60).fill(4)), slope, { most: 60 });
  assert.ok(few.count < 100, `${few.count} chips`);
});

test('a planned stone has its chips downhill and its tufts close against it, a small one neither', () => {
  const chips = [],
    tufts = [];
  gatherAtStones(Array(40).fill([0, 0, 0, 2]), {
    random: mulberry32(5),
    ground: slope,
    chip: (x, z, size, sink) => chips.push([x, z, size, sink]),
    tuft: (x, z) => tufts.push(Math.hypot(x, z)),
  });
  assert.ok(chips.length >= 80 && tufts.length > 10);
  assert.ok(chips.filter(([x]) => x < 0).length > chips.length * 0.55, 'the most of them downhill');
  assert.ok(chips.every(([, , size, sink]) => size < 0.6 && sink <= STONE_GATHERING.sunk));
  assert.ok(tufts.every(out => out <= 2 * STONE_GATHERING.shelter[1]));
  gatherAtStones([[0, 0, 0, 1]], { random: mulberry32(5), ground: slope, chip: assert.fail, tuft: assert.fail });
});
