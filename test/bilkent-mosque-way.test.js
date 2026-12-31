/** The way from Ankuva to the mosque and on to the boulevard: that it runs on without a gap, and that nothing stands in it. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { nearestOnLine, placesAlong } from '../math/plane/along-line.js';
import { insidePolygon } from '../math/plane/polygon.js';
import { DRIVES, LOT, WAY_ON } from '../examples/bilkent/data/mosque-way.js';
import { around } from '../examples/bilkent/buildings/mosque.js';
import { onMap } from '../examples/bilkent/mosque/site.js';
import { bays, lamps, lotHeight, parapets, wayTrees } from '../examples/bilkent/mosque/way.js';
import { FAR_ROADS, ROUND_ROADS, roadSheet } from '../examples/bilkent/outskirts.js';
import { readMapLine } from '../geometry/maps/map-features.js';

const LANES = [...ROUND_ROADS.map(({ line, width }) => ({ line, width })), ...FAR_ROADS.map(({ line, width }) => ({ line, width }))],
  isLaid = (x, z) => roadSheet().isOnRoad(x, z) || LANES.some(({ line, width }) => nearestOnLine(line, x, z).away < width / 2 + 0.3);

// Follows the middles of the ways from one place to another, a step at a time over whatever is asphalt.
function reaches(from, to, { step = 2 } = {}) {
  const key = (x, z) => `${Math.round(x / step)},${Math.round(z / step)}`,
    seen = new Set([key(...from)]),
    queue = [from];
  for (const [x, z] of queue) {
    if (Math.hypot(x - to[0], z - to[1]) < step * 1.5) return true;
    for (const [dx, dz] of [
      [step, 0],
      [-step, 0],
      [0, step],
      [0, -step],
    ]) {
      // prettier-ignore
      const next = [x + dx, z + dz];
      if (next[0] < 560 || next[0] > 1420 || next[1] < -2075 || next[1] > -1690 || seen.has(key(...next)) || !isLaid(...next)) continue;
      seen.add(key(...next));
      queue.push(next);
    }
  }
  return false;
}

test('one drives from the corner of Ankuva to the mosque, its car park and the boulevard without leaving the road', () => {
  const corner = [597, -1740],
    drive = readMapLine(DRIVES[0].line).at(-1);
  assert.ok(reaches(corner, drive), 'to the forecourt');
  const out = readMapLine(DRIVES[2].line)[1];
  assert.ok(reaches(out, readMapLine(WAY_ON.line).at(-1)), 'from the forecourt to the boulevard');
  assert.ok(reaches(out, [1140, -1900]), 'into the car park');
});

test('no tree and no lamp stands on the asphalt, and none in another', () => {
  const { isOnRoad } = roadSheet(),
    inBed = (x, z) =>
      LOT.heads.some(([line, width]) => nearestOnLine(readMapLine(line), x, z).away < width / 2 + 0.1) ||
      LOT.spines.some(line => nearestOnLine(readMapLine(line), x, z).away < 0.9),
    trees = wayTrees((x, z) => !isOnRoad(x, z)),
    told = ({ kind, x, z }) => `${kind} at ${x.toFixed(1)}, ${z.toFixed(1)}`,
    isNear = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) < 0.9;
  assert.ok(trees.length > 500);
  assert.deepEqual([...trees, ...lamps].filter(({ x, z }) => isOnRoad(x, z) && !inBed(x, z)).map(told), []);
  assert.deepEqual(trees.filter((a, i) => trees.slice(i + 1).some(b => isNear(a, b))).map(told), []);
  assert.deepEqual(lamps.filter(lamp => trees.some(tree => isNear(lamp, tree))).map(told), []);
});

test('no low wall of the mosque or of its grounds stands on the asphalt of the drives', () => {
  const { isOnRoad } = roadSheet(),
    lines = [...around.walls.map(({ line }) => line.map(([x, z]) => onMap(x, z))), ...parapets.map(({ line }) => line)];
  assert.ok(lines.length > 5);
  const on = lines.flatMap(line => placesAlong(line, 0.25)).filter(({ x, z }) => isOnRoad(x, z));
  assert.deepEqual(on.map(({ x, z }) => `${x.toFixed(1)}, ${z.toFixed(1)}`), []); // prettier-ignore
});

test('the bays of the car park lie on it, clear of its planted heads, and it falls gently', () => {
  const outline = readMapLine(LOT.outline);
  assert.ok(bays.length > 60);
  for (const { x, z } of bays) {
    assert.ok(insidePolygon(outline, x, z), `${x}, ${z}`);
    assert.ok(Math.hypot(lotHeight(x + 1, z) - lotHeight(x, z), lotHeight(x, z + 1) - lotHeight(x, z)) < 0.08);
  }
});
