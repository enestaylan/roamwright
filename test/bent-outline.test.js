// An outline told by a point every few metres and given round bends (`bentOutline`).
import assert from 'node:assert/strict';
import test from 'node:test';

import { bentOutline } from '../math/plane/curve.js';
import { polygonArea } from '../math/plane/polygon.js';

const turns = outline =>
  outline.map((point, i) => {
    const before = outline.at(i - 1),
      after = outline[(i + 1) % outline.length],
      turn = Math.atan2(after[1] - point[1], after[0] - point[0]) - Math.atan2(point[1] - before[1], point[0] - before[0]);
    return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
  });

test('a ring of few points becomes round all the way, its seam as smooth as the rest', () => {
  const ring = Array.from({ length: 10 }, (_, i) => [Math.cos((i / 10) * 2 * Math.PI) * 4, Math.sin((i / 10) * 2 * Math.PI) * 4]),
    round = bentOutline(ring);
  assert.ok(round.length > 40 && Math.max(...turns(round)) < 0.3, `${round.length} points, ${Math.max(...turns(round))}`);
  assert.ok(round.every(([x, z]) => Math.abs(Math.hypot(x, z) - 4) < 0.05));
  assert.ok(
    round.every(([x, z], i) => Math.hypot(x - round.at(i - 1)[0], z - round.at(i - 1)[1]) > 0.1),
    'no point comes twice',
  );
});

test('corners and long sides stay as they are, and the bend between them is a curve through its points', () => {
  const bay = [[0, 0], [12, 0], [12, 5], [10, 8.5], [6, 10], [2, 8.5], [0, 5]], // prettier-ignore
    bent = bentOutline(bay),
    sharp = turns(bent).filter(turn => turn > 0.96);
  assert.equal(sharp.length, 2);
  for (const [x, z] of bay)
    assert.ok(
      bent.some(([bx, bz]) => Math.hypot(bx - x, bz - z) < 0.27),
      `through ${x}, ${z}`,
    );
  assert.ok(Math.abs(polygonArea(bent)) > Math.abs(polygonArea(bay)), 'a curve holds more than its chords');
  const box = [[0, 0], [3, 0], [3, 2], [0, 2]]; // prettier-ignore
  assert.deepEqual(bentOutline(box), box);
});
