import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { hullPeriods } from '../motion/ships/hull-hydrostatics.js';
import { createWaterRide } from '../motion/ships/water-ride.js';
import { WATER_GUST_GLSL, WATER_WARP_GLSL, WAVE_TILE, WIND_WAVES, waterGust, waterWarp } from '../motion/weather/wind-waves.js';
import { mooredMatrix } from '../rendering/ships/moored-fleet.js';
import { windWavesGlsl } from '../rendering/water/water-waves.js';

const NUMBER = '(-?[0-9.]+(?:e-?[0-9]+)?)';

// The slope the shader's own text gives the long waves at (x, z), read out of it term by term.
function drawnSlope(x, z, time) {
  const [px, pz] = waterWarp(x, z, time, [0, 0]),
    glsl = windWavesGlsl(),
    drift = [...glsl.matchAll(new RegExp(`sin\\(dot\\(vW\\.xz, vec2\\(${NUMBER}, ${NUMBER}\\)\\) \\+ uTime \\* ${NUMBER}\\)`, 'g'))].map(
      m => Math.sin(x * m[1] + z * m[2] + time * m[3]),
    ),
    term = new RegExp(
      `g \\+= vec2\\(${NUMBER}, ${NUMBER}\\) \\* \\(cos\\(${NUMBER} \\* fract\\(dot\\(waveP, vec2\\(${NUMBER}, ${NUMBER}\\)\\) \\+ uTime \\* ${NUMBER} \\+ dot\\(waveDrift, vec2\\(${NUMBER}, ${NUMBER}\\)\\)\\)\\)`,
      'g',
    ),
    mod = v => v - Math.floor(v / WAVE_TILE) * WAVE_TILE;
  assert.equal(drift.length, 2);
  const slope = [0, 0];
  let read = 0;
  for (const m of glsl.matchAll(term)) {
    const [gx, gz, turn, kx, kz, speed, da, db] = m.slice(1).map(Number);
    if (read++ >= WIND_WAVES.filter(wave => wave.frequency < 3).length) break;
    const wave = Math.cos(turn * (mod(px) * kx + mod(pz) * kz + time * speed + drift[0] * da + drift[1] * db));
    slope[0] += gx * wave;
    slope[1] += gz * wave;
  }
  assert.ok(read > 3);
  return slope.map(v => v * waterGust(px, pz, time));
}

test('a hull is tilted by the very waves the shader draws where she floats', () => {
  const ride = createWaterRide({ roll: 1 }),
    chip = hullPeriods({ length: 0.01 }),
    out = {};
  for (const [x, z, t] of [
    [3, 8, 0],
    [-412.5, 960, 33.4],
    [5210, -7702, 871],
  ]) {
    const [gx, gz] = drawnSlope(x, z, t);
    ride(x, z, t, 0, chip, 1, out); // her bow to -z, her starboard side to +x
    assert.ok(Math.abs(Math.tan(out.pitch) + gz) < 2e-3, `${out.pitch} ${gz}`);
    assert.ok(Math.abs(Math.tan(out.roll) - gx) < 2e-3, `${out.roll} ${gx}`);
    ride(x, z, t, Math.PI / 2, chip, 1, out); // turned to -x
    assert.ok(Math.abs(Math.tan(out.pitch) + gx) < 2e-3);
  }
});

test('the page works the warp and the gusts out as the shader writes them', () => {
  const run = (glsl, name, scope) =>
    new Function(
      'x',
      'z',
      'uTime',
      'p', // prettier-ignore
      `const { sin, cos } = Math, vec2 = (a, b) => [a, b], dot = (a, b) => a[0] * b[0] + a[1] * b[1]; return ${glsl
        .replace(/^.*?=\s*/, '')
        .replace('vW.xz + 1.7 * ', '')
        .replaceAll('vW.', '')};`,
    )(scope.x, scope.z, scope.t, scope.p);
  const [x, z, t] = [-83.2, 541.7, 12.5],
    p = waterWarp(x, z, t, [0, 0]),
    bent = run(WATER_WARP_GLSL, 'p', { x, z, t });
  assert.ok(Math.abs(x + 1.7 * bent[0] - p[0]) < 1e-9 && Math.abs(z + 1.7 * bent[1] - p[1]) < 1e-9);
  const gust = run(WATER_GUST_GLSL, 'gust', { x, z, t, p }),
    share = Math.min(1, Math.max(0, (gust + 0.8) / 1.7));
  assert.ok(Math.abs(0.5 + 0.6 * share * share * (3 - 2 * share) - waterGust(p[0], p[1], t)) < 1e-9);
});

test('a skiff bobs where a great ship lies almost steady, and neither leaves the water', () => {
  const ride = createWaterRide(),
    out = {},
    spread = length => {
      const hull = hullPeriods({ length });
      let lift = 0,
        tilt = 0;
      for (let t = 0; t < 120; t += 0.25) {
        ride(140, -60, t, 0.7, hull, 1, out);
        lift = Math.max(lift, Math.abs(out.heave));
        tilt = Math.max(tilt, Math.abs(out.pitch) + Math.abs(out.roll));
      }
      return { lift, tilt };
    },
    skiff = spread(5),
    ship = spread(36);
  assert.ok(skiff.tilt > 0.06 && skiff.tilt < 0.35, `${skiff.tilt}`);
  assert.ok(skiff.lift > 0.1 && skiff.lift < 0.6, `${skiff.lift}`);
  assert.ok(ship.tilt < skiff.tilt * 0.45 && ship.lift < skiff.lift);
});

test('a moored hull rides the water at her berth, less than one out at her ground', () => {
  const water = createWaterRide(),
    berth = { x: 10, y: 0, z: 20, ry: 0.4, ph: 1, k: 1, len: 8 },
    ground = { x: 10, z: 20, ry: 0.4 },
    matrix = new THREE.Matrix4();
  let held = 0,
    free = 0;
  for (let t = 0; t < 60; t += 0.5) {
    held = Math.max(held, Math.abs(mooredMatrix(matrix, berth, t, 1, berth, water).elements[13]));
    free = Math.max(free, Math.abs(mooredMatrix(matrix, berth, t, 1, ground, water).elements[13]));
  }
  assert.ok(held > 0.01 && free > held * 2);
  assert.equal(mooredMatrix(matrix, berth, 5, 0, berth, water).elements[13], 0, 'far off she is drawn lying still');
});
