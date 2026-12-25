import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { carveFlanks, CARVED_FLANKS } from '../geometry/land/carved-flanks.js';
import { createNoise } from '../math/numbers/noise.js';
import { createHash } from '../math/numbers/random.js';

const width = 193,
  spacing = 8,
  middle = (width - 1) / 2,
  { vnoise } = createNoise(13);
// one smooth cone 420 m high on a plain
const cone = () =>
  Float32Array.from(
    { length: width * width },
    (_, k) => 420 * Math.max(0, 1 - (Math.hypot((k % width) - middle, Math.floor(k / width) - middle) * spacing) / 520),
  );
const carve = (heights, mask, seed = 5) => carveFlanks(heights, width, mask, { spacing, noise: vnoise, hash: createHash(seed) });
const all = new Float32Array(width * width).fill(1);
// how much was cut off the cone all round it, `metres` from its middle
const cutOnRing = (before, after, metres) =>
  Array.from({ length: 360 }, (_, a) => {
    const turn = (a * Math.PI) / 180,
      k = Math.round(middle + (Math.sin(turn) * metres) / spacing) * width + Math.round(middle + (Math.cos(turn) * metres) / spacing);
    return after[k] - before[k];
  });

describe('carveFlanks', () => {
  const before = cone(),
    after = cone(),
    share = carve(after, all);
  it('leaves flat ground as it was, to the bit', () => {
    for (let k = 0; k < after.length; k++) if (share[k] === 0) assert.equal(after[k], before[k]);
    assert.ok(share.some(s => s > 0.9) && share[5 * width + 5] === 0);
  });
  it('keeps a place its mask keeps', () => {
    const mask = all.slice(),
      kept = cone();
    for (let j = 80; j < 90; j++) for (let i = 80; i < 90; i++) mask[j * width + i] = 0;
    carve(kept, mask);
    for (let j = 80; j < 90; j++) for (let i = 80; i < 90; i++) assert.equal(kept[j * width + i], before[j * width + i]);
  });
  it('cuts valleys into a smooth flank, with ridges between them', () => {
    const ring = cutOnRing(before, after, 260),
      mean = ring.reduce((a, b) => a + b, 0) / ring.length;
    let crossings = 0;
    for (let a = 1; a < ring.length; a++) if (ring[a] > mean !== ring[a - 1] > mean) crossings++;
    assert.ok(crossings >= 12, `${crossings}`);
    assert.ok(Math.max(...ring) - Math.min(...ring) > 25);
  });
  it('never cuts deeper than it may', () => {
    for (let k = 0; k < after.length; k++)
      assert.ok(Number.isFinite(after[k]) && before[k] - after[k] <= CARVED_FLANKS.deepest * 1.6 + CARVED_FLANKS.walls.gullied + 60);
  });
  it('leaves no peak standing as a horn over the shoulders cut from under it', () => {
    // a cone with a narrow tower on it, 110 m high and 100 m across
    const towered = cone().map((height, k) => {
      const metres = Math.hypot((k % width) - middle, Math.floor(k / width) - middle) * spacing;
      return height + 110 * Math.max(0, Math.min(1, 1.6 - metres / 50));
    });
    const top = middle * width + middle,
      away = Math.round(64 / spacing),
      stands = ground => ground[top] - [away, -away, away * width, -away * width].map(step => ground[top + step]).sort((a, b) => b - a)[1],
      stood = stands(towered);
    carve(towered, all);
    // it stood steep before the cut, and stands hardly steeper after it: with nothing taken off it would stand 1.3 times as far
    assert.ok(stands(towered) < 1.1 * stood, `${stood} -> ${stands(towered)}`);
  });
  it('leaves a peak its height, and lifts no ground beyond the scree', () => {
    const top = middle * width + middle,
      tip = 40; // metres a tip that stands alone may lose besides, to the weather
    assert.ok(before[top] - after[top] <= CARVED_FLANKS.peaks.loses * before[top] + tip, `${before[top]} -> ${after[top]}`);
    for (let k = 0; k < after.length; k++) assert.ok(after[k] <= before[k] + CARVED_FLANKS.scree.most, `${after[k] - before[k]}`);
  });
  it('rounds the crests: no tip stands as far over the ground round it as without the weather', () => {
    const [away] = CARVED_FLANKS.weathers.at(-1),
      cells = Math.round(away / spacing),
      sharpest = ground => {
        let most = 0;
        for (let j = 40; j < width - 40; j++)
          for (let i = 40; i < width - 40; i++) {
            const k = j * width + i;
            most = Math.max(
              most,
              ground[k] - [cells, -cells, cells * width, -cells * width].reduce((sum, step) => sum + ground[k + step], 0) / 4,
            );
          }
        return most;
      },
      sharp = cone();
    carveFlanks(sharp, width, all, { spacing, noise: vnoise, hash: createHash(5), shape: { weathers: [] } });
    assert.ok(sharpest(after) < 0.8 * sharpest(sharp), `${sharpest(sharp)} -> ${sharpest(after)}`);
  });
  it('leaves no deep hollow without a way out for its water', () => {
    // from the edge of the sheet inwards, the lowest way first: how high water would stand
    const pits = ground => {
      const stands = ground.map((height, k) =>
        k % width === 0 || k % width === width - 1 || k < width || k >= width * (width - 1) ? height : Infinity,
      );
      for (let turn = 0, moved = true; moved && turn < 400; turn++) {
        moved = false;
        for (let k = width + 1; k < width * (width - 1) - 1; k++) {
          if (stands[k] === ground[k] || k % width === 0 || k % width === width - 1) continue;
          let out = Infinity;
          for (const step of [1, -1, width, -width, width + 1, width - 1, -width - 1, 1 - width]) out = Math.min(out, stands[k + step]);
          const level = Math.max(ground[k], out);
          if (level < stands[k]) [stands[k], moved] = [level, true];
        }
      }
      return ground.reduce((most, height, k) => Math.max(most, stands[k] - height), 0);
    };
    const hollow = cone();
    carveFlanks(hollow, width, all, { spacing, noise: vnoise, hash: createHash(5), shape: { drains: 0 } });
    assert.ok(pits(hollow) > 5, `${pits(hollow)}`);
    assert.ok(pits(after) < 5, `${pits(after)}`);
  });
  it('cuts a part of a land as the whole of it is cut', () => {
    // a window that holds the whole cone, from another corner
    const from = 20,
      wide = width - 2 * from,
      row = j => (j + from) * width + from,
      part = new Float32Array(wide * wide);
    for (let j = 0; j < wide; j++) part.set(before.subarray(row(j), row(j) + wide), j * wide);
    carveFlanks(part, wide, new Float32Array(wide * wide).fill(1), {
      spacing,
      origin: [from * spacing, from * spacing],
      noise: vnoise,
      hash: createHash(5),
    });
    for (let j = 40; j < wide - 40; j++) for (let i = 40; i < wide - 40; i++) assert.equal(part[j * wide + i], after[row(j) + i]);
  });
  it('is the same mountain for the same seed, and another for another', () => {
    const again = cone(),
      other = cone();
    carve(again, all);
    carve(other, all, 6);
    assert.deepEqual(again, after);
    assert.notDeepEqual(other, after);
  });
});
