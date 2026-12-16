import assert from 'node:assert/strict';
import test from 'node:test';
import { DEEP, FAR } from '../geometry/stream.js';
import { sstep } from '../math/scalar.js';
import {
  STILL_WATER_SHAPE,
  intoLake,
  intoSea,
  lakeSheet,
  outOfLake,
  seaShore,
  streamIntoStill,
  streamToRim,
} from '../rendering/still-water.js';

const lake = { x: 1000, z: -300, rx: 400, rz: 200, level: 5 },
  // a river running east in steps of 100 m, falling from 40 m to 10 m, ending 500 m short of the lake's middle
  river = Array.from({ length: 6 }, (_, k) => [k * 100, -300]),
  level = t => 40 - 30 * t;

test('how far out of a lake a place lies across a band of its radii', () => {
  const [from, to] = STILL_WATER_SHAPE.lakeFade;
  assert.equal(outOfLake(lake, lake.x, lake.z, [from, to]), 0, 'at its middle');
  assert.equal(outOfLake(lake, lake.x + lake.rx, lake.z, [from, to]), 0, 'at its shore, a radius out, it is still in the band’s start');
  assert.equal(outOfLake(lake, lake.x, lake.z + lake.rz, [from, to]), 0);
  assert.equal(outOfLake(lake, lake.x + lake.rx * 2, lake.z, [from, to]), 1, 'two radii out');
  assert.equal(outOfLake(lake, lake.x, lake.z - lake.rz * 1.3, [from, to]), sstep(from, to, 1.3));
  assert.equal(outOfLake(lake, lake.x - lake.rx * 1.3, lake.z, [from, to]), sstep(from, to, 1.3), 'the same way round, either side');
});

test("a lake's sheet is shown whole within its shore and gone past it", () => {
  const { lakeSheet: sheet, lakeSegments: segments, lakeFade: fade } = STILL_WATER_SHAPE,
    geometry = lakeSheet(lake),
    { position, aBank } = geometry.attributes;
  assert.deepEqual(Object.keys(geometry.attributes), ['position', 'uv', 'aBank'], 'no normal: the open-water material needs none');
  assert.equal(position.count, (segments + 1) ** 2);
  assert.equal(position.array[0], -lake.rx * sheet, 'about the origin, as wide as the sheet');
  assert.equal(position.array[2], -lake.rz * sheet);
  let shown = 0;
  for (let k = 0; k < position.count; k++) {
    const share = 1 - outOfLake(lake, lake.x + position.array[k * 3], lake.z + position.array[k * 3 + 2], fade);
    assert.deepEqual(Array.from(aBank.array.slice(k * 4, k * 4 + 4)), [DEEP, Math.fround(share), FAR, FAR]);
    if (share === 1) shown++;
  }
  assert.ok(shown > 0 && shown < position.count, 'some of the sheet is whole, and some let go under the shore');
  assert.equal(aBank.array[((segments / 2) * (segments + 1) + segments / 2) * 4 + 1], 1, 'whole at the lake’s middle');
  const fine = lakeSheet(lake, { lakeSegments: 8, lakeSheet: 2 });
  assert.equal(fine.attributes.position.count, 81, 'the shape may be changed');
  assert.equal(fine.attributes.position.array[0], -lake.rx * 2);
});

test('a river into a lake is let go across the lake, at its level; into the sea, past its mouth along its last heading', () => {
  const { ribbonFade, seaFade } = STILL_WATER_SHAPE,
    into = intoLake(lake);
  assert.equal(into.still, 5);
  assert.equal(into.fadeAt(lake.x, lake.z), 0, 'gone well out on the lake');
  assert.equal(into.fadeAt(lake.x + lake.rx * 2, lake.z), 1, 'whole over its channel');
  assert.equal(into.fadeAt(lake.x, lake.z + lake.rz * 1.05), sstep(ribbonFade[0], ribbonFade[1], 1.05));
  const sea = intoSea(level(1), river);
  assert.equal(sea.still, 10, "the river's own level at its mouth");
  assert.equal(sea.fadeAt(500, -300), 1, 'at the mouth');
  assert.equal(sea.fadeAt(500 - seaFade, -300), 1, 'short of it');
  assert.equal(sea.fadeAt(500 + seaFade, -300), 0, 'a fade’s reach out along the last heading');
  assert.equal(sea.fadeAt(500 + seaFade / 2, -300), sstep(seaFade, 0, seaFade / 2));
  assert.equal(sea.fadeAt(500 + seaFade, -900), 0, 'only the way out along the heading counts');
});

