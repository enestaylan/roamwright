import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { layTramTrack, trackLine } from '../geometry/towns/tram-line.js';
import { polygonArea } from '../math/plane/polygon.js';
import { lineAt, pointOfRow, ringPoints, sideBySide, stripBeside } from '../math/plane/ways.js';

const crest = [
  [0, 0, 7],
  [10, 4, 8],
  [12, 30, 9],
];

test('a row gives its own points at even shares, whatever lies between them', () => {
  assert.deepEqual(pointOfRow(crest, 0), [0, 0]);
  assert.deepEqual(pointOfRow(crest, 0.5), [10, 4]);
  assert.deepEqual(pointOfRow(crest, 1), [12, 30]);
});

test('between two points it lies on the line that joins them', () => {
  assert.deepEqual(pointOfRow(crest, 0.25), [5, 2]);
  assert.deepEqual(pointOfRow(crest, 0.75), [11, 17]);
});

test('places come by turns on either side of a line, and go on by turns past its corner', () => {
  const line = [
      [0, 0],
      [20, 0],
      [20, 10],
    ],
    places = sideBySide(line, { first: 5, step: 10 });
  assert.deepEqual(
    places.map(({ x, z }) => [x, z]),
    [
      [5, 0],
      [15, 0],
      [20, 5],
    ],
  );
  const out = places.map(({ outX, outZ }) => [outX + 0, outZ + 0]);
  assert.deepEqual(out, [
    [0, 1],
    [0, -1],
    [-1, 0],
  ]);
  assert.equal(sideBySide(line, { first: 5, step: 10, side: -1 })[0].outZ, -1);
});

test('a line can stay level beyond its ends', () => {
  const shore = [
    [-10, -4],
    [0, 0],
    [20, 10],
  ];
  assert.deepEqual(
    [-50, -10, -5, 0, 5, 20, 90].map(x => lineAt(shore, x, { level: true }) + 0),
    [-4, -4, -2, 0, 2.5, 10, 10],
  );
});

test('the points of a ring go round its middle once, from its +z side towards +x', () => {
  const ring = ringPoints([4, 2], { x: 10, z: 1, count: 4 }).map(point => point.map(value => Math.round(value * 1e6) / 1e6));
  assert.deepEqual(ring, [[10, 3], [14, 1], [10, -1], [6, 1]]); // prettier-ignore
  assert.equal(ringPoints(3).length, 48);
});

test('a line is found at an x, and past its ends goes on as it ran', () => {
  assert.deepEqual([0, 5, 11, 12, 13, -10].map(x => lineAt(crest, x)), [0, 2, 17, 30, 43, -4]); // prettier-ignore
});

test('the ground beside a line is as broad at its bends as between them, on the side it is asked for', () => {
  const line = [[0, 0], [40, 0], [40, 30], [70, 45]], // prettier-ignore
    long = 40 + 30 + Math.hypot(30, 15);
  for (const wide of [6, -6]) {
    const outline = stripBeside(line, wide);
    assert.equal(outline.length, 8);
    assert.deepEqual(outline.slice(0, 4), line);
    assert.ok(Math.abs(polygonArea(outline)) > long * 6 * 0.85 && Math.abs(polygonArea(outline)) < long * 6 * 1.15);
    assert.ok(Math.sign(outline.at(-1)[1]) === Math.sign(wide)); // to the right of who walks towards +x lies +z
  }
});

test('tracks are laid along any line, round its bends, and not where there are some', () => {
  const line = [[0, 0], [60, 0], [60, 60]], // prettier-ignore
    laid = more => {
      const [rails, wires] = [new CityFaces(), new CityFaces()];
      layTramTrack(rails, wires, { line, heightAt: () => 2, tracks: [-1.7, 1.7], ...more });
      return [rails.parts(), wires.parts()];
    },
    [rails, wires] = laid({}),
    [part] = laid({ isBare: x => x < 30 }),
    [, posted] = laid({ posts: 4 });
  assert.ok(rails.faces > 0 && part.faces < rails.faces && part.faces > rails.faces / 2);
  assert.ok(posted.faces > wires.faces);
  for (let i = 0; i < rails.position.length; i += 3) {
    const [x, y, z] = rails.position.subarray(i, i + 3);
    assert.ok(Math.abs(y - 2) < 0.05);
    assert.ok(x < 63 && z > -3 && !(x > 58 && z < -0.5), `no rail goes into the corner: ${x}, ${z}`);
  }
  const round = trackLine(line);
  assert.deepEqual([round[0], round.at(-1)], [line[0], line.at(-1)]);
});
