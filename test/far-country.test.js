import assert from 'node:assert/strict';
import test from 'node:test';
import { farCountryJobs, farFiles } from '../geometry/towns/far-country.js';
import { WET, landCoverPicture } from '../geometry/land/land-cover-picture.js';
import { nestedHeights } from '../geometry/maps/nested-heights.js';
import { ringLand } from '../geometry/land/ring-land.js';
import { drawArea, drawLine, midwardSheet } from '../math/land/drawn-in-picture.js';

const HOLE = { x0: -300, z0: -200, x1: 300, z1: 200 },
  hill = (x, z) => Math.sin(x / 700) * 30 + z * 0.01;

test('a place on the ground and its dot in the picture go over into one another, finest in the middle', () => {
  const sheet = midwardSheet({ size: 512, reach: 9000, near: 900, middle: [40, -60] });
  for (const metres of [-8800, -300, 0, 77, 5000])
    for (const axis of [0, 1]) assert.ok(Math.abs(sheet.metresAt(sheet.dotAt(metres, axis), axis) - metres) < 1e-6);
  assert.ok(sheet.dotSize(8000, 0) > 7 * sheet.dotSize(40, 0));
});

test('an outline fills its own dots and a line thinner than a dot leaves only its share', () => {
  const sheet = midwardSheet({ size: 128, reach: 2000, near: 500 }),
    kinds = new Uint8Array(128 * 128),
    ways = new Uint8Array(128 * 128),
    at = (dots, x, z) => dots[Math.round(sheet.dotAt(z, 1)) * 128 + Math.round(sheet.dotAt(x, 0))];
  drawArea(sheet, kinds, [[200, 200], [900, 200], [900, 900], [200, 900]], 4); // prettier-ignore
  assert.deepEqual([at(kinds, 500, 500), at(kinds, -500, 500), at(kinds, 100, 100)], [4, 0, 0]);
  drawLine(sheet, ways, [[-1500, -400], [1500, -400]], 3); // prettier-ignore
  const share = at(ways, 0, -400);
  assert.ok(share > 5 && share < 120, `a way of 3 m in dots of ${sheet.dotSize(-400, 1).toFixed(0)} m took ${share}`);
});

test('the ring of land begins at the very edge of its hole, looks up and reaches its end', () => {
  const { positions, normals, index } = ringLand({ hole: HOLE, reach: 6000, heightAt: hill, spokes: 96 });
  let far = 0,
    onEdge = 0;
  for (let i = 0; i < positions.length; i += 3) {
    const [x, y, z] = positions.subarray(i, i + 3),
      isInside = x > HOLE.x0 + 7 && x < HOLE.x1 - 7 && z > HOLE.z0 + 7 && z < HOLE.z1 - 7;
    assert.ok(!isInside, `a point of the ring lies in the hole at ${x} ${z}`);
    far = Math.max(far, Math.hypot(x, z));
    if (Math.abs(y - hill(x, z)) < 1e-3 && (Math.abs(x) === 300 || Math.abs(z) === 200)) onEdge++;
    assert.ok(normals[i + 1] > 0.5);
  }
  assert.ok(Math.abs(far - 6000) < 1);
  assert.ok(onEdge >= 96);
  assert.ok(index.every(corner => corner < positions.length / 3));
});

test('of two grids of heights the finer rules where it lies, and there is no step at its edge', () => {
  const grid = (side, spacing, height) => ({ columns: side, rows: side, x0: -((side - 1) * spacing) / 2, z0: -((side - 1) * spacing) / 2, spacing, values: new Float32Array(side * side).fill(height) }), // prettier-ignore
    { heightAt } = nestedHeights([grid(21, 50, 10), grid(21, 400, 40)], { relief: 0 });
  assert.ok(Math.abs(heightAt(0, 0) - 10) < 1e-4);
  assert.ok(Math.abs(heightAt(2000, 0) - 40) < 1e-4);
  for (let x = 0; x < 900; x += 5) assert.ok(Math.abs(heightAt(x + 5, 0) - heightAt(x, 0)) < 3);
});

