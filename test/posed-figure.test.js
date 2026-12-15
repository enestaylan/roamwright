import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  FIGURE_ATTITUDES,
  createFigureAssembler,
  createFigureBuilder,
  geometryOf,
  gripHoldingMatrix,
  placePosedFigures,
  posedFigureGeometry,
} from '../index.js';

const LOOK = { garb: 'tunic', h: 1, w: 1, skin: 0xb98f6e, hair: 0x2a2018, c1: 0x445566, c2: 0x332211, hairStyle: 'short' };
const material = new THREE.MeshStandardMaterial({ vertexColors: true });
const { kit, buildBody } = createFigureBuilder();
const { assembleFigure } = createFigureAssembler({ material, holds: kit.holds });

// A person assembled afresh (a posed figure uses its figure up): the far body, and the near one when it is to be baked.
function figure(look = LOOK, near = false) {
  const body = level => {
    const built = buildBody(look, 7, level);
    return { ...built, geo: geometryOf(built.parts) };
  };
  return assembleFigure(look, 'human', body(1), near ? body(0) : null);
}

const box = geometry => geometry.boundingBox;

test('a standing figure bakes to plain triangles, its soles on the ground and its hands at its sides', () => {
  const geometry = posedFigureGeometry(figure());
  const { position, normal, color } = geometry.attributes;
  assert.equal(geometry.index, null);
  assert.equal(position.count % 3, 0);
  assert.equal(normal.count, position.count);
  assert.equal(color.count, position.count);
  assert.ok(Math.abs(box(geometry).min.y) < 0.1, `its lowest point is at its feet (${box(geometry).min.y})`);
  const height = box(geometry).max.y - box(geometry).min.y;
  assert.ok(height > 1.5 && height < 2.1, `a man's height (${height} m)`);
  const { hands, hips, feet } = geometry.userData.grip;
  assert.ok(hands[1] > 0.6 && hands[1] < 1.1, 'its hands hang at its thighs');
  assert.ok(hips[1] > hands[1], 'its trunk is above its hands');
  assert.ok(feet[1] - box(geometry).min.y < 0.04, 'its soles are its lowest points');
  for (let i = 0; i < normal.count; i += 97)
    assert.ok(Math.abs(Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i)) - 1) < 1e-4, 'its normals are unit');
});

// How tall a figure stands from its lowest point to its highest, in metres (its hips stay where they are: the set seats it).
const span = geometry => box(geometry).max.y - box(geometry).min.y;

test('an attitude sets its bones: a rower sits with his hands before him, a man at prayer is on one knee', () => {
  const standing = posedFigureGeometry(figure()),
    rowing = posedFigureGeometry(figure(), FIGURE_ATTITUDES.rowing),
    praying = posedFigureGeometry(figure(), FIGURE_ATTITUDES.praying);
  assert.ok(span(rowing) < span(standing) - 0.3, 'a seated man is shorter than a standing one');
  assert.ok(rowing.userData.grip.hands[2] > standing.userData.grip.hands[2] + 0.2, 'a rower reaches forward');
  assert.ok(span(praying) < span(standing) - 0.2, 'a kneeling man is shorter than a standing one');
});

test('a headless figure loses its head for a dark stump, and a statue is one tone', () => {
  const whole = posedFigureGeometry(figure()),
    headless = posedFigureGeometry(figure(), {}, { headless: true }),
    stone = [0.55, 0.52, 0.48],
    statue = posedFigureGeometry(figure(), FIGURE_ATTITUDES.seated, { tone: stone });
  assert.ok(box(headless).max.y < box(whole).max.y - 0.15, 'the head is gone');
  const { color } = headless.attributes,
    last = color.count - 1;
  assert.deepEqual(
    [color.getX(last), color.getY(last), color.getZ(last)].map(v => +v.toFixed(3)),
    [0.07, 0.008, 0.008],
  );
  const { color: tones } = statue.attributes;
  for (let i = 0; i < tones.count; i += 53) {
    const shade = tones.getX(i) / stone[0];
    assert.ok(Math.abs(tones.getY(i) / stone[1] - shade) < 1e-5 && Math.abs(tones.getZ(i) / stone[2] - shade) < 1e-5, 'one tone');
  }
});

