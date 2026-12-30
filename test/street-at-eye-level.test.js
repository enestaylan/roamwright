// What a street has underfoot and beside one who walks there: iron and dirt lie where they belong, each thing stands on the ground, and people sit and stand each in their way.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { AVENUE_THINGS, stairHole, stairSolid } from '../geometry/towns/avenue-things.js';
import { placeThings } from '../geometry/towns/quarter-things.js';
import { buildFitting } from '../geometry/towns/street-fittings.js';
import { STREET_IRON, strewIron } from '../geometry/towns/street-iron.js';
import { tableGroups, tableGuests } from '../geometry/towns/table-groups.js';
import { wornStreets } from '../geometry/towns/worn-streets.js';
import { mulberry32 } from '../math/numbers/random.js';
import { insidePolygon } from '../math/plane/polygon.js';
import { addHouses } from '../motion/solids/house-solids.js';
import { createSpaces } from '../motion/solids/spaces.js';
import { rowAlong, seatsOf } from '../motion/towns/place-spots.js';
import { standingParty } from '../motion/towns/standing-parties.js';
import { cityMesh } from '../rendering/towns/city-mesh.js';

const pavement = [[0, 0], [60, 0], [60, 12], [0, 12]], // prettier-ignore
  road = { line: [[-10, 20], [70, 20]], width: 14 }, // prettier-ignore
  isPavement = (x, z) => insidePolygon(pavement, x, z),
  isRoad = (x, z) => z > 12 && z < 27,
  built = row => {
    const faces = new CityFaces(),
      { items } = placeThings([row], { heightAt: () => 0, random: mulberry32(5) });
    buildFitting(faces, items[0]);
    return faces;
  },
  heights = faces => Array.from({ length: faces.faces * 4 }, (_, i) => faces.position[i * 3 + 1]);

test('every thing of an avenue is built, stands on the ground and no higher than a shed', () => {
  for (const kind of [...Object.keys(AVENUE_THINGS), ...Object.keys(STREET_IRON)]) {
    const ys = heights(built({ kind, x: 3, z: 4, yaw: 0.4, colour: 0xc8102e }));
    assert.ok(ys.length > 0, kind);
    assert.ok(ys.every(Number.isFinite), kind);
    assert.ok(Math.max(...ys) < 7, `${kind} ends at ${Math.max(...ys)}`);
    assert.ok(Math.min(...ys) > (kind === 'subwayStair' ? -8 : -0.3), `${kind} begins at ${Math.min(...ys)}`);
  }
});

test('the ground is open just where the stair goes down', () => {
  const [ax, az] = [Math.cos(0.7), -Math.sin(0.7)],
    { points, y, open } = stairHole({ x: 10, z: 5, ax, az, long: 6, wide: 2, down: 3 });
  assert.equal(y, -3);
  assert.equal(open, true);
  assert.ok(insidePolygon(points, 10 + ax * 2.9, 5 + az * 2.9));
  assert.ok(!insidePolygon(points, 10 + ax * 3.1, 5 + az * 3.1));
  assert.ok(!insidePolygon(points, 10 - az * 1.1, 5 + ax * 1.1));
});

test('iron lies whole on its own ground, and none where none is asked for', () => {
  const kerbs = [[[2, 6], [58, 6]]], // prettier-ignore
    iron = strewIron({ kerbs, roads: [road], isPavement, isRoad, every: { grating: 9, roadPlate: 20, cellarDoors: 0 }, seed: 3 }),
    onRoad = ({ kind, isRound }) => kind === 'roadPlate' || kind === 'sprayed' || isRound;
  assert.ok(iron.some(({ kind }) => kind === 'grating') && iron.some(onRoad));
  assert.ok(iron.every(({ kind }) => kind !== 'cellarDoors'));
  for (const row of iron) assert.ok((onRoad(row) ? isRoad : isPavement)(row.x, row.z), JSON.stringify(row));
  assert.deepEqual(iron, strewIron({ kerbs, roads: [road], isPavement, isRoad, every: { grating: 9, roadPlate: 20, cellarDoors: 0 }, seed: 3 })); // prettier-ignore
});

test('silt lies along the side a road runs by and no other', () => {
  const { areas, kerbs, things } = wornStreets({ pavements: [pavement], roads: [road], isPavement, isRoad, seed: 2 });
  assert.ok(areas.length > 0 && things.length > 0 && kerbs.length > 0);
  for (const [x, z] of kerbs.flat()) assert.ok(z > 11 && x > -1 && x < 61, `${x}, ${z}`);
  assert.equal(wornStreets({ pavements: [pavement], roads: [road], isPavement, isRoad, gutter: null }).areas.length, 0);
});

