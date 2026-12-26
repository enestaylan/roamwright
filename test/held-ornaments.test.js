import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Box3, MeshBasicMaterial } from 'three';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { wheelToken } from '../geometry/props/ornament-parts.js';
import { createStageProps } from '../geometry/props/stage-props.js';
import { buildThing } from '../geometry/props/thing-kinds.js';
import { dressing, woundBand } from '../geometry/props/worn-parts.js';

function boxOf(write) {
  const builder = new GeometryBuilder();
  write(builder);
  const geometry = builder.build();
  geometry.computeBoundingBox();
  return geometry.boundingBox;
}
const near = (a, b, by) => assert.ok(Math.abs(a - b) <= by, `${a} is not within ${by} of ${b}`);

test('a small wheel lies flat, as broad as it is told', () => {
  const { min, max } = boxOf(into => wheelToken(into, { wide: 0.12, thick: 0.014 }));
  near(max.x - min.x, 0.12, 0.004);
  near(max.z - min.z, 0.12, 0.004);
  near(min.y, 0, 0.001);
  assert.ok(max.y < 0.02);
});

test('a bandage goes higher on the side it is drawn up on, and a dressing lies where it is told', () => {
  const level = boxOf(into => woundBand(into, { tail: 0, tilt: 0 })),
    aside = boxOf(into => woundBand(into, { tail: 0, tilt: 0, aside: 0.5 }));
  assert.ok(aside.max.y > level.max.y + 0.02);
  const pad = boxOf(into => dressing(into, { towards: Math.PI / 2, across: 0.6, high: 0.1, up: 0.02 }));
  assert.ok(pad.min.x > 0.05, 'over one side');
  near((pad.min.y + pad.max.y) / 2, 0.02, 0.005);
  near(pad.max.y - pad.min.y, 0.1, 0.005);
});

test('the glass of a decanter is drawn apart and lets its wine be seen', () => {
  const material = () => new MeshBasicMaterial({ vertexColors: true }),
    build = (_, stuffs) => buildThing(stuffs, 'decanter', { full: 0.4, detail: 0 }),
    [wine, glass] = createStageProps({ material, clear: 0.4 }).solid('decanter', build)().children;
  assert.equal(glass.material.transparent, true);
  assert.equal(glass.material.opacity, 0.4);
  const [inside, outside] = [wine, glass].map(mesh => new Box3().setFromObject(mesh));
  assert.ok(outside.containsBox(inside));
  assert.ok(inside.max.y > 0.08 && inside.max.y < 0.12);
  assert.equal(createStageProps({ material }).solid('decanter', build)().children.length, 1);
});
