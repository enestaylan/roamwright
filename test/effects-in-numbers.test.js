import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, Group, Matrix4, MeshBasicMaterial, Texture, Vector3 } from 'three';
import { createEdgeFall } from '../motion/physics/over-edge.js';
import { createEdgeFlames } from '../rendering/effects/edge-flames.js';
import { createEmptyDark } from '../rendering/effects/empty-dark.js';
import { createHangingStones } from '../rendering/effects/hanging-stones.js';
import { createGlowSprites } from '../rendering/light/glow-sprites.js';
import { shiningStones } from '../rendering/light/shining-stones.js';
import { createInteriorLightUniforms } from '../rendering/light/interior-bake.js';
import { createRoomPaint } from '../rendering/materials/room-paint.js';
import { createLitLake } from '../rendering/water/lit-lake.js';
import { createWaterChop } from '../rendering/water/water-chop.js';

const placeOf = (mesh, i) => {
  const matrix = new Matrix4();
  mesh.getMatrixAt(i, matrix);
  return new Vector3().setFromMatrixPosition(matrix);
};

test('a thing over an edge is still at first, passes the edge when told, and then falls ever faster', () => {
  const fall = createEdgeFall({ reach: 2.9, slides: 3.6 });
  assert.deepEqual(fall.at(0), { out: 0, down: 0, turned: 0 });
  const before = fall.at(3.6);
  assert.ok(Math.abs(before.out - 2.9) < 1e-9 && before.down === 0 && before.turned === 0);
  assert.equal(fall.falls, 4.5);
  let last = fall.at(3.6),
    fell = 0;
  for (let t = 3.8; t < 8; t += 0.2) {
    const now = fall.at(t);
    assert.ok(now.turned > last.turned && now.out > last.out && now.down - last.down >= fell);
    fell = now.down - last.down;
    last = now;
  }
});

test('chopped water runs in at the shore and lies down there', () => {
  const chop = createWaterChop({ count: 30, near: 3, far: 20, half: 10, shore: x => x, seed: 5 }),
    first = placeOf(chop.mesh, 0);
  assert.ok(first.z - first.x >= 3 - 1e-4 && first.z - first.x <= 20 + 1e-4);
  chop.update(0.4);
  const next = placeOf(chop.mesh, 0),
    run = first.z - next.z;
  assert.ok((run > 0.4 && run < 0.7) || run < -16, 'it goes on towards -z, or begins again far out');
  chop.dispose();
});

test('flames stand along their line and sway about it', () => {
  const parent = new Group(),
    material = new MeshBasicMaterial(),
    rim = createEdgeFlames({ line: [[1, 0, 0], [1, 2, 0], [-1, 2, 0]], count: 40, stray: 0, material, parent }); // prettier-ignore
  assert.equal(parent.children[0], rim.mesh);
  for (const t of [0, 0.7]) {
    rim.update(t);
    for (let i = 0; i < 40; i++) {
      const { x, y } = placeOf(rim.mesh, i);
      assert.ok(Math.abs(x - 1) < 0.056 || Math.abs(y - 2) < 1e-6, 'on the jamb or on the head');
    }
  }
  rim.dispose();
  assert.equal(parent.children.length, 0);
});

test('the dark holds its motes where it is told, glows shine as one, and both can be put away', () => {
  const parent = new Group(),
    deep = createEmptyDark({
      reach: 80,
      color: 0x04121e,
      motes: { count: 50, wide: 20, high: [-3, 5], color: 0x68bbca },
      pointScale: { value: 800 },
      parent,
    }),
    at = deep.motes.geometry.attributes.position;
  for (let i = 0; i < 50; i++) assert.ok(Math.hypot(at.getX(i), at.getZ(i)) <= 20.001 && at.getY(i) >= -3 && at.getY(i) <= 5);
  const glow = createGlowSprites({ places: [{ size: 6 }, { x: 1, wide: 2, high: 9 }], map: new Texture(), parent });
  assert.deepEqual(glow.group.children[1].scale.toArray(), [2, 9, 1]);
  glow.shine(0);
  assert.equal(glow.group.visible, false);
  glow.shine(0.5);
  assert.equal(glow.group.children[0].material.opacity, 0.5);
  deep.dispose();
  glow.dispose();
  assert.equal(parent.children.length, 0);
});

test('stones shine at their middle, a lake keeps its measures, and damp paint gives the lamps back', () => {
  const stones = shiningStones([{ x: 1, y: 2, z: 3, wide: 1, high: 2 }], { light: [1, 0, 0], origin: { x: 10, z: 0 } });
  stones.geometry.computeBoundingBox();
  const { min, max } = stones.geometry.boundingBox;
  assert.deepEqual([min.x, max.x, min.y, max.y].map(value => Math.round(value * 1e4) / 1e4), [10.5, 11.5, 2, 4]); // prettier-ignore
  const lake = createLitLake({ wide: 8, long: 4, deep: [0, 0, 0.1], bright: [0, 0.4, 0.4] });
  lake.update(7);
  assert.equal(lake.mesh.material.uniforms.uTime.value, 7);
  const light = createInteriorLightUniforms(),
    shader = () => ({ uniforms: {}, vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '#include <common>\n#include <aomap_fragment>' }), // prettier-ignore
    [dry, damp] = [createRoomPaint(light), createRoomPaint(light, { damp: 0.3 })],
    written = made => {
      const own = shader();
      made.onBeforeCompile(own, null);
      return own.fragmentShader;
    };
  assert.ok(!written(dry).includes('wetAslant') && written(damp).includes('0.300 * (0.03 + wetAslant)'));
  assert.notEqual(dry.customProgramCacheKey(), damp.customProgramCacheKey());
});

test('stones hang about the middle, turn slowly and stay', () => {
  const parent = new Group(),
    rubble = createHangingStones({
      shape: new BoxGeometry(),
      material: new MeshBasicMaterial(),
      count: 20,
      reach: [4, 2, 6],
      bobs: 0.1,
      parent,
    });
  const was = Array.from({ length: 20 }, (_, i) => placeOf(rubble.mesh, i));
  rubble.update(40);
  was.forEach((at, i) => {
    const now = placeOf(rubble.mesh, i);
    assert.ok(Math.abs(at.x) <= 4 && Math.abs(at.y) <= 2.11 && Math.abs(at.z) <= 6);
    assert.ok(now.x === at.x && now.z === at.z && Math.abs(now.y - at.y) <= 0.2);
  });
  rubble.dispose();
  assert.equal(parent.children.length, 0);
});