test('the picture shows a lake as wet, a lit road as bright at night, and meets the finer land in its colour', () => {
  const sheet = midwardSheet({ size: 256, reach: 4000, near: 700 }),
    picture = landCoverPicture({
      ...{ sheet, heightAt: hill, seed: 3 },
      covers: { water: [[[900, 900], [1900, 900], [1900, 1900], [900, 1900]]] }, // prettier-ignore
      roads: [{ width: 40, lines: [[[-3000, -900], [3000, -900]]] }], // prettier-ignore
      meets: { colour: 0x808040, hole: HOLE },
    }),
    dots = picture.paint(0, 256),
    at = (x, z) => {
      const i = (Math.round(sheet.dotAt(z, 1)) * 256 + Math.round(sheet.dotAt(x, 0))) * 4;
      return [...dots.subarray(i, i + 4)];
    };
  assert.equal(picture.kindAt(1400, 1400), 'water');
  assert.equal(picture.kindAt(-1400, 1400), null);
  assert.ok(at(1400, 1400)[3] < WET);
  assert.ok(at(1000, -900)[3] > 200);
  const [r, g, b] = at(0, 0);
  assert.ok(Math.abs(r - 0x80) < 30 && Math.abs(g - 0x80) < 30 && Math.abs(b - 0x40) < 40, `${r} ${g} ${b}`);
  // rows painted apart are the rows painted together
  assert.deepEqual([...picture.paint(100, 103)], [...dots.subarray(100 * 256 * 4, 103 * 256 * 4)]);
});

test('fields cross the edge into the distant picture and fade back to the surrounding land', () => {
  const size = 256,
    sheet = midwardSheet({ size, reach: 3030, near: 900 }),
    paint = edgeCover =>
      farCountryJobs(() => ({ hole: HOLE, reach: 3000, heightAt: hill, colour: 0x808080, edgeCover }))['far country']({
        part: 'picture',
        size,
        from: 0,
        to: size,
      }).dots,
    plain = paint(),
    fields = paint(() => ({
      colorAt(x, z, out) {
        out[0] = x < 0 ? 200 : 50;
        out[1] = out[2] = 128;
        return out;
      },
    })),
    red = x => 4 * (size * (size / 2) + Math.round(sheet.dotAt(x, 0)));
  assert.ok(fields[red(-310)] > 180 && fields[red(310)] < 65);
  assert.equal(fields[red(550)], plain[red(550)]);
});

test('a worker builds each part of a country from one telling', () => {
  let told = 0;
  const job = farCountryJobs(() => {
    told++;
    return {
      ...{ hole: HOLE, reach: 5000, heightAt: hill, tiers: [2000, 2400] },
      covers: { wood: [[[600, -400], [1500, -400], [1500, 600], [600, 600]]] }, // prettier-ignore
      roads: [{ width: 10, lamps: 50, lines: [[[-2000, 700], [2000, 700]]] }], // prettier-ignore
      houses: { boxes: [{ x: -900, z: 0, long: 20, deep: 12, turn: 0, storeys: 5, look: 'flats' }, { x: 3000, z: 0, long: 20, deep: 12, turn: 0, storeys: 5, look: 'flats' }] }, // prettier-ignore
      isFree: x => x < 2500,
      crests: [{ from: 6000, slopes: [0.01, 0.02, 0.03, 0.02] }],
    };
  })['far country'];
  assert.ok(job({ part: 'land' }).positions.length > 0);
  assert.equal(job({ part: 'picture', size: 64, from: 0, to: 16 }).dots.length, 64 * 16 * 4);
  const { copies } = job({ part: 'houses' });
  assert.deepEqual(copies.map(({ file }) => file), ['0/4']); // prettier-ignore
  assert.equal(job({ part: 'lamps' }).positions.length, 80 * 3);
  const trees = job({ part: 'woods' }).files.flatMap(({ places }) => [...places]);
  assert.ok(trees.length > 400);
  assert.equal(job({ part: 'crests' }).index.length, 4 * 6);
  assert.equal(told, 1);
});

