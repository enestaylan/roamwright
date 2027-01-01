import assert from 'node:assert/strict';
import test from 'node:test';
import { evenedLand, levelLots, lotHeights } from '../geometry/ground/level-lots.js';
import { createNotedAnswers } from '../math/numbers/noted-answers.js';
import { heldHeights, workedHeights } from '../geometry/ground/ground-heights.js';

const LOT = [[0, 0], [60, 0], [60, 30], [0, 30]], // prettier-ignore
  hill = (x, z) => z * 0.2,
  steepestOf = (y, [x0, x1], [z0, z1]) => {
    let most = 0;
    for (let x = x0; x < x1; x++)
      for (let z = z0; z < z1; z++) most = Math.max(most, Math.abs(y(x + 1, z) - y(x, z)), Math.abs(y(x, z + 1) - y(x, z)));
    return most;
  };

test('a lot on a hill falls no more than it may, as much cut as filled', () => {
  const [{ y }] = levelLots({ lots: [LOT], heightAt: hill });
  assert.ok(steepestOf(y, [1, 58], [1, 28]) <= 0.051, `${steepestOf(y, [1, 58], [1, 28])}`);
  assert.ok(Math.abs(y(30, 15) - hill(30, 15)) < 0.1, `${y(30, 15)}`);
  assert.ok(y(30, 28) - y(30, 2) > 1, 'it falls the way the hill does');
});

test('where the land is gentle a lot is the land', () => {
  const gentle = (x, z) => Math.sin(x / 40) * 0.8 + z * 0.01,
    [{ y }] = levelLots({ lots: [LOT], heightAt: gentle }),
    even = evenedLand({ heightAt: gentle, lots: [LOT] });
  for (const [x, z] of [
    [4, 4],
    [30, 15],
    [55, 26],
  ]) {
    // prettier-ignore
    assert.ok(Math.abs(y(x, z) - gentle(x, z)) < 0.05);
    assert.ok(Math.abs(even(x, z) - gentle(x, z)) < 0.02);
  }
});

test('a lot meets the road that runs through it, level from kerb to kerb, and one beside it', () => {
  const through = { line: [[-20, 2, 10], [80, 2, 10]], width: 6 }, // prettier-ignore
    beside = { line: [[-20, 7, 36], [80, 7, 36]], width: 6 }, // prettier-ignore
    grades = levelLots({ lots: [LOT], heightAt: hill, roads: [through, beside] }),
    heightAt = workedHeights({
      heightAt: hill,
      grades: [...[through, beside].map(road => ({ ...road, first: true })), ...grades],
      cell: 2,
    });
  for (let x = 5; x < 56; x += 5)
    for (const z of [7.2, 10, 12.8]) assert.ok(Math.abs(heightAt(x, z) - 2) < 0.01, `${x},${z}: ${heightAt(x, z)}`);
  // 3 m from its edge at 33, the road beside it has room for a bank and no wall
  assert.ok(Math.abs(grades[0].y(30, 29.9) - 7) < 1.3, `${grades[0].y(30, 29.9)}`);
});

test('a row of cars along a steep road climbs with it, all the way', () => {
  const road = { line: [[0, 0, -4], [60, 6, -4]], width: 5 }, // prettier-ignore
    row = [[0, 0], [60, 0], [60, 6], [0, 6]], // prettier-ignore
    [{ y }] = levelLots({ lots: [row], heightAt: () => 2, roads: [road] });
  for (let x = 4; x < 58; x += 6) assert.ok(Math.abs(y(x, 1) - x * 0.1) < 0.5, `${x}: ${y(x, 1)}`);
});

test('of two lots that touch, the smaller meets the larger', () => {
  const small = [[60, 5], [70, 5], [70, 20], [60, 20]], // prettier-ignore
    [a, b] = levelLots({ lots: [small, LOT], heightAt: (x, z) => hill(x, z) + (x > 60 ? 1 : 0) });
  for (const z of [6, 12, 18]) assert.ok(Math.abs(a.y(60.1, z) - b.y(59.9, z)) < 0.12, `${z}: ${a.y(60.1, z)} ${b.y(59.9, z)}`);
});

