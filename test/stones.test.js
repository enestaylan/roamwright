import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { GB } from '../geometry/builder/builder.js';
import { placeInstances } from '../geometry/builder/instances.js';
import { TRS, createUnitShapes } from '../geometry/builder/primitives.js';
import { mulberry32 } from '../math/numbers/random.js';
import { bodyReach, boxBody } from '../geometry/meshes/convex-cut.js';
import { STONE_KINDS } from '../geometry/stones/stone-body.js';
import { chipEdges } from '../geometry/stones/stone-edges.js';
import { stoneFamily, stoneIndexAt } from '../geometry/stones/stone-family.js';
import { settleStones, settleStonesUnder } from '../geometry/stones/stone-rest.js';
import { gravelStone, stoneShape } from '../geometry/stones/stones.js';
import { beddedOutcrop } from '../geometry/land/bedded-outcrop.js';
import { wornStone } from '../geometry/land/worn-stone.js';

const trianglesOf = geometry => geometry.attributes.position.count / 3;

// Every edge of a closed body is walked once each way by the triangles that meet there.
function openEdges(geometry) {
  const p = geometry.attributes.position,
    keyOf = i => [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 1e4)).join(','),
    walked = new Map();
  for (let i = 0; i < p.count; i += 3)
    for (let k = 0; k < 3; k++) {
      const from = keyOf(i + k),
        to = keyOf(i + ((k + 1) % 3));
      if (from !== to) walked.set(from + '|' + to, (walked.get(from + '|' + to) ?? 0) + 1);
    }
  return [...walked].filter(([edge, times]) => walked.get(edge.split('|').reverse().join('|')) !== times).length;
}

test('every kind of stone is a closed body that fills its room, and the same seed gives the same stone', () => {
  for (const made of Object.keys(STONE_KINDS)) {
    const stone = stoneShape(made, { seed: 7 }),
      again = stoneShape(made, { seed: 7 });
    assert.equal(openEdges(stone), 0, `${made} is open`);
    assert.deepEqual(stone.attributes.position.array, again.attributes.position.array);
    stone.computeBoundingBox();
    const size = stone.boundingBox.getSize(new THREE.Vector3());
    assert.ok(size.x > STONE_KINDS[made].long * 0.6 && size.x <= STONE_KINDS[made].long + 1e-5, `${made} is ${size.x} m long`);
    assert.ok(size.y > STONE_KINDS[made].high * 0.45, `${made} is flat: ${size.y} m`);
    const shades = stone.attributes.color.array;
    const mean = shades.reduce((sum, shade) => sum + shade, 0) / shades.length;
    assert.ok(Math.abs(mean - 1) < 0.08, `${made} changes its tint by ${mean}`);
    const normals = stone.attributes.normal.array;
    for (let i = 0; i < normals.length; i += 3) assert.ok(Math.abs(Math.hypot(normals[i], normals[i + 1], normals[i + 2]) - 1) < 1e-3);
  }
});

// How far a stone's surface lies behind the hull its corners span, at the deepest: nought for a convex body.
function deepestStep(geometry) {
  const p = geometry.attributes.position.array,
    n = geometry.attributes.normal.array;
  let deepest = 0;
  for (let i = 0; i < p.length; i += 9) {
    const u = [0, 1, 2].map(k => p[i + 3 + k] - p[i + k]),
      v = [0, 1, 2].map(k => p[i + 6 + k] - p[i + k]),
      face = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
      size = Math.hypot(...face);
    if (size < 0.02 || face[1] < 0 || n[i + 1] < 0) continue;
    for (let c = 0; c < p.length; c += 3)
      deepest = Math.max(
        deepest,
        face.reduce((sum, one, k) => sum + (one / size) * (p[c + k] - p[i + k]), 0),
      );
  }
  return deepest;
}

test('what broke along its joints has steps in it, and what a river rolled has none', () => {
  const stepped = made =>
    Array.from({ length: 12 }, (_, seed) => deepestStep(stoneShape(made, { seed }))).filter(deep => deep > 0.08).length;
  assert.ok(stepped('broken') >= 4 && stepped('block') >= 6, `${stepped('broken')} and ${stepped('block')} of 12`);
  assert.equal(stepped('river'), 0);
});

test('the pieces struck from an edge are of many sizes, and the edges a body leans on another with are whole', () => {
  const box = boxBody(1, -0.5, 0.5, 0.7),
    random = mulberry32(3),
    lost = Array.from({ length: 60 }, () => {
      const { body, normals } = chipEdges(box, random, { count: 1, size: 1, spared: [[1, 0, 0]] });
      assert.ok(normals[0][0] < 0.75, 'an edge of the spared face was struck');
      return bodyReach(box, normals[0]) - bodyReach(body, normals[0]);
    }).sort((a, b) => a - b);
  assert.ok(lost[0] > 0 && lost[59] < 0.21);
  assert.ok(lost[54] > lost[30] * 1.8, 'a few are large');
});

