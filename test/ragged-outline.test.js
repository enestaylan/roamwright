import assert from 'node:assert/strict';
import test from 'node:test';
import { createLandWaters } from '../geometry/land/land-waters.js';
import { LAND_WATERS_SHAPE } from '../geometry/land/land-waters-shape.js';
import { MELT_LOOK, mountainGround } from '../geometry/land/mountain-climate.js';
import { RAGGED_PATCH, createRaggedPatches, lakeReach, raggedBound, raggedReach } from '../geometry/land/ragged-outline.js';
import { createNoise } from '../math/numbers/noise.js';
import { lakeSheet, outOfLake, STILL_WATER_SHAPE } from '../rendering/water/still-water.js';

const { vnoise } = createNoise(11),
  shape = { x: 500, z: -200, rx: 300, rz: 180 };

// Where the warped edge crosses a ray from the shape's middle, in the plain ellipse's radii, walking out in small steps.
function edgeAlong(angle, reach) {
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  for (let k = 0.2; k < 3; k += 0.005) if (reach(shape.x + cos * k * shape.rx, shape.z + sin * k * shape.rz) >= 1) return k;
  return 3;
}

test('with no wander the reach is the plain ellipse', () => {
  for (const [x, z] of [
    [500, -200],
    [800, -200],
    [500, -20],
    [620, -110],
  ])
    assert.equal(raggedReach(shape, x, z, 0, { noise: vnoise }), Math.hypot((x - shape.x) / shape.rx, (z - shape.z) / shape.rz));
});

test('a ragged edge wanders in lobes and inlets, within its bound, and is the same each time', () => {
  const wander = 0.3,
    reach = (x, z) => raggedReach(shape, x, z, wander, { noise: vnoise, seed: 4 }),
    edges = Array.from({ length: 180 }, (_, i) => edgeAlong((i / 180) * Math.PI * 2, reach)),
    bound = raggedBound(shape, 1, wander),
    least = Math.min(...edges),
    most = Math.max(...edges);
  assert.ok(most / least > 1.3, `not an oval: its edge lies between ${least.toFixed(2)} and ${most.toFixed(2)} radii`);
  assert.ok(most <= bound, `never past its bound (${most.toFixed(2)} of ${bound.toFixed(2)})`);
  // lobes and inlets: the edge turns from out to in many times round, not once or twice
  let turns = 0;
  for (let i = 1; i < edges.length - 1; i++) if ((edges[i] - edges[i - 1]) * (edges[i + 1] - edges[i]) < 0) turns++;
  assert.ok(turns >= 12, `${turns} turns round the edge`);
  assert.deepEqual(
    edges.slice(0, 8),
    Array.from({ length: 8 }, (_, i) => edgeAlong((i / 180) * Math.PI * 2, reach)),
  );
  // a place sure to lie past `far` costs no noise and still lies past it
  let reads = 0;
  const counted = (x, z, s) => (reads++, vnoise(x, z, s));
  assert.ok(raggedReach(shape, shape.x + shape.rx * 4, shape.z, wander, { noise: counted, far: 1.5 }) > 1.5);
  assert.equal(reads, 0);
});

test('snow on ragged patches: whole inside, thinning into patches at the edge, broken bits off it, nothing far out', () => {
  const patch = { x: 0, z: 0, rx: 400, rz: 250 },
    snowAt = createRaggedPatches({ patches: [patch], noise: vnoise, seed: 9 }),
    out = { cover: 0, melt: 0 };
  assert.deepEqual(snowAt(0, 0, out), { cover: 1, melt: 0 }, 'whole in the middle');
  assert.deepEqual(snowAt(1500, 0, out), { cover: 0, melt: 0 }, 'nothing far out');
  // a ring of places just about the edge: some snow, some bare ground, some partly melted
  let bare = 0,
    whole = 0,
    thin = 0;
  for (let i = 0; i < 720; i++) {
    const a = (i / 720) * Math.PI * 2;
    for (const k of [0.75, 1.0, 1.05]) {
      snowAt(Math.cos(a) * patch.rx * k, Math.sin(a) * patch.rz * k, out);
      if (out.cover === 0) bare++;
      else if (out.cover === 1 && out.melt === 0) whole++;
      if (out.cover > 0 && out.melt > 0) thin++;
    }
  }
  assert.ok(bare > 200 && whole > 50 && thin > 200, `bare ${bare}, whole ${whole}, thin ${thin}: the edge is patchy, not a line`);
  // broken bits lie past the melt band, clear of the body
  const mean = Math.sqrt(patch.rx * patch.rz),
    past = 1 + RAGGED_PATCH.melt[1] / mean + 0.02;
  let bits = 0;
  for (let i = 0; i < 2000; i++) {
    const a = (i / 2000) * Math.PI * 2,
      k = past + ((i * 7) % 10) * 0.012,
      x = Math.cos(a) * patch.rx * k,
      z = Math.sin(a) * patch.rz * k;
    if (raggedReach(patch, x, z, RAGGED_PATCH.wander, { noise: vnoise, seed: 9 }) <= past) continue;
    if (snowAt(x, z, out).cover > 0.5) {
      bits++;
      assert.ok(out.melt >= 0.45, 'a broken bit is thin snow');
    }
  }
  assert.ok(bits > 20, `${bits} broken bits`);
});

