/** A roof told slope by slope: its walls end under it, the ceiling follows it, its lantern lets the day in, and whoever flies stands on it. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { buildOutside } from '../geometry/premises/building-outside.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildingSolids } from '../geometry/premises/building-solids.js';
import { layBeams, layBoards } from '../geometry/premises/hung-ceiling.js';
import { dressRoom } from '../geometry/premises/room-dressing.js';
import { ceilingParts, lampPlaces } from '../geometry/premises/room-ceiling.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { createRoomSight } from '../geometry/premises/room-sight.js';
import {
  buildSlopes,
  overSlopes,
  raisedWalls,
  readSlopes,
  roofHeight,
  roundOpening,
  roundSlopes,
} from '../geometry/premises/sloped-roof.js';
import { insidePolygon } from '../math/plane/polygon.js';

const OPENING = [[-1, -1], [-1, 1], [1, 1], [1, -1]], // prettier-ignore
  EAVES = [[-5, -5], [-5, 5], [5, 5], [5, -5]], // prettier-ignore
  planOf = (roof = {}, ceiling = { follows: 'roof', high: 4.4 }) => ({
    name: 'Pavilion',
    outline: [[-4, -4], [-4, 4], [4, 4], [4, -4]],
    storeys: [{ height: 5.2, rooms: { name: 'hall', doors: [{ at: [0, 4] }], ceiling } }],
    roof: { kind: 'sloped', slopes: roundSlopes({ top: 5.5, low: 3, eaves: EAVES, opening: OPENING }), surface: 'pantiles', colour: 0xb4694a, ...roof },
  }), // prettier-ignore
  LANTERN = { outline: OPENING, foot: 5 },
  cornersOf = faces => Array.from({ length: faces.faces * 4 }, (_, i) => [...faces.position.slice(i * 3, i * 3 + 3)]);

test('its slopes rise from the eaves to the opening, flatter where they reach farther', () => {
  const { roof } = readBuilding(planOf());
  assert.ok(roof.slopes.every(({ plane }) => Math.abs(Math.hypot(plane.a, plane.b) - 0.5) < 1e-6));
  assert.equal(roundOpening({ far: 2 }).length, 8);
  assert.ok(Math.abs(roofHeight(roof, 0, 4.99) - 3) < 0.01);
  assert.ok(roofHeight(roof, 0, 2) > 4.4);
  assert.equal(roofHeight(roof, 0, 0.5), null, 'the opening');
  assert.equal(roofHeight(roof, 0, 5.4), null, 'past the eaves');
  assert.equal(roundSlopes({ top: 5, low: 3, eaves: [...EAVES.slice(0, 3), [6, 6], [6, -6]] }).length, 4, 'a step has no slope of its own');
  assert.throws(() => readBuilding(planOf({ slopes: [[[0, 3, 0], [0, 3, 5], [5, 4, 5], [5, 3, 0]]] })), /no plane/); // prettier-ignore
});

test('a slope laid over others takes their place, and the face of the step to them stands before its line', () => {
  const laid = [[2, 5, -3], [2, 4.6, -1], [4, 4.6, -1], [4, 5, -3]], // prettier-ignore
    slopes = overSlopes(roundSlopes({ top: 5.5, low: 3, eaves: EAVES, opening: OPENING }), [laid]),
    roof = readSlopes({ slopes }, 'It'),
    own = readSlopes(planOf().roof, 'It');
  assert.ok(Math.abs(roofHeight(roof, 3, -2) - 4.8) < 1e-6);
  assert.ok(Math.abs(roofHeight(roof, -3, 2) - roofHeight(own, -3, 2)) < 1e-6);
  const over = roof.slopes.filter(({ plan }) => insidePolygon(plan, 3, -2)).length;
  assert.equal(over, 1, 'nothing is left under it');
  const { faces } = buildOutside(readBuilding(planOf({ slopes })));
  assert.ok(
    cornersOf(faces).some(([x, y, z]) => Math.abs(z + 0.97) < 1e-6 && x > 1.9 && x < 4.1 && y < 4.5),
    'a hand before the line, towards the lower slope',
  );
});

test('no wall stands through it, outside or in', () => {
  const building = readBuilding(planOf({ lantern: LANTERN })),
    { faces, painted, lids } = buildOutside(building),
    inside = buildCell(building, building.cells[0]);
  for (const [name, list] of Object.entries({ outside: cornersOf(faces), painted: cornersOf(painted) }))
    for (const [x, y, z] of list) {
      if (Math.max(Math.abs(x), Math.abs(z)) < 1.3) continue; // the lantern
      const over = roofHeight(building.roof, x, z);
      if (over !== null) assert.ok(y < over + 0.12, `${name}: ${x}, ${y}, ${z} under ${over}`);
    }
  for (const [x, y, z] of cornersOf(inside.faces)) {
    if (Math.max(Math.abs(x), Math.abs(z)) < 1.3) continue;
    const over = roofHeight(building.roof, x, z);
    if (over !== null) assert.ok(y < over - building.roof.thick + 0.1, `inside: ${x}, ${y}, ${z} under ${over}`);
  }
  assert.equal(lids.length, 1);
  assert.equal(inside.windows.filter(({ ny }) => ny === -1).length, 1);
  assert.ok(createRoomSight(building).openings.some(({ n, corners }) => n[1] === 1 && corners[0][1] > 5));
});

test('a ceiling follows it only where it is right over the room', () => {
  assert.throws(() => readBuilding({ ...planOf(), roof: { kind: 'flat' } }), /follows the 'roof'/);
  const { rooms } = readBuilding(planOf()),
    [{ lid }] = rooms;
  assert.equal(lid.at(0, 1.2), 4.4, 'level where the roof is higher');
  assert.ok(Math.abs(lid.at(0, 4) - (3.5 - 0.3)) < 0.02);
});

test('a level lamp meets the slope at its low edge and a projector finds its own fixing near the eaves', () => {
  for (const size of [0.24, [1.5, 0.18]]) {
    const building = readBuilding({ ...planOf(), style: { lamps: { every: 2.6, size } } }),
      [room] = building.rooms,
      { lamps, floors } = buildCell(building, building.cells[0]),
      floor = floors.get(room.id),
      places = lampPlaces(room, ceilingParts(building, room, floor));
    assert.ok(places.length > 1 && places.some(({ high }) => high < 4.4));
    for (const [i, { x, z, high, long, wide }] of places.entries()) {
      const corners = [-long / 2, long / 2].flatMap(u => [-wide / 2, wide / 2].map(v => room.lid.at(x + u, z + v)));
      assert.equal(high, Math.min(...corners));
      assert.ok(Math.abs(lamps[i].y - high + 0.3) < 1e-6);
    }
    const [projector] = dressRoom(building, room, floor, {
      frame: { x: 0, z: 0, yaw: 0, deep: 7.4 },
      rules: [{ at: 'ceiling', thing: 'hungProjector', before: 'back', beside: 0.4 }],
    });
    assert.ok(projector && projector.y < 4.4);
    assert.equal(projector.y, room.lid.at(projector.x, projector.z));
  }
});

test('boards cover a ceiling but for their joints and what they leave free', () => {
  const faces = new CityFaces(),
    room = [[0, 0], [0, 3], [4, 3], [4, 0]], // prettier-ignore
    free = [[1, 1], [1, 2], [2, 2], [2, 1]]; // prettier-ignore
  layBoards(faces, [{ piece: room, at: () => 3 }], { wide: 0.28, gap: 0.02, behind: null, leave: [free] });
  const low = cornersOf(faces).filter(([, y]) => y < 2.98);
  assert.ok(low.length > 40);
  assert.ok(low.every(([x, , z]) => !insidePolygon([[1.01, 1.01], [1.01, 1.99], [1.99, 1.99], [1.99, 1.01]], x, z))); // prettier-ignore
  assert.throws(() => layBoards(faces, [], { broad: 1 }), /no word "broad"/);
});

test('a ring of beams meets in mitres', () => {
  const faces = new CityFaces(),
    ring = [[-1, -1], [-1, 1], [1, 1], [1, -1]]; // prettier-ignore
  layBeams(faces, [{ line: ring, closed: true, wide: 0.4, deep: 0.3 }], () => 4);
  const far = Math.max(...cornersOf(faces).map(([x, , z]) => Math.max(Math.abs(x), Math.abs(z))));
  assert.ok(Math.abs(far - 1.2) < 1e-6, `${far}`);
});

test('a lattice beam follows the ceiling and leaves the next solid beam in its own frame', () => {
  const faces = new CityFaces(),
    line = [
      [-3, 0],
      [3, 0],
    ],
    slope = x => 5 + x / 10;
  layBeams(faces, [{ line, lift: 0, deep: 0.8, lattice: { chords: 2, bay: 1, chord: 0.04, lace: 0.02 } }], slope);
  const heights = cornersOf(faces).map(([x, y]) => slope(x) - y);
  assert.ok(heights.some(drop => Math.abs(drop - 0.8) < 0.05));
  assert.ok(heights.some(drop => Math.abs(drop) < 0.05));
  assert.ok(heights.every(drop => drop > -0.06 && drop < 0.87));
  const both = new CityFaces(),
    solid = new CityFaces(),
    beam = { line, wide: 0.4 };
  layBeams(both, [{ line, lattice: { chords: 3 } }, beam], slope);
  layBeams(solid, [beam], slope);
  assert.deepEqual(cornersOf(both).slice(-solid.faces * 4), cornersOf(solid));
});

test('it stops whoever flies and bears whoever lands', () => {
  const solids = buildingSolids(readBuilding(planOf({ lantern: LANTERN }))),
    top = (x, z) => Math.max(...solids.filter(({ points, floor }) => floor && insidePolygon(points, x, z)).map(({ y1 }) => y1));
  assert.ok(Math.abs(top(0, 4.6) - 3.2) < 0.3, `${top(0, 4.6)}`);
  assert.ok(Math.abs(top(0, 2) - 4.5) < 0.3, `${top(0, 2)}`);
  assert.ok(top(0.2, 0.1) > 5);
});

test('slopes that fall inward to a court have walls up to their high eaves, seams of sheet and no parapet', () => {
  const eaves = [[-10.1, -8.1], [-10.1, 8.1], [10.1, 8.1], [10.1, -8.1]], // prettier-ignore
    court = [[-3, -2], [-3, 2], [3, 2], [3, -2]], // prettier-ignore
    slopes = eaves.map(([ax, az], i) => {
      const [[bx, bz], [cx, cz], [dx, dz]] = [eaves[(i + 1) % 4], court[(i + 1) % 4], court[i]];
      return [[ax, 7, az], [bx, 7, bz], [cx, 4.4, cz], [dx, 4.4, dz]]; // prettier-ignore
    }),
    built = seams => {
      const building = readBuilding({
        name: 'Institute',
        outline: [[-10, -8], [-10, 8], [10, 8], [10, -8]], // prettier-ignore
        storeys: [
          {
            height: 4,
            rooms: { cut: 'x', at: [-3, 3], parts: [{ name: 'west', doors: [{ at: [-10, 0] }] }, { cut: 'z', at: [-2, 2], parts: [{ name: 'north', doors: ['west', 'east'] }, { name: 'court', sky: true }, { name: 'south', doors: ['west'] }] }, { name: 'east' }] }, // prettier-ignore
          },
        ],
        roof: { kind: 'sloped', slopes, surface: 'metal', colour: 0x85888a, gutter: null, caps: null, thick: 0.25, seams },
      });
      return { building, ...buildOutside(building) };
    },
    { building, faces } = built(0.5),
    wall = building.fronts.find(({ from, to }) => from[0] === 10 && to[0] === 10);
  assert.ok(Math.abs(raisedWalls(building.roof, wall)[0].high - 6.75) < 0.1);
  // told for the whole front, or for the last storey of it alone, as below a porch that is cut into the house
  const none = { crown: { kind: 'none' } };
  assert.deepEqual(raisedWalls(building.roof, { ...wall, words: none, own: undefined }), []);
  assert.deepEqual(raisedWalls(building.roof, { ...wall, own: [none] }), []);
  assert.equal(raisedWalls(building.roof, { ...wall, own: [none, {}] }).length, 1);
  // the wall is closed from its ceiling to its eaves, also at its corners
  const upper = cornersOf(faces).filter(([x, y]) => Math.abs(x - 10) < 1e-6 && y > 4.01);
  assert.ok(upper.some(([, y, z]) => y > 6.6 && z < -7.9) && upper.some(([, y, z]) => y > 6.6 && z > 7.9));
  assert.ok(
    cornersOf(faces).every(([, y]) => y < 7.1),
    'nothing over its eaves',
  );
  assert.ok(faces.faces > built(undefined).faces.faces + 4 * 20, 'seams');
  const inWay = buildingSolids(building).filter(({ points, floor }) => !floor && points.some(([x]) => x > 9.9));
  assert.ok(Math.max(...inWay.map(({ y1 }) => y1)) > 6.6);
});

test('a slope may be of other stuff than the roof', () => {
  const points = [[-5, 4, -5], [-5, 4, 5], [5, 4, 5], [5, 4, -5]], // prettier-ignore
    coloursOf = slope => {
      const faces = new CityFaces();
      buildSlopes(faces, { ...readSlopes({ slopes: [slope] }, 'A roof'), surface: 'pantiles', colour: 0xb4694a }, []);
      return [...faces.parts().paint.slice(0, 3)];
    };
  assert.notDeepEqual(coloursOf(points), coloursOf({ points, surface: 'felt', colour: 0x222222 }));
  assert.deepEqual(coloursOf(points), coloursOf({ points }));
});
