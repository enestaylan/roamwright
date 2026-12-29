import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lineDistance } from '../geometry/ground/path-field.js';
import { shoreLine } from '../geometry/ground/shore-line.js';
import { buildFarCity, thingsAround } from '../geometry/towns/far-city.js';
import { nearestOnLine } from '../math/plane/along-line.js';
import { insidePolygon } from '../math/plane/polygon.js';
import { farTonesAt } from '../rendering/land/far-land.js';
import { groveHolds } from '../rendering/world/world-groves.js';

const bend = x => 60 * Math.sin(x / 200),
  shoreAt = (x, z) => z - 400 - bend(x), // land to the south
  out = () => 0;

test('a line keeps its distance from the shore, inland or out on the water, whichever side the land is', () => {
  for (const away of [30, 0, -25])
    for (const [x, z] of shoreLine({ shoreAt, span: [-400, 400], away, out })) assert.ok(Math.abs(shoreAt(x, z) - away) <= 3, `${x}`);
  const north = shoreLine({ shoreAt: (x, z) => -400 - z, span: [0, 90], away: 12, out, isNorth: true, every: 30 });
  assert.equal(north.length, 4);
  assert.ok(north.every(([, z]) => Math.abs(z + 412) <= 3));
});

test('a point is as far from a bent line as from its nearest stretch', () => {
  const line = [[0, 0], [100, 0], [100, 100]]; // prettier-ignore
  assert.equal(lineDistance(line, 50, -20), 20);
  assert.equal(lineDistance(line, 130, 50), 30);
  assert.equal(lineDistance(line, -30, -40), 50);
  assert.deepEqual(nearestOnLine(line, 130, 50), { x: 100, z: 50, along: 150, away: 30, aside: [-1, 0], long: 200 });
  assert.equal(nearestOnLine(line, -30, -40).along, 0);
});

test('what belongs to a hall turns with it', () => {
  const [court, tomb] = thingsAround({ x: 10, z: 20, turn: Math.PI / 2, around: [[5, 30, 40, 36]], tombs: [[0, -50, 9, 12]] });
  assert.deepEqual([court.kind, Math.round(court.x), Math.round(court.z)], ['cells', 40, 15]);
  assert.deepEqual([tomb.kind, Math.round(tomb.x), Math.round(tomb.z)], ['domes', -40, 20]);
});

test('three cities: great halls behind a harbour wall, one of small domes and glass towers, a village on a north shore', () => {
  const heightAt = (x, z) => Math.max(0, shoreAt(x, z) / 10),
    outline = [[400, 900], [-400, 900]], // prettier-ignore
    old = buildFarCity({
      halls: [{ x: 0, z: 700, turn: Math.PI, dome: 20, high: 40, around: [[60, 0, 40, 34]] }],
      things: [
        { kind: 'roofs', shore: [-400, 400], away: 30, outline, heights: [5, 8], every: 14 },
        { kind: 'wall', shore: [-400, 400], away: 18 },
      ],
      ...{ shoreAt, out, heightAt },
    }),
    today = buildFarCity({
      things: [
        { kind: 'domes', x: 0, z: 700, size: 40, height: 36, halves: 4, spires: [52, 52] },
        { kind: 'tower', bearing: 180, distance: 2000, width: 40, height: 200, isGlass: true },
        { kind: 'roofs', outline: [[-300, 500], [300, 500], ...outline], heights: [12, 20], every: 24 }, // prettier-ignore
      ],
      heightAt,
    }),
    north = buildFarCity({
      things: [{ kind: 'roofs', shore: [0, 200], away: 5, until: 60, heights: [3, 5], every: 11 }],
      ...{ shoreAt: (x, z) => -400 - z, out, isNorth: true },
    });
  const cornersOf = ({ halls }) => halls.reduce((sum, part) => sum + (part?.position.length ?? 0), 0);
  assert.ok(cornersOf(old) > 1000 && !cornersOf(today) && !cornersOf(north));
  for (const { shore } of [old, today, north]) assert.ok(shore.position.length && shore.position.every(Number.isFinite));
  for (let i = 0; i < north.shore.position.length; i += 3) assert.ok(north.shore.position[i + 2] < -380);
  assert.throws(() => buildFarCity({ things: [{ kind: 'wall', shore: [0, 100] }] }), /needs `shoreAt` and `out`/);
});

test('a far land has the colours of its zones, and a grove keeps inside its outline and off what is bare', () => {
  const square = side => [[-side, -side], [side, -side], [side, side], [-side, side]], // prettier-ignore
    red = [0.5, 0, 0],
    toneAt = farTonesAt({ zones: [{ points: square(100), open: red, grown: red }], seed: 3 });
  assert.deepEqual(toneAt(20, 30), red);
  assert.ok(toneAt(400, 0)[1] > 0.1);
  const holds = groveHolds({ points: square(100), clear: [[50, 50, 20]], bare: [square(10)] });
  assert.ok(holds(-60, 40) && !holds(150, 0) && !holds(55, 45) && !holds(5, 5));
  assert.ok(insidePolygon(square(100), 5, 5));
});
