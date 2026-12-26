/** Ground cut, split and strewn: a wall of black glass, cuttings over a trail, a tilled bed, shingle, splits in ice and what they flung out, and the dead of
 * a battlefield. */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { GB } from '../geometry/builder/builder.js';
import { glassCut } from '../geometry/land/glass-cut.js';
import { buildFlungIce, buildRadialSplits } from '../geometry/land/ice-shards.js';
import { planShingle } from '../geometry/land/shingle.js';
import { tilledBed } from '../geometry/land/tilled-bed.js';
import { trailCuttings } from '../geometry/land/trail-cuttings.js';
import { mulberry32 } from '../math/numbers/random.js';
import { boatLine, spiralPoints } from '../math/plane/ways.js';
import { layBodies, skylitEdges } from '../rendering/props/fallen-bodies.js';

const spanOf = ({ p }) =>
  [0, 1, 2].map(axis => {
    let [low, high] = [Infinity, -Infinity];
    for (let i = axis; i < p.length; i += 3) [low, high] = [Math.min(low, p[i]), Math.max(high, p[i])];
    return [low, high];
  });

test('a cut of black glass is one upright face under its crest, with its figures behind it', () => {
  const build = more => {
    const into = Object.fromEntries(['glass', 'smoke', 'shades', 'rock'].map(name => [name, new GB()]));
    return { into, ...glassCut(into, { x: 100, z: 50, ground: 10, high: 9, random: mulberry32(3), ...more }) };
  };
  const { into, point, crest, half } = build({}),
    [x, y, z] = spanOf(into.glass);
  assert.ok(x[1] - x[0] < 1e-6 && x[0] === 100, 'upright');
  assert.ok(y[1] > 16 && y[1] < 21 && y[0] === 1);
  assert.ok(half === 11.7 && Math.abs(z[0] - 38.3) < 1e-4 && Math.abs(z[1] - 61.7) < 1e-4);
  assert.deepEqual(point(0, 0, crest(0.5)).slice(0, 1), [100]);
  assert.ok(spanOf(into.shades)[0][0] > 100.2, 'within the glass');
  assert.ok(spanOf(build({ side: -1 }).into.shades)[0][1] < 99.8, 'the other way about');
  assert.equal(build({ figures: 0 }).into.shades.count, 0);
  assert.ok(spanOf(build({ recess: 3 }).into.shades)[0][0] > 103);
});

test('outcrops stand on the uphill side of a trail only, the largest highest up', () => {
  const ground = x => Math.max(0, x) * 0.8,
    told = { ground, random: mulberry32(2) },
    places = trailCuttings([[0, 0], [0, -200]], told); // prettier-ignore
  assert.ok(places.length > 40);
  for (const { x, z, size, course } of places) {
    assert.ok(x > 8 && z < 5 && z > -205);
    assert.ok(size > 0 && size <= 12 * (1 - course / 4) + 1e-9);
  }
  assert.equal(trailCuttings([[0, 0], [0, -200]], { ...told, taken: () => true }).length, 0); // prettier-ignore
  assert.equal(trailCuttings([[0, 0], [0, -200]], { ...told, ground: () => 0 }).length, 0, 'none on the level'); // prettier-ignore
});

test('a tilled bed lies on its ground in as many ridges as it is told', () => {
  const bed = new GB();
  tilledBed(bed, { x: 10, z: 0, wide: 20, deep: 12, rows: 10, high: 0.2, lift: 0.05, bend: 0, ground: x => x / 10 });
  const [x, , z] = spanOf(bed);
  assert.deepEqual([x, z].map(span => span.map(Math.round)), [[0, 20], [-6, 6]]); // prettier-ignore
  const over = Array.from({ length: bed.p.length / 3 }, (_, i) => bed.p[i * 3 + 1] - bed.p[i * 3] / 10);
  assert.ok(Math.abs(Math.min(...over) - 0.05) < 1e-6 && Math.abs(Math.max(...over) - 0.25) < 1e-6);
});

