import assert from 'node:assert/strict';
import test from 'node:test';
import { DEEP, FAR } from '../geometry/stream.js';
import { sstep } from '../math/scalar.js';
import { STILL_WATER_SHAPE, intoLake, intoSea, lakeSheet, outOfLake, streamIntoStill } from '../rendering/still-water.js';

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
