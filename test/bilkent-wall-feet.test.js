/** The ground comes up to the foot of every wall: no trench along it, no brink before it, and nothing that hangs over the ground. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { laidPlans } from '../examples/bilkent/buildings.js';
import { outlines } from '../examples/bilkent/country.js';
import { campusGround } from '../examples/bilkent/ground.js';
import { buildSlope } from '../examples/bilkent/lojmans/slope.js';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { lowDecks } from '../geometry/premises/around-house.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { insidePolygon } from '../math/plane/polygon.js';

const land = layCountry(campusGround(laidPlans)),
  isBuilt = (x, z) => outlines.some(points => insidePolygon(points, x, z)),
  decks = laidPlans.flatMap(plan => lowDecks(plan, land.heightAt)), // over these one walks, and sees no ground
  isDecked = (x, z) => decks.some(points => insidePolygon(points, x, z)),
  told = ([x, z], off) => `${off.toFixed(2)} m at ${x.toFixed(1)},${z.toFixed(1)}`;

// Where a wall's foot goes down and up again as it should, and what does it there.
const MEANT = [
  { at: [13.4, 112.2], why: 'the stairs down between two houses to the lower court' },
  { at: [2.5, 368.5], why: 'the ground under the end of a deck, beside its steps' },
  { at: [114.9, 81.5], why: 'the lawn between the landings of two flights' },
  { at: [24.5, 341.2], why: 'the walk at the foot of a stair' },
  { at: [-54.4, 186.3], why: 'the hollow before the windows of a sunk storey' },
];
const meantAt = ([x, z]) => MEANT.find(({ at }) => Math.hypot(at[0] - x, at[1] - z) < 6);

// Each side of an outline that is long enough to have a foot, as places along it and so far out.
function* sides(points) {
  for (const [i, [ax, az]] of points.entries()) {
    const [bx, bz] = points[(i + 1) % points.length],
      long = Math.hypot(bx - ax, bz - az);
    if (long < 4) continue;
    const [ux, uz] = [(bx - ax) / long, (bz - az) / long],
      hand = insidePolygon(points, (ax + bx) / 2 + uz * 0.4, (az + bz) / 2 - ux * 0.4) ? -1 : 1;
    yield { long, at: (along, off) => [ax + ux * along + uz * hand * off, az + uz * along - ux * hand * off] };
  }
}

test('the ground along the foot of a wall does not dip and rise again', () => {
  const DEEP = 0.75, // metres; a drain or a worn edge is less
    NEAR = 12; // metres along the wall within which it has risen again
  const dips = [],
    seen = new Set();
  for (const points of outlines)
    for (const { long, at } of sides(points)) {
      const row = [];
      for (let along = 0.5; along <= long - 0.5; along += 0.5) {
        const place = at(along, 0.7);
        if (!isBuilt(...place) && !isDecked(...place)) row.push({ along, place, y: land.heightAt(...place) });
      }
      let worst = null;
      for (const { along, place, y } of row) {
        const highest = side => Math.max(...row.filter(one => (one.along - along) * side >= 0 && Math.abs(one.along - along) <= NEAR).map(one => one.y)), // prettier-ignore
          off = Math.min(highest(-1), highest(1)) - y;
        if (off > (worst?.off ?? DEEP)) worst = { off, place };
      }
      const meant = worst && meantAt(worst.place);
      if (meant) seen.add(meant);
      else if (worst) dips.push(told(worst.place, worst.off));
    }
  assert.deepEqual(dips, []);
  assert.deepEqual(
    MEANT.filter(one => !seen.has(one)),
    [],
    'a row for a place that dips no more goes',
  );
});

test('what stands on the slope under the staff’s houses reaches into the ground all round', () => {
  const { solids } = buildSlope(new CityFaces(), land.heightAt),
    hung = solids.flatMap(({ points, y0 }) =>
      [...sides(points)].flatMap(({ long, at }) => {
        const gaps = [];
        for (let along = 0.25; along < long; along += 0.5)
          gaps.push({ place: at(along, 0.15), off: y0 - land.heightAt(...at(along, 0.15)) });
        const worst = gaps.sort((a, b) => b.off - a.off)[0];
        return worst.off > 0.02 ? [told(worst.place, worst.off)] : [];
      }),
    );
  assert.ok(solids.length > 3);
  assert.deepEqual(hung, []);
});