test('those who sit do several things, those of a party do not all look one way', () => {
  const { tables } = tableGroups([{ x: 0, z: 0, wide: 9, deep: 12, count: 20 }]),
    guests = tableGuests(tables, { heightAt: () => 0, taken: 0.8 }),
    bench = seatsOf(rowAlong({ line: [[0, 0], [12, 0]], at: { phone: 1, chat: 1 } }), { taken: 1, seed: 1 }), // prettier-ignore
    random = mulberry32(8),
    crowd = Array.from({ length: 40 }, () => standingParty({ x: 0, z: 0, sight: { x: 0, z: 60, up: 40 } }, { random })),
    turns = crowd.flat().map(({ yaw }) => Math.cos(yaw)); // 1 to the sight, -1 with the back to it
  assert.ok(new Set(guests.map(({ at }) => at)).size > 3);
  assert.ok(tableGuests(tables, { heightAt: () => 0, doing: { read: 1 } }).every(({ at }) => at === 'read'));
  assert.ok(bench.length > 2 && bench.every(({ at }) => at === 'phone' || at === 'chat'));
  assert.ok(new Set(crowd.map(party => party.length)).size > 2);
  assert.ok(turns.filter(turn => turn < 0).length > turns.length * 0.2, 'some have their backs to it');
});

test('whoever looks down a stair to the trains sees steps, tiles and a lamp from wherever they stand, and never the sky', () => {
  for (const shape of [{}, { long: 7.5, wide: 2.4, down: 3.6 }]) {
    const faces = new CityFaces(),
      { long = 6, wide = 1.7 } = shape;
    buildFitting(faces, { kind: 'subwayStair', x: 0, y: 0, z: 0, ax: 1, az: 0, pick: 0.4, ...shape });
    const mesh = cityMesh(faces, new THREE.MeshBasicMaterial()), // it is seen from its front alone, as in a world
      ray = new THREE.Raycaster();
    mesh.updateMatrixWorld();
    for (const eye of [[-5, 1.7, 0], [-3.4, 1.6, 0.4], [-1, 1.9, -2.4], [1, 1.9, 2.4], [5.4, 1.8, 0.3], [-2, 0.4, 0]].map(at => new THREE.Vector3(...at))) // prettier-ignore
      for (let u = -0.48; u < 0.49; u += 0.06)
        for (let out = -0.47; out < 0.48; out += 0.1) {
          const over = new THREE.Vector3(u * long, 0, out * wide);
          ray.set(eye, over.sub(eye).normalize());
          assert.ok(ray.intersectObject(mesh).length, `open to the sky from ${eye.toArray()} through ${u} ${out}`);
        }
  }
});

test('a visitor comes to the railings of a stair to the trains and its mouth, and no further', () => {
  const spaces = createSpaces({ id: 'land', bound: 200, ground: () => 0.15 });
  addHouses(spaces, [stairSolid({ x: 0, y: 0.15, z: 0, ax: 1, az: 0 })]);
  const isShut = (from, to) => spaces.overhead.wall(...from, ...to, 0.15);
  assert.ok(isShut([-4, 0], [-3.2, 0]), 'in at its mouth');
  assert.ok(isShut([0, 2], [0, 1]), 'over its railing');
  assert.ok(!isShut([-4, 0], [-4, 1]), 'past it');
});

test('the speed hump warning is legible only on the approach side of the pole', () => {
  const base = { kind: 'humpSign', x: 0, z: 0, yaw: 0, foot: 1.7, wide: 0.8 },
    bare = built(base),
    signed = built({ ...base, name: 'BUMP' });
  assert.ok(signed.faces > bare.faces + 12);
  const ys = heights(signed);
  assert.ok(Math.abs(Math.min(...ys)) < 0.001);
  assert.ok(Math.max(...ys) > 2.3 && Math.max(...ys) < 2.4);
  for (let i = (bare.faces + 6) * 4; i < signed.faces * 4; i++) {
    assert.ok(signed.position[3 * i + 2] > 0.05);
    assert.ok(signed.normal[4 * i + 2] > 120);
    assert.ok(ys[i] < base.foot && ys[i] > base.foot - 0.24);
  }
});

test('the crossing sign has a folded back, a white rim and a pedestrian above five bars on the approaching face', () => {
  for (const wide of [0.54, 0.66, 0.84]) {
    const foot = 1.7,
      board = built({ kind: 'crossingSign', x: 0, z: 0, yaw: 0, wide, foot }),
      { position, normal, paint } = board.parts();
    let bars = 0,
      head = 0,
      back = 0;
    assert.ok(Math.abs(Math.max(...heights(board)) - foot - wide) < 1e-5);
    assert.ok(Math.abs(Math.min(...heights(board))) < 1e-5);
    for (let i = 0; i < board.faces * 4; i += 4) {
      const [, y, z] = position.subarray(3 * i, 3 * i + 3);
      if (normal[4 * i + 2] < -120 && y >= foot - 1e-5) back++;
      if (z <= 0.052) continue;
      assert.ok(normal[4 * i + 2] > 120);
      if (paint[4 * i] > 16) continue;
      if (y < foot + wide * 0.22) bars++;
      if (y > foot + wide * 0.6) head++;
    }
    assert.equal(bars, 5);
    assert.ok(back > 4 && head >= 8);
  }
});
