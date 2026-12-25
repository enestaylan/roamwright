/** A chain runs link by link from one end to the other, and what is barely there thins away towards its foot. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { ShaderLib, Vector3 } from 'three';
import { chainAlong, chainLinks, ironRing, linkedChain, linkShape, ringAt } from '../geometry/shapes/chain-links.js';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { createHouseKit } from '../geometry/towns/house-kit.js';
import { createFaintMaterial } from '../rendering/materials/faint-material.js';

const middle = place => new Vector3().setFromMatrixPosition(place);

test('the links lie evenly on the line, each turned a quarter from the last, and hang where there is slack', () => {
  const links = chainLinks([0, 2, 0], [0, 1, 0], { pitch: 0.1 });
  assert.equal(links.length, 9);
  links.forEach((link, i) => assert.ok(middle(link).distanceTo(new Vector3(0, 2 - (i + 1) / 10, 0)) < 1e-9));
  const faces = links.map(link => new Vector3().setFromMatrixColumn(link, 2).normalize());
  assert.ok(Math.abs(faces[0].dot(faces[1])) < 1e-9 && Math.abs(faces[0].dot(faces[2])) > 0.999);
  const slack = chainLinks([0, 2, 0], [2, 2, 0], { slack: 0.4 }),
    low = Math.min(...slack.map(link => middle(link).y));
  assert.ok(low > 1.59 && low < 1.62 && slack.length > chainLinks([0, 2, 0], [2, 2, 0]).length);
});

test('a ring faces what goes through it', () => {
  const shape = linkShape().applyMatrix4(ringAt([1, 1, 0], [1, 0, 0], 0.07));
  shape.computeBoundingBox();
  const size = shape.boundingBox.getSize(new Vector3());
  assert.ok(size.x < 0.04 && size.y > 0.15 && size.z > 0.15);
});

test('a ring is a part too, that stands where a recipe says', () => {
  const houses = createHouseKit({ shapes: createUnitShapes() }),
    kit = houses.kitNew();
  ironRing(houses.site(kit, { seed: 1 }), { round: 0.1, bar: 0.2, places: [{ up: 1 }, { up: 2 }] });
  const ups = [...kit.trim.p].filter((_, i) => i % 3 === 1);
  assert.ok(Math.abs(Math.min(...ups) - 0.88) < 0.02 && Math.abs(Math.max(...ups) - 2.12) < 0.02);
});

test('what is barely there lets through what is behind it, and its shader thins it to its foot', () => {
  const material = createFaintMaterial({ opacity: 0.2, foot: 3, whole: 9 }),
    shader = { uniforms: {}, ...Object.fromEntries(['vertexShader', 'fragmentShader'].map(k => [k, ShaderLib.standard[k]])) };
  assert.ok(material.transparent && !material.depthWrite && material.opacity === 0.2);
  material.onBeforeCompile(shader);
  assert.deepEqual(shader.uniforms.faintFrom.value, [3, 9]);
  assert.match(shader.vertexShader, /vFaintUp = /);
  assert.match(shader.fragmentShader, /diffuseColor\.a \*= smoothstep/);
  assert.notEqual(createFaintMaterial().customProgramCacheKey(), material.customProgramCacheKey());
});

test('a chain runs over the points it is told, link after link, and is a part of a recipe too', () => {
  const line = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 0, 0]], // prettier-ignore
    links = chainAlong(line, { pitch: 0.05 }),
    gaps = links.slice(1).map((link, i) => middle(link).distanceTo(middle(links[i])));
  assert.equal(links.length, Math.round((2 + Math.SQRT2) / 0.05));
  assert.ok(Math.max(...gaps) < 0.06 && middle(links[0]).x < 0.03);
  const houses = createHouseKit({ shapes: createUnitShapes() }),
    kit = houses.kitNew();
  linkedChain(houses.site(kit, {}), { line, pitch: 0.05, wide: 0.02, pair: true });
  const xs = kit.trim.p.filter((_, i) => i % 3 === 0);
  assert.ok(Math.abs(Math.min(...xs) + Math.max(...xs)) < 1e-6, 'and has its mirror');
});
