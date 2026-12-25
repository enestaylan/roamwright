'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { faceLight, unread } = require('./face-light.cjs');

test('a face is unread when it is dark, or dim and like its ground', () => {
  assert.equal(unread({ face: 20, ground: 90 }), true);
  assert.equal(unread({ face: 50, ground: 52 }), true);
  assert.equal(unread({ face: 50, ground: 20 }), false);
  assert.equal(unread({ face: 120, ground: 121 }), false);
});

test('a film is told by its middle values and its unread faces', () => {
  const moment = (picture, ...faces) => ({ picture, top: picture, day: 0, faces: faces.map(([face, ground]) => ({ face, ground })) }),
    row = faceLight([moment(10, [20, 10]), moment(12, [70, 10], [90, 30]), moment(30)]);
  assert.deepEqual(row, { faces: 3, unread: 1, face: 70, ground: 10, picture: 12, top: 12, day: 0 });
  assert.equal(faceLight([]).face, null);
});
