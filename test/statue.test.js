import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { dressedShaft, roundSteps, spreadFoot } from '../geometry/props/monument-parts.js';
import { MONUMENT } from '../geometry/props/monument-kinds.js';
import { todaysGarments } from '../geometry/people/wardrobe-today.js';
import { roomOf } from '../geometry/props/spread.js';
import { buildThing } from '../geometry/props/thing-kinds.js';
import { MONUMENT_STUFFS, createMonumentMaterial } from '../rendering/materials/monument-material.js';
import { statueJobs, statueShape, stillShape } from '../rendering/people/statue-shape.js';
import { createStatue } from '../rendering/people/statue.js';

const block = (wide, high, deep) => {
    const group = new THREE.Group(),
      mesh = new THREE.Mesh(new THREE.BoxGeometry(wide, high, deep));
    mesh.position.y = high / 2;
    group.add(mesh);
    return group;
  },
  sizeOf = (part, own) => {
    const builder = new GeometryBuilder();
    part(builder, own);
    const geometry = builder.build();
    geometry.computeBoundingBox();
    return geometry.boundingBox.getSize(new THREE.Vector3());
  },
  isNear = (a, b, by = 1e-4) => assert.ok(Math.abs(a - b) < by, `${a} is not ${b}`);

test('what a statue stands on is as broad and as high as it is told, square, of eight sides, round or long', () => {
  for (const sides of [4, 8, 32]) {
    const { x, y, z } = sizeOf(spreadFoot, { wide: 2, top: 1, high: 0.7, sides });
    isNear(x, 2, 0.03);
    isNear(z, 2, 0.03);
    isNear(y, 0.7);
  }
  isNear(sizeOf(dressedShaft, { wide: 1, high: 1, neck: 0.1, deep: 2 }).z, 2);
  isNear(sizeOf(roundSteps, { wide: 3, count: 3, riser: 0.2 }).y, 0.6);
  // every face looks out
  const builder = new GeometryBuilder();
  spreadFoot(builder, { wide: 2, top: 1, high: 0.7 });
  const { position, normal } = builder.build().toNonIndexed().attributes,
    [a, b, c, n] = Array.from({ length: 4 }, () => new THREE.Vector3());
  for (let i = 0; i < position.count; i += 3) {
    [a, b, c].forEach((corner, k) => corner.fromBufferAttribute(position, i + k));
    n.fromBufferAttribute(normal, i);
    assert.ok(b.sub(a).cross(c.sub(a)).dot(n) > -1e-9);
  }
});

test('its base is built from the steps to the slab, each part on the one before', () => {
  const joints = buildThing(new GeometryBuilder(), 'monumentBase', { steps: { count: 2, riser: 0.15 }, foot: { high: 0.5 }, shaft: { high: 1, neck: 0 }, slab: { high: 0.1 } }); // prettier-ignore
  isNear(joints.slab.top.at.elements[13], 0.3 + 0.5 + 1 + 0.1);
});

test('any figure is made as tall as it is told, turned and set on its base', () => {
  const statue = createStatue({
      figure: block(1, 2, 0.5),
      tall: 3,
      stuff: 'marble',
      base: { shaft: { high: 1 } },
      x: 10,
      y: 5,
      z: -4,
      yaw: Math.PI / 2,
    }),
    { min, max } = new THREE.Box3().setFromObject(statue.group, true);
  isNear(max.y, 5 + statue.high);
  isNear(statue.high - statue.stands, 3);
  isNear(min.y, 5);
  assert.ok(statue.solids[0].points.every(([x, z]) => Math.hypot(x - 10, z + 4) < 1.2));
  statue.dispose();
  assert.throws(() => createMonumentMaterial('cheese'), /bronze/);
  assert.ok(Object.keys(MONUMENT_STUFFS).length > 4);
});

