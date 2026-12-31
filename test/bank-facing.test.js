// A steep bank along a bend: the held land alone stands in teeth there, and the sheet over it hides every one of them.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { heldHeights, workedHeights } from '../geometry/ground/ground-heights.js';
import { buildBankFacing } from '../geometry/towns/bank-facing.js';
import { thingsInAir } from '../geometry/towns/stands-right.js';

const HIGH = 5.6,
  top = Array.from({ length: 13 }, (_, i) => [40 * Math.sin(i * 0.1), -40 * Math.cos(i * 0.1)]), // a street round a yard
  inward = by => top.map(([x, z]) => [x * (1 - by / 40), z * (1 - by / 40)]),
  yard = [...inward(1.2), [0, 0]],
  land = heldHeights(workedHeights({ heightAt: () => HIGH, grades: [{ points: yard, y: 0, blend: 1.2 }], cell: 2 }), 2);

// How high the sheet is `by` metres in from its upper edge.
const sheet = by => HIGH + 0.12 - ((HIGH + 0.12 - 0.45) * by) / 3;

test('held land that falls in one square stands in teeth along a bend, and none comes out through its facing', () => {
  const faces = new CityFaces(),
    { points } = buildBankFacing(faces, { top, foot: inward(3), heightAt: land });
  assert.equal(points.length, 2 * top.length);
  let least = Infinity,
    most = -Infinity;
  for (let turn = 0.12; turn < 1.08; turn += 0.01)
    for (let by = 0.1; by < 2.95; by += 0.15) {
      const [x, z] = [(40 - by) * Math.sin(turn), -(40 - by) * Math.cos(turn)],
        y = land(x, z);
      assert.ok(y < sheet(by) + 0.12, `the land ${(y - sheet(by)).toFixed(2)} m over the sheet at ${turn.toFixed(2)}, ${by.toFixed(2)}`);
      if (Math.abs(by - 1.15) < 0.01) [least, most] = [Math.min(least, y), Math.max(most, y)];
    }
  assert.ok(most - least > 1.2, `teeth of ${(most - least).toFixed(1)} m`);
});

test('its lip goes back into the land above, so that nowhere it hangs in the air', () => {
  const heightAt = (x, z) => (z > 1.5 ? 0 : 4 + 0.1 * Math.sin(x)),
    [top, foot] = [[[0, 0], [12, 0]], [[0, 3], [12, 3]]]; // prettier-ignore
  assert.deepEqual(
    thingsInAir(faces => buildBankFacing(faces, { top, foot, heightAt }), { heightAt }),
    [],
  );
});

test('it looks out from the bank whichever way its edge is told', () => {
  const outOf = told => {
    const faces = new CityFaces();
    buildBankFacing(faces, { ...told, heightAt: (x, z) => (z > 1.5 ? 0 : 4) });
    const { normal } = faces.parts();
    return [normal[1] / 127, normal[2] / 127];
  };
  const [edge, toe] = [[[0, 0], [12, 0]], [[0, 3], [12, 3]]]; // prettier-ignore
  for (const [up, out] of [outOf({ top: edge, foot: toe }), outOf({ top: edge.toReversed(), foot: toe.toReversed() })])
    assert.ok(up > 0.4 && out > 0.4, `${up}, ${out}`);
});