test('shingle lies in the band the water wets and the bank over it, darker below the tide line', () => {
  const { count, matrices, colours } = planShingle({
    ...{ area: [-20, -20, 20, 20], ground: (x, z) => z * 0.1, level: 0, count: 800, random: mulberry32(8) },
    look: { wet: [0x000000], dry: [0xffffff], vary: 0 },
  });
  assert.ok(count > 500);
  for (let i = 0; i < count; i++) {
    const y = matrices[i * 16 + 13];
    assert.ok(y > -0.2 && y < 2.3);
    assert.equal(colours[i * 3] > 0.5, y >= 1.15);
  }
});

test('ice splits outward and flings its blocks round about, and leaves a way clear', () => {
  const seams = new GB(),
    blocks = new GB(),
    told = { ground: () => 3, random: mulberry32(5) };
  buildRadialSplits(seams, { x: 0, z: 0 }, { ...told, count: 8, reach: [10, 12] });
  const [x, y] = spanOf(seams);
  assert.ok(x[1] > 7 && x[1] < 13 && Math.abs(y[0] - 3.037) < 1e-6);
  const lie = buildFlungIce(blocks, { x: 100, z: 0 }, { ...told, count: 200, but: u => Math.abs(u) < 4 });
  assert.ok(lie.length > 100 && lie.length < 200);
  assert.ok(lie.every(({ x: at }) => Math.abs(at - 100) >= 4 && Math.abs(at - 100) <= 43));
});

test('stones set as a boat keep to its outline, and tiles along a spiral are a step apart', () => {
  const stones = boatLine({ long: 20, wide: 4, count: 9 });
  assert.equal(stones.length, 18);
  assert.equal(Math.max(...stones.map(({ aside }) => aside)), 2);
  assert.ok(stones.every(({ ahead }) => Math.abs(ahead) <= 8.001));
  assert.ok(stones[0].aside < 0 && stones[0].turn < 0 && stones[4].turn === 0);
  const tiles = spiralPoints({ from: 2, to: 6, grows: 0.1, step: 0.5 });
  for (let i = 1; i < tiles.length; i++) {
    const far = Math.hypot(tiles[i].x - tiles[i - 1].x, tiles[i].z - tiles[i - 1].z);
    assert.ok(far > 0.48 && far < 0.52, `${far}`);
  }
  assert.ok(tiles.length > 200 && Math.hypot(tiles.at(-1).x, tiles.at(-1).z) <= 6);
});

test('bodies lie tipped with their slope, each at its own size, in one draw', () => {
  const parent = new THREE.Group(),
    material = new THREE.MeshBasicMaterial(),
    [at, up, turn, size] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()],
    field = layBodies({
      ...{ parent, geometry: new THREE.BoxGeometry(), material, places: [[0, 0], [10, 5], [20, -5]], origin: { x: 100, z: 0 } }, // prettier-ignore
      ...{ ground: x => x * 0.5, random: mulberry32(4), size: [2, 3], tip: 0 },
    });
  assert.equal(parent.children.length, 1);
  assert.equal(field.count, 3);
  const slope = new THREE.Vector3(-0.5, 1, 0).normalize(),
    lie = new THREE.Matrix4();
  for (let i = 0; i < 3; i++) {
    field.getMatrixAt(i, lie);
    lie.decompose(at, turn, size);
    assert.ok(Math.abs(at.x - 100 - i * 10) < 1e-4 && Math.abs(at.y - i * 5) < 1e-4);
    assert.ok(size.x >= 2 && size.x <= 3);
    assert.ok(up.set(0, 1, 0).applyQuaternion(turn).distanceTo(slope) < 1e-4, 'square to its slope');
  }
  const body = { normal: [127, 0, 0, -127, 0, 0], color: new Uint8Array([100, 100, 100, 100, 100, 100]) };
  skylitEdges(20, [0.5, 0.5, 1])(body);
  assert.deepEqual([...body.color], [110, 110, 120, 100, 100, 100]);
});
