/** Edges of suspended ceilings and open galleries, on their own and in a room. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { CityFaces, SURFACE, wallFrame } from '../geometry/builder/city-surface.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildingSolids, ceilingOver } from '../geometry/premises/building-solids.js';
import { trimFascia } from '../geometry/premises/gallery-trim.js';
import { buildRail } from '../geometry/premises/level-faces.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { insidePolygon } from '../math/plane/polygon.js';

const corners = (faces, surface) => {
  const found = [];
  for (let i = 0; i < faces.faces * 4; i++)
    if (faces.kind[i * 4] === surface) found.push(Array.from(faces.position.subarray(i * 3, i * 3 + 3)));
  return found;
};

test('a cornice fits the bay, with square lights, alternating air slots or vents alone', () => {
  for (const [look, count] of [
    [{}, 2],
    [{ every: 2, vents: true }, 5],
    [{ square: 0, vents: true }, 2],
  ]) {
    const faces = new CityFaces();
    faces.place(wallFrame([0, 0], [8, 0], 0).frame);
    trimFascia(faces, [1, 7], [3, 4], look);
    assert.equal(corners(faces, SURFACE.panel).length, 4 * count);
    for (const surface of [SURFACE.paint, SURFACE.metal, SURFACE.panel]) {
      const points = corners(faces, surface);
      assert.ok(points.length);
      for (const [x, y, z] of points) assert.ok(x > 1 && x < 7 && y > 3 && y < 4 && z >= 0 && z <= 0.061);
    }
    const before = faces.faces;
    trimFascia(faces, [1, 1.08], [3, 4], look);
    assert.equal(faces.faces, before);
    assert.throws(() => trimFascia(faces, [1, 7], [3, 4], { every: 0 }), RangeError);
  }
});

test('paired supports stay on the landing under the tube, with the same number of panes as single posts', () => {
  for (const [paired, tube] of [
    [false, false],
    [true, false],
    [true, true],
  ]) {
    const faces = new CityFaces(),
      panes = new CityFaces({ panes: true });
    buildRail(
      faces,
      {
        line: [
          [0, 0],
          [4.2, 0],
        ],
        y: 4,
      },
      { high: 1, colour: 0x666666, hand: 0x727272, glass: true, paired, tube },
      { panes },
    );
    assert.equal(panes.faces, 3);
    const feet = corners(faces, SURFACE.metal).filter(([, y]) => y < 4);
    assert.ok(feet.every(([x, , z]) => x > 0 && x < 4.2 && z < 0));
    assert.equal(feet.length, 4 * (paired ? 2 : 1) * 8 * 2);
    assert.equal(corners(faces, SURFACE.wood).length === 0, tube);
    assert.ok(corners(faces, tube ? SURFACE.metal : SURFACE.wood).some(([, y]) => y > 5.02));
  }
});

test('flat lowered ceilings block flight everywhere except the same holes as in the lining', () => {
  const building = readBuilding({
      name: 'Arcade',
      outline: [
        [0, 0],
        [0, 10],
        [14, 10],
        [14, 0],
      ],
      storeys: [
        {
          height: 4,
          rooms: {
            name: 'hall',
            doors: [{ at: [7, 10], wide: 1.8 }],
            ceiling: { high: 3 },
            columns: { round: true, at: [[1, 1]], surface: 'steel', joints: { every: 1.55, high: 0.02, colour: 0x404040 } },
          },
        },
        {
          height: 4,
          rooms: {
            inset: [
              [4, 2],
              [4, 8],
              [10, 8],
              [10, 2],
            ],
            parts: [
              { name: 'well', over: 'hall', wall: { fascia: {} } },
              { name: 'walk', sides: { well: 'open' }, ceiling: { high: 3.2 }, rooflights: [[2, 5, 1, 1]] },
            ],
          },
        },
      ],
    }),
    solids = buildingSolids(building),
    { faces } = buildCell(building, building.cells[0]);
  for (const [room, lid, hole, solid] of [
    [building.rooms[0], 3, [6, 4], [2, 5]],
    [building.rooms[2], 7.2, [2, 5], [2, 7]],
  ]) {
    const parts = ceilingOver(building, room);
    for (const point of [hole, solid]) {
      assert.equal(
        parts.some(part => insidePolygon(part, ...point)),
        point === solid,
      );
      assert.equal(
        solids.some(({ points, y0, y1 }) => y0 <= lid + 0.01 && y1 > lid && insidePolygon(points, ...point)),
        point === solid,
      );
    }
  }
  assert.ok(corners(faces, SURFACE.panel).length >= 4 * 4);
  const levels = new Set(corners(faces, SURFACE.steel).map(([, y]) => Math.round(y * 100)));
  assert.deepEqual(levels, new Set([0, 153, 155, 300]));
});
