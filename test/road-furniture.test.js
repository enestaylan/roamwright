// What stands along roads: lamps over the lane, signs with their faces and words, and rows of both set out behind the kerb.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { buildInSquares, furnishWays, joinedWays, solidsOfRows } from '../geometry/towns/furnished-ways.js';
import { ROAD_LAMPS, roadLampLights } from '../geometry/towns/road-lamps.js';
import { ROAD_SIGNS, SIGN_FACES, signFace } from '../geometry/towns/road-signs.js';
import { layWriting, textWidth } from '../geometry/towns/sign-letters.js';
import { buildFitting } from '../geometry/towns/street-fittings.js';
import { lampsOf } from '../rendering/towns/street-light-map.js';

const HERE = { x: 0, y: 0, z: 0, ax: 1, az: 0, pick: 0.4 };
const built = row => {
  const faces = new CityFaces();
  buildFitting(faces, { ...HERE, ...row });
  return faces;
};
const boxOf = faces => {
  const positions = faces.position.slice(0, faces.faces * 12),
    box = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
  positions.forEach((v, i) => {
    const k = (i % 3) * 2;
    [box[k], box[k + 1]] = [Math.min(box[k], v), Math.max(box[k + 1], v)];
  });
  return box;
};

test('a street cabinet and its solid turn together and take the same outside dimensions', () => {
  for (const [wide, deep, high] of [
    [1.24, 0.48, 1.33],
    [0.85, 0.42, 1],
    [1.6, 0.8, 2.1],
  ]) {
    const item = { ...HERE, kind: 'cabinet', ax: 0, az: -1, x: 4, z: -3, y: 1.5 };
    if (high !== 1.33) Object.assign(item, { wide, deep, high });
    const [solid] = solidsOfRows([item], { heightAt: () => 0 });
    const bounds = boxOf(built(item));
    const expected = [4 - deep / 2, 4 + deep / 2, 1.5, 1.5 + high, -3 - wide / 2, -3 + wide / 2];
    assert.ok(bounds.every((v, i) => Math.abs(v - expected[i]) < 1e-6));
    assert.equal(solid.y1, expected[3]);
    assert.deepEqual(solid.points, [
      [expected[0], expected[5]],
      [expected[0], expected[4]],
      [expected[1], expected[4]],
      [expected[1], expected[5]],
    ]);
    const finish = pick => built({ ...item, pick, colour: 0xb9c9dc }).paint;
    assert.deepEqual(finish(0.2), finish(0.9));
    assert.notDeepEqual(finish(0.2), built(item).paint);
  }
});

test('a road lamp is as high as it says, and its light hangs over the road', () => {
  for (const bend of ['neck', 'straight']) {
    const [, , , top, , out] = boxOf(built({ kind: 'roadLamp', up: 7, arm: 2, bend }));
    assert.ok(Math.abs(top - 7) < 0.2, `${bend} ${top}`);
    assert.ok(out > 1.7 && out < 2.6, `${bend} ${out}`);
  }
  const [light] = roadLampLights({ ...HERE, kind: 'roadLamp', up: 7, arm: 2 });
  assert.ok(Math.hypot(light.x, light.y - 7, light.z - 2) < 1e-9);
  assert.equal(roadLampLights({ ...HERE, kind: 'roadLamp', arms: 2 }).length, 2);
  assert.equal(roadLampLights({ ...HERE, kind: 'dishLamp', up: 4 })[0].y, 4);
});

test('every lamp and every face of a sign can be built', () => {
  for (const kind of Object.keys(ROAD_LAMPS)) assert.ok(built({ kind }).faces > 10, kind);
  for (const face of Object.keys(SIGN_FACES)) assert.ok(built({ kind: 'roadSign', face, text: '30' }).faces > 10, face);
  assert.throws(() => built({ kind: 'roadSign', face: 'hmp' }), /It is one of: noParking/);
  assert.ok(built({ kind: 'roadSign', drawing: signFace('stop', { text: 'DUR' }) }).faces > 10);
  assert.ok(built({ kind: 'roadSign', face: ['hump', 'keepRight'] }).faces > built({ kind: 'roadSign', face: 'hump' }).faces);
});

