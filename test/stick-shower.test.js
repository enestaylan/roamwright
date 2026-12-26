import assert from 'node:assert/strict';
import test from 'node:test';
import { stickShower } from '../geometry/props/stick-shower.js';
import { mulberry32 } from '../math/numbers/random.js';

const GREY = [0.4, 0.4, 0.4],
  RED = [0.6, 0.1, 0.1];

test('a sheet of sticks fills its size and no more, in the colours asked for', () => {
  const asked = [],
    sheet = stickShower(mulberry32(4), {
      count: 60,
      size: [10, 6, 4],
      colour(i) {
        asked.push(i);
        return i % 2 ? GREY : RED;
      },
    });
  sheet.computeBoundingBox();
  const { min, max } = sheet.boundingBox,
    out = 0.31 + 0.12; // a stick's half length and the lump at its end
  assert.ok(min.x > -5 - out && max.x < 5 + out && min.y > -out && max.y < 6 + out && min.z > -2 - out && max.z < 2 + out);
  assert.ok(max.x - min.x > 8 && max.y - min.y > 5);
  assert.deepEqual(asked, [...Array(60).keys()], 'each stick asks for its colour once, in order');
  assert.ok(sheet.attributes.color);
});

test('the same numbers give the same sheet, and more sticks a larger one', () => {
  const sheet = count => stickShower(mulberry32(9), { count, colour: () => GREY });
  assert.deepEqual(sheet(12).attributes.position.array, sheet(12).attributes.position.array);
  const ratio = sheet(24).attributes.position.count / sheet(12).attributes.position.count;
  assert.ok(ratio > 1.9 && ratio < 2.1, `${ratio}`); // the lumps are stones of a family, not all of the same number of faces
});
