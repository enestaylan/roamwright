// An arched way through a wall (geometry/towns/house-kit-courtyard-parts.js, archOpening): between its ring of stones and the wall round it
// there is no hole, and nothing of the wall stands in the way.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCourtyardParts } from '../geometry/towns/house-kit-courtyard-parts.js';
import { plainUnitShapes } from '../geometry/builder/primitives.js';

const RING = 0.26,
  SPRING = 2.6;

// Every box laid, as { u, y, w, h, turn }: turned about the middle of its foot.
function opening(radius, pointed, half, top) {
  const boxes = [],
    put = (builder, shape, color, u, y, out, w, h, d, turn = 0) => boxes.push({ u, y, w, h, turn });
  createCourtyardParts({ U: plainUnitShapes(), palette: {} }).archOpening(
    {},
    {},
    put,
    [1, 1, 1],
    [1, 1, 1],
    0,
    SPRING,
    radius,
    0,
    1,
    pointed,
    half,
    top,
  );
  return boxes;
}
const covers = (box, x, y) => {
  const [dx, dy] = [x - box.u, y - box.y],
    along = dx * Math.cos(box.turn) + dy * Math.sin(box.turn),
    up = -dx * Math.sin(box.turn) + dy * Math.cos(box.turn);
  return Math.abs(along) <= box.w / 2 && up >= 0 && up <= box.h;
};

for (const [radius, pointed] of [
  [0.5, 0],
  [1.45, 0],
  [1.45, 0.4],
  [4, 0],
  [4, 0.5],
])
  test(`an arch of half-width ${radius}, pointed ${pointed}: the wall meets its ring and keeps out of its way`, () => {
    const half = radius + 0.8,
      top = SPRING + radius * (1 + pointed) + 1,
      boxes = opening(radius, pointed, half, top),
      wall = boxes.filter(box => box.turn === 0 && box.h !== RING);
    for (let k = 1; k < 60; k++) {
      const angle = (Math.PI * k) / 60,
        lift = pointed * Math.sin(angle) * (1 - Math.abs(Math.cos(angle))) * radius;
      // a stone's soffit is flat, and a pointed arch's stones stand in steps: the ring itself is notched this far
      for (let out = 0.08 + pointed * 0.12 * radius; out < 0.6; out += 0.04) {
        const x = (radius + out) * Math.cos(angle),
          y = SPRING + radius * Math.sin(angle) + lift - RING / 2 + out * Math.sin(angle);
        if (y > SPRING && Math.abs(x) < half)
          assert.ok(
            boxes.some(box => covers(box, x, y)),
            `a hole at ${x.toFixed(2)}, ${y.toFixed(2)}`,
          );
      }
      const [x, y] = [(radius - 0.05) * Math.cos(angle), SPRING + (radius - 0.05) * Math.sin(angle) + lift - RING / 2];
      assert.ok(!wall.some(box => covers(box, x, y)), `the wall in the way at ${x.toFixed(2)}, ${y.toFixed(2)}`);
    }
  });
