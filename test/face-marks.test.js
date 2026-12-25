import assert from 'node:assert/strict';
import test from 'node:test';
import { MARKS, faceMarks } from '../geometry/people/face-marks.js';

const STRIPE = { colour: [0.1, 0.2, 0.5], at: (x, y) => (Math.abs(y - 40) < 3 ? 1 : 0) }, // a band across the brow, 6 mm wide
  column = ({ data }, channel) => Array.from({ length: MARKS.up }, (_, j) => data[(j * MARKS.across + MARKS.across / 2) * 2 + channel]);

test('a face with neither paint nor scars costs no image', () => {
  assert.equal(faceMarks({}), null);
  assert.equal(faceMarks({ scars: [] }), null);
});

test('a drawn line keeps its breadth and an edge no softer than a millimetre', () => {
  const marks = faceMarks({ paint: STRIPE }),
    paint = column(marks, 0),
    texel = (MARKS.high - MARKS.low) / MARKS.up, // millimetres
    breadth = paint.reduce((sum, p) => sum + p / 255, 0) * texel,
    between = paint.filter(p => p > 0 && p < 255).length * texel;
  assert.ok(Math.abs(breadth - 6) < 1, `${breadth} mm wide`);
  assert.ok(between <= 2, `${between} mm of soft edge on the two sides`);
  assert.deepEqual(marks.colour, STRIPE.colour);
  assert.ok(
    marks.data.every((value, i) => i % 2 === 0 || value === 0),
    'paint leaves the scars alone',
  );
});

test('a scar shows along its line, on the front of the face only', () => {
  const marks = faceMarks({ scars: [[-20, 60, 20, 60, 1.5]] }),
    scar = column(marks, 1),
    at = MARKS.low + ((scar.indexOf(Math.max(...scar)) + 0.5) / MARKS.up) * (MARKS.high - MARKS.low);
  assert.ok(Math.max(...scar) > 200 && Math.abs(at - 60) < 3, `strongest at ${at} mm`);
  for (let j = 0; j < MARKS.up; j++) assert.equal(marks.data[j * MARKS.across * 2 + 1], 0);
});

test('a design ends at the ears, and one that goes around the head covers its back', () => {
  const all = { colour: [0, 0, 0], at: () => 1 },
    middle = (MARKS.up >> 1) * MARKS.across,
    behind = ({ data }) => data[middle * 2],
    before = ({ data }) => data[(middle + MARKS.across / 2) * 2];
  assert.deepEqual(
    [all, { ...all, around: true }].map(paint => [before, behind].map(at => at(faceMarks({ paint })))),
    [
      [255, 0],
      [255, 255],
    ],
  );
});
