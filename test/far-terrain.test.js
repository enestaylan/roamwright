import assert from 'node:assert/strict';
import test from 'node:test';
import { createFarTerrain, FAR_TERRAIN_KINDS } from '../geometry/land/far-terrain.js';
import { groundSkirtGeometry, groundSkirtGeometryAsync, groundSquareGeometry } from '../geometry/land/ground-square.js';
import { groundSquareArrays } from '../geometry/land/ground-square-arrays.js';

const ground = Object.freeze([105, 88, 79]);
const grid = {
  centerX: 50,
  centerZ: -30,
  size: 160,
  segments: 80,
  reach: 9000,
  heightAt: () => 4,
  tint: () => ground,
  landscape: { kind: 'mountains', seed: 11, relief: 92, range: 210, valley: 83, dunes: 11, fracture: 24 },
};

test('a seeded landscape keeps the authored ground and preserves sea and shore', () => {
  const land = createFarTerrain(grid, { ...grid.landscape, cover: (x, z) => (z > 0 ? 0 : 1) });
  for (const [x, z] of [
    [50, -30],
    [130, -100],
    [-30, -110],
    [700, 340],
  ]) {
    assert.equal(land.heightAt(x, z), 4);
    assert.deepEqual(land.tint(x, z, 4), ground);
  }
  const heights = [],
    colours = new Set();
  for (let x = -1200; x < 1200; x += 12) {
    const h = land.heightAt(x, -480);
    heights.push(h);
    colours.add(land.tint(x, -480, h).map(Math.round).join(','));
  }
  assert.ok(Math.max(...heights) - Math.min(...heights) > 40);
  assert.ok(colours.size > 60);
  assert.notEqual(land.heightAt(200, -900), createFarTerrain(grid, { ...grid.landscape, seed: 12 }).heightAt(200, -900));
});

test('plain profile keeps low relief and eroded mountains avoid needle slopes on coarse outer rings', () => {
  assert.ok(FAR_TERRAIN_KINDS.plain.relief < 20);
  const plain = createFarTerrain(grid, { kind: 'plain', seed: 7 });
  let minH = Infinity,
    maxH = -Infinity;
  for (let x = -2200; x <= 2200; x += 90) {
    for (let z = -2200; z <= 2200; z += 90) {
      const h = plain.heightAt(grid.centerX + x, grid.centerZ + z);
      if (h < minH) minH = h;
      if (h > maxH) maxH = h;
    }
  }
  assert.ok(maxH - minH < 45, `plain relief stayed gentle (span ${(maxH - minH).toFixed(1)} m)`);

  // Check outer-ring triangle slopes on a mountain skirt to confirm distance anti-aliasing removes needle spikes.
  const skirt = groundSkirtGeometry({
    ...grid,
    size: 400,
    segments: 120,
    reach: 6000,
    landscape: { kind: 'mountains', seed: 931, relief: 95, range: 240, scale: 420, valley: 150 },
  });
  const pos = skirt.attributes.position.array,
    idx = skirt.index.array;
  let maxOuterSlope = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3,
      b = idx[i + 1] * 3,
      c = idx[i + 2] * 3;
    const dist = Math.hypot((pos[a] + pos[b] + pos[c]) / 3 - grid.centerX, (pos[a + 2] + pos[b + 2] + pos[c + 2]) / 3 - grid.centerZ);
    if (dist < 1800) continue;
    for (const [u, v] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      const horiz = Math.hypot(pos[u] - pos[v], pos[u + 2] - pos[v + 2]);
      if (horiz > 1) {
        const slope = Math.abs(pos[u + 1] - pos[v + 1]) / horiz;
        if (slope > maxOuterSlope) maxOuterSlope = slope;
      }
    }
  }
  assert.ok(maxOuterSlope < 0.85, `outer mountain slopes stay eroded and smooth (max ${maxOuterSlope.toFixed(2)})`);
});

