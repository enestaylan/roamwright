import assert from 'node:assert/strict';
import test from 'node:test';
import { addLeafSpray, addLimb, geometryOfParts, partsArrays, partsGeometry, shapeParts } from '../geometry/plants/foliage.js';
import { mulberry32 } from '../math/numbers/random.js';

const LONGEST = 1.28, // the longest leaf of a spray beside its nominal length: the longest draw of its stream
  white = (x, y, z, out) => {
    out[0] = x;
    out[1] = y;
    out[2] = z;
  };
const trianglesOf = parts => {
  const list = [];
  for (let i = 0; i < parts.p.length; i += 9)
    list.push({
      corners: [0, 3, 6].map(k => parts.p.slice(i + k, i + k + 3)),
      facing: [0, 3, 6].map(k => parts.n.slice(i + k, i + k + 3)),
      colours: [0, 3, 6].map(k => parts.c.slice(i + k, i + k + 3)),
      flags: parts.l.slice(i / 3, i / 3 + 3),
    });
  return list;
};
const green = (x, y, z, out) => {
  out[0] = 0.2;
  out[1] = 0.3;
  out[2] = 0.1;
};
const subtract = (a, b) => a.map((value, i) => value - b[i]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const length = a => Math.hypot(...a);
const toward = (point, from, to) => {
  // the part of the axis (from -> to) that the point stands beside, as the point on it
  const axis = subtract(to, from),
    along = dot(subtract(point, from), axis) / dot(axis, axis);
  return from.map((value, i) => value + axis[i] * along);
};

test('a limb is two triangles a side, every face looking out from its middle, upright or slanting', () => {
  for (const [from, to] of [
    [
      [0, 0, 0],
      [0, 1, 0],
    ],
    [
      [0, 0, 0],
      [1, 0, 0],
    ],
    [
      [0.2, -0.1, 0.4],
      [0.9, 0.7, -0.3],
    ],
  ]) {
    const parts = shapeParts(),
      sides = 4;
    addLimb(parts, from, to, { foot: 0.03, tip: 0.012, sides, tint: white });
    const triangles = trianglesOf(parts);
    assert.equal(triangles.length, sides * 2);
    const axis = subtract(to, from);
    for (const triangle of triangles) {
      const [a, b, c] = triangle.corners,
        middle = a.map((value, i) => (value + b[i] + c[i]) / 3),
        outward = subtract(middle, toward(middle, from, to));
      assert.ok(dot(cross(subtract(b, a), subtract(c, a)), outward) > 0, 'the face looks out from the limb');
      for (let k = 0; k < 3; k++) {
        const outward = subtract(triangle.corners[k], toward(triangle.corners[k], from, to));
        assert.ok(Math.abs(length(triangle.facing[k]) - 1) < 1e-9, 'each corner faces a unit way');
        assert.ok(Math.abs(dot(triangle.facing[k], axis)) < 1e-9, 'square to the limb');
        assert.ok(dot(triangle.facing[k], outward) > 0, 'and out from it');
        assert.deepEqual(triangle.colours[k], triangle.corners[k], 'coloured where it stands');
        assert.equal(triangle.flags[k], 0);
      }
      // a corner at the foot stands the foot's radius out from the limb, one at the tip the tip's
      for (const corner of [a, b, c]) {
        const fromTheFoot = dot(subtract(corner, from), axis) / dot(axis, axis),
          radius = fromTheFoot < 0.5 ? 0.03 : 0.012;
        assert.ok(Math.abs(length(subtract(corner, toward(corner, from, to))) - radius) < 1e-9);
      }
    }
    // a corner shared by the faces round it is written once in the geometry
    assert.equal(partsGeometry(parts).attributes.position.count, sides * 2);
  }
});

test('a leaf spray is a triangle a leaf for each side drawn, facing the way it faces and paler to its tips', () => {
  for (const facing of [
    [0, 1, 0],
    [0.6, 0.5, -0.6],
  ]) {
    for (const sides of [1, 2]) {
      const parts = shapeParts(),
        at = [0.3, 0.5, -0.2],
        leaves = 7;
      addLeafSpray(parts, { at, facing, length: 0.12, leaves, tint: green, random: mulberry32(41), sides });
      const triangles = trianglesOf(parts);
      assert.equal(triangles.length, leaves * sides);
      triangles.forEach((triangle, i) => {
        const [left, right, tip] = triangle.corners,
          turned = sides === 2 && i % 2 === 1, // each leaf's far side is written straight after its near one
          way = cross(subtract(right, left), subtract(tip, left));
        assert.ok(dot(way, facing) * (turned ? -1 : 1) > 0, 'the leaf looks out of the plane of its spray, or round again');
        assert.ok(length(subtract(tip, at)) <= 0.12 * LONGEST * 1.01, 'no leaf reaches past its length');
        assert.ok(length(subtract(tip, at)) > length(subtract(left, at)), 'and runs on from its foot');
        for (let k = 0; k < 3; k++) {
          assert.ok(Math.abs(length(triangle.facing[k]) - 1) < 1e-9, 'each corner faces a unit way');
          assert.ok(triangle.corners[k].every(Number.isFinite), 'nowhere a NaN');
          assert.equal(triangle.flags[k], 1);
        }
        assert.ok(
          triangle.colours[2].every((value, k) => Math.abs(value) >= Math.abs(triangle.colours[0][k])),
          'the tip is the paler',
        );
      });
      const geometry = partsGeometry(parts);
      assert.equal(geometry.index.count, leaves * sides * 3);
      assert.deepEqual(
        [...geometry.attributes.aLeaf.array].every(flag => flag === 1),
        true,
      );
    }
  }
});

test('a tuft stands out round its axis in every direction, each leaf facing the way its corners say', () => {
  const axis = [0.3, 1, -0.2],
    at = [0.2, 0.5, 0.1],
    splay = 0.5,
    bend = 0.31, // the most a leaf's bent tip turns its line, in radians (a fold of 0.3 of its length)
    parts = shapeParts(),
    unitAxis = axis.map((value, i) => value / Math.hypot(...axis));
  addLeafSpray(parts, { at, facing: axis, length: 0.1, leaves: 40, tint: green, random: mulberry32(5), splay });
  const towards = [],
    facing = [];
  for (const triangle of trianglesOf(parts)) {
    const way = cross(subtract(triangle.corners[1], triangle.corners[0]), subtract(triangle.corners[2], triangle.corners[0])),
      told = triangle.facing[0], // the way its corners say it faces
      tip = subtract(triangle.corners[2], at);
    assert.ok(dot(way, told) > 0, 'the face turns the way it is said to face, so the side that is drawn is the side that is lit');
    assert.ok(length(tip) <= 0.1 * LONGEST * 1.01, 'no leaf reaches past its length');
    towards.push(dot(tip, unitAxis) / length(tip));
    facing.push(dot(told, unitAxis));
  }
  const nearest = Math.max(...towards), // the leaf that stands most along the axis
    widest = Math.min(...towards); // and the one that lies nearest the fan
  assert.ok(nearest <= Math.cos(splay - bend) + 1e-9, 'no leaf stands nearer the axis than the splay, past what its tip bends');
  assert.ok(nearest >= Math.cos(splay + 0.2), 'and one stands nearly at the splay');
  assert.ok(widest <= 0.4, 'while others lie back near the fan');
  assert.ok(
    Math.min(...facing) > 0 && Math.min(...facing) < 0.65 && Math.max(...facing) > 0.95,
    'every leaf faces out along the axis, each turned its own way about its length',
  );
});

test('the same stream grows the same spray, and another another', () => {
  const grow = seed => {
    const parts = shapeParts();
    addLeafSpray(parts, { at: [0, 0, 0], facing: [0, 0, 1], length: 0.1, leaves: 9, tint: white, random: mulberry32(seed) });
    return parts.p;
  };
  assert.deepEqual(grow(7), grow(7));
  assert.notDeepEqual(grow(7), grow(8));
});

test('parts added through a transform are moved, turned and keep their colours and leaf flags', async () => {
  const { Matrix4 } = await import('three');
  const { addParts } = await import('../geometry/plants/foliage.js');
  const from = {
      p: [1, 0, 0, 0, 1, 0, 0, 0, 1],
      n: [1, 0, 0, 1, 0, 0, 1, 0, 0],
      c: [0.1, 0.2, 0.3, 0.1, 0.2, 0.3, 0.1, 0.2, 0.3],
      l: [1, 1, 0],
    },
    into = shapeParts();
  addParts(into, from, new Matrix4().makeRotationY(Math.PI / 2).setPosition(2, 0, 0));
  const near = (a, b) => a.every((value, i) => Math.abs(value - b[i]) < 1e-6);
  assert.ok(near(into.p.slice(0, 3), [2, 0, -1]), 'the first corner is turned a quarter round the upright and moved 2 m along x');
  assert.ok(near(into.n.slice(0, 3), [0, 0, -1]), 'its facing turns with it');
  assert.deepEqual(into.c, from.c);
  assert.deepEqual(into.l, from.l);
  addParts(into, from, new Matrix4());
  assert.equal(into.p.length, 18, 'a second set is appended after the first');
});

test("a model's arrays, made a geometry apart as a worker hands them over, are the model's geometry", () => {
  const parts = shapeParts();
  for (let k = 0; k < 5; k++)
    addLeafSpray(parts, {
      at: [0, k * 0.1, 0],
      facing: [0, 0, 1],
      length: 0.1,
      leaves: 9,
      tint: (x, y, z, out) => void ((out[0] = 0.2), (out[1] = 0.5), (out[2] = 0.1)),
      random: mulberry32(7 + k),
    });
  const whole = partsGeometry(parts),
    arrays = partsArrays(parts);
  assert.ok(arrays.index, 'the arrays carry the one index buffer the model is instanced with');
  // a worker hands its typed arrays over, and the page has them as they came
  const handed = {};
  for (const [name, data] of Object.entries(arrays)) handed[name] = data.slice();
  const apart = geometryOfParts(handed);
  assert.deepEqual([...apart.index.array], [...whole.index.array]);
  for (const name of ['position', 'normal', 'color', 'aLeaf']) {
    assert.deepEqual([...apart.attributes[name].array], [...whole.attributes[name].array]);
    assert.equal(apart.attributes[name].itemSize, whole.attributes[name].itemSize);
  }
  assert.ok(apart.boundingSphere.radius > 0);
});
