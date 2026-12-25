import assert from 'node:assert/strict';
import test from 'node:test';
import { WAVE_TILE, WIND_WAVES, WIND_WAVE_VARIANCE } from '../motion/weather/wind-waves.js';
import { windWavesGlsl } from '../rendering/water/water-waves.js';

test('every wind wave makes whole turns across the tile, so its seams are seamless', () => {
  for (const wave of WIND_WAVES) {
    assert.ok(wave.turns.every(Number.isInteger));
    const frequency = (Math.hypot(...wave.turns) * 2 * Math.PI) / WAVE_TILE;
    assert.ok(Math.abs(frequency - wave.frequency) < 1e-4);
  }
});

test('the spectrum is dense and spread, so no few waves lock into a lattice', () => {
  // about one and a half waves to each doubling of frequency (the nine-wave field had fewer, and crossing in a lattice)
  const span = Math.log2(WIND_WAVES.at(-1).frequency / WIND_WAVES[0].frequency);
  assert.ok((WIND_WAVES.length - 1) / span >= 1.4);
  // neighbours in frequency never run within 30 degrees of one heading (or its opposite)
  for (let i = 1; i < WIND_WAVES.length; i++) {
    const [a, b] = [WIND_WAVES[i - 1].turns, WIND_WAVES[i].turns];
    const cos = Math.abs(a[0] * b[0] + a[1] * b[1]) / (Math.hypot(...a) * Math.hypot(...b));
    assert.ok(cos < Math.cos(Math.PI / 6), `waves ${i - 1} and ${i}`);
  }
  // no frequency ratio among neighbours is a simple fraction (within 1% of p/q, q up to 4)
  for (let i = 1; i < WIND_WAVES.length; i++) {
    const ratio = WIND_WAVES[i].frequency / WIND_WAVES[i - 1].frequency;
    for (let q = 1; q <= 4; q++) assert.ok(Math.abs(ratio * q - Math.round(ratio * q)) > 0.01 * q, `ratio ${ratio}`);
  }
});

test('the summed slope variance keeps the water as rough as before, and each wave drifts by its own share', () => {
  assert.ok(Math.abs(WIND_WAVE_VARIANCE - 0.0187) < 0.0005);
  const drifts = new Set(WIND_WAVES.map(wave => wave.drift.join()));
  assert.equal(drifts.size, WIND_WAVES.length);
});

test('the GLSL wraps every phase within the tile and books each filtered wave into the roughness', () => {
  const glsl = windWavesGlsl();
  assert.match(glsl, /waveP = mod\(p, 2048\.0\)/);
  assert.equal((glsl.match(/fract\(dot\(waveP,/g) || []).length, WIND_WAVES.length);
  assert.equal((glsl.match(/windVar \+= /g) || []).length, WIND_WAVES.length + 1); // and the near waves at once when skipped
  assert.doesNotMatch(glsl, /cos\(dot\(p,/); // no phase in radians of the world's coordinates
});
