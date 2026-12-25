import assert from 'node:assert/strict';
import test from 'node:test';
import { createTroddenCover } from 'roamwright/rendering/plants/trodden-cover.js';

// How a cover stands at (x, z) in the picture its shader reads: how far down, and which way it fell.
function readAt({ uniforms }, x, z) {
  const { image } = uniforms.uTrodden.value,
    metres = uniforms.uTroddenAt.value.z,
    cell = value => ((Math.floor((value / metres) * image.width) % image.width) + image.width) % image.width,
    at = (cell(z) * image.width + cell(x)) * 4;
  return { down: image.data[at + 2] / 255, way: [image.data[at] / 127 - 1, image.data[at + 1] / 127 - 1] };
}
const frame = (cover, x, z, dt = 0.016) => {
  cover.wanted();
  cover.begin(x, z, dt);
};

test('everyone who walks leaves a way through the grass, which rises again behind them', () => {
  const cover = createTroddenCover({ rise: 4 });
  frame(cover, 100, 50);
  for (let step = 0; step <= 60; step++) {
    frame(cover, 100, 50, 0.05); // three seconds, and three metres
    for (let walker = 0; walker < 12; walker++) cover.tread(95 + step * 0.05, 40 + walker * 1.5, 0.5);
  }
  for (let walker = 0; walker < 12; walker++) {
    const z = 40 + walker * 1.5,
      under = readAt(cover, 98, z).down,
      behind = readAt(cover, 96.6, z).down,
      older = readAt(cover, 95.6, z).down;
    assert.ok(under > 0.99, 'flat where they stand');
    assert.ok(behind < under && older < behind && older > 0, `it has risen further the longer ago: ${behind}, ${older}`);
    assert.equal(readAt(cover, 96.6, z + 0.75).down, 0, 'and stands between two ways');
  }
  for (let wait = 0; wait < 90; wait++) frame(cover, 100, 50, 0.05);
  assert.ok(!cover.uniforms.uTrodden.value.image.data.some((byte, i) => i % 4 === 2 && byte), 'all stands again');
});

test('grass falls away from who steps on it, and does not turn while they stand there', () => {
  const cover = createTroddenCover();
  frame(cover, -3, -3);
  frame(cover, -3, -3);
  cover.tread(-3, -3, 1);
  const fell = readAt(cover, -2.4, -3).way;
  assert.ok(fell[0] > 0.4 && Math.abs(fell[1]) < 0.3, fell.join());
  for (let k = 0; k < 50; k++) {
    frame(cover, -3, -3);
    cover.tread(-3, -3, 1);
  }
  assert.deepEqual(readAt(cover, -2.4, -3).way, fell);
});

test('the square moves with the eye and brings nothing along; what no plant is drawn for costs nothing', () => {
  const cover = createTroddenCover();
  cover.begin(0, 0, 0.016);
  cover.tread(0, 0, 0.5);
  assert.equal(cover.uniforms.uTrodden.value, null, 'no picture before a plant asks for it');
  frame(cover, 0, 0);
  cover.tread(0, 0, 0.5);
  cover.tread(30, 0, 0.5); // beyond the square, where another place has its cells
  assert.ok(readAt(cover, 0.1, 0.1).down > 0.9);
  assert.equal(readAt(cover, -10, 0).down, 0);
  frame(cover, 40, 0);
  assert.equal(readAt(cover, 40.1, 0.1).down, 0, 'the same cell, of other ground');
  cover.tread(40, 0, 0.5);
  cover.begin(40, 0, 0.016); // nothing was drawn
  assert.equal(cover.uniforms.uTroddenAt.value.w, 0);
  assert.equal(readAt(cover, 40.1, 0.1).down, 0);
});

test('what is trodden is sent to the graphics card: Three takes no range of a picture that runs over the end of a row', () => {
  const cover = createTroddenCover({ metres: 10, cells: 40 });
  cover.wanted();
  cover.begin(0, 0, 0.016);
  const map = cover.uniforms.uTrodden.value,
    before = map.version;
  cover.tread(1, 1, 1);
  assert.ok(map.version > before, 'the picture is sent again');
  for (const { start, count } of map.updateRanges)
    assert.equal(Math.floor(start / 160), Math.floor((start + count - 1) / 160), 'a range lies in one row');
});
