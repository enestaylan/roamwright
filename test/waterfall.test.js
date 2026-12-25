import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { WATERFALL_SHAPE, fallReaches, waterfallArrays } from '../geometry/land/waterfall.js';
import { streamGeometry } from '../geometry/land/stream.js';
import { createFallMaterials, createWaterfalls } from '../rendering/water/falling-water.js';
import { createRiverFalls } from '../rendering/water/river-falls.js';

// A river 8 m wide that runs level, drops 40 m over 10 m of its way, runs level again and drops 1.6 m at a weir.
const WIDTH = 8,
  points = Array.from({ length: 101 }, (_, i) => [i * 2, 0]),
  levelAt = x => (x < 60 ? 50 : x < 70 ? 50 - (x - 60) * 4 : x < 150 ? 10 : x < 152 ? 10 - (x - 150) * 0.8 : 8.4),
  levels = points.map(([x]) => levelAt(x)),
  ground = (x, z) => levelAt(x) - 1.2 + Math.max(0, Math.abs(z) - 5) * 1.5,
  make = (options = {}) =>
    waterfallArrays({ points, levels, reach: fallReaches(points, levels)[0], width: WIDTH, ground, seed: 4, ...options });

test('a river falls where it leaves its bed, and a weir is no fall', () => {
  const reaches = fallReaches(points, levels);
  assert.deepEqual(reaches, [{ from: 60, to: 70, top: 50, foot: 10 }]);
  assert.equal(fallReaches(points, levels, { least: 0.5 }).length, 2);
  // a short level step in it is one fall with it
  const stepped = points.map((_, i) => 50 - (i < 10 ? i * 2 : i < 13 ? 20 : i < 20 ? 20 + (i - 13) * 2 : 34));
  assert.equal(fallReaches(points, stepped).length, 1);
});

test('the water falls no faster than it can, never under the rock, and lands in its pool', () => {
  const { water } = make(),
    corners = water.position.length / 3 / 2, // the veil is the second half
    top = 50.1;
  let lowest = Infinity;
  for (let v = 0; v < corners; v++) {
    const [x, y, z] = water.position.subarray(v * 3, v * 3 + 3),
      [, age, broken, whole] = water.fall.subarray(v * 4, v * 4 + 4);
    if (x > 60) assert.ok(y >= ground(x, z) - 1e-3, `${y} under the rock ${ground(x, z)}`);
    assert.ok(y >= 10 && y <= top);
    // what falls for `age` seconds has come down no more than half g t squared, with the metres it ran at the lip
    assert.ok(top - y <= 0.5 * 9.81 * age * age + 12 * age + 0.2);
    assert.ok(broken >= 0 && broken <= 1 && whole >= 0 && whole <= 1);
    lowest = Math.min(lowest, y);
  }
  assert.ok(lowest < 10.2);
});

test('it widens as it drops, is ruffled at the lip and white below, and has no straight edge', () => {
  const { water } = make(),
    across = water.fall.findIndex((metres, i) => i > 0 && i % 4 === 0 && metres <= water.fall[0]) / 4, // to where the next row begins
    rows = water.position.length / 3 / 2 / across,
    row = i => ({
      left: water.position[i * across * 3 + 2],
      right: water.position[((i + 1) * across - 1) * 3 + 2],
      y: water.position[(i * across + (across >> 1)) * 3 + 1],
    }),
    wide = i => row(i).right - row(i).left;
  const lip = Array.from({ length: rows }, (_, i) => i).findLast(i => row(i).y > 48.5),
    low = Array.from({ length: rows }, (_, i) => i).find(i => row(i).y < 16);
  assert.ok(wide(low) > wide(lip) * 1.25, `${wide(low)} against ${wide(lip)}`);
  const middle = i => water.fall[(i * across + (across >> 1)) * 4 + 2];
  assert.ok(middle(lip) < 0.65 && middle(low) > 0.95);
  const edges = Array.from({ length: low - lip }, (_, i) => row(lip + i + 1).right - row(lip + i).right);
  assert.ok(edges.some(step => step < 0) && edges.some(step => step > 0.05)); // it goes in as well as out
  for (let i = 0; i < rows; i++) assert.equal(water.fall[i * across * 4 + 3], 0); // and comes to nothing at its edges
});