test('a river into the sea ends at the shore, wherever its line was drawn to, and its ribbon is let go across it', () => {
  const { shoreStep, shoreFade, mouthMost } = STILL_WATER_SHAPE,
    // a coast running north and south at `x`, the land rising west of it; the river's own channel, 20 m wide, cut under the sea
    coast = x => ({ ground: (gx, gz) => (Math.abs(gz + 300) < 10 ? -2 : (x - gx) * 0.05), level: 0, width: 20 }),
    near = (got, want) => assert.ok(Math.abs(got - want) <= shoreStep, `${got} against ${want}`);
  near(seaShore(river, coast(560)), 60); // drawn short of the shore: on along its heading
  near(seaShore(river, coast(420)), -80); // drawn out past it: back up the river
  near(seaShore(river, coast(500)), 0);
  assert.equal(seaShore(river, coast(5000)), mouthMost, 'no shore within reach: as far as a ribbon runs');
  // its channel under the sea does not count, only its banks: read inside the channel, the whole river reads as the sea
  assert.ok(seaShore(river, { ...coast(560), width: 2 }, { bankOut: 0 }) < -400, 'banks read inside its channel lie under the sea');
  const sea = intoSea(level(1), river, {}, coast(420)),
    at = 500 + seaShore(river, coast(420));
  assert.equal(sea.fadeAt(at + shoreFade[0], -300), 1, 'whole just short of the shore');
  assert.equal(sea.fadeAt(at + shoreFade[1], -300), 0, 'gone just past it');
  assert.equal(sea.fadeAt(500, -300), 0, 'its own last point out on the sea: none of its water there');
  assert.equal(streamIntoStill(river, level, sea).points.length, river.length, 'no line drawn on past a mouth already over the sea');
});

test("a river's line is carried on into still water until it is over it, at the higher level, and no further than mouthMost", () => {
  const { ribbonFade, mouthMost, aboveStill } = STILL_WATER_SHAPE,
    into = intoLake(lake),
    line = streamIntoStill(river, level, into),
    fadeAt = x => sstep(ribbonFade[0], ribbonFade[1], Math.abs(x - lake.x) / lake.rx);
  // the river ends at x = 500, where the ribbon is still whole; at 600 it is fading, at 700 it is gone
  assert.deepEqual([fadeAt(500) > 0, fadeAt(600) > 0, fadeAt(700) > 0], [true, true, false]);
  assert.deepEqual(
    line.points,
    [...river, [600, -300], [700, -300]],
    "the river's own line, then on along its last heading to where it is gone",
  );
  for (let k = 0; k < river.length; k++)
    assert.equal(line.surface(k / (line.points.length - 1)), level(k / (river.length - 1)), 'along the river, its own level');
  assert.equal(
    line.surface(1),
    Math.max(lake.level + aboveStill, level(1)),
    'past its end, the river’s mouth’s level or the lake’s, whichever is higher',
  );
  assert.deepEqual(
    line.bed,
    line.points.map((_, k) => line.surface(k / (line.points.length - 1))),
    'the bed is the surface',
  );
  // a lake lying low: its level, and the ribbon's rise over it, is the higher
  const low = streamIntoStill(river, t => 10 - 9 * t, intoLake({ ...lake, level: 12 }));
  assert.equal(low.surface(1), 12 + aboveStill);
  // a river that ends far short of the lake runs on no further than mouthMost metres
  const far = streamIntoStill(river, level, intoLake({ ...lake, x: 5000 })),
    steps = Math.floor(mouthMost / 100);
  assert.equal(far.points.length, river.length + steps);
  assert.equal(far.points.at(-1)[0], 500 + steps * 100);
  // a river whose end already lies over still water is carried on no further
  const there = streamIntoStill(river, level, { still: 0, fadeAt: () => 0 });
  assert.equal(there.points.length, river.length);
  assert.equal(there.surface(1), level(1), "still its own mouth's level, which is the higher");
  // the shape may be changed
  assert.equal(streamIntoStill(river, level, intoLake({ ...lake, x: 5000 }), { mouthMost: 250 }).points.length, river.length + 2);
});