test('no two outcrops have beds of the same thickness, and each keeps its foot in the ground', () => {
  // how much level rock lies at each height, which is where its beds end
  const levelsOf = seed => {
    const { position: p, normal: n } = beddedOutcrop(seed, false, { shape: { scree: 0, dip: 0 } }).attributes,
      levels = new Map();
    let low = Infinity;
    for (let i = 0; i < p.count; i++) {
      low = Math.min(low, p.getY(i));
      const level = Math.round(p.getY(i) * 50);
      if (n.getY(i) > 0.9) levels.set(level, (levels.get(level) ?? 0) + 1);
    }
    assert.ok(Math.abs(low + 0.18) < 0.03, `the foot of ${seed} is at ${low}`);
    return [...levels].sort((a, b) => a[0] - b[0]).join(' ');
  };
  assert.equal(new Set([11, 23, 37, 41, 53].map(levelsOf)).size, 5);
});

test('a worn stone shows no edges of its skin, and one freshly broken keeps them', () => {
  // how far the light turns at a corner between the faces that meet there, on the average over the whole stone, radians
  const turned = made => {
    const { position, normal } = stoneShape(made, { seed: 9, family: 1 }).attributes,
      corners = new Map();
    for (let i = 0; i < position.count; i++) {
      const key = [position.getX(i), position.getY(i), position.getZ(i)].map(v => v.toFixed(4)).join();
      corners.set(key, [...(corners.get(key) ?? []), new THREE.Vector3().fromBufferAttribute(normal, i)]);
    }
    let sum = 0;
    for (const met of corners.values()) sum += Math.max(...met.flatMap(a => met.map(b => a.angleTo(b))));
    return sum / corners.size;
  };
  assert.ok(turned('boulder') < 0.05, `a boulder's light turns by ${turned('boulder')}`);
  assert.ok(turned('field') < 0.42, `a field stone's by ${turned('field')}`);
  assert.ok(turned('broken') > 0.5, `a broken one's by ${turned('broken')}`);
});

test('a stone seen from further off costs fewer triangles, and gravel the fewest', () => {
  const form = { square: 2.8, long: 1, high: 0.7, deep: 0.88, wander: 0.4 },
    counts = [0, 1, 2].map(detail => trianglesOf(wornStone(detail, 3, form)));
  assert.ok(counts[0] < 36 && counts[1] < 110 && counts[2] < 340, counts.join(', '));
  assert.ok(counts[0] < counts[1] && counts[1] < counts[2]);
  assert.ok(trianglesOf(gravelStone('broken')) < 36);
  assert.ok(trianglesOf(createUnitShapes().rock) <= 130);
  assert.ok(trianglesOf(beddedOutcrop(11, true)) < trianglesOf(beddedOutcrop(11)) * 0.6);
});

test('a family is laid by the place: the builder and the instanced placer choose the same stone there', () => {
  const { rock } = createUnitShapes(),
    { kin } = stoneFamily(rock),
    builder = new GB(),
    places = Array.from({ length: 40 }, (_, i) => [i * 1.7, 0, (i * 5.3) % 11]);
  assert.equal(new Set(kin).size, 5);
  for (const place of places) builder.add(rock, [1, 1, 1], TRS(...place, 1, 1, 1));
  places.forEach(([x, y, z], i) => {
    const [from, to] = [builder.stones[i * 2], builder.stones[i * 2 + 1]];
    assert.equal(to - from, kin[stoneIndexAt(5, x, z, y)].attributes.position.array.length);
  });
  const mesh = placeInstances({
    geometry: rock,
    material: new THREE.MeshBasicMaterial(),
    capacity: 40,
    place: put => places.forEach(place => put(TRS(...place, 1, 1, 1), [0.5, 0.5, 0.5])),
  });
  let drawn = 0;
  const shapes = new Set();
  mesh.traverse(one => {
    drawn += one.count;
    shapes.add(one.geometry.attributes.position.array);
    assert.equal(one.instanceColor.count, one.count);
  });
  assert.equal(drawn, 40);
  assert.ok(shapes.size > 3, `${shapes.size} shapes for 40 stones`);
});