test('a severed head is the head alone, its cut neck at the origin and closed by the dark stump', () => {
  const head = posedFigureGeometry(figure(), {}, { headOnly: true }),
    { min, max } = box(head);
  assert.ok(min.y > -0.05 && min.y < 0.01, 'nothing hangs below the cut');
  assert.ok(max.y > 0.18 && max.y < 0.35, 'only a head’s height above it: the body is gone');
  assert.ok(Math.abs(min.x + max.x) < 0.04, 'the head over the cut, side to side');
  const { color, normal } = head.attributes,
    last = color.count - 1;
  assert.deepEqual(
    [color.getX(last), color.getY(last), color.getZ(last)].map(v => +v.toFixed(3)),
    [0.07, 0.008, 0.008],
  );
  assert.ok(normal.getY(last) < -0.9, 'the cut faces down');
});

test('the near mesh is finer than the far one, and both are disposed once baked', () => {
  const near = figure(LOOK, true),
    disposed = [];
  for (const mesh of [near.hi, near.lo]) mesh.geometry.addEventListener('dispose', () => disposed.push(mesh));
  const fine = posedFigureGeometry(near, {}, { fine: true }),
    coarse = posedFigureGeometry(figure());
  assert.ok(fine.attributes.position.count > coarse.attributes.position.count);
  assert.equal(disposed.length, 2);
});

test('posed figures are placed as instances, laid down by their pitch', () => {
  const group = new THREE.Group(),
    geometry = posedFigureGeometry(figure(), FIGURE_ATTITUDES.sprawled),
    mesh = placePosedFigures(group, geometry, material, [
      [2, 0.3, -1, 0.5],
      [0, 0, 4, 0, -Math.PI / 2],
    ]);
  assert.equal(group.children[0], mesh);
  assert.equal(mesh.count, 2);
  assert.ok(mesh.castShadow && mesh.receiveShadow);
  const m = new THREE.Matrix4(),
    p = new THREE.Vector3(),
    q = new THREE.Quaternion(),
    s = new THREE.Vector3();
  mesh.getMatrixAt(0, m);
  m.decompose(p, q, s);
  assert.ok(p.distanceTo(new THREE.Vector3(2, 0.3, -1)) < 1e-6, 'where it was placed');
  mesh.getMatrixAt(1, m);
  const up = new THREE.Vector3(0, 1, 0).transformDirection(m);
  assert.ok(Math.abs(up.y) < 1e-6 && up.z < -0.99, 'a quarter turn back lays it on its back, head away');
});

test('a rower holding his oar leans toward the stern as far as he may, his hands on the grip', () => {
  const geometry = posedFigureGeometry(figure(), FIGURE_ATTITUDES.rowing),
    hands = new THREE.Vector3(),
    out = new THREE.Matrix4();
  for (const z of [-0.6, 0, 0.3, 1.5]) {
    gripHoldingMatrix(geometry, [0.3, 1.1, z], 0, out);
    hands.fromArray(geometry.userData.grip.hands).applyMatrix4(out);
    assert.ok(hands.distanceTo(new THREE.Vector3(0.3, 1.1, z)) < 1e-6, `his hands are on the grip at ${z}`);
    const lean = new THREE.Euler().setFromRotationMatrix(out, 'YXZ').x;
    assert.ok(Math.abs(lean - Math.max(-0.4, Math.min(0.4, z * 0.6))) < 1e-6, 'he leans 0.6 radians a metre, 0.4 at most');
  }
  assert.equal(gripHoldingMatrix(geometry, [0, 1, 0], 0), gripHoldingMatrix(geometry, [0, 1, 0.1], 0), 'a shared scratch matrix');
});