test('a river leaving a land edge fades out over its final stretch without extending past its end', async () => {
  const { intoEdge } = await import('../rendering/still-water.js');
  const edge = intoEdge(river, 150);
  assert.equal(edge.fadeAt(500, -300), 0, 'gone at the last point');
  assert.equal(edge.fadeAt(600, -300), 0, 'still gone past the last point');
  assert.equal(edge.fadeAt(350, -300), 1, 'whole at the fade distance upstream');
  assert.equal(edge.fadeAt(425, -300), sstep(0, 150, 75), 'smoothly faded halfway along the final stretch');
});

test('streamPastEdge extends an upland river downhill across outer ground and sinks it under the terrain while fading out', async () => {
  const { streamPastEdge } = await import('../rendering/still-water.js');
  const slope = x => Math.max(20, 360 - Math.max(0, x - 500) * 0.25);
  const line = streamPastEdge(river, t => 500 - 140 * t, {
    ground: x => slope(x),
    depth: 3.5,
    step: 50,
    run: 400,
    sink: 2,
    fade: 200,
  });
  assert.equal(line.points.length, river.length + 8, 'adds extended outer points');
  assert.equal(line.surface(0), 500, 'preserves source elevation');
  const endY = line.surface(1),
    endX = line.points[line.points.length - 1][0];
  assert.ok(endY < slope(endX) - 1.5, 'final point sinks smoothly below outer ground');
  assert.equal(line.fadeAt(500, -300), 1, 'full opacity at the in-sheet end');
  assert.equal(line.fadeAt(endX, -300), 0, 'faded completely at the far outer end');
  for (let i = 1; i < line.bed.length; i++) assert.ok(line.bed[i] <= line.bed[i - 1] + 1e-6, 'never climbs uphill');
});

test('a river leaving its sheet on both sides is carried on from each end to the rim of the land past it, level, and let go there', () => {
  const river = [
      [0, 0],
      [100, 0],
      [200, 0],
    ],
    level = t => 10 - 4 * t,
    line = streamToRim(river, level, { run: 1000, step: 100, fade: 300 });
  assert.equal(line.points.length, 10 + river.length + 10, 'a run of ten points back from the source and ten on from the mouth');
  assert.deepEqual(line.points[10], [0, 0], 'the source keeps its place after its run');
  assert.deepEqual(line.points[0], [-1000, 0], 'the run back from the source follows its heading out');
  assert.deepEqual(line.points.at(-1), [1200, 0], 'and the run on from the mouth');
  assert.equal(line.surface(0), 10, 'the source’s run lies at the source’s level');
  assert.equal(line.surface(12 / 22), 6, 'the mouth’s own point at its own');
  assert.equal(line.surface(1), 6, 'and its run at the mouth’s level');
  assert.ok(Math.abs(line.surface(11 / 22) - 8) < 1e-9, 'the river’s own reach keeps its fall');
  assert.deepEqual(
    line.bed,
    line.points.map((_, at) => line.surface(at / 22)),
    'the bed is the surface: the runs are slack',
  );
  assert.equal(line.fadeAt(0, 0), 1, 'whole at the source');
  assert.equal(line.fadeAt(-500, 0), 1, 'and over the first stretch of its run');
  assert.equal(line.fadeAt(-800, 0), sstep(1000, 700, 800), 'let go over the last 300 m before the rim');
  assert.equal(line.fadeAt(-1000, 0), 0, 'gone at the rim');
  assert.equal(line.fadeAt(200, 0), 1, 'whole at the mouth');
  assert.equal(line.fadeAt(1050, 0), 0.5, 'and let go the same way before the far rim');
  const own = streamToRim(river, level, { run: [0, 500], step: 100, fade: 100 });
  assert.equal(own.points.length, river.length + 5, 'each end has its own run: none back from the source here');
  assert.deepEqual(own.points.slice(0, 3), river);
  assert.equal(own.fadeAt(0, 0), 1, 'a place on the river is whole');
  assert.equal(own.fadeAt(650, 0), 0.5);
  assert.equal(own.fadeAt(300, 0), 1, 'a run’s letting go reaches nothing on the other side of the river');
  assert.equal(own.fadeAt(-3000, 0), 1, 'and an end with no run lets nothing go');
});
