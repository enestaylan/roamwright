// Streets, lanes, stairs and squares as they are paved: the rows `layGround` takes, and that their patterns follow them.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { layGround } from '../geometry/ground/laid-ground.js';
import { pavedSquare, pavedWays } from '../geometry/ground/paved-ways.js';

const rect = { x0: -40, z0: -40, x1: 40, z1: 40 },
  faceCount = ground => [...ground.tiles()].reduce((sum, { faces }) => sum + faces.faces, 0);

test('a street has a carriageway, gutters, kerbs and raised pavements, and opens where another meets it', () => {
  const heightAt = x => x * 0.05,
    { areas } = pavedWays({
      ways: [
        { line: [[-40, 0], [40, 0]], width: 10, make: 'street' }, // prettier-ignore
        { line: [[0, 0], [0, 40]], width: 4, make: 'lane' }, // prettier-ignore
      ],
    }),
    ground = layGround({ heightAt, rect, areas });
  assert.equal(ground.surfaceAt(-20, 0), 'setts');
  assert.equal(ground.surfaceAt(-20, 2.7), 'granite', 'no gutter');
  assert.equal(ground.surfaceAt(-20, 4), 'flags');
  assert.ok(Math.abs(ground.heightAt(-20, 4) - ground.heightAt(-20, 0) - 0.12) < 1e-6);
  assert.equal(ground.surfaceAt(1.2, 4), 'setts', 'the pavement shuts the lane off');
  assert.ok(faceCount(ground) > 100);
});

test('a lane that climbs is laid in steps from one end to the other', () => {
  const heightAt = (x, z) => -z * 0.25,
    { areas, flights } = pavedWays({ heightAt, ways: [{ line: [[0, 20], [0, -20]], width: 3, make: 'steps' }] }), // prettier-ignore
    ground = layGround({ heightAt, rect, areas, flights });
  assert.ok(flights.length > 2);
  assert.ok(Math.abs(flights.reduce((sum, { y0, y1 }) => sum + y1 - y0, 0) - 10) < 1e-6);
  const riser = ground.heightAt(0, 5.02) - ground.heightAt(0, 5.6);
  assert.ok(riser >= 0 && Math.abs(ground.heightAt(0, 5) - heightAt(0, 5)) < 0.5);
});

test('a square is ringed and crossed by bands that end at its edge', () => {
  const points = [[-20, -12], [-20, 12], [20, 12], [20, -12]], // prettier-ignore
    ground = layGround({ heightAt: () => 0, rect, areas: pavedSquare({ points, middle: [4, 0], rings: [6], rays: 4 }) });
  assert.equal(ground.surfaceAt(10, 0.1), 'setts');
  assert.equal(ground.surfaceAt(4, 6), 'setts');
  assert.equal(ground.surfaceAt(4, 2), 'flags');
  assert.equal(ground.surfaceAt(19, 0), 'setts');
  assert.equal(ground.surfaceAt(21, 0), 'grass');
});

test('the pattern of a bent street runs along each piece of it', () => {
  const area = { line: [[-30, 0], [0, 0], [0, 30]], width: 4, surface: 'setts', colour: 0x777777, follows: true }, // prettier-ignore
    [first] = layGround({ heightAt: () => 0, rect, areas: [area] }).tiles();
  assert.ok(first.faces.faces > 0);
  assert.ok(!first.faces.along.slice(0, first.faces.faces * 8).some(Number.isNaN));
});
