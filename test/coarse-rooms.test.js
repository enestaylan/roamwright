// The things of a wide room in two forms: the same things in the same places, cut into pieces, the coarse form shown from some metres on.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';

import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { fitRoom } from '../geometry/premises/room-fittings.js';
import { createFineAndCoarse } from '../rendering/batches/near-and-far.js';
import { drawCell } from '../rendering/premises/drawn-cell.js';

const hallOf = (more, wide = 30, deep = 14) => ({
    name: 'House of one room',
    outline: [[0, 0], [0, deep], [wide, deep], [wide, 0]], // prettier-ignore
    storeys: [{ height: 3.6, rooms: { name: 'hall', doors: [{ at: [wide / 2, deep], wide: 1.8 }], ...more } }],
  }),
  USES = { refectory: { use: 'refectory' }, classroom: { use: 'classroom' }, rows: { hall: { seats: 80, yaw: 0 } } },
  drawn = builders => Object.values(builders).reduce((sum, builder) => sum + builder.drawn, 0),
  boxOf = builders => {
    const box = new THREE.Box3();
    for (const { positions, count } of Object.values(builders))
      for (let i = 0; i < count; i += 3) box.expandByPoint(new THREE.Vector3(positions[i], positions[i + 1], positions[i + 2]));
    return box;
  };

test('a second, coarse form has the same things in the same places, and leaves the first as it was', () => {
  for (const [name, more] of Object.entries(USES)) {
    const building = readBuilding(hallOf(more)),
      [room] = building.rooms,
      within = buildCell(building, building.cells[0]).floors.get(room.id),
      alone = fitRoom(building, room, within),
      both = fitRoom(building, room, within, { coarse: 1 });
    assert.equal(alone.fits[0].coarse, null);
    assert.equal(drawn(both.fits[0].builders), drawn(alone.fits[0].builders), name);
    assert.deepEqual([both.solids, both.seats], [alone.solids, alone.seats], name);
    assert.ok(drawn(both.fits[0].coarse) < drawn(both.fits[0].builders) * 0.75, `${name}: the coarse form saves little`);
    const [fine, coarse] = [boxOf(both.fits[0].builders), boxOf(both.fits[0].coarse)];
    for (const end of ['min', 'max']) assert.ok(fine[end].distanceTo(coarse[end]) < 0.15, `${name}: the two forms reach otherwise`);
  }
});

test('a piece is shown in the form of its distance, and in both only across the band', () => {
  const box = new THREE.BoxGeometry(2, 1, 2),
    own = new THREE.MeshStandardMaterial(),
    [fine, coarse] = [new THREE.Mesh(box, own), new THREE.Mesh(box, own)],
    handing = createFineAndCoarse({ reach: 10, band: 2 }),
    seen = x => {
      handing.show(new THREE.Vector3(x, 0, 0));
      return [fine.visible, coarse.visible, fine.material === own, coarse.material === own];
    };
  handing.add(fine);
  handing.add(coarse, true);
  assert.deepEqual(seen(3), [true, false, true, true]);
  assert.deepEqual(seen(10).slice(0, 2), [true, true]);
  assert.deepEqual(seen(10).slice(2), [false, false]);
  assert.deepEqual(seen(20), [false, true, true, true]);
});

test('a wide room is drawn with fewer triangles than it has, a small one and one told to stay fine whole', async () => {
  const building = readBuilding(hallOf(USES.classroom, 11, 6)),
    material = new THREE.MeshStandardMaterial(),
    materials = new Proxy({}, { get: () => material }),
    shown = async (coarse, x = 0.5) => {
      const cell = drawCell({ building, cell: building.cells[0], materials, coarse, yieldFrame: async () => {} });
      await cell.ready;
      cell.look(new THREE.Vector3(x, 1.7, 3));
      let triangles = 0;
      cell.group.traverseVisible(({ isMesh, geometry }) => {
        if (isMesh) triangles += Math.min(geometry.drawRange.count, geometry.index?.count ?? geometry.attributes.position.count) / 3;
      });
      cell.dispose();
      return triangles;
    },
    whole = await shown(undefined);
  assert.equal(await shown({ from: 14, over: 1000 }), whole);
  assert.equal(await shown({ from: 0, over: 30 }), whole);
  const across = await shown({ from: 14, over: 30 }, 40);
  assert.ok(across < whole * 0.75, `${across} of ${whole} triangles`);
  assert.equal(await shown({ from: 14, over: 30 }), whole); // near by, the fine form and nothing of the other
});