test('the skin of wet rock lies on the rock with its outer side out', () => {
  const { position, damp, index } = make().wet,
    at = v => position.subarray(v * 3, v * 3 + 3);
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => at(index[i + k]));
    assert.ok((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > -1e-6); // its normal is turned up
  }
  for (let v = 0; v < damp.length; v++) assert.ok(damp[v] < 0.05 || at(v)[1] > ground(at(v)[0], at(v)[2]) - 0.6);
  assert.ok(damp.some(d => d > 0.9));
});

test('it runs whole down a cliff whose rock stands out to one side', () => {
  const prow = (x, z) => ground(x, z) + (x > 60 && x < 70 ? z * 1.5 : 0),
    { water } = make({ ground: prow }),
    across = water.fall.findIndex((metres, i) => i > 0 && i % 4 === 0 && metres <= water.fall[0]) / 4,
    corners = water.position.length / 6;
  for (let v = across >> 1; v < corners; v += across) {
    const x = water.position[v * 3];
    if (x > 62.5 && x < 67.5) for (const aside of [-across >> 2, across >> 2]) assert.ok(water.fall[(v + aside) * 4 + 3] > 0.3);
  }
});

test('the same seed makes the same fall and another makes another', () => {
  assert.deepEqual(make().water.position, make().water.position);
  assert.notDeepEqual(make().water.position, make({ seed: 5 }).water.position);
});

test('a fall from the very source and a fall of a whole mountain hold to their bounds', () => {
  const steep = points.map((_, i) => 500 - i * 4),
    { water, mist, stones, wet } = waterfallArrays({
      points,
      levels: steep,
      reach: fallReaches(points, steep)[0],
      width: 34,
      ground: x => 499 - x * 2,
    });
  for (const list of [water.position, water.fall, mist.at, mist.puff, wet.position, wet.damp]) assert.ok(list.every(Number.isFinite));
  assert.ok(stones.every(Number.isFinite) && stones.length % 9 === 0);
  assert.ok(water.index.length / 3 < 20000);
});

test('the river gives way at its fall, runs white under it and settles', () => {
  const falls = fallReaches(points, levels),
    river = streamGeometry(points, WIDTH, t => levels[Math.round(t * 100)], levels, { banks: { ground, reach: 3 }, falls }),
    { aBank, aFlow, position } = river.attributes,
    at = x => {
      for (let v = 4; v < position.count; v += 9) if (position.getX(v) >= x - 1e-3) return v; // the middle of the river
    };
  assert.equal(aBank.getY(at(64)), 0);
  assert.ok(aBank.getY(at(40)) === 1 && aBank.getY(at(80)) === 1);
  assert.ok(aFlow.getZ(at(74)) > 0.6 && aFlow.getZ(at(140)) < 0.15);
  // it gives way in short steps, however far apart the river's own points lie
  const sparse = points.filter((_, i) => i % 15 === 0),
    coarse = streamGeometry(
      sparse,
      WIDTH,
      t => levelAt(t * 180),
      sparse.map(([x]) => levelAt(x)),
      { banks: { ground, reach: 3 }, falls },
    );
  let going = 0;
  for (let v = 4; v < coarse.attributes.position.count; v += 9) {
    const there = coarse.attributes.aBank.getY(v);
    if (there > 0 && there < 1 && coarse.attributes.position.getX(v) > 40) going++;
  }
  assert.ok(going >= 3);
});