test('a small drift is still ragged, and is mostly melt band rather than a ring of it', () => {
  const drift = { x: 0, z: 0, rx: 30, rz: 22 },
    snowAt = createRaggedPatches({ patches: [drift], noise: vnoise, seed: 3 }),
    out = { cover: 0, melt: 0 };
  assert.ok(snowAt(0, 0, out).cover > 0);
  assert.equal(snowAt(200, 0, out).cover, 0);
  // along rays from its middle, where its snow last lies thick wanders far: lobes and inlets, not a round puff
  const last = Array.from({ length: 72 }, (_, i) => {
    const a = (i / 72) * Math.PI * 2;
    let reach = 0;
    for (let k = 0; k < 2.5; k += 0.02) if (snowAt(Math.cos(a) * drift.rx * k, Math.sin(a) * drift.rz * k, out).cover > 0.5) reach = k;
    return reach;
  });
  assert.ok(Math.max(...last) / Math.min(...last) > 1.6, `its snow reaches ${Math.min(...last)} to ${Math.max(...last)} radii`);
});

test('thin snow shows the ground through it and takes its dirt; whole snow is untouched', () => {
  const profile = { snowStart: 800, snowFull: 900, snow: [220, 230, 232], peat: [65, 55, 46], ice: [173, 202, 210] },
    turf = [90, 100, 60],
    whole = [...turf],
    thin = [...turf];
  assert.equal(mountainGround(whole, profile, 300, 0, 0.5, 1, 0), 1);
  const laid = mountainGround(thin, profile, 300, 0, 0.5, 1, 1);
  assert.equal(laid, 1 - MELT_LOOK.through);
  for (let c = 0; c < 3; c++) assert.ok(thin[c] < whole[c] && thin[c] > turf[c] * MELT_LOOK.wet, 'dirty, between ground and snow');
});

test("a lake's basin, waterside and sheet follow one ragged shore", () => {
  const site = { wet: 0, silt: 0, mud: 0, water: 0, toSea: 0, chasm: 0 },
    lake = { id: 'mere', x: 0, z: 0, rx: 200, rz: 140, level: 10, depth: 6, ragged: 0.3 },
    waters = createLandWaters({ vnoise, site });
  waters.layOut({ rivers: [], lakes: [lake], sea: 0 });
  const reach = (x, z) => lakeReach(lake, x, z, { noise: vnoise, ragged: LAND_WATERS_SHAPE.lakeRagged });
  // along rays the carved ground crosses the water where the ragged shore lies, not on the ellipse
  let off = 0;
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    let shoreK = 0;
    for (let k = 0.5; k < 2; k += 0.01)
      if (waters.carve(Math.cos(a) * lake.rx * k, Math.sin(a) * lake.rz * k, 30) > lake.level) {
        shoreK = k;
        break;
      }
    let edgeK = 0;
    for (let k = 0.5; k < 2; k += 0.01)
      if (reach(Math.cos(a) * lake.rx * k, Math.sin(a) * lake.rz * k) >= 0.96) {
        edgeK = k;
        break;
      }
    assert.ok(Math.abs(shoreK - edgeK) < 0.08, `shore at ${shoreK.toFixed(2)}, edge at ${edgeK.toFixed(2)}`);
    off = Math.max(off, Math.abs(shoreK - 1));
  }
  assert.ok(off > 0.15, 'the shore wanders well off the ellipse');
  const sheet = lakeSheet(lake, { lakeSheet: 2 }, reach),
    { position, aBank } = sheet.attributes;
  for (let k = 0; k < position.count; k += 37) {
    const x = position.array[k * 3],
      z = position.array[k * 3 + 2];
    assert.equal(aBank.array[k * 4 + 1], Math.fround(1 - outOfLake(lake, x, z, STILL_WATER_SHAPE.lakeFade, reach)));
  }
});
