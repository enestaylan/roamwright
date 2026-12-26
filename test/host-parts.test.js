import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { beatenWay, wayRags } from '../geometry/props/beaten-way.js';
import { distantFigure } from '../geometry/props/distant-figure.js';
import { mudPile } from '../geometry/props/ground-parts.js';
import { handsAt } from '../rendering/people/posed-figure.js';

const boundsOf = make => {
  const into = new GeometryBuilder(),
    joints = make(into),
    geometry = into.build();
  geometry.computeBoundingBox();
  return { joints, box: geometry.boundingBox, count: geometry.index?.count ?? geometry.attributes.position.count };
};

test('a figure on the horizon is as high as it is told, few triangles, and holds its spear upright', () => {
  const { box, count, joints } = boundsOf(into => distantFigure(into, { high: 2, helm: 0x4e5148, spear: 3.4, detail: 1 }));
  assert.ok(count / 3 < 260, `${count / 3} triangles`);
  assert.ok(Math.abs(box.max.y - 3.4) < 0.05 && Math.abs(box.min.y) < 0.05);
  assert.ok(Math.abs(new Vector3().setFromMatrixPosition(joints.top.at).y - 2.07) < 1e-6);
  const bare = boundsOf(into => distantFigure(into, { high: 2 }));
  assert.ok(Math.abs(bare.box.max.y - 1.99) < 0.02);
  const dead = boundsOf(into => distantFigure(into, { high: 2, flung: 1 }));
  assert.ok(dead.box.max.x - dead.box.min.x > 1.3 * (bare.box.max.x - bare.box.min.x), 'its arms and legs are thrown out');
});

test('a beaten way runs as far as it is told, wanders, and its rags lie along one side', () => {
  const told = { long: 60, wide: 5, wanders: 0 },
    way = boundsOf(into => beatenWay(into, told)),
    rags = boundsOf(into => wayRags(into, { ...told, side: 1 }));
  assert.ok(Math.abs(way.box.max.z - 60) < 0.01 && way.box.max.x > 2 && way.box.max.x < 3.6 && way.box.max.y < 0.1);
  assert.ok(rags.box.min.x > 1.2 && rags.box.max.x < 4.2);
  const end = new Vector3().setFromMatrixPosition(boundsOf(into => beatenWay(into, { ...told, wanders: 2, every: 240 })).joints.ends[1].at);
  assert.ok(Math.abs(end.x - 2) < 1e-6 && Math.abs(end.z - 60) < 1e-6);
});

test('a heap of mud stands as high as it is told and is broadest near its foot', () => {
  const { box, joints } = boundsOf(into => mudPile(into, { wide: 1.2, high: 1.4 }));
  assert.ok(Math.abs(box.max.y - 1.4) < 0.1 && box.min.y >= -0.051);
  assert.ok(box.max.x - box.min.x > 0.9 && box.max.x - box.min.x < 2.2);
  assert.ok(Math.abs(new Vector3().setFromMatrixPosition(joints.top.at).y - 1.4) < 1e-6);
});

test("a posed figure's hands turn with it where it stands", () => {
  const geometry = { userData: { grip: { hands: [0.1, 1.2, 0.4] } } },
    [x, y, z] = handsAt(geometry, [5, 1, 5, Math.PI / 2]);
  assert.ok(Math.abs(x - 5.4) < 1e-9 && Math.abs(y - 2.2) < 1e-9 && Math.abs(z - 4.9) < 1e-9);
});