test('falls seen together are drawn as one mesh of each kind, by one clock', () => {
  const parent = new THREE.Group(),
    time = { value: 3 },
    materials = createFallMaterials({ time }),
    river = { points, levels, width: WIDTH },
    shape = { least: 0.5 },
    falls = createWaterfalls({ parent, rivers: [river, { ...river, seed: 4 }], ground, materials, shape, layer: 1 });
  assert.deepEqual(
    falls.reaches.map(reaches => reaches.length),
    [2, 2],
  );
  assert.equal(parent.children.length, 3);
  // the water of each fall stands in the one mesh as it would by itself
  const { position, index } = waterfallArrays({ points, levels, reach: falls.reaches[0][1], width: WIDTH, ground, seed: 13, shape }).water,
    before = waterfallArrays({ points, levels, reach: falls.reaches[0][0], width: WIDTH, ground, seed: 0, shape }).water,
    [, water] = falls.meshes,
    corners = before.position.length / 3;
  assert.deepEqual(water.geometry.attributes.position.array.slice(corners * 3, corners * 3 + position.length), position);
  assert.deepEqual(
    [...water.geometry.index.array.slice(before.index.length, before.index.length + 30)],
    [...index.slice(0, 30)].map(corner => corner + corners),
  );
  assert.deepEqual(
    falls.meshes.map(mesh => mesh.layers.mask),
    [2, 2, 2],
    'a mirror may be spared them',
  );
  assert.equal(new Set(falls.meshes.map(mesh => mesh.material)).size, 3);
  for (const material of [materials.water, materials.mist]) {
    const shader = { uniforms: {}, vertexShader: '#include <common>', fragmentShader: '#include <common>' };
    material.onBeforeCompile(shader);
    assert.equal(shader.uniforms.uFall, time);
  }
  falls.dispose();
  assert.equal(parent.children.length, 0);
});

test('down a slope it breaks from ledge to ledge and parts round rock; down a cliff it does not', () => {
  const fallOver = slope => {
    const height = 60,
      ground = (x, z) => height - Math.min(height, Math.max(0, x) * slope) + 0.3 * Math.max(0, Math.abs(z) - 4),
      points = Array.from({ length: 60 }, (_, i) => [-60 + i * 3, 0]),
      levels = points.map(([x]) => ground(x, 0) + 0.3),
      [reach] = fallReaches(points, levels);
    return waterfallArrays({ points, levels, reach, width: 9, ground, seed: 5 });
  };
  // the water of its middle third on the way down: how white it runs, and the share of it the rock keeps bare
  const middleOf = ({ water: { position, fall } }) => {
    const white = [],
      left = [];
    for (let v = 0; v < position.length / 3; v++)
      if (fall[v * 4 + 2] <= 1 && Math.abs(fall[v * 4]) < 1.5 && position[v * 3 + 1] < 50 && position[v * 3 + 1] > 6) {
        white.push(fall[v * 4 + 2]);
        left.push(fall[v * 4 + 3]);
      }
    return { least: Math.min(...white), most: Math.max(...white), bare: left.filter(share => share < 0.1).length / left.length };
  };
  const slope = middleOf(fallOver(1.4)),
    cliff = middleOf(fallOver(20));
  assert.ok(slope.most > 0.85 && slope.least < 0.6, `white where it strikes and clear where it slides: ${slope.least} to ${slope.most}`);
  assert.ok(slope.bare > 0.02 && slope.bare < 0.5, `rock shows through it: ${slope.bare}`);
  assert.ok(cliff.least > 0.85, `white all the way through the air: ${cliff.least}`);
  assert.equal(cliff.bare, 0);
});

test('the falls of rivers that run by one clock share their materials, and each has boulders beside it', () => {
  const ground = x => 30 - Math.min(30, Math.max(0, x) * 3),
    points = Array.from({ length: 40 }, (_, i) => [-60 + i * 4, 0]),
    levels = points.map(([x]) => ground(x) + 0.3),
    rock = new THREE.MeshStandardMaterial(),
    addFalls = createRiverFalls({
      stone: { geometry: new THREE.BoxGeometry(), material: () => rock },
      colours: { wet: [0.2, 0.2, 0.2], dry: [0.4, 0.4, 0.4], driftwood: [0.4, 0.4, 0.4] },
    }),
    clock = { value: 0 },
    group = new THREE.Group(),
    river = { points, levels, width: 7 },
    reaches = addFalls(group, { rivers: [river], ground, clock });
  assert.equal(reaches[0].length, 1);
  assert.equal(group.children.filter(child => child.material === rock).length, 1, 'boulders of the rock it was given');
  const kinds = () => new Set(group.children.map(child => child.material)).size,
    before = kinds();
  addFalls(group, { rivers: [{ ...river, seed: 9 }], ground, clock });
  assert.equal(kinds(), before, 'a second river by the same clock brings no material');
  addFalls(group, { rivers: [river], ground, clock: { value: 0 } });
  assert.equal(kinds(), before + 3, 'another clock has water, wet rock and mist of its own');
  assert.deepEqual(addFalls(group, { rivers: [{ ...river, levels: points.map(() => 1) }], ground, clock }), [[]], 'a level river has none');
});