// How far the lowest that lies toward each of eight sides is over the ground there, at the worst side: along the edges too, as a
// coarse stone has no corner on some sides.
function clearance(positions, from, to, groundAt) {
  const sides = new Array(8).fill(Infinity),
    middle = [0, 0],
    at = [0, 0, 0];
  for (let i = from; i < to; i += 3) {
    middle[0] += (positions[i] * 3) / (to - from);
    middle[1] += (positions[i + 2] * 3) / (to - from);
  }
  for (let i = from; i < to; i += 9)
    for (let c = 0; c < 9; c += 3)
      for (let w = 0; w < 1; w += 0.25) {
        for (let k = 0; k < 3; k++) at[k] = positions[i + c + k] * (1 - w) + positions[i + ((c + 3) % 9) + k] * w;
        const [dx, dz] = [at[0] - middle[0], at[2] - middle[1]];
        if (Math.hypot(dx, dz) < 0.22) continue;
        const side = Math.floor((Math.atan2(dz, dx) / Math.PI + 1) * 4) % 8;
        sides[side] = Math.min(sides[side], at[1] - groundAt(at[0], at[2]));
      }
  return Math.max(...sides.filter(Number.isFinite));
}

test('stones laid level on a slope are turned and let down into it, merged or instanced; what stands on others stays', () => {
  const slope = (x, z) => 0.5 * x + 0.1 * z,
    { rock } = createUnitShapes(),
    laid = Array.from({ length: 30 }, (_, i) => [i * 3, slope(i * 3, 4) + 0.35, 4]),
    builder = new GB();
  for (const place of laid) builder.add(rock, [1, 1, 1], TRS(...place, 1, 1, 1));
  builder.add(rock, [1, 1, 1], TRS(0.1, laid[0][1] + 0.6, 4, 0.8, 0.8, 0.8));
  const top = builder.positions.slice(builder.stones[60], builder.stones[61]);
  assert.equal(settleStones(builder, slope), 30);
  assert.equal(settleStones(builder, slope), 0, 'each is let down once');
  for (let s = 0; s < 60; s += 2)
    assert.ok(clearance(builder.positions, builder.stones[s], builder.stones[s + 1], slope) < 0.06, `stone ${s / 2} hangs`);
  assert.deepEqual(builder.positions.slice(builder.stones[60], builder.stones[61]), top, 'a stone on another stone moved');

  const group = new THREE.Group();
  group.position.set(100, 3, -20);
  const mesh = placeInstances({
      geometry: rock,
      material: new THREE.MeshBasicMaterial(),
      capacity: 30,
      parent: group,
      place: put => laid.forEach(([x, y, z]) => put(TRS(x, y, z, 1, 1, 1))),
    }),
    worldSlope = (x, z) => slope(x - 100, z + 20) + 3;
  assert.equal(settleStonesUnder(group, worldSlope), 30);
  assert.equal(settleStonesUnder(group, worldSlope), 0);
  const matrix = new THREE.Matrix4();
  mesh.traverse(one => {
    for (let i = 0; i < one.count; i++) {
      one.getMatrixAt(i, matrix);
      const placed = one.geometry.clone().applyMatrix4(matrix.premultiply(one.matrixWorld)).attributes.position.array;
      assert.ok(clearance(placed, 0, placed.length, worldSlope) < 0.06);
    }
  });
});

test('a ledge set too deep in a slope is lifted until its beds are seen, its foot still in the ground, and never turned', () => {
  const steep = x => 0.4 * x,
    ledge = beddedOutcrop(11),
    lay = down =>
      placeInstances({
        geometry: ledge,
        material: new THREE.MeshBasicMaterial(),
        capacity: 1,
        parent: new THREE.Group(),
        place: put => put(TRS(10, steep(10) - down, 0, 8, 5, 6)),
      });
  const deep = lay(2.4),
    level = lay(1.1),
    before = deep.instanceMatrix.array.slice();
  assert.equal(settleStonesUnder(deep.parent, steep), 1);
  assert.equal(settleStonesUnder(level.parent, steep), 0, 'one that is seen well stays');
  const after = deep.instanceMatrix.array;
  assert.ok(after[13] > before[13] + 0.1 && after[13] < steep(10));
  after.forEach((value, i) => i === 13 || assert.equal(value, before[i]));
  const placed = ledge.clone().applyMatrix4(new THREE.Matrix4().fromArray(after));
  placed.computeBoundingBox();
  assert.ok(placed.boundingBox.min.y < steep(10 - 4), 'its foot is in the ground downhill');
});

test('a high ledge is not lifted until the narrow foot of a corner comes out downhill', () => {
  const slantwise = (x, z) => 0.3 * (x + z), // as it stood on a shoulder of a hill, twelve metres long
    parent = new THREE.Group(),
    laid = placeInstances({
      geometry: beddedOutcrop(37, true, { shape: { scree: 0, foot: -0.6 } }),
      material: new THREE.MeshBasicMaterial(),
      capacity: 1,
      parent,
      place: put => put(TRS(0, -1.5, 0, 12.9, 5.5, 9.3, 0.6)),
    });
  settleStonesUnder(parent, slantwise);
  const placed = laid.geometry.clone().applyMatrix4(new THREE.Matrix4().fromArray(laid.instanceMatrix.array));
  placed.computeBoundingBox();
  const { min, max } = placed.boundingBox;
  assert.ok(min.y < slantwise(-3.8, -3.8) - 0.3 * (max.y - min.y), 'a third of it is under the lowest ground round it');
});

