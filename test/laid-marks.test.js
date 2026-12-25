/** What is laid on the ground and drawn on it while somebody watches: laid-outlines, drawn-line, laid-marks; and the wisps in the sky. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, Vector3 } from 'three';
import { drawnLine, finerStroke } from '../geometry/shapes/drawn-line.js';
import { laidOutlines, raggedRing } from '../geometry/shapes/laid-outlines.js';
import { createDrawnLine, createLaidShapes } from '../rendering/land/laid-marks.js';
import { createSkyWisps } from '../rendering/sky/sky-wisps.js';
import { withCanvasStub } from './canvas-stub.js';

const corners = geometry => {
  const { array } = geometry.attributes.position;
  return Array.from(geometry.index.array, i => new Vector3().fromArray(array, i * 3));
};
// the sum of its triangles, each with the way it looks
const facing = geometry => {
  const all = corners(geometry),
    sum = new Vector3();
  for (let i = 0; i < all.length; i += 3) sum.add(all[i + 1].sub(all[i]).cross(all[i + 2].sub(all[i])));
  return sum.divideScalar(2);
};

test('an outline covers its own ground and looks up, whichever way round it is told and wherever it bends in', () => {
  const bent = [[0, 0], [2, 0], [2, 2], [1, 0.5], [0, 2]]; // prettier-ignore
  for (const outline of [bent, bent.toReversed()]) {
    const { x, y, z } = facing(laidOutlines([outline]));
    assert.ok(Math.abs(y - 2.5) < 1e-6 && Math.abs(x) + Math.abs(z) < 1e-6);
  }
  assert.ok(facing(laidOutlines([bent], { stands: true })).z > 2.4);
});

test('each outline lies over the one before it', () => {
  const { array } = laidOutlines([raggedRing(1), raggedRing(0.5)], { up: 0.1, each: 0.02 }).attributes.position,
    heights = new Set(Array.from(array).filter((_, i) => i % 3 === 1).map(y => +y.toFixed(4))); // prettier-ignore
  assert.deepEqual([...heights], [0.1, 0.12]);
});

test('a stroke cut finer runs the same way and through the same points', () => {
  const stroke = [[0, 0, 0], [0.5, 0, 0], [0.5, 0, 0.3]], // prettier-ignore
    finer = finerStroke(stroke, 0.1);
  assert.equal(finer.length, 9);
  for (const point of stroke) assert.ok(finer.some(other => other.every((v, k) => Math.abs(v - point[k]) < 1e-9)));
});

test('a drawn line looks the way it is told, and up where it runs over a ledge', () => {
  const wall = drawnLine([[[0, 0, 0], [0, 1, 0]]], { faces: [0, 0, -1] }), // prettier-ignore
    ledge = drawnLine([[[0, 1, 0], [0, 1, 0.3]]], { faces: [0, 0, -1] }); // prettier-ignore
  assert.ok(facing(wall).normalize().z < -0.99);
  assert.ok(facing(ledge).normalize().y > 0.99);
});

test('a line grows as it is told: nothing, half, a stroke and a half, all of it', () => {
  const strokes = [[[0, 0, 0], [1, 0, 0]], [[0, 0, 1], [3, 0, 1]]], // prettier-ignore
    { mesh, draw, drawStrokes } = createDrawnLine(strokes, { thick: 0.01, step: 0.05 }),
    { geometry } = mesh,
    whole = geometry.index.count,
    share = () => geometry.drawRange.count / whole;
  assert.equal(share(), 0);
  for (const [tell, told, wanted] of [
    [draw, 0.5, 0.5],
    [drawStrokes, 1, 0.25],
    [drawStrokes, 1.5, 0.625],
    [drawStrokes, 9, 1],
    [draw, -1, 0],
  ]) {
    tell(told);
    assert.ok(Math.abs(share() - wanted) < 0.02, `${told}: ${share()} beside ${wanted}`);
  }
});

test('laid shapes are seen through, and hide nothing', () => {
  const { material } = createLaidShapes([raggedRing(1)], { opacity: 0.4 });
  assert.deepEqual([material.transparent, material.depthWrite, material.opacity], [true, false, 0.4]);
});

test('a wisp keeps its bearing and its height from wherever the eye is', () => {
  const parent = new Group(),
    wisps = withCanvasStub(() => createSkyWisps({ wisps: [{ color: 0xffffff, wide: 0.1, high: 0.1 }], parent })),
    eye = new Vector3(40, 9, -30);
  parent.position.set(5, 0, 5);
  wisps.place(0, 1.2, 0.3);
  wisps.follow(eye);
  parent.updateMatrixWorld(true);
  const way = wisps.group.children[0].getWorldPosition(new Vector3()).sub(eye).normalize();
  assert.ok(Math.abs(Math.asin(way.y) - 0.3) < 1e-6 && Math.abs(Math.atan2(way.z, way.x) - 1.2) < 1e-6);
  wisps.dispose();
  assert.equal(parent.children.length, 0);
});