test('directional ranges rise on the chosen bearing while river and road carve and tint the plain', () => {
  const dirLand = createFarTerrain(grid, {
    kind: 'plain',
    seed: 19,
    relief: 10,
    range: 180,
    rangeBearing: 0,
    rangeArc: 1.2,
    river: { bearing: 0, offset: 360, width: 50, meander: 0, depth: 4, color: 0x204070 },
  });
  // Sample along +Z (bearing 0) vs -Z (opposite): the range rises along +Z only.
  let sumPos = 0,
    sumNeg = 0;
  for (let k = 0; k < 10; k++) {
    const d = 2200 + k * 240;
    sumPos += dirLand.heightAt(grid.centerX, grid.centerZ + d);
    sumNeg += dirLand.heightAt(grid.centerX, grid.centerZ - d);
  }
  assert.ok(sumPos / 10 - sumNeg / 10 > 30, 'range rises strongly on rangeBearing side');

  // River bed dips below flanking banks and shifts tint blue.
  const bankH = dirLand.heightAt(grid.centerX + 540, grid.centerZ - 600);
  const bedH = dirLand.heightAt(grid.centerX + 360, grid.centerZ - 600);
  const bedTint = dirLand.tint(grid.centerX + 360, grid.centerZ - 600, bedH);
  assert.ok(bedH < bankH, 'river carves below flanking bank');
  assert.ok(bedTint[2] > bedTint[0], 'river tint shifts toward water blue');
});

test('relief keeps matching rings, normals and bounded vertex counts through the worker and sliced paths', async () => {
  const square = groundSquareGeometry(grid);
  const options = { ...grid, square };
  const mesh = groundSkirtGeometry(options);
  const sliced = await groundSkirtGeometryAsync({ ...options, breathe: async () => {} });
  const { skirt } = groundSquareArrays(grid);
  assert.ok(skirt.position.length / 3 < 65535);
  for (const key of ['normal', 'position', 'color', 'uv']) {
    assert.deepEqual(mesh.attributes[key].array, sliced.attributes[key].array);
    assert.deepEqual(mesh.attributes[key].array, skirt[key]);
  }
  assert.deepEqual(mesh.index.array, skirt.index);
  for (let i = 0; i < 4 * grid.segments; i++) {
    assert.equal(skirt.position[i * 3 + 1], 4);
    assert.equal(skirt.normal[i * 3 + 1], 1);
  }
});

test('clumps sit on triangles and respect instance, distance and cover limits', async () => {
  const { landscapeCover } = await import('../rendering/land/landscape-cover.js');
  const { SphereGeometry, MeshBasicMaterial, Matrix4 } = await import('three');
  const shape = new SphereGeometry(),
    mat = new MeshBasicMaterial();
  const plane = groundSquareGeometry(grid);
  const options = { centerX: grid.centerX, centerZ: grid.centerZ, count: 32, aspect: 1, radius: 2 };
  const cover = landscapeCover(plane, shape, mat, options);
  assert.equal(cover.count, 32);
  const m = new Matrix4();
  for (let i = 0; i < cover.count; i++) {
    cover.getMatrixAt(i, m);
    assert.ok(m.elements[13] <= 4 && m.elements[13] > 3.45);
  }
  assert.equal(landscapeCover(plane, shape, mat, { ...options, clearance: 190 }), null);
  assert.equal(landscapeCover(plane, shape, mat, { ...options, cover: () => 0 }), null);
});

test('stone lies bare where a far slope is steep, whatever its height, and soil where it is not', () => {
  const far = createFarTerrain(
    { centerX: 0, centerZ: 0, size: 200, heightAt: () => 0, tint: () => [0, 0, 0] },
    { kind: 'mountains', seed: 9, palette: [0x000000, 0x000000, 0xffffff] },
  );
  const steep = [],
    gentle = [];
  for (let i = 0; i < 900; i++) {
    const angle = i * 2.4,
      r = 300 + i * 1.5,
      x = r * Math.cos(angle),
      z = r * Math.sin(angle),
      h = far.heightAt(x, z),
      rise = Math.hypot(far.heightAt(x + 12, z) - h, far.heightAt(x, z + 12) - h) / 12,
      stone = far.tint(x, z, h)[0];
    if (rise > 0.45) steep.push(stone);
    if (rise < 0.12) gentle.push(stone);
  }
  const middle = all => all.reduce((a, b) => a + b) / all.length;
  assert.ok(steep.length > 10 && gentle.length > 10, `${steep.length} steep, ${gentle.length} gentle`);
  assert.ok(middle(steep) > 2 * middle(gentle), `${middle(steep).toFixed(0)} beside ${middle(gentle).toFixed(0)}`);
});
