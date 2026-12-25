import assert from 'node:assert/strict';
import test from 'node:test';
import { Raycaster, Texture, Vector3 } from 'three';
import { paintedPanels } from '../rendering/rooms/painted-panels.js';

const hit = (mesh, from, towards) => {
  mesh.updateMatrixWorld(true);
  return new Raycaster(new Vector3(...from), new Vector3(...towards).normalize()).intersectObject(mesh)[0];
};
const close = (a, b, within = 1e-6) => assert.ok(Math.abs(a - b) < within, `${a} beside ${b}`);

test('a painting lies where it is told, faces the room, and is seen the right way about or turned', () => {
  const panel = { at: [1, 0.5, -2], yaw: 0, wide: 2, high: 1 },
    plain = hit(paintedPanels([panel], { map: new Texture() }), [0.5, 1, 0], [0, 0, -1]),
    turned = hit(paintedPanels([{ ...panel, turned: true, shows: [0, 0.5, 1, 1] }], { map: new Texture() }), [0.5, 1, 0], [0, 0, -1]);
  close(plain.point.z, -2);
  close(plain.uv.x, 0.25);
  close(plain.uv.y, 0.5);
  close(turned.uv.x, 0.75);
  close(turned.uv.y, 0.75);
  assert.equal(hit(paintedPanels([panel], { map: new Texture() }), [1, 1, -4], [0, 0, 1]), undefined, 'nothing from within the wall');
});

test('a bent one follows the round wall it is on', () => {
  const round = 10,
    mesh = paintedPanels([{ at: [0, 0, -round], yaw: 0, wide: 8, high: 2, round }], { map: new Texture() });
  for (const angle of [-0.35, -0.1, 0, 0.2, 0.38]) {
    const { distance, normal } = hit(mesh, [0, 1, 0], [Math.sin(angle), 0, -Math.cos(angle)]);
    close(distance, round, 0.03);
    assert.ok(normal.z > 0.9, 'towards the middle');
  }
});