test('trees of the distance stand in the hole only where they are asked for', () => {
  const slope = (x, z) => x * 0.1 + z * 0.02,
    told = { hole: HOLE, reach: 3000, heightAt: slope },
    inHole = woods => {
      const { files } = farCountryJobs(() => ({ ...told, woods }))['far country']({ part: 'woods' });
      return files.flatMap(({ places }) => [...places.filter((_, i) => i % 4 === 0)].map((x, i) => [x, places[i * 4 + 2]])).filter(([x, z]) => Math.abs(x) < 300 && Math.abs(z) < 200); // prettier-ignore
    },
    planted = { share: 1, from: 0, to: 1500, every: 9, row: 12, on: [] };
  assert.equal(inHole({ planted }).length, 0);
  const east = inHole({ planted, inside: x => x > 100 });
  assert.ok(east.length > 100 && east.every(([x]) => x > 100), `${east.length} trees`);
});

test('the files of a country are eighths of the round, near and far', () => {
  const fileOf = farFiles({ hole: HOLE, tiers: [1000, 3000] });
  assert.deepEqual([fileOf(500, 10), fileOf(-10, 2000), fileOf(10, -4000)], ['0/0', '1/2', '2/6']);
});

test('the air of a basin reaches every part together without moving any ridge', async () => {
  const { Group, Vector2 } = await import('three'),
    { createFarCountry } = await import('../rendering/towns/far-country.js'),
    horizon = { colour: 0x957360, clear: 0.46, scatter: [0.9, 0.8, 0.7] },
    region = { hole: HOLE, reach: 2800, heightAt: hill, crests: [{ from: 3400, slopes: [0.03, 0.04, 0.01, 0.02] }] },
    jobs = farCountryJobs(() => ({ ...region, horizon })),
    read = source => source['far country']({ part: 'crests' }),
    plain = read(farCountryJobs(() => region)),
    hills = read(jobs);
  assert.deepEqual(hills.positions, plain.positions);
  assert.deepEqual(plain.horizon, {});
  assert.deepEqual(hills.horizon, horizon);
  const linkedWith = [],
    watch = one =>
      one.addEventListener('childadded', ({ child }) => {
        child.traverse(watch);
        child.traverse(({ material }) => material?.fog && setTimeout(() => linkedWith.push(material.defines?.HAZE_SCATTER)));
      });
  const country = createFarCountry({
    parent: new Group(),
    workers: {
      run: async (name, input) => {
        if (input.part === 'lamps') await new Promise(resolve => setTimeout(resolve, 20));
        return jobs[name](input);
      },
    },
    uniforms: { uNight: { value: 0 }, uAwake: { value: new Vector2() } },
    size: 32,
    renderer: { domElement: { height: 720 }, initTexture() {}, properties: { get: () => ({}) } },
    camera: { fov: 58 },
  });
  country.group.traverse(watch);
  try {
    await country.ready;
    await new Promise(resolve => setTimeout(resolve, 5));
    assert.ok(
      linkedWith.length && linkedWith.every(Boolean),
      'each part has it in the turn in which it is hung: given later, it is linked once more in a draw',
    );
    const materials = [];
    country.group.traverse(({ material }) => {
      if (material?.fog) materials.push(material);
    });
    let ridge;
    country.group.traverse(mesh => {
      if (mesh.material?.color?.getHex() === horizon.colour) ridge = mesh.geometry;
    });
    const light = ridge.getAttribute('aClear');
    for (let i = 0; i < light.count; i++) assert.equal(light.getX(i), i % 2 ? 0 : Math.fround(horizon.clear));
    assert.ok(materials.every(m => m.defines.HAZE_SCATTER === 'vec3(0.9000,0.8000,0.7000)'));
  } finally {
    country.dispose();
  }
});

