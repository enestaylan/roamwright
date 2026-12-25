import assert from 'node:assert/strict';
import test from 'node:test';
import { createMapProjection } from '../math/plane/map-projection.js';

const DEGREE = Math.PI / 180;

// The length of the shortest way between two places on the ellipsoid, by Vincenty's sums: worked out quite apart from the sheet.
function wayBetween([longitudeA, latitudeA], [longitudeB, latitudeB]) {
  const a = 6378137,
    f = 1 / 298.257223563,
    b = a * (1 - f),
    U1 = Math.atan((1 - f) * Math.tan(latitudeA * DEGREE)),
    U2 = Math.atan((1 - f) * Math.tan(latitudeB * DEGREE)),
    L = (longitudeB - longitudeA) * DEGREE;
  let turn = L,
    sinS,
    cosS,
    S,
    cos2A,
    cosM;
  for (let i = 0; i < 100; i++) {
    sinS = Math.hypot(Math.cos(U2) * Math.sin(turn), Math.cos(U1) * Math.sin(U2) - Math.sin(U1) * Math.cos(U2) * Math.cos(turn));
    cosS = Math.sin(U1) * Math.sin(U2) + Math.cos(U1) * Math.cos(U2) * Math.cos(turn);
    S = Math.atan2(sinS, cosS);
    const sinA = (Math.cos(U1) * Math.cos(U2) * Math.sin(turn)) / sinS;
    cos2A = 1 - sinA * sinA;
    cosM = cosS - (2 * Math.sin(U1) * Math.sin(U2)) / cos2A;
    const C = (f / 16) * cos2A * (4 + f * (4 - 3 * cos2A));
    turn = L + (1 - C) * f * sinA * (S + C * sinS * (cosM + C * cosS * (2 * cosM * cosM - 1)));
  }
  const u2 = (cos2A * (a * a - b * b)) / (b * b),
    A = 1 + (u2 / 16384) * (4096 + u2 * (-768 + u2 * (320 - 175 * u2))),
    B = (u2 / 1024) * (256 + u2 * (-128 + u2 * (74 - 47 * u2))),
    d = B * sinS * (cosM + (B / 4) * cosS * (2 * cosM * cosM - 1));
  return b * A * (S - d);
}

test('metres on the sheet are metres on the globe, to the error written down', () => {
  for (const latitude of [-41, 0.5, 52, 71]) {
    const sheet = createMapProjection({ longitude: 23, latitude });
    for (const [east, north] of [
      [0.02, 0.01],
      [-0.1, 0.05],
      [0.3, -0.2],
    ]) {
      const place = [23 + east, latitude + north],
        [x, z] = sheet.toWorld(...place),
        way = wayBetween([23, latitude], place),
        off = Math.hypot(x, z) - way,
        allowed = way * (sheet.stretchAt(x) - 1);
      assert.ok(off > -1e-3 && off < allowed + 1e-3, `${Math.round(way)} m at ${latitude} degrees is ${off.toFixed(4)} m off`);
      assert.ok(Math.sign(x) === Math.sign(east) && Math.sign(z) === -Math.sign(north), 'X runs east and Z south');
    }
  }
});

test('there and back again is the same place, over the date line too', () => {
  for (const [longitude, latitude] of [
    [23, 52],
    [-179.9, -17],
  ]) {
    const sheet = createMapProjection({ longitude, latitude });
    for (const [x, z] of [
      [0, 0],
      [8000, -3000],
      [-90000, 60000],
    ]) {
      const again = sheet.toWorld(...sheet.toGlobe(x, z));
      assert.ok(Math.hypot(again[0] - x, again[1] - z) < 1e-3);
    }
  }
  const [longitude] = createMapProjection({ longitude: -179.99, latitude: 0 }).toGlobe(-5000, 0);
  assert.ok(longitude > 179.9);
  assert.throws(() => createMapProjection({ longitude: 0, latitude: 90 }), /between -85 and 85/);
});
