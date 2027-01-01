import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { roomAround, standWithSolids } from '../geometry/towns/drive-things.js';
import { standFitting } from '../geometry/towns/feet-on-ground.js';
import { buildMeshFence } from '../geometry/towns/mesh-fence.js';
import { buildFitting } from '../geometry/towns/street-fittings.js';
import { insidePolygon } from '../math/plane/polygon.js';

const cornersOf = faces => {
    const { position, faces: count } = faces.parts();
    return Array.from({ length: count * 4 }, (_, i) => [...position.slice(i * 3, i * 3 + 3)]);
  },
  made = row => {
    const faces = new CityFaces();
    buildFitting(faces, { x: 0, y: 0, z: 0, ax: 1, az: 0, pick: 0.5, ...row });
    return cornersOf(faces);
  },
  span = (corners, axis) => [Math.min(...corners.map(p => p[axis])), Math.max(...corners.map(p => p[axis]))];

test('a guard cabin keeps its size, bears its word on the front, and its door swings out of its left side', () => {
  const shut = made({ kind: 'guardCabin', wide: 2.6, deep: 1.8, high: 2.3 }),
    lettered = made({ kind: 'guardCabin', wide: 2.6, deep: 1.8, high: 2.3, text: 'GÜVENLİK' }),
    open = made({ kind: 'guardCabin', wide: 2.6, deep: 1.8, high: 2.3, door: Math.PI / 2 });
  assert.ok(Math.abs(span(shut, 1)[1] - 2.44) < 0.02);
  assert.ok(span(shut, 1)[0] < 0, 'it stands in the ground, not over it');
  const [left, right] = span(shut, 0);
  assert.ok(left > -1.4 && right < 1.4);
  assert.ok(lettered.length > shut.length && lettered.slice(0).every(([, , z]) => z < 0.96));
  assert.ok(span(open, 0)[0] < -1.95 && span(open, 0)[1] === right);
});

test('flexible posts stand in a row about their middle, none taller than told', () => {
  const posts = made({ kind: 'flexPosts', count: 4, apart: 2, high: 0.8 }),
    feet = new Set(posts.filter(([, y]) => y < 0.01).map(([x]) => Math.round((x + 3) / 2)));
  assert.deepEqual([...feet].sort(), [0, 1, 2, 3]);
  assert.ok(Math.abs(span(posts, 1)[1] - 0.8) < 1e-6);
});

test('a mesh fence on a low wall stands on its coping and both follow the slope', () => {
  const faces = new CityFaces(),
    heightAt = x => x * 0.1,
    wall = { high: 0.9, thick: 0.4, stuff: ['stone', 0x9a9184, 0.5] },
    { panels, solids } = buildMeshFence(faces, { line: [[0, 0], [12, 0]], high: 1.5, wall, heightAt }); // prettier-ignore
  for (const { foot, top } of panels)
    for (const [i, [x, y]] of foot.entries()) {
      assert.ok(Math.abs(y - heightAt(x) - 0.95) < 1e-6);
      assert.ok(Math.abs(top[i][1] - heightAt(x) - 0.9 - 1.47) < 1e-6);
    }
  const corners = cornersOf(faces),
    coping = corners.filter(([, , z]) => Math.abs(Math.abs(z) - 0.2) < 1e-6);
  assert.ok(coping.some(([x, y]) => x > 11.9 && Math.abs(y - 2.1) < 1e-6) && coping.some(([x, y]) => x < 0.1 && y < 0));
  assert.ok(solids.every(({ points, y0 }) => y0 < 0.9 && points.some(([, z]) => Math.abs(z) > 0.19)));
  assert.throws(() => buildMeshFence(new CityFaces(), { line: [[0, 0], [12, 0]], wall, gates: [{ at: 3 }] }), /no gates/); // prettier-ignore
});

test('a guide pylon has its head on one side only, and the broad faces of the head look out', () => {
  const faces = new CityFaces();
  buildFitting(faces, { kind: 'guidePylon', x: 0, y: 0, z: 0, ax: 1, az: 0, pick: 0.5, high: 6, wide: 1.4, head: [2.3, 1.2], text: 'B' });
  const corners = cornersOf(faces),
    [left, right] = span(corners, 0);
  assert.ok(Math.abs(left + 3) < 1e-3 && right < 0.9);
  assert.ok(Math.abs(span(corners, 1)[1] - 6) < 1e-6);
  const { normal } = faces.parts();
  let broad = 0;
  for (let i = 0; i < corners.length; i += 4) {
    const quad = corners.slice(i, i + 4);
    if (quad.some(([x, , z]) => x > -0.71 || Math.abs(z - quad[0][2]) > 1e-6)) continue;
    broad++;
    assert.ok(normal[i * 4 + 2] * quad[0][2] > 0, `a face at ${quad[0]} looks inwards`);
  }
  assert.ok(broad >= 14);
});