test('a ledge on a hillside is let down, and drawn out downward, until its foot is in the ground on the lower side too', () => {
  const steep = x => 0.9 * x,
    parent = new THREE.Group(),
    laid = placeInstances({
      geometry: beddedOutcrop(37, true, { shape: { scree: 0, foot: -0.6 } }),
      material: new THREE.MeshBasicMaterial(),
      capacity: 1,
      parent,
      place: put => put(TRS(4, steep(4) - 0.5, 0, 10, 5, 7)),
    }),
    before = laid.instanceMatrix.array.slice(),
    boxNow = matrix => {
      const placed = laid.geometry.clone().applyMatrix4(new THREE.Matrix4().fromArray(matrix));
      placed.computeBoundingBox();
      return placed.boundingBox;
    },
    { min: footBefore, max: topBefore } = boxNow(before);
  assert.ok(footBefore.y > steep(4 - 4.2), 'as it was laid, its foot stood clear downhill');
  assert.equal(settleStonesUnder(parent, steep), 1);
  const { min, max } = boxNow(laid.instanceMatrix.array);
  assert.ok(min.y < steep(4 - 4.2), `its foot at ${min.y.toFixed(2)} is in the ground downhill`);
  assert.ok(max.y > topBefore.y - 1e-4, 'its top, already low, is let down no further');
  for (const i of [0, 2, 8, 10, 12, 14]) assert.equal(laid.instanceMatrix.array[i], before[i], 'and it stands where it stood');
});

test('a ledge over a brink is drawn smaller about the point it stands on, until no foot of it hangs over the drop', () => {
  const brink = x => (x < 0 ? 0 : -7 * Math.min(x, 3)), // level, and three metres on twenty-one metres down
    parent = new THREE.Group(),
    laid = placeInstances({
      geometry: beddedOutcrop(37, true, { shape: { scree: 0, foot: -0.6 } }),
      material: new THREE.MeshBasicMaterial(),
      capacity: 1,
      parent,
      place: put => put(TRS(-3, -1, 0, 12, 5, 7)),
    });
  assert.equal(settleStonesUnder(parent, brink), 1);
  const placed = laid.geometry.clone().applyMatrix4(new THREE.Matrix4().fromArray(laid.instanceMatrix.array));
  placed.computeBoundingBox();
  const { min, max } = placed.boundingBox;
  assert.ok(max.x - min.x < 9 && max.x - min.x > 3, `it is ${(max.x - min.x).toFixed(1)} m long now`);
  assert.ok(min.x < -3 && max.x > -3 && max.y > 0, 'where it stood, and still to be seen');
  assert.ok(min.y < brink(-3 + 0.42 * (max.x - min.x)), 'its foot is in the ground on the side of the drop');
});

test('a mass of rock drawn out tall comes to a narrow end, where a stone would be a box', () => {
  const { mass, rock } = createUnitShapes(),
    endOf = geometry => {
      geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox,
        p = geometry.attributes.position,
        near = min.y + (max.y - min.y) * 0.08;
      let wide = 0;
      for (let i = 0; i < p.count; i++) if (p.getY(i) < near) wide = Math.max(wide, Math.hypot(p.getX(i), p.getZ(i)));
      return (2 * wide) / (max.x - min.x);
    };
  for (const one of stoneFamily(mass).kin) assert.ok(endOf(one) < 0.92, `its end is ${endOf(one).toFixed(2)} of its width`);
  for (const one of stoneFamily(rock).kin) assert.ok(endOf(one) > 1);
});

test('what hangs high over the ground stays there, however tall it is, and so does every piece of a mass', () => {
  const { mass, rock } = createUnitShapes(),
    level = () => 0,
    lowestOf = (shape, y) => {
      const builder = new GB().add(shape, [1, 1, 1], TRS(0, y, 0, 20, 190, 20));
      settleStones(builder, level);
      let low = Infinity;
      for (let i = 1; i < builder.count; i += 3) low = Math.min(low, builder.positions[i]);
      return low;
    };
  assert.ok(Math.abs(lowestOf(rock, 135) - (135 - 0.3 * 190)) < 0.01, 'a tall stone that hangs is not let down');
  assert.ok(Math.abs(lowestOf(mass, 135) - (135 - 0.3 * 190)) < 0.01);
  assert.ok(Math.abs(lowestOf(mass, 58) - 1) < 0.01, 'a piece of a mass stays where it was built, near the ground too');
  assert.ok(lowestOf(rock, 58) < 0, 'a stone just off its ground is');
});
