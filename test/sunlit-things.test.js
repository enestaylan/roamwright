import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, BoxGeometry, BufferAttribute, BufferGeometry, Mesh, Vector3 } from 'three';
import { createSunlitThings, isLitBy } from '../rendering/premises/sunlit-things.js';

const WINDOW = { x: 0, y: 1.6, z: 0, w: 2, h: 1.4, nx: 0, nz: 1 }, // in the north wall, the room to the south of it
  boxAt = (x, y, z, half = 0.4) => new Box3(new Vector3(x - half, y - half, z - half), new Vector3(x + half, y + half, z + half)),
  towards = (x, y, z) => new Vector3(x, y, z).normalize();

test('light by a window falls on what lies in its way, however near or low, and on nothing beside, over or behind it', () => {
  const low = towards(0, 0.3, -1),
    high = towards(0, 2, -1);
  assert.ok(isLitBy(WINDOW, boxAt(0, 0.4, 1), low));
  assert.ok(isLitBy(WINDOW, boxAt(0, 0.4, 4), low));
  assert.ok(!isLitBy(WINDOW, boxAt(0, 0.4, 4), high), 'the sun stands too high to reach so far in');
  assert.ok(!isLitBy(WINDOW, boxAt(5, 0.4, 1), low));
  assert.ok(!isLitBy(WINDOW, boxAt(0, 0.4, 1), towards(0, 0.3, 1)), 'it shines from the other side');
  const roofLight = { x: 0, y: 3, z: 0, w: 1, h: 3, nx: 0, ny: -1, nz: 0 };
  assert.ok(isLitBy(roofLight, boxAt(0.5, 0.4, 0.5), towards(0.1, 1, 0)));
  assert.ok(!isLitBy(roofLight, boxAt(6, 0.4, 0), towards(0.1, 1, 0)));
});

test('no ray that comes in by the window is lost: whatever it meets is held to be lit', () => {
  for (let i = 0; i < 400; i++) {
    const random = k => ((Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1 + 1) % 1, // prettier-ignore
      to = towards(random(1) * 2 - 1, 0.05 + random(2), -0.1 - random(3)),
      enters = new Vector3((random(4) - 0.5) * WINDOW.w, WINDOW.y + (random(5) - 0.5) * WINDOW.h, 0),
      met = enters.addScaledVector(to, -random(6) * 9);
    assert.ok(isLitBy(WINDOW, boxAt(met.x, met.y, met.z, 0.05 + random(7)), to));
  }
});

test('the things of a room throw a shadow as the sun comes round to them', () => {
  const chair = new Mesh(new BoxGeometry(0.5, 0.9, 0.5).translate(0, 0.45, 3)),
    room = createSunlitThings([WINDOW]);
  room.add(chair);
  room.follow(towards(0, 0.4, -1));
  assert.equal(chair.castShadow, true);
  room.follow(towards(0, 3, -1));
  assert.equal(chair.castShadow, false);
});

test('of a mesh that holds many things only the runs the light reaches are drawn into the shadow', () => {
  const chairs = Array.from({ length: 60 }, (_, i) =>
      new BoxGeometry(0.5, 0.9, 0.5, 5, 5, 5).toNonIndexed().translate(0, 0.45, 1 + i * 0.5),
    ),
    each = chairs[0].getAttribute('position').count,
    position = new Float32Array(each * 3 * chairs.length);
  chairs.forEach((chair, i) => position.set(chair.getAttribute('position').array, i * each * 3));
  const mesh = new Mesh(new BufferGeometry().setAttribute('position', new BufferAttribute(position, 3))),
    room = createSunlitThings([WINDOW]),
    drawn = [],
    renderer = { renderBufferDirect: (_camera, _scene, { drawRange }) => drawn.push({ ...drawRange }) };
  room.add(mesh);
  room.follow(towards(0, 1, -1));
  mesh.onBeforeShadow(renderer, mesh, null, null, mesh.geometry, null);
  drawn.push({ ...mesh.geometry.drawRange });
  const count = drawn.reduce((sum, range) => sum + range.count, 0);
  assert.ok(count >= each * 2 && count < each * 14, `${count / each} of 60 chairs`);
  mesh.onAfterShadow();
  assert.equal(mesh.geometry.drawRange.count, Infinity, 'and all of them into the picture');
});
