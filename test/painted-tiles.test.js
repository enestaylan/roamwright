import assert from 'node:assert/strict';
import test from 'node:test';
import { createFriezeFigures, createNoise, createOutlinedPainting, glazedTiles } from '../index.js';
import { createHash } from 'roamwright/math/numbers/random.js';

const INK = [1, 2, 3],
  RED = [200, 10, 10],
  at = ({ width, pixels }, x, y) => [...pixels.subarray((y * width + x) * 3, (y * width + x) * 3 + 3)];

test('a shape has its colour within, its outline round it, and leaves the rest alone', () => {
  const sheet = createOutlinedPainting({ width: 64, height: 64, line: 3, ink: INK });
  sheet.ellipse(32, 32, 12, 8, { colour: RED });
  assert.deepEqual(at(sheet, 32, 32), RED);
  assert.deepEqual(at(sheet, 32, 41), INK);
  assert.deepEqual(at(sheet, 32, 50), [0, 0, 0]);
  sheet.ellipse(10, 10, 5, 5, { colour: RED, line: 0 });
  assert.deepEqual(at(sheet, 10, 17), [0, 0, 0], 'no outline when asked for none');
});

test('a polygon is the same whichever way its corners run', () => {
  const paint = corners => {
    const sheet = createOutlinedPainting({ width: 40, height: 40 });
    sheet.polygon(corners, { colour: RED });
    return sheet.pixels;
  };
  assert.deepEqual(paint([5, 5, 30, 8, 20, 30]), paint([20, 30, 30, 8, 5, 5]));
});

test('nothing painted in a band leaves it', () => {
  const sheet = createOutlinedPainting({ width: 32, height: 96 });
  sheet.band(32, 32, () => [9, 9, 9]);
  sheet.limb([16, -20, 6], [16, 60, 6], { colour: RED });
  assert.deepEqual(at(sheet, 16, 31), [0, 0, 0]);
  assert.deepEqual(at(sheet, 16, 32), RED);
  assert.deepEqual(at(sheet, 16, 63), RED);
  assert.deepEqual(at(sheet, 16, 64), [0, 0, 0]);
});

test("a frieze's figures stand on their line in the colours given", () => {
  const FOOT = 230,
    skin = [90, 200, 90];
  for (const name of ['soldier', 'horse', 'rider', 'bearer', 'ruler', 'attendant', 'galley']) {
    const sheet = createOutlinedPainting({ width: 320, height: 256 }),
      figures = createFriezeFigures(sheet, { skin });
    figures[name](150, FOOT);
    let lowest = 0,
      ofSkin = 0;
    for (let y = 0; y < 256; y++)
      for (let x = 0; x < 320; x++) {
        const colour = at(sheet, x, y);
        if (colour.some(Boolean)) lowest = y;
        if (colour.every((value, channel) => value === skin[channel])) ofSkin++;
      }
    assert.ok(Math.abs(lowest - FOOT) < 9, `${name} stands at ${lowest}`);
    assert.equal(ofSkin > 0, !['horse', 'galley'].includes(name), name);
  }
});

test('a border runs the whole sheet in squares of the size asked', () => {
  const sheet = createOutlinedPainting({ width: 96, height: 48 }),
    figures = createFriezeFigures(sheet);
  figures.chevrons(24, [7, 7, 7], 48);
  assert.deepEqual(at(sheet, 0, 0), at(sheet, 48, 0));
  assert.deepEqual(at(sheet, 24, 30), at(sheet, 72, 30));
});

test('tiles have their joints where their size puts them, and wear as much as asked', () => {
  const size = 160,
    noise = createNoise(5),
    hash = createHash(5),
    grout = [0, 0, 255],
    clay = [0, 255, 0],
    picture = { width: size, pixels: new Uint8ClampedArray(size * size * 3).fill(200) };
  const count = options => {
    const fill = glazedTiles(picture, { noise, hash, tile: 20, grout, clay, ...options }),
      out = [0, 0, 0],
      seen = { grout: 0, clay: 0 };
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        fill((x + 0.5) / size, (y + 0.5) / size, out);
        if (out[2] > 0 && out[0] === 0) {
          seen.grout++;
          assert.ok(x % 20 === 0 || x % 20 === 19 || y % 20 === 0 || y % 20 === 19);
        } else if (out[1] > 0 && out[0] === 0) seen.clay++;
      }
    return seen;
  };
  const whole = count({ wear: 0 }),
    broken = count({ wear: 20 });
  assert.equal(whole.grout, size * size - 64 * 18 * 18);
  assert.equal(whole.clay, 0);
  assert.ok(broken.clay > 200);
});
