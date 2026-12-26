import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { mulberry32 } from '../math/numbers/random.js';
import { createFigureBuilder, createFigureAssembler, geometryOf, posedFigureGeometry } from '../index.js';
import { stirringFigures } from '../rendering/people/stirring-figures.js';

const material = new THREE.MeshStandardMaterial({ vertexColors: true }),
  { buildBody } = createFigureBuilder(),
  { assembleFigure } = createFigureAssembler({ material }),
  LOOK = { garb: 'skin', h: 1, w: 1, skin: 0x8a6a50, hair: 0x2a2018, hairStyle: 'short' };
const body = level => {
  const built = buildBody(LOOK, 7, level);
  return { ...built, geo: geometryOf(built.parts) };
};
const posed = (attitude, fine = false) =>
  posedFigureGeometry(assembleFigure(LOOK, 'human', body(1), fine ? body(0) : null), attitude, { fine });
const REST = { arms: [-2.4, -2.2], legs: [-0.3, 0.1] },
  STRAINED = { arms: [-2.8, -1.7], legs: [-0.7, 0.2], shins: [0.8, 0.2], nod: -0.4, gape: 0.3, shut: true };

test('an attitude opens the mouth and shuts the lids', () => {
  const calm = posed({}, true).attributes.position.array,
    moaning = posed({ gape: 0.3 }, true).attributes.position.array,
    asleep = posed({ shut: true }, true).attributes.position.array,
    moved = other => other.reduce((most, value, i) => Math.max(most, Math.abs(value - calm[i])), 0);
  assert.ok(moved(moaning) > 0.01, 'the jaw drops');
  assert.ok(moved(asleep) > 0.002, 'the lids come down');
});

test('one mesh draws them all, each with a time of its own, about both attitudes', () => {
  const places = Array.from({ length: 9 }, (_, i) => ({
      at: new THREE.Matrix4().makeTranslation(i, 0, 0),
      tone: i % 2 ? 0x3a2c20 : undefined,
    })),
    group = new THREE.Group(),
    strained = posed(STRAINED),
    { max } = strained.boundingBox,
    mesh = stirringFigures(group, [posed(REST), strained], material, places, { clock: { value: 0 }, random: mulberry32(5) }),
    { aStir, aStrained, position } = mesh.geometry.attributes;
  assert.equal(group.children[0], mesh);
  assert.equal(mesh.count, 9);
  assert.equal(aStrained.count, position.count);
  assert.equal(new Set(Array.from({ length: 9 }, (_, i) => aStir.getX(i))).size, 9);
  assert.ok(mesh.geometry.boundingBox.max.x >= max.x && mesh.geometry.boundingBox.max.y >= max.y);
  assert.ok(mesh.instanceColor.getX(1) < 0.1 && mesh.instanceColor.getX(0) === 1);
});

test('the light and the shadow are drawn from the same mix, and a material keeps its own patch', () => {
  const clock = { value: 2 },
    patched = new THREE.MeshStandardMaterial({ vertexColors: true });
  patched.onBeforeCompile = shader => (shader.fragmentShader += '// its own');
  const draw = () =>
      stirringFigures(new THREE.Group(), [posed(REST), posed(STRAINED)], patched, [{ at: new THREE.Matrix4() }], {
        clock,
        random: () => 0.5,
      }),
    one = draw();
  assert.equal(draw().material, one.material, 'one program for all of them');
  for (const [kind, drawn] of [
    ['standard', one.material],
    ['depth', one.customDepthMaterial],
  ]) {
    const { vertexShader, fragmentShader } = THREE.ShaderLib[kind],
      shader = { uniforms: {}, vertexShader, fragmentShader };
    drawn.onBeforeCompile(shader, null);
    assert.equal(shader.uniforms.uStirClock, clock);
    assert.match(shader.vertexShader, /transformed = mix\(transformed, aStrained, stirNow\(\)\)/);
    assert.equal(shader.fragmentShader.includes('// its own'), kind === 'standard');
  }
});

test('two bodies cannot be mixed', () => {
  const other = new THREE.BoxGeometry().toNonIndexed();
  assert.throws(
    () => stirringFigures(new THREE.Group(), [posed(REST), other], material, [], { clock: { value: 0 }, random: Math.random }),
    /not of one body/,
  );
});