test('a shape that a worker makes stands on the base when it comes, and is the one the page would make', async () => {
  const lion = { figure: block(1, 1, 1), base: null, tall: 2 },
    shape = statueJobs({ lion })['statue shape']({ name: 'lion' });
  assert.deepEqual(shape.high, stillShape(block(1, 1, 1)).high);
  const statue = createStatue({ ...lion, shape: Promise.resolve(shape) });
  assert.equal(statue.group.children.length, 0);
  await statue.ready;
  assert.equal(statue.group.children.length, 1);
});

test('a figure that stands mirrored, as a person does, still shows its outside', () => {
  const volumeOf = ({ position, index }) => {
    const [a, b, c] = Array.from({ length: 3 }, () => new THREE.Vector3());
    let volume = 0;
    for (let i = 0; i < index.length; i += 3) {
      [a, b, c].forEach((corner, k) => corner.fromArray(position, index[i + k] * 3));
      volume += a.dot(b.cross(c)) / 6;
    }
    return volume;
  };
  const mirrored = block(1, 2, 0.5);
  mirrored.scale.x = -1;
  isNear(volumeOf(stillShape(block(1, 2, 0.5))), 1);
  isNear(volumeOf(stillShape(mirrored)), 1);
});

test('a base and a pillar take the room they say, however they are told', () => {
  for (const [thing, told] of [
    ['monumentBase', {}],
    ['monumentBase', { steps: { count: 3 } }],
    ['monumentBase', { steps: { count: 2, wide: 3, riser: 0.2 }, foot: { wide: 1.8 }, slab: null }],
    ['monumentBase', { deep: 1.5, shaft: { wide: 1.3, high: 2 } }],
    ['monumentBase', { shaft: { wide: 2 }, slab: { wide: 1, high: 0.3 } }],
    ['monumentBase', { shaft: null, slab: null, name: null }],
    ['stonePillar', {}],
    ['stonePillar', { wide: 0.6, high: 0.9, deep: 2 }],
  ]) {
    const builder = new GeometryBuilder();
    buildThing(builder, thing, told);
    const geometry = builder.build();
    geometry.computeBoundingBox();
    const { x, y, z } = geometry.boundingBox.getSize(new THREE.Vector3()),
      { wide, deep, high } = roomOf(MONUMENT[thing], told),
      said = `${thing} ${JSON.stringify(told)}`;
    for (const [is, says, name] of [[x, wide, 'wide'], [z, deep, 'deep'], [y, high, 'high']]) assert.ok(Math.abs(is - says) < 0.03, `${said} is ${is} ${name} and says ${says}`); // prettier-ignore
  }
});

test('the stone under a statue may be younger than its bronze', () => {
  const agesOf = more => {
    const all = new Set();
    createStatue({ figure: block(1, 2, 0.5), age: 0.6, ...more }).group.traverse(
      ({ material }) => material && all.add(material.userData.uniforms.uMonAge.value),
    );
    return [...all].sort();
  };
  assert.deepEqual(agesOf({ baseAge: 0.1 }), [0.1, 0.6]);
  assert.deepEqual(agesOf({}), [0.6]);
});

test('a statue is lit by its floodlights as the night comes, and has none where none are told', () => {
  const night = { value: 0.25 },
    floods = [{ at: [0, 0.3, 3], to: [0, 2, 0], strength: 5 }, { at: [2, 0.3, 3], to: [0, 2, 0] }], // prettier-ignore
    lightOf = more => {
      const { group } = createStatue({ figure: block(1, 2, 0.5), base: null, ...more }),
        all = [];
      group.traverse(({ material }) => material && all.push(material.userData.uniforms));
      return all;
    };
  const lit = lightOf({ floods, night });
  assert.ok(lit.length > 0);
  for (const { uFloodAt, uMonNight } of lit) {
    assert.equal(uFloodAt.value.length, 2);
    assert.equal(uMonNight, night, "the hour is the world's own");
  }
  assert.ok(lightOf({}).every(uniforms => !uniforms.uFloodAt));
});

