// A mark with a chart of its own opens the place it stands for.
import assert from 'node:assert/strict';
import test from 'node:test';
import { linkCharts } from '../runtime/maps/chart-links.js';

const PLACES = {
  isle: { id: 'isle', space: 'isleLand', off: [0, 0], fly: true },
  town: { id: 'town', space: 'main' },
  inn: { id: 'inn', space: 'innRoom' },
};

test('a chart opens its place, on a land or by itself, and the marks given stay as they were', () => {
  const given = [
      { n: 'hill' },
      { x: 1, y: 2, chart: { id: 'isle' } },
      { chart: { id: 'town' } },
      { chart: { id: 'inn' } },
      { chart: { id: 'none' } },
    ],
    kept = structuredClone(given),
    { marks, sites } = linkCharts(given, {
      placeOf: ({ chart }) => PLACES[chart.id],
      isLand: space => space === 'main',
      standsAlone: () => true,
    });
  assert.deepEqual(marks.map(({ go }) => go), [undefined, 'isle', 'town', undefined, undefined]); // prettier-ignore
  assert.equal(marks[1].chart.space, 'isleLand');
  assert.deepEqual(sites, { isleLand: [1, 2] });
  assert.deepEqual(given, kept);
});
