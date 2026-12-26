import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { geometryOf } from '../geometry/meshes/geometry-view.js';
import { createFigureBuilder } from '../geometry/people/figure-body.js';
import { HEAD_PRESETS } from '../geometry/people/head-presets.js';
import { figureActor } from '../motion/people/figure-pose.js';
import { createFigureAssembler } from '../rendering/people/figure-skeleton.js';

const LOOK = { h: 0.72, w: 0.79, fem: 1, age: 0, garb: 'tunic', hairStyle: 'long' };
const { buildBody } = createFigureBuilder();
const { assembleFigure } = createFigureAssembler({ material: () => new THREE.MeshBasicMaterial() });
const built = look => {
  const body = lod => {
    const b = buildBody(look, 5, lod);
    return { ...b, geo: geometryOf(b.parts) };
  };
  return assembleFigure(look, 'human', body(1), body(0));
};

test('a child is a kind of head: a smaller nose and chin, larger eyes, fuller cheeks than a woman', () => {
  const { child, woman } = HEAD_PRESETS;
  assert.ok(child.nose < woman.nose && child.chin < woman.chin && child.eye > woman.eye && child.cheek > woman.cheek);
});

test("a child's look builds another face, and a skeleton whose head and hanging hair are larger for the body", () => {
  const face = look => buildBody(look, 5, 0).parts.position;
  assert.notDeepEqual(face({ ...LOOK, child: 1 }), face(LOOK));
  const grown = built(LOOK),
    young = built({ ...LOOK, child: 1 });
  assert.equal(grown.headSize, 1);
  assert.ok(young.headSize > 1.1);
  assert.ok(young.hairBone.scale.x > 1.1 && grown.hairBone.scale.x === 1);
  // the hair below the nape hangs from the larger head's nape, further behind the neck
  assert.ok(young.hairBone.position.z < grown.hairBone.position.z);
  assert.equal(figureActor(young, { look: { ...LOOK, child: 1 } }).headSize, young.headSize);
  assert.equal(figureActor(grown, { look: LOOK }).headSize, 1);
});