test('a board bears the words it is given', () => {
  const rows = [{ text: 'Kütüphane', arrow: 'left' }, { text: 'Fakülteler', arrow: 'ahead' }]; // prettier-ignore
  const words = {
    wayBoard: [{ rows: [{ ...rows[0], text: 'K' }, rows[1]] }, { rows }],
    wordPanel: [{ lines: [{ text: 'P' }] }, { lines: [{ text: 'Park yapılmaz' }] }],
    lotBoard: [
      { name: 'A', words: [] },
      { name: 'A', over: 'OTOPARK', words: ['LOT'] },
    ],
    streetPlate: [{ text: '1' }, { text: '1609. SOKAK', under: 'MAHALLE' }],
    nameStone: [{ text: 'K' }, { text: 'KÜTÜPHANE' }],
  };
  for (const [kind, [few, many]] of Object.entries(words)) {
    assert.ok(kind in ROAD_SIGNS, kind);
    assert.ok(built({ kind, ...many }).faces > built({ kind, ...few }).faces, kind);
  }
});

test('small letters are written as well as capitals, and narrower', () => {
  const faces = new CityFaces();
  faces.setFrame?.({ x: 0, y: 0, z: 0, ax: 1, az: 0 });
  assert.doesNotThrow(() => layWriting(faces, 'Öğrenci Dekanlığı (14 ve 15.)', { u: 0, v: 0, high: 0.2 }));
  assert.ok(textWidth('library', 0.2) < textWidth('LIBRARY', 0.2));
});

test('things stand behind the kerb on their side, apart, and off what is kept clear', () => {
  const ways = [
      { line: [[0, 0], [200, 0]], width: 7, things: [{ kind: 'roadLamp', every: 25, side: 1, back: 0.5 }, { kind: 'bench', every: 40, side: -1, back: 2 }] }, // prettier-ignore
    ],
    clear = [{ x: 100, z: 4, r: 12 }],
    rows = furnishWays({ ways, clear, seed: 3 }),
    lamps = rows.filter(({ kind }) => kind === 'roadLamp');
  assert.ok(lamps.length >= 5 && lamps.length <= 9, `${lamps.length}`);
  assert.ok(lamps.every(({ z }) => Math.abs(z - 4) < 0.01));
  assert.ok(rows.filter(({ kind }) => kind === 'bench').every(({ z }) => Math.abs(z + 5.5) < 0.01));
  assert.ok(rows.every(({ x, z }) => Math.hypot(x - 100, z - 4) >= 12));
  assert.deepEqual(rows, furnishWays({ ways, clear, seed: 3 }));
  assert.equal(furnishWays({ ways, isFree: () => false }).length, 0);
  // a lamp's arm, along its frame's third axis, goes out over the road
  assert.ok(lamps.every(item => Math.abs(roadLampLights({ ...item, y: 0 })[0].z) < 3.5));
});

test('a way cut by a map is one way again, and one that has other things is not', () => {
  const things = [],
    [a, b, c] = [[[0, 0], [50, 0]], [[50, 0], [90, 0]], [[90, 0], [120, 0]]]; // prettier-ignore
  const joined = joinedWays([{ line: a, width: 6, things }, { line: b, width: 6, things }, { line: c, width: 6, things: [{}] }]); // prettier-ignore
  assert.equal(joined.length, 2);
});

test('rows are built by squares, on the ground', () => {
  const rows = [10, 20, 400].map(x => ({ ...HERE, x, y: undefined, kind: 'postBin' })),
    squares = buildInSquares(rows, { heightAt: () => 5, square: 100 });
  assert.equal(squares.length, 2);
  assert.ok(squares.every(faces => boxOf(faces)[2] > 4.9));
});

test('lamps set out along a way light the ground, though their rows know no height', () => {
  const rows = furnishWays({ ways: [{ line: [[0, 0], [100, 0]], width: 7, things: [{ kind: 'roadLamp', every: 25, up: 8 }, { kind: 'postBin', every: 30 }] }] }), // prettier-ignore
    lamps = lampsOf(rows);
  assert.ok(lamps.length > 2);
  assert.ok(lamps.every(({ high, z }) => high === 8 && Math.abs(z) < 3.5));
});

test('a shelter and a board on two posts bar the way, a lamp does not', () => {
  const rows = ['stop', 'wayBoard', 'roadLamp'].map((kind, i) => ({ ...HERE, x: i * 20, kind, y: undefined, rows: [{ text: 'A' }] })),
    solids = solidsOfRows(rows, { heightAt: () => 3 });
  assert.equal(solids.length, 2);
  assert.ok(solids.every(({ y0, y1 }) => y0 < 3 && y1 > 4));
  // a shelter's back wall lies behind whoever waits in it
  assert.ok(solids[0].points.every(([, z]) => z < 0));
});
