import assert from 'node:assert/strict';
import test from 'node:test';
import { createLandBenches } from '../geometry/land/land-benches.js';
import { createLandCliffs } from '../geometry/land/land-cliffs.js';
import { createLandReaders } from '../geometry/land/land-readers.js';
import { DRAWN_CHANNELS, LAND_CHANNELS, sheetBeyond } from '../geometry/land/land-sheet.js';
import { weatherLand } from '../geometry/land/weathered-land.js';
import { createLand } from '../geometry/land/land.js';
import { createNoise } from '../math/numbers/noise.js';
import { createHash, mulberry32 } from '../math/numbers/random.js';

const noise = createNoise(7),
  hash = createHash(7);

test('weather wears the wild slopes, and leaves a road over them as it was built', () => {
  const width = 129,
    spacing = 8,
    drawn = Float32Array.from({ length: width * width }, (_, k) => {
      const x = (k % width) / (width - 1),
        z = Math.floor(k / width) / (width - 1);
      return 260 * Math.max(0, 1 - 2.4 * Math.hypot(x - 0.5, z - 0.5));
    }),
    wild = new Float32Array(width * width).fill(1),
    road = { line: [[0, 512], [1024, 512]], clear: 12 }; // prettier-ignore
  assert.throws(() => weatherLand(drawn.slice(), 128, wild, { spacing }), 'a grid that is no square');
  const worn = weatherLand(drawn.slice(), width, wild, { spacing, noise: noise.vnoise, hash, random: mulberry32(3) }),
    kept = weatherLand(drawn.slice(), width, wild, {
      ...{ spacing, noise: noise.vnoise, hash, random: mulberry32(3) },
      strips: [road],
      uncut: { strips: [road], places: [[512, 300, 60]] },
    }),
    moved = heights => heights.reduce((count, height, k) => count + (Math.abs(height - drawn[k]) > 0.5), 0);
  assert.ok(moved(worn) > 1000);
  assert.ok(moved(kept) > 500);
  const along = Math.round(512 / spacing) * width;
  for (let i = 0; i < width; i++) assert.equal(kept[along + i], drawn[along + i]);
});

const mesa = {
    outline: [
      [-300, -200],
      [300, -200],
      [300, 200],
      [-300, 200],
    ],
    height: 60,
    apron: 80,
    lip: 6,
  },
  frame = { x0: -1024, z0: -1024, spacing: 8, stride: 257, size: 2048, cells: 64 };

test("a land's mesa stands over its plain, its rim worn, the same baked and asked of its outline", () => {
  const benches = createLandBenches({ noise }),
    land = { benches: [mesa], roads: [], places: {} },
    baked = benches.tableland(land, frame),
    asked = benches.tableland(land, frame, false);
  assert.ok(Math.abs(baked(0, 0) - 60) < 1);
  assert.equal(baked(900, 900), 0);
  assert.ok(Math.abs(baked(120, 40) - asked(120, 40)) < 1);
  const worn = benches.wornAt(land);
  assert.ok(Math.abs(worn(300, 0)) <= 12 && worn(300, 0) !== worn(-300, 0));
});

test('its walls get rock, but where a road climbs them', () => {
  const benches = createLandBenches({ noise }),
    cliffs = createLandCliffs({ vnoise: noise.vnoise, hash2: hash }),
    land = { benches: [mesa], roads: [], rivers: [] };
  assert.equal(cliffs.has(land), true);
  assert.equal(cliffs.has({ benches: [{ ...mesa, lip: 40 }] }), false);
  assert.equal(cliffs.has({ desert: {} }), false, 'without a basin its mesas are not known');
  const heightAt = benches.tableland(land, frame),
    heights = Float32Array.from({ length: 257 * 257 }, (_, k) => heightAt(-1024 + (k % 257) * 8, -1024 + Math.floor(k / 257) * 8)),
    sheet = { ...frame, heights },
    faces = cliffs.layFaces(sheet, land, benches.wornAt(land));
  assert.ok(faces.length > 0);
  assert.deepEqual(
    cliffs.layFaces(sheet, { ...land, benches: [] }, () => 0),
    [],
  );
});

test('a baked land is read as it is drawn, with a cliff and a mound laid over it', () => {
  const land = createLand({
    point: (sheet, k, x) => {
      sheet.heights[k] = x / 100;
      sheet.cover.fill(255, k * 4, k * 4 + 1);
      sheet.colors.fill(100, k * 3, k * 3 + 3);
      sheet.tel[k] = x > 128 ? 255 : 0;
    },
  });
  land.layOut({ frame: { ...{ cells: 32, stride: 65, spacing: 4, x0: 0, z0: 0, size: 256 }, channels: LAND_CHANNELS } });
  land.bakeRows(land.sheet, 0, 65);
  const bare = createLandReaders({ land });
  assert.ok(Math.abs(bare.heightAt(100, 60) - 1) < 1e-6);
  assert.deepEqual(bare.coverAt(100, 60, []), [1, 0, 0, 0]);
  assert.deepEqual(bare.colourAt(100, 60, []), [100, 100, 100]);
  assert.equal(bare.moundAt(200, 60), 1);
  assert.equal(bare.sunkAt(5), 0);
  let readied = 0;
  const laid = createLandReaders({
    land,
    ready: () => readied++,
    ditched: { layOver: () => {}, relief: () => 0.5, sunkAt: () => 2, strips: () => ['strip'] },
    cliffs: { groundAt: x => (x > 200 ? 9 : -Infinity), sunkAt: () => 3 },
  });
  assert.ok(Math.abs(laid.heightAt(100, 60) - 1) < 1e-6, 'a worker stood on its heights alone has no ditches');
  land.sheet.id = 'here';
  assert.ok(Math.abs(laid.heightAt(100, 60) - 1.5) < 1e-6);
  assert.equal(laid.heightAt(240, 60), 9);
  assert.equal(laid.sunkAt(5), 3);
  assert.deepEqual(laid.ditchStrips(), ['strip']);
  assert.equal(readied, 1);
});

test("a sheet beyond a side lies against it, its rows on the land's own", () => {
  const land = { x0: 100, z0: -500, spacing: 6, size: 6144 };
  for (const side of ['west', 'east', 'north', 'south']) {
    const far = sheetBeyond(land, { reach: 3000, middle: 1000, side }),
      [out, along] = side === 'west' || side === 'east' ? ['x0', 'z0'] : ['z0', 'x0'];
    assert.ok([land[out] - 3000, land[out] + 6144].includes(far[out]));
    assert.equal(Math.abs((far[along] - land[along]) % 6), 0);
    assert.equal(far.spacing * (far.stride - 1), 3000);
  }
  assert.equal(DRAWN_CHANNELS.depth, null);
});