test('lots levelled before are as they were, with nothing worked out again', () => {
  const lots = [LOT, [[60, 0], [80, 0], [80, 20], [60, 20]]], // prettier-ignore
    first = levelLots({ lots, heightAt: hill }),
    asked = [],
    again = levelLots({ lots, heightAt: (x, z) => (asked.push([x, z]), hill(x, z)), known: first.map(({ heldAt }) => heldAt()) });
  for (const [x, z] of [[4, 4], [30, 15], [70, 11], [-3, 9]]) assert.deepEqual(again.map(({ y }) => y(x, z)), first.map(({ y }) => y(x, z))); // prettier-ignore
  assert.equal(asked.length, 0);
});

test('answers noted once are given again without a question asked', () => {
  const places = Array.from({ length: 200 }, (_, x) => x),
    isOpen = x => x > 0 && (x < 40 || x > 43),
    first = createNotedAnswers(),
    told = places.map(x => first.ask(() => isOpen(x))),
    later = createNotedAnswers(first.text());
  assert.deepEqual(told, places.map(isOpen));
  assert.deepEqual(places.map(() => later.ask(() => assert.fail('asked again'))), told); // prettier-ignore
  assert.equal(later.ask(() => true), true, 'past its end it is worked out'); // prettier-ignore
});

test('the land evened under a lot comes back beside it', () => {
  const even = evenedLand({ heightAt: hill, lots: [LOT], blend: 8 });
  assert.equal(even(30, 40), hill(30, 40));
  assert.equal(even(-9, 15), hill(-9, 15));
  assert.ok(steepestOf(even, [2, 57], [2, 27]) <= 0.051);
});

test('how high a lot is, is told in it and as far beside it as is asked', () => {
  const grades = levelLots({ lots: [LOT], heightAt: () => 3 });
  assert.ok(Math.abs(lotHeights(grades)(30, 15) - 3) < 1e-6);
  assert.equal(lotHeights(grades)(30, 31), null);
  assert.ok(Math.abs(lotHeights(grades, 2)(30, 31) - 3) < 1e-6);
});

test('a walk past a lot at another height leaves its kerb even, where the lot keeps a level margin', () => {
  const [lot] = levelLots({ lots: [LOT], heightAt: () => 3 }),
    walk = { line: [[30, 5.5, -30], [30, 5.5, -1]], width: 3, blend: 5 }, // prettier-ignore
    // (the kerb lies between two rows of the points: on one of them it would be the lot's own height in any case)
    laid = grades => heldHeights(workedHeights({ heightAt: () => 3, grades, cell: 2 }), 2, [0, 1]),
    offKerb = heightAt => Math.max(...Array.from({ length: 50 }, (_, i) => Math.abs(heightAt(5 + i, 0) - 3)));
  assert.ok(offKerb(laid([lot, walk])) > 0.3, 'without one the walk lifts it');
  const kept = laid([walk, { ...lot, flat: 2 * Math.SQRT2 }]);
  assert.ok(offKerb(kept) < 0.01, `${offKerb(kept)}`);
  assert.ok(Math.abs(kept(30, -20) - 5.5) < 0.01, 'and further off it has its own height');
});

test('a raised porch beside a car park cannot pull up the asphalt through the grid below the kerb', () => {
  const [lot] = levelLots({ lots: [LOT], heightAt: () => 3 }),
    porch = {
      points: [
        [20, -1.1],
        [40, -1.1],
        [40, -9],
        [20, -9],
      ],
      y: 4.5,
    },
    paved = flat => heldHeights(workedHeights({ heightAt: () => 3, grades: [porch, { ...lot, flat }], cell: 2 }), 2, [0, 1]),
    withMargin = paved(2 * Math.SQRT2);
  assert.ok(paved(0)(30, 0) > 3.5);
  assert.ok(Math.abs(withMargin(30, 0) - 3) < 0.01);
  assert.ok(Math.abs(withMargin(30, -7) - porch.y) < 0.01);
});
