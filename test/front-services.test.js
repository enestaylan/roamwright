/** Drainpipes, cooling boxes and what stands on the roof of a house of today. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { layAround } from '../geometry/premises/around-house.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { houseServices } from '../geometry/premises/front-services.js';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { roundSlopes } from '../geometry/premises/sloped-roof.js';

const plan = more => ({
    ...{ name: 'house', outline: [[0, 0], [0, 14], [40, 14], [40, 0]] }, // prettier-ignore
    storeys: [3.4, 3.4, 3.4].map((height, i) => ({ height, rooms: { name: `hall${i}`, ...(!i && { doors: [{ at: [9, 0], wide: 2 }] }) } })),
    ...more,
  }),
  told = { pipes: 9, boxes: 1, units: 2, hoods: 3 },
  of = (rows, thing) => rows.filter(row => row.thing === thing);

test('every pipe and box is on the outside of a wall and before no window and no door', () => {
  const building = readBuilding(plan()),
    rows = houseServices(building, told).things;
  assert.ok(of(rows, 'drainpipe').length >= 8 && of(rows, 'coolingBox').length > 10);
  for (const row of [...of(rows, 'drainpipe'), ...of(rows, 'coolingBox')]) {
    const [[x, z, yaw]] = row.places,
      [out, over] = [x + Math.sin(yaw), z + Math.cos(yaw)],
      low = row.y,
      high = row.y + (row.high ?? 0.56);
    assert.ok(out < 0 || out > 40 || over < 0 || over > 14, `${row.thing} at ${x}, ${z} looks into the house`);
    for (const { from, to, holes } of building.fronts) {
      const length = Math.hypot(to[0] - from[0], to[1] - from[1]),
        [ax, az] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length],
        u = (x - from[0]) * ax + (z - from[1]) * az;
      if (Math.abs((x - from[0]) * az - (z - from[1]) * ax) > 0.01) continue;
      assert.ok(!holes.some(hole => u > hole.u0 && u < hole.u1 && high > hole.v0 && low < hole.v1), `${row.thing} before a window`);
    }
  }
});

test('a flat roof has its units well within the edge, a pitched one none, and a wall told bare keeps nothing', () => {
  const rows = houseServices(readBuilding(plan()), told).things;
  assert.deepEqual([of(rows, 'roofUnit')[0].places.length, of(rows, 'ventHood')[0].places.length], [2, 3]);
  for (const [x, z] of of(rows, 'roofUnit')[0].places) assert.ok(x > 2 && x < 38 && z > 2 && z < 12);
  assert.equal(
    of(houseServices(readBuilding(plan({ roof: { kind: 'pitched', slope: 0.3, eave: 0.6 } })), told).things, 'roofUnit').length,
    0,
  );
  const left = houseServices(readBuilding(plan()), { ...told, bare: [[20, 0]] }).things;
  assert.ok(left.filter(row => row.y < 10).every(({ places: [[, z]] }) => z > 0.01));
});

test('under a roof told slope by slope the pipes reach no eave of their own, and every number of them is one', () => {
  const eaves = [[-1, -1], [-1, 15], [41, 15], [41, -1]], // prettier-ignore
    roof = { kind: 'sloped', slopes: roundSlopes({ top: 15, low: 10, eaves }), surface: 'pantiles', colour: 0xb4694a },
    pipes = of(houseServices(readBuilding(plan({ roof })), told).things, 'drainpipe');
  assert.ok(pipes.length);
  for (const { high, reach } of pipes) assert.ok(high > 0 && reach === 0, `${high} high, reaching ${reach}`);
});

test('a house has them by a word of what stands around it, the same each time', () => {
  const building = readBuilding(plan()),
    [one, two] = [0, 1].map(() => layAround(building, { things: [{ thing: 'doormat', places: [[9, -1]] }], services: told }).things);
  assert.deepEqual(one, two);
  assert.ok(one[0].thing === 'doormat' && one.length > 20);
});

test('at each door hang a lamp and a camera, all on the outside, clear of windows and of what is told to hang there', () => {
  const built = (more = {}, beside = []) => {
      const faces = new CityFaces();
      houseServices(readBuilding(plan()), { ...told, networks: false, stairs: 0, lights: 0, aerials: 0, ...more }, beside).build(
        faces,
        new CityFaces(),
      );
      return faces;
    },
    faces = built();
  assert.ok(faces.faces > 60);
  assert.equal(built({ atDoors: false }).faces, 0);
  const named = built({}, [{ thing: 'wallName', places: [[9, 0, 0]] }]);
  assert.ok(named.faces < faces.faces);
  assert.equal(built({}, [{ thing: 'wallName', x: 9, z: 0 }]).faces, named.faces);
  assert.equal(built({}, [{ thing: 'wallName', x: 9, places: [{ z: 0 }] }]).faces, named.faces);
  for (let at = 0; at < faces.faces * 12; at += 3) {
    const [x, y, z] = faces.position.slice(at, at + 3);
    assert.ok(z < 0.04 && z > -0.4 && Math.abs(x - 9) < 3.5, `${x}, ${z} is not at the wall of the door`);
    assert.ok(y > 2.3 || Math.abs(x - 9) > 1.05, `${x}, ${y} is before the door`);
  }
});

test('an alarm sits on the face of the band behind it and stays against the wall on unbanded storeys', () => {
  const alarmFront = storeys => {
    const front = { windows: null, bands: { low: 3.1, high: 4.3, out: 0.08, storeys } },
      rooms = { name: 'hall', doors: [{ at: [9, 0], wide: 1.8, high: 2.4 }] },
      building = readBuilding(plan({ front, storeys: [{ height: 4.6, rooms }] })),
      faces = new CityFaces();
    houseServices(building, { pipes: 0, networks: false, lights: 0, aerials: 0 }).build(faces, new CityFaces());
    const depths = [];
    for (let i = 0; i < faces.faces * 12; i += 3) {
      const [, y, z] = faces.position.slice(i, i + 3);
      if (y > 3.2 && y < 3.8) depths.push(-z);
    }
    return Math.max(...depths);
  };
  assert.ok(Math.abs(alarmFront([1]) - 0.08) < 1e-5);
  assert.ok(Math.abs(alarmFront([0]) - 0.16) < 1e-5);
});

// Measure the built metal against the plane of the wall, in millimetres. Check the width too,
// so a camera which only moves forward at a change of depth fails.
function atDoor({ piers, high = 0.12, storeys, pieces, far = false, beside = [] } = {}) {
  const front = { windows: null, bands: { low: -0.5, high, out: 0.2, storeys, pieces }, piers },
    rooms = { name: 'hall', doors: [{ at: [9, far ? 14 : 0], wide: 2, high: 2.6 }] },
    building = readBuilding(
      plan({
        front,
        storeys: [
          { height: 3.05, rooms },
          { height: 3.4, rooms: { name: 'upper' } },
        ],
      }),
    ),
    faces = new CityFaces(),
    lamp = [],
    camera = [],
    across = [],
    heights = [],
    bounds = values => [Math.min(...values), Math.max(...values)].map(n => Math.round(n * 1000));
  houseServices(building, { pipes: 0, networks: false, lights: 0, aerials: 0, stairs: 0 }, beside).build(faces, new CityFaces());
  for (let i = 0; i < faces.faces * 12; i += 3) {
    const [x, y, z] = faces.position.slice(i, i + 3),
      depth = far ? z - 14 : -z;
    if (y > 2.7 && y < 2.92) lamp.push(depth);
    if (y > 2.92 && y < 3.2) {
      camera.push(depth);
      across.push(x);
      heights.push(y);
    }
  }
  assert.ok(camera.length && lamp.length);
  return { camera: bounds(camera), lamp: bounds(lamp), across: bounds(across), heights: bounds(heights) };
}

test('a camera reaches the face of a floor band and stands wholly to one side of a pier edge', () => {
  const piers = { at: [32.4], width: 0.7, out: 0.24 },
    band = atDoor(),
    pier = atDoor({ piers });
  assert.deepEqual(band.camera, [170, 470]);
  assert.deepEqual(pier.camera, [210, 510]);
  assert.ok(pier.across[0] > 7250, 'the dome crosses the end of the pier');
  assert.deepEqual(band.lamp, [-30, 112], 'the door cuts through the band above the lintel');
  assert.deepEqual(atDoor({ far: true }).camera, band.camera);
  assert.deepEqual(atDoor({ storeys: [0] }).camera, [-30, 270]);
});

test('an inset band ends short of the sloping edge beside a pier', () => {
  const piers = { at: [32.31], width: 0.6, out: 0.24 },
    angled = atDoor({ piers, pieces: { gap: 0.02, slant: 0.12 } });
  assert.deepEqual(angled.camera, [170, 470]);
  assert.ok(angled.across[1] < 7250, 'the case overhangs the bevel');
});

test('a computed edge fits exactly but a real overhang moves the mounting down', () => {
  // The head of the case is at 2.6 + 0.45 + 0.07 and the band ends at 3.05 + 0.07.
  assert.deepEqual(atDoor({ high: 0.07 }).heights, [2978, 3120]);
  const moved = atDoor({ high: 0.069 });
  assert.deepEqual(moved.heights, [2967, 3109]);
  assert.deepEqual(moved.camera, [170, 470]);
});

test('a camera moved off a seam still keeps clear of a sign beside the door', () => {
  const piers = { at: [32.4], width: 0.7, out: 0.24 },
    beside = [{ thing: 'wallName', x: 8.12, z: -0.25 }],
    beyond = atDoor({ piers, beside });
  assert.ok(beyond.across[1] < 7250);
  assert.deepEqual(beyond.camera, [170, 470]);
  // This one clears the place on the wall, but not the front of the band.
  const forward = atDoor({ beside: [{ thing: 'wallName', x: 7.25, z: -1 }] });
  assert.ok(forward.across[0] > 10000);
});

test('a fitting at roof height reserves the same space by row or by place', () => {
  const house = readBuilding(plan()),
    units = beside => of(houseServices(house, told, beside).things, 'roofUnit')[0].places,
    free = units([]),
    [[x, z]] = free,
    held = units([{ thing: 'roofUnit', y: house.top, places: [[x, z]] }]);
  assert.notDeepEqual(held, free);
  assert.deepEqual(units([{ thing: 'roofUnit', places: [{ x, z, y: house.top }] }]), held);
  assert.deepEqual(units([{ thing: 'roofUnit', y: house.top, places: [{ x, z, y: 0 }] }]), free);
});

test('on a flat roof stand the head of the stairs, lights and panels, apart from one another and from the edge', () => {
  const [walls, panes] = [new CityFaces(), new CityFaces()];
  houseServices(readBuilding(plan()), {
    atDoors: false,
    networks: false,
    units: 0,
    hoods: 0,
    stairs: 1,
    lights: 2,
    panels: 2,
    aerials: 1,
  }).build(walls, panes);
  assert.ok(walls.faces > 100 && panes.faces > 0);
  for (let at = 0; at < walls.faces * 12; at += 3) {
    const [x, y, z] = walls.position.slice(at, at + 3);
    assert.ok(x > 0 && x < 40 && z > 0 && z < 14 && y > 10, `${x}, ${y}, ${z}`);
  }
});

test('the whole fitting clears a roof terrace, including its corners and the step before its door', () => {
  const edge = 21.5,
    house = plan(),
    walls = new CityFaces(),
    panes = new CityFaces();
  house.storeys.at(-1).rooms = {
    cut: 'x',
    at: [edge],
    parts: [{ name: 'terrace', sky: true, doors: ['hall'] }, { name: 'hall' }],
  };
  houseServices(readBuilding(house), { atDoors: false, networks: false, units: 0, hoods: 0, lights: 4, aerials: 4 }).build(walls, panes);
  for (const faces of [walls, panes]) {
    assert.ok(faces.faces > 0);
    for (let at = 0; at < faces.faces * 12; at += 3) assert.ok(faces.position[at] > edge, `over the terrace at ${faces.position[at]}`);
  }
});