test('reserving local trees leaves every other distant position, size, shade and turn unchanged', () => {
  const woods = farCountryJobs(() => ({
      hole: HOLE,
      reach: 520,
      heightAt: x => 0.1 * x,
      woods: { planted: { from: 0, share: 1 }, inside: () => true, keep: x => x < 0 },
    }))['far country'],
    read = more =>
      woods({ part: 'woods', ...more }).files.flatMap(({ file, places, looks }) =>
        Array.from({ length: places.length / 4 }, (_, i) => [
          file,
          ...places.subarray(i * 4, i * 4 + 4),
          ...looks.subarray(i * 4, i * 4 + 4),
        ]),
      ),
    original = read(),
    [, x, , z] = original[0],
    [, a, , b] = original.at(-1),
    trunks = new Float32Array([x, z, a, b]),
    left = original.filter(([, u, , v]) => Math.hypot(u - x, v - z) >= 2 && Math.hypot(u - a, v - b) >= 2),
    now = read({ trunks, treeRoom: 2 });
  assert.ok(left.length && left.length < original.length);
  assert.equal(now.length, left.length);
  assert.deepEqual(now, left);
});

test('a covered lookout opens in full while travel waits for the visible fade', async () => {
  const { Group, Vector2 } = await import('three'),
    { createFarCountry } = await import('../rendering/towns/far-country.js');
  for (const opening of [false, true]) {
    const jobs = farCountryJobs(() => ({ hole: HOLE, reach: 1200, heightAt: hill })),
      country = createFarCountry({
        parent: new Group(),
        workers: { run: async (name, input) => jobs[name](input) },
        uniforms: { uNight: { value: 0 }, uAwake: { value: new Vector2() } },
        size: 32,
        fade: 1,
        renderer: { domElement: { height: 720 }, initTexture() {}, properties: { get: () => ({}) } },
        camera: { fov: 58 },
      });
    try {
      let seen = false;
      const arrival = country.beforeView(opening).then(() => (seen = true));
      country.update(0.1);
      assert.equal(country.group.visible, false);
      assert.equal(country.heightAt(-800, 0), null);
      await country.ready;
      assert.equal(country.heightAt(-300, 0), null);
      assert.ok(Math.abs(country.heightAt(-800, 0) - hill(-800, 0)) < 1);
      await Promise.resolve();
      country.update(0.1);
      assert.equal(country.group.visible, true);
      assert.equal(country.stands(), opening);
      if (!opening) {
        country.update(0.7);
        assert.equal(country.stands(), true, 'names can already show');
        assert.equal(seen, false);
        country.update(0.3);
      }
      await arrival;
      assert.equal(country.beforeView(), null);
    } finally {
      country.dispose();
    }
  }
});

test('only the woods worker gets local positions, after the near land, without detaching the live planting', async () => {
  const { Group, Vector2 } = await import('three'),
    { createFarCountry } = await import('../rendering/towns/far-country.js'),
    jobs = farCountryJobs(() => ({ hole: HOLE, reach: 500, heightAt: hill })),
    localTrees = new Float32Array([12, 1, 14, 1, 0.4, -20, 2, 31, 2, 0.5]),
    { promise: after, resolve } = Promise.withResolvers(),
    received = [],
    country = createFarCountry({
      parent: new Group(),
      workers: {
        pooled: () => true,
        run: async (name, input, transfer) => {
          const sent = structuredClone(input, { transfer });
          if (transfer) assert.equal(input.trunks.byteLength, 0);
          if (sent.trunks) received.push(sent);
          return jobs[name](sent);
        },
      },
      localTrees,
      treeRoom: 3,
      after,
      uniforms: { uNight: { value: 0 }, uAwake: { value: new Vector2() } },
      size: 32,
      renderer: { domElement: { height: 720 }, initTexture() {}, properties: { get: () => ({}) } },
      camera: { fov: 58 },
    });
  try {
    await Promise.resolve();
    assert.deepEqual(received, []);
    resolve();
    await country.ready;
    assert.deepEqual(received, [{ part: 'woods', trunks: new Float32Array([12, 14, -20, 31]), treeRoom: 3 }]);
    assert.equal(localTrees.byteLength, 40);
  } finally {
    country.dispose();
  }
});
