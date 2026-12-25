import assert from 'node:assert/strict';
import test from 'node:test';
import { createFigureBuilder } from '../geometry/people/figure-body.js';
import { fallShape } from '../geometry/people/figure-hair-far.js';
import { isHair } from '../geometry/people/hair-tags.js';

const LONG = { falls: 1.3 };
// A trunk of a given depth: its back's depth behind the axis grows with it, as a trunk's does (figure-trunk.js).
const trunkOf = depth => ({ depth, at: () => ({ rx: 0.1, zf: 0.1 * depth, zb: 0.12 * depth }) }),
  figureOf = depth => ({ HY: 1.6, hairPick: 0.5, trunk: trunkOf(depth) });

test("a fall of long hair moves behind a deeper trunk by the trunk's own extra depth, and not at all on a build no deeper than 1", () => {
  const build = fallShape(figureOf(1), LONG),
    slight = fallShape(figureOf(0.98), LONG),
    broad = fallShape(figureOf(1.3), LONG);
  assert.deepEqual(slight.rings, build.rings, 'a slighter build keeps its fall where it was');
  assert.deepEqual(broad.rings.slice(0, 2), build.rings.slice(0, 2), 'the rings round the head do not move');
  for (const [i, ring] of build.rings.slice(2).entries()) {
    const moved = broad.rings[i + 2];
    assert.equal(moved[0], ring[0], 'the height is the same');
    assert.equal(moved[1], ring[1], 'the width is the same');
    assert.equal(moved[2], ring[2], 'the depth is the same');
    assert.ok(Math.abs(ring[3] - moved[3] - 0.12 * 1.3 * (1 - 1 / 1.3)) < 1e-12, `ring ${i + 2}: moved back by the trunk's extra depth`);
  }
});

// How far the fall of long hair hangs behind the middle of the back, between the shoulder blades, of a body of breadth w: the
// trunk's furthest point behind less the fall's furthest there. Negative: the fall lies inside the back.
const gapOf = w => {
  const { parts } = createFigureBuilder().buildBody({ w, hairStyle: 'long', garb: 'leather', bare: 1, hair: 0x4a3222 }, 7, 0),
    p = parts.position,
    tags = parts.aTag;
  let back = Infinity,
    fall = Infinity;
  for (let i = 0; i < p.length; i += 3) {
    if (Math.abs(p[i]) > 0.02 || p[i + 1] < 1.3 || p[i + 1] > 1.42) continue;
    if (isHair(tags[i / 3])) fall = Math.min(fall, p[i + 2]);
    else back = Math.min(back, p[i + 2]);
  }
  assert.ok(Number.isFinite(back) && Number.isFinite(fall), `w ${w}: the back and its fall are both there`);
  return back - fall;
};

test('the fall of long hair lies over the back of a broad build as it does over a build of 1', () => {
  const ofOne = gapOf(1);
  assert.ok(ofOne > 0.01, `on a build of 1 the fall stands clear of the back's middle (${ofOne.toFixed(3)})`);
  for (const w of [1.2, 1.57]) {
    const gap = gapOf(w);
    assert.ok(gap > 0.01, `w ${w}: the fall stands clear of the back's middle (${gap.toFixed(3)})`);
    assert.ok(gap > ofOne - 0.005, `w ${w}: as it does on a build of 1 (${gap.toFixed(3)} beside ${ofOne.toFixed(3)})`);
  }
});
