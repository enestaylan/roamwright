// A cover over cargo, things piled in tiers, a floor of broken tiles, bark that hangs, and what a camp and a fire leave.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Vector3 } from 'three';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { hungBark } from '../geometry/plants/hung-bark.js';
import { brokenTiles } from '../geometry/props/broken-tiles.js';
import { lashedCover } from '../geometry/props/lashed-cover.js';
import { stones } from '../geometry/props/rock-parts.js';
import { pairOfScales } from '../geometry/props/scales-part.js';
import { buildThing } from '../geometry/props/thing-kinds.js';
import { tieredHeap } from '../geometry/props/tiered-heap.js';

const boxOf = draw => {
  const builder = new GeometryBuilder(),
    joints = draw(builder),
    shape = builder.build();
  return { joints, box: new Box3().setFromBufferAttribute(shape.attributes.position), corners: shape.attributes.position.count };
};

test('a cover lies as wide, as deep and about as high as told', () => {
  const size = boxOf(into => lashedCover(into, { wide: 3, deep: 2, high: 0.8, fringe: 0 })).box.getSize(new Vector3());
  assert.ok(Math.abs(size.x - 3) < 0.05 && Math.abs(size.z - 2) < 0.05 && size.y > 0.75 && size.y < 1);
});

test('a heap grows by its tiers and narrows to its top', () => {
  const [low, high] = [1, 3].map(tiers => boxOf(into => tieredHeap(into, { tiers })));
  assert.ok(high.box.max.y > low.box.max.y + 0.2 && high.joints.top.at.elements[13] > 0.3);
  assert.ok(boxOf(into => tieredHeap(into, { split: true, tones: [0xb1a389, 0x4a4840] })).corners > low.corners);
});

test('tiles follow the ground, and some of them are gone', () => {
  const groundAt = (x, z) => 0.2 * z,
    whole = boxOf(into => brokenTiles(into, { gone: 0, crack: false, heaved: 0, groundAt })),
    broken = boxOf(into => brokenTiles(into, { gone: 0.5, groundAt }));
  assert.ok(broken.corners < whole.corners * 0.7);
  assert.ok(whole.box.max.y > 0.45 && whole.box.min.y < -0.5);
});

test('bark hangs from where it holds, and never into the ground', () => {
  const { box } = boxOf(into => hungBark(into, { high: 1, long: 3 }));
  assert.ok(box.max.y <= 1.03 && box.min.y > -0.01);
});

test('the kinds a fire and a camp leave are built, and a cairn that points has a stone on its top', () => {
  for (const kind of ['burntHouse', 'burntTent', 'waymark'])
    assert.ok(boxOf(into => buildThing(into, kind, { seed: 5 })).corners > 100, kind);
  const { joints } = boxOf(into => buildThing(into, 'waymark', { high: 1 }));
  assert.ok(joints.heap.top.at.elements[13] > 0.8);
  assert.throws(() => buildThing({ cloth: new GeometryBuilder() }, 'waymark', { heap: { stuff: 'cheese' } }), /no stuff "cheese"/);
});

test('scales tip on their pivot: one pan sinks as far as the other rises', () => {
  const { joints, box } = boxOf(into => pairOfScales(into, { high: 0.5, wide: 0.5, tips: 0.2 })),
    [low, high] = joints.pans.map(({ at }) => at.elements[13]);
  assert.ok(high - low > 0.09 && Math.abs((high + low) / 2 - 0.25) < 0.02);
  assert.ok(box.max.y < 0.6 && box.min.y >= 0);
});

test('the lower `few`, the more large ones there are among strewn stones', () => {
  const large = few => stones(new GeometryBuilder(), { wide: 40, count: 300, least: 0.06, most: 4, few, detail: 2 }).places.length;
  assert.ok(large(0.1) > 100 && large(0.1) > 8 * large(2.3));
});
