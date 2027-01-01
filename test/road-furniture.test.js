// What stands along roads: lamps over the lane, signs with their faces and words, and rows of both set out behind the kerb.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CityFaces, SURFACE } from '../geometry/builder/city-surface.js';
import { buildInSquares, furnishWays, joinedWays, solidsOfRows } from '../geometry/towns/furnished-ways.js';
import { wheelchairStrokes } from '../geometry/ground/road-symbols.js';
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

test('twin dishes light both sides of the post along the turned crossbar', () => {
  const item = { ...HERE, kind: 'dishLamp', x: 2, z: 9, up: 3.6, twin: true, arm: 0.75, round: 0.35, ax: 0, az: -1 };
  const bounds = boxOf(built(item));
  for (const [i, light] of lampsOf([item]).entries()) {
    assert.equal(light.x, 2 + (i ? 0.75 : -0.75));
    assert.equal(light.z, 9);
    assert.equal(light.high, 3.6);
    assert.ok(Math.abs(bounds[i] - light.x - (i ? 0.35 : -0.35)) < 1e-5);
  }
  assert.equal(lampsOf([item]).length, 2);
});

test('a street cabinet and its solid turn together and take the same outside dimensions', () => {
  for (const [size, wide, deep, high] of [
    [undefined, 1.26, 0.5, 1.345],
    [[1.14, 0.38, 1.185], 1.24, 0.48, 1.33],
    [[0.75, 0.32, 0.855], 0.85, 0.42, 1],
    [[1.5, 0.7, 1.955], 1.6, 0.8, 2.1],
  ]) {
    const item = { ...HERE, kind: 'cabinet', size, stickers: 0, ax: 0, az: -1, x: 4, z: -3, y: 1.5 };
    const [solid] = solidsOfRows([item], { heightAt: () => 0 });
    const bounds = boxOf(built(item));
    const expected = [4 - deep / 2, 4 + deep / 2, 1.5, 1.5 + high, -3 - wide / 2, -3 + wide / 2];
    assert.ok(bounds.every((v, i) => Math.abs(v - expected[i]) < 1e-6));
    assert.ok(Math.abs(solid.y1 - expected[3]) < 1e-12);
    const corners = [
      [0, 5],
      [1, 5],
      [1, 4],
      [0, 4],
    ];
    assert.equal(solid.points.length, corners.length);
    for (const [i, [x, z]] of corners.entries()) {
      assert.ok(Math.abs(solid.points[i][0] - expected[x]) < 1e-12);
      assert.ok(Math.abs(solid.points[i][1] - expected[z]) < 1e-12);
    }
    const finish = pick => built({ ...item, pick, colour: 0xb9c9dc }).paint;
    assert.deepEqual(finish(0.2), finish(0.9));
    assert.notDeepEqual(finish(0.2), built(item).paint);
  }
});