test('the things of a gate stop one where their rows say so, and keep planting off', () => {
  const rows = [
      { kind: 'gatePost', x: 5, z: 2, ax: 0, az: 1, room: 1, solid: [0.5, 0.2, 1.3] },
      { kind: 'cones', x: 7, z: 2, ax: 1, az: 0 },
      { kind: 'boom', x: 0, z: 0, ax: 1, az: 0, long: 6 },
    ],
    solids = standWithSolids(rows, row => ({ ...row, y: 2 }));
  assert.deepEqual([solids[0].y0, solids[0].y1], [1.5, 3.3]);
  // it is turned with its row: its breadth lies along z
  assert.ok(Math.abs(span(solids[0].points, 0)[1] - 5.2) < 1e-6 && Math.abs(span(solids[0].points, 1)[1] - 2.5) < 1e-6);
  assert.ok(solids.length > 2 && solids.slice(1).some(({ points }) => span(points, 0)[1] > 5.9), 'the bar stops one to its end');
  assert.equal(standWithSolids([{ ...rows[2], solid: [0.2, 0.2, 1] }], row => ({ ...row, y: 0 })).length, 1, 'its own word goes first');
  const [post, bar] = roomAround(rows);
  assert.equal(roomAround(rows).length, 2);
  assert.ok(Math.abs(span(post, 0)[1] - 6) < 0.05 && span(bar, 0)[1] > 9.9 && span(bar, 0)[0] < -3.9);
});

test('a delivered cabin stays level on its skids even across a sloping drive', () => {
  const row = { kind: 'guardCabin', x: 0, z: 0, ax: 0.8, az: 0.6, pick: 0.5, door: 1.7 },
    flat = made(row),
    slope = (x, z) => x * 0.12 - z * 0.04;
  for (const heightAt of [() => 0, slope]) {
    const faces = new CityFaces();
    standFitting(faces, row, { heightAt });
    const built = cornersOf(faces),
      lift = span(built, 1)[1] - span(flat, 1)[1];
    if (heightAt !== slope) assert.deepEqual(built, flat);
    for (const [i, [x, y, z]] of built.entries()) {
      const change = flat[i][1] < 0 ? heightAt(x, z) : lift;
      assert.ok(Math.abs(y - flat[i][1] - change) < 1e-5, 'only the buried ends follow the slope');
    }
  }
});

test('guard platforms stop a visitor at the rail but leave the stair open on any side', () => {
  const row = { kind: 'guardHouse', wide: 4, deep: 4, high: 3, x: 10, z: 6, ax: 0, az: 1, pick: 0.5 },
    build = (item, faces = new CityFaces()) => standWithSolids([item], r => standFitting(faces, r, { heightAt: x => 0.03 * x }));
  for (const [side, dx, dz] of [
    ['front', -1, 0],
    ['right', 0, 1],
    ['back', 1, 0],
    ['left', 0, -1],
  ]) {
    const platform = { high: 0.6, out: [1, 1, 1, 1], rail: {}, steps: { side, at: 0, wide: 2, count: 2, tread: 0.3 } },
      faces = new CityFaces(),
      solids = build({ ...row, platform }, faces),
      top = (along, across = 0) =>
        Math.max(
          ...solids.filter(s => insidePolygon(s.points, 10 + dx * along - dz * across, 6 + dz * along + dx * across)).map(s => s.y1),
        ),
      base = 0.03 * (10 + 3.6 * dx);
    for (const [d, rise] of [
      [0, 3.74],
      [2.92, 0.6],
      [3.15, 0.4],
      [3.45, 0.2],
    ])
      assert.ok(Math.abs(top(d) - base - rise) < 1e-5, side + ' at ' + d + ' top ' + top(d));
    const foot = cornersOf(faces).filter(([x, , z]) => Math.abs((x - 10) * dx + (z - 6) * dz - 3.6) < 1e-5);
    assert.ok(Math.abs(span(foot, 1)[1] - top(3.45)) < 1e-5, 'the outside edge of the bottom step lies on its solid');
    assert.ok(top(2.92, 1.5) > base + 1.6);
    assert.equal(top(3.7), -Infinity);
  }
  const plain = build({ ...row, scale: 2 });
  assert.equal(plain.length, 1);
  assert.deepEqual(span(plain[0].points, 0), [6, 14]);
});