test('a hand laid down lies flat, and a jacket has the buttons, flaps and handkerchief it is told', () => {
  const person = more => ({ seed: 5, wears: [{ cut: 'shoes' }, { cut: 'trousers' }, { cut: 'buttoned shirt' }, { cut: 'blazer', ...more }] }), // prettier-ignore
    people = { kinds: todaysGarments() },
    shapeOf = (more, pose = {}) => statueShape({ person: person(more), people, ...pose }),
    points = ({ position }) => position.length / 3,
    plain = points(shapeOf({ buttonsAt: [1.085] }));
  assert.ok(points(shapeOf({ buttonsAt: [1.085, 0.985] })) > plain, 'a second button');
  assert.ok(points(shapeOf({ buttonsAt: [1.085], flaps: true })) > plain, 'flaps over its pockets');
  assert.ok(points(shapeOf({ buttonsAt: [1.085], square: 0xdddddd })) > plain, 'a handkerchief');
  // the points about the place reached for: a hand that lies there is flatter than one that hangs from the wrist
  const reach = [0.315, 0.908, 0.14],
    move = ['reach', { to: reach, hand: 'right' }],
    thick = shape => {
      const ups = [];
      for (let i = 0; i < shape.position.length; i += 3) {
        const [x, y, z] = shape.position.subarray(i, i + 3);
        if (Math.hypot(Math.abs(x) - reach[0], z - reach[2] - 0.05) < 0.07 && Math.abs(y - reach[1]) < 0.2) ups.push(y);
      }
      assert.ok(ups.length > 20, `${ups.length} points of a hand`);
      return Math.max(...ups) - Math.min(...ups);
    };
  const [laid, hung] = [thick(shapeOf({}, { move, lays: 'right' })), thick(shapeOf({}, { move }))];
  assert.ok(laid < hung, `${laid.toFixed(3)} m laid, ${hung.toFixed(3)} m not`);
});

test('the hands of a statue rest as they are told', () => {
  const people = { kinds: todaysGarments() },
    person = { seed: 5, wears: [{ cut: 'shoes' }, { cut: 'trousers' }, { cut: 'buttoned shirt' }] },
    before = rests => {
      const { position } = statueShape({ person, people, rests });
      let count = 0;
      for (let i = 0; i < position.length; i += 3) {
        const [x, y, z] = position.subarray(i, i + 3);
        if (Math.abs(x) < 0.12 && y > 0.75 && y < 1.15 && z > 0.13) count++;
      }
      return count;
    };
  const [hanging, clasped] = [before(undefined), before('before')];
  assert.ok(clasped > hanging + 100, `${clasped} points of hands before it, ${hanging} without`);
});

test('a jacket that is pressed keeps its cut, its collar stands as told, and the knot of a tie sits as deep as told', () => {
  const people = { kinds: todaysGarments() },
    shapeOf = (blazer, tie) => statueShape({ person: { seed: 5, wears: [{ cut: 'buttoned shirt' }, { cut: 'tie', ...tie }, { cut: 'blazer', ...blazer }] }, people }).position, // prettier-ignore
    // how far the front of the breast lies, and what differs between two of them
    apart = (a, b, low, high) => {
      let [most, count] = [0, 0];
      for (let i = 0; i < Math.min(a.length, b.length); i += 3)
        if (a[i + 1] > low && a[i + 1] < high) {
          most = Math.max(most, Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1], a[i + 2] - b[i + 2]));
          count++;
        }
      assert.ok(count > 50);
      return most;
    },
    plain = shapeOf({}, {});
  // at the neck, though nothing says that the shirt is closed: a tie closes it
  assert.ok(apart(plain, shapeOf({}, { within: 0.013 }), 1.45, 1.52) > 0.008, 'the knot');
  assert.ok(apart(plain, shapeOf({ collar: { stand: 0.05, falls: 0.06 } }, {}), 1.4, 1.6) > 0.005, 'the collar');
  assert.ok(apart(plain, shapeOf({ pressed: 1 }, {}), 0.95, 1.4) > 0.002, 'the trunk');
});