test('the lenses on a roundabout shine from the three arms of one mast', () => {
  const mast = { ...HERE, kind: 'roadLamp', ax: 0.8, az: 0.6, arm: 1.5, bend: 'straight', arms: 3 },
    faces = built(mast),
    lights = roadLampLights(mast);
  assert.equal(lights.length, 3);
  let n = 0;
  for (let i = 0; i < faces.faces; i++) {
    if (faces.kind[i * 16] !== SURFACE.lamp) continue;
    const { x, y, z } = lights[n],
      after = lights[(n + 1) % lights.length],
      at = i * 12;
    assert.ok(Math.abs(Math.hypot(x - after.x, z - after.z) - mast.arm * Math.sqrt(3)) < 1e-6);
    for (const [axis, expected] of [x, y, z].entries()) {
      const centre = (faces.position[at + axis] + faces.position[at + 9 + axis]) / 2;
      assert.ok(Math.abs(centre - expected) < 0.02);
    }
    n++;
  }
  assert.equal(n, 3);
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

test('the hump sign has a smooth crest and both ends touch its baseline', () => {
  const [base, curve] = SIGN_FACES.hump.layers[1].pieces,
    edge = Math.max(...base.map(([, y]) => y));
  assert.ok(curve.length >= 9);
  for (const point of [curve[0], curve.at(-1)]) assert.ok(Math.abs(edge - point[1]) < 1e-8);
  assert.ok(curve.slice(1, -1).every(([, y]) => y > edge));
  assert.ok(curve.slice(1).every(([x], i) => x < curve[i][0]));
});

test('the cast shaft tapers to its collar and carries the same lights', () => {
  const row = { ...HERE, kind: 'roadLamp', up: 8, arms: 2, arm: 2, concrete: true },
    shaft = built(row),
    width = (low, high) => {
      let radius = 0;
      for (let i = 0; i < shaft.faces * 12; i += 3) {
        const y = shaft.position[i + 1];
        if (y >= low && y <= high) radius = Math.max(radius, Math.hypot(shaft.position[i], shaft.position[i + 2]));
      }
      return radius;
    };
  assert.ok(width(0, 0.01) > 0.15 && width(0, 0.01) < 0.16);
  assert.ok(width(6.74, 6.81) > 0.09 && width(6.74, 6.81) < 0.1);
  assert.deepEqual(roadLampLights(row), roadLampLights({ ...row, concrete: false }));
  assert.ok(Math.abs(boxOf(shaft)[3] - 8) < 0.2);
});

test('a path light shines between its rings, below the cap even on raised ground', () => {
  for (const up of [0.8, 1.05]) {
    const item = { ...HERE, kind: 'bollardLamp', up, y: 2.4, colour: 0x30312e },
      [left, right, foot, cap] = boxOf(built(item)),
      [light] = lampsOf([item]);
    assert.ok(Math.abs(cap - item.y - up) < 1e-5 && Math.abs(foot - item.y) < 1e-5);
    assert.ok(left < -0.08 && right > 0.08);
    assert.ok(Math.abs(light.y - cap + 0.1) < 1e-5 && Math.abs(light.high - up + 0.1) < 1e-5);
  }
});

test('every lamp and every face of a sign can be built', () => {
  for (const kind of Object.keys(ROAD_LAMPS)) assert.ok(built({ kind }).faces > 10, kind);
  for (const face of Object.keys(SIGN_FACES)) assert.ok(built({ kind: 'roadSign', face, text: '30' }).faces > 10, face);
  assert.throws(() => built({ kind: 'roadSign', face: 'hmp' }), /It is one of: noParking/);
  assert.ok(built({ kind: 'roadSign', drawing: signFace('stop', { text: 'DUR' }) }).faces > 10);
  assert.ok(built({ kind: 'roadSign', face: ['hump', 'keepRight'] }).faces > built({ kind: 'roadSign', face: 'hump' }).faces);
});

test('the wheelchair fits inside its square and uses the strokes painted on the bay', () => {
  const { layers } = signFace('wheelchair'),
    ink = layers[1].pieces,
    lines = wheelchairStrokes();
  assert.equal(
    ink.length,
    lines.reduce((n, { points }) => n + points.length - 1, 0),
  );
  assert.ok(ink.at(-1).length >= 12, 'round head');
  for (let i = 1; i < lines[0].points.length - 1; i++) {
    assert.deepEqual(ink[i - 1][1], ink[i][0], 'inner wheel');
    assert.deepEqual(ink[i - 1][2], ink[i][3], 'outer wheel');
  }
  assert.ok(ink.every(piece => piece.flat().every(coord => Math.abs(coord) < layers[0].share * Math.SQRT1_2)));
  const [left, right, foot, cap] = boxOf(built({ kind: 'roadSign', face: 'wheelchair', up: 1.8 }));
  assert.ok(Math.abs(right - left - 0.594) < 0.001);
  assert.ok(foot === 0 && Math.abs(cap - 2.097) < 0.001);
});

test('each sign on a post takes its own arrow, with room for the board around a smaller disc', () => {
  const top = signFace('parking', { plateArrow: 'right' }),
    lower = signFace('noParking', { size: 0.18, panel: { wide: 0.6, colour: 0xe6e6e6 }, plateArrow: 'left' }),
    faces = built({ kind: 'roadSign', drawing: [top, lower], up: 2.5 }),
    tips = [];
  for (let i = 0; i < faces.faces * 12; i += 3) {
    const [x, y, z] = faces.position.slice(i, i + 3);
    // The other end of an arrow has two corners, on either side of its centre line.
    if (Math.abs(z - 0.005) < 0.00001 && Math.abs(Math.abs(x) - 0.15) < 0.0001 && [2.093, 1.283].some(mid => Math.abs(y - mid) < 0.001))
      tips.push([Math.sign(x), Math.round(100 * y)]);
  }
  // Both arrows have a tip at the front. The second starts below the full width of the white panel.
  assert.deepEqual([...new Set(tips.map(([side, cm]) => side * cm))], [209, -128]);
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

test('a raised tablet stays within the footprint and height of its name stone', () => {
  const stone = { kind: 'nameStone', text: 'ARCHIVES', under: 'EAST', wide: 2, high: 1, deep: 0.4 };
  const plain = built(stone),
    framed = built({ ...stone, rim: 0xd6cab4 });
  assert.deepEqual(boxOf(framed), boxOf(plain));
  assert.equal(framed.faces, plain.faces + 5);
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

test('one row of lamps stands on the island that two carriageways share', () => {
  const things = [{ kind: 'roadLamp', every: 30, side: 'median', arms: 2 }],
    ways = [
      { line: [[0, 5], [240, 5]], width: 7, things }, // prettier-ignore
      { line: [[240, -5], [0, -5]], width: 7, things: [...things] }, // prettier-ignore
    ],
    isOnRoad = (x, z) => x >= 0 && x <= 240 && Math.abs(Math.abs(z) - 5) <= 3.5,
    lamps = furnishWays({ ways, isOnRoad, seed: 5 });
  assert.ok(lamps.length >= 6 && lamps.length <= 12, `${lamps.length}`);
  lamps.forEach((a, i) => lamps.slice(i + 1).forEach(b => assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= 18)));
  // whoever wants them closer says so
  const [near] = things.map(thing => ({ ...thing, apart: 0 }));
  assert.ok(furnishWays({ ways: ways.map(way => ({ ...way, things: [near] })), isOnRoad, seed: 5 }).length > lamps.length);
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

test('a bollard keeps its size from the pavement to the top of its solid, except for slim posts', () => {
  const ground = { heightAt: () => 1.25 },
    post = { ...HERE, kind: 'bollard' };
  delete post.y;
  assert.deepEqual(solidsOfRows([post], ground), []);
  assert.deepEqual(built({ kind: 'bollard' }).paint, built({ kind: 'bollard', form: 'post', colour: 0x2b2f31 }).paint);
  assert.throws(() => built({ kind: 'bollard', form: 'unknown' }), /no form/);
  for (const form of ['ball', 'drum', 'dome', 'post']) {
    for (const item of [
      { ...post, form },
      { ...post, form, wide: 0.64, high: 0.28 },
    ]) {
      const [left, right, low, top, back, front] = boxOf(built({ ...item, y: ground.heightAt() }));
      assert.ok(Math.abs(low - 1.25) < 1e-6);
      if (form === 'post' && !item.wide) continue;
      const [solid] = solidsOfRows([item], ground);
      const width = item.wide ?? solid.points[1][0] - solid.points[0][0];
      assert.ok(Math.abs(right - left - width) < 1e-6 && Math.abs(front - back - width) < 1e-6);
      assert.ok(Math.abs(top - solid.y1) < 1e-6);
      if (item.high) assert.ok(Math.abs(top - low - item.high) < 1e-6);
    }
  }
});

test('floodlights share one foot and fan their lenses out from the centre', () => {
  for (const lamps of [1, 2, 3, 4]) {
    const spread = 0.32,
      apart = 0.6,
      faces = built({ kind: 'floodlight', lamps, spread, apart });
    let lenses = 0;
    for (let i = 0; i < faces.faces; i++) {
      const [x, y, z] = faces.position.subarray(i * 12, i * 12 + 3);
      if (y < 0.001) assert.ok(Math.abs(x) < 0.15 && Math.abs(z) < 0.1);
      if (faces.kind[i * 16] !== SURFACE.lamp) continue;
      const angle = (lenses - (lamps - 1) / 2) * spread;
      const dx = faces.position[i * 12 + 3] - x,
        dz = faces.position[i * 12 + 5] - z;
      assert.ok(Math.abs(Math.atan2(-dz, dx) - angle) < 1e-5);
      assert.ok(Math.abs(x - apart * (lenses - (lamps - 1) / 2)) < 0.25);
      lenses++;
    }
    assert.equal(lenses, lamps);
  }
});

test('a thing told its scale keeps its foot and is as much smaller every way', () => {
  const row = { kind: 'postBin', x: 4, z: -3, y: 1.5 },
    [whole, half] = [boxOf(built(row)), boxOf(built({ ...row, scale: 0.5 }))],
    foot = [4, 4, 1.5, 1.5, -3, -3];
  half.forEach((edge, i) => assert.ok(Math.abs(edge - foot[i] - (whole[i] - foot[i]) / 2) < 1e-6));
});
